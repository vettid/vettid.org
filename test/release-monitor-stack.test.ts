import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildApp } from '../lib/app';
import { AppConfig, loadConfig, ORG, RELEASE_MONITOR_NAMES } from '../lib/config';
import { COVERS } from '../lib/constructs/job-alarms';
import { RELEASE_MONITOR_MAIL_PARAM, RELEASE_MONITOR_SILENT_HOURS, VettidOrgReleaseMonitorStack } from '../lib/stacks/release-monitor-stack';

const IMAGE = 'ghcr.io/vettid/release-log-monitor@sha256:' + 'a'.repeat(64);
const SECRET = `arn:aws:secretsmanager:us-east-1:${ORG.management}:secret:vettid/release-monitor/pings-AbCdEf`;
const env = { account: ORG.management, region: 'us-east-1' };
const root = join(__dirname, '..');

const cfg = (context: Record<string, unknown>): AppConfig => loadConfig(new cdk.App({ context }).node);
// CDK's switches as in a real deploy: they change roles and policies.
const flags = Object.fromEntries(Object.entries(JSON.parse(readFileSync(join(root, 'cdk.json'), 'utf8')).context).filter(([k]) => k.startsWith('@aws-cdk/')));
const stack = (context: Record<string, unknown> = {}) => {
  const app = new cdk.App({ context: { ...flags, releaseMonitorImage: IMAGE, releaseMonitorPingsSecretArn: SECRET, ...context } });
  const config = loadConfig(app.node);
  return Template.fromStack(new VettidOrgReleaseMonitorStack(app, 'Monitor', { config, monitor: config.releaseMonitor!, env }));
};
type Res = { Type: string; Properties: any; Metadata?: Record<string, unknown>; DeletionPolicy?: string; UpdateReplacePolicy?: string; DependsOn?: string[] };
const of = (t: Template, type: string) => Object.entries(t.findResources(type) as Record<string, Res>);
const one = (t: Template, type: string) => {
  const all = of(t, type);
  expect(all).toHaveLength(1);
  return all[0];
};

const t = stack();
const go = (file: string) => readFileSync(join(root, 'scripts/release-log-monitor', file), 'utf8');

describe('configuration', () => {
  test('without an image there is no stack; the schedules are off unless they are listed', () => {
    expect(cfg({}).releaseMonitor).toBeUndefined();
    const m = (schedules?: unknown) => cfg({ releaseMonitorImage: IMAGE, releaseMonitorPingsSecretArn: SECRET, releaseMonitorSchedules: schedules }).releaseMonitor!.schedules;
    expect(m()).toEqual([]);
    expect(m('')).toEqual([]);
    expect(m('staging, repository')).toEqual(['staging', 'repository']);
    expect(() => m('prod')).toThrow(/releaseMonitorSchedules/);
    expect(cfg({ stage: 'staging', releaseMonitorImage: IMAGE, releaseMonitorPingsSecretArn: SECRET }).releaseMonitor).toBeUndefined();
  });

  test.each([
    [{ releaseMonitorImage: 'ghcr.io/vettid/release-log-monitor:master', releaseMonitorPingsSecretArn: SECRET }, /releaseMonitorImage/],
    [{ releaseMonitorImage: IMAGE.replace('release-log-monitor', 'vettid-relay'), releaseMonitorPingsSecretArn: SECRET }, /releaseMonitorImage/],
    [{ releaseMonitorImage: IMAGE.replace('vettid/', 'other/'), releaseMonitorPingsSecretArn: SECRET }, /releaseMonitorImage/],
    [{ releaseMonitorImage: IMAGE }, /releaseMonitorPingsSecretArn/],
    [{ releaseMonitorImage: IMAGE, releaseMonitorPingsSecretArn: SECRET.slice(0, -7) + '"' }, /releaseMonitorPingsSecretArn/],
    [{ releaseMonitorSchedules: 'staging' }, /releaseMonitorImage/],
  ])('refuses %j', (context, message) => {
    expect(() => cfg(context)).toThrow(message);
  });

  test('the app has the stack only with an image, in the main account, protected', () => {
    const build = (context: Record<string, unknown>) => {
      const app = new cdk.App({ context: { 'aws:cdk:bundling-stacks': [], relayImage: 'ghcr.io/vettid/vettid-relay@sha256:' + 'a'.repeat(64), ...context } });
      buildApp(app);
      return app.node.tryFindChild('VettidOrgReleaseMonitorStack') as cdk.Stack | undefined;
    };
    expect(build({})).toBeUndefined();
    const s = build({ releaseMonitorImage: IMAGE, releaseMonitorPingsSecretArn: SECRET })!;
    expect(s.account).toBe(ORG.management);
    expect(s.terminationProtection).toBe(true);
  });
});

describe('state', () => {
  test('private, encrypted, versioned, kept; old versions go after 14 days', () => {
    const [, b] = one(t, 'AWS::S3::Bucket');
    expect(b).toMatchObject({ DeletionPolicy: 'RetainExceptOnCreate', UpdateReplacePolicy: 'Retain' });
    expect(b.Properties).toMatchObject({
      BucketName: `vettid-org-release-monitor-${ORG.management}`,
      VersioningConfiguration: { Status: 'Enabled' },
      PublicAccessBlockConfiguration: { BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true },
      OwnershipControls: { Rules: [{ ObjectOwnership: 'BucketOwnerEnforced' }] },
      BucketEncryption: { ServerSideEncryptionConfiguration: [{ ServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' } }] },
      LifecycleConfiguration: { Rules: [{ NoncurrentVersionExpiration: { NoncurrentDays: 14 }, Status: 'Enabled' }] },
    });
    // The current state never expires.
    expect(JSON.stringify(b.Properties.LifecycleConfiguration)).not.toContain('ExpirationInDays');
  });

  test('a put without a condition is refused to everyone, and so is plain HTTP', () => {
    const [, p] = one(t, 'AWS::S3::BucketPolicy');
    const s = p.Properties.PolicyDocument.Statement as any[];
    const [bucket] = one(t, 'AWS::S3::Bucket');
    expect(p.Properties.Bucket).toEqual({ Ref: bucket });
    expect(s.find((x) => x.Sid === 'OnlyConditionalWrites')).toMatchObject({
      Effect: 'Deny', Principal: { AWS: '*' }, Action: 's3:PutObject',
      Resource: { 'Fn::Join': ['', [{ 'Fn::GetAtt': [bucket, 'Arn'] }, '/*']] },
      Condition: { Null: { 's3:if-match': 'true', 's3:if-none-match': 'true' }, Bool: { 's3:ObjectCreationOperation': 'true' } },
    });
    expect(s.some((x) => x.Effect === 'Deny' && x.Condition?.Bool?.['aws:SecureTransport'] === 'false')).toBe(true);
    expect(s.every((x) => x.Effect === 'Deny')).toBe(true);
  });
});

describe('mail', () => {
  test('one mailbox, whose address comes from SSM at deploy time', () => {
    const [topic] = one(t, 'AWS::SNS::Topic');
    const [, s] = one(t, 'AWS::SNS::Subscription');
    expect(s.Properties).toMatchObject({ Protocol: 'email', TopicArn: { Ref: topic } });
    const param = t.toJSON().Parameters[s.Properties.Endpoint.Ref];
    expect(param).toMatchObject({ Type: 'AWS::SSM::Parameter::Value<String>', Default: RELEASE_MONITOR_MAIL_PARAM });
  });

  test('the topic takes nothing over plain HTTP, and lets nobody else in', () => {
    const [topic] = one(t, 'AWS::SNS::Topic');
    const [, p] = one(t, 'AWS::SNS::TopicPolicy');
    expect(p.Properties.Topics).toEqual([{ Ref: topic }]);
    expect(p.Properties.PolicyDocument.Statement).toEqual([
      { Sid: 'AllowPublishThroughSSLOnly', Effect: 'Deny', Principal: '*', Action: 'sns:Publish', Resource: { Ref: topic }, Condition: { Bool: { 'aws:SecureTransport': 'false' } } },
    ]);
  });

  test('no mail address is in the template or in the monitor\'s files', () => {
    const address = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/;
    expect(JSON.stringify(t.toJSON())).not.toMatch(address);
    expect(readFileSync(join(root, 'lib/stacks/release-monitor-stack.ts'), 'utf8')).not.toMatch(address);
    for (const f of readdirSync(join(root, 'scripts/release-log-monitor')).filter((x) => x.endsWith('.go') && !x.endsWith('_test.go'))) {
      expect({ f, address: address.exec(go(f))?.[0] }).toEqual({ f, address: undefined });
    }
  });
});

describe('logs', () => {
  test('every run of 90 days, kept with the stack gone', () => {
    const [, g] = one(t, 'AWS::Logs::LogGroup');
    expect(g).toMatchObject({ DeletionPolicy: 'RetainExceptOnCreate', UpdateReplacePolicy: 'Retain', Properties: { LogGroupName: '/vettid-org/prod/release-monitor', RetentionInDays: 90 } });
  });
});

describe('rights', () => {
  test('no role has more than its statements below; only CDK\'s own function has a managed policy', () => {
    const roles = of(t, 'AWS::IAM::Role');
    expect(roles).toHaveLength(4);
    const own = roles.filter(([id]) => id.startsWith('CustomVpcRestrictDefaultSG'));
    expect(own).toHaveLength(1);
    for (const [id, r] of roles.filter((x) => x !== own[0])) {
      expect({ id, managed: r.Properties.ManagedPolicyArns, inline: r.Properties.Policies }).toEqual({ id, managed: undefined, inline: undefined });
    }
    expect(own[0][1].Properties.ManagedPolicyArns).toEqual([{ 'Fn::Sub': 'arn:${AWS::Partition}:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole' }]);
    expect(of(t, 'AWS::IAM::ManagedPolicy')).toEqual([]);
  });

  const statements = (role: string) =>
    of(t, 'AWS::IAM::Policy').filter(([, p]) => (p.Properties.Roles as any[]).some((r) => r.Ref === role)).flatMap(([, p]) => p.Properties.PolicyDocument.Statement as any[]);
  const [taskId, task] = one(t, 'AWS::ECS::TaskDefinition');
  const taskRole = task.Properties.TaskRoleArn['Fn::GetAtt'][0] as string;
  const execRole = task.Properties.ExecutionRoleArn['Fn::GetAtt'][0] as string;

  test('the task: its three calls on its own things, nothing more', () => {
    const [bucket] = one(t, 'AWS::S3::Bucket');
    const [topic] = one(t, 'AWS::SNS::Topic');
    const object = (n: string) => ({ 'Fn::Join': ['', [{ 'Fn::GetAtt': [bucket, 'Arn'] }, `/${n}.json`]] });
    expect(statements(taskRole)).toEqual([
      { Sid: 'States', Effect: 'Allow', Action: ['s3:GetObject', 's3:PutObject'], Resource: [...RELEASE_MONITOR_NAMES].sort().map(object) },
      { Sid: 'NoStateIsNotRefused', Effect: 'Allow', Action: 's3:ListBucket', Resource: { 'Fn::GetAtt': [bucket, 'Arn'] } },
      { Sid: 'Mail', Effect: 'Allow', Action: ['sns:ListSubscriptionsByTopic', 'sns:Publish'], Resource: { Ref: topic } },
      { Sid: 'Heartbeat', Effect: 'Allow', Action: 'cloudwatch:PutMetricData', Resource: '*', Condition: { StringEquals: { 'cloudwatch:namespace': 'VettID/ReleaseLogMonitor' } } },
    ]);
    const role = t.findResources('AWS::IAM::Role')[taskRole] as Res;
    expect(role.Properties.ManagedPolicyArns).toBeUndefined();
  });

  test('its start: one log group and one secret', () => {
    const [group] = one(t, 'AWS::Logs::LogGroup');
    expect(statements(execRole).map((s) => [s.Action, s.Resource])).toEqual([
      [['logs:CreateLogStream', 'logs:PutLogEvents'], { 'Fn::GetAtt': [group, 'Arn'] }],
      [['secretsmanager:DescribeSecret', 'secretsmanager:GetSecretValue'], SECRET],
    ]);
  });

  test('the scheduler: this task in this cluster, with these two roles', () => {
    const [cluster] = one(t, 'AWS::ECS::Cluster');
    const [group] = one(t, 'AWS::Scheduler::ScheduleGroup');
    const role = of(t, 'AWS::Scheduler::Schedule')[0][1].Properties.Target.RoleArn['Fn::GetAtt'][0];
    expect(statements(role)).toEqual([
      { Effect: 'Allow', Action: 'ecs:RunTask', Resource: { Ref: taskId }, Condition: { ArnEquals: { 'ecs:cluster': { 'Fn::GetAtt': [cluster, 'Arn'] } } } },
      { Effect: 'Allow', Action: 'iam:PassRole', Resource: [{ 'Fn::GetAtt': [execRole, 'Arn'] }, { 'Fn::GetAtt': [taskRole, 'Arn'] }], Condition: { StringEquals: { 'iam:PassedToService': 'ecs-tasks.amazonaws.com' } } },
    ]);
    expect((t.findResources('AWS::IAM::Role')[role] as Res).Properties.AssumeRolePolicyDocument.Statement).toEqual([
      { Effect: 'Allow', Action: 'sts:AssumeRole', Principal: { Service: 'scheduler.amazonaws.com' }, Condition: { StringEquals: { 'aws:SourceAccount': ORG.management, 'aws:SourceArn': { 'Fn::GetAtt': [group, 'Arn'] } } } },
    ]);
  });
});

describe('task', () => {
  const [, task] = one(t, 'AWS::ECS::TaskDefinition');
  const c = task.Properties.ContainerDefinitions[0];

  test('pinned by digest, arm64, 1 GB, read-only but for /work, 120 s to stop', () => {
    expect(task.Properties).toMatchObject({ Cpu: '256', Memory: '1024', RequiresCompatibilities: ['FARGATE'], RuntimePlatform: { CpuArchitecture: 'ARM64' }, Volumes: [{ Name: 'work' }] });
    expect(task.Properties.ContainerDefinitions).toHaveLength(1);
    expect(c).toMatchObject({ Image: IMAGE, ReadonlyRootFilesystem: true, StopTimeout: 120, MountPoints: [{ ContainerPath: '/work', ReadOnly: false, SourceVolume: 'work' }] });
    expect(c.EntryPoint).toBeUndefined(); // the image's: -host aws -clone -fetch
    expect(c.PortMappings).toBeUndefined();
  });

  test('has every variable that the program reads; the pings\' addresses as a secret', () => {
    const read = new Set([...go('aws.go').matchAll(/(?:need|env)\("([A-Z_]+)"\)/g)].map((m) => m[1]));
    read.delete('AWS_CONTAINER_CREDENTIALS_RELATIVE_URI'); // ECS sets it
    const given = [...c.Environment, ...c.Secrets].map((e: any) => e.Name);
    expect(given.sort()).toEqual([...read].sort());
    expect(c.Secrets).toEqual([{ Name: 'MONITOR_PINGS', ValueFrom: SECRET }]);
    expect(Object.fromEntries(c.Environment.map((e: any) => [e.Name, e.Value]))).toEqual({
      AWS_REGION: 'us-east-1',
      MONITOR_BUCKET: { Ref: one(t, 'AWS::S3::Bucket')[0] },
      MONITOR_TOPIC: { Ref: one(t, 'AWS::SNS::Topic')[0] },
      MONITOR_MAILBOXES: '1',
    });
  });

  test('nothing may connect; HTTPS alone goes out', () => {
    const [, sg] = one(t, 'AWS::EC2::SecurityGroup');
    expect(sg.Properties.SecurityGroupIngress).toBeUndefined();
    expect(sg.Properties.SecurityGroupEgress).toMatchObject([{ IpProtocol: 'tcp', FromPort: 443, ToPort: 443 }]);
    expect(of(t, 'AWS::EC2::SecurityGroupIngress')).toEqual([]);
    expect(of(t, 'AWS::EC2::NatGateway')).toEqual([]);
  });
});

describe('schedules and alarms', () => {
  const states = (x: Template) => Object.fromEntries(of(x, 'AWS::Scheduler::Schedule').map(([, s]) => [s.Properties.Name, s.Properties.State]));

  test('off by default; each is switched on by its name', () => {
    expect(states(t)).toEqual({ staging: 'DISABLED', repository: 'DISABLED' });
    expect(states(stack({ releaseMonitorSchedules: 'staging' }))).toEqual({ staging: 'ENABLED', repository: 'DISABLED' });
  });

  test.each([...RELEASE_MONITOR_NAMES])('%s: hourly, one task for this name, no retry, and an alarm for its silence', (n) => {
    const [id, s] = of(t, 'AWS::Scheduler::Schedule').find(([, x]) => x.Properties.Name === n)!;
    expect(s.Properties.ScheduleExpression).toMatch(/^cron\(\d+ \* \* \* \? \*\)$/);
    expect(s.Properties.Target).toMatchObject({
      Arn: { 'Fn::GetAtt': [one(t, 'AWS::ECS::Cluster')[0], 'Arn'] },
      RetryPolicy: { MaximumRetryAttempts: 0 },
      EcsParameters: { LaunchType: 'FARGATE', TaskCount: 1, TaskDefinitionArn: { Ref: one(t, 'AWS::ECS::TaskDefinition')[0] } },
    });
    expect(s.Properties.Target.EcsParameters.NetworkConfiguration.AwsvpcConfiguration).toEqual({
      AssignPublicIp: 'ENABLED',
      SecurityGroups: [{ 'Fn::GetAtt': [one(t, 'AWS::EC2::SecurityGroup')[0], 'GroupId'] }],
      Subnets: of(t, 'AWS::EC2::Subnet').map(([subnet]) => ({ Ref: subnet })),
    });
    // The role's trust names the group: outside it nothing would start.
    expect(s.Properties.GroupName).toEqual({ Ref: one(t, 'AWS::Scheduler::ScheduleGroup')[0] });
    expect(s.Properties.FlexibleTimeWindow).toEqual({ Mode: 'OFF' });
    expect(s.DependsOn).toEqual([expect.stringMatching(/^StartTask/)]);
    const { containerOverrides } = JSON.parse(s.Properties.Target.Input);
    const [, task] = one(t, 'AWS::ECS::TaskDefinition');
    expect(containerOverrides).toEqual([{ name: task.Properties.ContainerDefinitions[0].Name, command: ['-channel', n] }]);

    const alarm = of(t, 'AWS::CloudWatch::Alarm').filter(([, a]) => a.Metadata?.[COVERS] === id);
    expect(alarm).toHaveLength(1);
    expect(alarm[0][1].Properties).toMatchObject({
      AlarmName: `vettid-org-job-silent-release-monitor-${n}`,
      Namespace: 'VettID/ReleaseLogMonitor', MetricName: 'Heartbeat', Dimensions: [{ Name: 'Name', Value: n }],
      Statistic: 'SampleCount', Period: 3600, EvaluationPeriods: 3, DatapointsToAlarm: 3, Threshold: 1,
      ComparisonOperator: 'LessThanThreshold', TreatMissingData: 'breaching',
      EvaluationWindow: { WallClockWindow: {} },
    });
    for (const actions of [alarm[0][1].Properties.AlarmActions, alarm[0][1].Properties.OKActions]) {
      expect(JSON.stringify(actions)).toContain(':vettid-org-security-alerts');
    }
    expect(alarm[0][1].Properties.AlarmDescription).toContain('in ALARM until the first good run');
  });

  test('the metric and the names are the program\'s, and the alarm waits longer than healthy runs are apart', () => {
    expect(go('aws.go')).toContain('metricNamespace, metricName = "VettID/ReleaseLogMonitor", "Heartbeat"');
    expect(go('aws.go')).toContain('Name: aws.String("Name"), Value: &name');
    for (const n of RELEASE_MONITOR_NAMES) expect(go('config.go') + go('rules.go')).toContain(`"${n}"`);
    const kill = Number(/awsRunTime, awsKillTime = \d+ \* time\.Minute, (\d+) \* time\.Minute/.exec(go('aws.go'))![1]);
    expect(kill).toBeLessThan(60); // over before the next one of its name starts
    expect(RELEASE_MONITOR_SILENT_HOURS * 60).toBeGreaterThan(2 * 60 + kill); // with one failed run between two
  });
});
