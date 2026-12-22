import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cropRect, isHit } from '../src/targeting.js';

test('crop is a centred square of the short side times zoom', () => {
  assert.deepEqual(cropRect(1280, 720, 1), { x: 280, y: 0, size: 720 });
  assert.deepEqual(cropRect(720, 1280, 0.5), { x: 180, y: 460, size: 360 });
});
test('hit only in the middle 60% of the box width', () => {
  const box = { x: 100, y: 100, w: 200, h: 400 };
  assert.ok(isHit([{ ...box, x: 220 }], 640));
  assert.equal(isHit([box], 640), null);          // centre 320 is past the right edge
  assert.equal(isHit([{ ...box, x: 300 }], 640), null); // inside box but in outer 20%
  assert.equal(isHit([], 640), null);
});
