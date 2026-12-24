// The menu: tabs, operator creator, loadout and the moving backdrop.
import * as L from './loadout.js';
import * as C from './character.js';
import { BOARDS, best } from './scores.js';
import { topScores, forgetMe } from './net/leaderboard.js';
import { firebaseReady } from './net/firebase.js';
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
  let squad = C.loadSquad(), loadout = L.loadLoadout(), tab = 'play', table = null, stand = null;
  const scene = backdrop($('backdrop'));

  // One 3D operator, shown on the play screen or inside the chosen card.
  function placeStand() {
    const home = tab === 'play' ? $('stage-play') : tab === 'operator' ? $('look') : null;
    if (!stand || !home) { stand?.run(false); return; }
    stand.move(home, tab === 'operator');
    stand.run(true);
  }
  function dressStand() {
    try {
      stand ??= operatorStand();
      stand.set(squad.list[squad.active], loadout);
    } catch (e) {
      console.error('No 3D operator', e);   // the menu works without it
    }
    $('plate-name').textContent = squad.list[squad.active].name;
    $('plate-gun').textContent = L.GUNS[loadout.gun].name;
    placeStand();
  }

  // The creator: pick a section, then an item in it, then what to wear. One thing at a time.
  const SECTIONS = { Clothes: 'Outfit', Face: 'Face & hair', Skin: 'Scars & ink', Body: 'Body & name' };
  const partsOf = group => Object.entries(C.CATEGORIES).filter(([k, c]) => c.group === group && k !== 'hairColour');
  let group = 'Clothes', part = 'top';

  function button(text, on, click, extra) {
    const b = el('button', { textContent: text, className: on ? 'on' : '', ...extra });
    b.addEventListener('click', click);
    return b;
  }
  const row = (className, kids) => { const d = el('div', { className }); d.append(...kids); return d; };
  const heading = text => el('h3', { textContent: text });
  // A large button with a second line saying what is in it now.
  function card(title, detail, on, click) {
    const b = button('', on, click);
    b.append(el('b', { textContent: title }), el('small', { textContent: detail }));
    return b;
  }
  function swatches(map, current, pickIt) {
    return row('chips swatches', Object.entries(map).map(([key, [name, css]]) => {
      const b = button('', key === String(current), () => pickIt(key), { title: name, ariaLabel: name });
      b.style.setProperty('--swatch', css);
      return b;
    }));
  }
  const clothCss = c => c.spots ? `radial-gradient(circle at 30% 35%, ${c.spots[0]} 22%, transparent 24%), radial-gradient(circle at 70% 65%, ${c.spots[2]} 26%, transparent 28%), radial-gradient(circle at 75% 20%, ${c.spots[1]} 18%, transparent 20%), ${c.base}` : c.base;
  const named = map => Object.fromEntries(Object.entries(map).map(([k, css]) => [k, [k, css]]));

  function drawOperator() {
    const who = squad.list[squad.active];
    $('squad-slots').replaceChildren(el('span', { textContent: 'Character' }),
      ...squad.list.map((c, i) => button(c.name, i === squad.active, () => { squad.active = i; changed(); })),
      ...(squad.list.length < C.SLOTS ? [button('+ New', false, () => {
        squad.list.push(C.cleanCharacter({ ...who, name: `Operator ${squad.list.length + 1}` }));
        squad.active = squad.list.length - 1;
        changed();
      })] : []));
    $('groups').replaceChildren(...Object.entries(SECTIONS).map(([g, title]) => button(title, g === group, () => {
      group = g;
      part = partsOf(g)[0]?.[0] ?? part;
      drawOperator();
      $('parts').parentNode.scrollTop = 0;
    })));

    const rows = [];
    if (group === 'Body') {
      const name = el('input', { id: 'char-name', maxLength: 16, value: who.name, autocomplete: 'off', ariaLabel: 'Character name' });
      name.addEventListener('change', () => setOperator({ name: name.value }));
      rows.push(heading('Name'), name,
        heading('Body'), row('chips options', [['male', 'Male'], ['female', 'Female']].map(([v, t]) => button(t, who.sex === v, () => setOperator({ sex: v })))),
        heading('Skin tone'), swatches(Object.fromEntries(C.SKINS.map((c, i) => [i, [`Skin tone ${i + 1}`, c]])), who.skin, i => setOperator({ skin: Number(i) })));
      if (squad.list.length > 1) rows.push(button('Delete this character', false, () => {
        if (!confirm(`Delete ${who.name}?`)) return;
        squad.list.splice(squad.active, 1);
        squad.active = 0;
        changed();
      }, { className: 'quiet' }));
    } else {
      if (group === 'Clothes') {
        const wearing = outfit => Object.entries(outfit).every(([k, v]) => who[k] === v);
        rows.push(heading('Whole outfit · one tap changes everything'),
          row('cards outfits', Object.entries(C.STYLES).map(([k, t]) => card(t, wearing(C.OUTFITS[k]) ? 'Wearing' : 'Wear all', wearing(C.OUTFITS[k]), () => setOperator(C.OUTFITS[k])))),
          heading('Or change one item'));
      }
      rows.push(row('cards parts', partsOf(group).map(([k, c]) => card(c.name, c.options[who[k]].name, k === part, () => {
        part = k;
        drawOperator();
        // The choices open below; bring them into view on a short screen.
        $('parts').querySelector('.chooser').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }))));
      const cat = C.CATEGORIES[part];
      const chooser = [heading(`Choose ${cat.name.toLowerCase()}`),
        row('chips options', Object.entries(cat.options).map(([k, o]) => button(o.name, who[part] === k, () => setOperator({ [part]: k }))))];
      if (cat.colour) chooser.push(heading(`${cat.name} colour`), swatches(Object.fromEntries(Object.entries(C.COLOURS).map(([k, c]) => [k, [c.name, clothCss(c)]])), who[cat.colour], k => setOperator({ [cat.colour]: k })));
      if (part === 'eyes') chooser.push(swatches(named(C.EYE_COLOURS), who.eyes, k => setOperator({ eyes: k })));
      if (part === 'hair' || part === 'beard') chooser.push(heading('Hair colour'), swatches(named(C.HAIR_COLOURS), who.hairColour, k => setOperator({ hairColour: k })));
      rows.push(row('chooser', chooser));
    }
    $('parts').replaceChildren(...rows);
    createFace($('portrait'), who).draw('idle', 100);
  }
  function changed() {
    squad = C.cleanSquad(squad);
    C.saveSquad(squad);
    drawOperator();
    dressStand();
  }
  function setOperator(change) {
    squad.list[squad.active] = C.cleanCharacter({ ...squad.list[squad.active], ...change });
    changed();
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

  // Your own bests from this phone, and the public boards.
  let boardShown = 'bugs', asked = 0;
  async function drawScores() {
    const mine = [...Object.entries(BOARDS).map(([k, b]) => [b.name, best(k)]), ['Hunting (points)', best('hunt')]];
    $('my-bests').replaceChildren(...mine.map(([title, score]) => el('li', { textContent: `${title}: ${score || '-'}` })));
    $('board-pick').replaceChildren(...Object.entries(BOARDS).map(([k, b]) => {
      const pickBoard = el('button', { textContent: b.name, className: k === boardShown ? 'on' : '' });
      pickBoard.addEventListener('click', () => { boardShown = k; drawScores(); });
      return pickBoard;
    }));
    $('top').replaceChildren();
    if (!firebaseReady()) { $('board-note').textContent = 'The online board is not set up.'; return; }
    const mineAsk = ++asked;
    $('board-note').textContent = 'Loading…';
    try {
      const top = await topScores(boardShown);
      if (mineAsk !== asked) return;
      $('board-note').textContent = top.length ? '' : 'No scores yet. Be the first.';
      $('top').replaceChildren(...top.map((entry, i) => {
        const line = el('li', { className: entry.mine ? 'mine' : '' });
        line.append(el('i', { textContent: i + 1 }), el('span', { textContent: entry.name }), el('b', { textContent: entry.score }));
        return line;
      }));
    } catch (e) {
      console.error(e);
      if (mineAsk === asked) $('board-note').textContent = 'Could not load the leaderboard. Check your internet connection.';
    }
  }

  $('forget').addEventListener('click', async () => {
    if (!firebaseReady() || !confirm('Remove your name and scores from the public leaderboard?')) return;
    localStorage.setItem('share', '0');
    $('forget-note').textContent = 'Deleting…';
    try {
      await forgetMe();
      $('forget-note').textContent = 'Done. Your online data is deleted. Bests on this phone are kept.';
      drawScores();
    } catch (e) {
      console.error(e);
      $('forget-note').textContent = 'Could not delete it. Check your internet, or ask us using the contact on the legal page.';
    }
  });
  // Nobody plays until they have seen the safety rules and terms once.
  $('terms').hidden = localStorage.getItem('terms') === '1';
  $('menu').inert = !$('terms').hidden;
  $('terms-accept').addEventListener('click', () => {
    localStorage.setItem('terms', '1');
    $('terms').hidden = true;
    $('menu').inert = false;
  });

  function open(next) {
    tab = next;
    for (const b of $('tabs').children) b.classList.toggle('on', b.dataset.tab === tab);
    for (const name of ['play', 'guide', 'operator', 'scores', 'loadout', 'setup', 'news']) $(`tab-${name}`).hidden = name !== tab;
    // The 3D preview only exists while it can be seen: phones have few graphics contexts.
    if (tab === 'loadout' && !table) {
      try { table = gunTurntable($('turntable').appendChild(el('canvas'))); } catch (e) { console.error(e); }
      table?.set(loadout);
    } else if (tab !== 'loadout') closeTable();
    if (tab === 'scores') drawScores();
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
