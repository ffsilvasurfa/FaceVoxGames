// Show Jumping (replaces Cow Jump, 19 Dec; the game id stays 'cow' so saved progress carries over).
// A line-art horse walks up to each fence and STOPS in front of it. Smile, and it jumps by itself.
// No timing to judge, and nothing is rushed: the horse waits as long as you need.
// The bigger your smile (against your own calibration), the higher it soars and the better the rosette.
// If a smile is slow to come, the smile needed eases down a little after a few seconds (Sarah: people
// with smaller smiles must still finish), but it never gets harder.
// The horse never touches a fence: the jump is worked out in the horse's own size (js/games/horse-rig.js,
// checked by tools/check-horse.mjs). Your camera and your face sit side by side at the top.
// With { demo: true } one fence is shown first, in grey, with the guide face doing the smiling.
import { h, $, sleep } from '../ui/dom.js';
import { recordGame, gameLevel } from '../progress.js';
import { createCharacter } from '../ui/character.js';
import { waitTap, demoMode } from '../ui/ready.js';
import { sfx, tone, noise } from '../ui/sound.js';
import { LEGS, legPoints, poseAt, fenceShape, jumpPlan, minPeak, lift } from '../games/horse-rig.js';

const FENCES = 10;
const ON = 0.45, OFF = 0.3;      // smile needed (share of your calibrated range) to start / keep a gather
const GATHER = 0.6;              // seconds of smiling before the horse goes
const CROUCH = 0.35, FLY = 1.2, LAND = 0.4;
const WALK = 130;                // u per second
const BRAKE = 160;               // u per second²
const BONUS = 30;                // extra height (u) for your biggest smile
const HORSE_X = 120;             // the horse's barrel middle, in u from the left edge
const INK = '#1f2a33', SOFT = '#9aa3aa', PAPER = '#fffdf8', ACC = '#2f6fd0', ACC2 = '#e2574c';

const clip = () => tone({ freq: 620 + Math.random() * 80, to: 420, dur: 0.05, type: 'triangle', vol: 0.12 });
const nicker = () => { [0, 0.16, 0.3].forEach((d, i) => tone({ freq: 210 - i * 14, to: 170 - i * 14, dur: 0.14, type: 'sawtooth', vol: 0.035, delay: d })); };
const thud = () => { tone({ freq: 130, to: 60, dur: 0.22, type: 'triangle', vol: 0.4 }); noise({ dur: 0.18, from: 900, to: 200, vol: 0.06 }); };

export function cow(app, { cal, demo = false }) {
  const level = gameLevel('cow');
  const span = Math.max(0.05, cal.max - cal.rest);
  const el = h(`
    <section class="screen sj">
      <div class="sj-top">
        <div class="sj-cam" id="camslot"></div>
        <div class="sj-face" id="face"></div>
      </div>
      <div class="sj-stage">
        <canvas id="cv" aria-label="Show jumping"></canvas>
        <div class="counter sj-count" id="count"></div>
      </div>
      <p class="feedback big" id="msg"></p>
      <div class="lost" id="lost" hidden>📱🙂</div>
    </section>`);
  app.root.append(el);
  const canvas = $(el, '#cv'), g = canvas.getContext('2d'), msg = $(el, '#msg'), count = $(el, '#count'), lost = $(el, '#lost');
  app.showCamera($(el, '#camslot'));
  const you = createCharacter('player', { label: 'You' });
  const guide = createCharacter('mascot');
  const faceSlot = $(el, '#face');
  faceSlot.append(demo ? guide.el : you.el);

  let W = 300, H = 400, dpr = 1, s = 1, groundY = 300;
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    groundY = H * 0.8;
    // ONE scale for everything: the horse, its jump and the fences grow and shrink together.
    s = Math.min(W / 330, (groundY - 12) / 250);
  }
  resize();
  window.addEventListener('resize', resize);

  // ---------- the course ----------
  function fenceFor(i, n) {
    const step = n > 1 ? i / (n - 1) : 0;
    const kind = level >= 2 && i % 3 === 2 ? 'oxer' : 'upright';
    const height = Math.round(Math.min(56, 34 + 2 * (level - 1) + 10 * step));
    const f = fenceShape(kind, height);
    f.plan = jumpPlan(f);
    f.need = minPeak(f, f.plan);
    f.color = i % 2 ? ACC2 : ACC;
    return f;
  }
  let fences = [], fi = 0, dist = 0, v = 0;
  function setup(n) {
    fences = [];
    let x = HORSE_X + 360;
    for (let i = 0; i < n; i++) { const f = fenceFor(i, n); f.x = x; fences.push(f); x += 520; }
    fi = 0; dist = 0; v = 0; state = 'go'; cleared = 0; clean = 0; rosettes = [];
  }

  // ---------- state ----------
  let alive = true, running = false, autopilot = null, smile = 0;
  let state = 'go', stT = 0, walkPh = 0, hold = 0, peak = 0, waitT = 0, jumpFrom = 0, jumpPeak = 0;
  let cleared = 0, clean = 0, rosettes = [], burst = null, lastStep = 0;
  const fence = () => fences[fi];
  const ahead = () => fence().x - dist - HORSE_X;   // fence centre ahead of the horse's middle

  const unsub = app.engine.onFrame((f) => {
    lost.hidden = f.facePresent || !!autopilot;
    if (autopilot) smile = autopilot();
    else {
      smile = f.facePresent ? Math.max(0, (f.smileRaw - cal.rest) / span) : 0;
      you.update({ smileL: Math.min(1, Math.max(0, (f.smileLeft - cal.rest) / span)), smileR: Math.min(1, Math.max(0, (f.smileRight - cal.rest) / span)) });
    }
    step(Math.min(0.05, f.dt / 1000));
  });

  function say(t) { if (!autopilot) msg.textContent = t; }
  function go(next) { state = next; stT = 0; }
  function step(dt) {
    stT += dt;
    if (burst) { burst.t += dt; if (burst.t > 1.6) burst = null; }
    if (!running || !fence()) { v = 0; return; }
    if (state === 'go') {
      const rem = ahead() - fence().plan.stopAhead;
      v = Math.min(WALK, v + 220 * dt, Math.sqrt(2 * BRAKE * Math.max(0, rem)));
      const dx = Math.min(v * dt, Math.max(0, rem));
      dist += dx; walkPh += dx * 0.055;
      if (Math.floor(walkPh / Math.PI) !== lastStep) { lastStep = Math.floor(walkPh / Math.PI); clip(); }
      if (rem <= 0.5) { v = 0; go('wait'); hold = 0; peak = 0; waitT = 0; nicker(); say(''); }
    } else if (state === 'wait') {
      waitT += dt;
      const need = ON - Math.min(0.2, Math.max(0, waitT - 6) * 0.025); // eases down after 6 s, never below 0.25
      if (smile > (hold > 0 ? Math.min(OFF, need) : need)) { hold += dt; peak = Math.max(peak, smile); }
      else hold = Math.max(0, hold - dt * 0.6);
      if (hold >= GATHER) {
        const f = fence();
        const big = Math.min(1, Math.max(0, (peak - 0.4) / 0.55));
        jumpPeak = f.need + BONUS * big;
        f.rosette = peak >= 0.85 ? 3 : peak >= 0.6 ? 2 : 1;
        go('crouch'); say(['Here we go!', 'Up!', 'Lovely!'][fi % 3]);
      }
    } else if (state === 'crouch') {
      if (stT >= CROUCH) { jumpFrom = dist; go('fly'); sfx.whoosh(); }
    } else if (state === 'fly') {
      const t = Math.min(1, stT / FLY);
      dist = jumpFrom + fence().plan.dist * t;
      if (t >= 1) { go('land'); thud(); }
    } else if (state === 'land') {
      if (stT >= LAND) {
        const f = fence();
        cleared++; rosettes.push(f.rosette);
        if (f.rosette >= 2) clean++;
        burst = { t: 0, r: f.rosette };
        if (f.rosette === 3) sfx.cheer(); else sfx.pop();
        if (!autopilot) { count.textContent = `${cleared}/${fences.length}`; say(f.rosette === 3 ? 'Brilliant smile!' : f.rosette === 2 ? 'Clear round!' : 'Over!'); }
        fi++; v = 0; go('go');
      }
    }
  }

  // ---------- drawing ----------
  function legShape(top, knee, hoof, near) {
    const seg = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
    const n1 = seg(top, knee), n2 = seg(knee, hoof), nk = [(n1[0] + n2[0]) / 2, (n1[1] + n2[1]) / 2];
    const w = [6, 4, 3.2];
    g.beginPath();
    g.moveTo(top[0] + n1[0] * w[0], top[1] + n1[1] * w[0]);
    g.lineTo(knee[0] + nk[0] * w[1], knee[1] + nk[1] * w[1]);
    g.lineTo(hoof[0] + n2[0] * w[2], hoof[1] + n2[1] * w[2]);
    g.lineTo(hoof[0] - n2[0] * w[2], hoof[1] - n2[1] * w[2]);
    g.lineTo(knee[0] - nk[0] * w[1], knee[1] - nk[1] * w[1]);
    g.lineTo(top[0] - n1[0] * w[0], top[1] - n1[1] * w[0]);
    g.closePath();
    g.fillStyle = PAPER; g.fill();
    g.strokeStyle = near ? INK : SOFT; g.stroke();
    // hoof
    const d = [hoof[0] - knee[0], hoof[1] - knee[1]], l = Math.hypot(d[0], d[1]) || 1, u = [d[0] / l, d[1] / l];
    g.beginPath();
    g.moveTo(hoof[0] + n2[0] * 3.6, hoof[1] + n2[1] * 3.6);
    g.lineTo(hoof[0] + n2[0] * 4.2 + u[0] * 5, hoof[1] + n2[1] * 4.2 + u[1] * 5);
    g.lineTo(hoof[0] - n2[0] * 4.2 + u[0] * 5, hoof[1] - n2[1] * 4.2 + u[1] * 5);
    g.lineTo(hoof[0] - n2[0] * 3.6, hoof[1] - n2[1] * 3.6);
    g.closePath(); g.fillStyle = near ? INK : SOFT; g.fill();
  }
  function drawHorse(x, y, pose, { ears = 0, stream = 0, swish = 0, blink = false } = {}) {
    g.save();
    g.translate(x, y); g.scale(s, s); g.translate(0, pose.dy); g.rotate(pose.pitch);
    g.lineWidth = 2.4; g.lineJoin = 'round'; g.lineCap = 'round';
    const legs = LEGS.map((leg, i) => ({ leg, p: legPoints(leg, pose.legs[i]) }));
    for (const { leg, p } of legs) if (!leg.near) legShape([leg.x, leg.y - 6], p.knee, p.hoof, false);
    // tail: hangs and swishes when still, streams out behind in the air
    g.strokeStyle = INK;
    for (let k = 0; k < 4; k++) {
      const o = k * 3 - 4, sw = swish * (k + 1) * 1.5;
      const ex = -66 - 34 * stream + o * 0.6 + sw, ey = 32 - 30 * stream + k * 2;
      g.beginPath(); g.moveTo(-54, -12 + k);
      g.bezierCurveTo(-66, -14 + k * 2, -70 - 10 * stream + sw * 0.4, 4 - 16 * stream + o, ex, ey);
      g.stroke();
    }
    // neck and head (drawn before the body so the body covers the neck's base)
    g.beginPath();
    g.moveTo(30, -18);
    g.bezierCurveTo(38, -40, 50, -58, 62, -66);
    g.bezierCurveTo(66, -70, 72, -68, 76, -62);
    g.bezierCurveTo(82, -54, 90, -44, 96, -36);
    g.bezierCurveTo(100, -30, 96, -25, 90, -26);
    g.bezierCurveTo(84, -27, 78, -32, 72, -36);
    g.bezierCurveTo(66, -38, 62, -34, 58, -28);
    g.bezierCurveTo(54, -18, 50, -8, 46, 0);
    g.lineTo(32, 4); g.closePath();
    g.fillStyle = PAPER; g.fill(); g.stroke();
    // body
    g.beginPath();
    g.moveTo(40, -18);
    g.bezierCurveTo(20, -26, -14, -16, -36, -22);
    g.bezierCurveTo(-50, -26, -60, -12, -56, 2);
    g.bezierCurveTo(-54, 12, -48, 18, -42, 20);
    g.bezierCurveTo(-20, 24, 10, 24, 28, 20);
    g.bezierCurveTo(40, 18, 48, 8, 48, -2);
    g.bezierCurveTo(48, -10, 46, -16, 40, -18);
    g.closePath(); g.fillStyle = PAPER; g.fill(); g.stroke();
    // a few shading hatches (Tintin-style), on the belly and the hindquarter
    g.lineWidth = 1.2; g.strokeStyle = SOFT;
    for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(-14 + k * 8, 20); g.lineTo(-10 + k * 8, 15); g.stroke(); }
    g.beginPath(); g.moveTo(-44, -4); g.bezierCurveTo(-38, 4, -36, 10, -38, 16); g.stroke();
    g.lineWidth = 2.4; g.strokeStyle = INK;
    // mane
    for (const [mx, my] of [[60, -64], [55, -59], [50, -53], [45, -46], [41, -39], [37, -31], [34, -24]]) {
      g.beginPath(); g.moveTo(mx, my); g.quadraticCurveTo(mx - 5, my - 1, mx - 9, my + 5); g.stroke();
    }
    // ear: pricks forward when you smile
    g.save(); g.translate(66, -66); g.rotate(-0.15 + 0.45 * ears);
    g.beginPath(); g.moveTo(-4, 1); g.quadraticCurveTo(-3, -10, 1, -15); g.quadraticCurveTo(4, -8, 4, 1); g.closePath();
    g.fillStyle = PAPER; g.fill(); g.stroke(); g.restore();
    // eye, nostril, mouth
    if (blink) { g.beginPath(); g.moveTo(73, -53); g.lineTo(80, -52); g.stroke(); }
    else { g.beginPath(); g.ellipse(76.5, -53, 2.2, 2.8, 0.3, 0, Math.PI * 2); g.fillStyle = INK; g.fill(); }
    g.beginPath(); g.arc(92, -33, 2.4, Math.PI * 0.9, Math.PI * 1.9); g.stroke();
    g.beginPath(); g.moveTo(91, -27); g.quadraticCurveTo(88, -26, 85, -28); g.stroke();
    // bridle, in the accent colour
    g.strokeStyle = ACC; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(68, -64); g.lineTo(83, -38); g.stroke();
    g.beginPath(); g.moveTo(81, -46); g.lineTo(88, -40); g.lineTo(84, -30); g.stroke();
    g.lineWidth = 2.4; g.strokeStyle = INK;
    for (const { leg, p } of legs) if (leg.near) legShape([leg.x, leg.y - 6], p.knee, p.hoof, true);
    g.restore();
  }
  function drawFence(cx, f) {
    // cx = fence centre on screen (px). Rails span exactly f.front..f.back, the width the jump is planned for.
    g.save(); g.translate(cx, groundY); g.scale(s, s);
    g.lineWidth = 2.2; g.lineJoin = 'round'; g.strokeStyle = INK;
    const posts = f.kind === 'oxer' ? [f.front + 3, 0, f.back - 3] : [f.front + 3, f.back - 3];
    const top = f.height + 12;
    for (const px of posts) {
      g.fillStyle = PAPER; g.fillRect(px - 3, -top, 6, top); g.strokeRect(px - 3, -top, 6, top);
      g.beginPath(); g.moveTo(px - 4, -top); g.lineTo(px, -top - 5); g.lineTo(px + 4, -top); g.closePath(); g.fillStyle = INK; g.fill();
    }
    const rails = f.kind === 'oxer'
      ? [[f.front, 0, f.height - 8], [0, f.back, f.height], [f.front, f.back, f.height * 0.45]]
      : [[f.front, f.back, f.height], [f.front, f.back, f.height * 0.62], [f.front, f.back, f.height * 0.26]];
    for (const [a, b, y] of rails) {
      const w = b - a, hgt = 5;
      g.fillStyle = PAPER; g.fillRect(a, -y, w, hgt);
      g.fillStyle = f.color;
      for (let k = 0; k < w; k += 12) g.fillRect(a + k, -y, Math.min(6, w - k), hgt);
      g.strokeRect(a, -y, w, hgt);
    }
    g.restore();
  }
  function drawRosette(x, y, r, k, scale = 1) {
    const col = ['#2f6fd0', '#e2574c', '#f2b400'][r - 1];
    g.save(); g.translate(x, y); g.scale(scale, scale);
    g.globalAlpha = k;
    g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(-6, 6); g.lineTo(-11, 26); g.lineTo(-4, 22); g.lineTo(0, 8); g.lineTo(4, 22); g.lineTo(11, 26); g.lineTo(6, 6); g.closePath(); g.fill(); g.stroke();
    g.beginPath();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, rr = i % 2 ? 11 : 14; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    g.closePath(); g.fill(); g.stroke();
    g.fillStyle = PAPER; g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.fill(); g.stroke();
    g.restore();
  }
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
    // background line art: far hills, an arena rail, a few trees; all slower than the ground (depth)
    g.strokeStyle = '#c8ced2'; g.lineWidth = 1.6; g.lineCap = 'round';
    g.beginPath();
    for (let x = 0; x <= W; x += 6) { const wx = (x + dist * s * 0.15) / (W * 0.5); g.lineTo(x, groundY - H * 0.28 + Math.sin(wx * 2.1) * H * 0.04 + Math.sin(wx * 5.3) * H * 0.012); }
    g.stroke();
    const treeGap = 190 * s;
    for (let i = -1; i < W / treeGap + 2; i++) {
      const tx = i * treeGap - ((dist * s * 0.3) % treeGap), ty = groundY - H * 0.16;
      g.beginPath(); g.moveTo(tx, ty + H * 0.08); g.lineTo(tx, ty); g.stroke();
      g.beginPath(); g.arc(tx, ty - 10 * s, 14 * s, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(tx - 9 * s, ty - 2 * s, 9 * s, Math.PI * 0.6, Math.PI * 1.6); g.stroke();
    }
    g.strokeStyle = '#b5bcc1';
    const railGap = 60 * s, railY = groundY - 30 * s;
    g.beginPath(); g.moveTo(0, railY); g.lineTo(W, railY); g.moveTo(0, railY + 10 * s); g.lineTo(W, railY + 10 * s); g.stroke();
    for (let i = -1; i < W / railGap + 2; i++) { const px = i * railGap - ((dist * s * 0.6) % railGap); g.beginPath(); g.moveTo(px, railY - 4 * s); g.lineTo(px, groundY - 4 * s); g.stroke(); }
    // ground
    g.fillStyle = '#f4ecd9'; g.fillRect(0, groundY, W, H - groundY);
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, groundY); g.lineTo(W, groundY); g.stroke();
    g.strokeStyle = '#d7c9a6'; g.lineWidth = 1.4;
    const tick = 26 * s;
    for (let i = -1; i < W / tick + 2; i++) {
      const tx = i * tick - ((dist * s) % tick), ty = groundY + 8 + (i % 3) * 7;
      g.beginPath(); g.moveTo(tx, ty); g.lineTo(tx + 8 * s, ty); g.stroke();
    }
    // fences behind the horse (the horse always passes in front, high above the rails)
    for (let i = 0; i < fences.length; i++) {
      const f = fences[i], cx = (f.x - dist) * s;
      if (cx < -80 * s || cx > W + 80 * s) continue;
      drawFence(cx, f);
      if (i < fi && f.rosette) drawRosette(cx, groundY - (f.height + 30) * s, f.rosette, 1, s * 0.9);
    }
    // the horse
    let pose, liftU = 0, ears = 0, stream = 0;
    const now = performance.now() / 1000;
    if (state === 'go' && running && v > 1) pose = poseAt('walk', walkPh);
    else if (state === 'crouch') pose = poseAt('crouch', Math.min(1, stT / CROUCH));
    else if (state === 'fly') { const t = Math.min(1, stT / FLY); pose = poseAt('fly', t); liftU = lift(t, jumpPeak); stream = Math.sin(Math.PI * t); }
    else if (state === 'land') pose = poseAt('land', Math.min(1, stT / LAND));
    else pose = poseAt('stand');
    if (state === 'wait') ears = Math.min(1, smile / ON);
    if (state === 'crouch' || state === 'fly') ears = 1;
    const swish = state === 'wait' || !running ? Math.sin(now * 2.2) * 2 : 0;
    const blink = (now % 4.2) < 0.12;
    const hx = HORSE_X * s, hy = groundY - (68 + liftU) * s;
    drawHorse(hx, hy, pose, { ears, stream, swish, blink });
    // waiting for a smile: a gentle prompt and a pale-green dial that fills as you smile
    if (state === 'wait' && running) {
      const cx = hx - 30 * s, cy = groundY - 175 * s, r = 20 * s;
      const pulse = 1 + Math.sin(now * 4) * 0.04;
      g.fillStyle = '#e4f6e4'; g.strokeStyle = '#2e8b57'; g.lineWidth = 3;
      g.beginPath(); g.arc(cx, cy, r * pulse, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r * pulse, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, hold / GATHER)); g.closePath();
      g.fillStyle = '#2e8b57'; g.fill();
      g.beginPath(); g.arc(cx, cy, r * pulse, 0, Math.PI * 2); g.stroke();
      g.fillStyle = INK; g.font = `700 ${Math.round(22 * s)}px system-ui, sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
      g.fillText('Smile!', cx + r + 8 * s, cy);
    }
    if (burst) {
      const k = Math.min(1, burst.t * 4) * Math.min(1, (1.6 - burst.t) * 2.5);
      drawRosette(hx + 10 * s, groundY - 140 * s - burst.t * 20 * s, burst.r, Math.max(0, k), s * (1.3 + 0.2 * Math.sin(burst.t * 8)));
    }
  }
  (function loop() { if (!alive) return; draw(); requestAnimationFrame(loop); })();

  async function play() {
    running = true;
    while (alive && fi < fences.length) await sleep(50);
    running = false;
  }

  (async () => {
    setup(1);
    if (demo) {
      const endDemo = demoMode(el);
      msg.textContent = 'The horse stops. You smile. It jumps.';
      autopilot = () => {
        const on = (state === 'wait' && stT > 1.2) || state === 'crouch' || state === 'fly';
        guide.update({ smileL: on ? 1 : 0.1, smileR: on ? 1 : 0.1 });
        return on ? 0.95 : 0;
      };
      await play();
      await sleep(900);
      autopilot = null;
      endDemo();
      if (!alive) return;
      faceSlot.replaceChildren(you.el);
    }
    setup(FENCES);
    count.textContent = `0/${FENCES}`;
    msg.textContent = 'Smile when the horse stops';
    await waitTap(el);
    if (!alive) return;
    nicker();
    await play();
    if (!alive) return;
    sfx.yay();
    await sleep(1500);
    const summary = { fences: cleared, clean, total: FENCES, rosettes: rosettes.filter((r) => r === 3).length, level };
    const progress = recordGame('cow', summary);
    app.go('results', { game: 'cow', summary, progress });
  })();

  return () => { alive = false; unsub(); app.hideCamera(); window.removeEventListener('resize', resize); };
}
