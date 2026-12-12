// Aah Plane. Fly over a cartoon landscape and through the hoops.
// Hold 'aah' and the plane climbs; stop and it glides gently down. It's about how LONG you hold,
// not how loud: any aah at normal speaking level counts. Touching a hoop never ends the game,
// it just doesn't count. 10 hoops per flight.
// With { demo: true } the teddy flies one hoop on its own first (onboarding), then "Your turn".
import { h, $, sleep } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { recordGame, gameLevel } from '../progress.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';
import { createLevelBar } from '../ui/levelbar.js';
import { createCharacter } from '../ui/character.js';
import { waitTap } from '../ui/ready.js';
import { sfx } from '../ui/sound.js';

const HOOPS = 10;
const PLANE_X = 0.27;            // plane's place across the screen (fraction of width)
const CLIMB = 0.22, SINK = 0.13; // screen heights per second, climbing (voiced) and gliding down: gentle
const SPEED = 0.2;               // screen widths per second
const GAP = 1.05;                // screen widths between hoops
const TOP = 0.1, GROUND = 0.8;

export function plane(app, { cal, demo = false }) {
  const level = gameLevel('plane');
  const half = Math.max(0.11, 0.17 - 0.01 * (level - 1)); // hoop opening (half height): big, a little smaller at higher levels
  const trains = level >= 2 ? 2 : 1; // rows of 3 hoops that need one long, steady aah
  const gate = voiceGate(cal, app.engine);
  const el = h(`
    <section class="screen plane">
      <div class="plane-top"><div class="counter" id="count"></div></div>
      <div class="plane-stage">
        <canvas id="sky" aria-label="Plane game"></canvas>
        <div class="plane-demo" id="demo" hidden><div id="buddy"></div><div class="cue-say">Aah to fly up!</div></div>
        <div id="lbwrap" class="plane-lb"></div>
        <button class="go-btn small" id="go" aria-label="Your turn" hidden>${ICONS.next}</button>
      </div>
      <p class="feedback big" id="msg"></p>
    </section>`);
  app.root.append(el);
  const canvas = $(el, '#sky'), g = canvas.getContext('2d');
  const msg = $(el, '#msg'), count = $(el, '#count');
  const lb = createLevelBar();
  $(el, '#lbwrap').append(lb.el);
  const buddy = createCharacter('player'); // your purple teddy shows how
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

  // World state. Distances in screen widths (x) and heights (y).
  let alive = true, running = false, autopilot = null, stopDemoSound = () => {};
  let y = 0.62, vy = 0, dist = 0, voiced = false, prop = 0, bump = 0;
  let crash = null; // { t } while the plane drops after touching a hoop
  let hoops = [], passed = 0, done = 0;
  const flashes = [];
  // Single hoops alternate higher/lower. A "row" is 3 hoops close together on a rising line
  // that a single steady aah follows all the way through.
  const ROW_DX = 0.14, ROW_DY = ROW_DX * CLIMB / SPEED;
  function makeHoops(n, startAt, rows = 0) {
    const out = [];
    let prev = 0.62, x = startAt, i = 0, k = 0;
    // put the rows after the 3rd and 6th hoop
    const rowAt = rows >= 2 ? [3, 6] : rows === 1 ? [4] : [];
    while (out.length < n) {
      if (rowAt.includes(k) && out.length + 3 <= n) {
        const y0 = Math.min(GROUND - half - 0.05, 0.66);
        for (let r = 0; r < 3; r++) out.push({ x: x + r * ROW_DX, y: y0 - r * ROW_DY, state: 'ahead', row: k });
        prev = y0 - 2 * ROW_DY; x += 2 * ROW_DX + GAP; k++;
        continue;
      }
      const up = i++ % 2 === 0;
      let hy = up ? prev - (0.1 + Math.random() * 0.12) : prev + (0.1 + Math.random() * 0.12);
      hy = Math.max(TOP + half + 0.04, Math.min(GROUND - half - 0.05, hy));
      out.push({ x, y: hy, state: 'ahead' });
      prev = hy; x += GAP; k++;
    }
    return out;
  }

  const unsub = app.engine.onFrame((f) => {
    if (!autopilot) lb.update(f, gate.threshold(f));
    if (!running) return;
    voiced = autopilot ? autopilot(f.now) : gate.voiced(f);
    step(Math.min(0.05, f.dt / 1000));
  });

  function step(dt) {
    prop += dt * 40;
    // Touched a hoop: the plane goes dark and drops to the grass, then takes off again.
    if (crash) {
      crash.t += dt;
      if (crash.t < 1.4) { vy = Math.min(0.9, vy + dt * 1.2); y = Math.min(GROUND - 0.03, y + vy * dt); }
      else { y += (0.58 - y) * Math.min(1, dt * 2.5); vy = 0; }
      if (crash.t > 2.6) crash = null;
      return;
    }
    // Ease the vertical speed towards climbing or gliding: smooth, never jerky.
    const goal = voiced ? -CLIMB : SINK;
    vy += (goal - vy) * Math.min(1, dt * 4);
    y = Math.max(TOP - 0.02, Math.min(GROUND - 0.03, y + vy * dt));
    dist += SPEED * dt;
    bump = Math.max(0, bump - dt * 3);
    // Heads-up before a row of hoops.
    const nextRow = hoops.find((o) => o.state === 'ahead' && o.row !== undefined && !o.told && o.x - dist < 0.75);
    if (nextRow && !autopilot) { hoops.forEach((o) => { if (o.row === nextRow.row) o.told = true; }); msg.textContent = 'Long aah through the row!'; }
    for (const hp of hoops) {
      const sx = hp.x - dist + PLANE_X;
      if (hp.state === 'ahead' && sx <= PLANE_X) {
        const ok = Math.abs(y - hp.y) <= half - 0.025;
        hp.state = ok ? 'passed' : 'missed';
        done++;
        if (ok) { passed++; sfx.pop(); flashes.push({ x: PLANE_X, y, t: 0 }); }
        else {
          bump = 1; sfx.miss(); crash = { t: 0 }; vy = 0.1;
          // the rest of that row is missed too
          if (hp.row !== undefined) for (const o of hoops) if (o.row === hp.row && o.state === 'ahead') { o.state = 'missed'; done++; }
        }
        if (!autopilot) {
          count.textContent = `${passed}/${HOOPS}`;
          msg.textContent = ok ? ['Great!', 'Nice!', 'Through!', 'Super!'][passed % 4] : (y > hp.y ? 'Aah longer' : 'Stop sooner');
        }
      }
    }
  }

  // ---------- Drawing: soft gradients and shading for a 3D cartoon look ----------
  const rand = (i) => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
  function hills(par, baseY, amp, colTop, colBot, seed, trees) {
    const off = (dist * par) % 1;
    const grad = g.createLinearGradient(0, (baseY - amp) * H, 0, H);
    grad.addColorStop(0, colTop); grad.addColorStop(1, colBot);
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(0, H);
    for (let i = 0; i <= 40; i++) {
      const u = i / 40, wx = (u + off) * 3 + seed;
      const hy = baseY - amp * (0.55 + 0.45 * Math.sin(wx * 2.1) * Math.cos(wx * 1.3 + seed));
      g.lineTo(u * W, hy * H);
    }
    g.lineTo(W, H); g.closePath(); g.fill();
    if (trees) {
      const n = 7;
      for (let k = -1; k <= n; k++) {
        const u = (k / n) - ((dist * par) % (1 / n)) * 1;
        const idx = Math.floor(dist * par * n) + k;
        if (rand(idx + seed) < 0.45) continue;
        const tx = u * W, wx = ((tx / W) + off) * 3 + seed;
        const ty = (baseY - amp * (0.55 + 0.45 * Math.sin(wx * 2.1) * Math.cos(wx * 1.3 + seed))) * H;
        const r = H * 0.035 * (0.8 + rand(idx) * 0.5);
        g.fillStyle = '#7a5230'; g.fillRect(tx - r * 0.15, ty - r * 0.2, r * 0.3, r * 1.1);
        const tg = g.createRadialGradient(tx - r * 0.35, ty - r * 1.4, r * 0.1, tx, ty - r, r * 1.2);
        tg.addColorStop(0, '#9be38c'); tg.addColorStop(1, '#2f8f3e');
        g.fillStyle = tg; g.beginPath(); g.arc(tx, ty - r, r, 0, Math.PI * 2); g.fill();
      }
    }
  }
  function cloud(cx, cy, s) {
    const cg = g.createLinearGradient(0, cy - s, 0, cy + s * 0.6);
    cg.addColorStop(0, '#ffffff'); cg.addColorStop(1, '#cfe3f5');
    g.fillStyle = cg;
    g.beginPath();
    g.arc(cx, cy, s * 0.55, 0, Math.PI * 2); g.arc(cx + s * 0.55, cy + s * 0.1, s * 0.45, 0, Math.PI * 2);
    g.arc(cx - s * 0.55, cy + s * 0.12, s * 0.4, 0, Math.PI * 2); g.arc(cx + s * 0.15, cy - s * 0.3, s * 0.45, 0, Math.PI * 2);
    g.fill();
  }
  // A hoop is drawn in two halves (back, then plane, then front) so the plane flies THROUGH it.
  function hoopHalf(hp, front) {
    const sx = (hp.x - dist + PLANE_X) * W, sy = hp.y * H, ry = half * H, rx = ry * 0.32, th = Math.max(7, H * 0.022);
    const col = hp.state === 'passed' ? ['#7ee08a', '#1e9e5a'] : ['#ffe066', '#e0a100'];
    const grad = g.createLinearGradient(sx - rx, sy - ry, sx + rx, sy + ry);
    grad.addColorStop(0, col[0]); grad.addColorStop(1, col[1]);
    g.lineWidth = th; g.strokeStyle = front ? grad : col[1];
    g.beginPath();
    if (front) g.ellipse(sx, sy, rx, ry, 0, -Math.PI / 2, Math.PI / 2); // right half nearer to the viewer
    else g.ellipse(sx, sy, rx, ry, 0, Math.PI / 2, Math.PI * 1.5);
    g.stroke();
    if (front) { g.lineWidth = th * 0.3; g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(sx, sy, rx, ry - th * 0.25, 0, -Math.PI / 2.4, -Math.PI / 8); g.stroke(); }
  }
  function drawPlane() {
    const px = PLANE_X * W, py = y * H, s = H * 0.075;
    const tilt = crash && crash.t < 1.4 ? 0.7 : Math.max(-0.45, Math.min(0.45, vy * 1.6)) + Math.sin(bump * 20) * bump * 0.25;
    const dark = crash && crash.t < 1.9;
    g.save(); g.translate(px, py); g.rotate(tilt);
    // shadow
    g.fillStyle = 'rgba(0,30,60,.12)'; g.beginPath(); g.ellipse(0, s * 1.4, s * 1.2, s * 0.18, 0, 0, Math.PI * 2); g.fill();
    // tail
    g.fillStyle = '#e0a100'; g.beginPath(); g.moveTo(-s * 1.1, -s * 0.1); g.lineTo(-s * 1.5, -s * 0.75); g.lineTo(-s * 1.15, -s * 0.75); g.lineTo(-s * 0.7, -s * 0.1); g.fill();
    // body
    const bg = g.createLinearGradient(0, -s * 0.5, 0, s * 0.5);
    if (dark) { bg.addColorStop(0, '#8a8f99'); bg.addColorStop(1, '#3d424b'); }
    else { bg.addColorStop(0, '#ffe680'); bg.addColorStop(0.5, '#ffc928'); bg.addColorStop(1, '#d99a00'); }
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, 0, s * 1.3, s * 0.45, 0, 0, Math.PI * 2); g.fill();
    // pilot: your purple teddy in the cockpit
    g.fillStyle = dark ? '#5a5466' : '#8a6bef';
    g.beginPath(); g.arc(-s * 0.05, -s * 0.55, s * 0.36, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(-s * 0.32, -s * 0.85, s * 0.13, 0, Math.PI * 2); g.arc(s * 0.22, -s * 0.85, s * 0.13, 0, Math.PI * 2); g.fill();
    g.fillStyle = dark ? '#9a94a6' : '#e6ddff'; g.beginPath(); g.ellipse(s * 0.08, -s * 0.45, s * 0.17, s * 0.12, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#17242c'; g.beginPath(); g.arc(-s * 0.08, -s * 0.62, s * 0.05, 0, Math.PI * 2); g.arc(s * 0.12, -s * 0.62, s * 0.05, 0, Math.PI * 2); g.fill();
    if (voiced) { g.fillStyle = '#5a1a24'; g.beginPath(); g.ellipse(s * 0.1, -s * 0.38, s * 0.06, s * 0.08, 0, 0, Math.PI * 2); g.fill(); }
    // cockpit rim over the teddy
    g.fillStyle = bg; g.beginPath(); g.ellipse(0, -s * 0.12, s * 0.55, s * 0.2, 0, 0, Math.PI * 2); g.fill();
    // wing (in front)
    const wg = g.createLinearGradient(0, 0, 0, s * 0.5);
    if (dark) { wg.addColorStop(0, '#6b717c'); wg.addColorStop(1, '#30343b'); } else { wg.addColorStop(0, '#5cc0ff'); wg.addColorStop(1, '#1f7cc8'); }
    g.fillStyle = wg; g.beginPath(); g.ellipse(-s * 0.1, s * 0.18, s * 0.75, s * 0.2, -0.08, 0, Math.PI * 2); g.fill();
    // nose and propeller
    g.fillStyle = '#e0453a'; g.beginPath(); g.arc(s * 1.28, 0, s * 0.16, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(40,50,60,.55)'; g.beginPath(); g.ellipse(s * 1.36, 0, s * 0.08, s * 0.7 * Math.abs(Math.sin(prop)), 0, 0, Math.PI * 2); g.fill();
    // highlight
    g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(s * 0.25, -s * 0.22, s * 0.5, s * 0.08, 0, 0, Math.PI * 2); g.fill();
    g.restore();
  }
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#5ab4f5'); sky.addColorStop(0.65, '#bfe3ff'); sky.addColorStop(1, '#e9f6ff');
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // sun with a glow
    const sg = g.createRadialGradient(W * 0.82, H * 0.14, 2, W * 0.82, H * 0.14, H * 0.16);
    sg.addColorStop(0, '#fff7c2'); sg.addColorStop(0.35, '#ffe066'); sg.addColorStop(1, 'rgba(255,224,102,0)');
    g.fillStyle = sg; g.beginPath(); g.arc(W * 0.82, H * 0.14, H * 0.16, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 4; i++) {
      const x = ((i * 0.37 + 0.15 - dist * 0.08) % 1.3 + 1.3) % 1.3 - 0.15;
      cloud(x * W, (0.12 + 0.1 * rand(i)) * H, H * (0.06 + 0.03 * rand(i + 9)));
    }
    hills(0.25, 0.74, 0.16, '#a9dcb4', '#7cc28d', 1.7, false);
    hills(0.6, 0.86, 0.12, '#79d27f', '#3f9f4c', 4.2, true);
    // ground stripe
    const gg = g.createLinearGradient(0, GROUND * H, 0, H);
    gg.addColorStop(0, '#5cbf5f'); gg.addColorStop(1, '#2f8a3a');
    g.fillStyle = gg; g.fillRect(0, (GROUND + 0.06) * H, W, H);
    const vis = hoops.filter((hp) => { const sx = hp.x - dist + PLANE_X; return sx > -0.2 && sx < 1.3; });
    vis.forEach((hp) => hoopHalf(hp, false));
    drawPlane();
    vis.forEach((hp) => hoopHalf(hp, true));
    for (const fl of flashes) {
      fl.t += 1 / 60;
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, r = fl.t * H * 0.25;
        g.fillStyle = `rgba(255,215,64,${Math.max(0, 1 - fl.t * 1.6)})`;
        g.beginPath(); g.arc(fl.x * W + Math.cos(a) * r, fl.y * H + Math.sin(a) * r, H * 0.012, 0, Math.PI * 2); g.fill();
      }
    }
    while (flashes.length && flashes[0].t > 0.7) flashes.shift();
  }
  (function loop() {
    if (!alive) return;
    draw();
    requestAnimationFrame(loop);
  })();

  async function flight(n, startAt, rows = 0) {
    hoops = makeHoops(n, startAt, rows);
    passed = 0; done = 0; dist = 0; y = 0.62; vy = 0;
    running = true;
    while (alive && done < n) await sleep(100);
    await sleep(900);
    running = false;
  }

  (async () => {
    if (demo) {
      // Onboarding: the teddy flies through one hoop by itself, saying aah to climb.
      const demoBox = $(el, '#demo');
      demoBox.hidden = false;
      count.textContent = '';
      // Autopilot: hold aah while below the hoop, stop when level with it.
      // Sarah-Jane's real 'aah' plays while the teddy climbs.
      const aahSound = new Audio('media/sarah-aah.mp3');
      let wasOn = false;
      stopDemoSound = () => aahSound.pause();
      autopilot = () => { const hp = hoops.find((x) => x.state === 'ahead'); const on = hp ? y > hp.y + 0.02 : false;
        if (on && !wasOn) { aahSound.currentTime = 0; aahSound.play().catch(() => {}); } else if (!on && wasOn) aahSound.pause(); wasOn = on; buddy.update({ open: on ? 0.9 : 0, smileL: on ? 0 : 0.6, smileR: on ? 0 : 0.6 }); buddy.el.classList.toggle('aahing', on); return on; };
      hoops = [];
      await flight(1, 0.75);
      autopilot = null; stopDemoSound();
      if (!alive) return;
      $(el, '#demo .cue-say').textContent = 'Your turn!';
      buddy.update({ smileL: 1, smileR: 1 });
      const go = $(el, '#go');
      go.hidden = false;
      await new Promise((r) => (go.onclick = r));
      go.hidden = true;
      demoBox.hidden = true;
    }
    count.textContent = `0/${HOOPS}`;
    hoops = makeHoops(HOOPS, 0.9, trains); dist = 0; y = 0.62;
    msg.textContent = 'Aah to fly up';
    await waitTap(el, { float: true });
    if (!alive) return;
    await waitForQuiet(app, gate, () => alive);
    await flight(HOOPS, 0.9, trains);
    if (!alive) return;
    const summary = { hoops: passed, total: HOOPS, level };
    const progress = recordGame('plane', summary);
    app.go('results', { game: 'plane', summary, progress });
  })();

  return () => { stopDemoSound(); alive = false; running = false; unsub(); window.removeEventListener('resize', resize); };
}
