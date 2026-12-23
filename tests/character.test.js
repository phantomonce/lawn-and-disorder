import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, STYLES, OUTFITS, COLOURS, SLOTS, cleanCharacter, cleanSquad, fromOldOperator } from '../src/character.js';

test('every part has choices and the default is one of them', () => {
  const d = cleanCharacter();
  for (const [key, cat] of Object.entries(CATEGORIES)) {
    assert.ok(Object.keys(cat.options).length >= 3, key);
    assert.ok(Object.hasOwn(cat.options, d[key]), key);
    if (cat.colour) assert.ok(Object.hasOwn(COLOURS, d[cat.colour]), cat.colour);
  }
});
test('every clothing style has something to wear', () => {
  for (const style of Object.keys(STYLES))
    for (const key of ['top', 'bottom', 'head']) assert.ok(Object.values(CATEGORIES[key].options).some(o => o.style === style), `${style} ${key}`);
});
test('unknown and hostile saved values fall back', () => {
  const c = cleanCharacter({ top: '__proto__', skin: 99, hair: '<img>', name: 'x'.repeat(99), sex: 'other', topColour: 'constructor' });
  const d = cleanCharacter();
  assert.deepEqual({ ...c, name: '' }, { ...d, name: '' });
  assert.equal(c.name.length, 16);
});
test('the old saved operator carries over', () => {
  const c = fromOldOperator({ sex: 'female', look: 'braids', skin: 3 });
  assert.deepEqual([c.sex, c.skin, c.hair, c.head, c.name], ['female', 3, 'braids', 'none', 'Ranger']);
});
test('a squad holds one to five characters and a valid choice', () => {
  assert.equal(cleanSquad().list.length, 1);
  const s = cleanSquad({ list: Array(9).fill({}), active: 7 });
  assert.equal(s.list.length, SLOTS);
  assert.equal(s.active, 0);
});
test('every style has a ready-made outfit that survives cleaning and matches its style', () => {
  assert.deepEqual(Object.keys(OUTFITS), Object.keys(STYLES));
  for (const [style, outfit] of Object.entries(OUTFITS)) {
    const worn = cleanCharacter(outfit);
    for (const [key, value] of Object.entries(outfit)) assert.equal(worn[key], value, `${style} ${key}`);
    for (const key of ['top', 'bottom', 'head']) assert.equal(CATEGORIES[key].options[outfit[key]].style, style, `${style} ${key}`);
  }
});
