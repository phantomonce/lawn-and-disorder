// The menu: tabs, operator creator, loadout and the moving backdrop.
import * as L from './loadout.js';
import { VERSION, NOTES } from './version.js';
import { createFace } from './face.js';
import { gunTurntable } from './viewmodel3d.js';
import { operatorStand } from './operator3d.js';

const $ = id => document.getElementById(id);
const el = (tag, props) => Object.assign(document.createElement(tag), props);
const OPTION_TITLES = { gun: ['Weapon', L.GUNS], optic: ['Sight', L.OPTICS], grip: ['Fore grip', L.GRIPS], mag: ['Magazine', L.MAGS], muzzle: ['Muzzle', L.MUZZLES], finish: ['Finish', L.FINISHES] };
const label = v => typeof v === 'string' ? v : Array.isArray(v) ? v[0] : v.name;

function chips(box, options, current, pick) {
  box.replaceChildren(...Object.entries(options).map(([key, value]) => {
    const b = el('button', { textContent: label(value), className: key === String(current) ? 'on' : '' });
    b.addEventListener('click', () => pick(key));
    return b;
  }));
}

// Embers rising through a red haze, with the initials very faint behind.
function backdrop(canvas) {
  const x = canvas.getContext('2d');
  const embers = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), s: 0.3 + Math.random() }));
  let raf = 0;
  const draw = t => {
    raf = requestAnimationFrame(draw);
    const w = canvas.width = canvas.clientWidth, h = canvas.height = canvas.clientHeight;
    x.fillStyle = '#0a0a0c'; x.fillRect(0, 0, w, h);
    const glow = x.createRadialGradient(w / 2, h * 1.15, 0, w / 2, h * 1.15, h * 1.1);
    glow.addColorStop(0, `rgba(190, 40, 32, ${0.55 + 0.08 * Math.sin(t / 900)})`); glow.addColorStop(1, 'rgba(190, 40, 32, 0)');
    x.fillStyle = glow; x.fillRect(0, 0, w, h);
    x.save();
    x.font = `800 ${h * 0.62}px Archivo, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = 'rgba(255, 255, 255, 0.028)';
    x.fillText('L&D', w / 2 + Math.sin(t / 4000) * 18, h * 0.46);
    x.restore();
    x.fillStyle = 'rgba(232, 72, 63, 0.16)';
    x.beginPath(); x.moveTo(w, h * 0.3); x.lineTo(w, h * 0.55); x.lineTo(w * 0.8, h); x.lineTo(w * 0.72, h); x.fill();
    for (const e of embers) {
      const y = ((e.y - t * 0.00004 * e.s) % 1 + 1) % 1;
      x.fillStyle = `rgba(255, ${70 + e.s * 90 | 0}, 50, ${0.8 * y * y})`;
      x.fillRect(e.x * w + Math.sin(t / 700 + e.s * 9) * 8, y * h, e.s * 2.4, e.s * 2.4);
    }
  };
  return {
    start() { if (!raf) raf = requestAnimationFrame(draw); },
    stop() { cancelAnimationFrame(raf); raf = 0; },
  };
}

const TIPS = [
  'Health creeps back after 8 seconds without damage.',
  'A medkit takes 3 seconds to use. Find cover first.',
  'Armour starts at zero. Look around for pickups.',
  'Only aim at people who are playing.',
];

// Patch notes, newest first.
function drawNotes(box) {
  box.replaceChildren(...NOTES.map((release, i) => {
    const panel = el('section', { className: 'panel' });
    panel.append(el('h2', { textContent: `v${release.version}` }), el('small', { textContent: `${release.date}${i ? '' : ' · this version'}` }));
    for (const [key, title] of [['added', 'New'], ['improved', 'Improved'], ['fixed', 'Fixed']]) {
      if (!release[key]) continue;
      const list = el('ul');
      list.append(...release[key].map(text => el('li', { textContent: text })));
      panel.append(el('h3', { textContent: title }), list);
    }
    return panel;
  }));
}

export function createMenu() {
  let operator = L.loadOperator(), loadout = L.loadLoadout(), tab = 'play', table = null, stand = null;
  const scene = backdrop($('backdrop'));

  // One 3D operator, shown on the play screen or inside the chosen card.
  function placeStand() {
    const home = tab === 'play' ? $('stage-play') : tab === 'operator' ? $('look').querySelector('.on') : null;
    if (!stand || !home) { stand?.run(false); return; }
    stand.move(home);
    stand.run(true);
  }
  function dressStand() {
    try {
      stand ??= operatorStand();
      stand.set(operator, loadout);
    } catch (e) {
      console.error('No 3D operator', e);   // the menu works without it
    }
    $('plate-name').textContent = L.LOOKS[operator.sex][operator.look];
    $('plate-gun').textContent = L.GUNS[loadout.gun].name;
    placeStand();
  }

  function drawOperator() {
    chips($('sex'), { male: 'Male', female: 'Female' }, operator.sex, sex => setOperator({ sex }));
    $('look').replaceChildren(...Object.entries(L.LOOKS[operator.sex]).map(([look, name], i) => {
      const card = el('button', { className: look === operator.look ? 'on' : '' });
      const portrait = el('span', { className: 'portrait' });
      createFace(portrait, { ...operator, look }).draw('idle', 100);
      card.append(el('i', { textContent: `0${i + 1}` }), el('b', { textContent: name }), portrait);
      card.addEventListener('click', () => setOperator({ look }));
      return card;
    }));
    chips($('skin'), Object.fromEntries(L.SKINS.map((_, i) => [i, ''])), operator.skin, i => setOperator({ skin: Number(i) }));
    [...$('skin').children].forEach((b, i) => { b.style.setProperty('--swatch', L.SKINS[i]); b.ariaLabel = `Skin tone ${i + 1}`; });
  }
  function setOperator(change) {
    operator = L.cleanOperator({ ...operator, ...change });
    L.save('operator', operator);
    drawOperator();
    dressStand();
  }

  function pick(key, value) {
    loadout = L.cleanLoadout({ ...loadout, [key]: value });
    L.save('loadout', loadout);
    drawLoadout();
    dressStand();
  }
  function drawLoadout() {
    const weapons = el('div', { id: 'pick-gun' });
    weapons.style.display = 'contents';
    chips(weapons, L.GUNS, loadout.gun, v => pick('gun', v));
    [...weapons.children].forEach((b, i) => b.append(el('span', { textContent: Object.values(L.GUNS)[i].blurb })));
    $('loadout-weapons').replaceChildren(el('h3', { textContent: 'Weapon' }), weapons);
    $('loadout-options').replaceChildren(...Object.entries(OPTION_TITLES).flatMap(([key, [title, options]]) => {
      const row = el('div', { className: 'chips', id: `pick-${key}` });
      chips(row, options, loadout[key], v => pick(key, v));
      return [el('h3', { textContent: title }), row];
    }));
    const g = L.gunStats(loadout);
    $('gun-name').textContent = g.name;
    $('gun-blurb').textContent = g.blurb;
    const bars = [['Damage', g.damage / 45, g.damage], ['Rounds/s', 150 / g.fireIntervalMs, (1000 / g.fireIntervalMs).toFixed(1)],
      ['Magazine', g.magazine / 33, g.magazine], ['Reload', 1200 / g.reloadMs, g.shellMs ? `${(g.shellMs / 1000).toFixed(2)}s/shell` : `${(g.reloadMs / 1000).toFixed(1)}s`]];
    if (!$('stats').children.length) $('stats').replaceChildren(...bars.flatMap(([name]) => {
      const bar = el('i');
      bar.append(el('b'));
      return [el('span', { textContent: name }), bar, el('u')];
    }));
    bars.forEach(([, v, text], i) => {
      $('stats').children[i * 3 + 1].firstChild.style.width = `${Math.min(1, v) * 100}%`;
      $('stats').children[i * 3 + 2].textContent = text;
    });
    table?.set(loadout);
  }

  function open(next) {
    tab = next;
    for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === tab);
    for (const name of ['play', 'guide', 'operator', 'loadout', 'setup', 'news']) $(`tab-${name}`).hidden = name !== tab;
    // The 3D preview only exists while it can be seen: phones have few graphics contexts.
    if (tab === 'loadout' && !table) {
      try { table = gunTurntable($('turntable').appendChild(el('canvas'))); } catch (e) { console.error(e); }
      table?.set(loadout);
    } else if (tab !== 'loadout') closeTable();
    placeStand();
  }
  function closeTable() {
    table?.stop();
    table = null;
    $('turntable').replaceChildren();
  }

  for (const b of $('tabs').children) b.addEventListener('click', () => open(b.dataset.tab));
  document.querySelector('[data-go=operator]').addEventListener('click', () => open('operator'));
  $('version').textContent = `v${VERSION}`;
  drawNotes($('tab-news'));
  drawOperator();
  drawLoadout();
  dressStand();
  scene.start();

  return {
    open,
    show() {
      $('menu').hidden = false; $('backdrop').hidden = false; scene.start(); dressStand(); open(tab);
    },
    hide() {
      $('tip').textContent = TIPS[Math.floor(Math.random() * TIPS.length)];
      $('menu').hidden = true; scene.stop(); closeTable();
      // Let go of the graphics memory while playing.
      stand?.dispose();
      stand = null;
    },
  };
}
