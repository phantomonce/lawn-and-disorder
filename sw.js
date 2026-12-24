// The app runs from its saved copy and only changes when an update is installed.
// Every release: raise VERSION here and in src/version.js. Raise BIG_CACHE when vendor/ or models/ change.
const VERSION = '0.8.7';
const APP = `lad-app-${VERSION}`;
const BIG_CACHE = 'lad-big-v1';
const FILES = ['./', 'index.html', 'styles.css', 'legal.html', 'THIRD_PARTY_NOTICES.txt', 'manifest.webmanifest', 'icons/icon-192.png',
  'src/main.js', 'src/config.js', 'src/rules.js', 'src/targeting.js', 'src/camera.js', 'src/detector.js', 'src/detect-client.js', 'src/detect-worker.js', 'src/colour.js', 'src/colourmode.js', 'src/nav.js', 'src/geo.js', 'src/scores.js', 'src/net/leaderboard.js', 'src/character.js', 'src/navhud.js', 'src/sound.js', 'src/bugs.js', 'src/bugmode.js',
  'src/lobby.js', 'src/motion.js', 'src/pickup.js', 'src/armor.js', 'src/mood.js', 'src/face.js',
  'src/loadout.js', 'src/menu.js', 'src/viewmodel.js', 'src/viewmodel3d.js', 'src/operator3d.js', 'src/drones.js', 'src/dronemode.js', 'src/version.js', 'src/music.js', 'src/update.js', 'src/install.js',
  'vendor/three/three.module.js', 'vendor/three/RoundedBoxGeometry.js', 'vendor/three/RoomEnvironment.js',
  'vendor/fonts/chakra-petch-latin-500-normal.woff2', 'vendor/fonts/chakra-petch-latin-700-normal.woff2',
  'vendor/fonts/archivo-latin-500-normal.woff2', 'vendor/fonts/archivo-latin-800-normal.woff2', 'src/match.js', 'src/squadmatch.js', 'src/qr.js', 'src/firebase-config.js', 'src/net/code.js', 'src/net/peer.js', 'src/net/firebase.js', 'src/net/offline.js',
  'vendor/net/peerjs.min.js', 'vendor/net/qrcode.mjs', 'vendor/net/jsQR.js',
  'vendor/firebase/firebase-app.js', 'vendor/firebase/firebase-auth.js', 'vendor/firebase/firebase-database.js',
  'vendor/mediapipe/vision_bundle.mjs', 'vendor/mediapipe/wasm/vision_wasm_internal.js',
  'vendor/mediapipe/wasm/vision_wasm_internal.wasm', 'models/efficientdet_lite0.tflite'];

const isBig = f => /(^|\/)(vendor|models)\//.test(f);

self.addEventListener('install', e => e.waitUntil((async () => {
  const app = await caches.open(APP);
  await app.addAll(FILES.filter(f => !isBig(f)).map(f => new Request(f, { cache: 'reload' })));
  // The large files stay from one version to the next, to save mobile data.
  const big = await caches.open(BIG_CACHE);
  const before = await caches.has('lad-v2') ? await caches.open('lad-v2') : null;
  for (const f of FILES.filter(isBig)) {
    if (await big.match(f)) continue;
    const old = await before?.match(f);
    if (old) await big.put(f, old);
    else await big.add(f);
  }
  // Versions before 0.7.0 had no Install button, so take over from those straight away.
  if (before) await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== APP && k !== BIG_CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'install') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    // Only this version's cache: a newer one may be waiting beside it.
    const cache = await caches.open(isBig(req.url) ? BIG_CACHE : APP);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && isBig(req.url)) cache.put(req, res.clone());
    return res;
  })());
});
