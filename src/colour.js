// Telling players apart by shirt colour. A reading is the share of each colour in the
// patch: twelve hues, plus black, grey and white. Hue changes little between sun and
// shade, so brightness is mostly ignored. No browser code.
export const MAX_PLAYERS = 6;

const HUES = 12, BLACK = 12, GREY = 13, WHITE = 14;
const MIN_PIXELS = 100;
const SURE = 0.5, LEAD = 0.15, CLOSE = 0.6;

export function signature(rgba) {
  const bins = new Array(15).fill(0);
  const pixels = Math.floor(rgba.length / 4);
  if (pixels < MIN_PIXELS) return null;
  for (let i = 0; i < pixels * 4; i += 4) {
    const r = rgba[i] / 255, g = rgba[i + 1] / 255, b = rgba[i + 2] / 255;
    const v = Math.max(r, g, b), c = v - Math.min(r, g, b);
    if (v < 0.16) { bins[BLACK] += 1; continue; }
    if (c / v < 0.3) { bins[v > 0.65 ? WHITE : v < 0.3 ? BLACK : GREY] += 1; continue; }
    const hue = v === r ? ((g - b) / c + 6) % 6 : v === g ? (b - r) / c + 2 : (r - g) / c + 4;
    // Shared between the two nearest hues, so a small shift cannot flip the answer.
    const at = hue * HUES / 6, low = Math.floor(at), share = at - low;
    bins[low % HUES] += 1 - share;
    bins[(low + 1) % HUES] += share;
  }
  return bins.map(n => n / pixels);
}

export const similarity = (a, b) => a.reduce((sum, v, i) => sum + Math.min(v, b[i]), 0);

export const average = sigs => sigs[0].map((_, i) => sigs.reduce((sum, s) => sum + s[i], 0) / sigs.length);

const ranked = (sig, players) => players.map(p => ({ ...p, score: similarity(sig, p.sig) })).sort((a, b) => b.score - a.score);

// sure is false when the best guess is weak, or another player is nearly as likely.
export function match(sig, players) {
  const [best, next] = ranked(sig, players);
  if (!best) return null;
  return { ...best, sure: best.score >= SURE && best.score - (next?.score ?? 0) >= LEAD };
}

export function tooClose(sig, players) {
  const [best] = ranked(sig, players);
  return best && best.score >= CLOSE ? best : null;
}

const NAMES = ['red', 'orange', 'yellow', 'lime', 'green', 'green', 'turquoise', 'light blue', 'blue', 'purple', 'pink', 'pink', 'black', 'grey', 'white'];
export const colourName = sig => NAMES[sig.indexOf(Math.max(...sig))];

// The chest part of a person's box, kept inside a size × size picture.
export function torso(box, size) {
  const x = Math.max(0, Math.round(box.x + box.w * 0.3)), y = Math.max(0, Math.round(box.y + box.h * 0.22));
  const w = Math.min(size, Math.round(box.x + box.w * 0.7)) - x, h = Math.min(size, Math.round(box.y + box.h * 0.5)) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}
