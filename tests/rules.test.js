import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rules.js';

test('starting values', () => {
  const p = R.createPlayer(0);
  assert.deepEqual([p.health, p.armor, p.ammo, p.medkits], [100, 0, 12, 3]);
});
test('fire rate is 4 per second', () => {
  const p = R.createPlayer(0);
  assert.equal(R.tryFire(p, 1000), true);
  assert.equal(R.tryFire(p, 1200), false);
  assert.equal(R.tryFire(p, 1250), true);
  assert.equal(p.ammo, 10);
});
test('no shot or ammo lost while reloading; reload takes 1.5 s', () => {
  const p = R.createPlayer(0);
  R.tryFire(p, 0); R.startReload(p, 100);
  assert.equal(R.tryFire(p, 500), false);
  assert.equal(p.ammo, 11);
  R.tick(p, 1600, 0.1);
  assert.equal(p.ammo, 12);
});
test('armour takes damage before health, capped at 100', () => {
  const p = R.createPlayer(0);
  R.addArmor(p, 25); R.applyDamage(p, 40, 0);
  assert.deepEqual([p.armor, p.health], [0, 85]);
  R.addArmor(p, 500); assert.equal(p.armor, 100);
});
test('medkit heals 50 after 3 s and damage cancels it', () => {
  const p = R.createPlayer(0);
  R.applyDamage(p, 60, 0); R.startMedkit(p, 0); R.applyDamage(p, 20, 1000); R.tick(p, 3500, 0.1);
  assert.deepEqual([p.health, p.medkits], [20, 3]);
  R.startMedkit(p, 4000); R.tick(p, 7000, 0);
  assert.deepEqual([p.health, p.medkits], [70, 2]);
});
test('auto-heal 2 per second after 8 s', () => {
  const p = R.createPlayer(0);
  R.applyDamage(p, 20, 0);
  R.tick(p, 7000, 1); assert.equal(p.health, 80);
  R.tick(p, 9000, 1); assert.equal(p.health, 82);
});
test('down for 10 s, cannot fire, then full respawn without armour', () => {
  const p = R.createPlayer(0);
  R.addArmor(p, 25); R.applyDamage(p, 200, 0);
  assert.equal(R.tryFire(p, 100), false);
  assert.equal(p.ammo, 12);
  R.tick(p, 10000, 0.1);
  assert.deepEqual([p.health, p.armor, p.medkits, p.downUntil], [100, 0, 3, 0]);
});

test('the chosen gun sets magazine, fire rate and reload, and keeps them after respawn', async () => {
  const { gunStats } = await import('../src/loadout.js');
  const p = R.createPlayer(0, gunStats({ gun: 'smg', mag: 'extended' }));
  assert.equal(p.ammo, 33);
  assert.equal(R.tryFire(p, 1000), true);
  assert.equal(R.tryFire(p, 1150), true);
  R.startReload(p, 1200);
  R.tick(p, 2800, 0); assert.equal(p.ammo, 31);
  R.tick(p, 2900, 0); assert.equal(p.ammo, 33);
  R.applyDamage(p, 200, 3000); R.tick(p, 13000, 0);
  assert.equal(p.ammo, 33);
});

test('the shotgun loads one shell at a time, and takes longer the emptier it is', async () => {
  const { gunStats } = await import('../src/loadout.js');
  const g = gunStats({ gun: 'shotgun', mag: 'extended' });
  assert.deepEqual([g.magazine, g.shellMs], [8, 550]);
  const p = R.createPlayer(0, g);
  p.ammo = 6;
  R.startReload(p, 1000);
  assert.equal(p.reloadMs, 2 * g.shellMs + g.endMs);
  R.tick(p, 1100, 0); assert.equal(p.ammo, 6);
  R.tick(p, 1000 + g.shellMs, 0); assert.equal(p.ammo, 7);
  R.tick(p, 1000 + 2 * g.shellMs, 0); assert.equal(p.ammo, 8);
  assert.ok(p.reloadUntil, 'still pumping');
  R.tick(p, 1000 + p.reloadMs, 0); assert.equal(p.reloadUntil, 0);
});
test('other guns reload in one go', async () => {
  const p = R.createPlayer(0);
  p.ammo = 3; R.startReload(p, 0);
  assert.equal(p.reloadMs, p.gun.reloadMs);
  R.tick(p, 700, 0); assert.equal(p.ammo, 3);
});
