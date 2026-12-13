/**
 * Whole-call deadlines for AWS calls (docs/MAIL-JOBS-QUEUE.md): the SDK's
 * request timeout (AWS_REQUEST_TIMEOUT_MS, lambda/shared/aws.ts) bounds each
 * try's wait for an answer; a deadline bounds the whole call, its tries and
 * the reading of the response body included. At the deadline the call is
 * aborted and its promise is no longer waited for.
 */

/** Runs `call`, failing with a TimeoutError after `ms`. */
export async function within<T>(ms: number, call: (abortSignal: AbortSignal) => Promise<T>): Promise<T> {
  const ac = new AbortController();
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ac.abort();
      reject(Object.assign(new Error('call deadline'), { name: 'TimeoutError' }));
    }, ms);
  });
  try {
    return await Promise.race([call(ac.signal), late]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * A client whose every call ends by AWS_CALL_DEADLINE_MS, when the function
 * sets it (the stream jobs of the vault warning emails). The client's own
 * `send` is called at call time, so a test's stub of it still applies.
 */
export function withDeadline<C extends object>(client: C): C {
  const ms = Number(process.env.AWS_CALL_DEADLINE_MS);
  if (!(Number.isFinite(ms) && ms > 0)) return client;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const c = client as any;
  c.send = (command: unknown, options?: Record<string, unknown>) =>
    within(ms, (abortSignal) => Object.getPrototypeOf(c).send.call(c, command, { ...(options ?? {}), abortSignal }));
  return client;
}
