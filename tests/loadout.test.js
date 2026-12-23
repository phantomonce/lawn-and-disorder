import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanLoadout, gunStats } from '../src/loadout.js';

test('unknown or hand-edited saves fall back to defaults', () => {
  assert.equal(cleanLoadout({ gun: 'constructor', muzzle: 'silencer' }).gun, 'carbine');
  assert.equal(cleanLoadout({ muzzle: 'silencer' }).muzzle, 'brake');
  assert.deepEqual(cleanLoadout(null), cleanLoadout({}));
});
test('magazine choice changes capacity and reload time', () => {
  assert.deepEqual([gunStats({ mag: 'extended' }).magazine, gunStats({ mag: 'extended' }).reloadMs], [18, 1800]);
  assert.equal(gunStats({ mag: 'quick' }).reloadMs, 1200);
});
