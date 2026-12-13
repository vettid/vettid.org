// The vault code's page (/claim#<claimId>.<k>). The fragment never leaves
// the phone except as the claim request's body, or in the "Open in VettID"
// link (vettid://add-items#<claimId>.<k>, the same fragment, handed to the
// app on this phone); it is cleared from the address bar at once. The keys
// are held in memory, never shown (masked), and put on the clipboard only by
// a Copy button.

import { $, el, fill } from './dom.js';
import { addItemsHref, keyRows } from './bundle.js';
import { copyText, flashCopied } from './copy.js';

const CLAIM_RE = /^#([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/;
const MASK = '••••••••••••';

const m = CLAIM_RE.exec(location.hash);
history.replaceState(null, '', location.pathname);

const status = $('claim-status');
const button = $('claim-btn');
const openApp = $('open-app');

/** A Copy button for one value, with a brief "Copied" state, also said in the row's status. */
function copyButton(text, label, ariaLabel, status, prefix, extraClass = '') {
  let timer = 0;
  const btn = el('button', {
    type: 'button',
    class: `btn btn-small ${extraClass}`.trim(),
    'aria-label': ariaLabel,
    on: { click: async () => { timer = flashCopied(btn, await copyText(text), { label, timer, status, prefix }); } },
  }, label);
  return btn;
}

function showKeys(bundle) {
  const rows = keyRows(bundle).map((k) => {
    const state = el('span', { class: 'key-state', role: 'status' });
    return el('li', { class: 'key-row' },
      el('span', { class: 'key-name' }, k.label),
      el('span', { class: 'key-mask', 'aria-label': 'hidden' }, MASK),
      copyButton(k.value, 'Copy', `Copy the ${k.label}`, state, `${k.label}: `),
      el('span', { class: 'key-item' }, k.name),
      copyButton(k.name, 'Copy name', `Copy the ${k.label}'s item name`, state, 'Item name: ', 'copy-name'),
      state);
  });
  fill($('keys'), rows);
  $('keys').hidden = false;
  $('claim-note').hidden = false;
}

async function claim(claimId, k) {
  button.disabled = true;
  openApp.hidden = true;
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
    showKeys(body);
  } catch {
    status.textContent = 'Could not reach the snack service. Try again.';
    button.disabled = false;
    openApp.hidden = false;
  }
}

if (!m) {
  $('claim-lede').textContent = 'Open this page by scanning the vault code on the snack machine\'s screen.';
} else {
  // Either one uses the code up: the app's link first, the keys by hand as the fallback.
  openApp.setAttribute('href', addItemsHref(m[1], m[2]));
  openApp.hidden = false;
  button.hidden = false;
  button.addEventListener('click', () => claim(m[1], m[2]), { once: false });
}
