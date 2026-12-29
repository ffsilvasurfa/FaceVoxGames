// The shape of each golf hole, in green units (100 = 1 unit in the 3D view; y gets smaller away from the tee).
// A green is a closed outline with a stone wall round it. On an ordinary hole it winds, and the ball rolls
// along the middle of the curve, so holding your aah for `sec` seconds always reaches the hole.
export const TEE = { x: 150, y: 480 };
export const EDGE = 30;            // how close to the stone wall the ball can get
const STEP = 2;

// A winding hole: `len` along the curve from tee to cup, `angle` its general direction and `bend` how much
// it winds (degrees). Returns { outline, path, tee, cup, hole }: tee and cup are positions along `path`.
export function windingHole(len, angle, bend) {
  const rad = Math.PI / 180, before = 47, past = 54;
  const swing = Math.max(200, len * 0.95);
  const head = (s) => (angle + bend * Math.sin(Math.min(1, Math.max(0, s / len)) * len / swing * Math.PI * 2)) * rad;
  const walk = (from, to) => { // points along the middle, starting at the tee
    const d = Math.sign(to - from), pts = [{ ...TEE, s: 0 }];
    for (let s = 0; Math.abs(s) < Math.abs(to); s += d * STEP) {
      const p = pts[pts.length - 1], a = head(s);
      pts.push({ x: p.x + d * STEP * Math.sin(a), y: p.y - d * STEP * Math.cos(a), s: s + d * STEP, a });
    }
    return pts;
  };
  const path = [...walk(0, -before).slice(1).reverse(), ...walk(0, len + past)];
  path.forEach((p) => { p.a = head(p.s); });
  // Broad at the tee, a waist in the middle, and a round end for the cup.
  const half = (s) => {
    const k = Math.min(1, Math.max(0, s / (len + 25)));
    const waist = Math.sin(k * Math.PI) ** 2 * Math.min(1, len / 200);
    return 82 - 8 * k - 27 * waist;
  };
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
  const cup = at(Math.round(len / STEP) * STEP);
  return { outline: even(outline), path, tee: at(0), cup, hole: { x: path[cup].x, y: path[cup].y } };
}

// Crazy golf: a broad green with a wall across it and the cup tucked behind. side: 1 = wall from the right, -1 = left.
export function wallHole(side) {
  const pts = [[150, 548], [235, 532], [262, 455], [256, 385], [284, 313], [287, 210], [278, 105], [222, 38], [140, 42], [74, 112], [32, 205], [20, 300], [44, 385], [40, 460], [70, 532]];
  const f = (x) => (side > 0 ? x : 300 - x);
  const ctrl = pts.map(([x, y]) => ({ x: f(x), y }));
  if (side < 0) ctrl.reverse();
  const outline = [], n = ctrl.length;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [ctrl[(i + n - 1) % n], ctrl[i], ctrl[(i + 1) % n], ctrl[(i + 2) % n]];
    for (let k = 0; k < 14; k++) {
      const t = k / 14, c = (a, b, cc, d) => 0.5 * (2 * b + (cc - a) * t + (2 * a - 5 * b + 4 * cc - d) * t * t + (3 * b - a - 3 * cc + d) * t ** 3);
      outline.push({ x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  const x0 = 132, x1 = 290;
  return {
    outline: even(outline),
    wall: { x: side > 0 ? x0 : 300 - x1, y: 300, w: x1 - x0, h: 26 },
    hole: { x: f(226), y: 120 }, corner: { x: f(72), y: 250 },
  };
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
