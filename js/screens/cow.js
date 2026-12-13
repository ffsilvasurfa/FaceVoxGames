// Cow Jump. A friendly cow strolls across the fields. When a fence comes near, the ground before
// it glows: SMILE any time while it glows and the cow gets ready and jumps the fence BY ITSELF at
// the right moment. No timing skill needed (the original version was too hard to time).
// The world also slows down while the glow is on. If no smile comes, the cow simply waits at the
// fence until you smile: it never fails. 10 fences per round.
// With { demo: true } the teddy shows one jump first.
import { h, $, sleep } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { recordGame, gameLevel } from '../progress.js';
import { createCharacter } from '../ui/character.js';
import { waitTap } from '../ui/ready.js';
import { sfx, tone } from '../ui/sound.js';

const FENCES = 10;
const ON = 0.45, OFF = 0.3;
const COW_X = 0.3;          // cow's place across the screen (fraction of width)
const TAKEOFF = 0.13;       // fence distance ahead of the cow where it takes off
const moo = () => { tone({ freq: 190, to: 150, dur: 0.55, type: 'sawtooth', vol: 0.05 }); tone({ freq: 95, to: 75, dur: 0.6, type: 'triangle', vol: 0.25 }); };

export function cow(app, { cal, demo = false }) {
  const level = gameLevel('cow');
  const speed = Math.min(0.3, 0.17 + 0.02 * (level - 1));   // screen widths per second
  const zone = Math.max(0.3, 0.5 - 0.03 * (level - 1));      // how far ahead of take-off the glow starts
  const slow = Math.min(0.7, 0.45 + 0.04 * (level - 1));     // speed factor while the glow is on
  const span = Math.max(0.05, cal.max - cal.rest);
  const el = h(`
    <section class="screen tower cowgame">
      <div class="plane-top"><div class="counter" id="count"></div></div>
      <div class="tower-stage">
        <canvas id="cv" aria-label="Cow jump"></canvas>
        <div class="tower-cam" id="camslot"></div>
        <div class="tower-you"><div id="you"></div></div>
        <div class="plane-demo" id="demo" hidden><div id="buddy"></div><div class="cue-say" id="demosay">Smile when it glows</div></div>
        <button class="go-btn small" id="go" aria-label="Your turn" hidden>${ICONS.next}</button>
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

  let alive = true, autopilot = null, smiling = false, running = false;
  let dist = 0;               // how far the world has scrolled (screen widths)
  let fences = [];            // { at (world x), state: 'ahead'|'ready'|'waiting'|'jumped', clean }
  let jump = null;            // { t } seconds since take-off
  let cleared = 0, clean = 0, walkT = 0;
  const hearts = [];
  const JUMP_T = 1.0;

  const unsub = app.engine.onFrame((f) => {
    lost.hidden = f.facePresent || !!autopilot;
    const p = f.facePresent ? (f.smileRaw - cal.rest) / span : 0;
    if (autopilot) smiling = autopilot();
    else smiling = smiling ? p > OFF : p > ON;
    if (!autopilot) you.update({ smileL: Math.min(1, Math.max(0, (f.smileLeft - cal.rest) / span)), smileR: Math.min(1, Math.max(0, (f.smileRight - cal.rest) / span)) });
    step(Math.min(0.05, f.dt / 1000));
  });

  const next = () => fences.find((fc) => fc.state !== 'jumped');
  const ahead = (fc) => fc.at - dist - COW_X; // distance in front of the cow
  function step(dt) {
    for (const ht of hearts) { ht.y -= dt * 0.12; ht.life -= dt; }
    while (hearts.length && hearts[0].life <= 0) hearts.shift();
    if (!running) return;
    const fc = next();
    let v = speed;
    if (jump) {
      jump.t += dt; v = 0.3;
      if (jump.t >= JUMP_T) { jump = null; sfx.pop(); }
    } else if (fc) {
      const d = ahead(fc);
      const inZone = d < TAKEOFF + zone && d > TAKEOFF - 0.02;
      if (inZone && fc.state === 'ahead') {
        v = speed * slow;
        if (smiling) { fc.state = 'ready'; fc.clean = true; sfx.ding(); say('Here we go!'); }
      }
      if (fc.state === 'ready') v = speed;
      if (d <= TAKEOFF) {
        if (fc.state === 'ready') takeOff(fc);
        else {
          v = 0;  // waits patiently at the fence
          if (fc.state !== 'waiting') { fc.state = 'waiting'; moo(); say('Smile!'); }
          if (smiling) { fc.state = 'ready'; takeOff(fc); }
        }
      }
    }
    if (v > 0) walkT += dt * v * 30;
    dist += v * dt;
  }
  function takeOff(fc) {
    jump = { t: 0 };
    fc.state = 'jumped';
    cleared++;
    if (fc.clean) clean++;
    sfx.whoosh();
    for (let k = 0; k < 3; k++) hearts.push({ x: COW_X + 0.02 * k, y: 0.45, life: 1.4 + k * 0.2 });
    if (!autopilot) { count.textContent = `${cleared}/${FENCES}`; say(fc.clean ? ['Wheee!', 'Over she goes!', 'Lovely!'][cleared % 3] : 'Up and over!'); }
  }
  function say(t) { if (!autopilot) msg.textContent = t; }

  // ---------- drawing ----------
  function hill(y, amp, freq, offset, color) {
    g.fillStyle = color; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin((x / W) * freq + offset) * amp);
    g.lineTo(W, H); g.fill();
  }
  function drawFence(x, glow) {
    const gy = H * 0.8, k = H / 400;
    if (glow) {
      const gr = g.createLinearGradient(x - zone * W, 0, x, 0);
      gr.addColorStop(0, 'rgba(255,213,74,.25)'); gr.addColorStop(1, 'rgba(255,200,40,.95)');
      g.fillStyle = gr; g.fillRect(x - (zone + TAKEOFF) * W * 0.85, gy - 6 * k, (zone + TAKEOFF) * W * 0.85, 22 * k);
      g.save(); g.shadowColor = '#ffd54a'; g.shadowBlur = 22 * k;
    }
    for (const dx of [-14, 14]) {
      const px = x + dx * k;
      const pg = g.createLinearGradient(px - 5 * k, 0, px + 5 * k, 0); pg.addColorStop(0, '#d39b5c'); pg.addColorStop(1, '#8c5a2b');
      g.fillStyle = pg; g.fillRect(px - 5 * k, gy - 62 * k, 10 * k, 62 * k);
      g.beginPath(); g.moveTo(px - 5 * k, gy - 62 * k); g.lineTo(px, gy - 70 * k); g.lineTo(px + 5 * k, gy - 62 * k); g.fill();
    }
    for (const yy of [-50, -28]) {
      const rg = g.createLinearGradient(0, gy + yy * k, 0, gy + (yy + 9) * k); rg.addColorStop(0, '#e9b679'); rg.addColorStop(1, '#a66d34');
      g.fillStyle = rg; g.fillRect(x - 24 * k, gy + yy * k, 48 * k, 9 * k);
    }
    if (glow) g.restore();
  }
  function drawCow(x, y, legPhase, happy) {
    const k = H / 400;
    g.save(); g.translate(x, y); g.scale(k, k);
    // legs
    const legs = [[-34, 0], [-20, Math.PI], [18, Math.PI], [32, 0]];
    for (const [lx, ph] of legs) {
      const swing = jump ? (lx < 0 ? 0.5 : -0.5) : Math.sin(legPhase + ph) * 0.35;
      g.save(); g.translate(lx, 10); g.rotate(swing);
      g.fillStyle = '#f4f4f4'; g.fillRect(-5, 0, 10, 30);
      g.fillStyle = '#3a3a3a'; g.fillRect(-5, 26, 10, 7);
      g.restore();
    }
    // body
    const bg = g.createRadialGradient(-10, -18, 10, 0, 0, 60); bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, '#d9dee4');
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, 0, 50, 30, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2b2f36';
    g.beginPath(); g.ellipse(-18, -8, 14, 10, 0.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(14, 10, 11, 8, -0.3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(26, -16, 8, 6, 0.2, 0, Math.PI * 2); g.fill();
    // tail
    g.strokeStyle = '#d9dee4'; g.lineWidth = 4; g.beginPath(); g.moveTo(-48, -6); g.quadraticCurveTo(-62, 0 + Math.sin(legPhase) * 6, -58, 18); g.stroke();
    g.fillStyle = '#2b2f36'; g.beginPath(); g.arc(-58, 20, 5, 0, Math.PI * 2); g.fill();
    // udder
    g.fillStyle = '#ffb3c4'; g.beginPath(); g.ellipse(-6, 26, 10, 6, 0, 0, Math.PI); g.fill();
    // head
    g.save(); g.translate(52, -22);
    g.fillStyle = '#f2d16b'; // horns
    g.beginPath(); g.ellipse(-8, -22, 4, 9, -0.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(10, -22, 4, 9, 0.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2b2f36'; // ears
    g.beginPath(); g.ellipse(-20, -12, 10, 5, -0.3, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(22, -12, 10, 5, 0.3, 0, Math.PI * 2); g.fill();
    const hg = g.createRadialGradient(-4, -10, 4, 0, 0, 30); hg.addColorStop(0, '#ffffff'); hg.addColorStop(1, '#d9dee4');
    g.fillStyle = hg; g.beginPath(); g.ellipse(0, 0, 22, 24, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffb3c4'; g.beginPath(); g.ellipse(2, 14, 18, 12, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c56b80'; g.beginPath(); g.arc(-4, 14, 2.5, 0, Math.PI * 2); g.arc(8, 14, 2.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#17242c';
    if (happy) { g.strokeStyle = '#17242c'; g.lineWidth = 3; g.beginPath(); g.arc(-8, -4, 5, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.beginPath(); g.arc(10, -4, 5, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    else { g.beginPath(); g.arc(-8, -4, 4, 0, Math.PI * 2); g.arc(10, -4, 4, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ff8fa8'; g.globalAlpha = 0.5; g.beginPath(); g.ellipse(-14, 4, 5, 3, 0, 0, Math.PI * 2); g.ellipse(17, 4, 5, 3, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
    g.restore();
    // bell
    g.fillStyle = '#f2b400'; g.beginPath(); g.arc(44, 4, 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c58f00'; g.beginPath(); g.arc(44, 7, 2.5, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#9fd6ff'); sky.addColorStop(0.7, '#e3f3ff'); sky.addColorStop(1, '#ffffff');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = '#ffd54a'; g.beginPath(); g.arc(W * 0.82, H * 0.14, H * 0.06, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)';
    for (let i = 0; i < 3; i++) {
      const cx = ((i * 0.45 - dist * 0.1) % 1.3 + 1.3) % 1.3 * W - 0.15 * W, cy = H * (0.12 + i * 0.07);
      g.beginPath(); g.ellipse(cx, cy, 34, 14, 0, 0, Math.PI * 2); g.ellipse(cx + 22, cy - 8, 22, 14, 0, 0, Math.PI * 2); g.fill();
    }
    hill(H * 0.58, H * 0.04, 5, -dist * 1.2, '#a8e0a0');
    hill(H * 0.68, H * 0.03, 8, -dist * 2.5, '#7bd67a');
    const gy = H * 0.8;
    const gg = g.createLinearGradient(0, gy, 0, H); gg.addColorStop(0, '#5cc65d'); gg.addColorStop(1, '#3fae46');
    g.fillStyle = gg; g.fillRect(0, gy, W, H - gy);
    // flowers on the ground
    for (let i = 0; i < 12; i++) {
      const fx = (((i * 0.37 + 0.1) - dist) % 1.2 + 1.2) % 1.2 * W - 0.1 * W, fy = gy + 12 + (i % 3) * 14;
      g.fillStyle = ['#fff', '#ffd54a', '#ff9fc4'][i % 3]; g.beginPath(); g.arc(fx, fy, 3.5, 0, Math.PI * 2); g.fill();
    }
    const fc = next();
    for (const f of fences) {
      const x = (f.at - dist) * W;
      if (x < -60 || x > W + 60) continue;
      const d = ahead(f);
      const glow = f === fc && f.state !== 'jumped' && d < TAKEOFF + zone && (f.state === 'ahead' || f.state === 'waiting');
      drawFence(x, glow);
    }
    const t = jump ? jump.t / JUMP_T : 0;
    const lift = jump ? Math.sin(Math.PI * t) * H * 0.3 : 0;
    const crouch = fc && fc.state === 'ready' && !jump ? 3 : 0;
    drawCow(COW_X * W, gy - 46 * (H / 400) - lift + crouch, walkT, !!jump || (fc && fc.state === 'ready'));
    // big smile cue above the cow while the glow is on
    if (fc && !jump && (fc.state === 'waiting' || (fc.state === 'ahead' && ahead(fc) < TAKEOFF + zone))) {
      const pulse = 1 + Math.sin(performance.now() / 250) * 0.08;
      g.font = `${Math.round(H * 0.09 * pulse)}px sans-serif`; g.textAlign = 'center';
      g.fillText('😁', COW_X * W + 10, gy - H * 0.32);
    }
    for (const ht of hearts) { g.globalAlpha = Math.max(0, Math.min(1, ht.life)); g.font = `${Math.round(H * 0.05)}px sans-serif`; g.fillText('💛', ht.x * W, ht.y * H); }
    g.globalAlpha = 1;
  }
  (function loop() { if (!alive) return; draw(); requestAnimationFrame(loop); })();

  function setup(n) {
    dist = 0; cleared = 0; clean = 0; jump = null;
    fences = Array.from({ length: n }, (_, i) => ({ at: COW_X + 0.95 + i * 1.15, state: 'ahead', clean: false }));
  }
  async function play() {
    running = true;
    while (alive && cleared < fences.length) await sleep(50);
    while (alive && jump) await sleep(50);
    running = false;
  }

  (async () => {
    setup(1);
    if (demo) {
      const demoBox = $(el, '#demo'), sayEl = $(el, '#demosay');
      demoBox.hidden = false;
      autopilot = () => {
        const fc = next();
        const glowing = fc && fc.state === 'ahead' && ahead(fc) < TAKEOFF + zone * 0.5;
        const on = glowing || (fc && fc.state === 'ready');
        buddy.update({ smileL: on ? 1 : 0.1, smileR: on ? 1 : 0.1 });
        sayEl.textContent = jump ? 'Wheee!' : on ? 'Smile!' : 'Smile when it glows';
        you.update({ smileL: on ? 1 : 0, smileR: on ? 1 : 0 });
        return !!glowing;
      };
      await play();
      autopilot = null;
      if (!alive) return;
      sayEl.textContent = 'Your turn!';
      buddy.update({ smileL: 1, smileR: 1 });
      const go = $(el, '#go');
      go.hidden = false;
      await new Promise((r) => (go.onclick = r));
      go.hidden = true; demoBox.hidden = true;
    }
    setup(FENCES);
    count.textContent = `0/${FENCES}`;
    msg.textContent = 'Smile when it glows';
    await waitTap(el, { float: true });
    if (!alive) return;
    moo();
    await play();
    if (!alive) return;
    sfx.yay();
    await sleep(1500);
    const summary = { fences: cleared, clean, total: FENCES, level };
    const progress = recordGame('cow', summary);
    app.go('results', { game: 'cow', summary, progress });
  })();

  return () => { alive = false; unsub(); app.hideCamera(); window.removeEventListener('resize', resize); };
}
