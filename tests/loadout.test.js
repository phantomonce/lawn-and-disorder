import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLoadout, cleanOperator, gunStats, LOOKS } from '../src/loadout.js';

test('unknown or hand-edited saves fall back to defaults', () => {
  assert.equal(cleanLoadout({ gun: 'constructor', muzzle: 'silencer' }).gun, 'carbine');
  assert.equal(cleanLoadout({ muzzle: 'silencer' }).muzzle, 'brake');
  assert.deepEqual(cleanOperator({ sex: 'female', look: 'beanie', skin: 99 }), { sex: 'female', look: 'ponytail', skin: 1 });
  assert.deepEqual(cleanLoadout(null), cleanLoadout({}));
});
test('each sex has at least three looks', () => {
  for (const looks of Object.values(LOOKS)) assert.ok(Object.keys(looks).length >= 3);
});
test('magazine choice changes capacity and reload time', () => {
  assert.deepEqual([gunStats({ mag: 'extended' }).magazine, gunStats({ mag: 'extended' }).reloadMs], [18, 1800]);
  assert.equal(gunStats({ mag: 'quick' }).reloadMs, 1200);
});
