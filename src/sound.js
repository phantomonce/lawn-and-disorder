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
export const sounds = {
  shot: () => tone(220, 40, 0.12, 'sawtooth', 0.4),
  hit: () => tone(1200, 900, 0.08, 'square', 0.2),
  empty: () => tone(600, 500, 0.03, 'square', 0.1),
  reload: () => tone(300, 700, 0.15, 'triangle', 0.2),
};
