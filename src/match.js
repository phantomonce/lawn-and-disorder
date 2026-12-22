// A two-player duel: lobby, hits, scores and timing. No browser code; the
// connection is anything with send(object).
//
// Messages get lost and phones sleep, so nothing important is sent only once:
// every second each phone sends a "beat" with its whole state, and the other
// side brings itself into line. The host decides when rounds start.
import { CONFIG } from './config.js';
import * as R from './rules.js';

export function createMatch({ id, name, isHost, cards = false, gun, now, send, clock = () => Date.now(), onChange = () => {}, onEvent = () => {} }) {
  const me = { id, name, ready: false, downs: 0 };
  const m = {
    me, other: null, cards, phase: 'lobby', round: 0, player: R.createPlayer(now, gun), endsAt: 0, result: null,
    lastHeard: 0, lastPing: 0,
  };
  const out = msg => send({ ...msg, from: id });
  const msLeft = () => (m.phase === 'playing' ? Math.max(0, m.endsAt - clock()) : 0);
  const beat = (type = 'beat') => out({
    type, name: me.name, phase: m.phase, round: m.round, ready: me.ready,
    downs: me.downs, health: m.player.health, cards: m.cards, msLeft: msLeft(), yourDowns: m.other?.downs ?? 0,
  });

  function begin(t, round, left) {
    m.phase = 'playing';
    m.round = round;
    m.player = R.createPlayer(t, gun);
    m.endsAt = clock() + left;
    m.result = null;
    me.downs = 0;
    me.ready = false;
    if (m.other) { m.other.downs = 0; m.other.ready = false; }
    onEvent('start');
  }

  function finish(reason) {
    if (m.phase !== 'playing') return;
    m.phase = 'over';
    m.result = { reason, scored: m.other?.downs ?? 0, conceded: me.downs, opponent: m.other?.name ?? '' };
    me.ready = false;
    if (m.other) m.other.ready = false;
    onEvent('end');
  }

  function maybeStart(t) {
    if (!isHost || m.phase === 'playing' || !me.ready || !m.other?.ready) return;
    begin(t, m.round + 1, CONFIG.matchMs);
    beat();
  }

  function meet(msg, t) {
    m.other = { id: msg.from, name: String(msg.name).slice(0, 16), ready: false, downs: msg.downs || 0 };
    m.lastHeard = t;
  }

  // Bring this phone into line with what the other one just said.
  function reconcile(msg, t) {
    m.other.health = msg.health;
    if (!isHost) {
      m.cards = !!msg.cards;   // the host's choice applies to the match
      if (msg.phase === 'playing' && (msg.round > m.round || (msg.round === m.round && m.phase === 'lobby'))) {
        finish('time');
        begin(t, msg.round, msg.msLeft);
        me.downs = msg.yourDowns || 0;   // kept by the host if we dropped and came back
      } else if (msg.phase === 'playing' && msg.round === m.round && m.phase === 'playing') {
        m.endsAt = clock() + msg.msLeft;
      }
      if (msg.phase !== 'playing' && msg.round > m.round) m.round = msg.round;
    }
    if (msg.round === m.round) {
      if (msg.phase !== 'lobby') m.other.downs = msg.downs;
      if (msg.phase === 'over') finish('time');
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
    shootOther() {
      if (m.phase === 'playing' && m.other) out({ type: 'hit', to: m.other.id, round: m.round, dmg: m.player.gun.damage });
    },

    receive(msg, t) {
      if (!msg || msg.from === id) return;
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
          const { downs } = m.other;
          meet(msg, t);
          m.other.downs = downs;
        } else {
          out({ type: 'full', to: msg.from });
          return;
        }
      }
      m.lastHeard = t;
      if (msg.type === 'hello') beat();
      if (introduces) reconcile(msg, t);
      if (msg.type === 'hit' && msg.to === id && msg.round === m.round && m.phase === 'playing' && !m.player.downUntil) {
        R.applyDamage(m.player, msg.dmg, t);
        if (m.player.downUntil) me.downs += 1;
        beat();
        onEvent('damaged');
      }
      if (msg.type === 'bye') {
        finish('left');
        m.other = null;
      }
      onChange();
    },

    // Call a few times a second.
    tick(t) {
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
