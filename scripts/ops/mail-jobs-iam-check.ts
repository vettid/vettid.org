/**
 * The mail-jobs worker's role, checked by the IAM policy simulator
 * (`iam:SimulatePrincipalPolicy`) before the worker is enabled (RUNBOOK
 * "The first deploy of the mail-jobs queue"): every call the worker makes
 * (lambda/jobs/mail-jobs.ts), with the resource and the condition keys that
 * call carries, must be allowed; a few it must never make must be denied.
 * Any other answer fails the run (exit 1).
 *
 *   npx ts-node --transpile-only --prefer-ts-exts scripts/ops/mail-jobs-iam-check.ts \
 *     --stage staging --profile vault-staging --role <the worker's role name or ARN>
 *
 * The role: the `MailJobsWorker` function's execution role in the member
 * API stack (`aws lambda get-function-configuration --function-name <fn>
 * --query Role`). Read-only: STS GetCallerIdentity and IAM
 * SimulatePrincipalPolicy, nothing else. Only the role's identity policies
 * (and a permission boundary) are simulated, which is where all of the
 * worker's rights are (the queue policy only denies non-TLS requests).
 */
import { execFileSync } from 'node:child_process';
import { MEMBER_FIELDS } from '../../lambda/shared/mail-queue';

const REGION = 'us-east-1';
const ACCOUNTS: Record<string, string> = { prod: '449757308783', staging: '347272280361' };

type ContextEntry = { ContextKeyName: string; ContextKeyValues: string[]; ContextKeyType: 'string' | 'stringList' };
export interface Check {
  /** What the worker does with it (or must never do). */
  what: string;
  action: string;
  resource: string;
  context: ContextEntry[];
  expect: 'allowed' | 'denied';
}

const list = (name: string, values: string[]): ContextEntry => ({ ContextKeyName: name, ContextKeyValues: values, ContextKeyType: 'stringList' });
const one = (name: string, value: string): ContextEntry => ({ ContextKeyName: name, ContextKeyValues: [value], ContextKeyType: 'string' });

/** Every call of the worker, and the calls it must not be able to make, for a stage's names. */
export function checks(stage: string, account: string, region = REGION): Check[] {
  const prefix = stage === 'prod' ? 'vettid-org' : `vettid-org-${stage}`;
  const zone = stage === 'prod' ? 'vettid.org' : `${stage}.vettid.org`;
  const sender = `no-reply@${zone}`;
  const tableArn = (t: string) => `arn:aws:dynamodb:${region}:${account}:table/${prefix}-${t}`;
  const rl = tableArn('ratelimits');
  const record = 'mail-sent#vault_alarm#00000000000000000000000000000000#01JABCDEFGHJKMNPQRSTVWXYZ0';
  const nameRecord = 'mail-sent#name_change#guid#00000000000000000000000000000000#1';
  const daily = 'vault-alarm-mail#00000000000000000000000000000000#1765324800';
  const memberAttrs = ['user_guid', ...MEMBER_FIELDS.split(', ')];
  const queue = `arn:aws:sqs:${region}:${account}:${prefix}-mail-jobs`;
  const identity = (id: string) => `arn:aws:ses:${region}:${account}:identity/${id}`;
  return [
    // The claim, the attempt marker, the accept, the refusal, the record, the release, the count of an unknown outcome: updates of the email's record.
    { what: 'claim and record an alarm email', action: 'dynamodb:UpdateItem', resource: rl, context: [list('dynamodb:LeadingKeys', [record])], expect: 'allowed' },
    { what: 'claim and record a name email', action: 'dynamodb:UpdateItem', resource: rl, context: [list('dynamodb:LeadingKeys', [nameRecord])], expect: 'allowed' },
    { what: 'read the record after a refused claim', action: 'dynamodb:GetItem', resource: rl, context: [list('dynamodb:LeadingKeys', [record])], expect: 'allowed' },
    { what: "read the vault's daily count", action: 'dynamodb:GetItem', resource: rl, context: [list('dynamodb:LeadingKeys', [daily])], expect: 'allowed' },
    { what: "raise the vault's daily count", action: 'dynamodb:UpdateItem', resource: rl, context: [list('dynamodb:LeadingKeys', [daily])], expect: 'allowed' },
    { what: 'read the member (key and projected fields)', action: 'dynamodb:GetItem', resource: tableArn('members'), context: [list('dynamodb:Attributes', memberAttrs)], expect: 'allowed' },
    { what: 'append the audit entry', action: 'dynamodb:PutItem', resource: tableArn('audit'), context: [], expect: 'allowed' },
    { what: 'send from the sender (its identity)', action: 'ses:SendEmail', resource: identity(zone), context: [one('ses:FromAddress', sender)], expect: 'allowed' },
    { what: "send from the sender (a recipient's identity, as the sandbox checks)", action: 'ses:SendEmail', resource: identity('example.org'), context: [one('ses:FromAddress', sender)], expect: 'allowed' },
    { what: 'set a message\'s visibility (the backoff)', action: 'sqs:ChangeMessageVisibility', resource: queue, context: [], expect: 'allowed' },
    { what: 'receive messages (the event source)', action: 'sqs:ReceiveMessage', resource: queue, context: [], expect: 'allowed' },
    { what: 'delete a finished message (the event source)', action: 'sqs:DeleteMessage', resource: queue, context: [], expect: 'allowed' },
    { what: 'read the queue\'s attributes (the event source)', action: 'sqs:GetQueueAttributes', resource: queue, context: [], expect: 'allowed' },
    { what: 'look up the queue\'s URL (the event source\'s grant)', action: 'sqs:GetQueueUrl', resource: queue, context: [], expect: 'allowed' },
    // Never.
    { what: 'write another job\'s key in the ratelimits table', action: 'dynamodb:UpdateItem', resource: rl, context: [list('dynamodb:LeadingKeys', ['vault-name-lock#guid'])], expect: 'denied' },
    { what: 'delete an email\'s record', action: 'dynamodb:DeleteItem', resource: rl, context: [list('dynamodb:LeadingKeys', [record])], expect: 'denied' },
    { what: 'read a member field it does not need', action: 'dynamodb:GetItem', resource: tableArn('members'), context: [list('dynamodb:Attributes', [...memberAttrs, 'account_status'])], expect: 'denied' },
    { what: 'read a whole member row (no attributes named)', action: 'dynamodb:GetItem', resource: tableArn('members'), context: [], expect: 'denied' },
    { what: 'rewrite an audit entry', action: 'dynamodb:UpdateItem', resource: tableArn('audit'), context: [], expect: 'denied' },
    { what: 'send from another address', action: 'ses:SendEmail', resource: identity(zone), context: [one('ses:FromAddress', `someone@${zone}`)], expect: 'denied' },
  ];
}

/** One simulator answer: its decision (`allowed`, `explicitDeny`, `implicitDeny`). */
export type Simulate = (c: Check) => string;

/** The checks whose answer is not the expected one. */
export function failures(all: Check[], simulate: Simulate): { check: Check; decision: string }[] {
  const out: { check: Check; decision: string }[] = [];
  for (const c of all) {
    const decision = simulate(c);
    const ok = c.expect === 'allowed' ? decision === 'allowed' : decision !== 'allowed';
    if (!ok) out.push({ check: c, decision });
  }
  return out;
}

function flag(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? undefined : process.argv[i + 1];
}

function main(): void {
  const stage = flag('stage');
  const profile = flag('profile');
  const role = flag('role');
  if (!stage || !ACCOUNTS[stage] || !profile || !role) throw new Error('usage: --stage prod|staging --profile <profile> --role <role name or ARN>');
  const aws = (args: string[]) => execFileSync('aws', [...args, '--profile', profile, '--region', REGION, '--output', 'json'], { encoding: 'utf8' });
  const account = JSON.parse(aws(['sts', 'get-caller-identity'])).Account as string;
  if (account !== ACCOUNTS[stage]) throw new Error(`profile ${profile} is account ${account}, not ${stage}'s (${ACCOUNTS[stage]}): refusing`);
  const roleArn = role.startsWith('arn:') ? role : `arn:aws:iam::${account}:role/${role}`;
  const simulate: Simulate = (c) => {
    const input = { PolicySourceArn: roleArn, ActionNames: [c.action], ResourceArns: [c.resource], ...(c.context.length ? { ContextEntries: c.context } : {}) };
    const out = JSON.parse(aws(['iam', 'simulate-principal-policy', '--cli-input-json', JSON.stringify(input)]));
    const decision = String(out.EvaluationResults?.[0]?.EvalDecision ?? 'none');
    console.log(`${decision.padEnd(13)} ${c.expect === 'allowed' ? 'needs' : 'never'}  ${c.action}  ${c.what}`);
    return decision;
  };
  const bad = failures(checks(stage, account), simulate);
  for (const { check, decision } of bad) console.error(`FAIL: ${check.action} (${check.what}): ${decision}, expected ${check.expect}`);
  console.log(bad.length ? `${bad.length} check(s) failed: do not enable the worker` : 'all checks passed');
  if (bad.length) process.exitCode = 1;
}

if (require.main === module) {
  try {
    main();
  } catch (e) {
    console.error(`error: ${(e as Error).message}`);
    process.exit(1);
  }
}
