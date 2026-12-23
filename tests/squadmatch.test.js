import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSquadMatch } from '../src/squadmatch.js';
import { CONFIG } from '../src/config.js';

const sig = i => Array.from({ length: 15 }, (_, j) => (i === j ? 1 : 0));

function room(n, mode = 'ffa', { lose = () => false } = {}) {
  let t = 0;
  const peers = [], events = peers.map(() => []), sent = [];
  const wire = from => msg => { sent.push(msg); peers.forEach((p, i) => i !== from && !lose(msg, from, i) && p.receive(structuredClone(msg), t)); };
  for (let i = 0; i < n; i++) {
    events[i] = [];
    peers.push(createSquadMatch({ id: `p${i}`, name: `P${i}`, isHost: i === 0, mode, now: 0, send: wire(i), clock: () => t, onEvent: (e, x) => events[i].push(x ?? e) }));
  }
  const tick = ms => { for (const end = t + ms; t < end;) { t += 250; peers.forEach(p => p.tick(t)); } };
  peers.slice(1).forEach(p => p.join());
  tick(1500);
  return { peers, events, sent, tick, at: () => t };
}
function playing(n = 3, mode = 'ffa', opts) {
  const r = room(n, mode, opts);
  r.peers.forEach((p, i) => { r.peers[(i + 1) % n].scanned(p.me.id, sig(i)); p.setReady(); });
  r.tick(2000);
  r.peers[0].start(r.at());
  r.tick(2000);
  return r;
}
const ids = p => [...p.players.keys()].sort();

test('everyone sees everyone, and a seventh is turned away', () => {
  const r = room(7);
  assert.equal(r.peers[0].players.size, 5);
  assert.deepEqual(ids(r.peers[1]), ['p0', 'p2', 'p3', 'p4', 'p5']);
  assert.ok(r.events[6].includes('full'));
});
test('the host cannot start until there are three, all scanned and ready', () => {
  const r = room(2);
  assert.match(r.peers[0].waitingFor(), /3 players/);
  const s = room(3);
  assert.match(s.peers[0].waitingFor(), /shirt/);
  s.peers.forEach((p, i) => s.peers[(i + 1) % 3].scanned(p.me.id, sig(i)));
  s.tick(2000);
  assert.match(s.peers[0].waitingFor(), /Ready/);
  s.peers[0].start(s.at());
  assert.equal(s.peers[0].phase, 'lobby');
});
test('two shirts that look alike are refused', () => {
  const r = room(3);
  assert.equal(r.peers[0].scanned('p1', sig(1)), null);
  assert.equal(r.peers[0].scanned('p2', sig(1)), 'P1');
});
test('a scan reaches its owner even if messages are lost', () => {
  let drops = 3;
  const r = room(3, 'ffa', { lose: m => m.type === 'scan' && drops-- > 0 });
  r.peers[0].scanned('p1', sig(1));
  r.tick(5000);
  assert.deepEqual(r.peers[1].me.sig, sig(1));
  assert.deepEqual(r.peers[2].players.get('p1').sig, sig(1));
});
test('a shirt is matched to a player, and downs score for the shooter on every phone', () => {
  const r = playing(3);
  const [a, b, c] = r.peers;
  assert.deepEqual([a.phase, b.phase, c.phase], ['playing', 'playing', 'playing']);
  assert.equal(a.target(sig(1)).id, 'p1');
  for (let i = 0; i < 5; i++) a.hit('p1');
  r.tick(2000);
  assert.ok(b.player.downUntil);
  for (const p of r.peers) assert.deepEqual(p.standings().map(s => [s.id, s.scored, s.downs]).sort(), [['p0', 1, 0], ['p1', 0, 1], ['p2', 0, 0]]);
  assert.ok(r.events[2].includes('P0 downed P1'));
});
test('teammates cannot be hurt, and the team score adds up', () => {
  const r = room(4, 'teams');
  const [a, b, c, d] = r.peers;
  c.setTeam(0); b.setTeam(1); d.setTeam(1); a.setTeam(0);
  r.peers.forEach((p, i) => { r.peers[(i + 1) % 4].scanned(p.me.id, sig(i)); p.setReady(); });
  r.tick(2000); a.start(r.at()); r.tick(2000);
  assert.equal(a.target(sig(2)).friend, true);
  for (let i = 0; i < 5; i++) a.hit('p2');
  assert.equal(c.player.health, CONFIG.health);
  for (let i = 0; i < 5; i++) a.hit('p1');
  r.tick(2000);
  assert.deepEqual(d.teamScores(), [1, 0]);
});
test('teams need someone on each side', () => {
  const r = room(3, 'teams');
  r.peers.forEach((p, i) => { p.setTeam(0); r.peers[(i + 1) % 3].scanned(p.me.id, sig(i)); p.setReady(); });
  r.tick(2000);
  assert.match(r.peers[0].waitingFor(), /both teams/);
});
test('the match ends together after 5 minutes', () => {
  const r = playing(3);
  r.tick(CONFIG.matchMs + 5000);
  for (const p of r.peers) assert.equal(p.phase, 'over');
  assert.equal(r.peers[1].result.standings.length, 3);
});
test('forged values from another phone are limited', () => {
  const r = playing(3);
  const [a] = r.peers;
  a.receive({ type: 'hit', from: 'p1', to: 'p0', round: 1, dmg: 1e9 }, r.at());
  assert.ok(a.player.health >= CONFIG.health - 45);
  a.receive({ type: 'beat', from: 'p1', name: 'x'.repeat(500), round: 1, phase: 'playing', by: { p0: 1e300, nonsense: 5 }, sig: [1, 2], health: -5, team: 9 }, r.at());
  const p1 = a.players.get('p1');
  assert.ok(p1.name.length <= 16);
  assert.deepEqual(p1.sig, sig(1));
  assert.ok(a.standings().every(s => s.scored <= 999));
  assert.ok([0, 1].includes(p1.team));
});
test('every message fits the 1000-character limit', () => {
  const r = playing(6);
  r.peers.forEach(p => r.peers.forEach(q => { if (p !== q) for (let i = 0; i < 5; i++) p.hit(q.me.id); }));
  r.tick(3000);
  assert.ok(Math.max(...r.sent.map(m => JSON.stringify(m).length)) < 1000);
});
