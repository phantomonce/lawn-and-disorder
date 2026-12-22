let ctx;
export function unlockSound() {
  ctx ??= new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
}
function tone(freq, endFreq, dur, type, vol) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur);
}
// A burst of filtered noise: the body of bangs, clicks and clacks.
let noiseBuffer;
function noise(at, dur, type, freq, vol) {
  if (!ctx) return;
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
  const t = ctx.currentTime + at;
  src.buffer = noiseBuffer;
  filter.type = type;
  filter.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t, Math.random() * 0.5);
  src.stop(t + dur);
}
const click = (at, freq, vol) => noise(at, 0.05, 'bandpass', freq, vol);

export const sounds = {
  shot: () => {
    noise(0, 0.04, 'highpass', 2500, 0.7);   // crack
    noise(0, 0.22, 'lowpass', 900, 0.9);     // blast and tail
    tone(130, 40, 0.14, 'sine', 0.8);        // thump
  },
  hit: () => tone(1200, 900, 0.08, 'square', 0.2),
  empty: () => click(0, 3000, 0.4),
  // Timed to the 1.5 s reload animation.
  reload: () => {
    click(0.1, 2200, 0.9);                                  // magazine release
    noise(0.18, 0.18, 'bandpass', 700, 0.4);                // magazine slides out
    noise(0.75, 0.1, 'lowpass', 1500, 0.9); click(0.76, 1800, 0.9);  // magazine seats
    click(1.15, 2600, 0.8); noise(1.16, 0.1, 'bandpass', 1200, 0.5); // slide back
    click(1.32, 3200, 1); noise(1.32, 0.08, 'lowpass', 2000, 0.8);   // slide forward
  },
};
