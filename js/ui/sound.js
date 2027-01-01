// Small synthesised sound effects (no audio files). Uses the app's audio context.
let ctx = null;
export function initSound(audioCtx) { ctx = audioCtx; }
// Sound must never depend on the microphone: if the engine hasn't made its audio context yet
// (or the browser suspended it, e.g. on a PC while speech recognition has the mic), make or wake one.
function ready() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return false; } }
  if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {});
  return ctx.state !== 'closed';
}
export const wakeSound = ready;

function tone({ freq = 440, to = null, dur = 0.15, type = 'sine', vol = 0.3, delay = 0 }) {
  if (!ready()) return;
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

// Short burst of filtered noise: a 'whoosh' or a shaker.
function noise({ dur = 0.3, from = 400, to = 4000, vol = 0.15, delay = 0, q = 1.2 }) {
  if (!ready()) return;
  const t = ctx.currentTime + delay;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t); src.stop(t + dur + 0.02);
}
// Twinkly high notes, used on top of the bigger effects.
const sparkle = (delay = 0, n = 5) => { for (let i = 0; i < n; i++) tone({ freq: 1568 * Math.pow(1.122, (i * 3) % 7), dur: 0.12, type: 'sine', vol: 0.08, delay: delay + i * 0.06 }); };

export const sfx = {
  putt: () => tone({ freq: 900, to: 300, dur: 0.06, type: 'triangle', vol: 0.4 }),     // club tock
  plop: () => { tone({ freq: 520, to: 120, dur: 0.18, vol: 0.5 }); tone({ freq: 180, to: 90, dur: 0.12, vol: 0.3, delay: 0.12 }); }, // ball drops in
  knock: () => { tone({ freq: 240, to: 130, dur: 0.09, type: 'triangle', vol: 0.5 }); noise({ dur: 0.05, from: 1800, to: 900, vol: 0.12 }); }, // ball on stone
  ready: () => { tone({ freq: 660, dur: 0.1, type: 'sine', vol: 0.16 }); tone({ freq: 990, dur: 0.14, type: 'sine', vol: 0.16, delay: 0.09 }); }, // your turn
  miss: () => tone({ freq: 300, to: 220, dur: 0.2, type: 'sine', vol: 0.15 }),
  cheer: () => [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.25, delay: 0.12 * i })),
  ding: () => tone({ freq: 880, dur: 0.25, type: 'triangle', vol: 0.2 }),
  // Upbeat 'you did it' for a finished aah or a held smile: bouncy rising notes plus sparkle.
  yay: () => {
    [[523, 0], [659, 0.09], [784, 0.18], [1047, 0.3]].forEach(([f, d]) => { tone({ freq: f, dur: 0.16, type: 'square', vol: 0.07, delay: d }); tone({ freq: f, dur: 0.2, type: 'triangle', vol: 0.18, delay: d }); });
    tone({ freq: 131, to: 262, dur: 0.25, type: 'triangle', vol: 0.25 });
    sparkle(0.32);
  },
  // Bubbly pop for a right answer.
  pop: () => { tone({ freq: 400, to: 1200, dur: 0.09, type: 'sine', vol: 0.35 }); tone({ freq: 1320, dur: 0.14, type: 'triangle', vol: 0.15, delay: 0.08 }); sparkle(0.1, 3); },
  whoosh: () => noise({ dur: 0.35, from: 300, to: 3500, vol: 0.12 }),
  // End-of-game fanfare.
  fanfare: () => {
    const notes = [[392, 0, 0.14], [523, 0.14, 0.14], [659, 0.28, 0.14], [784, 0.42, 0.3], [659, 0.75, 0.12], [784, 0.88, 0.5]];
    notes.forEach(([f, d, l]) => { tone({ freq: f, dur: l, type: 'square', vol: 0.06, delay: d }); tone({ freq: f, dur: l + 0.05, type: 'triangle', vol: 0.2, delay: d }); });
    [131, 196, 262].forEach((f) => tone({ freq: f, dur: 0.9, type: 'triangle', vol: 0.12, delay: 0.88 }));
    noise({ dur: 0.5, from: 6000, to: 9000, vol: 0.05, delay: 0.88, q: 0.7 });
    sparkle(1.0, 7);
  },
  // Level up: a rising sweep into a big chord.
  levelUp: () => {
    tone({ freq: 220, to: 880, dur: 0.5, type: 'sawtooth', vol: 0.05 });
    noise({ dur: 0.5, from: 500, to: 6000, vol: 0.08 });
    [523, 659, 784, 1047].forEach((f) => tone({ freq: f, dur: 0.8, type: 'triangle', vol: 0.12, delay: 0.5 }));
    sparkle(0.55, 8);
  },
};

// A live 'what the camera sees' hum (Beetle, Fiona 19 Dec): a low note for an ooh, a high note for an eeh.
// set(low, high) with 0..1 strengths; each note fades in with the strength and bends up a little as it grows.
export function createHum({ low = 196, high = 659, vol = 0.12 } = {}) {
  if (!ctx) return { set() {}, stop() {} };
  const out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination);
  const voice = (freq, type) => {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq; o2.type = 'sine'; o2.frequency.value = freq * 2;
    const g2 = ctx.createGain(); g2.gain.value = 0.25;
    g.gain.value = 0;
    o.connect(g); o2.connect(g2).connect(g); g.connect(out);
    o.start(); o2.start();
    return { o, o2, g, freq };
  };
  const lo = voice(low, 'triangle'), hi = voice(high, 'sine');
  const level = (v) => (v < 0.12 ? 0 : Math.min(1, (v - 0.12) / 0.6));
  function set(a, b) {
    const t = ctx.currentTime;
    for (const [vc, v] of [[lo, a], [hi, b]]) {
      const k = level(v);
      vc.g.gain.setTargetAtTime(k * vol, t, 0.05);
      const fq = vc.freq * (1 + Math.min(1, v) * 0.12); // up to about two semitones as the shape grows
      vc.o.frequency.setTargetAtTime(fq, t, 0.05); vc.o2.frequency.setTargetAtTime(fq * 2, t, 0.05);
    }
  }
  function stop() {
    const t = ctx.currentTime;
    out.gain.setTargetAtTime(0, t, 0.05);
    for (const vc of [lo, hi]) { vc.o.stop(t + 0.3); vc.o2.stop(t + 0.3); }
    setTimeout(() => out.disconnect(), 400);
  }
  return { set, stop };
}

// Beetle movement noises.
export const bug = {
  // tiny scuttling feet across one tile
  walk: () => { for (let i = 0; i < 6; i++) { noise({ dur: 0.04, from: 2500, to: 1800, vol: 0.12, delay: i * 0.065, q: 4 }); tone({ freq: 1400 - (i % 2) * 300, dur: 0.025, type: 'triangle', vol: 0.06, delay: i * 0.065 }); } },
  // a swivel: short swish plus a little rising creak
  turn: () => { noise({ dur: 0.3, from: 600, to: 2500, vol: 0.09 }); tone({ freq: 330, to: 520, dur: 0.28, type: 'sawtooth', vol: 0.025 }); },
  // crunch of a fly: two quick snaps
  chomp: () => { [0, 0.11].forEach((d) => { noise({ dur: 0.06, from: 3000, to: 900, vol: 0.2, delay: d, q: 2 }); tone({ freq: 240, to: 120, dur: 0.06, type: 'square', vol: 0.05, delay: d }); }); },
  // a soft thud into a rock or the edge
  bump: () => { tone({ freq: 140, to: 70, dur: 0.18, type: 'sine', vol: 0.4 }); noise({ dur: 0.1, from: 400, to: 200, vol: 0.12 }); },
  // ooh / eeh recognised: a little chime on that note, so you know it counted
  heard: (high) => { const f = high ? 988 : 294; tone({ freq: f, dur: 0.22, type: 'triangle', vol: 0.18 }); tone({ freq: f * 1.5, dur: 0.18, type: 'sine', vol: 0.06, delay: 0.05 }); },
};
export { tone, noise };
