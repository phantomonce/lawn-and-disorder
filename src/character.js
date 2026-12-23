// The character creator's parts, and the characters saved on this phone.
export const SKINS = ['#f6d0b1', '#e8ab7b', '#c9875a', '#a5673f', '#7c4a2d', '#53301f'];
export const HAIR_COLOURS = { black: '#1f1a17', brown: '#4a2f1d', auburn: '#8a3f17', blonde: '#c9962e', grey: '#9a958d', red: '#b3261e', blue: '#2c6fb0', pink: '#d1508f' };
export const EYE_COLOURS = { brown: '#3a2114', blue: '#2f6ea8', green: '#3f7a3a', grey: '#6b747c' };
export const STYLES = { casual: 'Casual', quirky: 'Quirky', cqb: 'CQB', military: 'Military', contractor: 'Contractor' };

// A whole look in one tap; each piece can be changed afterwards.
export const OUTFITS = {
  casual: { top: 'tee', topColour: 'navy', bottom: 'jeans', bottomColour: 'denim', head: 'cap', headColour: 'red', glasses: 'none' },
  quirky: { top: 'hawaiian', topColour: 'orange', bottom: 'pyjamas', bottomColour: 'lime', head: 'cone', headColour: 'orange', glasses: 'round' },
  cqb: { top: 'assault', topColour: 'black', bottom: 'kneepads', bottomColour: 'black', head: 'assaulthelmet', headColour: 'black', glasses: 'goggles' },
  military: { top: 'combat', topColour: 'woodland', bottom: 'fatigues', bottomColour: 'woodland', head: 'helmet', headColour: 'olive', glasses: 'none' },
  contractor: { top: 'polo', topColour: 'black', bottom: 'cargo', bottomColour: 'tan', head: 'headset', headColour: 'tan', glasses: 'aviators' },
};

// Clothing colours: a plain colour, or camo (spots over a base).
export const COLOURS = {
  black: { name: 'Black', base: '#22252a' }, grey: { name: 'Grey', base: '#5d6168' }, white: { name: 'White', base: '#d9d5cb' },
  navy: { name: 'Navy', base: '#2b3a55' }, denim: { name: 'Denim', base: '#3f5f86' }, olive: { name: 'Olive', base: '#4d5538' },
  tan: { name: 'Tan', base: '#9a8660' }, red: { name: 'Red', base: '#a3271f' }, lime: { name: 'Lime', base: '#7fae2a' }, orange: { name: 'Orange', base: '#d96a14' },
  woodland: { name: 'Woodland camo', base: '#4c5138', spots: ['#39402a', '#62603f', '#2b2e1f'] },
  desert: { name: 'Desert camo', base: '#9a8660', spots: ['#7d6a48', '#b4a077', '#5f5238'] },
  urban: { name: 'Urban camo', base: '#5d6168', spots: ['#3f434a', '#848991', '#2a2d32'] },
};

const worn = (name, style, extra) => ({ name, style, ...extra });
const names = o => Object.fromEntries(Object.entries(o).map(([k, name]) => [k, { name }]));

// group: which menu section. colour: the field holding this part's colour.
export const CATEGORIES = {
  top: { name: 'Top', group: 'Clothes', colour: 'topColour', options: {
    tee: worn('T-shirt', 'casual', { short: true }), hoodie: worn('Hoodie', 'casual'),
    hawaiian: worn('Holiday shirt', 'quirky', { short: true }), tracksuit: worn('Tracksuit', 'quirky'),
    assault: worn('Assault vest', 'cqb'), combat: worn('Combat shirt', 'military'), polo: worn('Polo and rig', 'contractor', { short: true }) } },
  bottom: { name: 'Bottoms', group: 'Clothes', colour: 'bottomColour', options: {
    jeans: worn('Jeans', 'casual'), shorts: worn('Shorts', 'casual', { short: true }), pyjamas: worn('Pyjamas', 'quirky'),
    kneepads: worn('Knee pads', 'cqb'), fatigues: worn('Fatigues', 'military'), cargo: worn('Cargo', 'contractor') } },
  head: { name: 'Headwear', group: 'Clothes', colour: 'headColour', options: {
    none: worn('None'), cap: worn('Cap', 'casual'), beanie: worn('Beanie', 'casual'), bandana: worn('Bandana', 'quirky'),
    propeller: worn('Propeller cap', 'quirky'), cone: worn('Traffic cone', 'quirky'), assaulthelmet: worn('Assault helmet', 'cqb'),
    helmet: worn('Combat helmet', 'military'), boonie: worn('Bush hat', 'military'), headset: worn('Cap and headset', 'contractor') } },
  glasses: { name: 'Eyewear', group: 'Clothes', options: names({ none: 'None', shades: 'Shades', aviators: 'Aviators', round: 'Round', goggles: 'Goggles' }) },
  face: { name: 'Face', group: 'Face', options: names({ oval: 'Oval', square: 'Square', round: 'Round' }) },
  eyes: { name: 'Eyes', group: 'Face', options: names({ brown: 'Brown', blue: 'Blue', green: 'Green', grey: 'Grey' }) },
  hair: { name: 'Hair', group: 'Face', options: names({ bald: 'Bald', buzz: 'Buzz', short: 'Short', mohawk: 'Mohawk', bob: 'Bob', ponytail: 'Ponytail', braids: 'Braids' }) },
  hairColour: { name: 'Hair colour', group: 'Face', options: names({ black: 'Black', brown: 'Brown', auburn: 'Auburn', blonde: 'Blonde', grey: 'Grey', red: 'Red', blue: 'Blue', pink: 'Pink' }) },
  beard: { name: 'Beard', group: 'Face', options: names({ none: 'None', stubble: 'Stubble', moustache: 'Moustache', goatee: 'Goatee', full: 'Full' }) },
  scar: { name: 'Scars', group: 'Skin', options: names({ none: 'None', cheek: 'Cheek', brow: 'Brow', lip: 'Lip' }) },
  tattoo: { name: 'Tattoos', group: 'Skin', options: names({ none: 'None', neck: 'Neck', teardrop: 'Teardrop', sleeve: 'Arm sleeve' }) },
  paint: { name: 'Face paint', group: 'Skin', options: names({ none: 'None', stripes: 'Camo stripes', band: 'Eye band', skull: 'Skull jaw' }) },
};

export const SLOTS = 5;
const DEFAULT = {
  name: 'Gardener', sex: 'male', skin: 1, top: 'combat', topColour: 'woodland', bottom: 'fatigues', bottomColour: 'woodland',
  head: 'beanie', headColour: 'olive', glasses: 'none', face: 'square', eyes: 'brown', hair: 'short', hairColour: 'auburn',
  beard: 'stubble', scar: 'none', tattoo: 'none', paint: 'none',
};

// Saved data is untrusted (old versions, hand edits): anything unknown falls back.
export function cleanCharacter(x) {
  const out = { ...DEFAULT };
  if (typeof x?.name === 'string' && x.name.trim()) out.name = x.name.trim().slice(0, 16);
  if (x?.sex === 'female') out.sex = 'female';
  if (Number.isInteger(x?.skin) && x.skin >= 0 && x.skin < SKINS.length) out.skin = x.skin;
  for (const [key, cat] of Object.entries(CATEGORIES)) {
    if (typeof x?.[key] === 'string' && Object.hasOwn(cat.options, x[key])) out[key] = x[key];
    if (cat.colour && typeof x?.[cat.colour] === 'string' && Object.hasOwn(COLOURS, x[cat.colour])) out[cat.colour] = x[cat.colour];
  }
  return out;
}

// The six ready-made looks from before the creator.
const OLD = {
  beanie: { name: 'Gardener' },
  buzz: { name: 'Recruit', head: 'none', hair: 'buzz', hairColour: 'brown', topColour: 'urban', bottomColour: 'urban' },
  bandana: { name: 'Raider', head: 'bandana', headColour: 'red', hairColour: 'black', topColour: 'desert', bottomColour: 'desert' },
  ponytail: { name: 'Scout', head: 'none', hair: 'ponytail', beard: 'none', face: 'oval', topColour: 'desert', bottomColour: 'desert' },
  braids: { name: 'Ranger', head: 'none', hair: 'braids', hairColour: 'black', beard: 'none', face: 'oval' },
  bob: { name: 'Ace', head: 'none', hair: 'bob', hairColour: 'blonde', beard: 'none', face: 'oval', topColour: 'urban', bottomColour: 'urban' },
};
export const fromOldOperator = old => cleanCharacter({ ...(Object.hasOwn(OLD, old?.look) ? OLD[old.look] : {}), sex: old?.sex, skin: old?.skin });

export function cleanSquad(x) {
  const list = (Array.isArray(x?.list) && x.list.length ? x.list : [undefined]).slice(0, SLOTS).map(cleanCharacter);
  return { list, active: Number.isInteger(x?.active) && x.active >= 0 && x.active < list.length ? x.active : 0 };
}

const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
export function loadSquad() {
  const saved = read('squad');
  if (saved) return cleanSquad(saved);
  const old = read('operator');
  return cleanSquad(old && { list: [fromOldOperator(old)] });
}
export const saveSquad = squad => localStorage.setItem('squad', JSON.stringify(squad));
export const loadCharacter = () => { const s = loadSquad(); return s.list[s.active]; };
