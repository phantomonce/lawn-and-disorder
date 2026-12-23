import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offset, validPos } from '../src/geo.js';

test('distance and compass direction between two phones', () => {
  const home = [-27, 30.8];
  const north = offset(home, [-26.9999, 30.8]), east = offset(home, [-27, 30.8001]);
  assert.ok(Math.abs(north.distance - 11.1) < 0.2 && Math.round(north.bearing) === 0);
  assert.ok(Math.abs(east.distance - 9.9) < 0.2 && Math.round(east.bearing) === 90);
});
test('only real positions are accepted', () => {
  assert.ok(validPos([-27, 30.8]));
  for (const bad of [null, 'x', [1], [91, 0], [0, 181], [NaN, 0], ['1', '2']]) assert.ok(!validPos(bad));
});
