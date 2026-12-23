// No 0/O or 1/I, so codes are easy to read out.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const roomCode = (random = Math.random) =>
  Array.from({ length: 4 }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('');
export const playerId = () => Math.random().toString(36).slice(2, 10);
export const loadScript = url => new Promise((resolve, reject) => {
  const el = document.createElement('script');
  el.src = url;   // callers resolve it against their own file
  el.onload = resolve;
  el.onerror = () => reject(new Error('Part of the game could not be downloaded. Check your connection.'));
  document.head.append(el);
});

// Text from the other phone, or null if it is too long or not a message.
export function readMessage(text) {
  if (typeof text !== 'string' || text.length > 1000) return null;
  try { return JSON.parse(text); } catch { return null; }
}
