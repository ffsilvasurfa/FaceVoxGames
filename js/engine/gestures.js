// Face moves as "hold, then relax" triggers: smile, frown, ooh, eeh and lion face (tongue out / mouth wide).
// Each move has a strength 0..1 (relative to the player's relaxed face), turns ON above a
// threshold and fires when the player relaxes again (OFF threshold), so nothing triggers by accident.
// Only one move at a time: whichever started first.
// Frown uses the brow-lowering blendshapes (and mouth corners down); lion face uses tongueOut or a wide-open jaw,
// because the tongue blendshape is weak on many phones.
const avg = (b, a, c) => ((b[a] || 0) + (b[c] || 0)) / 2;

// How strongly the brows are pulled down (a frown), from several face cues. Exported for calibration.
export function browRaw(b = {}) {
  return Math.max(avg(b, 'browDownLeft', 'browDownRight'), avg(b, 'mouthFrownLeft', 'mouthFrownRight') * 0.8, avg(b, 'noseSneerLeft', 'noseSneerRight') * 0.7);
}

// Mouth shapes for 'ooh' and 'eeh' (Fiona, 19 Dec: frowns were unreliable). No sound is needed, only the shape.
//   pk = lips pushed forward and rounded (ooh), st = lips spread wide (eeh),
//   wr = mouth width / face width from the face points (narrower for ooh, wider for eeh).
// Using the face points as well as the blendshapes makes it work on faces where the blendshapes are weak.
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export function mouthRaw(f) {
  const b = f.blend || {}, L = f.landmarks;
  let wr = 0;
  if (L && L[291]) { const face = dist(L[234], L[454]); if (face > 0) wr = dist(L[61], L[291]) / face; }
  return {
    pk: Math.max(b.mouthPucker || 0, (b.mouthFunnel || 0) * 0.9),
    st: Math.max(avg(b, 'mouthStretchLeft', 'mouthStretchRight'), (f.smileRaw || 0) * 0.8),
    wr,
  };
}
// How far from the relaxed face (rest) the mouth is towards 'ooh' and towards 'eeh' (0 = relaxed).
// A width change of 10% counts about the same as 0.3 of a blendshape.
export function vowelScores(r, rest) {
  const dw = rest.wr > 0 && r.wr > 0 ? (r.wr - rest.wr) / rest.wr : 0;
  return {
    ooh: Math.max(0, r.pk - rest.pk, -dw * 3),
    eeh: Math.max(0, r.st - rest.st, dw * 3),
  };
}

// Options: holdMs = how long a move must be held to count; on/off override the thresholds per move.
// vowels: true = 'go' is an ooh and 'turn' is an eeh (Beetle) instead of smile and frown.
// vowelCal = { rest: mouthRaw at rest, ooh, eeh: your own biggest scores } from a quick check.
export function createGestures(cal, { moves: initialMoves = ['go', 'turn', 'eat'], onFire, onChange, frown = null, vowels = false, vowelCal = null, holdMs = 200, on = {}, off = {} } = {}) {
  let moves = initialMoves;
  let frownCal = frown; // { rest, max } from the player's own frown, if measured
  const span = Math.max(0.05, cal.max - cal.rest);
  // Relaxed-face baseline for frown and lion face, learned in the first moments (and slowly afterwards).
  let base = null, n = 0;
  const strength = { go: 0, turn: 0, eat: 0 };
  let active = null, since = 0, cooldownUntil = 0;
  const ON = { go: 0.45, turn: 0.4, eat: 0.5, ...on }, OFF = { go: 0.3, turn: 0.25, eat: 0.3, ...off };

  let vCal = vowelCal;
  function raw(f) {
    const b = f.blend || {};
    return {
      brow: browRaw(b),
      lion: Math.max(b.tongueOut || 0, b.jawOpen || 0),
      ...mouthRaw(f),
    };
  }
  function update(f) {
    if (!f.facePresent) return strength;
    const r = raw(f);
    if (!base) base = { ...r };
    if (n < 60 && !active) { ++n; for (const k of ['brow', 'lion', 'pk', 'st', 'wr']) base[k] += (r[k] - base[k]) / n; }
    strength.eat = Math.max(0, (r.lion - base.lion) / 0.45);
    if (vowels) {
      // 1.0 = your own biggest ooh / eeh from the check; otherwise a generous default.
      const v = vowelScores(r, vCal ? vCal.rest : base);
      strength.go = v.ooh / Math.max(0.06, vCal ? vCal.ooh : 0.3);
      strength.turn = v.eeh / Math.max(0.06, vCal ? vCal.eeh : 0.3);
      // an open jaw (lion face) narrows and rounds the mouth a little: don't count it as an ooh
      if (strength.eat > 0.4) strength.go *= 0.4;
      // the two shapes are opposites: whichever is clearly bigger wins
      if (strength.go > strength.turn) strength.turn *= 0.3; else strength.go *= 0.3;
    } else {
      strength.go = Math.max(0, (f.smileRaw - cal.rest) / span);
      // With a personal frown calibration, 1.0 = your own strongest frown; otherwise a generous default.
      strength.turn = frownCal ? Math.max(0, (r.brow - frownCal.rest) / Math.max(0.04, frownCal.max - frownCal.rest)) : Math.max(0, (r.brow - base.brow) / 0.3);
    }
    for (const m of ['go', 'turn', 'eat']) if (!moves.includes(m)) strength[m] = 0;
    // a big smile also lifts the brows/jaw a little: don't let it count as the others
    if (!vowels && strength.go > 0.4) { strength.turn *= 0.3; strength.eat *= 0.6; }
    if (f.now < cooldownUntil) return strength;
    if (!active) {
      const m = moves.find((k) => strength[k] > ON[k]);
      if (m) { active = m; since = f.now; onChange && onChange(m); }
    } else if (strength[active] < OFF[active]) {
      const m = active, held = f.now - since;
      active = null; onChange && onChange(null);
      cooldownUntil = f.now + 350;
      if (held > holdMs) onFire && onFire(m);
    }
    return strength;
  }
  return { update, strength, get active() { return active; }, get since() { return since; }, reset() { active = null; }, setMoves(m) { moves = m; active = null; }, setFrown(fc) { frownCal = fc; }, setVowels(vc) { vCal = vc; } };
}
