// Face Mirror and Face Moves (18 Dec, from Sarah's feedback): the live face mesh from the website's
// muscles page, inside the app. Shared logic, no drawing here.
//
// Every frame the 478 face points from the camera are lined up with the standard face model, so
// moving or turning the head doesn't count. Each point is then compared with where it sat when the
// face was relaxed: that is how far it moved (cm). A 2D fit from the model back to the screen lets
// us draw each movement as an arrow on top of the person's own face, and make it bigger (Boost).
// Nothing is stored except each part's personal best movement (one number per part).
import { CANON_TRIANGLES } from '../engine/face-canon.js';
import { alignTo, STABLE, N } from '../muscles/track.js';

export { N };

// Parts of the face for the Face Moves game (and the Mirror's "what's moving" caption).
// pts: landmark numbers on both sides. target: a first goal, in cm of average movement, before we
// know the person's own range.
export const PARTS = [
  { id: 'brows', name: 'Eyebrows up', icon: '🤨', say: 'Lift your eyebrows', target: 0.35,
    pts: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46, 300, 293, 334, 296, 336, 285, 295, 282, 283, 276] },
  { id: 'smile', name: 'Big smile', icon: '😁', say: 'Smile wide', target: 0.4,
    pts: [61, 291, 76, 306, 62, 292, 184, 408, 77, 307, 146, 375] },
  { id: 'cheeks', name: 'Cheeks up', icon: '😊', say: 'Push your cheeks up', target: 0.22,
    pts: [50, 101, 118, 117, 123, 205, 187, 280, 330, 347, 346, 352, 425, 411] },
  { id: 'kiss', name: 'Kiss', icon: '😗', say: 'Push your lips forward', target: 0.35,
    pts: [0, 17, 37, 267, 84, 314, 13, 14, 39, 269, 181, 405, 40, 270, 91, 321] },
  { id: 'open', name: 'Mouth open', icon: '😮', say: 'Open your mouth wide', target: 0.7,
    pts: [152, 148, 377, 176, 400, 200, 199, 175, 18, 83, 313, 201, 421] },
  { id: 'eyes', name: 'Eyes shut tight', icon: '😣', say: 'Squeeze your eyes shut', target: 0.22,
    pts: [159, 145, 386, 374, 158, 153, 385, 380, 160, 144, 387, 373] },
  { id: 'nose', name: 'Nose wrinkle', icon: '😖', say: 'Wrinkle your nose', target: 0.14,
    pts: [129, 358, 48, 278, 115, 344, 49, 279, 64, 294] },
];
export const part = (id) => PARTS.find((p) => p.id === id);

// Unique triangle edges of the mesh, as pairs of point numbers.
export const EDGES = (() => {
  const seen = new Set(), out = [];
  for (let t = 0; t < CANON_TRIANGLES.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = CANON_TRIANGLES[t + k], b = CANON_TRIANGLES[t + (k + 1) % 3];
      const key = a < b ? a * 1000 + b : b * 1000 + a;
      if (!seen.has(key)) { seen.add(key); out.push(a, b); }
    }
  }
  return Uint16Array.from(out);
})();

const RELAX_FRAMES = 24;
const DEADZONE = 0.03; // cm: tracking jitter below this is ignored

// Reads the face points each frame. map(x, y) turns a camera-picture position (0..1) into a screen
// position [sx, sy] (already mirrored).
export function createMeshReader() {
  const r = {
    present: false,
    needRelax: true, relaxProgress: 0, relaxed: null,
    disp: new Float32Array(N * 3),   // smoothed movement from the relaxed face (cm, model space)
    mag: new Float32Array(N),        // length of each movement (cm)
    screen: new Float32Array(N * 2), // where each point is on screen now
    move: new Float32Array(N * 2),   // each movement turned into screen pixels
  };
  const aligned = new Float32Array(478 * 3);
  let obs = new Float32Array(478 * 3), relaxSum = null, relaxCount = 0;

  r.relax = () => { r.needRelax = true; relaxSum = null; relaxCount = 0; r.relaxProgress = 0; };

  r.update = (lm, vw, vh, map) => {
    if (!lm || lm.length < N) { r.present = false; return; }
    r.present = true;
    if (obs.length < lm.length * 3) obs = new Float32Array(lm.length * 3);
    for (let i = 0; i < lm.length; i++) {
      obs[i * 3] = lm[i].x * vw; obs[i * 3 + 1] = -lm[i].y * vh; obs[i * 3 + 2] = -lm[i].z * vw;
    }
    alignTo(obs, Math.min(lm.length, 478), aligned);
    for (let i = 0; i < N; i++) {
      const [sx, sy] = map(lm[i].x, lm[i].y);
      r.screen[i * 2] = sx; r.screen[i * 2 + 1] = sy;
    }
    if (r.needRelax) {
      if (!relaxSum) relaxSum = new Float64Array(N * 3);
      for (let i = 0; i < N * 3; i++) relaxSum[i] += aligned[i];
      relaxCount++;
      r.relaxProgress = relaxCount / RELAX_FRAMES;
      if (relaxCount >= RELAX_FRAMES) {
        r.relaxed = Float32Array.from(relaxSum, (v) => v / relaxCount);
        r.needRelax = false;
        r.disp.fill(0); r.mag.fill(0); r.move.fill(0);
      }
      return;
    }
    const rel = r.relaxed;
    for (let i = 0; i < N * 3; i++) {
      let d = aligned[i] - rel[i];
      const a = Math.abs(d);
      d = a < DEADZONE ? 0 : Math.sign(d) * (a - DEADZONE);
      r.disp[i] += (d - r.disp[i]) * 0.45;
    }
    // Model -> screen as one complex number A (scale + turn): screen = A * model + B, fitted on
    // the points that don't move with expressions.
    let mcx = 0, mcy = 0, scx = 0, scy = 0;
    for (const i of STABLE) { mcx += aligned[i * 3]; mcy += aligned[i * 3 + 1]; scx += r.screen[i * 2]; scy += r.screen[i * 2 + 1]; }
    const n = STABLE.length;
    mcx /= n; mcy /= n; scx /= n; scy /= n;
    let re = 0, im = 0, den = 0;
    for (const i of STABLE) {
      const u = aligned[i * 3] - mcx, v = aligned[i * 3 + 1] - mcy;
      const p = r.screen[i * 2] - scx, q = r.screen[i * 2 + 1] - scy;
      re += p * u + q * v; im += q * u - p * v; den += u * u + v * v;
    }
    const ar = re / den, ai = im / den;
    for (let i = 0; i < N; i++) {
      const dx = r.disp[i * 3], dy = r.disp[i * 3 + 1], dz = r.disp[i * 3 + 2];
      r.mag[i] = Math.hypot(dx, dy, dz);
      r.move[i * 2] = ar * dx - ai * dy;
      r.move[i * 2 + 1] = ai * dx + ar * dy;
    }
  };

  // Average movement (cm) of a part's points.
  r.partMove = (p) => {
    let s = 0;
    for (const i of p.pts) s += r.mag[i];
    return s / p.pts.length;
  };
  // Average movement over the whole face (cm).
  r.faceMove = () => { let s = 0; for (let i = 0; i < N; i++) s += r.mag[i]; return s / N; };

  return r;
}

// Goal for a part: a bit under the person's own best so far (so everyone can reach it and it grows
// with them), or the first goal if they haven't done it yet. Never below a third of the first goal,
// so tracking wobble alone can't count.
export function goalFor(p, best) {
  const b = best && best[p.id];
  const g = b ? b * 0.8 : p.target;
  return Math.max(p.target / 3, Math.min(p.target * 2.5, g));
}

// New personal best after a session: moves up to what they reached, eases down slowly if they had a
// weaker day (so one great day doesn't set a goal they can't meet for weeks).
export function newBest(old, reached) {
  if (!old) return reached;
  return reached >= old ? reached : old * 0.9 + reached * 0.1;
}

// Pick the parts for one session (a fixed order would get boring; the smile and eyebrows always come).
export function sessionParts(count = 5) {
  const rest = PARTS.filter((p) => p.id !== 'smile' && p.id !== 'brows').sort(() => Math.random() - 0.5);
  return [part('smile'), part('brows'), ...rest].slice(0, count).sort(() => Math.random() - 0.5);
}
