import { CONFIG } from './config.js';
import * as R from './rules.js';
import { isHit } from './targeting.js';
import { startCamera, stopCamera, cameraLive } from './camera.js';
import { createDetector } from './detector.js';
import { sounds, unlockSound } from './sound.js';

const $ = id => document.getElementById(id);
const video = $('video');
let detector, player, running = false, firing = false, wakeLock;
let seen = { boxes: [], size: 1 }, lastDetect = 0, lastFrame = 0, restarting = false;

const isPortrait = () => innerHeight > innerWidth;

async function keepAwake() {
  wakeLock = await navigator.wakeLock?.request('screen').catch(() => null);
}

function release() {
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}

// Step 1: download the detector. Step 2 (play) runs straight from a tap,
// which browsers require for full screen and sound.
async function load() {
  const status = $('status');
  $('solo').disabled = true;
  unlockSound();
  keepAwake();
  try {
    status.textContent = 'Loading person detector (first time can take a while)…';
    detector ??= await createDetector();
    status.textContent = 'Ready.';
    $('solo').textContent = 'Tap to play';
    registerWorker();
  } catch (e) {
    console.error(e);
    release();
    status.textContent = e?.message || 'Could not load the person detector. Check your connection and try again.';
  }
  $('solo').disabled = false;
}

async function play() {
  const status = $('status');
  $('solo').disabled = true;
  unlockSound();
  document.documentElement.requestFullscreen?.()
    .then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  keepAwake();
  $('game').hidden = false;
  $('menu').hidden = true;
  try {
    status.textContent = 'Opening camera…';
    await startCamera(video, restartCamera);
  } catch (e) {
    console.error(e);
    quit();
    status.textContent = e.message;
    $('solo').disabled = false;
    return;
  }
  status.textContent = 'Ready.';
  $('solo').disabled = false;
  player = R.createPlayer(performance.now());
  lastFrame = performance.now();
  running = true;
  requestAnimationFrame(frame);
}

function quit() {
  running = false;
  firing = false;
  stopCamera(video);
  release();
  $('game').hidden = true;
  $('menu').hidden = false;
}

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
  seen = { boxes: [], size: 1 };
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

function shoot(now) {
  if (!R.tryFire(player, now)) {
    if (!player.downUntil && player.ammo === 0 && R.startReload(player, now)) sounds.reload();
    return;
  }
  sounds.shot();
  $('gun').classList.remove('recoil');
  void $('gun').getBoundingClientRect();
  $('gun').classList.add('recoil');
  flash('muzzle', 60);
  if (now - seen.at <= CONFIG.detectMaxAgeMs && isHit(seen.boxes, seen.size)) {
    sounds.hit();
    flash('hitmark');
    navigator.vibrate?.(40);
  }
}

function frame(now) {
  if (!running) return;
  // Booked first, so an error further down cannot freeze the game.
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  R.tick(player, now, dt);

  if (detector && now - lastDetect >= CONFIG.detectIntervalMs && video.readyState >= 2) {
    const t0 = performance.now();
    try {
      seen = detector.detect(video, isPortrait());
      // Stamp after detecting: on a slow phone the pass itself must not make the result stale.
      seen.at = performance.now();
      if ($('testinfo').checked) {
        $('info').textContent = `people: ${seen.boxes.length} · aim: ${isHit(seen.boxes, seen.size) ? 'ON TARGET' : '-'} · detect ${Math.round(seen.at - t0)} ms`;
      }
    } catch (e) {
      detectorFailed(e);
    }
    lastDetect = performance.now();
  }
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
  $('down').hidden = !player.downUntil;
  if (player.downUntil) $('down').textContent = `Down · ${Math.ceil((player.downUntil - now) / 1000)}`;
}

function hold(id, onDown, onUp) {
  const el = $(id);
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); onDown(); });
  if (onUp) for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(type, onUp);
}

hold('fire', () => { unlockSound(); firing = true; shoot(performance.now()); }, () => { firing = false; unlockSound(); });
hold('reload', () => { unlockSound(); if (R.startReload(player, performance.now())) sounds.reload(); });
hold('medkit', () => { unlockSound(); R.startMedkit(player, performance.now()); });
$('solo').addEventListener('click', () => (detector ? play() : load()));
$('quit').addEventListener('click', quit);
$('testinfo').addEventListener('change', () => { $('info').textContent = ''; });
document.addEventListener('contextmenu', e => e.preventDefault());

// Coming back from the lock screen or another app: the camera and wake lock may be gone.
document.addEventListener('visibilitychange', () => {
  firing = false;
  if (document.hidden) return;
  if (running || $('solo').disabled) keepAwake();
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
