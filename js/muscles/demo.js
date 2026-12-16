// A built-in demo for visitors without a camera (or who'd rather not use it): the face cycles
// through a few expressions made from hand-placed pulls on the standard face model.
import { CANON_POINTS } from '../engine/face-canon.js';
import { N } from './track.js';

const P = (i) => [CANON_POINTS[i * 3], CANON_POINTS[i * 3 + 1], CANON_POINTS[i * 3 + 2]];

// Each pull: a landmark, a movement (cm, person's right side; mirrored for the left unless
// `mid`), and how far around it the skin follows (cm).
const EXPRESSIONS = [
  { name: 'Big smile', blend: { mouthSmileLeft: 0.85, mouthSmileRight: 0.85, cheekSquintLeft: 0.4, cheekSquintRight: 0.4, eyeSquintLeft: 0.35, eyeSquintRight: 0.35 },
    pulls: [[61, [-0.75, 0.75, -0.35], 1.4], [205, [-0.25, 0.45, 0.15], 1.6], [145, [0, 0.18, 0], 0.7], [17, [0, -0.15, 0], 1, 'mid'], [0, [0, 0.12, 0], 0.8, 'mid']] },
  { name: 'Eyebrows up', blend: { browInnerUp: 0.9, browOuterUpLeft: 0.8, browOuterUpRight: 0.8 },
    pulls: [[105, [0, 0.75, 0.05], 1.8], [66, [0, 0.7, 0.05], 1.6], [159, [0, 0.25, 0], 0.7], [69, [0, 0.3, 0], 2]] },
  { name: 'Frown', blend: { browDownLeft: 0.8, browDownRight: 0.8, noseSneerLeft: 0.3, noseSneerRight: 0.3 },
    pulls: [[107, [0.3, -0.45, 0.1], 1.1], [105, [0.1, -0.25, 0], 1.4], [168, [0, -0.1, 0.1], 0.8, 'mid']] },
  { name: 'Sad mouth', blend: { mouthFrownLeft: 0.6, mouthFrownRight: 0.6, mouthShrugLower: 0.4 },
    pulls: [[61, [0.1, -0.55, 0], 1.2], [17, [0, 0.2, 0.15], 1, 'mid'], [200, [0, 0.25, 0.2], 1.3, 'mid']] },
  { name: 'Pucker (oo)', blend: { mouthPucker: 0.9, mouthFunnel: 0.4 },
    pulls: [[61, [0.85, 0.05, 0.4], 1.1], [0, [0, -0.05, 0.6], 1.2, 'mid'], [17, [0, 0.1, 0.6], 1.2, 'mid']] },
  { name: 'Aah (open)', blend: { jawOpen: 0.8, mouthLowerDownLeft: 0.5, mouthLowerDownRight: 0.5, mouthStretchLeft: 0.3, mouthStretchRight: 0.3 },
    pulls: 'jaw' },
];

const sym = (() => {
  // Mirror partner of each point.
  const m = new Int16Array(N);
  for (let i = 0; i < N; i++) {
    const [x, y, z] = P(i);
    let best = i, bd = 1e9;
    for (let j = 0; j < N; j++) {
      const [a, b, c] = P(j);
      const d = (a + x) ** 2 + (b - y) ** 2 + (c - z) ** 2;
      if (d < bd) { bd = d; best = j; }
    }
    m[i] = best;
  }
  return m;
})();

function field(ex) {
  const d = new Float32Array(N * 3);
  if (ex.pulls === 'jaw') {
    // Lower jaw swings down: points below the lip line move down, more towards the chin.
    const lipY = P(14)[1], chinY = P(152)[1];
    for (let i = 0; i < N; i++) {
      const [x, y] = P(i);
      if (y > lipY + 0.2) continue;
      const t = Math.min(1, (lipY + 0.2 - y) / 0.7);
      const side = Math.max(0, 1 - Math.max(0, Math.abs(x) - 4.5) / 2.5);
      d[i * 3 + 1] = -1.6 * t * side * (0.6 + 0.4 * Math.min(1, (lipY - y) / (lipY - chinY)));
      d[i * 3 + 2] = -0.35 * t * side;
    }
    return d;
  }
  const pulls = [];
  for (const [i, v, r, mid] of ex.pulls) {
    pulls.push([P(i), v, r]);
    if (!mid && sym[i] !== i) pulls.push([P(sym[i]), [-v[0], v[1], v[2]], r]);
  }
  for (let i = 0; i < N; i++) {
    const p = P(i);
    for (const [c, v, r] of pulls) {
      const w = Math.exp(-((p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2) / (2 * r * r));
      d[i * 3] += v[0] * w; d[i * 3 + 1] += v[1] * w; d[i * 3 + 2] += v[2] * w;
    }
  }
  return d;
}

const FIELDS = EXPRESSIONS.map(field);
const HOLD = 2.6, MOVE = 0.9, REST = 1.0; // seconds
const CYCLE = MOVE + HOLD + MOVE + REST;

// Fills `out` (movement per point) and returns { blend, name } for time t (seconds).
export function demoFrame(t, out) {
  t = Math.max(0, t);
  const k = Math.floor(t / CYCLE) % EXPRESSIONS.length;
  const s = t % CYCLE;
  let a = s < MOVE ? s / MOVE : s < MOVE + HOLD ? 1 : s < 2 * MOVE + HOLD ? 1 - (s - MOVE - HOLD) / MOVE : 0;
  a = a * a * (3 - 2 * a);
  const f = FIELDS[k];
  for (let i = 0; i < f.length; i++) out[i] = f[i] * a;
  const blend = {};
  for (const key in EXPRESSIONS[k].blend) blend[key] = EXPRESSIONS[k].blend[key] * a;
  return { blend, name: EXPRESSIONS[k].name, amount: a };
}
