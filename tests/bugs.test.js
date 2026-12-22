import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/bugs.js';

const near = (got, want) => want.forEach((w, i) => assert.ok(Math.abs(got[i] - w) < 1e-9, `${got} != ${want}`));

test('upright portrait phone looks north', () => {
  const v = B.basis(0, 90, 0, 0);
  near(v.forward, [0, 1, 0]); near(v.up, [0, 0, 1]); near(v.right, [1, 0, 0]);
});
test('landscape phone, top to the left, has the right way up', () => {
  const v = B.basis(0, 0, -90, 90);
  near(v.forward, [1, 0, 0]); near(v.up, [0, 0, 1]); near(v.right, [0, -1, 0]);
});
test('a bug is shot only when the crosshair is on it, and follows the turn', () => {
  const bug = { kind: { size: 4, wobble: 0, speed: 1 }, azimuth: 90, elevation: 0, phase: 0 };
  assert.equal(B.shotBug([bug], B.basis(0, 0, -90, 90), 0), 0);   // facing east
  assert.equal(B.shotBug([bug], B.basis(0, 90, 0, 0), 0), -1);    // facing north
  assert.ok(B.toCamera(B.basis(0, 90, 0, 0), B.direction(90, 0)).x > 0.99); // it is to the right
});
test('spawn stays within the spread of the heading', () => {
  const v = B.basis(0, 0, -90, 90);
  for (const r of [0, 0.999]) assert.ok(Math.abs(B.spawn(v, 20, () => r).azimuth - 90) <= 20);
});
