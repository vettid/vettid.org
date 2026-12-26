import * as cdk from 'aws-cdk-lib';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as scheduler from 'aws-cdk-lib/aws-scheduler';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as ssm from 'aws-cdk-lib/aws-ssm';
import { Construct } from 'constructs';
import { AppConfig, RELEASE_MONITOR_NAMES, ReleaseMonitorConfig, resourceName } from '../config';
import { COVERS } from '../constructs/job-alarms';

export interface VettidOrgReleaseMonitorStackProps extends cdk.StackProps {
  readonly config: AppConfig;
  readonly monitor: ReleaseMonitorConfig;
}

/**
 * The SSM parameter with the mailbox that the monitor writes to. The owner
 * creates it before the first deploy; the address is in no file of this
 * repository, which is public.
 */
export const RELEASE_MONITOR_MAIL_PARAM = '/vettid-org/release-monitor/mail';

/** The minute of each hour at which a name's run starts, apart from the full hour's rush. */
const MINUTE: Record<(typeof RELEASE_MONITOR_NAMES)[number], number> = { staging: 23, repository: 53 };

/**
 * Whole clock hours without a sign of life until the alarm, which so comes 3
 * to 4 hours after the last one. Between two healthy runs there are at most
 * 60 + 56 minutes (a short run, then one at its limit,
 * scripts/release-log-monitor aws.go), and 176 with one failed run between
 * them, which is less than three whole hours: so one bad run raises none.
 * Two in a row can, and three do.
 */
export const RELEASE_MONITOR_SILENT_HOURS = 3;

/** Old versions of a state are kept this long, to put one back (RUNBOOK). */
const OLD_STATES = cdk.Duration.days(14);

/**
 * The release log monitor (scripts/release-log-monitor, VAULT-RELEASES §7.1
 * "The monitor", RUNBOOK "Release log monitor") as a Fargate task, once an
 * hour for each name that context `releaseMonitorSchedules` lists. None is
 * listed until the first runs by hand and the drills are done.
 *
 *  - **State:** one object per name in a bucket of its own. A put without
 *    `If-Match` or `If-None-Match` is refused to everyone, so nobody undoes
 *    another run's work unseen.
 *  - **Mail:** a topic of its own with the owner's mailbox alone. The
 *    silence alarm goes to the security alerts instead: a subscription that
 *    ended must not take its own alarm along.
 *  - **Rights:** the task role has what the program calls and nothing else.
 *    It can't delete a state or read an old version, and has no key and no
 *    role in another account.
 *  - **Network:** public subnets without NAT, as the relay. Nothing may
 *    connect in; HTTPS alone goes out.
 */
export class VettidOrgReleaseMonitorStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: VettidOrgReleaseMonitorStackProps) {
    super(scope, id, props);
    const { config, monitor } = props;
    const name = resourceName(config, 'release-monitor');

    // Kept for life, but not when the deploy that creates them fails: their names would block the next one.
    const retainOnceCreated = cdk.RemovalPolicy.RETAIN_ON_UPDATE_OR_DELETE;

    // ---- State ----------------------------------------------------------------
    const states = new s3.Bucket(this, 'States', {
      bucketName: `${name}-${this.account}`,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      versioned: true,
      removalPolicy: retainOnceCreated,
      lifecycleRules: [{ noncurrentVersionExpiration: OLD_STATES, abortIncompleteMultipartUploadAfter: cdk.Duration.days(1) }],
    });
    states.addToResourcePolicy(new iam.PolicyStatement({
      sid: 'OnlyConditionalWrites',
      effect: iam.Effect.DENY,
      principals: [new iam.AnyPrincipal()],
      actions: ['s3:PutObject'],
      resources: [states.arnForObjects('*')],
      conditions: {
        Null: { 's3:if-match': 'true', 's3:if-none-match': 'true' },
        // The parts of a multipart upload carry no condition; its completion does.
        Bool: { 's3:ObjectCreationOperation': 'true' },
      },
    }));

    // ---- Mail -----------------------------------------------------------------
    const topic = new sns.Topic(this, 'Mail', { topicName: name, displayName: 'VettID release log', enforceSSL: true });
    // CloudFormation can only ask for the confirmation. That ending the
    // subscription then needs a sign-in is the owner's step (RUNBOOK).
    new sns.CfnSubscription(this, 'Owner', {
      topicArn: topic.topicArn,
      protocol: 'email',
      endpoint: ssm.StringParameter.valueForStringParameter(this, RELEASE_MONITOR_MAIL_PARAM),
    });

    // ---- Network --------------------------------------------------------------
    const vpc = new ec2.Vpc(this, 'Vpc', {
      ipAddresses: ec2.IpAddresses.cidr('10.47.0.0/26'),
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [{ name: 'public', subnetType: ec2.SubnetType.PUBLIC, cidrMask: 27 }],
      gatewayEndpoints: { S3: { service: ec2.GatewayVpcEndpointAwsService.S3 } },
    });
    const sg = new ec2.SecurityGroup(this, 'TaskSg', { vpc, description: 'release log monitor task: nothing in, HTTPS out', allowAllOutbound: false });
    sg.addEgressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), 'HTTPS: Rekor, GitHub, Healthchecks, AWS, the image registry');

    // ---- Task -----------------------------------------------------------------
    const cluster = new ecs.Cluster(this, 'Cluster', { clusterName: name, vpc, containerInsightsV2: ecs.ContainerInsights.DISABLED });
    const taskDef = new ecs.FargateTaskDefinition(this, 'Task', {
      family: name,
      cpu: 256,
      memoryLimitMiB: 1024, // measured: 387 MB with the largest state, and git 250 more
      runtimePlatform: { cpuArchitecture: ecs.CpuArchitecture.ARM64, operatingSystemFamily: ecs.OperatingSystemFamily.LINUX },
    });
    const allow = (sid: string, actions: string[], resources: string[], conditions?: Record<string, unknown>) =>
      taskDef.taskRole.addToPrincipalPolicy(new iam.PolicyStatement({ sid, actions, resources, ...(conditions ? { conditions: conditions as any } : {}) }));
    allow('States', ['s3:GetObject', 's3:PutObject'], RELEASE_MONITOR_NAMES.map((n) => states.arnForObjects(`${n}.json`)));
    // Without it S3 answers 403 for a state that is not there, and that is
    // told apart from "no state". It has no condition on a prefix: a read
    // names none. The bucket holds nothing but the states.
    allow('NoStateIsNotRefused', ['s3:ListBucket'], [states.bucketArn]);
    allow('Mail', ['sns:Publish', 'sns:ListSubscriptionsByTopic'], [topic.topicArn]);
    allow('Heartbeat', ['cloudwatch:PutMetricData'], ['*'], { StringEquals: { 'cloudwatch:namespace': METRIC_NAMESPACE } });

    const logGroup = new logs.LogGroup(this, 'Runs', {
      logGroupName: `/vettid-org/${config.stage}/release-monitor`,
      retention: logs.RetentionDays.THREE_MONTHS,
      removalPolicy: retainOnceCreated,
    });
    const container = taskDef.addContainer(CONTAINER, {
      image: ecs.ContainerImage.fromRegistry(monitor.image),
      essential: true,
      readonlyRootFilesystem: true,
      environment: { AWS_REGION: this.region, MONITOR_BUCKET: states.bucketName, MONITOR_TOPIC: topic.topicArn, MONITOR_MAILBOXES: '1' },
      // Injected at the task's start by its execution role, which may read this one secret.
      secrets: { MONITOR_PINGS: ecs.Secret.fromSecretsManager(secretsmanager.Secret.fromSecretCompleteArn(this, 'Pings', monitor.pingsSecretArn)) },
      logging: ecs.LogDrivers.awsLogs({ logGroup, streamPrefix: 'run' }),
      stopTimeout: cdk.Duration.seconds(120), // Fargate's most: a stopped run still saves and sends
    });
    // The clone's place, new for each run. The image declares it as a volume
    // that its user (65532) owns, and Fargate takes that over.
    taskDef.addVolume({ name: 'work' });
    container.addMountPoints({ sourceVolume: 'work', containerPath: '/work', readOnly: false });

    // ---- Schedules and silence alarms -------------------------------------------
    const group = new scheduler.CfnScheduleGroup(this, 'Schedules', { name });
    const starter = new iam.Role(this, 'SchedulerRole', {
      description: 'EventBridge Scheduler starts the release log monitor, and nothing else',
      assumedBy: new iam.ServicePrincipal('scheduler.amazonaws.com', {
        conditions: { StringEquals: { 'aws:SourceAccount': this.account, 'aws:SourceArn': group.attrArn } },
      }),
    });
    const start = new iam.Policy(this, 'StartTask', {
      roles: [starter],
      statements: [
        new iam.PolicyStatement({
          actions: ['ecs:RunTask'],
          resources: [taskDef.taskDefinitionArn],
          conditions: { ArnEquals: { 'ecs:cluster': cluster.clusterArn } },
        }),
        new iam.PolicyStatement({
          actions: ['iam:PassRole'],
          resources: [taskDef.taskRole.roleArn, taskDef.obtainExecutionRole().roleArn],
          conditions: { StringEquals: { 'iam:PassedToService': 'ecs-tasks.amazonaws.com' } },
        }),
      ],
    });
    // The security alerts' topic (VettidOrgAuditStack; its policy admits this account's alarms).
    const action = { bind: () => ({ alarmActionArn: `arn:${this.partition}:sns:${this.region}:${this.account}:${resourceName(config, 'security-alerts')}` }) };

    for (const n of RELEASE_MONITOR_NAMES) {
      const cid = n[0].toUpperCase() + n.slice(1);
      const schedule = new scheduler.CfnSchedule(this, `${cid}Schedule`, {
        name: n,
        groupName: group.ref,
        description: `Release log monitor, ${n}: once an hour (context releaseMonitorSchedules)`,
        scheduleExpression: `cron(${MINUTE[n]} * * * ? *)`,
        flexibleTimeWindow: { mode: 'OFF' },
        state: monitor.schedules.includes(n) ? 'ENABLED' : 'DISABLED',
        target: {
          arn: cluster.clusterArn,
          roleArn: starter.roleArn,
          input: JSON.stringify({ containerOverrides: [{ name: CONTAINER, command: ['-channel', n] }] }),
          retryPolicy: { maximumRetryAttempts: 0 }, // the next hour is the retry
          ecsParameters: {
            taskDefinitionArn: taskDef.taskDefinitionArn,
            taskCount: 1,
            launchType: 'FARGATE',
            networkConfiguration: {
              awsvpcConfiguration: { subnets: vpc.publicSubnets.map((s) => s.subnetId), securityGroups: [sg.securityGroupId], assignPublicIp: 'ENABLED' },
            },
          },
        },
      });
      schedule.node.addDependency(start);

      const alarm = new cloudwatch.Alarm(this, `${cid}Silent`, {
        alarmName: resourceName(config, `job-silent-release-monitor-${n}`),
        alarmDescription: `The release log monitor has given no sign of life for "${n}" for ${RELEASE_MONITOR_SILENT_HOURS} whole clock hours (so 3 to 4 hours): it is not started, fails, or could not check, save or send. Meanwhile nobody may be told of a use of a manifest key. It is in ALARM until the first good run and while the schedule is off, by design (RUNBOOK "Release log monitor"). OK when a run is good.`,
        metric: new cloudwatch.Metric({ namespace: METRIC_NAMESPACE, metricName: 'Heartbeat', dimensionsMap: { Name: n }, statistic: 'SampleCount', period: cdk.Duration.hours(1) }),
        threshold: 1,
        comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
        evaluationPeriods: RELEASE_MONITOR_SILENT_HOURS,
        datapointsToAlarm: RELEASE_MONITOR_SILENT_HOURS,
        treatMissingData: cloudwatch.TreatMissingData.BREACHING,
        // Exactly these hours. A sliding window looks further back than its periods where data is missing, and so alarms later.
        evaluationWindow: cloudwatch.EvaluationWindow.wallClockWindow(),
      });
      alarm.addAlarmAction(action);
      alarm.addOkAction(action);
      (alarm.node.defaultChild as cloudwatch.CfnAlarm).addMetadata(COVERS, this.getLogicalId(schedule));
    }

    // What a run by hand needs (RUNBOOK "First start").
    new cdk.CfnOutput(this, 'Bucket', { value: states.bucketName });
    new cdk.CfnOutput(this, 'TopicArn', { value: topic.topicArn });
    new cdk.CfnOutput(this, 'Network', {
      value: `awsvpcConfiguration={subnets=[${vpc.publicSubnets.map((s) => s.subnetId).join(',')}],securityGroups=[${sg.securityGroupId}],assignPublicIp=ENABLED}`,
    });
  }
}

/** As in scripts/release-log-monitor/aws.go. */
const METRIC_NAMESPACE = 'VettID/ReleaseLogMonitor';
const CONTAINER = 'Monitor';
