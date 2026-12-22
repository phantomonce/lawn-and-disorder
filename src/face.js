// The player's face: an original retro-style character in a green beanie, drawn as SVG.
import { damageTier } from './mood.js';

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

const HEAD = `
<path d="M19 40q-10-2-9 11t12 12zM81 40q10-2 9 11t-12 12z" fill="#d99a6c" stroke="${INK}" stroke-width="2"/>
<path d="M19 34h62l1 30q-3 20-18 29q-14 8-28 0q-15-9-18-29z" fill="#e8ab7b" stroke="${INK}" stroke-width="2.5"/>
<path d="M22 66q6 22 20 28q8 4 16 0q14-6 20-28q-6 14-13 10q-15-9-30 0q-7 4-13-10z" fill="#b5652f" opacity=".45"/>
${line('M50 50v11q-6 4-1 6h5', 2.2, '#8d5532')}`;
const BEANIE = `
<path d="M16 34q1-31 34-31t34 31q-34-7-68 0z" fill="#4f7d2a" stroke="${INK}" stroke-width="2.5"/>
<path d="M15 33q35-9 70 0l-1 7q-34-7-68 0z" fill="#3b611d" stroke="${INK}" stroke-width="2"/>
<path d="M60 12q14-10 18 0q-8 10-18 0z" fill="#b6f23a" stroke="${INK}" stroke-width="1.5"/>${line('M61 12h13', 1.2)}`;

export function createFace(el) {
  let shown = '';
  return {
    draw(name, health) {
      const tier = damageTier(health), key = name + tier;
      if (key === shown) return;
      shown = key;
      const [eyes, brows, mouth, extra = ''] = FACES[name] ?? FACES.idle;
      el.dataset.face = name;
      el.innerHTML = `<svg viewBox="0 0 100 100">${HEAD}${DAMAGE[tier]}${EYES[eyes]}${line(BROWS[brows], 4.5, '#8a3f17')}${MOUTH[mouth]}${BEANIE}${extra}</svg>`;
    },
  };
}
