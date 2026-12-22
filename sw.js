// Network first so updates arrive; cached copy when there is no internet.
// The large detector files are cache first to save mobile data.
// vendor/ and models/ never update on their own: bump CACHE when they change.
const CACHE = 'lad-v1';
const BIG = /\/(vendor|models)\//;
const FILES = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'icons/icon-192.png',
  'src/main.js', 'src/config.js', 'src/rules.js', 'src/targeting.js', 'src/camera.js', 'src/detector.js', 'src/sound.js', 'src/bugs.js', 'src/bugmode.js',
  'src/lobby.js', 'src/motion.js', 'src/pickup.js', 'src/armor.js', 'src/mood.js', 'src/face.js',
  'img/body.webp', 'img/mag.webp', 'img/left.webp', 'src/match.js', 'src/qr.js', 'src/firebase-config.js', 'src/net/code.js', 'src/net/peer.js', 'src/net/firebase.js', 'src/net/offline.js',
  'vendor/net/peerjs.min.js', 'vendor/net/qrcode.mjs', 'vendor/net/jsQR.js',
  'vendor/firebase/firebase-app.js', 'vendor/firebase/firebase-auth.js', 'vendor/firebase/firebase-database.js',
  'vendor/mediapipe/vision_bundle.mjs', 'vendor/mediapipe/wasm/vision_wasm_internal.js',
  'vendor/mediapipe/wasm/vision_wasm_internal.wasm', 'models/efficientdet_lite0.tflite'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(c => c.addAll(FILES.map(f => BIG.test(`/${f}`) ? f : new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.registration.scope)) return;
  const save = res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  };
  const cached = () => caches.match(req, { ignoreSearch: true });

  if (BIG.test(req.url)) {
    e.respondWith(cached().then(hit => hit || fetch(req).then(save)));
    return;
  }
  // Wi-Fi or a hotspot with no internet can stall for minutes, so give the network 3 s.
  const network = fetch(req, { cache: 'no-cache' }).then(save);
  e.waitUntil(network.catch(() => {}));
  const slow = new Promise(resolve => setTimeout(resolve, 3000)).then(cached).then(hit => hit || network);
  e.respondWith(Promise.race([network, slow]).catch(async () => (await cached()) || Response.error()));
});
