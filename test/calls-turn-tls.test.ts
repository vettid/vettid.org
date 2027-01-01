import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { createHash } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from '../lib/app';
import { CALLS_ISSUER_RELEASES_WITHOUT_TURNS, loadConfig } from '../lib/config';

/**
 * TURN over TLS on 443, the switch (CALLING-SERVICE 0.3.0 §8.2, §8.5, §10;
 * runbook 10 step 7): context `stagingCallsTurnTls`. Off, every template is
 * the one without the switch; on, exactly the TLS pieces are added.
 */
const STAGING = '347272280361';
const IMAGE = `ghcr.io/vettid/vettid-calls/turn@sha256:${'7528fce9599517476f3f7d409d311c0dd4bce7f47029623fa4ab2a3b179f88a7'}`;
const ACCOUNT = 'https://acme-v02.api.letsencrypt.org/acme/acct/123456789';
const cfg = (context: Record<string, unknown>) => loadConfig(new cdk.App({ context }).node);
const of = (json: any, type: string): any[] => Object.values<any>(json.Resources ?? {}).filter((r) => r.Type === type);

function synth(context: Record<string, unknown>) {
  const app = new cdk.App({ context: { 'aws:cdk:bundling-stacks': [], ...context } });
  buildApp(app);
  const out = new Map<string, any>();
  for (const c of app.node.children) if (c instanceof cdk.Stack) out.set(c.stackName, Template.fromStack(c).toJSON());
  return out;
}

/** Fn::Join and Ref AWS::Partition resolved; other Refs and GetAtt named. */
const resolve = (x: any): any => {
  if (Array.isArray(x)) return x.map(resolve);
  if (x && typeof x === 'object') {
    if ('Fn::Join' in x) return x['Fn::Join'][1].map(resolve).join(x['Fn::Join'][0]);
    if ('Ref' in x) return x.Ref === 'AWS::Partition' ? 'aws' : `ref:${x.Ref}`;
    if ('Fn::GetAtt' in x) return `att:${x['Fn::GetAtt'].join('.')}`;
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, resolve(v)]));
  }
  return x;
};
/** User data as text (intrinsics become `<…>`). */
const text = (v: any): string => {
  if (typeof v === 'string') return v;
  if (v?.['Fn::Base64'] !== undefined) return text(v['Fn::Base64']);
  if (v?.['Fn::Join']) return v['Fn::Join'][1].map(text).join('');
  return `<${JSON.stringify(v)}>`;
};

const dir = mkdtempSync(join(tmpdir(), 'calls-turn-tls-'));
const file = (name: string, body: string) => {
  const p = join(dir, name);
  writeFileSync(p, body);
  return { p, sha: createHash('sha256').update(body).digest('hex') };
};
const issuer = file('issuer.zip', 'not really an issuer');
const renewer = file('renewer.zip', 'not really a renewer');
const issuerFrom = (release: string) => ({
  stagingCallsIssuer: `https://github.com/vettid/vettid-calls/releases/download/${release}/vettid-calls-issuer-linux-arm64.zip@sha256:${issuer.sha}`,
  stagingCallsIssuerFile: issuer.p,
});
/** Everything runbook 10 steps 1–6 leave in place, the switch not given. */
const READY = {
  stage: 'staging', callsStages: 'staging', stagingCallsTurnImage: IMAGE, ...issuerFrom('issuer-d40a97211601'),
  stagingCallsRenewer: `https://github.com/vettid/vettid-calls/releases/download/issuer-f2089a95f3ac/vettid-calls-renewer-linux-arm64.zip@sha256:${renewer.sha}`,
  stagingCallsRenewerFile: renewer.p,
  stagingCallsAcmeAccount: ACCOUNT,
};

const STATUS = '/vettid-org/staging/calls/turns-status';
const STATUS_ARN = `arn:aws:ssm:us-east-1:${STAGING}:parameter${STATUS}`;
const CERT_ARN = `arn:aws:secretsmanager:us-east-1:${STAGING}:secret:vettid-org/staging/calls/tls-cert-??????`;
const TLS_ALARMS = ['turn-no-tls', 'turn-tls-served', 'turn-tls-status', 'turns-not-listed'].map((n) => `vettid-org-staging-calls-${n}`);

const statements = (svc: any, role: string): any[] => of(svc, 'AWS::IAM::Policy')
  .filter((p) => p.Properties.Roles.some((r: any) => r.Ref?.startsWith(role)))
  .flatMap((p) => resolve(p.Properties.PolicyDocument.Statement));
const roleOf = (svc: any, prefix: string) => Object.keys(svc.Resources).find((k) => k.startsWith(prefix) && svc.Resources[k].Type === 'AWS::IAM::Role')!;
const userData = (svc: any) => text(of(svc, 'AWS::EC2::LaunchTemplate')[0].Properties.LaunchTemplateData.UserData);
const ingress = (svc: any) => of(svc, 'AWS::EC2::SecurityGroup')[0].Properties.SecurityGroupIngress
  .map((r: any) => `${r.IpProtocol} ${r.FromPort}-${r.ToPort} ${r.CidrIp ?? r.CidrIpv6}`).sort();
const issuerFn = (svc: any) => of(svc, 'AWS::Lambda::Function').find((f) => f.Properties.FunctionName === 'vettid-org-staging-calls-issuer');

describe('context stagingCallsTurnTls', () => {
  test('off by default; true or false, as a boolean or a string', () => {
    expect(cfg(READY).calls?.turnTls).toBe(false);
    for (const v of [true, 'true']) expect(cfg({ ...READY, stagingCallsTurnTls: v }).calls?.turnTls).toBe(true);
    for (const v of [false, 'false']) expect(cfg({ ...READY, stagingCallsTurnTls: v }).calls?.turnTls).toBe(false);
    expect(() => cfg({ ...READY, stagingCallsTurnTls: 'yes' })).toThrow(/stagingCallsTurnTls: expected true or false/);
  });
  test('it needs the server, the real issuer, and the renewer with its account (runbook 10 steps 1–6)', () => {
    const on = { ...READY, stagingCallsTurnTls: true };
    expect(() => cfg({ ...on, stagingCallsTurnImage: undefined })).toThrow(/needs the TURN server/);
    expect(() => cfg({ ...on, stagingCallsIssuer: undefined, stagingCallsIssuerFile: undefined, callsIssuerStub: true })).toThrow(/needs the real issuer/);
    expect(() => cfg({ ...on, stagingCallsAcmeAccount: undefined })).toThrow(/needs the renewer and its account/);
  });
  test('it refuses an issuer release that predates turns:', () => {
    expect(CALLS_ISSUER_RELEASES_WITHOUT_TURNS).toContain('issuer-2693249221b8'); // the issuer pinned on master until 2027-01-01
    // Every release before vettid-calls fe166f3, none taken off.
    expect([...CALLS_ISSUER_RELEASES_WITHOUT_TURNS].sort()).toEqual([
      'issuer-2693249221b8', 'issuer-7d3df8ced815', 'issuer-870bd3871d3c', 'issuer-b73678b3e0bf', 'issuer-ce2aa5287cbb', 'issuer-d9a17c43adf9',
    ]);
    for (const release of CALLS_ISSUER_RELEASES_WITHOUT_TURNS) {
      expect(() => cfg({ ...READY, ...issuerFrom(release), stagingCallsTurnTls: true })).toThrow(new RegExp(`the pinned issuer \\(${release}\\) predates turns:`));
      expect(cfg({ ...READY, ...issuerFrom(release) }).calls?.turnTls).toBe(false); // off, the pin is fine
    }
    for (const release of ['issuer-fe166f3afe2f', 'issuer-d40a97211601']) expect(cfg({ ...READY, ...issuerFrom(release), stagingCallsTurnTls: true }).calls?.turnTls).toBe(true);
  });
  test('it refuses a pin whose URL does not name exactly one release (fails closed)', () => {
    const at = (url: string) => ({ ...READY, stagingCallsIssuer: `${url}@sha256:${issuer.sha}`, stagingCallsIssuerFile: issuer.p, stagingCallsTurnTls: true });
    const base = 'https://github.com/vettid/vettid-calls';
    for (const url of [
      `${base}/releases/latest/download/vettid-calls-issuer-linux-arm64.zip`,
      `${base}/raw/main/vettid-calls-issuer-linux-arm64.zip`,
      `${base}/releases/download/issuer%2D2693249221b8/vettid-calls-issuer-linux-arm64.zip`,
      `${base}/releases/download/Issuer-2693249221B8/vettid-calls-issuer-linux-arm64.zip`,
      `${base}/releases/download/issuer-d40a97211601/issuer-2693249221b8.zip`,
      `${base}/releases/download/issuer-d40a97211601x/vettid-calls-issuer-linux-arm64.zip`,
      // the renewer's archive of a release with turns: (the committed renewer pin's file)
      `${base}/releases/download/issuer-f2089a95f3ac/vettid-calls-renewer-linux-arm64.zip`,
      `${base}/releases/download/issuer-d40a97211601/vettid-calls-renewer-linux-arm64.zip`,
      // another repository, or another file name
      `https://github.com/someone/vettid-calls/releases/download/issuer-d40a97211601/vettid-calls-issuer-linux-arm64.zip`,
      `${base}/releases/download/issuer-d40a97211601/vettid-calls-issuer-linux-amd64.zip`,
    ]) {
      expect(() => cfg(at(url))).toThrow(/is not the issuer's archive of exactly one release/);
      expect(cfg({ ...at(url), stagingCallsTurnTls: false }).calls?.turnTls).toBe(false); // off, as before
    }
  });
  test('the committed renewer pin, given as the issuer, is refused with the switch on', () => {
    const committed = require('../cdk.json').context.stagingCallsRenewer as string;
    expect(committed).toMatch(/vettid-calls-renewer-linux-arm64\.zip@sha256:/);
    const sha = committed.split('@sha256:')[1];
    const pinned = file(`${sha}.zip`, 'x'); // any file: the URL is refused before the archive is read
    expect(() => cfg({ ...READY, stagingCallsIssuer: committed, stagingCallsIssuerFile: pinned.p, stagingCallsTurnTls: true })).toThrow(/is not the issuer's archive/);
  });
  test('a switch without callsStages naming the stage fails, as the other calls keys do', () => {
    expect(() => cfg({ stage: 'staging', stagingCallsTurnTls: true })).toThrow(/stagingCallsTurnTls is set but callsStages does not name "staging"/);
  });
});

describe('off: the templates are those without the switch', () => {
  test('staging, every stack: unset and false give the same templates', () => {
    const none = synth(READY);
    const off = synth({ ...READY, stagingCallsTurnTls: false });
    expect([...off.keys()].sort()).toEqual([...none.keys()].sort());
    for (const [name, json] of none) expect([name, off.get(name)]).toEqual([name, json]);
  });
  test('production, every stack: the key changes nothing (the prod app has no calling service)', () => {
    const none = synth({ stage: 'prod' });
    const off = synth({ stage: 'prod', stagingCallsTurnTls: false });
    for (const [name, json] of none) expect([name, off.get(name)]).toEqual([name, json]);
  });
  test('none of the TLS pieces is there', () => {
    const svc = synth(READY).get('VettidOrgCallsStack');
    expect(ingress(svc)).not.toContain('tcp 443-443 0.0.0.0/0');
    expect(ingress(svc)).not.toContain('tcp 443-443 ::/0');
    expect(of(svc, 'AWS::SSM::Parameter')).toEqual([]);
    const ud = userData(svc);
    for (const s of ['CALLS_TLS_SECRET_ID', 'CALLS_TURNS_STATUS', 'ip_unprivileged_port_start']) expect(ud).not.toContain(s);
    expect(issuerFn(svc).Properties.Environment.Variables).not.toHaveProperty('CALLS_TURNS_STATUS');
    // The server's and the issuer's roles (the renewer's own puts the certificate, as before).
    const doc = JSON.stringify([...statements(svc, roleOf(svc, 'ServerRole')), ...statements(svc, roleOf(svc, 'IssuerRole'))]);
    expect(doc).toContain('turn-secret'); // the roles were found
    for (const s of ['turns-status', 'tls-cert', 'tls-key', 'tlskey', 'ssm:PutParameter', 'ssm:GetParameter']) expect(doc).not.toContain(s);
    const names = of(svc, 'AWS::CloudWatch::Alarm').map((a) => a.Properties.AlarmName);
    for (const n of TLS_ALARMS) expect(names).not.toContain(n);
  });
});

describe('on', () => {
  const on = synth({ ...READY, stagingCallsTurnTls: true });
  const off = synth(READY);
  const svc = on.get('VettidOrgCallsStack');
  test('only the service stack changes; the data stack and every other stack are as off', () => {
    for (const [name, json] of off) if (name !== 'VettidOrgCallsStack') expect([name, on.get(name)]).toEqual([name, json]);
  });
  test('TCP 443 inbound, IPv4 and IPv6, beside the C2 ports; outbound unchanged', () => {
    expect(ingress(svc)).toEqual([...ingress(off.get('VettidOrgCallsStack')), 'tcp 443-443 0.0.0.0/0', 'tcp 443-443 ::/0'].sort());
    const egress = (t: any) => of(t, 'AWS::EC2::SecurityGroup')[0].Properties.SecurityGroupEgress;
    expect(egress(svc)).toEqual(egress(off.get('VettidOrgCallsStack')));
  });
  test('the server\'s role: the certificate secret read only, through the TLS key, and the status put only', () => {
    const tls = statements(svc, roleOf(svc, 'ServerRole')).filter((s) => ['TlsCert', 'TlsCertKey', 'TurnsStatus'].includes(s.Sid));
    expect(tls).toEqual([
      { Sid: 'TlsCert', Effect: 'Allow', Action: 'secretsmanager:GetSecretValue', Resource: CERT_ARN },
      {
        Sid: 'TlsCertKey', Effect: 'Allow', Action: 'kms:Decrypt', Resource: expect.stringMatching(/^ref:SsmParameterValue.*callstlskeyarn/i),
        Condition: { StringEquals: { 'kms:ViaService': 'secretsmanager.us-east-1.amazonaws.com' }, StringLike: { 'kms:EncryptionContext:SecretARN': CERT_ARN } },
      },
      { Sid: 'TurnsStatus', Effect: 'Allow', Action: 'ssm:PutParameter', Resource: STATUS_ARN },
    ]);
    // Exactly these three are new: the whole of the server's rights, on, is
    // the off rights and these.
    const sorted = (xs: any[]) => xs.map((x) => JSON.stringify(x)).sort();
    expect(sorted(statements(svc, roleOf(svc, 'ServerRole')))).toEqual(sorted([...statements(off.get('VettidOrgCallsStack'), roleOf(svc, 'ServerRole')), ...tls]));
    const all = JSON.stringify(statements(svc, roleOf(svc, 'ServerRole')));
    expect(all).not.toContain('ssm:GetParameter');
    expect(all).not.toContain('acme-account');
    expect(all).not.toContain('secretsmanager:PutSecretValue');
  });
  test('the issuer: CALLS_TURNS_STATUS and a read of that one parameter, nothing else new', () => {
    const vars = issuerFn(svc).Properties.Environment.Variables;
    const offVars = issuerFn(off.get('VettidOrgCallsStack')).Properties.Environment.Variables;
    expect(vars).toEqual({ ...offVars, CALLS_TURNS_STATUS: STATUS });
    const issuerStatements = statements(svc, roleOf(svc, 'IssuerRole'));
    expect(issuerStatements.filter((s) => s.Sid === 'TurnsStatus')).toEqual([{ Sid: 'TurnsStatus', Effect: 'Allow', Action: 'ssm:GetParameter', Resource: STATUS_ARN }]);
    expect(issuerStatements).toHaveLength(statements(off.get('VettidOrgCallsStack'), roleOf(svc, 'IssuerRole')).length + 1);
    expect(JSON.stringify(issuerStatements)).not.toContain('tls-cert');
  });
  test('the status parameter: a standard String, "not verified" as made', () => {
    expect(of(svc, 'AWS::SSM::Parameter').map((p) => p.Properties)).toEqual([expect.objectContaining({
      Name: STATUS, Type: 'String', Tier: 'Standard', Value: '{"verified_at":0,"not_after":0}',
    })]);
    // Deleted with the switch off (runbook), not retained.
    for (const p of of(svc, 'AWS::SSM::Parameter')) {
      expect(p.DeletionPolicy).toBeUndefined();
      expect(p.UpdateReplacePolicy).toBeUndefined();
    }
  });
  test('the instance\'s settings but the boot are as off (metadata: tokens, hop limit 1)', () => {
    const data = (t: any) => { const d = { ...of(t, 'AWS::EC2::LaunchTemplate')[0].Properties.LaunchTemplateData }; delete d.UserData; return d; };
    expect(data(svc)).toEqual(data(off.get('VettidOrgCallsStack')));
    expect(data(svc).MetadataOptions).toEqual({ HttpTokens: 'required', HttpEndpoint: 'enabled', HttpPutResponseHopLimit: 1 });
  });
  test('user data: the unprivileged-port setting before the container, kept across a reboot; the two settings for turn-agent', () => {
    const ud = userData(svc);
    expect(ud).toContain("echo 'net.ipv4.ip_unprivileged_port_start = 443' > /etc/sysctl.d/90-vettid-calls-tls.conf");
    expect(ud).toContain('sysctl -w net.ipv4.ip_unprivileged_port_start=443');
    expect(ud.indexOf('ip_unprivileged_port_start')).toBeLessThan(ud.indexOf('docker run'));
    expect(ud.indexOf('sysctl -w')).toBeLessThan(ud.indexOf('docker run'));
    expect(ud.indexOf('trap fail ERR')).toBeLessThan(ud.indexOf('sysctl -w'));
    expect(ud).toContain('-e CALLS_TLS_SECRET_ID=vettid-org/staging/calls/tls-cert \\');
    expect(ud).toContain(`-e CALLS_TURNS_STATUS=${STATUS} \\`);
    expect(ud.indexOf('CALLS_TURNS_STATUS')).toBeLessThan(ud.lastIndexOf(IMAGE));
    expect(ud.indexOf('CALLS_TLS_SECRET_ID')).toBeLessThan(ud.lastIndexOf(IMAGE));
    expect(ud.indexOf('docker run')).toBeLessThan(ud.indexOf('CALLS_TLS_SECRET_ID'));
    // Nothing else of the boot changes.
    const strip = (s: string) => s.split('\n').filter((l) => !/ip_unprivileged_port_start|CALLS_TLS_SECRET_ID|CALLS_TURNS_STATUS|^# \(0\.3\.0, 8\.2\) TURN over TLS|^# ports from 443/.test(l)).join('\n');
    expect(strip(ud)).toBe(userData(off.get('VettidOrgCallsStack')));
  });
  test('the four TLS alarms, to the calls topic, missing data not breaching', () => {
    const alarms = new Map(of(svc, 'AWS::CloudWatch::Alarm').map((a) => [a.Properties.AlarmName, resolve(a.Properties)]));
    const offNames = of(off.get('VettidOrgCallsStack'), 'AWS::CloudWatch::Alarm').map((a) => a.Properties.AlarmName);
    expect([...alarms.keys()].sort()).toEqual([...offNames, ...TLS_ALARMS].sort());
    for (const n of TLS_ALARMS) {
      const a = alarms.get(n)!;
      expect(a.AlarmActions).toEqual([`arn:aws:sns:us-east-1:${STAGING}:vettid-org-calls-alerts`]);
      expect(a.TreatMissingData).toBe('notBreaching');
      expect(a.ActionsEnabled).not.toBe(false);
    }
    const ns = 'vettid-org/staging/calls';
    expect(alarms.get(TLS_ALARMS[0])).toMatchObject({
      Namespace: ns, MetricName: 'tls', Statistic: 'Maximum', Period: 300, Threshold: 1, ComparisonOperator: 'LessThanThreshold', EvaluationPeriods: 6, DatapointsToAlarm: 6,
    });
    expect(alarms.get(TLS_ALARMS[1])).toMatchObject({
      Namespace: ns, MetricName: 'tls_served_life_left', Statistic: 'Maximum', Period: 300, Threshold: 20, ComparisonOperator: 'LessThanThreshold', EvaluationPeriods: 6, DatapointsToAlarm: 6,
    });
    expect(alarms.get(TLS_ALARMS[2])).toMatchObject({
      Namespace: ns, MetricName: 'agent_errors', Dimensions: [{ Name: 'kind', Value: 'tls_status' }], Statistic: 'Sum', Period: 300,
      Threshold: 1, ComparisonOperator: 'GreaterThanOrEqualToThreshold', EvaluationPeriods: 6, DatapointsToAlarm: 6,
    });
    const notListed = alarms.get(TLS_ALARMS[3])!;
    // Two breaching hours out of six: a start's one stale answer does not page.
    expect(notListed).toMatchObject({ Threshold: 1, ComparisonOperator: 'GreaterThanOrEqualToThreshold', EvaluationPeriods: 6, DatapointsToAlarm: 2 });
    const expr = notListed.Metrics.find((m: any) => m.Expression);
    expect(expr.Expression).toBe('IF(FILL(listedN, 0) > 0 AND FILL(listedMax, 0) == 0 AND FILL(tlsMax, 0) >= 1, 1, 0)');
    const stat = (id: string) => notListed.Metrics.find((m: any) => m.Id === id).MetricStat;
    expect([stat('listedN'), stat('listedMax'), stat('tlsMax')].map((s) => [s.Metric.Namespace, s.Metric.MetricName, s.Stat, s.Period])).toEqual([
      [ns, 'turns_listed', 'SampleCount', 3600], [ns, 'turns_listed', 'Maximum', 3600], [ns, 'tls', 'Maximum', 3600],
    ]);
  });
});
