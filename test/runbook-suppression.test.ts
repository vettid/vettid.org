/**
 * RUNBOOK "Background jobs": the suppression of a vault warning email, run
 * against a stub `aws`; its write evaluated as DynamoDB would, against the
 * records the mail-jobs worker keeps (lambda/jobs/mail-jobs.ts).
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { unmarshall } from '@aws-sdk/util-dynamodb';
import { FakeDdb } from './lambda/ddb-fake';

const doc = readFileSync(join(__dirname, '../docs/RUNBOOK.md'), 'utf8');
const KEY = 'mail-sent#vault_alarm#v1#a1';
const snippet = /```bash\n(KEY='mail-sent#vault_alarm#<vault_id>#<alarm_id>'[\s\S]*?)```/.exec(doc)![1].replace('<vault_id>', 'v1').replace('<alarm_id>', 'a1');

/** Runs it; `failing`: the aws subcommand that fails; `readBack`: what the get-item prints. Returns the status, the calls and the put's arguments. */
const run = (failing: string, readBack = 'True') => {
  // The calls go to a file: the read-back runs in a subshell. The put's arguments, one per line, to another.
  const stub = `LOG=$(mktemp); ARGS=$(mktemp); aws() { echo -n " $2" >> "$LOG"; [ "$2" = update-item ] && printf '%s\\n' "$@" > "$ARGS"; case "$2" in ${failing}) return 1;; get-item) echo ${readBack};; esac; }\n`;
  const tail = `\nrc=$?; echo "CALLS:$(cat "$LOG")"; echo "ARGS:$(base64 -w0 < "$ARGS")"; rm -f "$LOG" "$ARGS"; exit $rc`;
  let status = 0;
  let out: string;
  try {
    out = execFileSync('bash', ['-c', `${stub}${snippet}${tail}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    status = (e as { status: number }).status;
    out = String((e as { stdout: string }).stdout);
  }
  const args = Buffer.from(/ARGS:(.*)/.exec(out)![1], 'base64').toString().split('\n');
  const arg = (name: string) => args[args.indexOf(name) + 1];
  return { status, calls: /CALLS:(.*)/.exec(out)![1].trim().split(' '), arg };
};

test('all goes well: the write, then the read-back, status 0', () => {
  const r = run('none');
  expect(r.status).toBe(0);
  expect(r.calls).toEqual(['update-item', 'get-item']);
  expect(r.arg('--table-name')).toBe('vettid-org-ratelimits');
});

test.each([['the record cannot be written', 'update-item', 'True'], ['it does not read back', 'none', 'None']])(
  '%s: nothing after it, and the status is not 0', (_n, failing, readBack) => {
    const r = run(failing, readBack);
    expect(r.status).not.toBe(0);
    expect(r.calls.at(-1)).toBe(failing === 'none' ? 'get-item' : failing);
  });

describe('its write, as DynamoDB evaluates it', () => {
  const ddb = mockClient(DynamoDBDocumentClient);
  const NOW = Math.floor(Date.now() / 1000);
  let db: FakeDdb;
  const write = async () => {
    const r = run('none');
    const values = unmarshall(JSON.parse(r.arg('--expression-attribute-values')));
    await DynamoDBDocumentClient.from(new DynamoDBClient({ region: 'us-east-1' })).send(new UpdateCommand({
      TableName: 'rl', Key: unmarshall(JSON.parse(r.arg('--key'))), UpdateExpression: r.arg('--update-expression'), ConditionExpression: r.arg('--condition-expression'),
      ExpressionAttributeNames: JSON.parse(r.arg('--expression-attribute-names')), ExpressionAttributeValues: values,
    }));
  };
  beforeEach(() => { ddb.reset(); db = new FakeDdb({ rl: 'key' }, 'rl'); db.install(ddb); });

  test('the record the worker respects: done, suppressed, and nothing said of its delivery', async () => {
    await write();
    expect(db.item('rl', KEY)).toEqual({ key: KEY, state: 'done', suppressed: true, done_at: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.000Z$/), expires_at: expect.any(Number) });
    expect(db.item('rl', KEY)!.expires_at - NOW).toBeGreaterThanOrEqual(30 * 86_400 - 5);
  });

  test('allowed over an attempt whose lease is over', async () => {
    db.seed('rl', { key: KEY, state: 'sending', lease_until: NOW - 1, by: 'x' });
    await write();
    expect(db.item('rl', KEY)).toMatchObject({ state: 'done', suppressed: true });
  });

  test('over a record with two unknown attempts it keeps their history (an update, not a put)', async () => {
    const history = { by: 'x', unknown_count: 2, unknown_at: NOW - 4 * 3600, attempt_by: 'y' };
    db.seed('rl', { key: KEY, state: 'sending', lease_until: NOW - 1, ...history });
    await write();
    expect(db.item('rl', KEY)).toMatchObject({ state: 'done', suppressed: true, ...history });
    expect(db.item('rl', KEY)).not.toHaveProperty('mailed');
  });

  test.each([
    ['an attempt holds a live lease', { state: 'sending', lease_until: NOW + 300, by: 'x' }],
    ['the email was sent', { state: 'done', mailed: true }],
    ['SES accepted the email and only its audit is left (a lease that is over)', { state: 'sending', lease_until: NOW - 1, by: 'x', mailed: true, accepted_at: '2026-12-10T12:00:00.000Z' }],
  ])('refused while %s', async (_n, rec) => {
    db.seed('rl', { key: KEY, ...rec });
    await expect(write()).rejects.toMatchObject({ name: 'ConditionalCheckFailedException' });
    expect(db.item('rl', KEY)).toMatchObject(rec);
  });
});
