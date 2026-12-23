import { CONFIG } from './config.js';
import * as R from './rules.js';
import { targetsFor, freshHit, freshFor, isHit } from './targeting.js';
import { average } from './colour.js';
import { startCamera, stopCamera, cameraLive } from './camera.js';
import { createBackgroundDetector } from './detect-client.js';
import { createBugMode } from './bugmode.js';
import { createLobby } from './lobby.js';
import { createDroneMode } from './dronemode.js';
import { waveFor } from './drones.js';
import { motion } from './motion.js';
import { createMood, downLine } from './mood.js';
import { createFace } from './face.js';
import { createArmor, CARD_TEXT } from './armor.js';
import { createColourMode } from './colourmode.js';
import { createNavHud } from './navhud.js';
import { geo, offset } from './geo.js';
import { between } from './nav.js';
import { drawQR } from './qr.js';
import { sounds, unlockSound } from './sound.js';
import { createMusic } from './music.js';
import { registerUpdates } from './update.js';
import { offerInstall } from './install.js';
import { gunStats, loadLoadout } from './loadout.js';
import { loadCharacter } from './character.js';
import { createViewmodel } from './viewmodel.js';
import { createMenu } from './menu.js';
import { BOARDS, createBag, best, record } from './scores.js';
import { postScore } from './net/leaderboard.js';
import { firebaseReady } from './net/firebase.js';

const $ = id => document.getElementById(id);
const video = $('video');
const bugMode = createBugMode($('bugs'), $('arrow'));
const droneMode = createDroneMode($('bugs'), $('arrow'));
const armor = createArmor($('vest'), $('vest-arrow'));
const colourMode = createColourMode($('colour-tool'), $('colour-list'), $('colour-scan'), $('colour-clear'), $('colour-note'));
const navHud = createNavHud($('compass'), $('radar'));
const face = createFace($('face'), loadCharacter());
const viewmodel = createViewmodel();
const menu = createMenu();
let mood = createMood(0), downed = 0;
const modeButtons = ['solo', 'hunt', 'bugs-start', 'drones', 'colour-test'].map($);
const setBusy = busy => modeButtons.forEach(b => { b.disabled = busy; });
let detector, player, running = false, firing = false, wakeLock;
let aimHeld = false;
let lastDownLine = '';
let bag = createBag(), lastSolo = 'drones', toPost = null;
let buddyHeal = null, played = 0;   // ms of drone game actually played
let passes = [], pass = 0, lastDetect = 0, lastFrame = 0, restarting = false, detecting = false, lookTook = 0;
let mode = 'solo', hits = 0, match = null, loading = null, runId = 0, rafId = 0;

const isPortrait = () => innerHeight > innerWidth;
// Two-player games, the ones with drones, and the ones that need the person detector.
const isSquad = () => mode === 'ffa' || mode === 'teams';
const inMatch = () => mode === 'duel' || mode === 'coop' || isSquad();
let scanning = null;   // { name, sigs, done, until }
const hasDrones = () => mode === 'drones' || mode === 'coop';
const usesDetector = () => mode !== 'bugs' && mode !== 'drones';

async function keepAwake() {
  if (wakeLock && !wakeLock.released) return;
  wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
}

function release() {
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}

function loadDetector() {
  loading ??= createBackgroundDetector().then(d => { detector = d; registerWorker(); }, e => {
    loading = null;
    console.error(e);
    throw new Error(e?.message || 'Could not load the person detector. Check your connection and try again.');
  });
  return loading;
}

function enterFullscreen() {
  unlockSound();
  motion.start();
  document.documentElement.requestFullscreen?.()
    .then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  keepAwake();
}

// One tap: full screen and sound must be asked for inside the tap itself,
// then everything else can take its time behind the loading screen.
async function choose(chosen) {
  mode = chosen;
  const status = $('status');
  status.textContent = '';
  setBusy(true);
  enterFullscreen();
  menu.hide();
  $('loading').hidden = false;
  try {
    if (usesDetector()) await loadDetector();
    await new Promise(resolve => setTimeout(resolve, 30));   // let the loading screen paint
    await play();
  } catch (e) {
    console.error(e);
    release();
    menu.show();
    status.textContent = e.message;
  }
  $('loading').hidden = true;
  setBusy(false);
}

async function play() {
  const status = $('status');
  hits = 0;
  bag = createBag();
  $('score').textContent = '';
  passes = [];
  const run = ++runId;
  cancelAnimationFrame(rafId);
  if (inMatch()) keepAwake(); else enterFullscreen();
  // Also before any await, for the same reason as full screen.
  menu.hide();
  $('game').hidden = false;
  try {
    await startCamera(video, restartCamera);
    // The player left, or the match ended, while the camera was opening.
    if (run !== runId) { if ($('game').hidden) stopCamera(video); return; }
  } catch (e) {
    console.error(e);
    if (run !== runId) return;
    quit();
    if (inMatch()) { match = null; lobby.leave(); }
    status.textContent = e.message;
    return;
  }
  // In a duel the match owns the player, so hits from the other phone land on it.
  player = inMatch() ? match.player : R.createPlayer(performance.now(), gunStats(loadLoadout()));
  face.set(loadCharacter());
  $('callsign-hud').textContent = localStorage.getItem('name') || 'Player';
  $('gun-hud').textContent = player.gun.name;
  viewmodel.prepare();
  $('gun').classList.toggle('shells', !!player.gun.shellMs);
  lastFrame = performance.now();
  running = true;
  mood = createMood(performance.now());
  downed = match?.other?.downs ?? 0;
  buddyHeal = null;
  played = 0;
  if (mode === 'colour') colourMode.start();
  $('scan-tool').hidden = mode !== 'scan';
  $('feed').textContent = '';
  if (inMatch() && $('gps').checked) geo.start(gpsFailed);
  if (inMatch()) armor.start(performance.now(), match.cards);
  else if (mode === 'solo' || mode === 'drones') armor.start(performance.now(), $('cards').checked);
  rafId = requestAnimationFrame(frame);
  if (mode === 'bugs' || hasDrones()) setTimeout(() => {
    if (running && run === runId && !motion.angles()) $('info').textContent = 'No motion data. This mode needs a motion sensor and motion access allowed.';
  }, 2500);
}

function quit(showMenu = true) {
  bugMode.stop();
  droneMode.stop();
  colourMode.stop();
  navHud.stop();
  geo.stop();
  buddyHeal = null;
  $('buddy').hidden = true;
  armor.stop();
  $('info').textContent = '';
  runId += 1;
  running = false;
  firing = false;
  aimHeld = false;
  viewmodel.aim(false);
  stopCamera(video);
  // A two-player game goes back to its room, which must stay awake.
  if (!inMatch()) release();
  $('game').hidden = true;
  if (!inMatch() && showMenu) menu.show();
}

const lobby = createLobby({
  menu,
  loadDetector,
  enterFullscreen,
  keepAwake,
  release,
  prepare: () => viewmodel.prepare(),
  // A scan still open when the host starts is dropped.
  startMatch(m) { if (scanning) { const { done } = scanning; scanning = null; done(null); } match = m; mode = m.mode; play(); },
  scanShirt,
  feed(line) { $('feed').textContent = line; clearTimeout($('feed').timer); $('feed').timer = setTimeout(() => { $('feed').textContent = ''; }, 4000); },
  endMatch() { quit(); match = null; },
  // Co-op goes on the board under your own name, with the drones the two of you destroyed.
  coopOver(score) { showBest('coop', score, 'result'); },
  damaged() { navHud.ping(match.hitFrom, performance.now()); damaged(); },
  healed() { mood.on('medkit', performance.now()); sounds.armor(); },
});

async function restartCamera() {
  if (!running || document.hidden || restarting) return;
  restarting = true;
  try {
    await startCamera(video, restartCamera);
    if (!running) stopCamera(video);
  } catch (e) {
    $('info').textContent = e.message;
  }
  restarting = false;
}

// If the GPU dies (common after backgrounding), rebuild once on the CPU.
let rebuilt = false;
function detectorFailed(e) {
  console.error(e);
  passes = [];
  detector?.close();
  detector = null;
  if (rebuilt) { $('info').textContent = 'Person detector failed. Quit and reload the game.'; return; }
  rebuilt = true;
  createBackgroundDetector({ cpuOnly: true }).then(d => { detector = d; }, detectorFailed);
}

function damaged() {
  mood.on('hurt', performance.now());
  flash('hurt', 300);
  navigator.vibrate?.(120);
}

// Solo drone defence is over: down, or five minutes survived.
function finishDrones(won) {
  finishSolo('drones', won ? 'You held out!' : 'The drones got you', `Wave ${waveFor(hits).wave} · ${hits} drones destroyed`, hits);
}

function finishSolo(board, title, line, score) {
  lastSolo = board;
  quit(false);
  $('solo-title').textContent = title;
  $('solo-score').textContent = line;
  showBest(board, score, 'solo');
  $('solo-results').hidden = false;
}

// The result screen: was it a best, and should it go on the public board?
function showBest(board, score, where) {
  const top = record(board, score);
  $(`${where}-best`).textContent = top ? `New best: ${score}!` : `Your best: ${best(board)}`;
  toPost = { board, where };
  const online = firebaseReady();
  $(`${where}-share-row`).hidden = !online;
  $(`${where}-share`).checked = localStorage.getItem('share') === '1';
  $(`${where}-posted`).textContent = '';
  if (online && $(`${where}-share`).checked) post();
}
async function post() {
  const { board, where } = toPost, note = $(`${where}-posted`);
  const name = localStorage.getItem('name') || $('name').value;
  if (!best(board)) return;
  note.textContent = 'Posting…';
  try {
    note.textContent = await postScore(board, name, best(board)) ? `Your best is on the ${BOARDS[board].name} board.` : 'The board already has your best.';
  } catch (e) {
    console.error(e);
    note.textContent = 'Could not post it. It is saved on this phone and goes up after your next round.';
  }
}
for (const where of ['solo', 'result']) $(`${where}-share`).addEventListener('change', e => {
  localStorage.setItem('share', e.target.checked ? '1' : '0');
  if (e.target.checked) post(); else $(`${where}-posted`).textContent = '';
});

const teamKills = () => mode === 'coop' ? match.me.kills + (match.other?.kills ?? 0) : hits;

function flash(id, ms = 150) {
  const el = $(id);
  el.classList.add('on');
  clearTimeout(el.timer);
  el.timer = setTimeout(() => el.classList.remove('on'), ms);
}

function reload(now) {
  if (!R.startReload(player, now)) return;
  const { id, shellMs, magazine } = player.gun, shells = shellMs ? magazine - player.ammo : 0;
  const style = $('gun').style;
  style.setProperty('--reload', `${player.reloadMs}ms`);
  style.setProperty('--shell', `${shellMs ?? 0}ms`);
  style.setProperty('--shells', shells);
  sounds.reload(id, player.reloadMs, shells, shellMs);
  mood.on('action', now);
}

function shoot(now) {
  if (mode === 'scan') return;
  if (!R.tryFire(player, now)) {
    if (!player.downUntil && player.ammo === 0) reload(now);
    return;
  }
  sounds.shot(player.gun.id);
  if (inMatch()) match.fired(now);
  $('gun').classList.remove('recoil');
  void $('gun').getBoundingClientRect();
  $('gun').classList.add('recoil');
  flash('muzzle', 60);
  if (hasDrones()) return shootDrone(now);
  if (isSquad()) return shootSquad(now);
  const box = mode === 'bugs' ? null : aim(now);
  // In the colour test a shot only counts when the shirt is recognised.
  const target = mode === 'bugs' ? bugMode.shoot(now) : mode === 'colour' ? box && colourMode.who(box) : box?.label;
  if (target) {
    mood.on('hit', now);
    // In these modes one shot is a kill; in a duel it is when the friend goes down.
    if (mode === 'hunt' || mode === 'bugs') mood.on('kill', now);
    if (mode === 'duel') match.shootOther(motion.compass());
    if (mode === 'bugs') hits += 1;
    if (mode === 'hunt') {
      const points = bag.hit(target, now);
      if (points) {
        const top = record('hunt', bag.total);
        $('score').textContent = `${target.toUpperCase()} +${points} · ${bag.total} pts${top ? ' · new best!' : ` · best ${best('hunt')}`}`;
      } else $('score').textContent = `${target.toUpperCase()} already counted · ${bag.total} pts`;
    }
    if (mode === 'colour') $('score').textContent = `Hit ${target}`;
    sounds.hit();
    flash('hitmark');
    navigator.vibrate?.(40);
  } else {
    if (mode === 'colour') $('score').textContent = '';
    mood.on('miss', now);
  }
}

// A shot counts only when the shirt under the crosshair is clearly one player's.
function shootSquad(now) {
  const box = aim(now), who = box && match.target(box.colour);
  if (!who || who.friend) {
    $('score').textContent = who ? `${who.name} is on your team` : box ? 'Not sure who that is' : '';
    mood.on('miss', now);
    return;
  }
  match.hit(who.id, motion.compass());
  $('score').textContent = `Hit ${who.name}`;
  mood.on('hit', now);
  sounds.hit();
  flash('hitmark');
  navigator.vibrate?.(40);
}

// Reading a friend's shirt from the room screen: a few good looks, averaged.
function scanShirt(name) {
  return new Promise(done => {
    endScan(null);
    scanning = { name, sigs: [], done };
    $('scan-text').textContent = `Aim at ${name}’s chest`;
    mode = 'scan';
    loadDetector().then(play).then(() => {
      if (!running) endScan(null);
      else if (scanning) scanning.until = performance.now() + 20000;
    })
      .catch(e => { console.error(e); endScan(null); });
  });
}
function scanLook({ boxes, size }) {
  const sig = isHit(boxes, size)?.colour;
  if (!scanning || !sig) return;
  scanning.sigs.push(sig);
  $('scan-text').textContent = `Hold on ${scanning.name}… ${scanning.sigs.length}/4`;
  if (scanning.sigs.length >= 4) endScan(average(scanning.sigs));
}
function endScan(sig) {
  if (!scanning) return;
  const { done } = scanning;
  scanning = null;
  if (mode === 'scan') quit(false);
  keepAwake();
  done(sig);
}

function shootDrone(now) {
  const result = droneMode.shoot(player.gun.damage);
  if (!result) { mood.on('miss', now); return; }
  mood.on('hit', now);
  if (result === 'kill') {
    mood.on('kill', now);
    if (mode === 'coop') match.addKill(); else hits += 1;
  }
  sounds.hit();
  flash('hitmark');
  navigator.vibrate?.(40);
}

// Co-op: hold the medkit button with the crosshair on your friend.
function pressMedkit(now) {
  const free = !player.downUntil && !player.reloadUntil && !player.medkitUntil && player.medkits > 0;
  if (mode === 'coop' && free && match.other && aim(now)) {
    buddyHeal = { start: now, seen: now };
    mood.on('action', now);
  } else if (R.startMedkit(player, now)) mood.on('action', now);
}

function stepBuddyHeal(now) {
  if (!buddyHeal) return;
  if (aim(now)) buddyHeal.seen = now;
  if (player.downUntil || !match.other || now - buddyHeal.seen > CONFIG.teamHealGapMs) buddyHeal = null;
  else if (now - buddyHeal.start >= CONFIG.medkitMs) {
    buddyHeal = null;
    player.medkits -= 1;
    match.healOther();
    mood.on('medkit', now);
  }
}

// Animals can be small (birds), so hunting accepts most of the box.
const aim = now => freshHit(passes, now, freshFor(CONFIG.detectMaxAgeMs, lookTook), mode === 'hunt' ? Math.min(0.1, player.gun.edge) : player.gun.edge);

// One look at the camera picture. The answer comes back later; the screen keeps moving.
async function look(now) {
  const run = runId, using = detector;
  detecting = true;
  lastDetect = now;
  try {
    // Take turns: normal view, then zoomed in on the crosshair for distant targets.
    pass = (pass + 1) % CONFIG.detectZooms.length;
    const slot = pass;
    const result = await using.detect(video, isPortrait(), CONFIG.detectZooms[slot], mode === 'colour' || mode === 'scan' || isSquad());
    // The game was left, or changed, while this was being worked out.
    if (run !== runId || !running) return;
    result.boxes = targetsFor(mode, result.boxes, CONFIG.personScore);
    // Stamp on arrival: on a slow phone the pass itself must not make the result stale.
    result.at = performance.now();
    lookTook = result.at - now;
    passes[slot] = result;
    if (mode === 'colour') colourMode.look(result, result.at);
    if (mode === 'scan') scanLook(result);
    if ($('testinfo').checked) {
      const seen = Math.max(...passes.map(p => p?.boxes.length ?? 0));
      $('info').textContent = `${mode === 'hunt' ? 'animals' : 'people'}: ${seen} · aim: ${aim(result.at) ? 'ON TARGET' : '-'} · detect ${Math.round(result.at - now)} ms`;
    }
  } catch (e) {
    // A look that was cut off by leaving the game is not a broken detector.
    if (run === runId && using === detector) detectorFailed(e);
  } finally {
    detecting = false;
  }
}

function frame(now) {
  if (!running) return;
  // Booked first, so an error further down cannot freeze the game.
  rafId = requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  if (scanning?.until && now > scanning.until) return endScan(null);
  const medkits = player.medkits;
  R.tick(player, now, dt);
  if (player.medkits < medkits) mood.on('medkit', now);
  const took = armor.update({ now, wanted: !player.downUntil && player.armor < CONFIG.armorMax, video,
    portrait: isPortrait(), width: $('hud').clientWidth, height: $('hud').clientHeight });
  if (took) { R.addArmor(player, CONFIG.pickupArmor); sounds.armor(); mood.on('armor', now); }
  if (mode === 'duel' && (match.other?.downs ?? 0) > downed) { downed = match.other.downs; mood.on('kill', now); }
  if (isSquad()) {
    const mine = match.standings().find(s => s.id === match.me.id).scored;
    if (mine > downed) { downed = mine; mood.on('kill', now); }
  }
  if (inMatch()) {
    const quiet = match.silentFor(now);
    if (quiet) $('info').textContent = `Waiting for ${isSquad() ? 'the others' : match.other?.name ?? 'your friend'}… ${quiet} s`;
    else if ($('info').textContent.startsWith('Waiting for')) $('info').textContent = '';
  }

  if (usesDetector() && detector && !detecting && now - lastDetect >= CONFIG.detectIntervalMs && video.readyState >= 2) look(now);
  if (mode === 'bugs') {
    bugMode.update(now, isPortrait(), $('hud').clientWidth, $('hud').clientHeight);
    // A timed round, so scores can be compared. No clock without a motion sensor: there are no bugs.
    if (motion.angles()) played += dt * 1000;
    const left = Math.max(0, Math.ceil((CONFIG.bugRoundMs - played) / 1000));
    $('score').textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} · ${hits} bugs · best ${best('bugs')}`;
    if (!left) return finishSolo('bugs', 'Time!', `${hits} bugs swatted`, hits);
  }
  if (hasDrones()) {
    played += dt * 1000;
    if (player.downUntil) droneMode.stop();
    else {
      const damage = droneMode.update(played, dt, waveFor(teamKills()).wave, isPortrait(), $('hud').clientWidth, $('hud').clientHeight);
      if (damage && mode === 'coop') match.hurt(damage, now);
      else if (damage) { R.applyDamage(player, damage, now); damaged(); }
    }
    // Hurting the player can end a co-op game there and then.
    if (!running) return;
    if (mode === 'drones' && (player.downUntil || played >= CONFIG.matchMs)) return finishDrones(!player.downUntil);
  }
  stepBuddyHeal(now);
  // A slow sensor may start after the warning was shown.
  if (motion.angles() && $('info').textContent.startsWith('No motion')) $('info').textContent = '';
  if (firing && !buddyHeal) shoot(now);
  const radar = hasDrones() || mode === 'bugs' || mode === 'duel' || isSquad();
  const heading = motion.compass();
  const blips = hasDrones() ? droneMode.blips() : mode === 'bugs' ? bugMode.blips(now) : [];
  let note = '';
  if (inMatch() && $('gps').checked) {
    const mine = geo.fix();
    note = !mine ? 'GPS…' : `GPS ±${Math.round(mine.accuracy)} m`;
    const others = isSquad() ? [...match.players.values()] : match.other ? [match.other] : [];
    for (const other of others) {
      const friend = mode === 'coop' || (mode === 'teams' && other.team === match.me.team);
      // A teammate is always shown; an opponent only just after firing.
      if (!mine || heading == null || !other.pos || !(friend || now < other.seenUntil)) continue;
      const { distance, bearing } = offset(mine.pos, other.pos);
      blips.push({ angle: between(heading, bearing), range: distance / CONFIG.radarMetres, friend });
    }
  }
  navHud.draw(now, heading, radar, blips, note);
  render(now);
}

function render(now) {
  $('health').textContent = Math.ceil(player.health);
  $('armor').textContent = player.armor;
  $('healthbar').style.width = `${player.health}%`;
  $('armorbar').style.width = `${player.armor}%`;
  $('medkits').textContent = player.medkits;
  $('ammo').textContent = player.reloadUntil && !player.gun.shellMs ? '…' : player.ammo;
  $('gun').classList.toggle('reloading', !!player.reloadUntil);
  // A reload or going down drops the gun from your eye.
  viewmodel.aim(aimHeld && !player.reloadUntil && !player.downUntil);
  const healing = buddyHeal ? (now - buddyHeal.start) / CONFIG.medkitMs
    : player.medkitUntil ? 1 - (player.medkitUntil - now) / CONFIG.medkitMs : 0;
  $('medkit').style.setProperty('--progress', `${healing * 100}%`);
  face.draw(mood.pick(now, { health: player.health, down: !!player.downUntil, reloading: !!player.reloadUntil, healing: !!player.medkitUntil || !!buddyHeal }), player.health);
  // A new line each time we go down, kept while the countdown runs.
  if (player.downUntil && $('down').hidden) lastDownLine = downLine(lastDownLine);
  $('down').hidden = !player.downUntil;
  if (player.downUntil) $('down').textContent = `${lastDownLine}\n${Math.ceil((player.downUntil - now) / 1000)}`;
  if (hasDrones()) {
    const { wave, into, need } = waveFor(teamKills());
    $('score').textContent = `Wave ${wave} · ${into}/${need}`;
  }
  const friend = mode === 'coop' ? match.other : null;
  $('buddy').hidden = !friend && !isSquad();
  if (isSquad()) {
    $('buddy').classList.remove('down');
    const table = match.standings(), mine = table.find(s => s.id === match.me.id), [red, blue] = match.teamScores();
    $('buddy').textContent = mode === 'teams' ? `Red ${red} · ${blue} Blue (you: ${mine.team ? 'Blue' : 'Red'})`
      : `You ${mine.scored} · top ${table[0].name} ${table[0].scored}`;
  }
  if (friend) {
    $('buddy').classList.toggle('down', !!friend.down);
    $('buddy').textContent = buddyHeal ? `Healing ${friend.name}… keep your crosshair on them`
      : friend.down ? `${friend.name} is down: aim at them and hold the medkit`
      : `${friend.name} ♥ ${Math.ceil(friend.health ?? 100)}`;
  }
}

function hold(id, onDown, onUp) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); onDown(); });
  if (onUp) for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, onUp);
}

hold('fire', () => { if (!running) return; unlockSound(); firing = true; if (!buddyHeal) shoot(performance.now()); }, () => { firing = false; unlockSound(); });
hold('aim', () => { if (running) aimHeld = true; }, () => { aimHeld = false; });
hold('reload', () => { if (!running) return; unlockSound(); reload(performance.now()); });
hold('medkit', () => { if (!running) return; unlockSound(); pressMedkit(performance.now()); }, () => { buddyHeal = null; });
$('solo').addEventListener('click', () => choose('solo'));
$('hunt').addEventListener('click', () => choose('hunt'));
$('bugs-start').addEventListener('click', () => choose('bugs'));
$('drones').addEventListener('click', () => choose('drones'));
$('colour-test').addEventListener('click', () => choose('colour'));
$('solo-again').addEventListener('click', () => { $('solo-results').hidden = true; choose(lastSolo); });
$('solo-leave').addEventListener('click', () => { $('solo-results').hidden = true; menu.show(); });
// Leaving a duel also leaves the room.
$('show-card').addEventListener('click', () => {
  drawQR($('card-qr'), CARD_TEXT, 24);
  $('card-save').href = $('card-qr').toDataURL();
  menu.hide();
  $('card').hidden = false;
});
$('card-close').addEventListener('click', () => { $('card').hidden = true; menu.show(); });
function gpsFailed(e) {
  if (e.code !== 1) return;   // no signal yet is normal; refusal is not
  $('gps').checked = false;
  localStorage.setItem('gps', '0');
  geo.stop();
  $('status').textContent = $('info').textContent = 'Location was refused, so the GPS radar is off.';
}
// Asked for when it is switched on, so the question never pops up mid-match.
$('gps').checked = localStorage.getItem('gps') === '1';
$('gps').addEventListener('change', () => {
  localStorage.setItem('gps', $('gps').checked ? '1' : '0');
  if ($('gps').checked) geo.allow(gpsFailed);
});
$('cards').checked = localStorage.getItem('cards') === '1';
$('cards').addEventListener('change', () => localStorage.setItem('cards', $('cards').checked ? '1' : '0'));
$('scan-cancel').addEventListener('click', () => endScan(null));
$('quit').addEventListener('click', () => { if (scanning) return endScan(null); if (inMatch()) { quit(); match = null; lobby.leave(); } else quit(); });
$('testinfo').addEventListener('change', () => { $('info').textContent = ''; });
document.addEventListener('contextmenu', e => e.preventDefault());

// Coming back from the lock screen or another app: the camera and wake lock may be gone.
document.addEventListener('visibilitychange', () => {
  firing = false;
  if (document.hidden) return;
  if (running || $('solo').disabled || !$('lobby').hidden || !$('results').hidden) keepAwake();
  if (!running) return;
  video.play().catch(() => {});
  // iPhone can leave the track muted for a moment; give it a second before reopening.
  setTimeout(() => { if (!cameraLive(video)) restartCamera(); }, 1000);
});

// Registered after the detector has loaded on a first visit, so it is not downloaded twice.
let registered = false;
function registerWorker() {
  if (registered) return;
  registered = true;
  registerUpdates(install => {
    $('update').hidden = false;
    $('install').onclick = () => { $('install').disabled = true; $('install').textContent = 'Installing…'; install(); };
  });
}
if (navigator.serviceWorker?.controller) registerWorker();
// Fetched while the menu is being read, so the first tap on a mode starts quickly.
loadDetector().catch(e => { $('status').textContent = e.message; });

// Menu music and clicks. Browsers only allow sound after the first tap.
const music = createMusic();
const syncMusic = () => music.set($('music').checked && $('game').hidden && $('loading').hidden && !document.hidden);
$('music').checked = localStorage.getItem('music') !== '0';
$('music').addEventListener('change', () => { localStorage.setItem('music', $('music').checked ? '1' : '0'); syncMusic(); });
document.addEventListener('pointerdown', () => { unlockSound(); syncMusic(); }, true);
document.addEventListener('click', e => {
  if (!e.target.closest?.('button') || e.target.closest('#game')) return;
  unlockSound();
  sounds.click();
}, true);
document.addEventListener('visibilitychange', syncMusic);
// The music stops while playing and comes back with the menu, lobby or results.
const watch = new MutationObserver(syncMusic);
for (const id of ['game', 'loading']) watch.observe($(id), { attributes: true, attributeFilter: ['hidden'] });
// Play it straight away where the browser lets us (the installed app on Android);
// elsewhere it is queued and starts at the first tap.
unlockSound();
syncMusic();
offerInstall($('install-app'), () => { menu.open('guide'); $('guide-install').scrollIntoView(); });
