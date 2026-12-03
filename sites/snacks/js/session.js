// The session view (/s/<id>): the two QR codes, the shelf, the display, the
// totals and the live history, refreshed every 2 seconds. Builds the DOM
// with text nodes only (CSP + Trusted Types).

import { $, el, fill } from './dom.js';
import { qrModules, qrSvg } from './qr.js';
import { snapshot, vendEvent } from './vend.js';

const ID_RE = /^[A-Za-z0-9_-]{22}$/;
const CLAIM_RE = /^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/;
const POLL_MS = 2000;
const DISPLAY_REST = 'INSERT TOKEN';
const DISPLAY_HOLD_MS = 5000;

const id = decodeURIComponent(location.pathname.split('/')[2] || '');
const storageKey = `snacks-claim-${id}`;

const store = {
  get() { try { return sessionStorage.getItem(storageKey) || ''; } catch { return ''; } },
  set(v) { try { sessionStorage.setItem(storageKey, v); } catch { /* memory only */ } },
};

/** The vault code's claim (claimId.k): from the fragment the start page set, then this tab's storage. */
function takeClaim() {
  const m = /^#c=(.*)$/.exec(location.hash);
  if (m && CLAIM_RE.test(m[1])) {
    store.set(m[1]);
    history.replaceState(null, '', location.pathname);
    return m[1];
  }
  if (location.hash) history.replaceState(null, '', location.pathname);
  return store.get();
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function showQr(box, text, label) {
  fill(box, qrSvg(qrModules(text), label));
}

function fmtTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

const OUTCOME_CLASS = { 'No token': 'none', 'Wrong token': 'wrong', 'Valid token': 'valid' };

let displayTimer = 0;
function setDisplay(text, kind) {
  const d = $('display');
  d.textContent = text;
  d.className = `display${kind ? ` display-${kind}` : ''}`;
  clearTimeout(displayTimer);
  if (text !== DISPLAY_REST) {
    displayTimer = setTimeout(() => { d.textContent = DISPLAY_REST; d.className = 'display'; }, DISPLAY_HOLD_MS);
  }
}

function drop(snack) {
  const tray = $('tray');
  const item = el('span', { class: `snack snack-${snack}${reducedMotion() ? '' : ' dropping'}` });
  fill(tray, item);
}

const VAULT_SHOW_MS = 60_000;

let last = null; // the previous poll's counters
let claimed = false;
let claim = '';
let vaultShown = false;
let vaultTimer = 0;

/**
 * The vault code sits next to "Everyone: scan" on a shared screen, so it is
 * drawn only when the presenter asks, for 60 seconds at most, and never
 * again once the keys are claimed.
 */
function renderVault() {
  const box = $('vault-qr');
  const sub = $('vault-sub');
  if (claimed) {
    clearTimeout(vaultTimer);
    vaultShown = false;
    fill(box, el('p', { class: 'claimed' }, 'Keys claimed'));
    sub.textContent = 'The keys are in the owner\'s vault. This code no longer works.';
    return;
  }
  if (!claim) {
    fill(box, el('p', { class: 'claimed' }, 'Vault code not here'));
    sub.textContent = 'It shows only in the tab that started this session.';
    return;
  }
  if (vaultShown) {
    if (!box.querySelector('svg')) showQr(box, `${location.origin}/claim#${claim}`, 'Vault code: owner, scan to load your vault');
    sub.textContent = 'Owner only. Hides in 60 seconds; one phone, once, within 10 minutes.';
    return;
  }
  const again = box.dataset.shownOnce === '1';
  fill(box, el('button', { type: 'button', class: 'btn', id: 'show-vault', on: { click: showVault } }, again ? 'Show vault code again' : 'Show vault code'));
  sub.textContent = 'For the owner\'s phone only. One phone, once, within 10 minutes.';
}

function showVault() {
  vaultShown = true;
  $('vault-qr').dataset.shownOnce = '1';
  clearTimeout(vaultTimer);
  vaultTimer = setTimeout(() => { vaultShown = false; renderVault(); }, VAULT_SHOW_MS);
  renderVault();
}

function render(h) {
  const nowClaimed = Boolean(h.keys_claimed);
  if (nowClaimed !== claimed) {
    claimed = nowClaimed;
    renderVault();
  }
  const c = h.counters;
  $('served-cookie').textContent = String(c.served.cookie);
  $('served-cake').textContent = String(c.served.cake);
  $('total-down').textContent = String(c.turned_down);
  $('total-served').textContent = String(c.served.cookie + c.served.cake);

  const rows = h.attempts.map((a) => el('li', { class: `tape-row tape-${OUTCOME_CLASS[a.outcome] || 'none'}` },
    el('span', { class: 'tape-time' }, fmtTime(a.at)),
    el('span', { class: 'tape-slot' }, `${a.slot} ${a.snack}`),
    el('span', { class: 'tape-outcome' }, a.outcome)));
  fill($('tape'), rows);
  $('tape-empty').hidden = rows.length > 0;

  const ev = vendEvent(last, c, h.attempts[0] && h.attempts[0].outcome);
  if (ev && ev.kind === 'valid') {
    setDisplay(`VENDING ${ev.slot}`, 'valid');
    drop(ev.snack);
  } else if (ev && ev.kind === 'wrong') {
    setDisplay('WRONG TOKEN', 'wrong');
  } else if (ev) {
    setDisplay('NO SNACK', 'none');
  }
  last = snapshot(c);
}

let busy = false;
let stopped = false;
async function poll() {
  if (busy || stopped) return;
  busy = true;
  try {
    const r = await fetch(`/api/s/${encodeURIComponent(id)}/history`, { headers: { accept: 'application/json' }, cache: 'no-store' });
    if (r.status === 404) {
      stopped = true;
      setDisplay('SESSION ENDED', 'wrong');
      clearTimeout(displayTimer);
      return;
    }
    if (r.ok) render(await r.json());
  } catch {
    // Keep the last view; the next poll tries again.
  } finally {
    busy = false;
  }
}

function init() {
  if (!ID_RE.test(id)) {
    setDisplay('NO SUCH SESSION', 'wrong');
    clearTimeout(displayTimer);
    return;
  }
  claim = takeClaim();
  const cookieUrl = `${location.origin}/api/s/${id}/cookie`;
  showQr($('crowd-qr'), cookieUrl, 'Audience code: the cookie URL');
  $('crowd-link').textContent = cookieUrl.replace(/^https:\/\//, '');
  $('describe-url').textContent = `GET ${location.origin}/api/s/${id}`;
  renderVault();
  poll();
  setInterval(poll, POLL_MS);
}

init();
