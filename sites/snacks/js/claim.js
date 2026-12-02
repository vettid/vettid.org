// The vault code's page (/claim#<claimId>.<k>). The fragment never leaves
// the phone except as the claim request's body; it is cleared from the
// address bar at once. The keys are held in memory, never shown (masked),
// and put on the clipboard only by a Copy button.

import { $, el, fill } from './dom.js';

const CLAIM_RE = /^#([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/;
const MASK = '••••••••••••';

const m = CLAIM_RE.exec(location.hash);
history.replaceState(null, '', location.pathname);

const status = $('claim-status');
const button = $('claim-btn');

async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers: a hidden, read-only field and the copy command.
    const t = el('textarea', { class: 'offscreen', readOnly: true, 'aria-hidden': 'true' });
    t.value = text;
    document.body.append(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    t.remove();
    return ok;
  }
}

function showKeys(keys) {
  const rows = keys.map((k) => {
    const state = el('span', { class: 'key-state', role: 'status' });
    const btn = el('button', {
      type: 'button',
      class: 'btn btn-small',
      'aria-label': `Copy the ${k.name}`,
      on: {
        click: async () => {
          state.textContent = (await copy(k.value)) ? 'Copied' : 'Copy failed';
        },
      },
    }, 'Copy');
    return el('li', { class: 'key-row' },
      el('span', { class: 'key-name' }, k.name),
      el('span', { class: 'key-mask', 'aria-label': 'hidden' }, MASK),
      btn, state);
  });
  fill($('keys'), rows);
  $('keys').hidden = false;
  $('claim-note').hidden = false;
}

async function claim(claimId, k) {
  button.disabled = true;
  status.textContent = 'Getting the keys…';
  try {
    const r = await fetch(`/api/claim/${encodeURIComponent(claimId)}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ k }),
    });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) {
      status.textContent = body.message || `The snack service answered ${r.status}.`;
      button.hidden = true;
      return;
    }
    button.hidden = true;
    status.textContent = 'Keys received. Copy each into your vault.';
    showKeys(body.keys);
  } catch {
    status.textContent = 'Could not reach the snack service. Try again.';
    button.disabled = false;
  }
}

if (!m) {
  $('claim-lede').textContent = 'Open this page by scanning the vault code on the snack machine\'s screen.';
} else {
  button.hidden = false;
  button.addEventListener('click', () => claim(m[1], m[2]), { once: false });
}
