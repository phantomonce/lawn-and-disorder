import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMood, damageTier } from '../src/mood.js';

const ok = { health: 100, down: false, reloading: false, healing: false };

test('four misses in a row sulk, three do not, a hit resets', () => {
  const m = createMood(0);
  for (let i = 0; i < 3; i++) m.on('miss', 100);
  assert.notEqual(m.pick(150, ok), 'sulk');
  m.on('hit', 200); m.on('miss', 300);
  assert.notEqual(m.pick(350, ok), 'sulk');
  for (let i = 0; i < 3; i++) m.on('miss', 400);
  assert.equal(m.pick(450, ok), 'sulk');
});
test('third quick kill is a streak; getting hurt breaks it', () => {
  const m = createMood(0);
  m.on('kill', 1000); assert.equal(m.pick(1100, ok), 'kill');
  m.on('kill', 2000); m.on('kill', 3000);
  assert.equal(m.pick(3100, ok), 'streak');
  m.on('hurt', 7000); m.on('kill', 9000);
  assert.equal(m.pick(9100, ok), 'kill');
});
test('a minute of nothing brings out funny faces; any action ends it', () => {
  const m = createMood(0);
  assert.equal(m.pick(60000, ok), 'crosseyed');
  assert.equal(m.pick(62600, ok), 'tongue');
  m.on('action', 63000);
  assert.equal(m.pick(63001, ok).startsWith('c'), false);
});
test('down beats everything; damage shows in four steps', () => {
  const m = createMood(0);
  m.on('kill', 0);
  assert.equal(m.pick(10, { ...ok, down: true }), 'down');
  assert.deepEqual([100, 75, 50, 25].map(damageTier), [0, 1, 2, 3]);
});

test('a down line is random, never twice running, and WASTED is not one', async () => {
  const { DOWN_LINES, downLine } = await import('../src/mood.js');
  assert.equal(DOWN_LINES.length, 22);
  assert.ok(!DOWN_LINES.some(l => /wasted/i.test(l)));
  let last = '';
  for (let i = 0; i < 300; i++) { const next = downLine(last); assert.notEqual(next, last); last = next; }
  assert.equal(new Set(DOWN_LINES.map((_, i) => downLine('', () => (i + 0.5) / DOWN_LINES.length))).size, DOWN_LINES.length);
});
