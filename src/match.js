// A two-player duel or co-op game: lobby, hits, scores and timing. No browser code; the
// connection is anything with send(object).
//
// Messages get lost and phones sleep, so nothing important is sent only once:
// every second each phone sends a "beat" with its whole state, and the other
// side brings itself into line. The host decides when rounds start.
import { CONFIG } from './config.js';
import * as R from './rules.js';
import { GUNS } from './loadout.js';
import { validPos } from './geo.js';

const SEEN_MS = 3000;

// Everything from the other phone is untrusted: its owner can change what it sends.
const MAX_DAMAGE = Math.max(...Object.values(GUNS).map(g => g.damage));
const within = (value, max) => (Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0);
const LIMITS = { round: 1e6, downs: 999, yourDowns: 999, kills: 999, yourKills: 999, heals: 99, health: CONFIG.health,
  msLeft: CONFIG.matchMs, downLeft: CONFIG.downMs, dmg: MAX_DAMAGE, dir: 360 };

// A safe copy of a message, or null if it is not one.
function clean(msg) {
  if (!msg || typeof msg !== 'object' || typeof msg.from !== 'string' || !msg.from || typeof msg.type !== 'string') return null;
  const safe = { ...msg, from: msg.from.slice(0, 16), name: typeof msg.name === 'string' ? msg.name : 'Player' };
  if ('pos' in safe && !validPos(safe.pos)) delete safe.pos;
  for (const [key, max] of Object.entries(LIMITS)) if (key in safe) safe[key] = within(safe[key], max);
  return safe;
}

export function createMatch({ id, name, isHost, cards = false, mode = 'duel', gun, now, send, gps = () => null, clock = () => Date.now(), onChange = () => {}, onEvent = () => {} }) {
  const me = { id, name, ready: false, downs: 0, kills: 0, heals: 0 };
  let time = now, wasDown = false;
  const m = {
    me, other: null, cards, mode, phase: 'lobby', round: 0, player: R.createPlayer(now, gun), endsAt: 0, result: null,
    lastHeard: 0, lastPing: 0,
  };
  const out = msg => send({ ...msg, from: id });
  // Position is shared with a teammate all the time, with an opponent only as we fire.
  const teamPos = () => { const pos = m.mode === 'coop' && m.phase === 'playing' && gps(); return pos ? { pos } : {}; };
  let lastShot = -Infinity;
  const msLeft = () => (m.phase === 'playing' ? Math.max(0, m.endsAt - clock()) : 0);
  const beat = (type = 'beat') => out({
    type, name: me.name, phase: m.phase, round: m.round, ready: me.ready,
    ...teamPos(), downs: me.downs, health: m.player.health, cards: m.cards, msLeft: msLeft(), yourDowns: m.other?.downs ?? 0,
    mode: m.mode, kills: me.kills, yourKills: m.other?.kills ?? 0, heals: me.heals, reason: m.result?.reason,
    // Time left rather than a yes or no, so old news runs out by itself.
    downLeft: m.player.downUntil ? Math.max(0, m.player.downUntil - time) : 0,
  });

  function begin(t, round, left) {
    m.phase = 'playing';
    m.round = round;
    m.player = R.createPlayer(t, gun);
    m.endsAt = clock() + left;
    m.result = null;
    me.downs = me.kills = me.heals = 0;
    wasDown = false;
    me.ready = false;
    if (m.other) Object.assign(m.other, { downs: 0, kills: 0, heals: 0, down: false, downUntil: 0, ready: false });
    onEvent('start');
  }

  function finish(reason) {
    if (m.phase !== 'playing') return;
    m.phase = 'over';
    m.result = { reason, scored: m.other?.downs ?? 0, conceded: me.downs, opponent: m.other?.name ?? '', kills: me.kills, theirKills: m.other?.kills ?? 0 };
    me.ready = false;
    if (m.other) m.other.ready = false;
    onEvent('end');
  }

  function maybeStart(t) {
    if (!isHost || m.phase === 'playing' || !me.ready || !m.other?.ready) return;
    begin(t, m.round + 1, CONFIG.matchMs);
    beat();
  }

  // Co-op is lost when both are down at once; the host makes the call.
  function checkWipe() {
    if (isHost && m.mode === 'coop' && m.phase === 'playing' && m.player.downUntil > time && m.other?.downUntil > time) {
      finish('wiped');
      beat();
    }
  }

  function hurt(amount, t) {
    time = t;
    if (m.phase !== 'playing' || m.player.downUntil) return;
    R.applyDamage(m.player, amount, t);
    if (m.player.downUntil) me.downs += 1;
    beat();
    onEvent('damaged');
  }

  function meet(msg, t) {
    m.other = { id: msg.from, name: String(msg.name).slice(0, 16), ready: false, downs: msg.downs || 0, kills: msg.kills || 0, heals: msg.heals || 0, down: false, downUntil: 0, pos: null, seenUntil: 0 };
    m.lastHeard = t;
  }

  // Bring this phone into line with what the other one just said.
  function reconcile(msg, t) {
    m.other.health = msg.health;
    if (msg.pos) m.other.pos = msg.pos;
    if (!isHost) {
      m.cards = !!msg.cards;   // the host's choices apply to the match
      m.mode = msg.mode === 'coop' ? 'coop' : 'duel';
      if (msg.phase === 'playing' && (msg.round > m.round || (msg.round === m.round && m.phase === 'lobby'))) {
        finish('time');
        begin(t, msg.round, msg.msLeft);
        me.downs = msg.yourDowns || 0;   // kept by the host if we dropped and came back
        me.kills = msg.yourKills || 0;
      } else if (msg.phase === 'playing' && msg.round === m.round && m.phase === 'playing') {
        m.endsAt = clock() + msg.msLeft;
      }
      if (msg.phase !== 'playing' && msg.round > m.round) m.round = msg.round;
    }
    if (msg.round === m.round) {
      if (msg.phase !== 'lobby') { m.other.downs = msg.downs; m.other.kills = msg.kills || 0; }
      m.other.downUntil = msg.phase === 'playing' && msg.downLeft > 0 ? t + msg.downLeft : 0;
      m.other.down = m.other.downUntil > t;
      // Heals are counted, not sent once, so a lost message cannot swallow a medkit.
      if (m.mode === 'coop' && m.phase === 'playing' && msg.heals > m.other.heals) {
        for (; m.other.heals < msg.heals; m.other.heals++) R.teamHeal(m.player, t);
        beat();
        onEvent('healed');
      }
      if (msg.phase === 'over') finish(msg.reason === 'wiped' || msg.reason === 'lost' ? msg.reason : 'time');
      checkWipe();
    }
    m.other.ready = msg.ready && msg.round === m.round && msg.phase !== 'playing' && m.phase !== 'playing';
    maybeStart(t);
  }

  return Object.assign(m, {
    // Guest calls this once the connection is open; it repeats from tick() until answered.
    join: () => beat('hello'),

    setReady(t) {
      me.ready = true;
      beat();
      maybeStart(t);
      onChange();
    },

    // Target was under the crosshair when we fired.
    // dir: the way we are facing, so the other phone knows where the shot came from.
    shootOther(dir) {
      if (m.mode === 'duel' && m.phase === 'playing' && m.other) out({ type: 'hit', to: m.other.id, round: m.round, dmg: m.player.gun.damage, ...(dir == null ? {} : { dir: Math.round(dir) }) });
    },

    // We pulled the trigger: in a duel this is when the opponent may see where we are.
    fired(t) {
      const pos = m.mode === 'duel' && m.phase === 'playing' && m.other && gps();
      if (!pos || t - lastShot < 1000) return;
      lastShot = t;
      out({ type: 'shot', to: m.other.id, round: m.round, pos });
    },

    // Co-op: a drone destroyed, a drone hit on us, a medkit for the friend.
    addKill() {
      if (m.phase !== 'playing') return;
      me.kills += 1;
      beat();
    },
    hurt(amount, t) {
      hurt(amount, t);
      checkWipe();
    },
    healOther() {
      if (m.mode !== 'coop' || m.phase !== 'playing' || !m.other) return;
      me.heals += 1;
      beat();
    },

    receive(raw, t) {
      const msg = clean(raw);
      if (!msg || msg.from === id) return;
      time = t;
      if (msg.type === 'full') {
        if (msg.to === id) onEvent('full');
        return;
      }
      const introduces = msg.type === 'hello' || msg.type === 'beat';
      if (!m.other) {
        if (!introduces) return;
        meet(msg, t);
      }
      if (msg.from !== m.other.id) {
        if (!isHost || !introduces) return;
        // A friend who reloaded comes back with a new id once the old one has gone quiet.
        const silent = t - m.lastHeard;
        if (silent > CONFIG.replaceMs || (silent > 2000 && String(msg.name).slice(0, 16) === m.other.name)) {
          const { downs, kills } = m.other;
          meet(msg, t);
          Object.assign(m.other, { downs, kills });
        } else {
          out({ type: 'full', to: msg.from });
          return;
        }
      }
      m.lastHeard = t;
      if (msg.type === 'hello') { Object.assign(m.other, { down: false, downUntil: 0 }); beat(); }
      if (introduces) reconcile(msg, t);
      const forUs = msg.to === id && msg.round === m.round && m.phase === 'playing';
      if (forUs && msg.type === 'hit' && m.mode === 'duel') {
        m.hitFrom = msg.dir == null ? null : (msg.dir + 180) % 360;
        hurt(msg.dmg, t);
      }
      if (forUs && msg.type === 'shot' && msg.pos) Object.assign(m.other, { pos: msg.pos, seenUntil: t + SEEN_MS });
      if (msg.type === 'bye') {
        finish('left');
        m.other = null;
      }
      onChange();
    },

    // Call a few times a second.
    tick(t) {
      time = t;
      if (m.other?.down && t >= m.other.downUntil) m.other.down = false;
      if (wasDown && !m.player.downUntil && m.other) beat();   // say at once that we are back up
      wasDown = !!m.player.downUntil;
      if (t - m.lastPing >= CONFIG.pingMs) {
        m.lastPing = t;
        if (m.other) beat();
        else if (!isHost) beat('hello');
      }
      if (m.phase === 'playing') {
        // The guest waits a little longer, so the host's final score normally arrives first.
        if (clock() >= m.endsAt + (isHost ? 0 : 3000)) { finish('time'); beat(); }
        else if (t - m.lastHeard > CONFIG.lostMs) { finish('lost'); m.other = null; onChange(); }
      } else if (m.other && t - m.lastHeard > CONFIG.lostMs) {
        m.other = null;
        onChange();
      }
    },

    // Seconds without a word from the other phone, once it is worth mentioning.
    silentFor: t => m.phase === 'playing' && t - m.lastHeard > CONFIG.quietMs ? Math.round((t - m.lastHeard) / 1000) : 0,

    leave() { out({ type: 'bye' }); },
  });
}
