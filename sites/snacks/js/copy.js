// Copy to the clipboard, and the brief "Copied" state on the button that did
// it. Used by the claim page (the keys) and the session view (the agent link).

/**
 * Puts text on the clipboard. Older browsers: a hidden, read-only field and
 * the copy command. True if it worked.
 */
export async function copyText(text, nav = navigator, doc = document) {
  try {
    await nav.clipboard.writeText(text);
    return true;
  } catch {
    const t = doc.createElement('textarea');
    t.className = 'offscreen';
    t.readOnly = true;
    t.setAttribute('aria-hidden', 'true');
    t.value = text;
    doc.body.append(t);
    t.select();
    let ok = false;
    try { ok = doc.execCommand('copy'); } catch { ok = false; }
    t.remove();
    return ok;
  }
}

export const COPIED_MS = 1500;

/**
 * The page's timers, called as plain functions: browsers throw "Illegal
 * invocation" when setTimeout runs with another object as `this`, so the
 * timers are never called as methods of an object holding them.
 */
export const realClock = {
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: (t) => clearTimeout(t),
};

/**
 * Shows "Copied" (or "Copy failed") on a button for a moment, then its
 * label again, and says the same in a role="status" element (`status`,
 * optional, with `prefix` before it) so screen readers hear it: the buttons
 * may carry an aria-label, which hides their own text. Returns the timer,
 * so a second click restarts it.
 */
export function flashCopied(button, ok, { label, timer = 0, status = null, prefix = '', ms = COPIED_MS, clock = realClock } = {}) {
  clock.clearTimeout(timer);
  const said = ok ? 'Copied' : 'Copy failed';
  button.textContent = said;
  if (status) status.textContent = `${prefix}${prefix ? said.toLowerCase() : said}`;
  return clock.setTimeout(() => { button.textContent = label; }, ms);
}
