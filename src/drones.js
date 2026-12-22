// Co-op enemies: drones that close in and shoot. Pure maths, no browser code.
// Each phone flies its own; only the kill counts are shared.
import { direction, heading, toCamera, angleOff } from './bugs.js';

export const DRONE = { hp: 40, far: 12, near: 3, reach: 9, radius: 0.45, chargeMs: 900, spawnMs: 1500 };

// Wave 1 ends after 4 team kills, and each wave after needs 2 more than the last.
export function waveFor(kills) {
  let wave = 1, need = 4;
  while (kills >= need) { kills -= need; wave += 1; need += 2; }
  return { wave, into: kills, need };
}

export const waveStats = wave => ({
  count: Math.min(1 + Math.ceil(wave / 2), 5),                // in the air at once
  speed: Math.min(0.7 + 0.12 * (wave - 1), 1.8),              // metres a second
  everyMs: Math.max(4200 - 300 * (wave - 1), 2000),
  damage: Math.min(6 + wave, 14),
});

// How big a drone looks, in degrees either side of its centre.
export const size = drone => Math.atan(DRONE.radius / drone.distance) * 180 / Math.PI;

export const aimOf = (drone, now) => direction(
  drone.azimuth + 4 * Math.sin(now / 900 + drone.phase),
  drone.elevation + 2.5 * Math.sin(now / 620 + drone.phase));

export function createSwarm(random = Math.random) {
  let drones = [], nextSpawn = 0, spawned = false;
  return {
    get drones() { return drones; },
    clear() { drones = []; nextSpawn = 0; spawned = false; },

    // Move everything on. Returns the damage the drones did to the player just now.
    step(view, wave, now, dtSeconds) {
      const stats = waveStats(wave);
      if (drones.length < stats.count && now >= nextSpawn) {
        // The first appears roughly ahead, so there is something to see at once.
        drones.push({ azimuth: heading(view) + (random() * 2 - 1) * (spawned ? 150 : 20), elevation: random() * 20,
          distance: DRONE.far, hp: DRONE.hp, phase: random() * 100, nextShot: now + stats.everyMs + 1500, charging: false });
        nextSpawn = now + DRONE.spawnMs;
        spawned = true;
      }
      let damage = 0;
      for (const d of drones) {
        d.distance = Math.max(DRONE.near, d.distance - stats.speed * dtSeconds);
        if (d.distance === DRONE.near) d.azimuth += 6 * dtSeconds * (d.phase > 50 ? 1 : -1);   // circle
        if (d.distance > DRONE.reach) d.nextShot = Math.max(d.nextShot, now + DRONE.chargeMs);
        d.charging = d.nextShot - now <= DRONE.chargeMs;
        if (now >= d.nextShot) {
          damage += stats.damage;
          d.nextShot = now + stats.everyMs;
          d.charging = false;
        }
      }
      return damage;
    },

    // A shot down the middle of the view: null, 'hit' or 'kill'.
    shoot(view, now, gunDamage) {
      const i = drones.findIndex(d => angleOff(toCamera(view, aimOf(d, now))) <= Math.max(size(d), 3));
      if (i < 0) return null;
      drones[i].hp -= gunDamage;
      if (drones[i].hp > 0) return 'hit';
      drones.splice(i, 1);
      nextSpawn = Math.max(nextSpawn, now + DRONE.spawnMs);
      return 'kill';
    },
  };
}
