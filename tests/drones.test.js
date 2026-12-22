import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSwarm, waveFor, waveStats, DRONE } from '../src/drones.js';
import { basis } from '../src/bugs.js';

const view = basis(0, 90, 0, 0);   // phone upright, looking north
const still = () => 0.5;           // drones spawn dead ahead

test('waves end on team kills and need more each time', () => {
  assert.deepEqual(waveFor(0), { wave: 1, into: 0, need: 4 });
  assert.deepEqual(waveFor(4), { wave: 2, into: 0, need: 6 });
  assert.deepEqual(waveFor(11), { wave: 3, into: 1, need: 8 });
  assert.ok(waveStats(9).count <= 5 && waveStats(9).damage <= 14);
});
test('a drone flies closer, warns, then shoots', () => {
  const s = createSwarm(still);
  assert.equal(s.step(view, 1, 0, 0), 0);
  const [d] = s.drones;
  let now = 0, damage = 0, warned = false;
  while (!damage && now < 30000) { now += 100; damage = s.step(view, 1, now, 0.1); warned ||= d.charging; }
  assert.ok(warned && damage > 0);
  assert.ok(d.distance <= DRONE.reach && d.distance >= DRONE.near);
});
test('it takes two carbine hits to destroy one, and missing does nothing', () => {
  const s = createSwarm(() => 0.5);
  s.step(view, 1, 0, 0);
  s.drones[0].elevation = 0; s.drones[0].phase = 0; s.drones[0].azimuth = 0;
  assert.equal(s.shoot(basis(180, 90, 0, 0), 0, 20), null);
  assert.equal(s.shoot(view, 0, 20), 'hit');
  assert.equal(s.shoot(view, 0, 20), 'kill');
  assert.equal(s.drones.length, 0);
});
