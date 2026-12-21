// Live face tracking for muscles.html. Everything runs in the browser: no picture, point or
// number leaves the device and nothing is stored.
//
// Each frame we take the 478 face points from MediaPipe, line them up with the standard face
// model (so moving or turning the head doesn't count as an expression), and compare them with
// the same points when the face was relaxed. The result is how far each point moved (cm), plus
// the blendshape scores with the relaxed face taken away.
import { CONFIG } from '../config.js';
import { CANON_POINTS } from '../engine/face-canon.js';

// Points that barely move with expressions (upper nose, forehead centre, temples, face sides),
// used to line up the head.
export const STABLE = [168, 6, 197, 195, 5, 4, 1, 9, 8, 151, 10, 109, 338, 67, 297, 133, 362, 127, 356, 234, 454, 93, 323, 98, 327, 2];

export const N = 468;

export function createTracker() {
  const t = {
    present: false,
    disp: new Float32Array(N * 3),       // smoothed movement of each point from the relaxed face (cm)
    iris: [null, null],                   // iris offsets from each eye's centre (person's right, left), cm
    blend: {},                            // blendshapes minus the relaxed face's
    relaxed: null,                        // relaxed point positions (aligned)
    relaxedBlend: null,
    needRelax: true,
    relaxProgress: 0,
  };
  let landmarker = null, video = null, lastTime = -1, lastRun = 0, lastTs = 0;
  let lib = null, fileset = null, delegate = 'GPU', framesNoFace = 0, switching = false, everFound = false;
  const aligned = new Float32Array(478 * 3);
  let relaxSum = null, relaxBlendSum = null, relaxCount = 0;
  const RELAX_FRAMES = 24;

  const opts = (d) => ({
    baseOptions: { modelAssetPath: CONFIG.faceModelUrl, delegate: d },
    runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true,
    minFaceDetectionConfidence: 0.4, minFacePresenceConfidence: 0.4, minTrackingConfidence: 0.4,
  });
  // Safari's GPU path for the face tracker is unreliable (it can start fine and then never find a
  // face, or throw), so Safari uses the CPU path, which is quick enough for one face.
  const isSafari = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|CriOS|Edg|Android/.test(navigator.userAgent);

  async function useCpu(why) {
    if (delegate === 'CPU' || switching) return;
    switching = true;
    console.warn('Face tracking: switching to CPU', why);
    try {
      const old = landmarker;
      landmarker = null;
      delegate = 'CPU';
      landmarker = await lib.FaceLandmarker.createFromOptions(fileset, opts('CPU'));
      if (old) try { old.close(); } catch (e) { /* ignore */ }
    } finally { switching = false; framesNoFace = 0; }
  }

  t.start = async (v) => {
    video = v;
    lib = await import(CONFIG.bundleUrl);
    fileset = await lib.FilesetResolver.forVisionTasks(CONFIG.wasmBase);
    delegate = isSafari ? 'CPU' : 'GPU';
    try { landmarker = await lib.FaceLandmarker.createFromOptions(fileset, opts(delegate)); }
    catch (e) {
      if (delegate === 'CPU') throw e;
      console.warn('GPU face tracking unavailable, using CPU', e);
      delegate = 'CPU';
      landmarker = await lib.FaceLandmarker.createFromOptions(fileset, opts('CPU'));
    }
  };

  t.relax = () => { t.needRelax = true; relaxSum = null; relaxCount = 0; t.relaxProgress = 0; };

  // Returns true when there was a new camera frame.
  t.sample = (nowMs) => {
    if (!landmarker || !video || video.readyState < 2) return false;
    // A new camera frame, or (for browsers whose camera clock doesn't tick) 50 ms since the last look.
    if (video.currentTime === lastTime && nowMs - lastRun < 50) return false;
    lastTime = video.currentTime; lastRun = nowMs;
    const ts = Math.max(lastTs + 1, Math.round(nowMs));   // must always go up
    lastTs = ts;
    let res;
    try { res = landmarker.detectForVideo(video, ts); }
    catch (e) { useCpu(e); return false; }
    // If the GPU path hasn't found a face once in ~6 s of frames, try the CPU path.
    if (res.faceLandmarks && res.faceLandmarks[0]) everFound = true;
    else if (!everFound && ++framesNoFace > 180 && delegate === 'GPU') useCpu('no face on GPU');
    const lm = res.faceLandmarks && res.faceLandmarks[0];
    const shapes = res.faceBlendshapes && res.faceBlendshapes[0];
    if (!lm || !shapes) { t.present = false; return true; }
    t.present = true;
    const W = video.videoWidth || 640, H = video.videoHeight || 480;
    const obs = new Float32Array(lm.length * 3);
    for (let i = 0; i < lm.length; i++) {
      obs[i * 3] = lm[i].x * W; obs[i * 3 + 1] = -lm[i].y * H; obs[i * 3 + 2] = -lm[i].z * W;
    }
    alignTo(obs, lm.length, aligned);
    const raw = {};
    for (const c of shapes.categories) raw[c.categoryName] = c.score;

    if (t.needRelax) {
      if (!relaxSum) { relaxSum = new Float64Array(478 * 3); relaxBlendSum = {}; }
      for (let i = 0; i < relaxSum.length; i++) relaxSum[i] += aligned[i];
      for (const k in raw) relaxBlendSum[k] = (relaxBlendSum[k] || 0) + raw[k];
      relaxCount++;
      t.relaxProgress = relaxCount / RELAX_FRAMES;
      if (relaxCount >= RELAX_FRAMES) {
        t.relaxed = Float32Array.from(relaxSum, (v) => v / relaxCount);
        t.relaxedBlend = {};
        for (const k in relaxBlendSum) t.relaxedBlend[k] = relaxBlendSum[k] / relaxCount;
        t.needRelax = false;
        t.disp.fill(0);
      }
      return true;
    }

    // Movement from the relaxed face, smoothed. Tiny jitter is ignored so Boost x3 stays calm.
    const r = t.relaxed;
    for (let i = 0; i < N * 3; i++) {
      let d = aligned[i] - r[i];
      const a = Math.abs(d);
      d = a < 0.03 ? 0 : Math.sign(d) * (a - 0.03);
      t.disp[i] += (d - t.disp[i]) * 0.45;
    }
    // Iris position inside each eye (only if the model gives iris points).
    if (lm.length >= 478) {
      // Iris 468 and 473 are matched to whichever eye they sit in.
      const a = irisOffset(aligned, 468, EYE_R), b = irisOffset(aligned, 473, EYE_L);
      const a2 = irisOffset(aligned, 468, EYE_L), b2 = irisOffset(aligned, 473, EYE_R);
      const len = (v) => Math.hypot(v[0], v[1]);
      if (len(a) + len(b) <= len(a2) + len(b2)) t.iris = [a, b]; else t.iris = [b2, a2];
    }
    // Blendshapes with the relaxed face's resting values taken away.
    const b = {};
    for (const k in raw) {
      const base = t.relaxedBlend[k] || 0;
      b[k] = Math.max(0, (raw[k] - base) / Math.max(0.2, 1 - base));
    }
    for (const k in b) t.blend[k] = (t.blend[k] || 0) + (b[k] - (t.blend[k] || 0)) * 0.5;
    return true;
  };

  return t;
}

// Eye outlines (person's right, then left).
export const EYE_R = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
export const EYE_L = [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249];

function irisOffset(p, irisIdx, eye) {
  // Where the iris sits relative to the eye corners now, so eye movement isn't boosted.
  let cx = 0, cy = 0;
  for (const i of eye) { cx += p[i * 3]; cy += p[i * 3 + 1]; }
  cx /= eye.length; cy /= eye.length;
  return [p[irisIdx * 3] - cx, p[irisIdx * 3 + 1] - cy];
}

// Similarity fit (scale, rotation, shift) of the observed points onto the standard face, using
// the stable points; then applies it to every observed point. Horn's quaternion method.
export function alignTo(obs, n, out) {
  let ca = [0, 0, 0], cb = [0, 0, 0];
  for (const i of STABLE) for (let k = 0; k < 3; k++) { ca[k] += obs[i * 3 + k]; cb[k] += CANON_POINTS[i * 3 + k]; }
  ca = ca.map((v) => v / STABLE.length); cb = cb.map((v) => v / STABLE.length);
  const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  let sa = 0, sb = 0;
  for (const i of STABLE) {
    const a = [obs[i * 3] - ca[0], obs[i * 3 + 1] - ca[1], obs[i * 3 + 2] - ca[2]];
    const b = [CANON_POINTS[i * 3] - cb[0], CANON_POINTS[i * 3 + 1] - cb[1], CANON_POINTS[i * 3 + 2] - cb[2]];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) M[r][c] += a[r] * b[c];
    sa += a[0] * a[0] + a[1] * a[1] + a[2] * a[2];
    sb += b[0] * b[0] + b[1] * b[1] + b[2] * b[2];
  }
  const [[Sxx, Sxy, Sxz], [Syx, Syy, Syz], [Szx, Szy, Szz]] = M;
  const Nm = [
    [Sxx + Syy + Szz, Syz - Szy, Szx - Sxz, Sxy - Syx],
    [Syz - Szy, Sxx - Syy - Szz, Sxy + Syx, Szx + Sxz],
    [Szx - Sxz, Sxy + Syx, -Sxx + Syy - Szz, Syz + Szy],
    [Sxy - Syx, Szx + Sxz, Syz + Szy, -Sxx - Syy + Szz],
  ];
  const [w, x, y, z] = topEigenvector4(Nm);
  const R = [
    [w * w + x * x - y * y - z * z, 2 * (x * y - w * z), 2 * (x * z + w * y)],
    [2 * (x * y + w * z), w * w - x * x + y * y - z * z, 2 * (y * z - w * x)],
    [2 * (x * z - w * y), 2 * (y * z + w * x), w * w - x * x - y * y + z * z],
  ];
  const s = Math.sqrt(sb / sa);
  for (let i = 0; i < n; i++) {
    const a0 = obs[i * 3] - ca[0], a1 = obs[i * 3 + 1] - ca[1], a2 = obs[i * 3 + 2] - ca[2];
    for (let k = 0; k < 3; k++) out[i * 3 + k] = s * (R[k][0] * a0 + R[k][1] * a1 + R[k][2] * a2) + cb[k];
  }
}

// Largest eigenvector of a symmetric 4x4 matrix (Jacobi rotations).
function topEigenvector4(A) {
  const a = A.map((r) => r.slice());
  const v = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (let sweep = 0; sweep < 12; sweep++) {
    let off = 0;
    for (let p = 0; p < 3; p++) for (let q = p + 1; q < 4; q++) off += a[p][q] * a[p][q];
    if (off < 1e-18) break;
    for (let p = 0; p < 3; p++) for (let q = p + 1; q < 4; q++) {
      if (Math.abs(a[p][q]) < 1e-20) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const tt = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(tt * tt + 1), s = tt * c;
      for (let k = 0; k < 4; k++) {
        const akp = a[k][p], akq = a[k][q];
        a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq;
      }
      for (let k = 0; k < 4; k++) {
        const apk = a[p][k], aqk = a[q][k];
        a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk;
      }
      for (let k = 0; k < 4; k++) {
        const vkp = v[k][p], vkq = v[k][q];
        v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq;
      }
    }
  }
  let best = 0;
  for (let i = 1; i < 4; i++) if (a[i][i] > a[best][best]) best = i;
  const q = [v[0][best], v[1][best], v[2][best], v[3][best]];
  const n = Math.hypot(...q);
  return q.map((x) => x / n);
}
