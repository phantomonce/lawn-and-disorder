import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compassHeading, between, cardinal } from '../src/nav.js';

const near = (a, b) => assert.ok(Math.abs(between(a, b)) < 0.5, `${a} not near ${b}`);

test('a phone held up reads the way the camera looks', () => {
  near(compassHeading(0, 90, 0), 0);
  near(compassHeading(90, 90, 0), 270);
  near(compassHeading(180, 90, 0), 180);
});
test('the same answer when held sideways (landscape)', () => near(compassHeading(0, 0, -90), 90));
test('no heading when the camera points straight at the ground', () => assert.equal(compassHeading(0, 0, 0), null));
test('turns are measured the short way round', () => {
  assert.equal(between(350, 10), 20);
  assert.equal(between(10, 350), -20);
});
test('cardinal letters', () => assert.deepEqual([0, 45, 90, 225, 359].map(cardinal), ['N', 'NE', 'E', 'SW', 'N']));
