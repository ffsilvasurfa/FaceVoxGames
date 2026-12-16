// Ten-pin bowling physics, flat on the lane (no 3D maths here, so it can be tested on its own).
// Distances in metres: x across the lane (+ = right as you look down it), d down the lane from
// the foul line. The lane is shorter than a real one (8 m to the head pin, not 18 m) so the
// pins stay big on a phone screen. Pins are circles that slide, bump and topple; a toppling pin
// also knocks over standing pins in the way of its fall ("pin action"), which keeps it lively.
export const LANE = {
  half: 0.5325,          // half the lane's width
  gutter: 0.23,          // width of each gutter
  D0: 8.0,               // foul line to head pin
  deckEnd: 9.05,         // end of the pin deck (pins past here drop into the pit)
  ballR: 0.109,
  pinR: 0.061,
  pinH: 0.38,
  spacing: 0.3048,       // 12 inches between pin centres
};
const ROW = LANE.spacing * Math.cos(Math.PI / 6);
const MB = 7, MP = 1.6;               // masses (kg)
const FALL_SPEED = 0.28;              // a standing pin knocked faster than this (m/s) topples
const TOPPLE_S = 0.32;                // time for a pin to fall flat
const PERP = 0.13;                    // a falling pin knocks standing pins this close to its line of fall
const LYING_R = 0.095;                // a tumbling or lying pin is longer, so it sweeps a wider circle

// Pin spots, numbered 1-10 as in a real rack (1 = head pin, 7-10 = back row, left to right).
export function rack(jitter = 0.004, rnd = Math.random) {
  const pins = [];
  let n = 1;
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i <= k; i++) {
      const x = (i - k / 2) * LANE.spacing, d = LANE.D0 + k * ROW;
      pins.push({ n: n++, x: x + (rnd() - 0.5) * jitter, d: d + (rnd() - 0.5) * jitter, vx: 0, vd: 0, state: 'up', tilt: 0, fx: 0, fd: 1, t: 0, hits: null });
    }
  }
  return pins;
}

// One roll. aimX = where the ball crosses the head pin's line; speed in m/s.
export function createRoll(pins, { aimX, speed = 5, bumpers = false }) {
  const ang = Math.atan2(aimX, LANE.D0);
  const ball = { x: 0, d: 0.35, vx: Math.sin(ang) * speed, vd: Math.cos(ang) * speed, spin: 0, gutter: false, gone: false, sink: 0 };
  const events = [];
  let time = 0, firstHit = -1, quiet = 0;
  const live = () => pins.filter((p) => p.state !== 'gone');

  function topple(p, fx, fd) {
    if (p.state !== 'up') return;
    const m = Math.hypot(fx, fd) || 1;
    p.state = 'falling'; p.fx = fx / m; p.fd = fd / m; p.t = 0;
    // Standing pins in the path of the falling pin get knocked when its top reaches them.
    p.hits = pins.filter((q) => q !== p && q.state === 'up').map((q) => {
      const ox = q.x - p.x, od = q.d - p.d;
      const along = ox * p.fx + od * p.fd, perp = Math.abs(ox * p.fd - od * p.fx);
      return along > 0 && along < LANE.pinH + LANE.pinR && perp < PERP ? { q, along } : null;
    }).filter(Boolean);
    events.push({ type: 'fall', pin: p.n });
  }

  // Elastic-ish bump between two circles.
  function collide(a, ma, ra, b, mb, rb, e) {
    const dx = b.x - a.x, dd = b.d - a.d, dist = Math.hypot(dx, dd), min = ra + rb;
    if (dist >= min || dist === 0) return false;
    const nx = dx / dist, nd = dd / dist;
    // push apart
    const over = min - dist, tot = ma + mb;
    a.x -= nx * over * mb / tot; a.d -= nd * over * mb / tot;
    b.x += nx * over * ma / tot; b.d += nd * over * ma / tot;
    const rel = (b.vx - a.vx) * nx + (b.vd - a.vd) * nd;
    if (rel >= 0) return false;
    const j = -(1 + e) * rel / (1 / ma + 1 / mb);
    a.vx -= j * nx / ma; a.vd -= j * nd / ma;
    b.vx += j * nx / mb; b.vd += j * nd / mb;
    return Math.abs(rel);
  }

  function step(dt) {
    time += dt;
    // ---- ball
    if (!ball.gone) {
      ball.x += ball.vx * dt; ball.d += ball.vd * dt;
      ball.spin += Math.hypot(ball.vx, ball.vd) * dt / LANE.ballR;
      const edge = LANE.half - LANE.ballR * 0.35;
      if (!ball.gutter && Math.abs(ball.x) > edge && ball.d < LANE.D0 - 0.2) {
        if (bumpers) { ball.x = Math.sign(ball.x) * edge; ball.vx = -ball.vx * 0.6; events.push({ type: 'bumper' }); }
        else { ball.gutter = true; ball.vx = 0; events.push({ type: 'gutter' }); }
      }
      if (ball.gutter) {
        const gx = Math.sign(ball.x) * (LANE.half + LANE.gutter / 2);
        ball.x += (gx - ball.x) * Math.min(1, dt * 10);
        ball.sink = Math.min(1, ball.sink + dt * 6);
      }
      if (ball.d > LANE.deckEnd + 0.4) { ball.gone = true; events.push({ type: 'pit' }); }
    }
    // ---- pins
    for (const p of pins) {
      if (p.state === 'gone') continue;
      p.x += p.vx * dt; p.d += p.vd * dt;
      const sp = Math.hypot(p.vx, p.vd);
      const fric = p.state === 'up' ? 3.5 : 1.6; // fallen pins skid further
      if (sp > 0) { const k = Math.max(0, sp - fric * dt) / sp; p.vx *= k; p.vd *= k; }
      if (p.state === 'falling') {
        p.t += dt;
        p.tilt = Math.min(Math.PI / 2, (p.t / TOPPLE_S) ** 1.6 * Math.PI / 2);
        const reach = Math.sin(p.tilt) * LANE.pinH;
        p.hits = p.hits.filter(({ q, along }) => {
          if (reach < along) return true;
          if (q.state === 'up') { q.vx += p.fx * 0.9; q.vd += p.fd * 0.9; topple(q, q.vx, q.vd); }
          return false;
        });
        if (p.tilt >= Math.PI / 2) p.state = 'down';
      } else if (p.state === 'up' && sp > FALL_SPEED) topple(p, p.vx, p.vd);
      // off the deck: into the gutter or the pit
      if (Math.abs(p.x) > LANE.half + 0.03 || p.d > LANE.deckEnd) {
        if (p.state === 'up') events.push({ type: 'fall', pin: p.n });
        p.state = 'gone'; p.vx = p.vd = 0;
      }
    }
    // ---- collisions
    const ps = live();
    if (!ball.gone && !ball.gutter) {
      for (const p of ps) {
        const r = collide(ball, MB, LANE.ballR, p, MP, LANE.pinR, 0.75);
        if (r) {
          if (firstHit < 0) firstHit = time;
          // a little scatter so no two rolls are the same
          p.vx += (Math.random() - 0.5) * 0.4;
          events.push({ type: 'hit', pin: p.n, v: r });
        }
      }
    }
    for (let i = 0; i < ps.length; i++) for (let k = i + 1; k < ps.length; k++) {
      const a = ps[i], b = ps[k];
      const r = collide(a, MP, a.state === 'up' ? LANE.pinR : LYING_R, b, MP, b.state === 'up' ? LANE.pinR : LYING_R, 0.6);
      if (r > 0.3) events.push({ type: 'clack', v: r });
    }
    // ---- finished? (ball gone and everything still)
    const moving = ps.some((p) => p.state === 'falling' || Math.hypot(p.vx, p.vd) > 0.05);
    quiet = ball.gone && !moving ? quiet + dt : 0;
  }

  return {
    ball, events, step,
    get done() { return quiet > 0.5 || time > 9; },
    get knocked() { return pins.filter((p) => p.state !== 'up').length; },
  };
}

// Run a whole roll without drawing (for tests and tuning).
export function simulate(pins, opts) {
  const r = createRoll(pins, opts);
  while (!r.done) r.step(1 / 120);
  return r;
}
