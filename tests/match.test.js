import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../src/match.js';

// Two or three phones on a wire that delivers at once.
function room(n = 2) {
  let t = 0;
  const peers = [], events = [];
  const wire = from => msg => peers.forEach((p, i) => i !== from && p.receive(structuredClone(msg), t));
  for (let i = 0; i < n; i++) {
    events.push([]);
    peers.push(createMatch({ id: `p${i}`, name: `P${i}`, isHost: i === 0, now: 0, send: wire(i), clock: () => t, onEvent: e => events[i].push(e) }));
  }
  return { peers, events, wire, at: v => { t = v; }, now: () => t };
}
function started() {
  const r = room();
  const [a, b] = r.peers;
  b.join(); a.setReady(0); b.setReady(0);
  return r;
}

test('both ready starts the match on both phones', () => {
  const { peers: [a, b] } = started();
  assert.deepEqual([a.phase, b.phase, a.other.name, b.other.name], ['playing', 'playing', 'P1', 'P0']);
});
test('a hit lowers only the target; five downs it and scores', () => {
  const { peers: [a, b] } = started();
  a.shootOther();
  assert.deepEqual([a.player.health, b.player.health], [100, 80]);
  for (let i = 0; i < 6; i++) a.shootOther();
  assert.equal(b.me.downs, 1);
  assert.equal(a.other.downs, 1);
});
test('match ends after 5 minutes with matching scores', () => {
  const r = started();
  const [a, b] = r.peers;
  for (let i = 0; i < 5; i++) a.shootOther();
  r.at(300000); b.tick(300000); a.tick(300000);
  assert.deepEqual([a.result.scored, a.result.conceded, b.result.scored, b.result.conceded], [1, 0, 0, 1]);
});
test('30 s of silence ends the match', () => {
  const { peers: [a] } = started();
  a.tick(7000);
  assert.ok(a.silentFor(7000) >= 6);
  a.tick(31000);
  assert.equal(a.result.reason, 'lost');
});
test('a third player is told the room is full', () => {
  const { peers: [a, b, c], events } = room(3);
  b.join(); c.join();
  assert.equal(a.other.id, 'p1');
  assert.ok(events[2].includes('full'));
});
test('leaving ends the match and frees the place', () => {
  const { peers: [a, b] } = started();
  b.leave();
  assert.deepEqual([a.result.reason, a.other], ['left', null]);
});

// A lossy wire: drop() decides what never arrives.
function lossy() {
  let t = 0, drop = () => false;
  const peers = [];
  const make = (i, id, name) => createMatch({ id, name, isHost: i === 0, now: t, clock: () => t,
    send: msg => { if (!drop(msg)) peers[1 - i]?.receive(structuredClone(msg), t); } });
  peers.push(make(0, 'h', 'Ann'), make(1, 'g', 'Ben'));
  const run = (from, to) => { for (t = from; t <= to; t += 1000) peers.forEach(p => p.tick(t)); t = to; };
  return { peers, make, run, at: v => { t = v; }, lose: f => { drop = f; } };
}

test('a lost ready or start is repaired by the next beat', () => {
  const w = lossy(); const [a, b] = w.peers;
  b.join();
  w.lose(() => true); a.setReady(0); b.setReady(0);
  assert.equal(a.phase, 'lobby');
  w.lose(() => false); w.run(1000, 3000);
  assert.deepEqual([a.phase, b.phase, a.round, b.round], ['playing', 'playing', 1, 1]);
});
test('a reloaded guest gets back into the running match with its score', () => {
  const w = lossy(); const [a, b] = w.peers;
  b.join(); a.setReady(0); b.setReady(0);
  for (let i = 0; i < 5; i++) a.shootOther();
  w.at(10000); a.tick(10000);
  const again = w.make(1, 'g2', 'Ben'); w.peers[1] = again;
  again.join();
  assert.equal(a.other.id, 'g2');
  assert.deepEqual([again.phase, again.me.downs, a.other.downs], ['playing', 1, 1]);
});
test('after a finished round both can ready and play again', () => {
  const w = lossy(); const [a, b] = w.peers;
  b.join(); a.setReady(0); b.setReady(0);
  w.run(1000, 301000);
  assert.deepEqual([a.phase, b.phase], ['over', 'over']);
  b.setReady(302000); a.setReady(302000);
  assert.deepEqual([a.phase, b.phase, b.round], ['playing', 'playing', 2]);
});
test('a shot from an earlier round does nothing', () => {
  const w = lossy(); const [a, b] = w.peers;
  b.join(); a.setReady(0); b.setReady(0);
  b.receive({ from: 'h', type: 'hit', to: 'g', round: 0, dmg: 20 }, 0);
  assert.equal(b.player.health, 100);
});
test('a friend who vanishes from the lobby is dropped after 30 s', () => {
  const w = lossy(); const [a, b] = w.peers;
  b.join(); w.lose(() => true); a.tick(31000);
  assert.equal(a.other, null);
});

test("the host's armour card choice reaches the guest before the round starts", () => {
  const peers = [];
  const make = (i, cards) => createMatch({ id: `${i}`, name: `P${i}`, isHost: i === 0, cards, now: 0, clock: () => 0,
    send: msg => peers[1 - i]?.receive(msg, 0) });
  peers.push(make(0, true), make(1, false));
  peers[1].join(); peers[0].setReady(0); peers[1].setReady(0);
  assert.equal(peers[1].cards, true);
});
