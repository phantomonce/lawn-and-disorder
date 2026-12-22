import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPickup, stepFloating, takeCard } from '../src/pickup.js';

test('a pickup waits at the start, needs 2 s of aim, then returns after 30 s', () => {
  const p = createPickup(0);
  stepFloating(p, 0, false, true);
  assert.equal(p.present, true);
  assert.equal(stepFloating(p, 100, true, true), false);
  assert.equal(stepFloating(p, 1500, false, true), false);   // looked away: start again
  stepFloating(p, 2000, true, true);
  assert.equal(stepFloating(p, 3900, true, true), false);
  assert.equal(stepFloating(p, 4000, true, true), true);
  stepFloating(p, 33000, false, true);
  assert.equal(p.present, false);
  stepFloating(p, 34000, false, true);
  assert.equal(p.present, true);
});
test('full armour leaves the pickup where it is', () => {
  const p = createPickup(0);
  stepFloating(p, 0, true, false);
  assert.equal(stepFloating(p, 5000, true, false), false);
  assert.equal(p.present, true);
});
test('a card gives armour once every 30 s', () => {
  const p = createPickup(0);
  assert.equal(takeCard(p, 0, true), true);
  assert.equal(takeCard(p, 29000, true), false);
  assert.equal(takeCard(p, 30000, false), false);
  assert.equal(takeCard(p, 30000, true), true);
});
