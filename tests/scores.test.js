import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BOARDS, ANIMAL_POINTS, animalPoints, createBag, betterThan, topList, cleanName } from '../src/scores.js';
import { ANIMALS } from '../src/targeting.js';

test('every animal is worth points, and bigger is worth more', () => {
  for (const a of ANIMALS) assert.ok(ANIMAL_POINTS[a] > 0, a);
  assert.ok(ANIMAL_POINTS.elephant > ANIMAL_POINTS.cow && ANIMAL_POINTS.cow > ANIMAL_POINTS.sheep && ANIMAL_POINTS.sheep > ANIMAL_POINTS.dog);
  assert.equal(animalPoints('toString'), 0);
});
test('the same kind of animal cannot be farmed by firing fast', () => {
  const bag = createBag(5000);
  assert.equal(bag.hit('sheep', 1000), ANIMAL_POINTS.sheep);
  assert.equal(bag.hit('sheep', 2000), 0);
  assert.equal(bag.hit('dog', 2000), ANIMAL_POINTS.dog);
  assert.equal(bag.hit('sheep', 6100), ANIMAL_POINTS.sheep);
  assert.equal(bag.total, ANIMAL_POINTS.sheep * 2 + ANIMAL_POINTS.dog);
});
test('only a higher score replaces the best', () => {
  assert.ok(betterThan(1, undefined));
  assert.ok(!betterThan(0, undefined));
  assert.ok(!betterThan(5, 5));
});
test('entries from the internet are checked and sorted', () => {
  const list = topList('bugs', { a: { name: 'Ann', score: 5, at: 2 }, b: { name: 'x'.repeat(99), score: 9, at: 1 },
    c: { name: 'Cheat', score: 1e9, at: 1 }, d: { name: 7, score: 3, at: 1 }, e: null, f: { name: 'Neg', score: -1 } }, 'a');
  assert.deepEqual(list.map(e => [e.name.length, e.score, e.mine]), [[16, 9, false], [3, 5, true]]);
  assert.deepEqual(Object.keys(BOARDS), ['bugs', 'drones', 'coop']);
});
test('names are trimmed and never empty', () => {
  assert.equal(cleanName('  Bo \u202e\n '), 'Bo');
  assert.equal(cleanName(''), 'Player');
});
