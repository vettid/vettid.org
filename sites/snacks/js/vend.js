// What the display shows after a history poll (pure; test/snacks-site.test.ts).
// A vend shows whenever the valid count went up since the last poll, even if
// a turned-down request landed after it in the same 2 seconds and the
// newest history row is not the valid one.

/**
 * @param last the previous poll's counters, or null on the first poll (no event)
 * @param c this poll's counters ({no_token, wrong_token, valid_token, served: {cookie, cake}})
 * @param latestOutcome the newest history row's outcome, if any
 * @returns {{kind: 'valid', snack: 'cookie'|'cake', slot: 'A1'|'B2'} | {kind: 'wrong'} | {kind: 'none'} | null}
 */
export function vendEvent(last, c, latestOutcome) {
  if (!last) return null;
  if (c.valid_token > last.valid_token) {
    const cake = c.served.cake > last.served.cake && !(c.served.cookie > last.served.cookie);
    return cake ? { kind: 'valid', snack: 'cake', slot: 'B2' } : { kind: 'valid', snack: 'cookie', slot: 'A1' };
  }
  if (c.wrong_token > last.wrong_token || c.no_token > last.no_token) {
    return latestOutcome === 'Wrong token' ? { kind: 'wrong' } : { kind: 'none' };
  }
  return null;
}

/** The counters vendEvent compares, copied. */
export const snapshot = (c) => ({ no_token: c.no_token, wrong_token: c.wrong_token, valid_token: c.valid_token, served: { cookie: c.served.cookie, cake: c.served.cake } });
