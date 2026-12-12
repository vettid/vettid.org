/**
 * scripts/ops/mail-jobs-iam-check.ts: its checks cover every action the
 * worker's role is granted (and nothing it is not), with the stage's names,
 * and any answer other than the expected one fails it. The simulator itself
 * is not called here (no AWS): the operator runs the script on staging.
 */
import * as cdk from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { ORG, loadConfig } from '../lib/config';
import { VettidOrgMemberApiStack } from '../lib/stacks/member-api-stack';
import { checks, failures } from '../scripts/ops/mail-jobs-iam-check';

const app = new cdk.App({ context: { vaultsStreamArn: 'arn:aws:dynamodb:us-east-1:369484479783:table/vettid-org-vaults/stream/2026-10-05T00:00:00.000' } });
const t = Template.fromStack(new VettidOrgMemberApiStack(app, 'MemberApi', { config: loadConfig(app.node), env: { account: ORG.management, region: 'us-east-1' } }));

/** The worker's role's statements, without the function's own logging. */
const statements = Object.values<any>(t.findResources('AWS::IAM::Policy'))
  .filter((p) => JSON.stringify(p.Properties.Roles).includes('MailJobsWorker'))
  .flatMap((p) => p.Properties.PolicyDocument.Statement);
const granted = new Set(statements.flatMap((s: any) => ([] as string[]).concat(s.Action)).filter((a: string) => !/^(logs|xray):/.test(a)));

test('every action the worker is granted is checked as allowed, and every allowed check is granted', () => {
  const allowed = new Set(checks('prod', ORG.management).filter((c) => c.expect === 'allowed').map((c) => c.action));
  expect([...granted].sort()).toEqual([...allowed].sort());
});

test('the ratelimits grants are checked for each key the worker uses, with the condition key its calls carry', () => {
  const rl = checks('staging', '347272280361').filter((c) => c.resource.endsWith(':table/vettid-org-staging-ratelimits') && c.expect === 'allowed');
  const keys = rl.map((c) => [c.action, c.context.find((e) => e.ContextKeyName === 'dynamodb:LeadingKeys')!.ContextKeyValues[0].split('#')[0]]);
  expect(keys).toEqual(expect.arrayContaining([
    ['dynamodb:UpdateItem', 'mail-sent'], ['dynamodb:GetItem', 'mail-sent'],
    ['dynamodb:GetItem', 'vault-alarm-mail'], ['dynamodb:UpdateItem', 'vault-alarm-mail'],
  ]));
  // The policy grants exactly those on those keys (account-admin-stacks.test.ts asserts the statements).
  const rlStatements = statements.filter((s: any) => JSON.stringify(s.Resource).includes('table/vettid-org-ratelimits'));
  expect(rlStatements.map((s: any) => [[].concat(s.Action).sort(), s.Condition['ForAllValues:StringLike']['dynamodb:LeadingKeys']])).toEqual([
    [['dynamodb:GetItem', 'dynamodb:UpdateItem'], ['mail-sent#*']],
    [['dynamodb:GetItem', 'dynamodb:UpdateItem'], ['vault-alarm-mail#*']],
  ]);
});

test('the stage\'s names: staging\'s tables, queue, sender and account', () => {
  const all = checks('staging', '347272280361');
  for (const c of all) expect(c.resource).toMatch(/:347272280361:/);
  expect(all.filter((c) => c.action.startsWith('dynamodb:')).every((c) => c.resource.includes(':table/vettid-org-staging-'))).toBe(true);
  expect(all.find((c) => c.action === 'sqs:ChangeMessageVisibility')!.resource).toBe('arn:aws:sqs:us-east-1:347272280361:vettid-org-staging-mail-jobs');
  expect(all.find((c) => c.action === 'ses:SendEmail' && c.expect === 'allowed')!.context).toEqual([{ ContextKeyName: 'ses:FromAddress', ContextKeyValues: ['no-reply@staging.vettid.org'], ContextKeyType: 'string' }]);
  const member = all.find((c) => c.action === 'dynamodb:GetItem' && c.resource.endsWith('-members') && c.expect === 'allowed')!;
  expect(member.context[0].ContextKeyValues).toEqual(['user_guid', 'email', 'first_name', 'last_name', 'name_change_applied']);
});

test('any deny of a needed call fails it, and so does an allow of a call the worker must never make', () => {
  const all = checks('staging', '347272280361');
  const right = (c: (typeof all)[number]) => (c.expect === 'allowed' ? 'allowed' : 'implicitDeny');
  expect(failures(all, right)).toEqual([]);
  const denied = all.find((c) => c.action === 'dynamodb:GetItem' && c.context[0]?.ContextKeyValues[0]?.startsWith('vault-alarm-mail#'))!;
  expect(failures(all, (c) => (c === denied ? 'explicitDeny' : right(c))).map((f) => f.check)).toEqual([denied]);
  const never = all.find((c) => c.expect === 'denied')!;
  expect(failures(all, (c) => (c === never ? 'allowed' : right(c))).map((f) => f.check)).toEqual([never]);
});
