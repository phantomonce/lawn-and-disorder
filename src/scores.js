// High scores: what counts, the best kept on this phone, and checking what comes off the internet.

// The online boards, with the highest score each accepts. database.rules.json has the same limits.
export const BOARDS = { bugs: { name: 'Bug hunt', max: 600 }, drones: { name: 'Drone defence', max: 1000 }, coop: { name: 'Drone co-op', max: 2000 } };

// Bigger and rarer animals are worth more.
export const ANIMAL_POINTS = { bird: 5, cat: 10, dog: 15, sheep: 25, cow: 35, horse: 40, zebra: 50, bear: 60, giraffe: 75, elephant: 100 };
export const animalPoints = kind => (Object.hasOwn(ANIMAL_POINTS, kind) ? ANIMAL_POINTS[kind] : 0);

// One hunt. The same kind only counts again after a short wait, or one sheep could be milked for ever.
export function createBag(againMs = 5000) {
  const last = {};
  const bag = {
    total: 0,
    hit(kind, now) {
      if (now - (last[kind] ?? -Infinity) < againMs) return 0;
      last[kind] = now;
      const points = animalPoints(kind);
      bag.total += points;
      return points;
    },
  };
  return bag;
}

export const betterThan = (score, best) => score > (best ?? 0);

// Letters that are invisible or flip the reading direction have no place on a public board.
export const cleanName = name => String(name ?? '').replace(/[\p{Cc}\p{Cf}]/gu, '').trim().slice(0, 16) || 'Player';

// Anyone can send anything to a public board, so take only what makes sense.
export function topList(board, raw, myId) {
  return Object.entries(raw ?? {})
    .filter(([, e]) => typeof e?.name === 'string' && Number.isInteger(e.score) && e.score > 0 && e.score <= BOARDS[board].max)
    .map(([id, e]) => ({ name: cleanName(e.name), score: e.score, at: e.at, mine: id === myId }))
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .slice(0, 20);
}

const read = () => { try { return JSON.parse(localStorage.getItem('best')) ?? {}; } catch { return {}; } };
export const best = mode => { const v = read()[mode]; return Number.isInteger(v) && v > 0 ? v : 0; };
// Keeps the score if it is a new best.
export function record(mode, score) {
  if (!betterThan(score, best(mode))) return false;
  localStorage.setItem('best', JSON.stringify({ ...read(), [mode]: score }));
  return true;
}
