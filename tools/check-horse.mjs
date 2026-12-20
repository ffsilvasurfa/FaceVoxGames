// Checks that the Show Jumping horse always clears every fence with a gap, at every height and smile.
// Run: node tools/check-horse.mjs
import { fenceShape, jumpPlan, minPeak, worstGap, GAP } from '../js/games/horse-rig.js';
let ok = true;
for (const kind of ['upright', 'oxer']) {
  for (let h = 30; h <= 64; h += 2) {
    const f = fenceShape(kind, h), plan = jumpPlan(f), base = minPeak(f, plan);
    for (const bonus of [0, 15, 30]) {
      const gap = worstGap(f, base + bonus, plan);
      if (gap < GAP - 0.5) { ok = false; console.log(`FAIL ${kind} h=${h} peak=${base + bonus} gap=${gap.toFixed(1)}`); }
    }
    if (h % 10 === 0) console.log(`${kind} h=${h}: stop ${plan.stopAhead.toFixed(0)}u ahead, flies ${plan.dist.toFixed(0)}u, peak ${base}u, gap ${worstGap(f, base, plan).toFixed(1)}u`);
  }
}
console.log(ok ? 'OK: the horse never comes within ' + GAP + 'u of a fence' : 'FAILED');
process.exit(ok ? 0 : 1);
