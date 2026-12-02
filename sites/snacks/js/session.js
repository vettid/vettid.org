// The session view (/s/<id>): the two QR codes, the shelf, the display, the
// totals and the live history, refreshed every 2 seconds. Builds the DOM
// with text nodes only (CSP + Trusted Types).

import { $, el, fill } from './dom.js';
import { qrModules, qrSvg } from './qr.js';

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

let lastTotal = -1;
let claimed = false;
let claim = '';

function renderClaim(keysClaimed) {
  if (keysClaimed === claimed && $('vault-qr').childElementCount) return;
  claimed = keysClaimed;
  const box = $('vault-qr');
  if (claimed) {
    fill(box, el('p', { class: 'claimed' }, 'Keys claimed'));
    $('vault-sub').textContent = 'The keys are in the owner\'s vault. This code no longer works.';
  } else if (claim) {
    showQr(box, `${location.origin}/claim#${claim}`, 'Vault code: owner, scan to load your vault');
  } else {
    fill(box, el('p', { class: 'claimed' }, 'Vault code not here'));
    $('vault-sub').textContent = 'It shows only in the tab that started this session.';
  }
}

function render(h) {
  renderClaim(Boolean(h.keys_claimed));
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

  const total = c.no_token + c.wrong_token + c.valid_token;
  if (lastTotal >= 0 && total > lastTotal && h.attempts.length) {
    const latest = h.attempts[0];
    if (latest.outcome === 'Valid token') {
      setDisplay(`VENDING ${latest.slot}`, 'valid');
      drop(latest.snack);
    } else if (latest.outcome === 'Wrong token') {
      setDisplay('WRONG TOKEN', 'wrong');
    } else {
      setDisplay('NO SNACK', 'none');
    }
  }
  lastTotal = total;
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
  renderClaim(false);
  poll();
  setInterval(poll, POLL_MS);
}

init();
