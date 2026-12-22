// When an armour pickup is waiting, and when it has been collected. No browser code.
import { CONFIG as C } from './config.js';

export const createPickup = now => ({ spawnAt: now, present: false, since: 0 });

// Floating pickup: aimed = the crosshair is on it; wanted = armour is not already full.
// Returns true at the moment it is collected.
export function stepFloating(p, now, aimed, wanted) {
  if (!p.present) {
    if (now >= p.spawnAt) p.present = true;
    return false;
  }
  if (!aimed || !wanted) { p.since = 0; return false; }
  p.since ||= now;
  if (now - p.since < C.pickupHoldMs) return false;
  Object.assign(p, { present: false, since: 0, spawnAt: now + C.pickupEveryMs });
  return true;
}

// Printed card: each player waits before collecting again, so nobody can camp on it.
export function takeCard(p, now, wanted) {
  if (!wanted || now < p.spawnAt) return false;
  p.spawnAt = now + C.pickupEveryMs;
  return true;
}
