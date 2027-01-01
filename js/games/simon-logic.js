// Copycat (was Smile Simon): the rules and the face-move reader (no screen code here).
//
// Four face moves the face tracker (MediaPipe blendshapes) sees well with the phone 70-90 cm away:
//   smile  - mouth corners up (mouthSmileLeft/Right): the strongest, most reliable signal
//   brows  - eyebrows up (browInnerUp, browOuterUpLeft/Right)
//   kiss   - lips pushed forward (mouthPucker, a little of mouthFunnel)
//   lion   - 'lion face': mouth wide open with the tongue out. The tracker has a tongueOut value,
//            but it stays near zero for most people, so the wide-open jaw (jawOpen) does the work
//            and tongueOut only helps when it shows up.
// Winks are left out: many people can't wink, and a normal blink would look like one.
//
// Every move is measured against the player's own relaxed face and their own biggest version of
// it (learned at the start), so small movements count as much as big ones. A move counts when it
// is clearly the strongest one and is held briefly; then the face must relax before the next one.
export const MOVES = ['smile', 'brows', 'kiss', 'lion'];

export const MOVE_INFO = {
  smile: { name: 'Smile', face: { smileL: 1, smileR: 1 }, colour: '#e8bd55', note: 0 },
  brows: { name: 'Eyebrows up', face: { raise: 1 }, colour: '#8fb4c9', note: 1 },
  kiss: { name: 'Kiss', face: { pucker: 1 }, colour: '#e0978a', note: 2 },
  lion: { name: 'Lion face', face: { tongue: 1, raise: 0.5 }, colour: '#9db878', note: 3 },
};

const avg = (b, a, c) => ((b[a] || 0) + (b[c] || 0)) / 2;

// Raw 0..1 values for each move from one frame of blendshapes.
export function faceRaw(b = {}) {
  return {
    smile: avg(b, 'mouthSmileLeft', 'mouthSmileRight'),
    brows: Math.max(b.browInnerUp || 0, avg(b, 'browOuterUpLeft', 'browOuterUpRight')),
    kiss: Math.max(b.mouthPucker || 0, (b.mouthFunnel || 0) * 0.8),
    lion: Math.max(b.jawOpen || 0, b.tongueOut || 0),
  };
}

// Smallest change from the relaxed face that we trust as a real move (below this it's tracker noise).
export const MIN_DELTA = { smile: 0.08, brows: 0.07, kiss: 0.08, lion: 0.1 };

// Value at quantile q of a list (0.5 = median).
export function quantile(vals, q) {
  if (!vals.length) return 0;
  const v = [...vals].sort((a, b) => a - b);
  return v[Math.min(v.length - 1, Math.floor(v.length * q))];
}

// Build the player's calibration from their relaxed face (rest) and their best try at each move.
// Moves whose change is too small to see reliably are left out of today's game.
export function buildCalibration(rest, peaks) {
  const cal = { rest: {}, span: {}, moves: [] };
  for (const m of MOVES) {
    cal.rest[m] = rest[m] || 0;
    const d = (peaks[m] ?? 0) - cal.rest[m];
    cal.span[m] = Math.max(MIN_DELTA[m], d);
    if (d >= MIN_DELTA[m]) cal.moves.push(m);
  }
  // Too few moves seen (e.g. poor light): play with all four on generous default ranges.
  if (cal.moves.length < 2) {
    cal.moves = [...MOVES];
    for (const m of MOVES) cal.span[m] = Math.max(cal.span[m], 0.25);
    cal.fallback = true;
  }
  return cal;
}

// Reads moves frame by frame. update(raw, now, expect) returns { strength, fired, phase }.
// phase 'relax': waiting for a relaxed face; 'ready': watching for a move; 'holding': a move is building.
// The expected move is accepted more easily than a wrong one, so a wobbly try isn't punished.
export const READER = {
  on: 0.45, margin: 0.12,          // expected move: 45% of your own biggest, and clearly the strongest
  wrongOn: 0.6, wrongMargin: 0.3,  // a different move must be much clearer before it counts as a mistake
  holdMs: 350,                     // held this long
  wrongHoldMs: 1200,               // a wrong move must be held much longer: a slow start can pass through other faces
  off: 0.3, neutralMs: 300,        // then relax: every move below 30% for a moment
};

export function createReader(cal, opts = {}) {
  const R = { ...READER, ...opts };
  const strength = {};
  let phase = 'relax', cand = null, since = 0, calmSince = null, relaxStart = null;
  function update(raw, now, expect = null, moves = cal.moves) {
    for (const m of MOVES) strength[m] = moves.includes(m) ? Math.max(0, (raw[m] - cal.rest[m]) / cal.span[m]) : 0;
    let fired = null;
    if (phase === 'relax') {
      if (relaxStart == null) relaxStart = now;
      // If someone's face can't quite settle, the bar for 'relaxed' eases a little after a few seconds.
      const off = R.off + Math.min(0.2, Math.max(0, now - relaxStart - 3000) / 10000);
      const calm = moves.every((m) => strength[m] < off);
      if (calm) { if (calmSince == null) calmSince = now; if (now - calmSince >= R.neutralMs) { phase = 'ready'; calmSince = null; relaxStart = null; } }
      else calmSince = null;
      return { strength, fired, phase };
    }
    // Strongest move and the gap to the next one.
    const ranked = moves.slice().sort((a, b) => strength[b] - strength[a]);
    const top = ranked[0], gap = strength[top] - (strength[ranked[1]] || 0);
    const ok = (m) => (m === expect || !expect
      ? strength[m] >= R.on && strength[m] - Math.max(0, ...moves.filter((k) => k !== m).map((k) => strength[k])) >= R.margin
      : strength[m] >= R.wrongOn && strength[m] - Math.max(0, ...moves.filter((k) => k !== m).map((k) => strength[k])) >= R.wrongMargin
        && strength[expect] < R.on);
    // The expected move gets first look, even when another move is a touch stronger.
    const m = expect && ok(expect) ? expect : ok(top) && gap > 0 ? top : null;
    if (m && m === cand) {
      if (now - since >= (expect && m !== expect ? R.wrongHoldMs : R.holdMs)) { fired = m; phase = 'relax'; cand = null; }
    } else if (m) { cand = m; since = now; phase = 'holding'; }
    else if (cand && strength[cand] < R.on * 0.8) { cand = null; phase = 'ready'; }
    return { strength, fired, phase: fired ? 'relax' : phase, holding: cand, heldFor: cand ? now - since : 0 };
  }
  return { update, strength, reset(p = 'relax') { phase = p; cand = null; calmSince = null; relaxStart = null; }, get phase() { return phase; } };
}

// Add one more move to the sequence (never the same move twice in a row: easier to see and to copy).
export function extend(seq, moves, rnd = Math.random) {
  const pool = moves.filter((m) => m !== seq[seq.length - 1]);
  return [...seq, pool[Math.floor(rnd() * pool.length)]];
}

// The game's own level sets where the sequence starts, so regular players aren't held back.
export const startLength = (level) => (level >= 5 ? 3 : level >= 3 ? 2 : 1);
export const MAX_LENGTH = 8;   // a session ends when you copy 8 in a row...
export const TRIES = 2;        // ...or after two goes at the same round

// Learning a move from someone who may start late and build up slowly. `vals` is the change from their
// relaxed face, frame by frame.
// Settled: the face is clearly made, has been held for a moment, and has stopped growing.
export function moveSettled(vals) {
  const N = 45;
  if (vals.length < N * 2) return false;
  const recent = vals.slice(-N), best = Math.max(...vals), before = Math.max(...vals.slice(0, -N));
  return best > 0.12 && recent.every((x) => x > best * 0.7) && before > best * 0.94;
}
// Their biggest version of it, counted only over the frames where they were making it, so the time
// they took to get going doesn't pull it down.
export function movePeak(vals) {
  const best = Math.max(0, ...vals), active = vals.filter((x) => x > best * 0.5);
  return active.length >= 10 ? quantile(active, 0.8) : quantile(vals, 0.9);
}
