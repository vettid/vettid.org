// The snack site's display logic (sites/snacks/js/vend.js), LED panel
// (sites/snacks/js/led.js), claim bundle (js/bundle.js) and copy buttons
// (js/copy.js), loaded through
// test/site-esm-transform.cjs.

/* eslint-disable @typescript-eslint/no-require-imports */
const { vendEvent, snapshot } = require('../sites/snacks/js/vend.js');
const { ledDots, MIN_CHARS } = require('../sites/snacks/js/led.js');
const { keyRows, addItemsHref, NAME_SEP } = require('../sites/snacks/js/bundle.js');
const { copyText, flashCopied, realClock, COPIED_MS } = require('../sites/snacks/js/copy.js');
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

const fs = require('node:fs');
const path = require('node:path');
const site = (f: string) => fs.readFileSync(path.join(__dirname, '..', 'sites', 'snacks', f), 'utf8');

describe('the claim page reads the item bundle', () => {
  const id = 'S'.repeat(22);
  const bundle = {
    v: 1,
    from: 'snacks.vettid.org',
    items: [
      { name: `GPU key · snacks.vettid.org/s/${id}`, category: 'login', tags: ['snack', 'gpu'], fields: [{ label: 'Key', secret: true, value: 'g'.repeat(43) }] },
      { name: `Root key · snacks.vettid.org/s/${id}`, category: 'login', tags: ['snack', 'root'], fields: [{ label: 'Key', secret: true, value: 'r'.repeat(43) }] },
    ],
  };

  it('one row per item: the label is the name before " · ", with the whole name and the secret value', () => {
    expect(NAME_SEP).toBe(' · ');
    expect(keyRows(bundle)).toEqual([
      { label: 'GPU key', name: `GPU key · snacks.vettid.org/s/${id}`, value: 'g'.repeat(43) },
      { label: 'Root key', name: `Root key · snacks.vettid.org/s/${id}`, value: 'r'.repeat(43) },
    ]);
  });

  it('skips items without a secret field, and reads nothing from the old shape', () => {
    expect(keyRows({ items: [{ name: 'x', fields: [{ label: 'Key', value: 'v' }] }] })).toEqual([]);
    expect(keyRows({ keys: [{ name: 'GPU key', snack: 'gpu', value: 'v' }] })).toEqual([]);
    expect(keyRows(null)).toEqual([]);
    expect(keyRows({ items: [{ name: 'Plain', fields: [{ secret: true, value: 'v' }] }] })).toEqual([{ label: 'Plain', name: 'Plain', value: 'v' }]);
  });

  it('"Open in VettID" links the app with the claim fragment only, above "Get the keys"', () => {
    expect(addItemsHref('A'.repeat(22), 'k'.repeat(43))).toBe(`vettid://add-items#${'A'.repeat(22)}.${'k'.repeat(43)}`);
    const html = site('claim/index.html');
    expect(html).toContain('<a class="btn btn-big" id="open-app" hidden>Open in VettID</a>');
    expect(html.indexOf('id="open-app"')).toBeLessThan(html.indexOf('id="claim-btn"'));
    const js = site('js/claim.js');
    expect(js).toContain("openApp.setAttribute('href', addItemsHref(m[1], m[2]))");
    expect(js).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML/);
  });
});

describe('copy buttons', () => {
  it('copyText uses the clipboard', async () => {
    const put: string[] = [];
    const nav = { clipboard: { writeText: async (t: string) => { put.push(t); } } };
    expect(await copyText('https://snacks.vettid.org/api/s/x', nav, {})).toBe(true);
    expect(put).toEqual(['https://snacks.vettid.org/api/s/x']);
  });

  it('copyText falls back to the copy command, and says when that fails too', async () => {
    const nav = { clipboard: { writeText: async () => { throw new Error('denied'); } } };
    const fake = (ok: boolean) => {
      const t: any = { setAttribute() {}, select() {}, remove() { t.removed = true; } };
      return { t, doc: { createElement: () => t, body: { append() {} }, execCommand: () => ok } };
    };
    const a = fake(true);
    expect(await copyText('v', nav, a.doc)).toBe(true);
    expect(a.t.value).toBe('v');
    expect(a.t.removed).toBe(true);
    expect(await copyText('v', nav, fake(false).doc)).toBe(false);
  });

  it('shows "Copied" briefly, then the label again; a second click restarts the timer', () => {
    const timers: Array<{ fn: () => void; ms: number; cleared?: boolean }> = [];
    const clock = {
      setTimeout: (fn: () => void, ms: number) => timers.push({ fn, ms }),
      clearTimeout: (n: number) => { if (timers[n - 1]) timers[n - 1].cleared = true; },
    };
    const button = { textContent: 'Copy agent link' };
    const status = { textContent: '' };
    const t1 = flashCopied(button, true, { label: 'Copy agent link', status, clock });
    expect(button.textContent).toBe('Copied');
    expect(status.textContent).toBe('Copied');
    expect(timers[0].ms).toBe(COPIED_MS);
    const t2 = flashCopied(button, false, { label: 'Copy agent link', timer: t1, status, clock });
    expect(button.textContent).toBe('Copy failed');
    expect(status.textContent).toBe('Copy failed');
    expect(timers[0].cleared).toBe(true);
    timers[t2 - 1].fn();
    expect(button.textContent).toBe('Copy agent link');
  });

  it('the status says which value was copied', () => {
    const status = { textContent: '' };
    const clock = { setTimeout: () => 1, clearTimeout: () => undefined };
    flashCopied({ textContent: '' }, true, { label: 'Copy', status, prefix: 'GPU key: ', clock });
    expect(status.textContent).toBe('GPU key: copied');
    flashCopied({ textContent: '' }, false, { label: 'Copy', status, prefix: 'Item name: ', clock });
    expect(status.textContent).toBe('Item name: copy failed');
  });

  it('the default clock calls the timers as plain functions (browsers throw "Illegal invocation" otherwise)', () => {
    jest.useFakeTimers();
    const realSet = globalThis.setTimeout;
    const realClear = globalThis.clearTimeout;
    // As a browser's window.setTimeout: any `this` but the global object (or none) is refused.
    const strict = <F extends (...a: any[]) => any>(f: F) => function (this: unknown, ...args: any[]) {
      if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
      return f(...args);
    };
    globalThis.setTimeout = strict(realSet) as any;
    globalThis.clearTimeout = strict(realClear) as any;
    try {
      const button = { textContent: 'Copy agent link' };
      const status = { textContent: '' };
      const t = flashCopied(button, true, { label: 'Copy agent link', status });
      expect(button.textContent).toBe('Copied');
      flashCopied(button, true, { label: 'Copy agent link', timer: t, status });
      jest.advanceTimersByTime(COPIED_MS);
      expect(button.textContent).toBe('Copy agent link');
      expect(() => realClock.clearTimeout(realClock.setTimeout(() => undefined, 1))).not.toThrow();
      // The bug the default replaced: the timers called as methods of another object.
      const methods = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
      expect(() => methods.setTimeout(() => undefined, 1)).toThrow('Illegal invocation');
    } finally {
      globalThis.setTimeout = realSet;
      globalThis.clearTimeout = realClear;
      jest.useRealTimers();
    }
  });

  it('the session view has "Copy agent link" by the "For agents:" line, copying /api/s/<id>', () => {
    expect(site('s/index.html')).toContain('<p class="agents-line"><span class="agents-label">For agents:</span><button type="button" class="btn btn-tiny" id="copy-agent-link">Copy agent link</button><code class="agents-url" id="describe-url"></code><span class="visually-hidden" id="copy-agent-status" role="status"></span></p>');
    const js = site('js/session.js');
    expect(js).toContain('const agentLink = `${location.origin}/api/s/${id}`;');
    expect(js).toContain('$(\'describe-url\').textContent = agentLink;');
    expect(js).toContain("flashCopied(copyBtn, await copyText(agentLink), { label: 'Copy agent link', timer: copyTimer, status: $('copy-agent-status') })");
  });

  it('nothing passes the global timers as methods of an object', () => {
    for (const f of ['js/copy.js', 'js/claim.js', 'js/session.js']) expect(site(f)).not.toMatch(/\{\s*setTimeout\s*,\s*clearTimeout\s*\}/);
    expect(site('js/claim.js')).toContain("el('span', { class: 'key-state', role: 'status' })");
  });
});

describe('the claim page lede', () => {
  it('is the owner\'s wording', () => {
    expect(site('claim/index.html')).toContain('<p class="lede" id="claim-lede">This code gives the snack machine\'s two keys to one phone, once. Open in VettID to add both keys, or copy each into your vault as its own item.</p>');
  });
});

describe('the start page tells agents the item names lead to the machine', () => {
  it('says the item name carries the address, and the API', () => {
    const html = site('index.html');
    expect(html).toContain("If your owner's vault holds a snack key, its item name tells you the machine's address: <code>GPU key · snacks.vettid.org/s/&lt;id&gt;</code>. Its API is <code>https://snacks.vettid.org/api/s/&lt;id&gt;</code>.");
    expect(html).toContain('whose name starts with <code>GPU key · </code>');
    expect(html).not.toMatch(/the items are named <strong>GPU key<\/strong>/);
  });
});
