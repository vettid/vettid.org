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
 * Shows "Copied" (or "Copy failed") on a button for a moment, then its label
 * again. Returns the timer, so a second click restarts it.
 */
export function flashCopied(button, ok, label, timer = 0, ms = COPIED_MS, clock = { setTimeout, clearTimeout }) {
  clock.clearTimeout(timer);
  button.textContent = ok ? 'Copied' : 'Copy failed';
  return clock.setTimeout(() => { button.textContent = label; }, ms);
}
