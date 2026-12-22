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

// A rifle shot: supersonic crack, muzzle blast, chest thump, then echoes off the surroundings.
function shot() {
  return render(0.9, (d, rate) => {
    const body = lowpass(1400, rate), tail = lowpass(650, rate), air = lowpass(5000, rate);
    let phase = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / rate, n = noise();
      phase += 2 * Math.PI * (45 + 130 * Math.exp(-t / 0.03)) / rate;
      const crack = (n - air(n)) * Math.exp(-t / 0.004) * 2.2;
      const blast = body(noise()) * Math.exp(-t / 0.045) * 4.5;
      const thump = Math.sin(phase) * Math.exp(-t / 0.07) * 1.1;
      const rumble = tail(noise()) * Math.exp(-t / 0.22) * 1.1;
      d[i] = Math.tanh((crack + blast + thump + rumble) * 1.6) * 0.9;
    }
    for (const [delay, gain] of [[0.047, 0.22], [0.113, 0.16], [0.231, 0.1]]) {
      const gap = Math.round(delay * rate), echo = lowpass(1800, rate);
      const dry = d.slice(0, d.length - gap);
      for (let i = 0; i < dry.length; i++) d[i + gap] += echo(dry[i]) * gain;
    }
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

const build = () => ({
  shot: [shot(), shot(), shot()],
  // Timed to the 1.5 s reload animation.
  reload: render(1.5, (d, rate) => {
    clack(d, rate, 0.10, 1900, 0.8);                              // release
    slide(d, rate, 0.14, 0.40, 2200, 0.5);                        // magazine out
    slide(d, rate, 0.58, 0.76, 1600, 0.4);                        // new one going in
    clack(d, rate, 0.76, 700, 1.0); clack(d, rate, 0.79, 1300, 0.6);   // seated
    slide(d, rate, 1.08, 1.17, 3000, 0.7); clack(d, rate, 1.17, 1500, 0.8);  // charging handle back
    clack(d, rate, 1.30, 1100, 1.0); clack(d, rate, 1.32, 2600, 0.7);  // bolt forward
  }),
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
  // Never quite the same twice.
  shot: () => bank && play(bank.shot[Math.floor(Math.random() * 3)], 1, 0.95 + Math.random() * 0.1),
  hit: () => ping(1500, 0.09, 0.25),
  empty: () => play(bank?.empty),
  reload: () => play(bank?.reload, 0.9),
  armor: () => play(bank?.armor),
};
