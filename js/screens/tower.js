// Smile Tower. A new block waits at the side. SMILE and it slides across; RELAX and it stops
// and drops onto the tower. Only the part that lands on the block below stays; the overhang
// falls off, so the tower gets narrower (a near-perfect drop keeps the width). The wall is
// endless: you build until you choose to stop (finish flag, or simply stop smiling for a while),
// and its height is the score to beat. A dashed line marks your best ever height.
// A block that misses completely falls away and costs one of 3 lives; you try again with the same size.
// Game over after 3 misses, or when the top block gets too thin to build on (Fiona, 21 Dec).
// Smile on/off uses the raw (unsmoothed) smile with two thresholds, so stopping is noticed fast.
// With { demo: true } the teddy shows one block first (onboarding), then "Your turn".
import { h, $, sleep } from '../ui/dom.js';
import { recordGame, gameLevel } from '../progress.js';
import { store } from '../store.js';
import { createCharacter } from '../ui/character.js';
import { waitTap, demoMode } from '../ui/ready.js';
import { sfx } from '../ui/sound.js';

const IDLE_HINT = 12, IDLE_END = 25; // seconds with no new block before "smile to carry on", then the game finishes
const LIVES = 3, THIN = 0.05; // misses allowed; a top block narrower than this (under a tenth of the base) ends the game
const WIDE = 0.6; // base block width (fraction of the tower area)
// Your best wall height so far (older sessions counted placed blocks out of 10, which still counts).
export const bestHeight = () => Math.max(0, ...store.sessions().filter((s) => s.type === 'stack').map((s) => s.height ?? s.blocks ?? 0));
const ON = 0.45, OFF = 0.3;      // fraction of your calibrated big smile: start sliding above ON, stop below OFF
const BLOCK_H = 0.052;           // block height, fraction of the canvas height (small, so more of the wall shows)
const COLORS = [['#5cc0ff', '#2e94e6', '#1f6fb5'], ['#ffd54a', '#f2b400', '#c58f00'], ['#b99cff', '#8a6bef', '#5f45c4'], ['#7bd67a', '#3fae46', '#2c7f33'], ['#ff9fc4', '#ef6aa0', '#c24a7e']];

export function tower(app, { cal, demo = false }) {
  const level = gameLevel('stack');
  const speed = 0.32 + 0.04 * (level - 1); // tower widths per second while smiling
  const span = Math.max(0.05, cal.max - cal.rest);
  const el = h(`
    <section class="screen tower">
      <div class="tower-faces">
        <div class="tower-cam" id="camslot"></div>
        <div class="tower-you"><div id="you"></div></div>
      </div>
      <div class="tower-stage">
        <canvas id="cv" aria-label="Smile tower"></canvas>
        <div class="tower-count" id="count" aria-label="Wall height"></div>
        <button class="tower-finish" id="finish" aria-label="Finish" hidden>🏁</button>
        <div class="plane-demo" id="demo" hidden><div id="buddy"></div><div class="cue-say" id="demosay">Smile to slide</div></div>
      </div>
      <p class="feedback big" id="msg"></p>
      <div class="lost" id="lost" hidden>📱🙂</div>
    </section>`);
  app.root.append(el);
  const canvas = $(el, '#cv'), g = canvas.getContext('2d'), msg = $(el, '#msg'), count = $(el, '#count'), lost = $(el, '#lost');
  app.showCamera($(el, '#camslot'));
  const you = createCharacter('player', { label: 'You' });
  $(el, '#you').replaceWith(you.el);
  you.el.classList.add('tower-you-char');
  const buddy = createCharacter('mascot');
  buddy.el.classList.add('plane-buddy');
  $(el, '#buddy').replaceWith(buddy.el);

  let W = 300, H = 400, dpr = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  // Tower in "tower widths": x from 0 to 1 across the canvas.
  let alive = true, autopilot = null, smiling = false, present = true;
  let stack = [{ x: 0.2, w: WIDE, c: 0 }];        // the base block
  let cur = null;                                // the moving block { x, w, dir, state }
  const falling = [];                            // cut-off pieces tumbling down
  let camY = 0, placed = 0, misses = 0, finished = false, record = false, over = '';
  const best = bestHeight();
  const height = () => stack.length - 1;
  function showCount() {
    count.innerHTML = `<span>🧱 ${height()}</span>${best ? `<small>🏆 ${Math.max(best, height())}</small>` : ''}`
      + `<small class="tower-lives" aria-label="${LIVES - misses} lives left">${'❤️'.repeat(LIVES - misses)}${'🤍'.repeat(misses)}</small>`;
  }

  const unsub = app.engine.onFrame((f) => {
    present = f.facePresent;
    lost.hidden = present || !!autopilot;
    const p = present ? (f.smileRaw - cal.rest) / span : 0;
    if (autopilot) smiling = autopilot();
    else smiling = smiling ? p > OFF : p > ON; // hysteresis: quick to notice the stop, no flicker
    if (!autopilot) you.update({ smileL: Math.min(1, Math.max(0, (f.smileLeft - cal.rest) / span)), smileR: Math.min(1, Math.max(0, (f.smileRight - cal.rest) / span)) });
    step(Math.min(0.05, f.dt / 1000));
  });

  function newBlock() {
    const top = stack[stack.length - 1];
    cur = { x: -top.w * 0.2, w: top.w, dir: 1, state: 'wait', c: stack.length % COLORS.length, moved: false };
  }
  function step(dt) {
    // cut-off pieces tumble down past the tower
    for (const pc of falling) { pc.vy += dt * 14; pc.lvl -= pc.vy * dt; pc.rot += pc.spin * dt; }
    while (falling.length && falling[0].lvl < stack.length - 14) falling.shift();
    const goalCam = Math.max(0, (stack.length - 10) * BLOCK_H); // scroll up only once the wall is 10 high
    camY += (goalCam - camY) * Math.min(1, dt * 3);
    if (!cur) return;
    if (cur.state === 'wait' && smiling) cur.state = 'slide';
    if (cur.state === 'slide') {
      if (smiling) {
        cur.moved = true;
        cur.x += cur.dir * speed * dt;
        // bounce at the sides so it keeps going as long as you smile
        if (cur.x + cur.w > 1.15) { cur.x = 1.15 - cur.w; cur.dir = -1; }
        if (cur.x < -0.15) { cur.x = -0.15; cur.dir = 1; }
      } else if (cur.moved) cur.state = 'drop';
    }
  }
  function land() {
    const top = stack[stack.length - 1];
    const l = Math.max(cur.x, top.x), r = Math.min(cur.x + cur.w, top.x + top.w);
    const lvl = stack.length;
    if (r - l <= 0.01) {
      falling.push({ x: cur.x, w: cur.w, lvl, vy: 0, rot: 0, spin: cur.dir * 1.5, c: cur.c });
      misses++; sfx.miss();
      return false;
    }
    // A near-perfect drop (within a hair) snaps into place and keeps the width below.
    // Otherwise only the overlap stays and the overhang falls off: the wall can never get wider.
    const perfect = Math.abs(cur.x - top.x) < Math.min(0.03, top.w * 0.15); // stricter as the wall narrows
    if (!perfect) {
      if (cur.x < l) falling.push({ x: cur.x, w: l - cur.x, lvl, vy: 0, rot: 0, spin: -1.5, c: cur.c });
      if (cur.x + cur.w > r) falling.push({ x: r, w: cur.x + cur.w - r, lvl, vy: 0, rot: 0, spin: 1.5, c: cur.c });
    }
    const nb = perfect ? { x: top.x, w: top.w, c: cur.c } : { x: l, w: r - l, c: cur.c };
    stack.push(nb);
    if (perfect) sfx.yay(); else sfx.pop();
    return perfect ? 'perfect' : true;
  }

  // ---------- Drawing: shaded 3D blocks (front, top and side faces) ----------
  function block(x, w, lvl, c, alpha = 1, rot = 0) {
    const bh = BLOCK_H * H, d = bh * 0.45; // depth of the top/side faces
    const base = H * 0.9 + camY * H;
    const px = 0.06 * W + x * W * 0.82, pw = w * W * 0.82, py = base - (lvl + 1) * bh;
    const [light, mid, dark] = COLORS[c];
    g.save(); g.globalAlpha = alpha;
    if (rot) { g.translate(px + pw / 2, py + bh / 2); g.rotate(rot); g.translate(-(px + pw / 2), -(py + bh / 2)); }
    g.fillStyle = light; g.beginPath(); g.moveTo(px, py); g.lineTo(px + d, py - d); g.lineTo(px + pw + d, py - d); g.lineTo(px + pw, py); g.fill();
    g.fillStyle = dark; g.beginPath(); g.moveTo(px + pw, py); g.lineTo(px + pw + d, py - d); g.lineTo(px + pw + d, py + bh - d); g.lineTo(px + pw, py + bh); g.fill();
    const fg = g.createLinearGradient(0, py, 0, py + bh); fg.addColorStop(0, light); fg.addColorStop(0.35, mid); fg.addColorStop(1, dark);
    g.fillStyle = fg; g.fillRect(px, py, pw, bh);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(px + 4, py + 3, Math.max(0, pw - 8), Math.max(2, bh * 0.12));
    g.restore();
  }
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#ffe9b8'); sky.addColorStop(0.5, '#ffd9e8'); sky.addColorStop(1, '#d9ecff');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // ground
    const gy = H * 0.9 + camY * H;
    const gg = g.createLinearGradient(0, gy, 0, gy + H * 0.1);
    gg.addColorStop(0, '#7bd67a'); gg.addColorStop(1, '#3fae46');
    g.fillStyle = gg; g.fillRect(0, gy, W, H);
    const bh = BLOCK_H * H;
    // a height mark every 5 blocks up the left edge
    g.font = `700 ${Math.round(bh * 0.5)}px system-ui, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
    for (let n = 5; n < stack.length + 12; n += 5) {
      const y = gy - n * bh;
      if (y < -bh || y > H) continue;
      g.fillStyle = 'rgba(40,60,90,.35)'; g.fillRect(0, y - 1, W * 0.045, 2);
      g.fillText(String(n), 2, y - bh * 0.35);
    }
    stack.forEach((b, i) => block(b.x, b.w, i, b.c));
    // your best height so far: a dashed line with a trophy, until you beat it
    if (best > 0 && !autopilot) {
      const y = gy - best * bh;
      if (y > -bh && y < H) {
        g.save(); g.setLineDash([10, 8]); g.lineWidth = 3; g.strokeStyle = record ? 'rgba(242,180,0,.5)' : '#f2b400';
        g.beginPath(); g.moveTo(W * 0.05, y); g.lineTo(W, y); g.stroke(); g.restore();
        g.font = `${Math.round(bh * 0.7)}px system-ui, sans-serif`; g.textAlign = 'right'; g.textBaseline = 'bottom';
        g.fillText('🏆', W - 4, y - 2);
      }
    }
    // drop guide: faint shadow showing where the moving block would land
    if (cur && cur.state !== 'drop') {
      const lvl = stack.length + 2.2;
      block(cur.x, cur.w, lvl, cur.c, cur.state === 'wait' ? 0.75 : 1);
      g.fillStyle = 'rgba(0,0,0,.08)';
      const bh = BLOCK_H * H, base = H * 0.9 + camY * H;
      g.fillRect(0.06 * W + cur.x * W * 0.82, base - (stack.length + 1) * bh, cur.w * W * 0.82, bh * 0.3);
    }
    if (cur && cur.state === 'falling') block(cur.x, cur.w, cur.y, cur.c);
    for (const pc of falling) block(pc.x, pc.w, pc.lvl, pc.c, 1, pc.rot);
  }
  (function loop() { if (!alive) return; draw(); requestAnimationFrame(loop); })();

  // Animate the dropped block falling the last little way onto the tower.
  async function dropCur() {
    const from = stack.length + 2.2, to = stack.length;
    cur.state = 'falling';
    for (let k = 0; k <= 1 && alive; k += 0.12) { cur.y = from + (to - from) * k * k; await sleep(16); }
    const res = land();
    cur = null;
    return res;
  }

  async function playBlocks(n) {
    let got = 0;
    while (alive && !finished && got < n) {
      newBlock();
      // Waiting for a smile. In the real game, a long rest gently ends it (you've stopped building).
      const t0 = performance.now();
      while (alive && !finished && cur.state !== 'drop') {
        await sleep(30);
        if (autopilot || cur.state !== 'wait') continue;
        const idle = (performance.now() - t0) / 1000;
        if (idle > IDLE_END) finished = true;
        else if (idle > IDLE_HINT) msg.textContent = 'Smile to carry on, or 🏁 to finish';
      }
      if (!alive || finished) { cur = null; return got; }
      const res = await dropCur();
      if (res) {
        got++; placed++;
        if (!autopilot) {
          showCount();
          if (best > 0 && height() > best && !record) { record = true; sfx.levelUp(); msg.textContent = 'New record! 🏆'; }
          else msg.textContent = res === 'perfect' ? 'Perfect!' : ['Nice!', 'Good!', 'Up it goes!'][placed % 3];
          if (stack[stack.length - 1].w < THIN) { over = 'Too thin to build on!'; finished = true; }
        }
      } else if (!autopilot) {
        showCount();
        if (misses >= LIVES) { over = 'Three misses!'; finished = true; }
        else msg.textContent = `Missed! ${LIVES - misses === 1 ? 'Last try' : 'Try again'}`;
      }
      if (finished) { cur = null; return got; }
      // Next block only once you've relaxed.
      await sleep(1000);
      while (alive && smiling) await sleep(50);
    }
    return got;
  }

  (async () => {
    if (demo) {
      const demoBox = $(el, '#demo'), say = $(el, '#demosay');
      demoBox.hidden = false;
      const endDemo = demoMode(el);
      // Teddy smiles for a moment (block slides), relaxes (block drops).
      let t0 = 0;
      autopilot = () => {
        const t = (performance.now() - t0) / 1000;
        const on = t > 1 && t < 1 + 0.6 / speed * 0.55;
        buddy.update({ smileL: on ? 1 : 0.1, smileR: on ? 1 : 0.1 });
        say.textContent = t < 1 ? 'Smile to slide' : on ? 'Smile…' : 'Relax to drop';
        you.update({ smileL: on ? 1 : 0, smileR: on ? 1 : 0 });
        return on;
      };
      t0 = performance.now();
      await playBlocks(1);
      autopilot = null;
      endDemo();
      if (!alive) return;
      demoBox.hidden = true;
      stack = [{ x: 0.2, w: WIDE, c: 0 }]; placed = 0; misses = 0; camY = 0;
    }
    showCount();
    msg.textContent = best ? 'Build as high as you can. Can you pass 🏆?' : 'Smile to slide, relax to drop';
    await waitTap(el, { float: true });
    if (!alive) return;
    msg.textContent = 'Smile to slide, relax to drop';
    const fin = $(el, '#finish');
    fin.hidden = false;
    fin.onclick = () => { finished = true; fin.hidden = true; };
    await playBlocks(Infinity);
    fin.hidden = true;
    if (!alive) return;
    if (over) { msg.textContent = `${over} Game over`; await sleep(2200); }
    else { msg.textContent = ''; await sleep(800); }
    if (!alive) return;
    const summary = { height: height(), best, record, misses, width: stack[stack.length - 1].w / WIDE, level };
    const progress = recordGame('stack', summary);
    app.go('results', { game: 'stack', summary, progress });
  })();

  return () => { alive = false; unsub(); app.hideCamera(); window.removeEventListener('resize', resize); };
}
