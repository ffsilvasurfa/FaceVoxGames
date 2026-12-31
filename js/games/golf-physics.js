// How a golf ball travels: straight on until it meets the stones, then it bounces off at the matching angle,
// and if it reaches the cup it drops in, however hard it was hit (Fiona, 31 Dec: no skating over the hole).
// All in green units (golf-holes.js).
const GAP = 14;      // the ball's middle stays this far from the stones (its own radius and a bit)
const CUP = 17;      // passing this close to the middle of the cup, the ball drops
const STEP = 2;

// The nearest point of the stone edge to p.
function nearest(outline, p) {
  let best = { d: Infinity };
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[j], b = outline[i], dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    const x = a.x + dx * t, y = a.y + dy * t, d = Math.hypot(p.x - x, p.y - y);
    if (d < best.d) best = { d, x, y };
  }
  return best;
}

// Follow a ball hit from `from` towards `to`. Returns the putt as a line:
//   at(d)   the point d units along it
//   max     how long the line is (it ends in the cup if the ball gets that far)
//   target  the distance at which it drops into the cup, or null if this line misses it
//   bounces [{ d, x, y }] where it hits the stones
export function traceRoll({ outline, walls = [], hole }, from, to, length) {
  const L = Math.hypot(to.x - from.x, to.y - from.y) || 1;
  let vx = (to.x - from.x) / L, vy = (to.y - from.y) / L, p = { ...from }, target = null;
  const pts = [p], bounces = [];
  for (let d = 0; d < length; d += STEP) {
    let n = { x: p.x + vx * STEP, y: p.y + vy * STEP };
    const near = nearest(outline, n);
    let hit = null;
    if (near.d < GAP) {
      const nx = (p.x - near.x), ny = (p.y - near.y), l = Math.hypot(nx, ny) || 1, dot = (vx * nx + vy * ny) / l;
      if (dot < 0) { vx -= 2 * dot * nx / l; vy -= 2 * dot * ny / l; hit = near; }
    }
    for (const wall of walls) if (n.x > wall.x - GAP && n.x < wall.x + wall.w + GAP && n.y > wall.y - GAP && n.y < wall.y + wall.h + GAP) {
      const side = p.x <= wall.x - GAP || p.x >= wall.x + wall.w + GAP;
      if (side) vx = (p.x < wall.x ? -1 : 1) * Math.abs(vx); else vy = (p.y < wall.y ? -1 : 1) * Math.abs(vy);
      hit = { x: side ? (p.x < wall.x ? wall.x : wall.x + wall.w) : p.x, y: side ? p.y : (p.y < wall.y ? wall.y : wall.y + wall.h) };
    }
    if (hit) { bounces.push({ d, x: hit.x, y: hit.y }); n = { x: p.x + vx * STEP, y: p.y + vy * STEP }; }
    p = n; pts.push(p);
    if (Math.hypot(p.x - hole.x, p.y - hole.y) < CUP) { // over the lip: the last few points curl to the middle
      const m = Math.max(1, Math.round(Math.hypot(p.x - hole.x, p.y - hole.y) / STEP));
      for (let i = 1; i <= m; i++) pts.push({ x: p.x + (hole.x - p.x) * i / m, y: p.y + (hole.y - p.y) * i / m });
      target = (pts.length - 1) * STEP;
      break;
    }
  }
  const max = (pts.length - 1) * STEP;
  const at = (d) => {
    const f = Math.max(0, Math.min(pts.length - 1.001, d / STEP)), i = Math.floor(f), a = pts[i], b = pts[i + 1];
    return { x: a.x + (b.x - a.x) * (f - i), y: a.y + (b.y - a.y) * (f - i) };
  };
  return { at, max, target, bounces };
}
