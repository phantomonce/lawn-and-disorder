// The player's face: original retro-style operators, drawn as SVG.
import { damageTier } from './mood.js';
import { SKINS, cleanOperator } from './loadout.js';

const INK = '#1d1410';
const line = (d, w = 3, colour = INK) => `<path d="${d}" stroke="${colour}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const eye = (x, dx = 0, dy = 0, r = 6) => `<ellipse cx="${x}" cy="49" rx="${r + 1}" ry="${r}" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle cx="${x + dx}" cy="${49 + dy}" r="2.8" fill="${INK}"/>`;
const shut = x => line(`M${x - 7} 49q7 5 14 0`);
const happy = x => line(`M${x - 7} 51q7-8 14 0`);
const cross = x => line(`M${x - 5} 44l10 10M${x + 5} 44l-10 10`);

const EYES = {
  open: eye(36) + eye(64), left: eye(36, -3) + eye(64, -3), right: eye(36, 3) + eye(64, 3),
  down: eye(36, 0, 3) + eye(64, 0, 3), wide: eye(36, 0, 0, 8) + eye(64, 0, 0, 8),
  crossed: eye(36, 4) + eye(64, -4), shut: shut(36) + shut(64), happy: happy(36) + happy(64),
  wink: eye(36) + shut(64), dead: cross(36) + cross(64), up: eye(36, 0, -3) + eye(64, 0, -3),
  shades: `<path d="M24 43h24l-3 13q-10 5-18 0zM52 43h24l-3 13q-8 5-18 0z" fill="#111" stroke="#666" stroke-width="1.5"/>${line('M47 45q3-3 6 0', 2)}<path d="M29 46l6 0-7 7z" fill="#fff" opacity=".6"/>`,
};
const BROWS = {
  flat: 'M27 38h17M56 38h17', angry: 'M27 35l17 7M56 42l17-7', sad: 'M27 42l17-6M56 36l17 6',
  up: 'M27 34q9-5 17 0M56 34q9-5 17 0', smirk: 'M27 40h17M56 36q9-7 17-1',
};
const MOUTH = {
  flat: line('M39 75h22'),
  smile: line('M37 72q13 11 26 0'),
  grin: `<path d="M33 69q17 4 34 0q-3 17-17 17t-17-17z" fill="#fff" stroke="${INK}" stroke-width="2.5"/>${line('M36 76h28M44 71v12M50 72v13M56 71v12', 1.2)}`,
  laugh: `<path d="M32 68h36q-2 22-18 22t-18-22z" fill="#571a14" stroke="${INK}" stroke-width="2.5"/><path d="M36 69h28v5H36z" fill="#fff"/><ellipse cx="50" cy="84" rx="10" ry="4" fill="#d9646a"/>`,
  grit: `<path d="M34 70h32v12H34z" rx="4" fill="#fff" stroke="${INK}" stroke-width="2.5"/>${line('M34 76h32M42 70v12M50 70v12M58 70v12', 1.5)}`,
  o: `<ellipse cx="50" cy="77" rx="7" ry="9" fill="#571a14" stroke="${INK}" stroke-width="2.5"/>`,
  frown: line('M37 80q13-11 26 0'),
  tongue: `${line('M37 72q13 8 26 0')}<path d="M45 76q0 16 7 16t7-17z" fill="#e0717a" stroke="${INK}" stroke-width="2"/>${line('M52 78v9', 1.2)}`,
  whistle: `<circle cx="58" cy="76" r="4" fill="#571a14" stroke="${INK}" stroke-width="2"/>`,
};
const note = (x, y) => `<g class="float"><path d="M${x} ${y}v-14l9-3v13" stroke="#fff" stroke-width="2.5" fill="none"/><circle cx="${x - 3}" cy="${y}" r="3.5" fill="#fff"/><circle cx="${x + 6}" cy="${y - 4}" r="3.5" fill="#fff"/></g>`;
const zzz = `<g class="float" fill="#fff" font-size="15" font-weight="900" font-family="system-ui"><text x="72" y="36">z</text><text x="82" y="24" font-size="19">Z</text></g>`;
const drop = `<path class="drip" d="M80 40q7 10 0 14q-7-4 0-14z" fill="#8fd4ff" stroke="#2a6f99"/>`;
const steam = `<g class="float" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"><path d="M14 30q-8-6-2-14M86 30q8-6 2-14"/></g>`;
const plus = `<g class="float" fill="#59e070" stroke="#0c4a1c" stroke-width="1.5"><path d="M10 34h7v-7h8v7h7v8h-7v7h-8v-7h-7z"/></g>`;
const shine = `<g class="float" fill="#9fd4ff" stroke="#1c4f7d" stroke-width="2"><path d="M74 62l12-5 12 5q0 18-12 24q-12-6-12-24z"/></g>`;
const stars = `<g class="spin" fill="#ffd93d">${[[20, 16], [50, 4], [80, 16]].map(([x, y]) => `<path d="M${x} ${y - 7}l2 5h6l-5 4 2 6-5-4-5 4 2-6-5-4h6z"/>`).join('')}</g>`;

const FACES = {
  idle: ['open', 'flat', 'flat'], blink: ['shut', 'flat', 'flat'], lookleft: ['left', 'flat', 'flat'], lookright: ['right', 'smirk', 'flat'],
  hurt: ['wide', 'sad', 'grit'], down: ['dead', 'sad', 'tongue', stars], kill: ['open', 'smirk', 'grin'],
  streak: ['shades', 'up', 'laugh'], armor: ['happy', 'up', 'grin', shine], medkit: ['happy', 'up', 'smile', plus],
  healing: ['shut', 'sad', 'flat', plus], reload: ['down', 'angry', 'tongue'], sulk: ['up', 'angry', 'frown', steam],
  worried: ['wide', 'sad', 'grit', drop], crosseyed: ['crossed', 'up', 'o'], tongue: ['wide', 'up', 'tongue'],
  wink: ['wink', 'smirk', 'grin'], snooze: ['shut', 'flat', 'o', zzz], whistle: ['up', 'up', 'whistle', note(78, 72)],
};

// Cuts, bruises and blood pile up as health drops.
const DAMAGE = [
  '',
  line('M68 60l8 7M69 66l6-6', 2, '#a3231d'),
  `<ellipse cx="27" cy="62" rx="9" ry="6" fill="#7a4a86" opacity=".7"/>${line('M68 60l8 7M69 66l6-6M62 30l8 6', 2.5, '#a3231d')}${line('M46 64q-2 4 0 7', 3, '#c01f17')}`,
  `<ellipse cx="64" cy="49" rx="13" ry="11" fill="#5d2b63" opacity=".55"/><ellipse cx="26" cy="64" rx="10" ry="7" fill="#7a4a86" opacity=".8"/><path d="M34 28q3 10-1 19q-2 4-4 0q2-9-1-18z" fill="#b51d16"/>${line('M68 62l10 9M70 70l8-8M46 63q-3 6 0 11M57 82q2 6 0 10', 3, '#b51d16')}`,
];

const SHADE = '#3a1c08';
const stroke = `stroke="${INK}" stroke-width="2.5"`;
const HAIR = { beanie: '#8a3f17', buzz: '#3a2a1c', bandana: '#1f1a17', ponytail: '#7a3a18', braids: '#221812', bob: '#c9962e' };

function head(sex, skin) {
  const female = sex === 'female';
  const shape = female
    ? 'M20 34h60l0 27q-3 18-17 28q-13 10-26 0q-14-10-17-28z'
    : 'M19 34h62l1 30q-3 20-18 29q-14 8-28 0q-15-9-18-29z';
  return `
<path d="M19 40q-10-2-9 11t12 12zM81 40q10-2 9 11t-12 12z" fill="${skin}" ${stroke}/>
<path d="${shape}" fill="${skin}" ${stroke}/>
${female ? `<ellipse cx="28" cy="64" rx="7" ry="4" fill="#d9646a" opacity=".3"/><ellipse cx="72" cy="64" rx="7" ry="4" fill="#d9646a" opacity=".3"/>`
    : `<path d="M22 66q6 22 20 28q8 4 16 0q14-6 20-28q-6 14-13 10q-15-9-30 0q-7 4-13-10z" fill="${SHADE}" opacity=".22"/>`}
${line('M50 50v11q-6 4-1 6h5', female ? 1.8 : 2.2, SHADE)}`;
}

const cap = (d, fill) => `<path d="${d}" fill="${fill}" ${stroke}/>`;
// behind = drawn under the head, front = over it.
const LOOK = {
  beanie: { front: `${cap('M16 34q1-31 34-31t34 31q-34-7-68 0z', '#4f7d2a')}${cap('M15 33q35-9 70 0l-1 7q-34-7-68 0z', '#3b611d')}<path d="M60 12q14-10 18 0q-8 10-18 0z" fill="#b6f23a" stroke="${INK}" stroke-width="1.5"/>${line('M61 12h13', 1.2)}` },
  buzz: { front: `${cap('M18 36q0-28 32-28t32 28q-4-10-12-13q-20-5-40 0q-8 3-12 13z', HAIR.buzz)}${line('M70 12l8 10', 2, '#c9a27a')}` },
  bandana: { behind: cap('M80 30q18 2 14 20q-6-8-14-8z', '#b3261e'), front: `${cap('M17 34q2-28 33-28t33 28q-33-9-66 0z', '#b3261e')}<g fill="#fff" opacity=".8"><circle cx="35" cy="18" r="2"/><circle cx="55" cy="14" r="2"/><circle cx="68" cy="23" r="2"/></g>` },
  ponytail: { behind: cap('M74 20q26 6 18 44q-4 14-12 16q8-20-2-34z', HAIR.ponytail), front: `${cap('M16 46q-4-40 34-40t34 40q-6-20-16-25q-14 8-38 7q-10 4-14 18z', HAIR.ponytail)}<circle cx="78" cy="24" r="5" fill="#b6f23a" ${stroke}/>` },
  braids: { behind: [18, 82].map(x => [46, 58, 70, 82].map((y, i) => `<ellipse cx="${x}" cy="${y}" rx="${9 - i}" ry="8" fill="${HAIR.braids}" ${stroke}/>`).join('') + `<circle cx="${x}" cy="92" r="4" fill="#ff7a18" ${stroke}/>`).join(''),
    front: cap('M17 48q-5-42 33-42t33 42q-8-22-31-30q-2 14-35 30z', HAIR.braids) },
  bob: { behind: cap('M12 40q0-36 38-36t38 36q2 26-6 42q-10 4-14-2h-36q-4 6-14 2q-8-16-6-42z', HAIR.bob), front: `${cap('M17 40q0-32 33-32t33 32q-10-14-24-15q-18 10-42 15z', HAIR.bob)}${cap('M20 18q30-16 60 0l-2 7q-28-12-56 0z', '#2b3a55')}` },
};
const LASHES = line('M29 45l-4-3M43 45l3-4M57 45l-3-4M71 45l4-3', 2);
const LIPS = '<path d="M39 75q6-4 11-1q5-3 11 1q-11 9-22 0z" fill="#c4545c" opacity=".85"/>';

export function createFace(el, operator) {
  let shown = '', who = cleanOperator(operator);
  return {
    set(next) { who = cleanOperator(next); shown = ''; },
    draw(name, health) {
      const tier = damageTier(health), key = name + tier;
      if (key === shown) return;
      shown = key;
      const [eyes, brows, mouth, extra = ''] = FACES[name] ?? FACES.idle;
      const female = who.sex === 'female', look = LOOK[who.look];
      const lips = female && mouth === 'flat' ? LIPS : MOUTH[mouth];
      const lashes = female && !['shades', 'dead', 'shut', 'happy'].includes(eyes) ? LASHES : '';
      el.dataset.face = name;
      el.innerHTML = `<svg viewBox="0 0 100 100">${look.behind ?? ''}${head(who.sex, SKINS[who.skin])}${DAMAGE[tier]}${EYES[eyes]}${lashes}${line(BROWS[brows], female ? 3 : 4.5, HAIR[who.look])}${lips}${look.front}${extra}</svg>`;
    },
  };
}
