// The player's face: original retro-style operators, drawn as SVG.
import { damageTier } from './mood.js';
import { SKINS, HAIR_COLOURS, EYE_COLOURS, COLOURS, cleanCharacter } from './character.js';

const INK = '#1d1410';
const line = (d, w = 3, colour = INK) => `<path d="${d}" stroke="${colour}" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const eye = (x, dx = 0, dy = 0, r = 6) => `<ellipse cx="${x}" cy="49" rx="${r + 1}" ry="${r}" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle class="iris" cx="${x + dx}" cy="${49 + dy}" r="3.1" fill="#3a2114"/><circle cx="${x + dx}" cy="${49 + dy}" r="1.5" fill="${INK}"/>`;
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
const cap = (d, fill) => `<path d="${d}" fill="${fill}" ${stroke}/>`;
const fill = key => COLOURS[key].base;

const SHAPES = {
  oval: 'M20 34h60l0 27q-3 18-17 28q-13 10-26 0q-14-10-17-28z',
  square: 'M19 34h62l1 30q-3 20-18 29q-14 8-28 0q-15-9-18-29z',
  round: 'M18 34h64v24q0 34-32 36q-32-2-32-36z',
};
function head(who) {
  const female = who.sex === 'female', skin = SKINS[who.skin];
  return `
<path d="M19 40q-10-2-9 11t12 12zM81 40q10-2 9 11t-12 12z" fill="${skin}" ${stroke}/>
<path d="${SHAPES[who.face]}" fill="${skin}" ${stroke}/>
${female ? `<ellipse cx="28" cy="64" rx="7" ry="4" fill="#d9646a" opacity=".3"/><ellipse cx="72" cy="64" rx="7" ry="4" fill="#d9646a" opacity=".3"/>` : ''}
${line('M50 50v11q-6 4-1 6h5', female ? 1.8 : 2.2, SHADE)}`;
}

// On the skin, under the eyes and mouth.
const PAINT = {
  none: '',
  stripes: `<g stroke="#2f3d1f" stroke-width="6" opacity=".75" stroke-linecap="round"><path d="M22 58l16 8M24 70l12 6M78 58l-16 8M76 70l-12 6M40 32l8 6"/></g>`,
  band: `<path d="M19 41h62v16H19z" fill="#14161a" opacity=".8"/>`,
  skull: `<path d="M26 66q24 8 48 0q-4 24-24 27q-20-3-24-27z" fill="#e8e4da" opacity=".85"/><g stroke="#222" stroke-width="1.5"><path d="M32 70v12M38 71v17M44 72v20M50 72v21M56 72v20M62 71v17M68 70v12"/></g>`,
};
const SCAR = { none: '', cheek: line('M24 56l12 13M26 64l6-6', 1.8, '#8a4a40'), brow: line('M63 30l8 24M63 40l8-3', 1.8, '#8a4a40'), lip: line('M60 66l-5 17', 1.8, '#8a4a40') };
const TATTOO = {
  none: '', sleeve: '',
  neck: `<g stroke="#274257" stroke-width="2.2" fill="none" opacity=".85"><path d="M36 92q4 8 10 5q-2-6 4-6t4 6q6 3 10-5"/></g>`,
  teardrop: `<path d="M73 57q5 8 0 10q-5-2 0-10z" fill="#274257"/>`,
};
function beard(who) {
  const colour = HAIR_COLOURS[who.hairColour];
  return {
    none: '',
    stubble: `<path d="M22 66q6 22 20 28q8 4 16 0q14-6 20-28q-6 14-13 10q-15-9-30 0q-7 4-13-10z" fill="${SHADE}" opacity=".25"/>`,
    moustache: cap('M34 71q8-9 16-3q8-6 16 3q-8-2-16 1q-8-3-16-1z', colour),
    goatee: `${cap('M35 70q15-9 30 0q-8-2-15 0q-7-2-15 0z', colour)}${cap('M39 85q11 6 22 0l-3 11q-8 5-16 0z', colour)}`,
    full: cap('M20 56q4 14 13 17q17-10 34 0q9-3 13-17q4 36-30 42q-34-6-30-42z', colour),
  }[who.beard];
}

// behind = drawn under the head, front = over it.
function hair(who) {
  const c = HAIR_COLOURS[who.hairColour];
  return {
    bald: {},
    buzz: { front: `<path d="M19 36q0-28 31-28t31 28q-4-10-11-13q-20-5-40 0q-8 3-11 13z" fill="${c}" opacity=".85" ${stroke}/>` },
    short: { front: cap('M17 42q-4-36 33-36t33 36l-5-9q-5-9-13-10q-20 8-34 2q-7 4-14 17z', c) },
    mohawk: { front: cap('M41 22q-3-20 9-22q12 2 9 22q-9-6-18 0z', c) },
    bob: { behind: cap('M12 40q0-36 38-36t38 36q2 26-6 42q-10 4-14-2h-36q-4 6-14 2q-8-16-6-42z', c), front: cap('M17 40q0-32 33-32t33 32q-10-14-24-15q-18 10-42 15z', c) },
    ponytail: { behind: cap('M74 20q26 6 18 44q-4 14-12 16q8-20-2-34z', c), front: cap('M16 46q-4-40 34-40t34 40q-6-20-16-25q-14 8-38 7q-10 4-14 18z', c) },
    braids: { behind: [18, 82].map(x => [46, 58, 70, 82].map((y, i) => `<ellipse cx="${x}" cy="${y}" rx="${9 - i}" ry="8" fill="${c}" ${stroke}/>`).join('') + `<circle cx="${x}" cy="92" r="4" fill="#ff7a18" ${stroke}/>`).join(''),
      front: cap('M17 48q-5-42 33-42t33 42q-8-22-31-30q-2 14-35 30z', c) },
  }[who.hair];
}

const DOME = 'M16 34q1-31 34-31t34 31q-34-7-68 0z';
const peak = colour => cap('M22 30q28-12 56 0l4 7q-32-10-64 0z', colour);
function headwear(who) {
  const c = fill(who.headColour);
  return {
    none: '',
    cap: `${cap(DOME, c)}${peak(c)}`,
    beanie: `${cap(DOME, c)}${cap('M15 33q35-9 70 0l-1 7q-34-7-68 0z', c)}${line('M22 36q28-6 56 0', 1.5, '#0006')}`,
    bandana: `${cap('M17 34q2-28 33-28t33 28q-33-9-66 0z', c)}${cap('M80 30q18 2 14 20q-6-8-14-8z', c)}<g fill="#fff" opacity=".8"><circle cx="35" cy="18" r="2"/><circle cx="55" cy="14" r="2"/><circle cx="68" cy="23" r="2"/></g>`,
    propeller: `${cap('M18 32q2-24 32-24t32 24q-32-7-64 0z', c)}<path d="M50 8V0" stroke="${INK}" stroke-width="2"/><g class="spin-fast"><path d="M50 2q-20-8-22 2q12 4 22-2zM50 2q20-8 22 2q-12 4-22-2z" fill="#ffd93d" stroke="${INK}" stroke-width="1.2"/></g>`,
    cone: `${cap('M42 0h16l18 30H24z', '#e8681a')}<path d="M36 11h28l5 8H31z" fill="#fff"/>${cap('M15 30h70l2 7H13z', '#e8681a')}`,
    assaulthelmet: `${cap('M13 40q-2-38 37-38t37 38q-37-11-74 0z', c)}<path d="M43 6h14v13H43z" fill="#14161a" ${stroke}/>${line('M17 40q4 36 33 52q29-16 33-52', 2.5, '#22252a')}`,
    helmet: `${cap('M11 38q1-37 39-37t39 37q-39-10-78 0z', c)}${line('M14 34q36-10 72 0', 2, '#0007')}${line('M18 40q6 34 32 50q26-16 32-50', 2.5, '#2b2e1f')}`,
    boonie: `${cap('M24 27q2-22 26-22t26 22z', c)}${cap('M4 32q46-18 92 0q-4 8-14 6q-32-12-64 0q-10 2-14-6z', c)}`,
    headset: `${cap(DOME, c)}${peak(c)}${line('M14 44q-4-20 8-32', 4, '#14161a')}<rect x="7" y="42" width="13" height="18" rx="5" fill="#14161a" ${stroke}/>${line('M14 60q4 18 24 18', 2, '#14161a')}<circle cx="39" cy="78" r="3" fill="#14161a"/>`,
  }[who.head];
}
const lens = (x, shape) => `<${shape} fill="#9fd4ff33" stroke="#222" stroke-width="2.5"/>`;
const GLASSES = {
  none: '',
  shades: EYES.shades,
  aviators: `<g fill="#8a6a2acc" stroke="#d9b45a" stroke-width="2"><path d="M26 43h20q2 16-10 16t-10-16zM54 43h20q0 16-10 16t-10-16z"/></g>${line('M46 45h8', 2, '#d9b45a')}`,
  round: `${lens(36, 'circle cx="36" cy="49" r="10"')}${lens(64, 'circle cx="64" cy="49" r="10"')}${line('M46 48q4-3 8 0', 2)}`,
  goggles: `<path d="M17 40h66v18q-16 8-27-2h-12q-11 10-27 2z" fill="#f4a63a66" stroke="#22252a" stroke-width="4"/>`,
};
const LASHES = line('M29 45l-4-3M43 45l3-4M57 45l-3-4M71 45l4-3', 2);
const LIPS = '<path d="M39 75q6-4 11-1q5-3 11 1q-11 9-22 0z" fill="#c4545c" opacity=".85"/>';
// Headwear that leaves no room for hair on top.
const COVERS = ['cap', 'beanie', 'bandana', 'assaulthelmet', 'helmet', 'boonie', 'headset', 'propeller'];

export function createFace(el, character) {
  let shown = '', who = cleanCharacter(character);
  return {
    set(next) { who = cleanCharacter(next); shown = ''; },
    draw(name, health) {
      const tier = damageTier(health), key = name + tier;
      if (key === shown) return;
      shown = key;
      const [eyes, brows, mouth, extra = ''] = FACES[name] ?? FACES.idle;
      const female = who.sex === 'female', locks = hair(who);
      const lips = female && mouth === 'flat' ? LIPS : MOUTH[mouth];
      const lashes = female && !['shades', 'dead', 'shut', 'happy'].includes(eyes) ? LASHES : '';
      const irises = EYES[eyes].replaceAll('fill="#3a2114"', `fill="${EYE_COLOURS[who.eyes]}"`);
      const front = COVERS.includes(who.head) ? '' : locks.front ?? '';
      // The "streak" face already wears shades.
      const glasses = eyes === 'shades' ? '' : GLASSES[who.glasses];
      el.dataset.face = name;
      el.innerHTML = `<svg viewBox="0 0 100 100" overflow="visible">${locks.behind ?? ''}${head(who)}${PAINT[who.paint]}${beard(who)}${TATTOO[who.tattoo]}${SCAR[who.scar]}${DAMAGE[tier]}${irises}${lashes}${line(BROWS[brows], female ? 3 : 4.5, HAIR_COLOURS[who.hairColour])}${lips}${front}${headwear(who)}${glasses}${extra}</svg>`;
    },
  };
}
