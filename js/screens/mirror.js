// Face Mirror and Face Moves (18 Dec, Sarah's feedback): the wireframe face from the website's
// muscles page, live on your own face.
//   Mirror (tool, always open): your camera picture with the 478-point mesh on top, zoomed in on your
//     face. Points that move light up from white to orange, so you can see how much (or how little)
//     each part of your face really moves. Buttons: camera picture on/off (mesh on its own), arrows,
//     Boost x2, and "relax" to take a fresh relaxed face.
//   Face Moves (game): one part of the face glows on the mesh ("Lift your eyebrows"); move that part
//     until its bar fills, twice, then relax. Five parts a session. Goals adapt: they start from a
//     first guess, then sit a little under your own best, and ease off gently if you're stuck, so
//     smaller movers still finish and bigger movers are pushed. One tap to start, then hands-free.
// Nothing is recorded except one number per face part (your best movement), kept on this device.
import { h, $, sleep, clamp } from '../ui/dom.js';
import { waitTap } from '../ui/ready.js';
import { sfx } from '../ui/sound.js';
import { recordGame } from '../progress.js';
import { celebration } from '../ui/art.js';
import { createMeshReader, EDGES, PARTS, N, goalFor, newBest, sessionParts } from '../games/face-mesh.js';

const REPS = 2;          // holds per part
const HOLD_MS = 500;     // the part must stay at its goal this long
const EASE_AFTER_MS = 8000, EASE_EVERY_MS = 5000, EASE_BY = 0.85; // stuck? the goal gently comes down
const HOT_CM = 0.45;     // movement that shows fully orange
const ARROW_X = 2.5;     // arrows are drawn this much longer than the movement

export function faceMirror(app, { game = false } = {}) {
  const el = h(`
    <section class="screen fm${game ? ' fm-game' : ''}">
      <div class="fm-stage" id="stage">
        <canvas id="cv" aria-label="Your face with the tracking mesh"></canvas>
        <div class="fm-status" id="status"></div>
        <div class="fm-caption" id="caption"></div>
        <div class="fm-meter" aria-hidden="true"><div id="meter"></div></div>
        <div class="slots-party" id="party" hidden></div>
      </div>
      ${game ? `
      <div class="fm-task" id="task" hidden>
        <span class="fm-task-icon" id="ticon"></span>
        <div class="fm-task-main"><div class="fm-task-say" id="tsay"></div>
          <div class="fm-bar"><div id="tbar"></div><i id="tgoal"></i></div></div>
        <div class="fm-reps" id="reps"></div>
      </div>` : ''}
      <div class="fm-controls">
        <button class="fm-btn" id="cam" aria-pressed="true" aria-label="Show my camera picture">📷</button>
        <button class="fm-btn" id="arrows" aria-pressed="false" aria-label="Show movement arrows">↗️</button>
        <button class="fm-btn" id="boost" aria-pressed="false" aria-label="Make movements twice as big">×2</button>
        <button class="fm-btn" id="relax" aria-label="Relax and start again">😌↺</button>
      </div>
    </section>`);
  app.root.append(el);
  const stage = $(el, '#stage'), cv = $(el, '#cv'), ctx = cv.getContext('2d');
  const statusEl = $(el, '#status'), caption = $(el, '#caption'), meter = $(el, '#meter'), party = $(el, '#party');
  const opts = { cam: true, arrows: false, boost: false };
  const toggle = (id) => {
    const b = $(el, '#' + id);
    b.onclick = () => { opts[id] = !opts[id]; b.setAttribute('aria-pressed', opts[id]); };
  };
  toggle('cam'); toggle('arrows'); toggle('boost');

  const reader = createMeshReader();
  $(el, '#relax').onclick = () => reader.relax();
  const video = app.engine.video;

  // Canvas size follows the stage (sharp on phones).
  let W = 0, H = 0;
  const resize = () => {
    const r = stage.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const ro = new ResizeObserver(resize); ro.observe(stage); resize();

  // Zoom: the face fills most of the stage, even with the phone 70-90 cm away. Smoothed so it's calm.
  const view = { cx: 0, cy: 0, s: 0 };
  function updateView(lm, vw, vh) {
    let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
    for (let i = 0; i < N; i += 3) { const p = lm[i]; if (p.x < x0) x0 = p.x; if (p.x > x1) x1 = p.x; if (p.y < y0) y0 = p.y; if (p.y > y1) y1 = p.y; }
    const cx = (x0 + x1) / 2 * vw, cy = (y0 + y1) / 2 * vh;
    const size = Math.max((x1 - x0) * vw / 0.8 * (H / W), (y1 - y0) * vh) || vh;
    const cover = Math.max(W / vw, H / vh);
    const s = Math.max(cover, (H * 0.78) / size);
    if (!view.s) { view.cx = cx; view.cy = cy; view.s = s; }
    view.cx += (cx - view.cx) * 0.12; view.cy += (cy - view.cy) * 0.12; view.s += (s - view.s) * 0.08;
  }
  const map = (vw, vh) => (x, y) => [W / 2 - (x * vw - view.cx) * view.s, H / 2 + (y * vh - view.cy) * view.s];

  // ---------- Drawing ----------
  let focus = null, focusPulse = 0;   // game: the part to move now
  const COLS = ['rgba(255,255,255,.42)', '#ffd27a', '#ffa23d', '#ff6a2c'];
  const COLS_DARK = ['rgba(150,200,255,.5)', '#ffd27a', '#ffa23d', '#ff6a2c'];
  const P = new Float32Array(N * 2);
  function draw(now) {
    ctx.clearRect(0, 0, W, H);
    const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
    if (opts.cam && view.s && video.readyState >= 2) {
      ctx.save();
      ctx.translate(W / 2, H / 2); ctx.scale(-view.s, view.s);
      ctx.drawImage(video, -view.cx, -view.cy);
      ctx.restore();
      ctx.fillStyle = 'rgba(10,25,45,.28)'; ctx.fillRect(0, 0, W, H); // dim a little so the mesh shows
    } else {
      ctx.fillStyle = '#10243a'; ctx.fillRect(0, 0, W, H);
    }
    if (!reader.present) return;
    const k = opts.boost ? 1 : 0;
    for (let i = 0; i < N; i++) {
      P[i * 2] = reader.screen[i * 2] + reader.move[i * 2] * k;
      P[i * 2 + 1] = reader.screen[i * 2 + 1] + reader.move[i * 2 + 1] * k;
    }
    const lw = Math.max(0.6, Math.min(1.6, view.s * 0.9));
    const cols = opts.cam ? COLS : COLS_DARK;
    // Edges, grouped by how much their points move.
    for (let lvl = 0; lvl < 4; lvl++) {
      ctx.beginPath();
      for (let e = 0; e < EDGES.length; e += 2) {
        const a = EDGES[e], b = EDGES[e + 1];
        const m = (reader.mag[a] + reader.mag[b]) / 2 / HOT_CM;
        const l = m < 0.15 ? 0 : m < 0.45 ? 1 : m < 0.8 ? 2 : 3;
        if (l !== lvl) continue;
        ctx.moveTo(P[a * 2], P[a * 2 + 1]); ctx.lineTo(P[b * 2], P[b * 2 + 1]);
      }
      ctx.strokeStyle = cols[lvl]; ctx.lineWidth = lvl ? lw * 1.6 : lw;
      ctx.stroke();
    }
    // The part to move glows (game).
    if (focus) {
      focusPulse = 0.6 + 0.4 * Math.sin(now / 260);
      ctx.fillStyle = `rgba(80,220,255,${0.55 + 0.35 * focusPulse})`;
      for (const i of focus.pts) { ctx.beginPath(); ctx.arc(P[i * 2], P[i * 2 + 1], lw * 3.2, 0, 7); ctx.fill(); }
    }
    // Arrows: from where each point sat relaxed, ARROW_X times the movement.
    if (opts.arrows) {
      ctx.strokeStyle = '#ff5a2c'; ctx.fillStyle = '#ff5a2c'; ctx.lineWidth = lw * 1.3;
      for (let i = 0; i < N; i += 2) {
        if (reader.mag[i] < 0.08) continue;
        const x0 = reader.screen[i * 2] - reader.move[i * 2], y0 = reader.screen[i * 2 + 1] - reader.move[i * 2 + 1];
        const dx = reader.move[i * 2] * ARROW_X, dy = reader.move[i * 2 + 1] * ARROW_X;
        const len = Math.hypot(dx, dy);
        if (len < 3) continue;
        const x1 = x0 + dx, y1 = y0 + dy, ux = dx / len, uy = dy / len, hs = Math.min(7, len * 0.4);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - ux * hs - uy * hs * 0.6, y1 - uy * hs + ux * hs * 0.6);
        ctx.lineTo(x1 - ux * hs + uy * hs * 0.6, y1 - uy * hs - ux * hs * 0.6); ctx.fill();
      }
    }
  }

  // ---------- Each frame ----------
  let faceMax = 0.15, partNow = 0;
  const unsub = app.engine.onFrame((f) => {
    const lm = f.landmarks;
    const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
    if (f.facePresent && lm) { updateView(lm, vw, vh); reader.update(lm, vw, vh, map(vw, vh)); }
    else reader.present = false;
    if (!f.faceReady) statusEl.textContent = 'Starting face tracking…';
    else if (!reader.present) statusEl.textContent = '📱🙂 Looking for your face…';
    else if (reader.needRelax) statusEl.textContent = 'Relax your face' + '.'.repeat(1 + Math.floor(reader.relaxProgress * 3));
    else statusEl.textContent = '';
    const ready = reader.present && !reader.needRelax;
    const fm = ready ? reader.faceMove() : 0;
    faceMax = Math.max(faceMax * 0.999, fm);
    meter.style.height = clamp(fm / faceMax) * 100 + '%';
    if (!game) {
      // Name the part that is moving most (compared with what that part usually moves).
      let best = null, bestR = 0.45;
      if (ready) for (const p of PARTS) { const r = reader.partMove(p) / p.target; if (r > bestR) { bestR = r; best = p; } }
      caption.textContent = best ? `${best.icon} ${best.name}` : ready ? 'Make a face: smile, frown, raise your eyebrows…' : '';
    }
    partNow = ready && focus ? reader.partMove(focus) : 0;
    draw(f.now);
  });

  let alive = true;
  async function waitReady() { while (alive && !(reader.present && !reader.needRelax)) await sleep(80); }

  // ---------- Face Moves game ----------
  if (game) (async () => {
    const task = $(el, '#task'), tsay = $(el, '#tsay'), ticon = $(el, '#ticon'), tbar = $(el, '#tbar'), tgoal = $(el, '#tgoal'), repsEl = $(el, '#reps');
    caption.textContent = 'Move the glowing part of your face';
    await waitTap(stage, { float: true });
    if (!alive) return;
    reader.relax();
    await waitReady();
    caption.textContent = '';
    const best = { ...(app.store.profile().faceMovesBest || {}) };
    const parts = sessionParts(5);
    const result = [];
    let eased = 0;
    for (const p of parts) {
      if (!alive) return;
      let goal = goalFor(p, best);
      let reached = 0, done = 0;
      focus = p; task.hidden = false;
      ticon.textContent = p.icon; tsay.textContent = p.say;
      repsEl.innerHTML = Array.from({ length: REPS }, () => '<span></span>').join('');
      tgoal.style.left = '80%';
      while (done < REPS && alive) {
        // Move and hold.
        let held = 0, t0 = performance.now(), lastEase = t0, last = t0;
        while (alive) {
          await sleep(40);
          const now = performance.now(), dt = now - last; last = now;
          if (!reader.present) { t0 += dt; lastEase += dt; continue; } // no face: the clock waits
          reached = Math.max(reached, partNow);
          tbar.style.width = clamp(partNow / goal * 0.8) * 100 + '%';
          held = partNow >= goal ? held + dt : Math.max(0, held - dt * 2);
          tbar.parentElement.classList.toggle('on', partNow >= goal);
          if (held >= HOLD_MS) break;
          if (now - t0 > EASE_AFTER_MS && now - lastEase > EASE_EVERY_MS && goal > p.target / 3 + 1e-6) {
            goal = Math.max(p.target / 3, goal * EASE_BY); lastEase = now; eased++;
          }
        }
        if (!alive) return;
        done++;
        repsEl.children[done - 1].classList.add('on');
        sfx.ding();
        tsay.textContent = 'And relax';
        tbar.parentElement.classList.remove('on');
        // Relax before the next one: the part comes back down (or a few seconds pass).
        const r0 = performance.now();
        let calm = 0;
        while (alive && performance.now() - r0 < 4000) {
          await sleep(40);
          tbar.style.width = clamp(partNow / goal * 0.8) * 100 + '%';
          calm = partNow < goal * 0.35 ? calm + 40 : 0;
          if (calm >= 400 && performance.now() - r0 > 1200) break;
        }
        tsay.textContent = p.say;
      }
      result.push({ id: p.id, reached: +reached.toFixed(3), goal: +goal.toFixed(3) });
      best[p.id] = +newBest(best[p.id], reached).toFixed(3);
      focus = null;
      party.innerHTML = celebration(`${p.icon} ✔`); party.hidden = false;
      await sleep(1400);
      party.hidden = true; party.innerHTML = '';
    }
    if (!alive) return;
    app.store.saveProfile({ faceMovesBest: best });
    const summary = { parts: result.length, eased, moves: result };
    const progress = recordGame('moves', summary);
    app.go('results', { game: 'moves', summary, progress });
  })();

  return () => { alive = false; unsub(); ro.disconnect(); };
}
