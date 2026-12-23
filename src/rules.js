import { CONFIG as C } from './config.js';
import { gunStats } from './loadout.js';

// All times are milliseconds on one clock; 0 in a timer field means "not running".
export function createPlayer(now, gun = gunStats()) {
  return { gun, health: C.health, armor: 0, ammo: gun.magazine, medkits: C.medkits,
    lastShot: -Infinity, reloadUntil: 0, medkitUntil: 0, downUntil: 0, lastDamage: now };
}

export function tryFire(p, now) {
  if (p.downUntil || p.reloadUntil || p.medkitUntil || now - p.lastShot < p.gun.fireIntervalMs) return false;
  if (p.ammo <= 0) return false;
  p.ammo -= 1;
  p.lastShot = now;
  return true;
}

export function startReload(p, now) {
  if (p.downUntil || p.reloadUntil || p.medkitUntil || p.ammo === p.gun.magazine) return false;
  // reloadMs: how long this reload takes, which for shells depends on how many are missing.
  p.reloadMs = p.gun.shellMs ? (p.gun.magazine - p.ammo) * p.gun.shellMs + p.gun.endMs : p.gun.reloadMs;
  p.reloadFrom = now;
  p.loadedFrom = p.ammo;
  p.reloadUntil = now + p.reloadMs;
  return true;
}

export function startMedkit(p, now) {
  if (p.downUntil || p.reloadUntil || p.medkitUntil || !p.medkits || p.health >= C.health) return false;
  p.medkitUntil = now + C.medkitMs;
  return true;
}

export function heal(p, amount) { p.health = Math.min(C.health, p.health + amount); }
// A friend's medkit: tops us up, or gets us back on our feet.
export function teamHeal(p, now) {
  if (p.downUntil) { p.downUntil = 0; p.health = 0; p.lastDamage = now; }
  heal(p, C.teamHeal);
}
export function addArmor(p, amount) { p.armor = Math.min(C.armorMax, p.armor + amount); }

export function applyDamage(p, amount, now) {
  if (p.downUntil) return;
  const absorbed = Math.min(p.armor, amount);
  p.armor -= absorbed;
  p.health = Math.max(0, p.health - (amount - absorbed));
  p.lastDamage = now;
  p.medkitUntil = 0;
  if (p.health === 0) {
    p.armor = 0;
    p.reloadUntil = 0;
    p.downUntil = now + C.downMs;
  }
}

export function tick(p, now, dtSeconds) {
  if (p.downUntil) {
    if (now >= p.downUntil) Object.assign(p, createPlayer(now, p.gun));
    return;
  }
  // Each shell counts as it goes in, a little before the hand comes away.
  if (p.reloadUntil && p.gun.shellMs) p.ammo = Math.min(p.gun.magazine, p.loadedFrom + Math.floor((now - p.reloadFrom) / p.gun.shellMs + 0.4));
  if (p.reloadUntil && now >= p.reloadUntil) { p.reloadUntil = 0; p.ammo = p.gun.magazine; }
  if (p.medkitUntil && now >= p.medkitUntil) { p.medkitUntil = 0; p.medkits -= 1; heal(p, C.medkitHeal); }
  if (now - p.lastDamage >= C.regenDelayMs) heal(p, C.regenPerSec * dtSeconds);
}
