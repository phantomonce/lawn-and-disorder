import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cropRect, isHit, targetsFor, freshHit } from '../src/targeting.js';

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
test('hunting sees animals only; solo sees confident people only', () => {
  const boxes = [{ label: 'person', score: 0.9 }, { label: 'person', score: 0.4 },
    { label: 'sheep', score: 0.4 }, { label: 'bird', score: 0.36 }];
  assert.deepEqual(targetsFor('hunt', boxes, 0.45).map(b => b.label), ['sheep', 'bird']);
  assert.deepEqual(targetsFor('solo', boxes, 0.45), [boxes[0]]);
});
test('edge 0.05 accepts a shot near the side of a small animal', () => {
  const box = { x: 300, y: 300, w: 22, h: 40 };
  assert.ok(isHit([box], 640, 0.05));
  assert.equal(isHit([box], 640), null);
});
test('either zoom level can score, but only while fresh', () => {
  const on = { x: 100, y: 100, w: 100, h: 200, label: 'person' };
  const wide = { boxes: [], size: 300, at: 1000 };
  const zoomed = { boxes: [on], size: 300, at: 900 };
  assert.equal(freshHit([wide, zoomed], 1100, 450, 0.2), on);
  assert.equal(freshHit([wide, zoomed], 1400, 450, 0.2), null);
  assert.equal(freshHit([], 1000, 450, 0.2), null);
});

test('on a slow phone a sighting lasts until the next look can arrive', async () => {
  const { freshFor, freshHit } = await import('../src/targeting.js');
  assert.equal(freshFor(450, 0), 450);
  const passes = [{ at: 0, size: 100, boxes: [{ x: 0, y: 0, w: 100, h: 100 }] }];
  assert.ok(freshHit(passes, 800, freshFor(450, 700), 0.2));
  assert.equal(freshHit(passes, 1300, freshFor(450, 700), 0.2), null);
});
