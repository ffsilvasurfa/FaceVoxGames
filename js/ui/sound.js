// Small synthesised sound effects (no audio files). Uses the app's audio context.
let ctx = null;
export function initSound(audioCtx) { ctx = audioCtx; }

function tone({ freq = 440, to = null, dur = 0.15, type = 'sine', vol = 0.3, delay = 0 }) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

export const sfx = {
  putt: () => tone({ freq: 900, to: 300, dur: 0.06, type: 'triangle', vol: 0.4 }),     // club tock
  plop: () => { tone({ freq: 520, to: 120, dur: 0.18, vol: 0.5 }); tone({ freq: 180, to: 90, dur: 0.12, vol: 0.3, delay: 0.12 }); }, // ball drops in
  miss: () => tone({ freq: 300, to: 220, dur: 0.2, type: 'sine', vol: 0.15 }),
  cheer: () => [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.25, delay: 0.12 * i })),
  ding: () => tone({ freq: 880, dur: 0.25, type: 'triangle', vol: 0.2 }),
};
