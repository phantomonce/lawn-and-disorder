// Three to six players: free-for-all or two teams. No browser code; the connection is
// anything with send(object) that reaches every other phone.
//
// As in match.js, messages get lost, so each phone repeats its whole state every second
// and scores are counted from that state, never from single messages.
import { CONFIG } from './config.js';
import * as R from './rules.js';
import { GUNS } from './loadout.js';
import { cleanCharacter } from './character.js';
import { validPos } from './geo.js';
import { match as matchShirt, tooClose, MAX_PLAYERS } from './colour.js';

export const MIN_PLAYERS = 3;
const SEEN_MS = 3000;
const MAX_DAMAGE = Math.max(...Object.values(GUNS).map(g => g.damage));

const within = (value, max) => (Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0);
const validSig = s => Array.isArray(s) && s.length === 15 && s.every(v => Number.isFinite(v) && v >= 0 && v <= 1);
const short = sig => sig.map(v => Math.round(v * 100) / 100);
const text = (v, fallback) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 16) : fallback);

export function createSquadMatch({ id, name, isHost, cards = false, mode = 'ffa', look, gun, now, send, gps = () => null,
  clock = () => Date.now(), onChange = () => {}, onEvent = () => {} }) {
  const fresh = () => ({ downs: 0, by: {}, health: CONFIG.health, downUntil: 0, pos: null, seenUntil: 0 });
  const me = { id, name, ready: false, team: isHost ? 0 : 1, sig: null, look: cleanCharacter(look), ...fresh() };
  const players = new Map();   // the others
  const scans = new Map();     // shirts this phone scanned, until their owner has them
  let time = now, lastPing = -Infinity, lastShot = -Infinity, wasDown = false;
  const m = { me, players, other: null, cards, mode, phase: 'lobby', round: 0, hostId: isHost ? id : null,
    player: R.createPlayer(now, gun), endsAt: 0, result: null, hitFrom: null, lastHeard: now };
  const out = msg => send({ ...msg, from: id });
  const everyone = () => [me, ...players.values()];
  const msLeft = () => (m.phase === 'playing' ? Math.max(0, m.endsAt - clock()) : 0);

  function beat(type = 'beat') {
    const msg = { type, name: me.name, host: isHost, phase: m.phase, round: m.round, ready: me.ready, team: me.team,
      downs: me.downs, by: me.by, health: m.player.health, downLeft: m.player.downUntil ? Math.max(0, m.player.downUntil - time) : 0 };
    if (me.sig) msg.sig = me.sig;
    if (m.phase !== 'playing') msg.look = me.look;
    if (isHost) Object.assign(msg, { mode: m.mode, cards: m.cards, msLeft: msLeft() });
    const pos = m.mode === 'teams' && m.phase === 'playing' && gps();
    if (pos) msg.pos = pos;
    out(msg);
  }

  function standings() {
    return everyone().map(p => ({
      id: p.id, name: p.name, team: p.team, look: p.look, downs: p.downs,
      scored: everyone().reduce((sum, other) => sum + (other.id === p.id ? 0 : other.by[p.id] ?? 0), 0),
    })).sort((a, b) => b.scored - a.scored || a.downs - b.downs || a.name.localeCompare(b.name));
  }
  const teamScores = () => [0, 1].map(team => standings().filter(s => s.team === team).reduce((sum, s) => sum + s.scored, 0));

  // Why the host cannot start yet, or an empty string.
  function waitingFor() {
    const all = everyone();
    if (all.length < MIN_PLAYERS) return `Waiting for at least ${MIN_PLAYERS} players (${all.length} here)`;
    if (m.mode === 'teams' && !(all.some(p => p.team === 0) && all.some(p => p.team === 1))) return 'Put someone on both teams';
    const unscanned = all.filter(p => !p.sig).map(p => p.name);
    if (unscanned.length) return `Scan the shirt of: ${unscanned.join(', ')}`;
    const unready = all.filter(p => !p.ready).map(p => p.name);
    return unready.length ? `Waiting for Ready: ${unready.join(', ')}` : '';
  }

  function begin(t, round, left) {
    m.phase = 'playing';
    m.round = round;
    m.player = R.createPlayer(t, gun);
    m.endsAt = clock() + left;
    m.result = null;
    me.ready = false;
    wasDown = false;
    scans.clear();
    for (const p of everyone()) Object.assign(p, fresh(), { ready: false });
    onEvent('start');
  }

  function finish(reason) {
    if (m.phase !== 'playing') return;
    m.phase = 'over';
    me.ready = false;
    m.result = { reason, standings: standings(), teams: teamScores(), mode: m.mode, me: id };
    onEvent('end');
  }

  // Tell the feed about downs we had not heard of.
  function announce(victim, by) {
    for (const [shooter, n] of Object.entries(by)) {
      const who = shooter === id ? me : players.get(shooter);
      if (who && n > (victim.by[shooter] ?? 0)) onEvent('feed', `${who.name} downed ${victim.name}`);
    }
  }

  function scoreDown(t, shooter) {
    if (!m.player.downUntil) return;
    me.downs += 1;
    const by = { ...me.by, [shooter]: (me.by[shooter] ?? 0) + 1 };
    announce(me, by);
    me.by = by;
  }

  function update(p, msg, t) {
    p.name = text(msg.name, p.name);
    p.team = msg.team === 1 ? 1 : 0;
    p.lastHeard = t;
    if (validSig(msg.sig)) p.sig = msg.sig;
    if (msg.look) p.look = cleanCharacter(msg.look);
    if (validPos(msg.pos)) p.pos = msg.pos;
    p.ready = !!msg.ready && msg.round === m.round && msg.phase !== 'playing';
    if (msg.round !== m.round || msg.phase === 'lobby') return;
    p.health = within(msg.health, CONFIG.health);
    p.downs = within(msg.downs, 999);
    p.downUntil = msg.phase === 'playing' ? t + within(msg.downLeft, CONFIG.downMs) : 0;
    // Only ids of players we know, so a forged list cannot grow without end.
    const by = {};
    for (const other of everyone()) if (other.id !== p.id && msg.by && Object.hasOwn(msg.by, other.id)) by[other.id] = within(msg.by[other.id], 999);
    if (m.phase === 'playing') announce(p, by);
    p.by = by;
  }

  // The guests do what the host says.
  function follow(msg, t) {
    m.mode = msg.mode === 'teams' ? 'teams' : 'ffa';
    m.cards = !!msg.cards;
    const round = within(msg.round, 1e6), left = within(msg.msLeft, CONFIG.matchMs);
    if (msg.phase === 'playing' && (round > m.round || (round === m.round && m.phase === 'lobby'))) {
      finish('time');
      begin(t, round, left);
    } else if (msg.phase === 'playing' && round === m.round && m.phase === 'playing') m.endsAt = clock() + left;
    else if (msg.phase === 'over' && round === m.round) finish('time');
    else if (msg.phase !== 'playing' && round > m.round) m.round = round;
  }

  return Object.assign(m, {
    join: () => beat('hello'),
    standings,
    teamScores,
    waitingFor,

    setReady() { me.ready = true; beat(); onChange(); },
    setTeam(team) { if (m.phase === 'playing') return; me.team = team === 1 ? 1 : 0; beat(); onChange(); },
    start(t) {
      if (!isHost || m.phase === 'playing' || waitingFor()) return;
      time = t;
      begin(t, m.round + 1, CONFIG.matchMs);
      beat();
    },

    // A shirt scanned on this phone. Returns the name it is too close to, or null if saved.
    scanned(playerId, sig) {
      if (!validSig(sig)) return null;
      const who = playerId === id ? me : players.get(playerId);
      if (!who) return null;
      const taken = tooClose(sig, everyone().filter(p => p !== who && p.sig));
      if (taken) return taken.name;
      who.sig = short(sig);
      if (who !== me) { scans.set(playerId, who.sig); out({ type: 'scan', to: playerId, sig: who.sig }); }
      else beat();
      onChange();
      return null;
    },

    // Which player this shirt belongs to, if the answer is clear.
    target(sig) {
      const best = sig && matchShirt(sig, [...players.values()].filter(p => p.sig));
      return best?.sure ? { id: best.id, name: best.name, friend: m.mode === 'teams' && best.team === me.team } : null;
    },

    hit(playerId, dir) {
      const p = players.get(playerId);
      if (m.phase !== 'playing' || !p || (m.mode === 'teams' && p.team === me.team)) return;
      out({ type: 'hit', to: playerId, round: m.round, dmg: m.player.gun.damage, ...(dir == null ? {} : { dir: Math.round(dir) }) });
    },

    // We pulled the trigger: opponents may now see where we are.
    fired(t) {
      const pos = m.phase === 'playing' && gps();
      if (!pos || t - lastShot < 1000) return;
      lastShot = t;
      out({ type: 'shot', round: m.round, pos });
    },

    receive(msg, t) {
      if (!msg || typeof msg !== 'object' || typeof msg.from !== 'string' || !msg.from || msg.from === id || typeof msg.type !== 'string') return;
      const from = msg.from.slice(0, 16);
      time = t;
      if (msg.type === 'full') { if (msg.to === id) onEvent('full'); return; }
      let p = players.get(from);
      if (!p) {
        if (msg.type !== 'hello' && msg.type !== 'beat') return;
        // A friend who reloaded comes back with a new id once the old one has gone quiet.
        const ghost = [...players.values()].find(q => q.name === text(msg.name, '') && t - q.lastHeard > CONFIG.replaceMs);
        if (ghost) players.delete(ghost.id);
        if (players.size >= MAX_PLAYERS - 1) { if (isHost) out({ type: 'full', to: from }); return; }
        p = { id: from, name: 'Player', ready: false, team: 1, sig: ghost?.sig ?? null, look: cleanCharacter(), lastHeard: t, ...fresh() };
        players.set(from, p);
      }
      p.lastHeard = m.lastHeard = t;
      if (msg.type === 'hello' || msg.type === 'beat') {
        if (msg.host === true && !isHost && (!m.hostId || !players.has(m.hostId))) m.hostId = from;
        if (from === m.hostId) follow(msg, t);
        update(p, msg, t);
        if (msg.type === 'hello') beat();
        // Stop repeating a scan once its owner has it.
        if (scans.has(from) && String(msg.sig) === String(scans.get(from))) scans.delete(from);
      }
      if (msg.type === 'scan' && m.phase !== 'playing' && validSig(msg.sig)) {
        if (msg.to === id) { me.sig = msg.sig; beat(); }
      }
      const current = msg.round === m.round && m.phase === 'playing';
      if (msg.type === 'hit' && msg.to === id && current && !m.player.downUntil && !(m.mode === 'teams' && p.team === me.team)) {
        m.hitFrom = Number.isFinite(msg.dir) ? (within(msg.dir, 360) + 180) % 360 : null;
        R.applyDamage(m.player, within(msg.dmg, MAX_DAMAGE), t);
        scoreDown(t, from);
        beat();
        onEvent('damaged');
      }
      if (msg.type === 'shot' && current && validPos(msg.pos)) Object.assign(p, { pos: msg.pos, seenUntil: t + SEEN_MS });
      if (msg.type === 'bye') {
        // Their score stays on the board until the match is over.
        if (m.phase === 'playing') p.gone = true;
        else players.delete(from);
      }
      onChange();
    },

    // Call a few times a second.
    tick(t) {
      time = t;
      if (wasDown && !m.player.downUntil) beat();
      wasDown = !!m.player.downUntil;
      if (t - lastPing >= CONFIG.pingMs) {
        lastPing = t;
        if (players.size || isHost) beat(); else beat('hello');
        for (const [to, sig] of scans) out({ type: 'scan', to, sig });
      }
      if (m.phase === 'playing') {
        if (clock() >= m.endsAt + (isHost ? 0 : 3000)) { finish('time'); beat(); }
        else if (players.size && [...players.values()].every(p => t - p.lastHeard > CONFIG.lostMs)) finish('lost');
      } else {
        for (const p of players.values()) if (p.gone || t - p.lastHeard > CONFIG.lostMs) { players.delete(p.id); onChange(); }
      }
    },

    silentFor: t => m.phase === 'playing' && t - m.lastHeard > CONFIG.quietMs ? Math.round((t - m.lastHeard) / 1000) : 0,

    leave() { out({ type: 'bye' }); },
  });
}
