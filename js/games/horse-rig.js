// Show Jumping: the horse's skeleton, its poses and the jump geometry. No drawing here, so it can be
// checked by itself (tools/check-horse.mjs proves the horse never touches a fence).
//
// Everything is in one unit, "u": the horse is about 170 u from tail to nose and 68 u from back to hoof.
// The screen picks ONE scale for u, so the jump can never come out shorter than the horse (that was
// the cow's bug: the cow was sized by screen height but its jump by screen width).
//
// Horse faces right. Origin = middle of the barrel. y grows downwards (canvas style).
export const GROUND = 68;                 // hoof soles when standing
export const NOSE = 98, TAIL = -72;       // furthest points forward and back
export const UPPER = 28, LOWER = 30;      // leg segments
// [shoulder or hip x, y, front?, near side?]
export const LEGS = [
  { id: 'hf', x: -32, y: 8, front: false, near: false },
  { id: 'ff', x: 26, y: 10, front: true, near: false },
  { id: 'hn', x: -40, y: 8, front: false, near: true },
  { id: 'fn', x: 34, y: 10, front: true, near: true },
];
// Belly and chest outline points, for the clearance check (the legs are checked separately).
export const BODY_LOW = [[-44, 18], [-20, 22], [0, 22], [20, 20], [30, 18], [46, 4], [-56, 0], [92, -30]];

const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

// Leg angles: up = upper segment from vertical (+ swings forward), lo = lower segment relative to the upper.
// gait: 'stand' | 'walk' (phase in radians) | 'crouch' (k 0..1) | 'fly' (t 0..1) | 'land' (k 0..1)
export function legPose(leg, gait, v = 0) {
  if (gait === 'walk') {
    const ph = v + (leg.front ? 0 : Math.PI) + (leg.near ? 0 : Math.PI * 0.5);
    const up = 0.42 * Math.sin(ph);
    const lift = Math.max(0, Math.cos(ph));               // the leg coming forward bends
    return { up, lo: leg.front ? -0.9 * lift : -0.55 * lift + 0.15 };
  }
  if (gait === 'crouch') {
    const k = ease(v), st = legPose(leg, 'stand');
    return leg.front ? { up: lerp(st.up, 0.35, k), lo: lerp(st.lo, -0.25, k) } : { up: lerp(st.up, 0.45, k), lo: lerp(st.lo, -0.55, k) };
  }
  if (gait === 'fly') {
    // forelegs fold up under the chest, hind legs trail out behind, then the forelegs reach for the ground
    const t = v;
    if (leg.front) {
      const tuck = t < 0.7 ? ease(Math.min(1, t / 0.3)) : 1 - ease((t - 0.7) / 0.3);
      return { up: lerp(0.35, 1.35, tuck) + (t > 0.7 ? 0.35 * ease((t - 0.7) / 0.3) : 0), lo: lerp(-0.25, -2.4, tuck) };
    }
    const trail = t < 0.25 ? ease(t / 0.25) : t > 0.75 ? 1 - ease((t - 0.75) / 0.25) * 0.6 : 1;
    return { up: lerp(0.45, -1.05, trail), lo: lerp(-0.55, 0.15, trail) - 0.3 * (t > 0.75 ? ease((t - 0.75) / 0.25) : 0) };
  }
  if (gait === 'land') {
    const k = ease(v), from = legPose(leg, 'fly', 1), st = legPose(leg, 'stand');
    return { up: lerp(from.up, st.up, k), lo: lerp(from.lo, st.lo, k) };
  }
  // standing: a slight bend at the fetlock in front and the hock angle behind, so legs don't look like posts
  return leg.front ? { up: 0.03, lo: -0.06 } : { up: -0.2, lo: 0.24 };
}

// Knee and hoof of one leg, in horse space (before the body's pitch).
export function legPoints(leg, pose) {
  const kx = leg.x + Math.sin(pose.up) * UPPER, ky = leg.y + Math.cos(pose.up) * UPPER;
  const a = pose.up + pose.lo;
  return { knee: [kx, ky], hoof: [kx + Math.sin(a) * LOWER, ky + Math.cos(a) * LOWER] };
}

// Body pitch: nose up while gathering and at take-off, level at the top, nose down for landing.
export const flyPitch = (t) => -0.28 * Math.cos(Math.PI * t);
function pitchOf(gait, v) {
  if (gait === 'crouch') return -0.28 * ease(v);
  if (gait === 'fly') return flyPitch(v);
  if (gait === 'land') return 0.28 * (1 - ease(v));
  return 0;
}

export function rotate([x, y], a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
}

// Lowest hoof (largest y) once the body is pitched.
function lowestHoof(gait, v, pitch) {
  let m = -Infinity;
  for (const leg of LEGS) m = Math.max(m, rotate(legPoints(leg, legPose(leg, gait, v)).hoof, pitch)[1]);
  return m;
}

// The whole pose: body pitch, each leg, and dy (shift down, in u) that keeps the hooves on the ground
// while standing, walking, gathering and landing. In the air dy fades out, then back in for landing.
export function poseAt(gait, v = 0) {
  const pitch = pitchOf(gait, v);
  const legs = LEGS.map((leg) => legPose(leg, gait, v));
  let dy;
  if (gait === 'fly') {
    const f0 = GROUND - lowestHoof('fly', 0, pitchOf('fly', 0)), f1 = GROUND - lowestHoof('fly', 1, pitchOf('fly', 1));
    dy = f0 * (1 - ease(Math.min(1, v / 0.25))) + f1 * ease(Math.max(0, (v - 0.75) / 0.25));
  } else dy = GROUND - lowestHoof(gait, v, pitch);
  return { gait, pitch, legs, dy };
}

// Every low point of the horse (hooves, knees, belly, chest, muzzle) in horse space, at flight moment t.
export function lowPoints(t) {
  const pose = poseAt('fly', t), pts = [];
  LEGS.forEach((leg, i) => { const p = legPoints(leg, pose.legs[i]); pts.push(p.hoof, p.knee); });
  for (const b of BODY_LOW) pts.push(b);
  return pts.map((p) => { const r = rotate(p, pose.pitch); return [r[0], r[1] + pose.dy]; });
}

// A fence in u, drawn the usual side-on way: rails across the screen between two posts.
// front/back are the outer ends of the rails (and posts), relative to the fence centre.
// Upright: one set of rails. Oxer: a wider spread fence (two sets of rails).
export function fenceShape(kind, height) {
  const half = kind === 'oxer' ? 32 : 18;
  return { kind, height, front: -half, back: half };
}

// Where the horse stops (fence centre this far ahead of the barrel middle) and how far it flies.
export const GAP = 22;     // the smallest clear space between horse and fence at any moment, in u
export function jumpPlan(fence) {
  const stopAhead = NOSE + GAP + 10 - fence.front;               // nose well short of the fence
  const landAhead = TAIL - GAP - 60 - fence.back;                // trailing hind legs well past it (negative = behind)
  return { stopAhead, landAhead, dist: stopAhead - landAhead };
}

// Horse height above the ground at flight moment t, for a jump of peak height `peak`.
export const lift = (t, peak) => Math.sin(Math.PI * t) * peak;

// Smallest peak that keeps every low point at least GAP above any fence part it passes over.
// Points beside the fence (not above it) don't need to be high, so only those over it are checked.
export function minPeak(fence, plan = jumpPlan(fence)) {
  let need = 0;
  for (let i = 1; i < 100; i++) {
    const t = i / 100, s = Math.sin(Math.PI * t);
    const ahead = plan.stopAhead - plan.dist * t;      // fence centre relative to the barrel middle
    for (const [x, y] of lowPoints(t)) {
      const rel = x - ahead;                             // point position relative to the fence centre
      if (rel < fence.front - GAP || rel > fence.back + GAP) continue;
      // point height above ground = lift - (y - GROUND); it must be >= height + GAP
      need = Math.max(need, (fence.height + GAP + (y - GROUND)) / s);
    }
  }
  return Math.ceil(need);
}

// Lowest clear space between horse and fence over a whole jump (used by the check script).
export function worstGap(fence, peak, plan = jumpPlan(fence)) {
  let worst = Infinity;
  for (let i = 0; i <= 400; i++) {
    const t = i / 400;
    const ahead = plan.stopAhead - plan.dist * t;
    for (const [x, y] of lowPoints(t)) {
      const rel = x - ahead;
      const h = lift(t, peak) - (y - GROUND);         // height of this point above the ground
      const dx = rel < fence.front ? fence.front - rel : rel > fence.back ? rel - fence.back : 0;
      const dy = h - fence.height;
      worst = Math.min(worst, dx > 0 ? (dy >= 0 ? Math.hypot(dx, dy) : dx) : dy);
    }
  }
  return worst;
}
