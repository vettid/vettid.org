// The snack site's display logic (sites/snacks/js/vend.js), loaded through
// test/site-esm-transform.cjs.

/* eslint-disable @typescript-eslint/no-require-imports */
const { vendEvent, snapshot } = require('../sites/snacks/js/vend.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const counters = (no = 0, wrong = 0, valid = 0, cookie = 0, cake = 0) => ({ no_token: no, wrong_token: wrong, valid_token: valid, served: { cookie, cake } });

describe('the display after a poll', () => {
  it('shows nothing on the first poll or when nothing changed', () => {
    expect(vendEvent(null, counters(3, 1, 1, 1, 0), 'No token')).toBeNull();
    expect(vendEvent(snapshot(counters(3)), counters(3), 'No token')).toBeNull();
  });

  it('vends whenever valid_token went up, even if the newest row is a turned-down one', () => {
    expect(vendEvent(snapshot(counters(3)), counters(5, 0, 1, 1, 0), 'No token')).toEqual({ kind: 'valid', snack: 'cookie', slot: 'A1' });
    expect(vendEvent(snapshot(counters(3)), counters(3, 2, 1, 0, 1), 'Wrong token')).toEqual({ kind: 'valid', snack: 'cake', slot: 'B2' });
  });

  it('a turned-down request shows NO SNACK or WRONG TOKEN by the newest row', () => {
    expect(vendEvent(snapshot(counters(1)), counters(2), 'No token')).toEqual({ kind: 'none' });
    expect(vendEvent(snapshot(counters(1)), counters(2, 1), 'Wrong token')).toEqual({ kind: 'wrong' });
  });

  it('snapshot copies the counters', () => {
    const c = counters(1, 2, 3, 2, 1);
    const s = snapshot(c);
    c.served.cookie = 9;
    expect(s.served.cookie).toBe(2);
  });
});
