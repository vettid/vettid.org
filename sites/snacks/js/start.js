// Start page: one button that starts a session and opens its view. The
// vault code's claim link rides in the view's URL fragment (never sent to
// a server); the view keeps it in this tab only.

import { $ } from './dom.js';

const button = $('start');
const status = $('start-status');

button.addEventListener('click', async () => {
  button.disabled = true;
  status.textContent = 'Starting…';
  try {
    const r = await fetch('/api/sessions', { method: 'POST', headers: { accept: 'application/json' } });
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.message || `The snack service answered ${r.status}.`);
    const claim = String(body.claim_url).split('#')[1] || '';
    location.assign(`/s/${encodeURIComponent(body.session_id)}#c=${claim}`);
  } catch (e) {
    status.textContent = e instanceof Error ? e.message : 'Could not start a session.';
    button.disabled = false;
  }
});
