import { mockClient } from 'aws-sdk-client-mock';
import { DeleteCommand, DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';

Object.assign(process.env, {
  TABLE_MEMBERS: 'members', TABLE_AUDIT: 'audit', TABLE_RATELIMITS: 'rl', TABLE_VAULTS: 'vaults', TABLE_VAULT_RELEASES: 'releases',
  SENDER_EMAIL: 'no-reply@vettid.org', RELEASE_LOG_URL: 'https://vettid.org/security/releases/',
});
/* eslint-disable @typescript-eslint/no-require-imports */
const job = require('../../lambda/jobs/vault-notices');
/* eslint-enable */

const ddb = mockClient(DynamoDBDocumentClient);
const ses = mockClient(SESv2Client);
const DAY = 86_400_000;
const NOW = Date.UTC(2027, 10, 1, 15, 0, 0); // 2027-11-01T15:00:00Z
const iso = (ms: number) => new Date(ms).toISOString().replace('.000Z', 'Z');
const P = (c: string) => c.repeat(96);

describe('dueMilestone (pure)', () => {
  const r = (status: string, endsInDays: number | null, extra = {}) => ({
    release: P('a'), release_number: 3, status, ...(endsInDays === null ? {} : { ends_at: iso(NOW + endsInDays * DAY) }), ...extra,
  });
  test.each([
    [r('deprecated', 120), null],
    [r('deprecated', 90), 'ends_90'],
    [r('retired', 89.5), 'ends_90'],
    [r('retired', 31), 'ends_90'],
    [r('retired', 30), 'ends_30'],
    [r('retired', 29), 'ends_30'], // a missed day still sends the 30-day notice, not the stale 90-day one
    [r('retired', 7), 'ends_7'],
    [r('retired', 2), 'ends_7'],
    [r('retired', 1), 'ends_1'],
    [r('retired', 0.2), 'ends_1'],
    [r('active', 30), null],
    [r('retired', null), null],
    [r('removed', -1), 'ended'],
    [r('removed', -14), 'ended'],
    [r('removed', -15), null],
    [r('removed', -1, { rescue: true }), null],
    [r('retired', -1), null], // passed but not removed yet: no "ended" claim
    [r('removed', 5), null],
    [{ ...r('retired', null), ends_at: 'soon' }, null],
  ])('%j → %s', (row, want) => expect(job.dueMilestone(row, NOW)).toBe(want));
});

describe('release references (pure)', () => {
  test('notes from the log when they are an https URL, else the entry in the stage\'s log; summaries bounded to one line', () => {
    const log = { releases: [{ release: 4, notes: 'https://staging.vettid.org/security/releases/4/', summary: 'x'.repeat(200) }, { release: 5, notes: 'http://x/' }] };
    expect(job.notesUrl(log, 4)).toBe('https://staging.vettid.org/security/releases/4/');
    expect(job.notesUrl(log, 5)).toBe('https://vettid.org/security/releases/5/');
    expect(job.notesUrl(null, 7)).toBe('https://vettid.org/security/releases/7/');
    const ref = job.releaseRef(log, 4);
    expect([...ref.summary].length).toBe(160);
    expect(ref.summary.endsWith('…')).toBe(true);
    expect(job.releaseRef(log, 5)).toEqual({ n: 5, url: 'https://vettid.org/security/releases/5/' });
  });

  test('the urgent email carries the release\'s summary and what it fixes', () => {
    const u = { release: 5, status: 'active', published_at: iso(NOW), listed: true, security: 'urgent', security_text: 'Fixes recovery.', affects: [4] };
    const mail = job.urgentMail(u, 4, { n: 5, url: 'https://staging.vettid.org/security/releases/5/', summary: 'Release 5 fixes recovery.' });
    expect(mail.text).toContain('which your VettID vault runs on.\n\nRelease 5 fixes recovery.\n\nWhat it fixes: Fixes recovery.');
    expect(mail.text).toContain("What's new in release 5: https://staging.vettid.org/security/releases/5/");
  });
});

describe('urgentReleases (pure)', () => {
  const e = (extra = {}) => ({ release: 6, status: 'active', published_at: iso(NOW - 3 * DAY), listed: true, security: 'urgent', affects: [5], ...extra });
  test('urgent, listed, with affected releases, in its first 30 days', () => {
    expect(job.urgentReleases({ releases: [e()] }, NOW)).toHaveLength(1);
    expect(job.urgentReleases({ releases: [e({ security: 'recommended' })] }, NOW)).toHaveLength(0);
    expect(job.urgentReleases({ releases: [e({ published_at: iso(NOW - 31 * DAY) })] }, NOW)).toHaveLength(0);
    expect(job.urgentReleases({ releases: [e({ listed: false })] }, NOW)).toHaveLength(0);
    expect(job.urgentReleases({ releases: [e({ affects: undefined })] }, NOW)).toHaveLength(0);
    expect(job.urgentReleases(null, NOW)).toEqual([]);
    expect(job.urgentReleases({ releases: 'x' }, NOW)).toEqual([]);
  });
});

describe('the notice job', () => {
  let rl: Map<string, unknown>;
  let releases: any[];
  let vaults: any[];
  let members: Record<string, any>;
  let fetchSpy: jest.SpyInstance;
  const mails = () => ses.commandCalls(SendEmailCommand).map((c) => ({
    to: c.args[0].input.Destination!.ToAddresses![0],
    subject: c.args[0].input.Content!.Simple!.Subject!.Data!,
    text: c.args[0].input.Content!.Simple!.Body!.Text!.Data!,
  }));

  beforeEach(() => {
    ddb.reset();
    ses.reset();
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    rl = new Map();
    releases = [
      { release: P('a'), release_number: 3, status: 'retired', ends_at: iso(NOW + 30 * DAY) },
      { release: P('b'), release_number: 4, status: 'deprecated', ends_at: iso(NOW + 200 * DAY) },
      { release: P('c'), release_number: 2, status: 'removed', ends_at: iso(NOW - 2 * DAY) },
    ];
    vaults = [
      { vault_id: '1'.repeat(32), sealed_release: P('a'), user_guid: 'g1', state: 'locked' },
      { vault_id: '2'.repeat(32), sealed_release: P('a'), user_guid: 'g2', state: 'unlocked' },
      { vault_id: '3'.repeat(32), sealed_release: P('a'), user_guid: 'g3', state: 'deleted' },
      { vault_id: '4'.repeat(32), sealed_release: P('c'), user_guid: 'g4', state: 'locked' },
      { vault_id: '5'.repeat(32), sealed_release: P('b'), user_guid: 'g5', state: 'locked' },
    ];
    members = Object.fromEntries(['g1', 'g2', 'g3', 'g4', 'g5'].map((g) => [g, { user_guid: g, email: `${g}@x.org`, state: 'member' }]));
    ddb.on(QueryCommand).callsFake((i) => {
      if (i.TableName === 'releases') return { Items: releases.filter((r) => r.status === i.ExpressionAttributeValues[':s']) };
      if (i.TableName === 'vaults') {
        expect(i.IndexName).toBe('sealed-release-index');
        return { Items: vaults.filter((v) => v.sealed_release === i.ExpressionAttributeValues[':r']).map(({ vault_id, user_guid, state, sealed_release }) => ({ vault_id, user_guid, state, sealed_release })) };
      }
      throw new Error(`unexpected query ${i.TableName}`);
    });
    ddb.on(PutCommand).callsFake((i) => {
      if (i.TableName === 'audit') return {};
      rl.set(i.Item.key, i.Item);
      return {};
    });
    ddb.on(DeleteCommand).callsFake((i) => { rl.delete(i.Key.key); return {}; }); // the lock's release
    ddb.on(GetCommand).callsFake((i) => ({ Item: i.Key.key ? rl.get(i.Key.key) : members[i.Key.user_guid] }));
    ses.on(SendEmailCommand).resolves({});
    fetchSpy = jest.spyOn(global, 'fetch').mockImplementation(async () => new Response(JSON.stringify({ serial: 9, releases: [] }), { status: 200 })); // a body is read once
  });
  afterEach(() => jest.restoreAllMocks());

  test('the 30-day notice to members on the retiring release, and "ended" for the removed one; once only', async () => {
    const c = await job.handler();
    expect(c).toEqual({ sent: 3, skipped: 0, failed: 0, rejected: 0 });
    const m = mails();
    expect(m.map((x) => x.to).sort()).toEqual(['g1@x.org', 'g2@x.org', 'g4@x.org']);
    const g1 = m.find((x) => x.to === 'g1@x.org')!;
    expect(g1.subject).toBe(`Action needed: your VettID vault's software ends on ${iso(NOW + 30 * DAY).slice(0, 10)}`);
    expect(g1.text).toContain('release 3');
    expect(g1.text).toContain('in 30 days');
    expect(g1.text).toContain('Release 3 (the one that is ending): https://vettid.org/security/releases/3/');
    expect(g1.text).not.toContain('newest release'); // no active release in this table
    const g4 = m.find((x) => x.to === 'g4@x.org')!;
    expect(g4.subject).toBe("Your VettID vault's software release 2 has ended");
    expect(g4.text).toContain('support@vettid.org');
    expect(g4.text).toContain('Release 2 (the one that ended): https://vettid.org/security/releases/2/');
    for (const x of m) expect(x.text).toContain('never asks for your PIN');
    // Deduplicated: a second run the same day (or a retry) sends nothing.
    ses.resetHistory();
    expect(await job.handler()).toEqual({ sent: 0, skipped: 3, failed: 0, rejected: 0 });
    expect(mails()).toEqual([]);
    // The record expires 60 days after the end date (ratelimits TTL).
    const k = [...rl.keys()].find((x) => x.endsWith('#ends_30#g1'))!;
    expect((rl.get(k) as any).expires_at).toBe(Math.floor((NOW + 30 * DAY) / 1000) + 60 * 86_400);
  });

  test('the next milestone is a new notice; a moved date is a new series', async () => {
    await job.handler();
    ses.resetHistory();
    jest.spyOn(Date, 'now').mockReturnValue(NOW + 23 * DAY); // 7 days left
    await job.handler();
    expect(mails().filter((x) => x.text.includes('release 3')).map((x) => x.to).sort()).toEqual(['g1@x.org', 'g2@x.org']);
    expect(mails()[0].text).toContain('in 7 days');
    ses.resetHistory();
    jest.spyOn(Date, 'now').mockReturnValue(NOW + 29 * DAY + 3600_000); // the last day
    await job.handler();
    expect(mails().filter((x) => x.text.includes('release 3'))[0].subject).toMatch(/^Last day/);
  });

  test('an address SES refuses does not hold back the finished line', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    ses.on(SendEmailCommand).rejects(Object.assign(new Error('x'), { name: 'MessageRejected' }));
    const c = await job.handler();
    expect(c.failed).toBeGreaterThan(0);
    expect(c.rejected).toBe(c.failed);
    expect(log.mock.calls.filter(([l]) => String(l).includes('"JobDone":1'))).toHaveLength(1);
  });

  test('a failed send is retried by the next run; a member who cannot be mailed is skipped', async () => {
    ses.on(SendEmailCommand).rejectsOnce(Object.assign(new Error('x'), { name: 'ThrottlingException' })).resolves({});
    delete members.g4;
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    const finished = () => log.mock.calls.filter(([l]) => String(l).includes('"JobDone":1')).length;
    const c = await job.handler();
    expect(c.failed).toBe(1);
    expect(c.skipped).toBe(1);
    expect(finished()).toBe(0); // an email not sent: not a finished run (lib/constructs/job-alarms.ts)
    // (No resetHistory: it would re-arm the mock's "once".)
    const again = await job.handler();
    expect(finished()).toBe(1);
    expect({ again, keys: [...rl.keys()].length }).toEqual({ again: { sent: 1, skipped: 2, failed: 0, rejected: 0 }, keys: 2 });
  });

  describe('a step that fails, then works again', () => {
    const down = () => Object.assign(new Error('x'), { name: 'ProvisionedThroughputExceededException' });
    let log: jest.SpyInstance;
    let err: jest.SpyInstance;
    const metric = (name: string) => log.mock.calls.map(([l]) => JSON.parse(String(l))).filter((l) => name in l).map((l) => l[name]);
    beforeEach(() => {
      log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
      err = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    test('a run that stops between the email and its record loses nothing: the next run sends', async () => {
      // As a stopped run: the send never answers for g1.
      ses.on(SendEmailCommand).callsFake((i) => {
        if (i.Destination.ToAddresses[0] === 'g1@x.org') { expect([...rl.keys()]).toEqual(['vault-notices-lock']); throw down(); }
        return {};
      });
      expect(await job.handler()).toMatchObject({ sent: 2, failed: 1 });
      expect([...rl.keys()].some((k) => k.endsWith('#g1'))).toBe(false);
      ses.on(SendEmailCommand).resolves({});
      expect(await job.handler()).toMatchObject({ sent: 1, skipped: 2, failed: 0 });
      expect(JSON.stringify(err.mock.calls)).toContain('\\"user_guid\\":\\"g1\\"');
      expect(JSON.stringify(err.mock.calls)).not.toContain('@x.org');
    });

    test('the record: counted as failed, the run goes on, and the next run sends that one again', async () => {
      let broken = true;
      ddb.on(PutCommand).callsFake((i) => {
        if (i.TableName === 'audit') return {};
        if (broken && i.Item.key.endsWith('#g1')) throw down();
        rl.set(i.Item.key, i.Item);
        return {};
      });
      expect(await job.handler()).toEqual({ sent: 2, skipped: 0, failed: 1, rejected: 0 });
      expect(metric('JobDone')).toEqual([]);
      broken = false;
      expect(await job.handler()).toEqual({ sent: 1, skipped: 2, failed: 0, rejected: 0 });
      expect(metric('JobDone')).toEqual([1]);
      expect(mails().filter((m) => m.to === 'g1@x.org')).toHaveLength(2);
    });

    test('the record read or the member read: nothing is sent to that member, the others are', async () => {
      const get = (i: any) => ({ Item: i.Key.key ? rl.get(i.Key.key) : members[i.Key.user_guid] });
      for (const bad of [(i: any) => i.Key.key?.endsWith('#g1'), (i: any) => i.Key.user_guid === 'g1']) {
        rl.clear();
        ses.resetHistory();
        ddb.on(GetCommand).callsFake((i) => { if (bad(i)) throw down(); return get(i); });
        expect(await job.handler()).toMatchObject({ sent: 2, failed: 1 });
        expect(mails().map((m) => m.to).sort()).toEqual(['g2@x.org', 'g4@x.org']);
      }
    });

    test('the audit entry: failed, but the email is not sent twice', async () => {
      ddb.on(PutCommand, { TableName: 'audit' }).rejects(down());
      expect(await job.handler()).toMatchObject({ sent: 3, failed: 3 });
      expect(await job.handler()).toMatchObject({ sent: 0, skipped: 3, failed: 0 });
    });

    test('refused addresses are counted at every run, 0 included, for their own alarm', async () => {
      ses.on(SendEmailCommand).rejects(Object.assign(new Error('x'), { name: 'MessageRejected' }));
      await job.handler();
      expect(rl.size).toBe(0);
      ses.on(SendEmailCommand).resolves({});
      await job.handler();
      expect(metric('VaultNoticesRefused')).toEqual([3, 0]);
    });
  });

  test.each([
    ['by hand: told busy', {}, 'busy'],
    ['scheduled: fails, so that Lambda tries it again', { source: 'aws.events', 'detail-type': 'Scheduled Event' }, 'thrown'],
  ])('a second run %s', async (_n, event, out) => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    rl.set('vault-notices-lock', { key: 'vault-notices-lock', owner: 'other', expires_at: Math.floor(NOW / 1000) + 100 });
    ddb.on(PutCommand).callsFake((i) => {
      if (i.ConditionExpression && (rl.get(i.Item.key) as any)?.expires_at > i.ExpressionAttributeValues[':now']) throw Object.assign(new Error('ccf'), { name: 'ConditionalCheckFailedException' });
      return {};
    });
    expect(await job.handler(event).catch(() => 'thrown')).toBe(out);
    expect(mails()).toHaveLength(0);
    expect(log).not.toHaveBeenCalled();
  });

  test('one run at a time: a second one sends nothing and writes neither a count nor the finished line', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => undefined);
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const put = ddb.on(PutCommand);
    put.callsFake((i) => {
      if (i.TableName === 'audit') return {};
      if (i.ConditionExpression) {
        const held = rl.get(i.Item.key) as any;
        if (held && held.expires_at > i.ExpressionAttributeValues[':now']) throw Object.assign(new Error('ccf'), { name: 'ConditionalCheckFailedException' });
      }
      rl.set(i.Item.key, i.Item);
      return {};
    });
    let second: unknown;
    ses.on(SendEmailCommand).callsFake(async () => {
      if (second === undefined) {
        second = null;
        // Longer than the function's 5 minutes.
        expect((rl.get('vault-notices-lock') as any).expires_at).toBe(Math.floor(NOW / 1000) + 360);
        second = await job.handler();
        expect(log).not.toHaveBeenCalled();
      }
      return {};
    });
    expect(await job.handler()).toMatchObject({ sent: 3 });
    expect(second).toBe('busy');
    expect(mails()).toHaveLength(3);
    expect(log.mock.calls.filter(([l]) => String(l).includes('"JobDone":1'))).toHaveLength(1);
    expect(rl.has('vault-notices-lock')).toBe(false);
  });

  test('an urgent security release emails members on the affected releases that still run, once', async () => {
    fetchSpy.mockResolvedValue(new Response(JSON.stringify({
      serial: 9,
      releases: [
        { release: 5, status: 'active', published_at: iso(NOW - DAY), listed: true, security: 'urgent', security_text: 'Fixes a bug in recovery.', affects: [4, 2] },
      ],
    }), { status: 200 }));
    releases = releases.filter((r) => r.release_number !== 3 && r.release_number !== 2).concat([{ release: P('c'), release_number: 2, status: 'removed' }]);
    await job.handler();
    const m = mails();
    expect(m).toHaveLength(1); // release 4's member; release 2 is removed
    expect(m[0]).toMatchObject({ to: 'g5@x.org', subject: 'Security update for your VettID vault' });
    expect(m[0].text).toContain('Release 5 of the vault software fixes a security problem in release 4');
    expect(m[0].text).toContain('What it fixes: Fixes a bug in recovery.');
    expect(m[0].text).toContain("What's new in release 5: https://vettid.org/security/releases/5/");
    ses.resetHistory();
    await job.handler();
    expect(mails()).toEqual([]);
    expect(fetchSpy.mock.calls[0][0]).toBe('https://vettid.org/security/releases/index.json');
  });

  test('the release log being unreachable does not stop the deadline notices: links stay, summaries go', async () => {
    fetchSpy.mockRejectedValue(new TypeError('fetch failed'));
    releases.push({ release: P('d'), release_number: 6, status: 'active' });
    expect((await job.handler()).sent).toBe(3);
    const g1 = mails().find((x) => x.to === 'g1@x.org')!;
    expect(g1.text).toContain("The newest release, which the app offers you, is release 6.\nWhat's new in release 6: https://vettid.org/security/releases/6/");
    expect(g1.text).toContain('Release 3 (the one that is ending): https://vettid.org/security/releases/3/');
  });

  test('ending and ended emails link the ending release\'s notes and the newest active release\'s notes and summary, from the log', async () => {
    releases.push({ release: P('d'), release_number: 5, status: 'active' }, { release: P('e'), release_number: 6, status: 'active' });
    fetchSpy.mockResolvedValue(new Response(JSON.stringify({
      serial: 11,
      releases: [
        { release: 6, status: 'active', published_at: iso(NOW - DAY), listed: true, notes: 'https://staging.vettid.org/security/releases/6/',
          summary: 'Release 6 fixes a\nthing.', security: 'none' },
        // Legacy notes (a staging release signed before the log rule): the email uses them as listed.
        { release: 3, status: 'retired', published_at: iso(NOW - 300 * DAY), listed: true, notes: 'https://github.com/vettid/vettid-vault/releases/tag/release/staging/3', summary: 'Three.', security: 'none' },
        { release: 2, status: 'removed', published_at: iso(NOW - 400 * DAY), listed: true, notes: 'javascript:alert(1)', security: 'none' },
      ],
    }), { status: 200 }));
    await job.handler();
    const m = mails();
    const g1 = m.find((x) => x.to === 'g1@x.org')!;
    expect(g1.text).toContain("The newest release, which the app offers you, is release 6. Release 6 fixes a thing.\nWhat's new in release 6: https://staging.vettid.org/security/releases/6/\n");
    expect(g1.text).toContain('Release 3 (the one that is ending): https://github.com/vettid/vettid-vault/releases/tag/release/staging/3\n');
    expect(g1.text).toContain('All releases: https://vettid.org/security/releases/');
    const g4 = m.find((x) => x.to === 'g4@x.org')!;
    expect(g4.text).toContain('The newest release, which a restarted vault moves to, is release 6.');
    // A notes value that is not an https URL is replaced by the release's entry in the stage's log.
    expect(g4.text).toContain('Release 2 (the one that ended): https://vettid.org/security/releases/2/');
  });
});

describe('how far away the end is, in the mail', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { timeLeft, endingMail } = require('../../lambda/jobs/vault-notices');
  const at = (s: string) => Date.parse(s);

  test('counted from when the mail is sent, not from the milestone: a late 7-day notice two days before the end', () => {
    // The staging drill of 2026-10-11: retired with three days' notice, so the
    // "7 days" milestone was the latest due one and went out two days before.
    expect(timeLeft('2026-10-13T15:30:00Z', at('2026-10-11T15:00:29Z'))).toBe('in 2 days');
    const m = endingMail({ n: 3, url: 'https://x/3/' }, '2026-10-13T15:30:00Z', 'ends_7', undefined, at('2026-10-11T15:00:29Z'));
    expect(m.text).toContain('ends on 2026-10-13 (in 2 days)');
    expect(m.text).not.toContain('in 7 days');
  });

  test('whole UTC days on a milestone day', () => {
    expect(timeLeft('2026-11-10T15:30:00Z', at('2026-10-11T15:00:00Z'))).toBe('in 30 days');
    expect(timeLeft('2026-10-18T15:30:00Z', at('2026-10-11T15:00:00Z'))).toBe('in 7 days');
  });

  test('tomorrow and today name the time', () => {
    expect(timeLeft('2026-10-13T15:30:00Z', at('2026-10-12T15:00:00Z'))).toBe('tomorrow at 15:30 UTC');
    // The drill's last notice: sent 30 minutes before the end, on the same day.
    expect(timeLeft('2026-10-13T15:30:00Z', at('2026-10-13T15:00:00Z'))).toBe('today at 15:30 UTC');
    const m = endingMail({ n: 3, url: 'https://x/3/' }, '2026-10-13T15:30:00Z', 'ends_1', undefined, at('2026-10-13T15:00:00Z'));
    expect(m.subject).toMatch(/^Last day/);
    expect(m.text).toContain('(today at 15:30 UTC)');
    expect(m.text).not.toContain('tomorrow');
  });
});
