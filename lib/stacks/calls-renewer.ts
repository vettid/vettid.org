import * as cdk from 'aws-cdk-lib';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as events from 'aws-cdk-lib/aws-events';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as sfn from 'aws-cdk-lib/aws-stepfunctions';
import { Construct } from 'constructs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { AppConfig } from '../config';
import { OWNER_PERMISSION_SET } from '../constructs/owner-trust';
import { readRef } from '../constructs/ssm-refs';
import {
  callsAcmeAccountSecretName, callsName, callsRenewerLogGroupName, callsRenewerRoleName, callsTlsCertSecretName,
} from './calls-data-stack';

/** §8.5: the function's limit; the renewer stops itself at 4 minutes. */
export const CALLS_RENEWER_TIMEOUT = cdk.Duration.minutes(5);
/**
 * The function's asynchronous event age. A fallback that never applies:
 * every asynchronous invocation of this function is dropped by the invoke
 * Deny (see the class comment), and the schedule invokes it synchronously.
 */
export const CALLS_RENEWER_MAX_EVENT_AGE = cdk.Duration.minutes(5);
/** §8.5: once a day, at a fixed minute off the hour. */
export const CALLS_RENEW_SCHEDULE = 'cron(17 4 * * ? *)';
/** §10 `tls-certificate`: under 20 % of the lifetime left (a renewal is due at 33). */
export const CALLS_TLS_LIFE_ALARM = 20;
/** The renewer's own metric namespace (§8.5 "its own metric namespace"). */
export const callsRenewerNamespace = (config: Pick<AppConfig, 'stage'>): string => `vettid-org/${config.stage}/calls-renewer`;
/** The schedule's rule, by name (it starts the state machine below). */
export const callsRenewerRuleName = (config: AppConfig): string => callsName(config, 'renewer-daily');
/** The state machine that invokes the function synchronously. */
export const callsRenewerMachineName = (config: AppConfig): string => callsName(config, 'renewer-run');
/** The Task state's timeout: a little above the function's own (5 minutes). */
export const CALLS_RENEWER_TASK_TIMEOUT_SECONDS = 330;
/** renew{outcome} (§10). */
export const CALLS_RENEW_OUTCOMES = ['kept', 'issued', 'registered', 'revoked', 'failed'] as const;

export interface CallsRenewerProps {
  readonly config: AppConfig;
  readonly zone: route53.IHostedZone;
  /** The data stack's alarm topic ARN. */
  readonly topicArn: string;
}

/**
 * The certificate renewer (CALLING-SERVICE 0.3.0 §8.5): the vettid-calls
 * `calls-renewer` archive as a function, its role, its resource policy and,
 * once `stagingCallsAcmeAccount` is set, its daily schedule, the server
 * name's CAA record and its alarms (runbook 10 steps 2 and 4).
 *
 *  - **Who may invoke it, and why the schedule goes through Step
 *    Functions:** the owner's Identity Center role and the state machine's
 *    role, nobody else. The function's whole resource policy is set with
 *    `AWS::Lambda::ResourcePolicy` (PutResourcePolicy), which, unlike
 *    `AWS::Lambda::Permission`, can deny: one `Deny` of
 *    `lambda:InvokeFunction`, `InvokeAsync` and `InvokeFunctionUrl` to
 *    every principal (`*`) whose ARN is neither of the two. Its
 *    statement names the function's ARN and `ARN:*`. No
 *    `AWS::Lambda::Permission` is made for this function (the two must
 *    not be mixed), and no version or alias is published.
 *    **An asynchronous invocation of a function with a principal-`*`
 *    Deny is dropped by Lambda's own delivery:** Lambda accepts the event
 *    and then its internal delivery step, which is not one of the
 *    allowed principals, is denied (AsyncEventsReceived, then
 *    AsyncEventsDropped). The owner's own asynchronous invoke is dropped
 *    too. An EventBridge rule and EventBridge Scheduler both invoke
 *    Lambda asynchronously, so neither can start the function directly:
 *    it would never run on schedule (live check of 2026-11-30 on a
 *    scratch function in staging). So the daily rule starts a Step
 *    Functions STANDARD state machine (`states:StartExecution`, on that
 *    one state machine, under the rule's own role), whose one Task state,
 *    `arn:aws:states:::lambda:invoke`, calls the function
 *    **synchronously** (request-response) under the state machine's own
 *    role, which may `lambda:InvokeFunction` on exactly this function's
 *    ARN. A synchronous invocation is evaluated against the caller only,
 *    and the state machine's role is exempt from the Deny. The owner
 *    invokes it the same way (RequestResponse, never Event).
 *    Alarms: the function's `Errors`, the state machine's
 *    `ExecutionsFailed` and `ExecutionsTimedOut`, and the rule's
 *    `FailedInvocations`.
 *  - **Never retried:** no retry on the Task state, 0 on the rule's
 *    target (and asynchronous `MaximumRetryAttempts` 0, unused); reserved
 *    concurrency 1, so two runs cannot overlap (the code itself does not
 *    prevent it): a run that collides is throttled at once and fails the
 *    execution (`renewer-run-failed`). The state machine's payload is
 *    fixed (`renew`): its input is ignored.
 *  - **Its rights**, and nothing else: the one TXT record
 *    `_acme-challenge.<server name>` (UPSERT and DELETE) in the stage's
 *    zone and `GetChange`; `GetSecretValue` and `PutSecretValue` on the
 *    two TLS secrets; `GenerateDataKey` and `Decrypt` under the TLS key
 *    for those secrets (the key's own policy says the same); its metrics
 *    and its log.
 */
export class CallsRenewer extends Construct {
  readonly fn: lambda.Function;

  constructor(scope: Construct, id: string, props: CallsRenewerProps) {
    super(scope, id);
    const stack = cdk.Stack.of(this);
    const { config, zone } = props;
    const calls = config.calls!;
    const archive = calls.renewer!;
    const namespace = callsRenewerNamespace(config);
    const name = callsName(config, 'renewer');
    const secretArn = (n: string) => `arn:${stack.partition}:secretsmanager:${stack.region}:${stack.account}:secret:${n}-??????`;
    const secrets = [secretArn(callsTlsCertSecretName(config)), secretArn(callsAcmeAccountSecretName(config))];
    const record = `_acme-challenge.${calls.turnHost}`;

    // ---- Its role ------------------------------------------------------------
    const role = new iam.Role(this, 'Role', {
      roleName: callsRenewerRoleName(config),
      description: 'VettID calling service certificate renewer: the one DNS-01 TXT record, the two TLS secrets, its metrics and log',
      assumedBy: new iam.ServicePrincipal('lambda.amazonaws.com'),
    });
    role.addToPrincipalPolicy(new iam.PolicyStatement({
      sid: 'RenewerLog',
      actions: ['logs:CreateLogStream', 'logs:PutLogEvents'],
      resources: [`arn:${stack.partition}:logs:${stack.region}:${stack.account}:log-group:${callsRenewerLogGroupName(config)}:*`],
    }));
    role.addToPrincipalPolicy(new iam.PolicyStatement({
      sid: 'ChallengeRecord',
      actions: ['route53:ChangeResourceRecordSets'],
      resources: [zone.hostedZoneArn],
      conditions: {
        'ForAllValues:StringEquals': {
          'route53:ChangeResourceRecordSetsNormalizedRecordNames': [record],
          'route53:ChangeResourceRecordSetsRecordTypes': ['TXT'],
          'route53:ChangeResourceRecordSetsActions': ['UPSERT', 'DELETE'],
        },
      },
    }));
    role.addToPrincipalPolicy(new iam.PolicyStatement({
      sid: 'ChallengeRecordInSync',
      actions: ['route53:GetChange'],
      resources: [`arn:${stack.partition}:route53:::change/*`],
    }));
    role.addToPrincipalPolicy(new iam.PolicyStatement({
      sid: 'TlsSecrets',
      actions: ['secretsmanager:GetSecretValue', 'secretsmanager:PutSecretValue'],
      resources: secrets,
    }));
    role.addToPrincipalPolicy(new iam.PolicyStatement({
      sid: 'TlsKey',
      actions: ['kms:GenerateDataKey', 'kms:Decrypt'],
      resources: [readRef(this, config, 'calls/tls-key-arn')],
      conditions: {
        StringEquals: { 'kms:ViaService': `secretsmanager.${stack.region}.amazonaws.com` },
        StringLike: { 'kms:EncryptionContext:SecretARN': secrets },
      },
    }));
    role.addToPrincipalPolicy(new iam.PolicyStatement({
      sid: 'OwnMetrics',
      actions: ['cloudwatch:PutMetricData'],
      resources: ['*'], // PutMetricData has no resource-level permissions
      conditions: { StringEquals: { 'cloudwatch:namespace': namespace } },
    }));

    // ---- The function: the archive pinned by SHA-256 (§8.5, as the issuer's) ----
    const got = createHash('sha256').update(readFileSync(archive.file)).digest('hex');
    if (got !== archive.sha256) {
      throw new Error(`context stagingCallsRenewer: the archive ${archive.file} has SHA-256 ${got}, the pin is ${archive.sha256}; run \`npm run calls:fetch\` again (or check stagingCallsRenewerFile, if given)`);
    }
    const environment: Record<string, string> = {
      CALLS_TURN_HOST: calls.turnHost,
      CALLS_TLS_SECRET_ID: callsTlsCertSecretName(config),
      CALLS_ACME_ACCOUNT_SECRET_ID: callsAcmeAccountSecretName(config),
      CALLS_ZONE_ID: zone.hostedZoneId,
      CALLS_METRICS_NAMESPACE: namespace,
      // §8.5: the classic (90-day) profile; the renewer's default, stated.
      CALLS_ACME_PROFILE: 'classic',
    };
    if (calls.acmeAccount) environment.CALLS_ACME_ACCOUNT = calls.acmeAccount;
    this.fn = new lambda.Function(this, 'Function', {
      functionName: name,
      description: 'VettID calling service certificate renewer (CALLING-SERVICE 8.5): Let\'s Encrypt, DNS-01',
      runtime: lambda.Runtime.PROVIDED_AL2023,
      architecture: lambda.Architecture.ARM_64,
      handler: 'bootstrap',
      code: lambda.Code.fromAsset(archive.file),
      role,
      memorySize: 128,
      timeout: CALLS_RENEWER_TIMEOUT,
      reservedConcurrentExecutions: 1,
      // Fallback settings that never apply: every asynchronous invocation is
      // dropped by the invoke Deny; the schedule invokes synchronously.
      retryAttempts: 0,
      maxEventAge: CALLS_RENEWER_MAX_EVENT_AGE,
      environment,
      loggingFormat: lambda.LoggingFormat.JSON,
      systemLogLevelV2: lambda.SystemLogLevel.WARN,
      logGroup: logs.LogGroup.fromLogGroupName(this, 'Logs', callsRenewerLogGroupName(config)),
    });
    const fn = this.fn;

    // ---- Who may invoke it: the whole resource policy (§8.5) ----------------------
    const ownerRole = `arn:${stack.partition}:iam::${stack.account}:role/aws-reserved/sso.amazonaws.com/AWSReservedSSO_${OWNER_PERMISSION_SET}_*`;
    const fnResources = [fn.functionArn, `${fn.functionArn}:*`];

    // The state machine's own role: may invoke this function and nothing else.
    // ARNs built from the names (no reference, so no cycle with the roles).
    const machineName = callsRenewerMachineName(config);
    const machineArn = `arn:${stack.partition}:states:${stack.region}:${stack.account}:stateMachine:${machineName}`;
    const ruleArn = `arn:${stack.partition}:events:${stack.region}:${stack.account}:rule/${callsRenewerRuleName(config)}`;
    const machineRole = new iam.Role(this, 'MachineRole', {
      roleName: `${callsRenewerRoleName(config)}-run`,
      description: 'VettID calling service certificate renewer: the state machine that invokes the function synchronously',
      assumedBy: new iam.ServicePrincipal('states.amazonaws.com', {
        conditions: { StringEquals: { 'aws:SourceAccount': stack.account }, ArnEquals: { 'aws:SourceArn': machineArn } },
      }),
    });
    machineRole.addToPrincipalPolicy(new iam.PolicyStatement({
      sid: 'InvokeRenewer',
      actions: ['lambda:InvokeFunction'],
      resources: [fn.functionArn],
    }));

    // One statement, conditions ANDed: denies every caller that is neither
    // the owner's role nor the state machine's role (no SourceArn: an
    // asynchronous invocation is dropped by this Deny whoever sends it).
    new lambda.CfnResourcePolicy(this, 'InvokePolicy', {
      resourceArn: fn.functionArn,
      policyDocument: {
        Version: '2012-10-17',
        Statement: [{
          Sid: 'NobodyElseInvokes',
          Effect: 'Deny',
          Principal: '*',
          Action: ['lambda:InvokeFunction', 'lambda:InvokeAsync', 'lambda:InvokeFunctionUrl'],
          Resource: fnResources,
          Condition: { ArnNotLike: { 'aws:PrincipalArn': [ownerRole, machineRole.roleArn] } },
        }],
      },
    });

    // ---- With the account: the schedule, the CAA record, the alarms (runbook 10 step 4) ----
    if (!calls.acmeAccount) return;

    // The state machine: one Task, a synchronous invoke, a timeout a little
    // above the function's, no Retry.
    const machine = new sfn.CfnStateMachine(this, 'Machine', {
      stateMachineName: machineName,
      stateMachineType: 'STANDARD',
      roleArn: machineRole.roleArn,
      definitionString: JSON.stringify({
        Comment: 'VettID calling service: invoke the certificate renewer synchronously (CALLING-SERVICE 8.5)',
        StartAt: 'Renew',
        States: {
          Renew: {
            Type: 'Task',
            Resource: `arn:${stack.partition}:states:::lambda:invoke`,
            // A fixed payload: the execution's input is ignored, so whoever may
            // start an execution can only renew (operator actions are the
            // owner's direct synchronous invoke).
            Parameters: { FunctionName: fn.functionArn, Payload: { action: 'renew' } },
            TimeoutSeconds: CALLS_RENEWER_TASK_TIMEOUT_SECONDS,
            End: true,
          },
        },
      }),
    });
    machine.node.addDependency(machineRole);

    const ruleRole = new iam.Role(this, 'RuleRole', {
      roleName: `${callsRenewerRoleName(config)}-schedule`,
      description: 'VettID calling service certificate renewer: the daily rule starts the one state machine',
      assumedBy: new iam.ServicePrincipal('events.amazonaws.com', {
        conditions: { StringEquals: { 'aws:SourceAccount': stack.account }, ArnEquals: { 'aws:SourceArn': ruleArn } },
      }),
    });
    ruleRole.addToPrincipalPolicy(new iam.PolicyStatement({
      sid: 'StartRenewerMachine',
      actions: ['states:StartExecution'],
      resources: [machine.attrArn],
    }));
    const rule = new events.CfnRule(this, 'Daily', {
      name: callsRenewerRuleName(config),
      description: 'VettID calling service: renew the TURN server\'s certificate (CALLING-SERVICE 8.5)',
      scheduleExpression: CALLS_RENEW_SCHEDULE,
      state: 'ENABLED',
      targets: [{
        id: 'renewer',
        arn: machine.attrArn,
        roleArn: ruleRole.roleArn,
        retryPolicy: { maximumRetryAttempts: 0 },
      }],
    });
    rule.node.addDependency(ruleRole);

    // The server's name only; it takes precedence over the zone's
    // Amazon-only record for that name (RFC 8659). Only this account, only
    // by DNS-01 (RFC 8657).
    new route53.CaaRecord(this, 'Caa', {
      zone,
      recordName: calls.turnHost,
      values: [
        { flag: 0, tag: route53.CaaTag.ISSUE, value: `letsencrypt.org; accounturi=${calls.acmeAccount}; validationmethods=dns-01` },
        { flag: 0, tag: route53.CaaTag.ISSUEWILD, value: ';' },
        { flag: 0, tag: route53.CaaTag.IODEF, value: 'mailto:security@vettid.org' },
      ],
    });

    const topic = { bind: () => ({ alarmActionArn: props.topicArn }) };
    const says = (text: string) => `Calling service certificate renewer: ${text} (RUNBOOK "Calling service" → Alarms).`;
    const day = cdk.Duration.days(1);
    const own = (metricName: string, statistic: string, dimensionsMap?: Record<string, string>) =>
      new cloudwatch.Metric({ namespace, metricName, dimensionsMap, statistic, period: day });

    // tls-certificate (§10): under 20 % left, or any failed run (a day), or
    // no renew metric at all for 2 days (the schedule did not run). Two
    // alarms with no action of their own, one composite that mails.
    const short = new cloudwatch.Alarm(this, 'TlsLife', {
      alarmName: `${callsName(config)}-tls-certificate-life`,
      alarmDescription: says(`the held certificate has under ${CALLS_TLS_LIFE_ALARM} % of its lifetime left, or a run failed (part of tls-certificate)`),
      metric: new cloudwatch.MathExpression({
        label: 'short or failing',
        expression: `IF(FILL(life, 100) < ${CALLS_TLS_LIFE_ALARM} OR FILL(failed, 0) > 0, 1, 0)`,
        usingMetrics: { life: own('tls_life_left', 'Minimum'), failed: own('renew', 'Sum', { outcome: 'failed' }) },
        period: day,
      }),
      threshold: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    const silent = new cloudwatch.Alarm(this, 'TlsRuns', {
      alarmName: `${callsName(config)}-tls-certificate-runs`,
      alarmDescription: says('no renew metric for 2 days: the schedule did not run, or the function could not put its metrics (part of tls-certificate)'),
      metric: new cloudwatch.MathExpression({
        label: 'runs',
        expression: CALLS_RENEW_OUTCOMES.map((o) => `FILL(${o}, 0)`).join(' + '),
        usingMetrics: Object.fromEntries(CALLS_RENEW_OUTCOMES.map((o) => [o, own('renew', 'Sum', { outcome: o })])),
        period: day,
      }),
      threshold: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
      evaluationPeriods: 2,
      datapointsToAlarm: 2,
      treatMissingData: cloudwatch.TreatMissingData.BREACHING, // missing data breaches (§10)
    });
    const certificate = new cloudwatch.CompositeAlarm(this, 'TlsCertificate', {
      compositeAlarmName: `${callsName(config)}-tls-certificate`,
      alarmDescription: says('the TURN server\'s certificate is short of life, a renewal failed, or the renewer has not run for 2 days. Invoke the renewer with renew and read its log'),
      alarmRule: cloudwatch.AlarmRule.anyOf(short, silent),
    });
    certificate.addAlarmAction(topic);
    certificate.addOkAction(topic);

    // renewer-errors (§10): any error of the function; it is never retried.
    const errors = new cloudwatch.Alarm(this, 'Errors', {
      alarmName: `${callsName(config)}-renewer-errors`,
      alarmDescription: says('the renewer\'s function failed (it is never retried); its log names the step'),
      metric: fn.metricErrors({ period: cdk.Duration.minutes(5), statistic: 'Sum' }),
      threshold: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    errors.addAlarmAction(topic);

    // renewer-run-failed: the state machine's execution failed or timed out
    // (the Task's own failure, such as a refused invoke; the function's
    // errors above are the function's).
    const states = (metricName: string) => new cloudwatch.Metric({
      namespace: 'AWS/States', metricName, dimensionsMap: { StateMachineArn: machine.attrArn }, statistic: 'Sum', period: cdk.Duration.minutes(5),
    });
    const runFailed = new cloudwatch.Alarm(this, 'RunFailed', {
      alarmName: `${callsName(config)}-renewer-run-failed`,
      alarmDescription: says('the daily state machine\'s execution failed or timed out (the invoke was refused or the function failed); see its execution history'),
      metric: new cloudwatch.MathExpression({
        label: 'failed or timed out',
        expression: 'FILL(failed, 0) + FILL(timedOut, 0)',
        usingMetrics: { failed: states('ExecutionsFailed'), timedOut: states('ExecutionsTimedOut') },
        period: cdk.Duration.minutes(5),
      }),
      threshold: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    runFailed.addAlarmAction(topic);

    // renewer-schedule-failed: the rule could not start the state machine.
    const scheduleFailed = new cloudwatch.Alarm(this, 'ScheduleFailed', {
      alarmName: `${callsName(config)}-renewer-schedule-failed`,
      alarmDescription: says('the daily rule could not start the state machine (FailedInvocations); check the rule\'s role and target'),
      metric: new cloudwatch.Metric({
        namespace: 'AWS/Events', metricName: 'FailedInvocations', dimensionsMap: { RuleName: callsRenewerRuleName(config) },
        statistic: 'Sum', period: cdk.Duration.minutes(5),
      }),
      threshold: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    scheduleFailed.addAlarmAction(topic);
  }
}
