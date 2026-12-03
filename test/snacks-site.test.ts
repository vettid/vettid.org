// The snack site's display logic (sites/snacks/js/vend.js) and LED panel
// (sites/snacks/js/led.js), loaded through
// test/site-esm-transform.cjs.

/* eslint-disable @typescript-eslint/no-require-imports */
const { vendEvent, snapshot } = require('../sites/snacks/js/vend.js');
const { ledDots, MIN_CHARS } = require('../sites/snacks/js/led.js');
/* eslint-enable @typescript-eslint/no-require-imports */

const counters = (no = 0, wrong = 0, valid = 0, gpu = 0, root = 0) => ({ no_token: no, wrong_token: wrong, valid_token: valid, served: { gpu, root } });

describe('the display after a poll', () => {
  it('shows nothing on the first poll or when nothing changed', () => {
    expect(vendEvent(null, counters(3, 1, 1, 1, 0), 'No token')).toBeNull();
    expect(vendEvent(snapshot(counters(3)), counters(3), 'No token')).toBeNull();
  });

  it('vends whenever valid_token went up, even if the newest row is a turned-down one', () => {
    expect(vendEvent(snapshot(counters(3)), counters(5, 0, 1, 1, 0), 'No token')).toEqual({ kind: 'valid', snack: 'gpu', slot: 'A1' });
    expect(vendEvent(snapshot(counters(3)), counters(3, 2, 1, 0, 1), 'Wrong token')).toEqual({ kind: 'valid', snack: 'root', slot: 'B2' });
  });

  it('a turned-down request shows NO SNACK or WRONG TOKEN by the newest row', () => {
    expect(vendEvent(snapshot(counters(1)), counters(2), 'No token')).toEqual({ kind: 'none' });
    expect(vendEvent(snapshot(counters(1)), counters(2, 1), 'Wrong token')).toEqual({ kind: 'wrong' });
  });

  it('snapshot copies the counters', () => {
    const c = counters(1, 2, 3, 2, 1);
    const s = snapshot(c);
    c.served.gpu = 9;
    expect(s.served.gpu).toBe(2);
  });
});

describe('the LED panel', () => {
  it('keeps one dot size for short words and centers them', () => {
    const d = ledDots('NO GPU');
    expect(d.cols).toBe(MIN_CHARS * 6 - 1);
    expect(d.rows).toBe(7);
    expect(d.on.length + d.off.length).toBe(d.cols * 7);
    const xs = d.on.map(([x]: [number, number]) => x);
    expect(Math.min(...xs) + Math.max(...xs)).toBeGreaterThanOrEqual(d.cols - 3);
    expect(Math.min(...xs) + Math.max(...xs)).toBeLessThanOrEqual(d.cols + 1);
  });

  it('widens for longer text, upper-cases, and draws unknown characters as spaces', () => {
    expect(ledDots('NO SUCH SESSION').cols).toBe(15 * 6 - 1);
    expect(ledDots('vending a1').on).toEqual(ledDots('VENDING A1').on);
    expect(ledDots('~~~').on).toEqual([]);
  });
});
