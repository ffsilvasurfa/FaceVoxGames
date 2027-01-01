// The shape of each golf hole, in green units (100 = 1 unit in the 3D view; y gets smaller away from the tee).
// A green is a closed outline with a stone wall round it.
export const TEE = { x: 150, y: 480 };
export const EDGE = 30;            // how close to the stone wall the ball can get
const STEP = 2;

const lerp = (a, b, t) => a + (b - a) * t;

// A hole you follow: the ball rolls along the middle of the curve, so your aah only has to be long enough.
//   len    units along the curve from tee to cup
//   legs   [[distance, heading], …]: where it is pointing (degrees, 0 = straight up, + = right) as you go along
//   hills  [[distance of the top, how far it is from the foot to the top, height in 3D units], …]
//   tunnel [start, end]: a stone tunnel over the green (keep the heading steady there)
//   moat   [middle, half its width]: a little channel of water across the green, with a wooden bridge the ball always takes
//   rocks  [[distance, how far to the side (+ = right), radius], …]: boulders on the green that the curve goes round
// Returns { outline, path, tee, cup, hole, hills, tunnel, moat, rocks, height }: tee and cup are positions along `path`.
export function pathHole({ len, legs, hills = [], tunnel = null, moat = null, rocks = [], half: w0 = 74 }) {
  const rad = Math.PI / 180, before = 47, past = 54;
  const head = (s) => {
    let i = 0; while (i < legs.length - 1 && legs[i + 1][0] < s) i++;
    const a = legs[i], b = legs[i + 1];
    if (!b || s <= a[0]) return a[1] * rad;
    const t = (s - a[0]) / (b[0] - a[0]);
    return lerp(a[1], b[1], t * t * (3 - 2 * t)) * rad;
  };
  const walk = (from, to) => { // points along the middle, starting at the tee
    const d = Math.sign(to - from), pts = [{ ...TEE, s: 0 }];
    for (let s = 0; Math.abs(s) < Math.abs(to); s += d * STEP) {
      const p = pts[pts.length - 1], a = head(s);
      pts.push({ x: p.x + d * STEP * Math.sin(a), y: p.y - d * STEP * Math.cos(a), s: s + d * STEP });
    }
    return pts;
  };
  len = Math.round(len / STEP) * STEP;
  const path = [...walk(0, -before).slice(1).reverse(), ...walk(0, len + past)];
  path.forEach((p) => { p.a = head(p.s); });
  // Broad at the tee, gently in and out along the way, and a round end for the cup.
  const half = (s) => w0 + 8 * Math.cos(s / Math.max(40, len / Math.max(1, Math.round(len / 330))) * Math.PI * 2);
  const left = [], right = [];
  for (const p of path) {
    if (p.s < -5 || p.s > len + 25) continue;
    const w = half(p.s), nx = Math.cos(p.a), ny = Math.sin(p.a);
    right.push({ x: p.x + nx * w, y: p.y + ny * w }); left.push({ x: p.x - nx * w, y: p.y - ny * w });
  }
  const cap = (a, b, n = 20) => { // half circle from a round to b
    const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, r = Math.hypot(a.x - cx, a.y - cy), a0 = Math.atan2(a.y - cy, a.x - cx);
    return Array.from({ length: n - 1 }, (_, i) => { const t = a0 - (i + 1) / n * Math.PI; return { x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r }; });
  };
  const L = left.length - 1;
  const outline = [...right, ...cap(right[L], left[L]), ...left.reverse(), ...cap(left[L], right[0])];
  const at = (s) => path.findIndex((p) => Math.abs(p.s - s) <= STEP / 2);
  const cup = at(len);
  const ridges = hills.map(([s, w, h]) => { const p = path[at(s)]; return { s, w, h, x: p.x, y: p.y, ux: Math.sin(p.a), uy: -Math.cos(p.a) }; });
  let tun = null;
  if (tunnel) {
    const m = path[at(Math.round((tunnel[0] + tunnel[1]) / 2 / STEP) * STEP)];
    tun = { s0: tunnel[0], s1: tunnel[1], x: m.x, y: m.y, a: m.a, long: tunnel[1] - tunnel[0], wide: half(m.s) };
  }
  const spot = (s) => path[at(Math.round(s / STEP) * STEP)];
  let water = null;
  if (moat) { const p = spot(moat[0]); water = { s: moat[0], w: moat[1], x: p.x, y: p.y, ux: Math.sin(p.a), uy: -Math.cos(p.a), a: p.a, wide: half(p.s) }; }
  const boulders = rocks.map(([s, side, r]) => { const p = spot(s); return { x: p.x + Math.cos(p.a) * side, y: p.y + Math.sin(p.a) * side, r }; });
  return { outline: even(outline), path, tee: at(0), cup, hole: { x: path[cup].x, y: path[cup].y }, hills: ridges, tunnel: tun, moat: water, rocks: boulders, height: heightOf(ridges) };
}

// How high the ground is at a point. A hill is a smooth ridge straight across the green.
function heightOf(hills) {
  if (!hills.length) return () => 0;
  return (x, y) => {
    let h = 0;
    for (const r of hills) {
      const t = ((x - r.x) * r.ux + (y - r.y) * r.uy) / r.w;
      if (t > -1 && t < 1) h += r.h * (0.5 + 0.5 * Math.cos(t * Math.PI));
    }
    return h;
  };
}

// Crazy golf: a long, broad green with walls across it, and the cup tucked behind the last one. The ball goes
// straight and bounces off the stones. `sides`: which side each wall comes from (1 = right, -1 = left).
export function wallHole(sides) {
  const n = sides.length, gap = 250, first = 235, half = 124, top = TEE.y - first - gap * (n - 1) - 215;
  const left = [], right = [], wob = (y) => 9 * Math.sin(y / 62);
  for (let y = TEE.y + 24; y >= top + 50; y -= 8) { right.push({ x: 150 + half + wob(y), y }); left.push({ x: 150 - half + wob(y + 90), y }); }
  const cap = (a, b, dir) => Array.from({ length: 23 }, (_, i) => { // a rounded-off square end
    const t = (i + 1) / 24 * Math.PI, c = Math.cos(t), s = Math.sin(t), r = (v) => Math.sign(v) * Math.abs(v) ** 0.62;
    return { x: (a.x + b.x) / 2 + (a.x - b.x) / 2 * r(c), y: a.y + dir * 78 * r(s) };
  });
  const outline = [...right, ...cap(right[right.length - 1], left[left.length - 1], -1), ...left.reverse(), ...cap(left[left.length - 1], right[0], 1)];
  const walls = sides.map((side, i) => ({ side, x: side > 0 ? 128 : 10, y: TEE.y - first - gap * i, w: 162, h: 26 }));
  // Where to aim when the hole is out of sight, from the tee onwards: before, level with and just past each open end.
  // From anywhere on the green at least one of the next ones is in a straight line.
  const corners = walls.flatMap((w) => [82, 13, -52].map((d) => ({ x: 150 - w.side * 84, y: w.y + d })));
  const last = sides[n - 1];
  return { outline: even(outline), walls, hole: { x: 150 + last * 66, y: walls[n - 1].y - 168 }, corners, hills: [], tunnel: null, height: () => 0 };
}

// The same closed outline with evenly spaced points.
function even(pts, gap = 8) {
  const P = [...pts, pts[0]], cum = [0];
  for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y));
  const total = cum[cum.length - 1], n = Math.round(total / gap), out = [];
  for (let k = 0, i = 1; k < n; k++) {
    const s = k / n * total;
    while (cum[i] < s) i++;
    const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
    out.push({ x: P[i - 1].x + (P[i].x - P[i - 1].x) * t, y: P[i - 1].y + (P[i].y - P[i - 1].y) * t });
  }
  // Ease out the kinks, so the wall runs in smooth curves.
  let q = out;
  for (let k = 0; k < 14; k++) q = q.map((p, i) => {
    const a = q[(i + q.length - 1) % q.length], b = q[(i + 1) % q.length];
    return { x: (a.x + 2 * p.x + b.x) / 4, y: (a.y + 2 * p.y + b.y) / 4 };
  });
  return q;
}

// Is p on the green, at least `margin` from the wall?
export function onGreen(outline, p, margin = EDGE) {
  let inside = false, near = Infinity;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i], b = outline[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    near = Math.min(near, Math.hypot(a.x - p.x, a.y - p.y));
  }
  return inside && near >= margin;
}

// ---------- The course: nine holes, each longer than most of the ones before it (Fiona, 31 Dec) ----------
// An aah rolls the ball about 63 units a second. par = putts for full marks; take as many as you need.
// The planting changes along the way, as on a real links course (Fiona, 31 Dec): sea pinks on the clifftop turf,
// then gorse, then sandy ground with sea holly and marram grass. The last hole has a bit of everything.
// Each stretch has its own view of the sea too, and the early holes each bring something new: a bridge over a moat,
// then boulders, then a hill (Fiona, 1 Jan).
const CLIFFTOP = { scene: 'cliffs', plants: ['pinks', 'grass', 'pinks', 'rocks', 'daisies', 'pinks', 'marram'] };
const HEATH = { scene: 'bay', plants: ['gorse', 'grass', 'gorse', 'bush', 'gorse', 'rocks', 'grass'] };
const DUNES = { scene: 'dunes', plants: ['holly', 'marram', 'holly', 'pinks', 'marram', 'rocks'], sand: true };
const ALL = { plants: ['pinks', 'gorse', 'holly', 'marram', 'pinks', 'gorse', 'rocks'], scene: 'dunes', sand: true };
export const PRACTICE_HOLE = () => ({ ...pathHole({ len: 170, legs: [[0, -14], [170, 16]] }), ...CLIFFTOP });
export const COURSE = [
  { par: 1, make: () => ({ ...pathHole({ len: 120, legs: [[0, -24], [120, -8]] }), ...CLIFFTOP }) },
  { par: 1, make: () => ({ ...pathHole({ len: 300, legs: [[0, 14], [190, 14], [290, -24]], moat: [130, 34] }), ...CLIFFTOP }) },
  { par: 2, make: () => ({ ...pathHole({ len: 430, half: 86, legs: [[0, -34], [70, -34], [240, 42], [290, 42], [420, -20]], rocks: [[150, 54, 27], [176, 62, 18], [300, -52, 26]] }), ...CLIFFTOP }) },
  { par: 2, make: () => ({ ...pathHole({ len: 480, legs: [[0, 10], [320, 10], [470, -28]], hills: [[215, 95, 0.5]] }), ...HEATH }) },
  { par: 2, make: () => ({ ...wallHole([1]), ...HEATH }) },
  { par: 2, make: () => ({ ...pathHole({ len: 600, legs: [[0, 32], [80, 32], [230, -10], [420, -10], [580, 30]], tunnel: [255, 365] }), ...HEATH }) },
  { par: 3, make: () => ({ ...pathHole({ len: 720, legs: [[0, -8], [310, -8], [450, 34], [710, 34]], hills: [[190, 90, 0.46]], moat: [540, 38] }), ...DUNES }) },
  { par: 3, make: () => ({ ...wallHole([-1, 1]), ...DUNES }) },
  { par: 3, make: () => ({ ...pathHole({ len: 900, legs: [[0, -34], [60, -34], [230, 12], [430, 12], [560, -14], [780, -14], [890, 20]], hills: [[330, 90, 0.5]], tunnel: [590, 700] }), ...ALL }) },
];
