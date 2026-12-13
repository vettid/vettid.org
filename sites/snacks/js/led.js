// The machine's LED panel: text drawn as a 5 × 7 dot matrix in SVG, lit
// dots and dark ones, built with createElementNS (CSP + Trusted Types).
// The panel is decoration (aria-hidden); the words live in #display-text.

const SVG = 'http://www.w3.org/2000/svg';

/** Each glyph: its 7 rows, top first, each a 5-bit number with the high bit on the left. */
const FONT = {
  ' ': [0, 0, 0, 0, 0, 0, 0],
  'A': [14, 17, 17, 31, 17, 17, 17],
  'B': [30, 17, 17, 30, 17, 17, 30],
  'C': [14, 17, 16, 16, 16, 17, 14],
  'D': [28, 18, 17, 17, 17, 18, 28],
  'E': [31, 16, 16, 30, 16, 16, 31],
  'F': [31, 16, 16, 30, 16, 16, 16],
  'G': [14, 17, 16, 23, 17, 17, 15],
  'H': [17, 17, 17, 31, 17, 17, 17],
  'I': [14, 4, 4, 4, 4, 4, 14],
  'J': [7, 2, 2, 2, 2, 18, 12],
  'K': [17, 18, 20, 24, 20, 18, 17],
  'L': [16, 16, 16, 16, 16, 16, 31],
  'M': [17, 27, 21, 21, 17, 17, 17],
  'N': [17, 17, 25, 21, 19, 17, 17],
  'O': [14, 17, 17, 17, 17, 17, 14],
  'P': [30, 17, 17, 30, 16, 16, 16],
  'Q': [14, 17, 17, 17, 21, 18, 13],
  'R': [30, 17, 17, 30, 20, 18, 17],
  'S': [15, 16, 16, 14, 1, 1, 30],
  'T': [31, 4, 4, 4, 4, 4, 4],
  'U': [17, 17, 17, 17, 17, 17, 14],
  'V': [17, 17, 17, 17, 17, 10, 4],
  'W': [17, 17, 17, 21, 21, 21, 10],
  'X': [17, 17, 10, 4, 10, 17, 17],
  'Y': [17, 17, 17, 10, 4, 4, 4],
  'Z': [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 2, 4, 8, 31],
  '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12],
  '-': [0, 0, 0, 31, 0, 0, 0],
  ':': [0, 12, 12, 0, 12, 12, 0],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '.': [0, 0, 0, 0, 0, 12, 12],
};

/** The panel is always at least this many characters wide, so the dots keep one size. */
export const MIN_CHARS = 12;
const PITCH = 6; // 5 dot columns and a gap

/**
 * The dots for a line of text (upper-cased; anything without a glyph is a
 * space), centered in a panel MIN_CHARS wide or the text's width.
 * @returns {{cols: number, rows: number, on: Array<[number, number]>, off: Array<[number, number]>}}
 */
export function ledDots(text) {
  const chars = [...String(text).toUpperCase()].map((c) => (FONT[c] ? c : ' '));
  const width = Math.max(MIN_CHARS, chars.length);
  const cols = width * PITCH - 1;
  const lead = Math.floor((width - chars.length) / 2) * PITCH + ((width - chars.length) % 2 ? 3 : 0);
  const lit = new Set();
  chars.forEach((c, i) => {
    FONT[c].forEach((bits, y) => {
      for (let x = 0; x < 5; x += 1) if (bits & (16 >> x)) lit.add(`${lead + i * PITCH + x},${y}`);
    });
  });
  const on = [];
  const off = [];
  for (let y = 0; y < 7; y += 1) {
    for (let x = 0; x < cols; x += 1) (lit.has(`${x},${y}`) ? on : off).push([x, y]);
  }
  return { cols, rows: 7, on, off };
}

/** One path of round dots (radius 0.42 of a cell) at the given cells. */
function dotPath(cells) {
  return cells.map(([x, y]) => `M${x + 0.08} ${y + 0.5}a0.42 0.42 0 1 0 0.84 0a0.42 0.42 0 1 0 -0.84 0`).join('');
}

/** Draws `text` into the panel's <svg> (its viewBox follows the text's width). */
export function drawLed(svg, text) {
  const { cols, rows, on, off } = ledDots(text);
  svg.setAttribute('viewBox', `-0.5 -0.5 ${cols + 1} ${rows + 1}`);
  const dark = document.createElementNS(SVG, 'path');
  dark.setAttribute('class', 'led-off');
  dark.setAttribute('d', dotPath(off));
  const lit = document.createElementNS(SVG, 'path');
  lit.setAttribute('class', 'led-on');
  lit.setAttribute('d', dotPath(on));
  svg.replaceChildren(dark, lit);
}
