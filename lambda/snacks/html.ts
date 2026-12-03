import { Outcome, OUTCOMES } from './core';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);

/**
 * The small page a browser gets from a snack URL (agents get JSON). No
 * script, no inline style (the site's CSP): the look is /assets/snacks.css.
 */
export function snackPage(outcome: Outcome | undefined, snack: string, slot: string, message: string): string {
  const kind = outcome === OUTCOMES.valid ? 'valid' : outcome === OUTCOMES.wrong ? 'wrong' : 'none';
  const title = outcome === OUTCOMES.valid ? `Here is your ${snack}` : 'No snack';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)} | VettID snacks</title>
<link rel="stylesheet" href="/assets/fonts.css">
<link rel="stylesheet" href="/assets/snacks.css">
</head>
<body class="result result-${kind}">
<main class="result-card">
<p class="result-slot">Slot ${esc(slot)} &middot; ${esc(snack)}</p>
<h1 class="result-title">${esc(title)}</h1>
<p class="result-message">${esc(message)}</p>
${outcome ? `<p class="result-outcome">${esc(outcome)}</p>` : ''}
<p class="result-foot">A LEASH demo by <a href="https://vettid.org/">VettID</a>. Only an agent whose owner's vault holds the key gets a snack. <a href="/">What is this?</a></p>
</main>
</body>
</html>
`;
}
