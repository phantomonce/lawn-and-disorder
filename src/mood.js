// Which face to pull, and when. No browser code.
import { CONFIG as C } from './config.js';

const SILLY = ['crosseyed', 'tongue', 'wink', 'snooze', 'whistle'];
const LASTS = { hurt: 700, streak: 3000, kill: 1800, armor: 1800, medkit: 1600, sulk: 2500 };

export function createMood(now) {
  const m = { lastAction: now, misses: 0, streak: 0, lastKill: 0, until: {} };
  const show = (name, t) => { m.until[name] = t + LASTS[name]; };

  return Object.assign(m, {
    // What happened: 'action', 'hit', 'miss', 'kill', 'hurt', 'armor', 'medkit'.
    on(event, t) {
      if (event !== 'hurt') m.lastAction = t;
      if (event === 'miss' && ++m.misses >= C.missesToSulk) { show('sulk', t); m.misses = 0; }
      if (event === 'hit' || event === 'kill') { m.misses = 0; delete m.until.sulk; }
      if (event === 'hurt') { show('hurt', t); m.streak = 0; }
      if (event === 'kill') {
        m.streak = t - m.lastKill <= C.streakWindowMs ? m.streak + 1 : 1;
        m.lastKill = t;
        show(m.streak >= C.streakKills ? 'streak' : 'kill', t);
      }
      if (event === 'armor' || event === 'medkit') show(event, t);
    },

    pick(t, { health, down, reloading, healing }) {
      if (down) return 'down';
      for (const name of ['hurt', 'streak', 'kill', 'armor', 'medkit', 'sulk']) if (t < m.until[name]) return name;
      if (reloading) return 'reload';
      if (healing) return 'healing';
      const idle = t - m.lastAction - C.idleMs;
      if (idle >= 0) return SILLY[Math.floor(idle / 2500) % SILLY.length];
      if (health <= 25) return 'worried';
      // Glancing around and blinking.
      const beat = t % 6000;
      return beat > 5850 ? 'blink' : beat > 4200 ? 'lookright' : beat > 3000 && beat < 3600 ? 'lookleft' : 'idle';
    },
  });
}

// 0 = unhurt … 3 = badly beaten up.
export const damageTier = health => health > 75 ? 0 : health > 50 ? 1 : health > 25 ? 2 : 3;

// Shown over the countdown when you go down.
export const DOWN_LINES = [
  'You DEAD, bro!', 'Ooof, eina brah!', 'Better luck, NEVER!', 'Whacked!', 'Taken care of…',
  'Eish, you’re finished!', 'Shame, man. Just shame.', 'Ag nee, man!', 'Gone to the big braai in the sky', 'Jislaaik, that looked sore', 'Now now you’ll be back',
  'You got mowed', 'Pushing up daisies', 'Lawn and buried', 'Compost in progress', 'Grass dismissed', 'Trimmed to size', 'Case closed. Lawn disorder.',
  'Skill issue', 'Have you tried ducking?', 'Respawning your dignity…', 'That was on purpose, right?',
];
// A random one, but not the one just shown.
export function downLine(last, random = Math.random) {
  const pool = DOWN_LINES.filter(line => line !== last);
  return pool[Math.floor(random() * pool.length)];
}
