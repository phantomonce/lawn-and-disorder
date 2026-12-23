// All sounds are computed here, sample by sample: no recordings to download.
let ctx, out, bank;

export function unlockSound() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    out = ctx.createDynamicsCompressor();
    out.connect(ctx.destination);
    bank = build();
  }
  ctx.resume();
}

// For the music, which shares the one audio context.
export const audio = () => ({ ctx, out });

function render(seconds, fill) {
  const rate = ctx.sampleRate, buffer = ctx.createBuffer(1, Math.ceil(seconds * rate), rate);
  fill(buffer.getChannelData(0), rate);
  return buffer;
}

const noise = () => Math.random() * 2 - 1;

// One-pole low-pass, used to darken noise.
function lowpass(hz, rate) {
  const a = 1 - Math.exp(-2 * Math.PI * hz / rate);
  let y = 0;
  return x => (y += a * (x - y));
}

// What makes each gun sound like itself. crack: the snap of the bullet; blast: the muzzle
// bang; thump: what you feel; rumble and echoes: how far it carries. Times are in seconds.
const GUN_SOUNDS = {
  carbine: { seconds: 0.9, crack: [2.2, 0.004, 5000], blast: [4.5, 0.045, 1400], thump: [1.1, 0.07, 45, 130], rumble: [1.1, 0.22, 650],
    echoes: [[0.047, 0.22], [0.113, 0.16], [0.231, 0.1]] },
  // Small round, fast gun: a short, dry, snappy pop with the bolt rattling, and hardly any tail.
  smg: { seconds: 0.4, crack: [1.3, 0.003, 3500], blast: [4.2, 0.022, 2600], thump: [0.55, 0.035, 90, 140], rumble: [0.4, 0.07, 1100],
    echoes: [[0.038, 0.14], [0.089, 0.07]], action: [[0.035, 1500, 0.45], [0.07, 2300, 0.25]] },
  // Big rifle round: a hard whip crack, a deep hit, then echoes rolling back for a long time.
  marksman: { seconds: 2, crack: [4.2, 0.007, 6500], blast: [5.5, 0.07, 1200], thump: [1.6, 0.13, 38, 150], rumble: [1.5, 0.55, 520],
    echoes: [[0.09, 0.3], [0.21, 0.26], [0.43, 0.2], [0.71, 0.13]] },
  // Shotgun: a wide, low boom with little snap, followed by the pump.
  shotgun: { seconds: 0.95, crack: [0.8, 0.006, 2500], blast: [7, 0.11, 750], thump: [1.8, 0.14, 32, 80], rumble: [1.7, 0.2, 380],
    echoes: [[0.06, 0.2], [0.14, 0.12]], pump: [0.42, 0.58] },
};

function shot(g) {
  return render(g.seconds, (d, rate) => {
    const [crackGain, crackTime, airHz] = g.crack, [blastGain, blastTime, bodyHz] = g.blast;
    const [thumpGain, thumpTime, low, drop] = g.thump, [rumbleGain, rumbleTime, tailHz] = g.rumble;
    const body = lowpass(bodyHz, rate), tail = lowpass(tailHz, rate), air = lowpass(airHz, rate);
    let phase = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, n = noise();
      phase += 2 * Math.PI * (low + drop * Math.exp(-t / 0.03)) / rate;
      const crack = (n - air(n)) * Math.exp(-t / crackTime) * crackGain;
      const blast = body(noise()) * Math.exp(-t / blastTime) * blastGain;
      const thump = Math.sin(phase) * Math.exp(-t / thumpTime) * thumpGain;
      const rumble = tail(noise()) * Math.exp(-t / rumbleTime) * rumbleGain;
      d[i] = Math.tanh((crack + blast + thump + rumble) * 1.6) * 0.9;
    }
    for (const [delay, gain] of g.echoes) {
      const gap = Math.round(delay * rate), echo = lowpass(1800, rate);
      const dry = d.slice(0, d.length - gap);
      for (let i = 0; i < dry.length; i++) d[i + gap] += echo(dry[i]) * gain;
    }
    // The gun's own metal, added after the echoes so it stays close to the ear.
    for (const [at, pitch, gain] of g.action ?? []) clack(d, rate, at, pitch, gain);
    if (g.pump) {
      const [back, forward] = g.pump;
      slide(d, rate, back - 0.07, back, 2400, 0.7); clack(d, rate, back, 850, 0.7); thunk(d, rate, back, 160, 0.5);
      slide(d, rate, forward - 0.07, forward, 2800, 0.7); clack(d, rate, forward, 1150, 0.8); thunk(d, rate, forward, 190, 0.55);
    }
    // Fade the very end, so a cut-off echo cannot tick.
    const fade = Math.round(0.03 * rate);
    for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade;
  });
}

// Metal on metal: a scratch of noise plus a few ringing partials.
function clack(d, rate, at, pitch, gain) {
  const start = Math.floor(at * rate);
  for (let i = start; i < Math.min(d.length, start + rate * 0.12); i++) {
    const t = (i - start) / rate;
    let v = noise() * Math.exp(-t / 0.004) * 0.8;
    for (const [mult, decay] of [[1, 0.018], [1.73, 0.012], [2.9, 0.008], [4.1, 0.005]]) {
      v += Math.sin(2 * Math.PI * pitch * mult * t) * Math.exp(-t / decay) * 0.25;
    }
    d[i] += v * gain;
  }
}

function slide(d, rate, from, to, hz, gain) {
  const f = lowpass(hz, rate);
  for (let i = Math.floor(from * rate); i < Math.floor(to * rate); i++) {
    d[i] += f(noise()) * Math.sin(Math.PI * (i / rate - from) / (to - from)) * gain;
  }
}

// A dull knock under a metal sound: what makes it feel heavy.
function thunk(d, rate, at, freq, gain) {
  const start = Math.floor(at * rate);
  for (let i = start; i < Math.min(d.length, start + rate * 0.1); i++) {
    const t = (i - start) / rate;
    d[i] += Math.sin(2 * Math.PI * freq * t * (1 - t * 2)) * Math.exp(-t / 0.022) * gain;
  }
}

// Reload sounds are short metal ticks and dry slides: no room echo and no cloth noise,
// which made the old one sound washed out, and no low knocks that read as plastic.

// Noise pushed through a narrow band, which is what gives it a material.
function band(hz, q, rate) {
  const f = 2 * Math.sin(Math.PI * Math.min(hz, rate / 6) / rate);
  let low = 0, mid = 0;
  return x => { low += f * mid; mid += f * (x - low - mid / q); return mid; };
}

// A small steel part meeting another: a sharp tick with a very short ring.
function tick(d, rate, at, hz, gain) {
  const start = Math.floor(at * rate), f = band(hz, 2.5, rate);
  for (let i = start; i < Math.min(d.length, start + rate * 0.05); i++) {
    const t = (i - start) / rate;
    let v = f(noise()) * Math.exp(-t / 0.0035) * 1.4;
    v += Math.sin(2 * Math.PI * hz * 1.31 * t) * Math.exp(-t / 0.009) * 0.22;
    v += Math.sin(2 * Math.PI * hz * 2.17 * t) * Math.exp(-t / 0.005) * 0.14;
    d[i] += v * gain;
  }
}

// Metal sliding on metal: quiet, grainy and dry.
function scrape(d, rate, from, to, hz, gain) {
  const f = band(hz, 1.6, rate);
  for (let i = Math.floor(from * rate); i < Math.min(d.length, Math.floor(to * rate)); i++) {
    const t = (i / rate - from) / (to - from);
    d[i] += f(noise()) * Math.sin(Math.PI * t) * (0.7 + 0.3 * Math.sin(i / rate * 900)) * gain;
  }
}

// The solid part of something seating home.
function tap(d, rate, at, hz, gain) {
  const start = Math.floor(at * rate);
  for (let i = start; i < Math.min(d.length, start + rate * 0.05); i++) {
    const t = (i - start) / rate;
    d[i] += Math.sin(2 * Math.PI * hz * t) * Math.exp(-t / 0.01) * gain;
  }
}

// Magazine guns. Times are fractions of the reload, matching the keyframes in styles.css.
// pitch: small guns sound higher, big ones lower. bolt: how the next round is chambered.
const RELOADS = {
  carbine: { pitch: 1, weight: 1, bolt: 'handle' },
  smg: { pitch: 1.3, weight: 0.65, bolt: 'slap' },
  marksman: { pitch: 0.78, weight: 1.2, bolt: 'turn' },
};

function magazineReload(d, rate, seconds, { pitch: p, weight: w, bolt }) {
  const at = f => f * seconds;
  tick(d, rate, at(0.17), 3400 * p, 0.5);                                              // catch released
  scrape(d, rate, at(0.18), at(0.27), 2600 * p, 0.3); tick(d, rate, at(0.27), 1900 * p, 0.25);   // magazine out
  tick(d, rate, at(0.55), 2400 * p, 0.3);                                              // new one finds the well
  scrape(d, rate, at(0.57), at(0.64), 2200 * p, 0.3);
  tick(d, rate, at(0.65), 1700 * p, 0.9); tap(d, rate, at(0.65), 210 * p, 0.5 * w); tick(d, rate, at(0.667), 3900 * p, 0.3);  // seats
  if (bolt === 'turn') {
    tick(d, rate, at(0.73), 2600 * p, 0.45);                                           // bolt lifted
    scrape(d, rate, at(0.75), at(0.80), 2900 * p, 0.4); tick(d, rate, at(0.80), 1500 * p, 0.6);
    scrape(d, rate, at(0.83), at(0.875), 3100 * p, 0.4); tick(d, rate, at(0.875), 1800 * p, 0.8); tap(d, rate, at(0.875), 180, 0.4 * w);
    tick(d, rate, at(0.91), 2900 * p, 0.55);                                           // and locked down
  } else {
    if (bolt === 'handle') { scrape(d, rate, at(0.75), at(0.81), 3600 * p, 0.45); tick(d, rate, at(0.81), 2300 * p, 0.5); }
    else tick(d, rate, at(0.80), 2600 * p, 0.6);                                       // bolt already back: just a slap
    tick(d, rate, at(0.875), 1500 * p, 1); tap(d, rate, at(0.875), 240 * p, 0.45 * w); tick(d, rate, at(0.883), 4200 * p, 0.45);
  }
}

// Shells one by one, then the pump. shellSeconds matches the hand animation.
function shellReload(d, rate, shells, shellSeconds) {
  for (let i = 0; i < shells; i++) {
    const t = i * shellSeconds, tune = 0.93 + Math.random() * 0.14;
    tick(d, rate, t + shellSeconds * 0.36, 2100 * tune, 0.22);                         // brass rim touches the port
    scrape(d, rate, t + shellSeconds * 0.40, t + shellSeconds * 0.58, 1500 * tune, 0.3);
    tick(d, rate, t + shellSeconds * 0.60, 1250 * tune, 0.75); tap(d, rate, t + shellSeconds * 0.60, 260 * tune, 0.3);   // clicks past the catch
  }
  const end = shells * shellSeconds;
  scrape(d, rate, end + 0.06, end + 0.17, 2400, 0.6); tick(d, rate, end + 0.17, 1100, 0.9); tap(d, rate, end + 0.17, 170, 0.45);
  scrape(d, rate, end + 0.22, end + 0.31, 2800, 0.6); tick(d, rate, end + 0.31, 1500, 1); tap(d, rate, end + 0.31, 210, 0.5);
}

function reloadSound(gun, seconds, shells, shellSeconds) {
  return render(seconds + 0.1, (d, rate) => {
    if (shells) shellReload(d, rate, shells, shellSeconds);
    else magazineReload(d, rate, seconds, RELOADS[gun] ?? RELOADS.carbine);
    for (let i = 0; i < d.length; i++) d[i] = Math.max(-0.9, Math.min(0.9, d[i] * 0.75));
  });
}

const reloads = new Map();
const build = () => ({
  shot: Object.fromEntries(Object.entries(GUN_SOUNDS).map(([gun, g]) => [gun, [shot(g), shot(g), shot(g)]])),
  click: render(0.12, (d, rate) => { clack(d, rate, 0, 1900, 0.5); thunk(d, rate, 0, 240, 0.35); }),
  empty: render(0.15, (d, rate) => clack(d, rate, 0, 2400, 0.6)),
  armor: render(0.5, (d, rate) => {
    slide(d, rate, 0, 0.22, 1200, 0.8);
    clack(d, rate, 0.2, 520, 0.8); clack(d, rate, 0.3, 880, 0.6);
  }),
});

function play(buffer, volume = 1, pitch = 1) {
  if (!ctx) return;
  const source = ctx.createBufferSource(), gain = ctx.createGain();
  source.buffer = buffer;
  source.playbackRate.value = pitch;
  gain.gain.value = volume;
  source.connect(gain).connect(out);
  source.start();
}

function ping(freq, seconds, volume) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.frequency.value = freq;
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + seconds);
}

export const sounds = {
  click: () => play(bank?.click, 0.45),
  shot: gun => bank && play((bank.shot[gun] ?? bank.shot.carbine)[Math.floor(Math.random() * 3)], 1, 0.96 + Math.random() * 0.08),
  hit: () => ping(1500, 0.09, 0.25),
  empty: () => play(bank?.empty),
  // shells: how many are being loaded one by one (0 for a magazine gun).
  reload: (gun = 'carbine', ms = 1500, shells = 0, shellMs = 0) => {
    if (!ctx) return null;
    const key = `${gun} ${ms} ${shells}`;
    if (!reloads.has(key)) reloads.set(key, reloadSound(gun, ms / 1000, shells, shellMs / 1000));
    play(reloads.get(key), 1);
    return reloads.get(key);
  },
  armor: () => play(bank?.armor),
};
