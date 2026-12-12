/** A hung DynamoDB or SES call must not run the mail jobs past their timeout (lambda/shared/aws.ts). */
const handlerConfig = async (client: { config: { requestHandler: unknown } }) =>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (await (client.config.requestHandler as any).configProvider) as Record<string, unknown>;

const load = (ms?: string) => {
  const before = process.env.AWS_REQUEST_TIMEOUT_MS;
  if (ms === undefined) delete process.env.AWS_REQUEST_TIMEOUT_MS;
  else process.env.AWS_REQUEST_TIMEOUT_MS = ms;
  let m: typeof import('../../lambda/shared/aws') | undefined;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  jest.isolateModules(() => { m = require('../../lambda/shared/aws'); });
  if (before === undefined) delete process.env.AWS_REQUEST_TIMEOUT_MS;
  else process.env.AWS_REQUEST_TIMEOUT_MS = before;
  return m!;
};

test('with AWS_REQUEST_TIMEOUT_MS, DynamoDB and SES calls fail after it (an error, not only a warning)', async () => {
  process.env.AWS_REGION ??= 'us-east-1';
  const m = load('10000');
  for (const c of [m.ddb, m.ses]) {
    expect(await handlerConfig(c)).toMatchObject({ requestTimeout: 10_000, connectionTimeout: 3000, throwOnRequestTimeout: true });
  }
});

test('without it, the clients are as before', async () => {
  process.env.AWS_REGION ??= 'us-east-1';
  const m = load(undefined);
  expect(m.requestTimeout()).toEqual({});
  expect(await handlerConfig(m.ses)).not.toHaveProperty('throwOnRequestTimeout', true);
});

describe('AWS_CALL_DEADLINE_MS: a whole-call deadline (lambda/shared/deadline.ts)', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { withDeadline } = require('../../lambda/shared/deadline');
  class Client {
    seen: { abortSignal?: AbortSignal }[] = [];
    send(_cmd: unknown, opts: { abortSignal?: AbortSignal } = {}) {
      this.seen.push(opts);
      return new Promise(() => undefined); // a call that never answers (a body that never ends)
    }
  }
  afterEach(() => { delete process.env.AWS_CALL_DEADLINE_MS; });

  test('with it, a call that hangs fails by the deadline, and is aborted', async () => {
    process.env.AWS_CALL_DEADLINE_MS = '50';
    const c = withDeadline(new Client());
    const t0 = Date.now();
    await expect(c.send('x')).rejects.toMatchObject({ name: 'TimeoutError' });
    expect(Date.now() - t0).toBeLessThan(1000);
    expect(c.seen[0].abortSignal!.aborted).toBe(true);
  });

  test('a stub put on the class later still applies (tests mock the prototype)', async () => {
    process.env.AWS_CALL_DEADLINE_MS = '1000';
    const c = withDeadline(new Client());
    const spy = jest.spyOn(Client.prototype, 'send').mockResolvedValue('ok' as never);
    await expect(c.send('x')).resolves.toBe('ok');
    spy.mockRestore();
  });

  test('without it, the client is as it was', () => {
    const c = new Client();
    expect(withDeadline(c).send).toBe(Client.prototype.send);
  });
});
