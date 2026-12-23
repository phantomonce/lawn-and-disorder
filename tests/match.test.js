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

function coop() {
  const r = { t: 0, events: [[], []] }, peers = [];
  const wire = from => msg => peers.forEach((p, i) => i !== from && p.receive(structuredClone(msg), r.t));
  for (const i of [0, 1]) peers.push(createMatch({ id: `p${i}`, name: `P${i}`, isHost: i === 0, mode: i === 0 ? 'coop' : 'duel', now: 0, send: wire(i), clock: () => r.t, onEvent: e => r.events[i].push(e) }));
  const [a, b] = peers;
  b.join(); a.setReady(0); b.setReady(0);
  return { a, b, r };
}
test('co-op: the guest takes the host mode, shots do no harm, kills are shared', () => {
  const { a, b } = coop();
  assert.equal(b.mode, 'coop');
  a.shootOther();
  assert.equal(b.player.health, 100);
  a.addKill(); b.addKill(); b.addKill();
  assert.deepEqual([a.other.kills, b.other.kills], [2, 1]);
});
test('co-op: a medkit revives a downed friend with 30', () => {
  const { a, b, r } = coop();
  b.hurt(200, 0);
  assert.ok(b.player.downUntil && a.other.down);
  a.healOther();
  assert.deepEqual([b.player.downUntil, b.player.health], [0, 30]);
  assert.ok(r.events[1].includes('healed'));
  assert.equal(a.phase, 'playing');
});
test('co-op: both down at once ends it for both', () => {
  for (const hostFirst of [true, false]) {
    const { a, b } = coop();
    for (const p of hostFirst ? [a, b] : [b, a]) p.hurt(200, 0);
    assert.deepEqual([a.phase, b.phase, a.result.reason, b.result.reason], ['over', 'over', 'wiped', 'wiped']);
  }
});

// A wire that can be cut.
function cuttable() {
  const r = { t: 0, up: true, events: [[], []] }, peers = [];
  const wire = from => msg => r.up && peers.forEach((p, i) => i !== from && p.receive(structuredClone(msg), r.t));
  r.make = (i, id = `p${i}`) => createMatch({ id, name: `P${i}`, isHost: i === 0, mode: 'coop', now: r.t, send: wire(i), clock: () => r.t, onEvent: e => r.events[i].push(e) });
  peers.push(r.make(0), r.make(1));
  const [a, b] = peers;
  b.join(); a.setReady(0); b.setReady(0);
  return Object.assign(r, { a, b, peers });
}
test('a heal that gets lost arrives with a later beat, once', () => {
  const r = cuttable(), { a, b } = r;
  b.hurt(200, 0);
  r.up = false; a.healOther(); r.up = true;
  assert.ok(b.player.downUntil);
  r.t = 1000; a.tick(1000);
  assert.deepEqual([b.player.downUntil, b.player.health], [0, 30]);
  r.t = 2000; a.tick(2000);
  assert.equal(b.player.health, 30);
});
test('an old "down" cannot wipe the squad after the friend has respawned', () => {
  const r = cuttable(), { a, b } = r;
  b.hurt(200, 0);
  r.up = false; r.t = 25000;
  a.hurt(200, 25000);
  assert.equal(a.phase, 'playing');
});
test('a friend who rejoins keeps their kills and is no longer marked down', () => {
  const r = cuttable(), { a, b } = r;
  b.addKill(); b.addKill(); b.hurt(200, 0);
  r.t = 6000;
  const again = r.make(1, 'p9');
  r.peers[1] = again;
  again.join(); r.t = 7000; again.tick(7000);
  assert.deepEqual([a.other.kills, again.me.kills, !!a.other.down], [2, 2, false]);
});
test('"connection lost" on one phone is not shown as a win on the other', () => {
  const r = cuttable(), { a, b } = r;
  r.up = false; r.t = 31000; b.tick(31000); r.up = true;
  b.tick(32000);
  assert.equal(a.result.reason, 'lost');
});

// Whatever arrives from the other phone is untrusted: it can be edited by its owner.
const forged = (r, fields, type = 'beat') => r.peers[0].receive({ type, from: 'p1', to: 'p0', name: 'P1', phase: 'playing', round: 1, ...fields }, r.now());

test('a forged hit cannot heal, or take more than the strongest gun', () => {
  const r = started(), a = r.peers[0];
  for (const dmg of [-500, 'lots', null, NaN]) forged(r, { dmg }, 'hit');
  assert.equal(a.player.health, 100);
  forged(r, { dmg: 1e9 }, 'hit');
  assert.equal(a.player.health, 55);
});
test('forged numbers cannot freeze the game or break the score', () => {
  const r = started(), a = r.peers[0];
  a.mode = 'coop';
  const t0 = Date.now();
  forged(r, { heals: 1e300, kills: 'x', downs: -4, health: 1e9, downLeft: 1e12 });
  assert.ok(Date.now() - t0 < 500);
  assert.deepEqual([a.other.kills, a.other.downs, a.other.health], [0, 0, 100]);
  assert.ok(a.other.downUntil <= r.now() + 10000);
});
test('junk instead of a message is ignored', () => {
  const r = started(), a = r.peers[0];
  for (const junk of [null, 5, 'hi', [], { type: 'beat' }, { type: 'beat', from: {} }]) a.receive(junk, 0);
  assert.equal(a.other.name, 'P1');
});
test('a hit says which way the shooter is', () => {
  const { peers: [a, b] } = started();
  a.shootOther(90);
  assert.equal(b.hitFrom, 270);
  a.shootOther(null);
  assert.equal(b.hitFrom, null);
});

function gpsRoom(mode, sharing) {
  let t = 0;
  const peers = [], sent = [];
  const wire = from => msg => { sent.push(msg); peers.forEach((p, i) => i !== from && p.receive(structuredClone(msg), t)); };
  for (let i = 0; i < 2; i++) peers.push(createMatch({ id: `p${i}`, name: `P${i}`, isHost: i === 0, mode, now: 0, send: wire(i), clock: () => t,
    gps: () => (sharing[i] ? [-27 + i / 1000, 30.8] : null) }));
  peers[1].join(); peers[0].setReady(0); peers[1].setReady(0);
  return { peers, sent, at: v => { t = v; } };
}
test('in a duel your position is only sent when you fire', () => {
  const { peers: [a, b], sent, at } = gpsRoom('duel', [true, true]);
  a.tick(2000); b.tick(2000);
  assert.equal(sent.filter(m => m.pos).length, 0);
  at(3000); a.fired(3000);
  assert.deepEqual(b.other.pos, [-27, 30.8]);
  assert.ok(b.other.seenUntil > 3000);
  a.fired(3200);
  assert.equal(sent.filter(m => m.type === 'shot').length, 1, 'not more than once a second');
});
test('co-op teammates see each other all the time, but only if sharing is on', () => {
  const { peers: [a, b] } = gpsRoom('coop', [true, false]);
  a.tick(2000); b.tick(2000);
  assert.deepEqual(b.other.pos, [-27, 30.8]);
  assert.equal(a.other.pos, null);
});
test('a forged position is thrown away', () => {
  const { peers: [a] } = gpsRoom('duel', [false, false]);
  a.receive({ type: 'shot', from: 'p1', to: 'p0', round: 1, pos: [999, 'x'] }, 0);
  assert.equal(a.other.pos, null);
});
