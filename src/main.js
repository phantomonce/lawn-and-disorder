import { CONFIG } from './config.js';
import * as R from './rules.js';
import { targetsFor, freshHit } from './targeting.js';
import { startCamera, stopCamera, cameraLive } from './camera.js';
import { createDetector } from './detector.js';
import { createBugMode } from './bugmode.js';
import { createLobby } from './lobby.js';
import { motion } from './motion.js';
import { createMood } from './mood.js';
import { createFace } from './face.js';
import { createArmor, CARD_TEXT } from './armor.js';
import { drawQR } from './qr.js';
import { sounds, unlockSound } from './sound.js';
import { gunStats, loadLoadout, loadOperator } from './loadout.js';
import { createViewmodel } from './viewmodel.js';
import { createMenu } from './menu.js';

const $ = id => document.getElementById(id);
const video = $('video');
const bugMode = createBugMode($('bugs'), $('arrow'));
const armor = createArmor($('vest'), $('vest-arrow'));
const face = createFace($('face'), loadOperator());
const viewmodel = createViewmodel();
const menu = createMenu();
const SHOT_PITCH = { carbine: 1, smg: 1.2, marksman: 0.82, shotgun: 0.68 };
let mood = createMood(0), downed = 0;
const modeButtons = ['solo', 'hunt', 'bugs-start'].map($);
const setBusy = busy => modeButtons.forEach(b => { b.disabled = busy; });
let detector, player, running = false, firing = false, wakeLock;
let passes = [], pass = 0, lastDetect = 0, lastFrame = 0, restarting = false;
let mode = 'solo', hits = 0, match = null, loading = null, runId = 0, rafId = 0;

const isPortrait = () => innerHeight > innerWidth;

async function keepAwake() {
  if (wakeLock && !wakeLock.released) return;
  wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
}

function release() {
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}

function loadDetector() {
  loading ??= createDetector().then(d => { detector = d; registerWorker(); }, e => {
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
    if (mode !== 'bugs') await loadDetector();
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
  $('score').textContent = '';
  passes = [];
  const run = ++runId;
  cancelAnimationFrame(rafId);
  if (mode === 'duel') keepAwake(); else enterFullscreen();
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
    if (mode === 'duel') { match = null; lobby.leave(); }
    status.textContent = e.message;
    return;
  }
  // In a duel the match owns the player, so hits from the other phone land on it.
  player = mode === 'duel' ? match.player : R.createPlayer(performance.now(), gunStats(loadLoadout()));
  face.set(loadOperator());
  viewmodel.prepare();
  $('gun').style.setProperty('--reload', `${player.gun.reloadMs}ms`);
  lastFrame = performance.now();
  running = true;
  mood = createMood(performance.now());
  downed = match?.other?.downs ?? 0;
  if (mode === 'duel') armor.start(performance.now(), match.cards);
  else if (mode === 'solo') armor.start(performance.now(), $('cards').checked);
  rafId = requestAnimationFrame(frame);
  if (mode === 'bugs') setTimeout(() => {
    if (running && mode === 'bugs' && !motion.angles()) $('info').textContent = 'No motion data. Bug Hunt needs a motion sensor and motion access allowed.';
  }, 2500);
}

function quit() {
  bugMode.stop();
  armor.stop();
  $('info').textContent = '';
  runId += 1;
  running = false;
  firing = false;
  stopCamera(video);
  // A duel goes back to its room, which must stay awake.
  if (mode !== 'duel') release();
  $('game').hidden = true;
  if (mode !== 'duel') menu.show();
}

const lobby = createLobby({
  menu,
  loadDetector,
  enterFullscreen,
  keepAwake,
  release,
  prepare: () => viewmodel.prepare(),
  startMatch(m) { match = m; mode = 'duel'; play(); },
  endMatch() { quit(); match = null; },
  damaged() { mood.on('hurt', performance.now()); flash('hurt', 300); navigator.vibrate?.(120); },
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
  detector = null;
  if (rebuilt) { $('info').textContent = 'Person detector failed. Quit and reload the game.'; return; }
  rebuilt = true;
  createDetector({ cpuOnly: true }).then(d => { detector = d; }, detectorFailed);
}

function flash(id, ms = 150) {
  const el = $(id);
  el.classList.add('on');
  clearTimeout(el.timer);
  el.timer = setTimeout(() => el.classList.remove('on'), ms);
}

function reload(now) {
  if (R.startReload(player, now)) { sounds.reload(player.gun.reloadMs); mood.on('action', now); }
}

function shoot(now) {
  if (!R.tryFire(player, now)) {
    if (!player.downUntil && player.ammo === 0) reload(now);
    return;
  }
  sounds.shot(SHOT_PITCH[player.gun.id]);
  $('gun').classList.remove('recoil');
  void $('gun').getBoundingClientRect();
  $('gun').classList.add('recoil');
  flash('muzzle', 60);
  const target = mode === 'bugs' ? bugMode.shoot(now) : aim(now)?.label;
  if (target) {
    mood.on('hit', now);
    // In these modes one shot is a kill; in a duel it is when the friend goes down.
    if (mode === 'hunt' || mode === 'bugs') mood.on('kill', now);
    if (mode === 'duel') match.shootOther();
    if (mode === 'hunt' || mode === 'bugs') {
      hits += 1;
      $('score').textContent = `${target.toUpperCase()} · hits ${hits}`;
    }
    sounds.hit();
    flash('hitmark');
    navigator.vibrate?.(40);
  } else {
    mood.on('miss', now);
  }
}

// Animals can be small (birds), so hunting accepts most of the box.
const aim = now => freshHit(passes, now, CONFIG.detectMaxAgeMs, mode === 'hunt' ? Math.min(0.1, player.gun.edge) : player.gun.edge);

function frame(now) {
  if (!running) return;
  // Booked first, so an error further down cannot freeze the game.
  rafId = requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  const medkits = player.medkits;
  R.tick(player, now, dt);
  if (player.medkits < medkits) mood.on('medkit', now);
  const took = armor.update({ now, wanted: !player.downUntil && player.armor < CONFIG.armorMax, video,
    portrait: isPortrait(), width: $('hud').clientWidth, height: $('hud').clientHeight });
  if (took) { R.addArmor(player, CONFIG.pickupArmor); sounds.armor(); mood.on('armor', now); }
  if (mode === 'duel' && (match.other?.downs ?? 0) > downed) { downed = match.other.downs; mood.on('kill', now); }
  if (mode === 'duel') {
    const quiet = match.silentFor(now);
    if (quiet) $('info').textContent = `Waiting for ${match.other?.name ?? 'your friend'}… ${quiet} s`;
    else if ($('info').textContent.startsWith('Waiting for')) $('info').textContent = '';
  }

  if (mode !== 'bugs' && detector && now - lastDetect >= CONFIG.detectIntervalMs && video.readyState >= 2) {
    const t0 = performance.now();
    try {
      // Take turns: normal view, then zoomed in on the crosshair for distant targets.
      pass = (pass + 1) % CONFIG.detectZooms.length;
      const result = detector.detect(video, isPortrait(), CONFIG.detectZooms[pass]);
      result.boxes = targetsFor(mode, result.boxes, CONFIG.personScore);
      // Stamp after detecting: on a slow phone the pass itself must not make the result stale.
      result.at = performance.now();
      passes[pass] = result;
      if ($('testinfo').checked) {
        const seen = Math.max(...passes.map(p => p?.boxes.length ?? 0));
        $('info').textContent = `${mode === 'hunt' ? 'animals' : 'people'}: ${seen} · aim: ${aim(result.at) ? 'ON TARGET' : '-'} · detect ${Math.round(result.at - t0)} ms`;
      }
    } catch (e) {
      detectorFailed(e);
    }
    lastDetect = performance.now();
  }
  if (mode === 'bugs') bugMode.update(now, isPortrait(), $('hud').clientWidth, $('hud').clientHeight);
  // A slow sensor may start after the warning was shown.
  if (motion.angles() && $('info').textContent.startsWith('No motion')) $('info').textContent = '';
  if (firing) shoot(now);
  render(now);
}

function render(now) {
  $('health').textContent = Math.ceil(player.health);
  $('armor').textContent = player.armor;
  $('healthbar').style.width = `${player.health}%`;
  $('armorbar').style.width = `${player.armor}%`;
  $('medkits').textContent = player.medkits;
  $('ammo').textContent = player.reloadUntil ? '…' : player.ammo;
  $('gun').classList.toggle('reloading', !!player.reloadUntil);
  const healing = player.medkitUntil ? 1 - (player.medkitUntil - now) / CONFIG.medkitMs : 0;
  $('medkit').style.setProperty('--progress', `${healing * 100}%`);
  face.draw(mood.pick(now, { health: player.health, down: !!player.downUntil, reloading: !!player.reloadUntil, healing: !!player.medkitUntil }), player.health);
  $('down').hidden = !player.downUntil;
  if (player.downUntil) $('down').textContent = `Down · ${Math.ceil((player.downUntil - now) / 1000)}`;
}

function hold(id, onDown, onUp) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); onDown(); });
  if (onUp) for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, onUp);
}

hold('fire', () => { if (!running) return; unlockSound(); firing = true; shoot(performance.now()); }, () => { firing = false; unlockSound(); });
hold('reload', () => { if (!running) return; unlockSound(); reload(performance.now()); });
hold('medkit', () => { if (!running) return; unlockSound(); if (R.startMedkit(player, performance.now())) mood.on('action', performance.now()); });
$('solo').addEventListener('click', () => choose('solo'));
$('hunt').addEventListener('click', () => choose('hunt'));
$('bugs-start').addEventListener('click', () => choose('bugs'));
// Leaving a duel also leaves the room.
$('show-card').addEventListener('click', () => {
  drawQR($('card-qr'), CARD_TEXT, 24);
  $('card-save').href = $('card-qr').toDataURL();
  menu.hide();
  $('card').hidden = false;
});
$('card-close').addEventListener('click', () => { $('card').hidden = true; menu.show(); });
$('cards').checked = localStorage.getItem('cards') === '1';
$('cards').addEventListener('change', () => localStorage.setItem('cards', $('cards').checked ? '1' : '0'));
$('quit').addEventListener('click', () => { if (mode === 'duel') { quit(); match = null; lobby.leave(); } else quit(); });
$('testinfo').addEventListener('change', () => { $('info').textContent = ''; });
document.addEventListener('contextmenu', e => e.preventDefault());

// Coming back from the lock screen or another app: the camera and wake lock may be gone.
document.addEventListener('visibilitychange', () => {
  firing = false;
  if (document.hidden) return;
  if (running || $('solo').disabled || $('menu').hidden) keepAwake();
  if (!running) return;
  video.play().catch(() => {});
  // iPhone can leave the track muted for a moment; give it a second before reopening.
  setTimeout(() => { if (!cameraLive(video)) restartCamera(); }, 1000);
});

// Registered after the detector has loaded on a first visit, so it is not downloaded twice.
function registerWorker() {
  navigator.serviceWorker?.register('sw.js').catch(console.error);
}
if (navigator.serviceWorker?.controller) registerWorker();
// Fetched while the menu is being read, so the first tap on a mode starts quickly.
loadDetector().catch(e => { $('status').textContent = e.message; });
