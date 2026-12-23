// Guns, attachments and operator looks: the data, and what is saved on this phone.
export const GUNS = {
  carbine: { name: 'Carbine', blurb: 'Balanced all-rounder', damage: 20, fireIntervalMs: 250, magazine: 12, reloadMs: 1500, edge: 0.2 },
  smg: { name: 'SMG', blurb: 'Fast, light hits', damage: 13, fireIntervalMs: 150, magazine: 22, reloadMs: 1400, edge: 0.2 },
  marksman: { name: 'Marksman', blurb: 'Slow, heavy hits', damage: 40, fireIntervalMs: 650, magazine: 6, reloadMs: 2000, edge: 0.25 },
  shotgun: { name: 'Shotgun', blurb: 'Forgiving aim, slow', damage: 45, fireIntervalMs: 900, magazine: 5, shellMs: 550, endMs: 500, edge: 0.02 },
};
export const OPTICS = { irons: 'Iron sights', reddot: 'Red dot', holo: 'Holographic', scope: 'Scope' };
export const GRIPS = { none: 'No grip', vertical: 'Vertical grip', angled: 'Angled grip' };
export const MAGS = { standard: 'Standard', extended: 'Extended', quick: 'Quick-pull' };
export const MUZZLES = { brake: 'Muzzle brake', compensator: 'Compensator', hider: 'Flash hider' };
export const FINISHES = { black: ['Black', 0x33373c], tan: ['Desert', 0x7c6a4a], olive: ['Olive', 0x4d5538], red: ['Crimson', 0x6e2a28] };

export const SKINS = ['#f6d0b1', '#e8ab7b', '#c9875a', '#a5673f', '#7c4a2d', '#53301f'];
export const LOOKS = {
  male: { beanie: 'Gardener', buzz: 'Recruit', bandana: 'Raider' },
  female: { ponytail: 'Scout', braids: 'Ranger', bob: 'Ace' },
};
export const SLEEVES = { beanie: 'woodland', buzz: 'urban', bandana: 'desert', ponytail: 'desert', braids: 'woodland', bob: 'urban' };

export const DEFAULTS = {
  loadout: { gun: 'carbine', optic: 'reddot', grip: 'none', mag: 'standard', muzzle: 'brake', finish: 'black' },
  operator: { sex: 'male', look: 'beanie', skin: 1 },
};

const CHOICES = { gun: GUNS, optic: OPTICS, grip: GRIPS, mag: MAGS, muzzle: MUZZLES, finish: FINISHES };

// Saved data is untrusted (old versions, hand edits): anything unknown falls back.
export function cleanLoadout(x) {
  const out = { ...DEFAULTS.loadout };
  for (const k of Object.keys(out)) if (Object.hasOwn(CHOICES[k], x?.[k])) out[k] = x[k];
  return out;
}
export function cleanOperator(x) {
  const sex = x?.sex === 'female' ? 'female' : 'male';
  return {
    sex,
    look: Object.hasOwn(LOOKS[sex], x?.look) ? x.look : Object.keys(LOOKS[sex])[0],
    skin: Number.isInteger(x?.skin) && x.skin >= 0 && x.skin < SKINS.length ? x.skin : DEFAULTS.operator.skin,
  };
}

// What the chosen gun and magazine do in play.
export function gunStats(loadout) {
  const l = cleanLoadout(loadout), g = { ...GUNS[l.gun], id: l.gun };
  if (l.mag === 'extended') g.magazine = Math.round(g.magazine * 1.5);
  if (g.shellMs) {
    // Loaded one shell at a time: this is the time for an empty gun.
    if (l.mag === 'quick') g.shellMs -= 100;
    g.reloadMs = g.magazine * g.shellMs + g.endMs;
  } else {
    if (l.mag === 'extended') g.reloadMs += 300;
    if (l.mag === 'quick') g.reloadMs -= 300;
  }
  return g;
}

const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
export const loadLoadout = () => cleanLoadout(read('loadout'));
export const loadOperator = () => cleanOperator(read('operator'));
export const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));
