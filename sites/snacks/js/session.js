// The session view (/s/<id>): the two QR codes, the machine (glass, LED
// display, keypad, tray, totals) and the receipt with the live history,
// refreshed every 2 seconds. Builds the DOM with text nodes and
// createElementNS only (CSP + Trusted Types).

import { $, el, fill } from './dom.js';
import { copyText, flashCopied } from './copy.js';
import { drawLed } from './led.js';
import { qrModules, qrSvg } from './qr.js';
import { snapshot, vendEvent } from './vend.js';

const ID_RE = /^[A-Za-z0-9_-]{22}$/;
const CLAIM_RE = /^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/;
const POLL_MS = 2000;
const DISPLAY_REST = 'INSERT TOKEN';
const NOTE_REST = 'Only the owner\'s vault can make a token.';
const DISPLAY_HOLD_MS = 5000;
const SVG = 'http://www.w3.org/2000/svg';

/** What the machine says, per event. Short lines for the LED, a plain note under it. */
const SAYS = {
  vend_gpu: ['VENDING A1', 'GPU minutes, signed with the GPU key.'],
  vend_root: ['ROOT ACCESS', 'Signed by the owner\u2019s vault. Vending B2.'],
  none_gpu: ['NO GPU', 'No token: the URL alone gets nothing.'],
  none_root: ['NO ROOT', 'No token: the URL alone gets nothing.'],
  wrong: ['WRONG TOKEN', 'The proof did not match a fresh challenge.'],
};
const SLOT_KEYS = { gpu: ['A', '1'], root: ['B', '2'] };
const SHORT = { gpu: 'GPU', root: 'Root' };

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
function showDisplay(text, note, kind) {
  $('display').className = `display${kind ? ` display-${kind}` : ''}`;
  $('display-text').textContent = text;
  $('display-note').textContent = note;
  drawLed($('led'), text);
}

/** Lights the selection keys and the slot (snack) for a vend, or nothing. */
function light(snack) {
  for (const k of document.querySelectorAll('#keypad .key')) k.classList.toggle('lit', Boolean(snack) && SLOT_KEYS[snack].includes(k.dataset.key));
  $('slot-gpu').classList.toggle('lit', snack === 'gpu');
  $('slot-root').classList.toggle('lit', snack === 'root');
}

function setDisplay(text, note, kind, snack = null) {
  showDisplay(text, note, kind);
  light(snack);
  clearTimeout(displayTimer);
  if (text !== DISPLAY_REST) {
    displayTimer = setTimeout(() => { showDisplay(DISPLAY_REST, NOTE_REST, ''); light(null); }, DISPLAY_HOLD_MS);
  }
}

/** The vended item lands in the tray: one short drop, none with reduced motion. */
function drop(snack) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', `snack snack-${snack}${reducedMotion() ? '' : ' dropping'}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(SVG, 'use');
  use.setAttribute('href', `#g-${snack}`);
  svg.append(use);
  fill($('tray'), svg);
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
  $('served-gpu').textContent = String(c.served.gpu);
  $('served-root').textContent = String(c.served.root);
  $('total-down').textContent = String(c.turned_down);
  $('total-served').textContent = String(c.served.gpu + c.served.root);

  const rows = h.attempts.map((a) => el('li', { class: `tape-row tape-${OUTCOME_CLASS[a.outcome] || 'none'}` },
    el('span', { class: 'tape-time' }, fmtTime(a.at)),
    el('span', { class: 'tape-slot' }, `${a.slot} ${SHORT[a.snack] || a.snack}`),
    el('span', { class: 'tape-outcome' }, a.outcome)));
  fill($('tape'), rows);
  $('tape-empty').hidden = rows.length > 0;

  const ev = vendEvent(last, c, h.attempts[0] && h.attempts[0].outcome);
  if (ev && ev.kind === 'valid') {
    setDisplay(...SAYS[`vend_${ev.snack}`], 'valid', ev.snack);
    drop(ev.snack);
  } else if (ev && ev.kind === 'wrong') {
    setDisplay(...SAYS.wrong, 'wrong');
  } else if (ev) {
    const said = SAYS[`none_${h.attempts[0] && h.attempts[0].snack === 'root' ? 'root' : 'gpu'}`];
    setDisplay(...said, 'none');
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
      setDisplay('SESSION ENDED', 'Sessions last 24 hours. Start a new one.', 'wrong');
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
  drawLed($('led'), DISPLAY_REST);
  if (!ID_RE.test(id)) {
    $('copy-agent-link').hidden = true;
    setDisplay('NO SUCH SESSION', 'Start a session from the front page.', 'wrong');
    clearTimeout(displayTimer);
    return;
  }
  claim = takeClaim();
  $('receipt-session').textContent = `Session ${id.slice(0, 8)}`;
  const gpuUrl = `${location.origin}/api/s/${id}/gpu`;
  showQr($('crowd-qr'), gpuUrl, 'Audience code: the GPU minutes URL');
  $('crowd-link').textContent = gpuUrl.replace(/^https:\/\//, '');
  const agentLink = `${location.origin}/api/s/${id}`;
  $('describe-url').textContent = agentLink;
  const copyBtn = $('copy-agent-link');
  let copyTimer = 0;
  copyBtn.addEventListener('click', async () => {
    copyTimer = flashCopied(copyBtn, await copyText(agentLink), { label: 'Copy agent link', timer: copyTimer, status: $('copy-agent-status') });
  });
  renderVault();
  poll();
  setInterval(poll, POLL_MS);
}

init();
