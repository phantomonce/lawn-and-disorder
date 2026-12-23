import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signature, similarity, average, match, tooClose, colourName, torso, MAX_PLAYERS } from '../src/colour.js';

// A patch of one colour, with a little variation, as RGBA.
const patch = (r, g, b, light = 1) => {
  const d = [];
  for (let i = 0; i < 600; i++) {
    const k = light * (0.9 + (i % 5) * 0.05);
    d.push(Math.min(255, r * k), Math.min(255, g * k), Math.min(255, b * k), 255);
  }
  return signature(d);
};
const red = patch(200, 30, 30), green = patch(40, 170, 60), blue = patch(30, 70, 200), yellow = patch(230, 210, 30);
const players = [{ name: 'Player 1', sig: red }, { name: 'Player 2', sig: green }];

test('the same shirt matches in full light and in shade', () => {
  for (const light of [1.2, 0.55]) {
    const m = match(patch(200, 30, 30, light), players);
    assert.equal(m.name, 'Player 1');
    assert.ok(m.sure);
  }
});

test('a colour nobody has is not a match', () => {
  assert.equal(match(blue, players).sure, false);
});

test('nothing scanned yet means no match', () => assert.equal(match(red, []), null));

test('two look-alike players make the answer unsure', () => {
  const twins = [{ name: 'Player 1', sig: red }, { name: 'Player 2', sig: patch(210, 40, 35) }];
  assert.equal(match(red, twins).sure, false);
});

test('a new colour too close to a taken one is refused', () => {
  assert.equal(tooClose(patch(190, 25, 25), players).name, 'Player 1');
  assert.equal(tooClose(blue, players), null);
  assert.equal(tooClose(yellow, players), null);
});

test('colours are named for the screen', () => {
  assert.deepEqual([red, green, blue, yellow].map(colourName), ['red', 'green', 'blue', 'yellow']);
  assert.equal(colourName(patch(15, 15, 15)), 'black');
  assert.equal(colourName(patch(235, 235, 235)), 'white');
});

test('several readings average into one', () => {
  assert.ok(similarity(average([red, patch(200, 30, 30, 0.7)]), red) > 0.9);
});

test('too few pixels give no reading', () => assert.equal(signature([1, 2, 3, 255]), null));

test('the shirt area stays inside the picture', () => {
  assert.deepEqual(torso({ x: 100, y: 100, w: 100, h: 200 }, 640), { x: 130, y: 144, w: 40, h: 56 });
  const cut = torso({ x: -80, y: -100, w: 200, h: 900 }, 320);
  assert.ok(cut.x >= 0 && cut.y >= 0 && cut.x + cut.w <= 320 && cut.y + cut.h <= 320);
  assert.equal(torso({ x: 400, y: 0, w: 50, h: 100 }, 320), null);
});

test('there is room for six', () => assert.equal(MAX_PLAYERS, 6));
