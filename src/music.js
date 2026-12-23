// The menu music: an original 8-bar loop, part war drums, part courtroom drama. Made here, not recorded.
import { audio } from './sound.js';

const BPM = 104, BEAT = 60 / BPM, BARS = 8, LOOP = BARS * 4 * BEAT, TAIL = 2;
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
// One chord a bar, in D minor: root (low) and the notes above it.
const CHORDS = [[38, [62, 65, 69]], [38, [62, 65, 69]], [34, [62, 65, 70]], [36, [64, 67, 72]],
  [38, [65, 69, 74]], [31, [62, 67, 70]], [34, [65, 70, 74]], [33, [64, 69, 73]]];
// The piano tune: [bar, beat, note]
const TUNE = [[0, 0, 74], [0, 0.75, 74], [0, 1.5, 77], [0, 2.5, 76], [1, 0, 74], [1, 1.5, 69], [1, 3, 72], [2, 0, 74], [2, 0.75, 74], [2, 1.5, 77], [2, 2.5, 81],
  [3, 0, 79], [3, 1.5, 76], [3, 3, 72], [4, 0, 81], [4, 0.75, 81], [4, 1.5, 79], [4, 2.5, 77], [5, 0, 79], [5, 1.5, 74], [5, 3, 70], [6, 0, 74], [6, 1, 77], [6, 2, 82],
  [7, 0, 81], [7, 1, 76], [7, 2, 73]];

function compose(c) {
  const master = c.createGain();
  master.gain.value = 0.8;
  master.connect(c.destination);
  const noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  function env(at, peak, attack, decay) {
    const g = c.createGain();
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(peak, at + attack);
    g.gain.exponentialRampToValueAtTime(0.001, at + attack + decay);
    g.connect(master);
    return g;
  }
  function osc(type, freq, at, length, to, detune = 0) {
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    o.detune.value = detune;
    o.connect(to);
    o.start(at);
    o.stop(at + length);
    return o;
  }
  function filtered(type, freq, to, q = 0.7) {
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    f.connect(to);
    return f;
  }
  function hiss(at, length, type, freq, peak, q) {
    const s = c.createBufferSource();
    s.buffer = noise;
    s.connect(filtered(type, freq, env(at, peak, 0.002, length), q));
    s.start(at, Math.random() * 0.5);
    s.stop(at + length + 0.05);
  }

  const taiko = (at, peak) => {
    osc('sine', 110, at, 0.5, env(at, peak, 0.004, 0.42)).frequency.exponentialRampToValueAtTime(48, at + 0.25);
    hiss(at, 0.09, 'lowpass', 900, peak * 0.5);
  };
  const snare = (at, peak) => hiss(at, 0.1, 'bandpass', 2400, peak, 0.6);
  const gavel = at => {
    for (const f of [520, 830]) osc('triangle', f, at, 0.12, env(at, 0.3, 0.001, 0.07));
    hiss(at, 0.02, 'highpass', 2500, 0.25);
  };
  const strings = (at, note) => {
    const f = filtered('lowpass', 720, env(at, 0.17, 0.02, BEAT * 0.45));
    for (const cents of [-9, 9]) osc('sawtooth', hz(note), at, BEAT * 0.55, f, cents);
  };
  const piano = (at, note) => {
    osc('triangle', hz(note), at, 0.8, env(at, 0.15, 0.004, 0.55));
    osc('sine', hz(note) * 2, at, 0.4, env(at, 0.05, 0.002, 0.2));
  };
  const brass = (at, notes, length) => {
    const g = env(at, 0.05, 0.06, length), f = filtered('lowpass', 500, g);
    f.frequency.linearRampToValueAtTime(1700, at + 0.12);
    f.frequency.linearRampToValueAtTime(600, at + length);
    for (const note of notes) for (const cents of [-7, 7]) osc('sawtooth', hz(note - 12), at, length + 0.1, f, cents);
  };

  CHORDS.forEach(([root, chord], bar) => {
    const t = beat => (bar * 4 + beat) * BEAT;
    // Cellos and basses driving in eighths.
    [0, 0, 7, 0, 12, 0, 7, 3].forEach((step, i) => strings(t(i / 2), root + 12 + (bar === 3 || bar === 7 ? step === 3 ? 4 : step : step)));
    osc('sine', hz(root), t(0), 4 * BEAT, env(t(0), 0.16, 0.05, 4 * BEAT - 0.1));
    taiko(t(0), 0.75); taiko(t(1.5), 0.35); taiko(t(2), 0.6);
    if (bar % 2) taiko(t(3.5), 0.4);
    // Marching snare.
    for (let i = 0; i < 16; i++) snare(t(i / 4), i === 4 || i === 12 ? 0.3 : i % 2 ? 0.035 : 0.075);
    if (bar === 3 || bar === 7) for (let i = 0; i < 8; i++) snare(t(3 + i / 8), 0.06 + i * 0.025);
    if (bar % 2 === 0) brass(t(0), chord, BEAT * 1.6);
    else brass(t(2.5), chord, BEAT * 0.6);
  });
  for (const [bar, beat, note] of TUNE) piano((bar * 4 + beat) * BEAT, note);
  gavel((7 * 4 + 3) * BEAT);
  gavel((7 * 4 + 3.5) * BEAT);
}

// Renders the loop once; what rings on past the end is folded back onto the start, so there is no seam.
async function renderLoop(rate) {
  const c = new OfflineAudioContext(1, Math.ceil((LOOP + TAIL) * rate), rate);
  compose(c);
  const full = (await c.startRendering()).getChannelData(0);
  const length = Math.round(LOOP * rate), loop = new AudioBuffer({ length, sampleRate: rate, numberOfChannels: 1 });
  const d = loop.getChannelData(0);
  d.set(full.subarray(0, length));
  for (let i = length; i < full.length; i++) d[i - length] += full[i];
  return loop;
}

export function createMusic(volume = 0.4) {
  let wanted = false, source = null, rendering = null;

  async function sync() {
    const { ctx, out } = audio();
    if (!ctx) return;
    if (!wanted) {
      source?.stop();
      source = null;
      return;
    }
    if (source) return;
    rendering ??= renderLoop(ctx.sampleRate);
    const buffer = await rendering;
    if (!wanted || source) return;   // things moved on while it was being made
    source = Object.assign(ctx.createBufferSource(), { buffer, loop: true });
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 1);
    source.connect(gain).connect(out);
    source.start();
  }

  return {
    set(on) { wanted = on; sync().catch(e => console.error('No music', e)); },
    get playing() { return !!source; },
  };
}
