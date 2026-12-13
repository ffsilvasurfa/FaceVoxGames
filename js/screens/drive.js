// Drive. The purple teddy drives a little yellow car down a country road to the seaside.
// AAH to drive (hold it to keep going: it's about sustaining, not loudness), go quiet and the
// car gently rolls to a stop. Traffic lights on the way: when one turns red, stop (be quiet);
// when it turns green, aah to set off again. That trains starting and stopping the voice.
// You CAN run a red light (Fiona, 13 Dec): keep aahing and the car drives straight through, but a
// police car comes, nee-naw, pulls you over (which costs time) and puts 3 points on your licence.
// Going quiet near a red light stops the car neatly at the line. The aim is to reach the seaside
// quickly: a speedometer and a journey clock show how you're doing.
// With { demo: true } the teddy drives up to one light first.
import { h, $, sleep } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { recordGame, gameLevel } from '../progress.js';
import { createCharacter } from '../ui/character.js';
import { waitTap } from '../ui/ready.js';
import { sfx, tone } from '../ui/sound.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';

const HZ = 0.42;            // horizon height (fraction of canvas)
const SPACING = 34;         // road units between traffic lights
const ACCEL = 1.8, COAST = 4.5;   // quiet = brake firmly: stops within about a second (Fiona, 13 Dec)

export function drive(app, { cal, demo = false }) {
  const level = gameLevel('drive');
  const LIGHTS = Math.min(8, 3 + level);
  const MAX = Math.min(7, 5 + 0.4 * (level - 1)); // road units per second
  const gate = voiceGate(cal, app.engine);
  const el = h(`
    <section class="screen tower drivegame">
      <div class="drive-trip"><span>🏠</span><div class="drive-line"><span class="drive-dot" id="dot">🚗</span></div><span>🏖️</span></div>
      <div class="drive-info"><span class="drive-clock">⏱ <b id="clock">0</b></span><span class="drive-lic" aria-label="Points on licence">🪪 <b id="lic">0</b></span></div>
      <div class="tower-stage">
        <canvas id="cv" aria-label="Drive"></canvas>
        <div class="plane-demo" id="demo" hidden><div id="buddy"></div><div class="cue-say" id="demosay">Aah to drive</div></div>
        <button class="go-btn small" id="go" aria-label="Your turn" hidden>${ICONS.next}</button>
      </div>
      <p class="feedback big" id="msg"></p>
    </section>`);
  app.root.append(el);
  const canvas = $(el, '#cv'), g = canvas.getContext('2d'), msg = $(el, '#msg'), dot = $(el, '#dot'), lic = $(el, '#lic'), clockEl = $(el, '#clock');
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

  let alive = true, autopilot = null, running = false, voiced = false;
  let pos = 0, speed = 0, tripLen = 100, lights = [], trees = [];
  let goodStops = 0, reds = 0, engineHum = 0, points = 0, police = null, clock = 0;

  function setup(n, allRed = false) {
    pos = 0; speed = 0; goodStops = 0; reds = 0; points = 0; police = null; clock = 0;
    lights = Array.from({ length: n }, (_, i) => ({
      at: SPACING * (i + 1), willRed: allRed || i === 0 || Math.random() < 0.7, state: 'green', t: 0, judged: false,
    }));
    tripLen = SPACING * (n + 1);
    trees = Array.from({ length: 56 }, (_, i) => ({ at: 4 + i * ((tripLen - 8) / 56) + Math.random() * 2, side: i % 2 ? 1 : -1, kind: i % 5 === 0 ? 'house' : 'tree' }));
  }

  const unsub = app.engine.onFrame((f) => {
    voiced = autopilot ? autopilot() : gate.voiced(f);
    step(Math.min(0.05, f.dt / 1000));
  });

  const ahead = () => lights.find((l) => l.at - 1 > pos - 0.01 && pos < l.at);
  function step(dt) {
    for (const l of lights) {
      if (l.state === 'amber') { l.t += dt; if (l.t > 1.2) { l.state = 'red'; l.t = 0; if (running && !autopilot) { msg.textContent = 'Stop!'; } } }
      else if (l.state === 'red' && speed < 0.05 && l.at - pos < 20) { l.t += dt; if (l.t > 3) { l.state = 'go'; sfx.ding(); if (running && !autopilot) msg.textContent = 'Aah to go!'; } }
    }
    if (police) stepPolice(dt);
    if (!running) { speed = Math.max(0, speed - COAST * dt * 2); return; }
    clock += dt;
    const l = ahead();
    if (l && l.state === 'green' && l.willRed && l.at - pos < 22) { l.state = 'amber'; l.t = 0; }
    const pulledOver = police && police.phase !== 'leave';
    speed = pulledOver ? Math.max(0, speed - 4 * dt) : voiced ? Math.min(MAX, speed + ACCEL * dt) : Math.max(0, speed - COAST * dt);
    let np = pos + speed * dt;
    const red = l && (l.state === 'red' || l.state === 'amber');
    if (red && np >= l.at - 1) {
      if (!voiced) {
        // Quiet as you reach the line: the car stops neatly there.
        np = l.at - 1; speed = 0;
        if (!l.judged) { l.judged = true; reds++; goodStops++; if (!autopilot) msg.textContent = 'Well stopped!'; }
      } else if (!l.judged && l.state === 'amber') {
        l.judged = true; // through on amber: allowed, no harm done
      } else if (!l.judged) {
        // Still aahing: straight through the red light... and here come the police.
        l.judged = true; l.ran = true; reds++;
        police = { phase: 'chase', t: 0, x: 1.4 };
        if (!autopilot) msg.textContent = 'Uh oh…';
      }
    } else if (l && (l.state === 'red' || l.state === 'amber') && speed < 0.05 && !l.judged && l.at - np < 6) {
      l.judged = true; reds++; goodStops++;    // stopped nicely before the line
      if (!autopilot) msg.textContent = 'Well stopped!';
    }
    pos = Math.min(tripLen, np);
    dot.style.left = `${(pos / tripLen) * 100}%`;
    clockEl.textContent = Math.floor(clock);
    // soft engine purr while moving
    engineHum += dt;
    if (speed > 0.5 && engineHum > 0.35) { engineHum = 0; tone({ freq: 70 + speed * 10, dur: 0.3, type: 'triangle', vol: 0.06 }); }
  }

  // Police: siren, drive up beside you, pull you over for a few seconds, 3 points, drive off.
  let sirenT = 0;
  function stepPolice(dt) {
    police.t += dt;
    sirenT += dt;
    if (police.phase !== 'leave' && sirenT > 0.45) { sirenT = 0; const hi = Math.floor(police.t / 0.45) % 2 === 0; tone({ freq: hi ? 960 : 720, dur: 0.42, type: 'square', vol: 0.05 }); tone({ freq: hi ? 960 : 720, dur: 0.42, type: 'triangle', vol: 0.12 }); }
    if (police.phase === 'chase') { police.x += (0.62 - police.x) * Math.min(1, dt * 1.5); if (police.t > 2.2) { police.phase = 'book'; police.t = 0; } }
    else if (police.phase === 'book') {
      if (police.t > 0.6 && !police.booked) {
        police.booked = true; points += 3; sfx.miss();
        lic.textContent = points; lic.parentElement.classList.add('bump'); setTimeout(() => lic.parentElement.classList.remove('bump'), 700);
        msg.textContent = '🪪 +3 points!';
      }
      if (police.t > 4.5) { police.phase = 'leave'; police.t = 0; msg.textContent = 'Off you go!'; }
    } else if (police.phase === 'leave') { police.x += dt * 1.2; if (police.x > 1.6) police = null; }
  }

  // ---------- drawing ----------
  const bend = (s) => Math.sin(s * 0.045) * 0.9 + Math.sin(s * 0.11) * 0.3;
  function centreAt(p, z) { return W / 2 + (bend(pos + z) - bend(pos)) * W * 0.35 * (1 - p) * (1 - p) * 2.2; }
  function project(z) {
    const p = 1 / (z * 0.35 + 1);
    const y = HZ * H + p * (H - HZ * H);
    return { p, y, x: centreAt(p, z), half: p * W * 0.42 };
  }
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, HZ * H);
    sky.addColorStop(0, '#8fd0ff'); sky.addColorStop(1, '#e6f5ff');
    g.fillStyle = sky; g.fillRect(0, 0, W, HZ * H + 1);
    g.fillStyle = '#ffd54a'; g.beginPath(); g.arc(W * 0.78, H * 0.12, H * 0.05, 0, Math.PI * 2); g.fill();
    // distant hills
    g.fillStyle = '#a8e0a0'; g.beginPath(); g.moveTo(0, HZ * H);
    for (let x = 0; x <= W; x += 10) g.lineTo(x, HZ * H - 18 - Math.sin(x / W * 6 + pos * 0.01) * 12 - Math.sin(x / W * 13) * 6);
    g.lineTo(W, HZ * H); g.fill();
    // road, line by line from horizon to bottom
    const top = Math.ceil(HZ * H);
    for (let y = top; y < H; y += 2) {
      const p = (y - HZ * H) / (H - HZ * H);
      const z = (1 / Math.max(p, 0.001) - 1) / 0.35;
      const cx = centreAt(p, z), half = p * W * 0.42;
      const beyond = z - (tripLen - pos);
      if (beyond > 0) { g.fillStyle = beyond < 2.5 ? '#f7e1a0' : '#4fb6f0'; g.fillRect(0, y, W, 2); continue; }
      const band = Math.floor((z + pos) / 2.2) % 2 === 0;
      g.fillStyle = band ? '#5cc65d' : '#52b953'; g.fillRect(0, y, W, 2);
      g.fillStyle = band ? '#e9eef3' : '#e94b4b'; g.fillRect(cx - half * 1.12, y, half * 2.24, 2);
      g.fillStyle = '#6b7380'; g.fillRect(cx - half, y, half * 2, 2);
      if (Math.floor((z + pos) / 3) % 2 === 0) { g.fillStyle = '#fff4c2'; g.fillRect(cx - half * 0.03, y, half * 0.06, 2); }
    }
    // roadside things and lights, far to near
    const things = [];
    for (const t of trees) { const z = t.at - pos; if (z > 0.3 && z < 60) things.push({ z, t }); }
    for (const l of lights) { const z = l.at - pos; if (z > -0.5 && z < 60) things.push({ z, l }); }
    things.sort((a, b) => b.z - a.z);
    for (const th of things) {
      const pr = project(Math.max(0.05, th.z));
      if (th.t) {
        const x = pr.x + th.t.side * pr.half * 1.6, s = pr.p * H * 0.9;
        if (th.t.kind === 'tree') {
          g.fillStyle = '#8c5a2b'; g.fillRect(x - s * 0.04, pr.y - s * 0.3, s * 0.08, s * 0.3);
          const tg = g.createRadialGradient(x - s * 0.06, pr.y - s * 0.45, s * 0.02, x, pr.y - s * 0.38, s * 0.2);
          tg.addColorStop(0, '#7bd67a'); tg.addColorStop(1, '#2c7f33');
          g.fillStyle = tg; g.beginPath(); g.arc(x, pr.y - s * 0.4, s * 0.18, 0, Math.PI * 2); g.fill();
        } else {
          g.fillStyle = '#fff'; g.fillRect(x - s * 0.15, pr.y - s * 0.22, s * 0.3, s * 0.22);
          g.fillStyle = '#e0662c'; g.beginPath(); g.moveTo(x - s * 0.19, pr.y - s * 0.22); g.lineTo(x, pr.y - s * 0.38); g.lineTo(x + s * 0.19, pr.y - s * 0.22); g.fill();
          g.fillStyle = '#3a9ae6'; g.fillRect(x - s * 0.04, pr.y - s * 0.1, s * 0.08, s * 0.1);
        }
      } else {
        const l = th.l, s = pr.p * H * 1.1, x = pr.x + pr.half * 1.25;
        // stop line across the road
        if (l.at - 1 - pos > 0.05) {
          const pl = project(l.at - 1 - pos);
          g.fillStyle = '#fff'; g.fillRect(pl.x - pl.half, pl.y - Math.max(1, pl.p * 6), pl.half * 2, Math.max(2, pl.p * 8));
        }
        g.fillStyle = '#2b2f36'; g.fillRect(x - s * 0.02, pr.y - s * 0.55, s * 0.04, s * 0.55);
        g.fillStyle = '#17242c'; g.beginPath(); g.roundRect(x - s * 0.07, pr.y - s * 0.85, s * 0.14, s * 0.34, s * 0.03); g.fill();
        const on = { red: l.state === 'red', amber: l.state === 'amber', green: l.state === 'green' || l.state === 'go' };
        [['red', '#ff4a4a', 0.78], ['amber', '#ffb000', 0.68], ['green', '#3fe06a', 0.58]].forEach(([k, c, yy]) => {
          g.fillStyle = on[k] ? c : '#3a4048';
          if (on[k]) { g.save(); g.shadowColor = c; g.shadowBlur = s * 0.15; }
          g.beginPath(); g.arc(x, pr.y - s * yy, s * 0.04, 0, Math.PI * 2); g.fill();
          if (on[k]) g.restore();
        });
      }
    }
    drawCar();
    if (police) drawPolice();
    drawSpeedo();
  }
  function drawPolice() {
    const k = H / 420 * 0.85, cx = police.x * W, by = H - 30 * k;
    const flash = Math.floor(performance.now() / 180) % 2 === 0;
    g.save(); g.translate(cx, by); g.scale(k, k);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(0, 4, 92, 12, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#22262c'; g.beginPath(); g.roundRect(-82, -26, 30, 30, 8); g.roundRect(52, -26, 30, 30, 8); g.fill();
    g.fillStyle = '#f4f6f8'; g.beginPath(); g.roundRect(-86, -70, 172, 56, 18); g.fill(); g.beginPath(); g.roundRect(-62, -122, 124, 60, 22); g.fill();
    // blue and yellow check band
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f2d000' : '#1f4fbf'; g.fillRect(-86 + i * 21.5, -52, 21.5, 16); }
    g.fillStyle = '#bfe3ff'; g.beginPath(); g.roundRect(-50, -114, 100, 44, 14); g.fill();
    g.fillStyle = flash ? '#2f7bff' : '#9cc3ff'; g.beginPath(); g.roundRect(-30, -136, 26, 14, 5); g.fill();
    g.fillStyle = flash ? '#9cc3ff' : '#2f7bff'; g.beginPath(); g.roundRect(4, -136, 26, 14, 5); g.fill();
    if (flash) { g.save(); g.shadowColor = '#2f7bff'; g.shadowBlur = 30; g.fillStyle = 'rgba(47,123,255,.5)'; g.beginPath(); g.arc(-17, -129, 10, 0, Math.PI * 2); g.fill(); g.restore(); }
    g.fillStyle = '#1f4fbf'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText('POLICE', 0, -18);
    g.restore();
  }
  // Speedometer: a dial with a needle and the speed in mph, bottom left.
  function drawSpeedo() {
    const r = Math.min(W, H) * 0.11, cx = r + 12, cy = H - r * 0.55 - 10;
    const mph = Math.round(speed * 6);
    g.save();
    g.fillStyle = 'rgba(23,36,44,.85)'; g.beginPath(); g.arc(cx, cy, r, Math.PI, 0); g.lineTo(cx + r, cy + r * 0.35); g.lineTo(cx - r, cy + r * 0.35); g.fill();
    g.strokeStyle = '#3a4048'; g.lineWidth = r * 0.14; g.beginPath(); g.arc(cx, cy, r * 0.78, Math.PI, 0); g.stroke();
    g.strokeStyle = '#ffd54a'; g.beginPath(); g.arc(cx, cy, r * 0.78, Math.PI, Math.PI + Math.PI * Math.min(1, speed / 7)); g.stroke();
    const a = Math.PI + Math.PI * Math.min(1, speed / 7);
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 0.7, cy + Math.sin(a) * r * 0.7); g.stroke();
    g.fillStyle = '#fff'; g.font = `bold ${Math.round(r * 0.42)}px sans-serif`; g.textAlign = 'center'; g.fillText(String(mph), cx, cy + r * 0.3);
    g.restore();
  }
  function drawCar() {
    const k = H / 420, sway = (bend(pos + 3) - bend(pos)) * 30 * k;
    const cx = W / 2 + sway, by = H - 18 * k;
    const bob = speed > 0.3 ? Math.sin(performance.now() / 90) * 1.2 : 0;
    g.save(); g.translate(cx, by + bob); g.scale(k, k);
    g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(0, 4, 92, 12, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#22262c'; g.beginPath(); g.roundRect(-82, -26, 30, 30, 8); g.roundRect(52, -26, 30, 30, 8); g.fill();
    const body = g.createLinearGradient(0, -110, 0, 0); body.addColorStop(0, '#ffe27a'); body.addColorStop(0.5, '#f2b400'); body.addColorStop(1, '#c58f00');
    g.fillStyle = body; g.beginPath(); g.roundRect(-86, -70, 172, 56, 18); g.fill();
    g.beginPath(); g.roundRect(-62, -122, 124, 60, 22); g.fill();
    // rear window with the purple teddy's head and ears
    g.fillStyle = '#bfe3ff'; g.beginPath(); g.roundRect(-50, -114, 100, 44, 14); g.fill();
    g.save(); g.beginPath(); g.roundRect(-50, -114, 100, 44, 14); g.clip();
    g.fillStyle = '#8a6bef'; g.beginPath(); g.arc(0, -66, 30, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(-24, -94, 11, 0, Math.PI * 2); g.arc(24, -94, 11, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c7b6ff'; g.beginPath(); g.arc(-24, -94, 5.5, 0, Math.PI * 2); g.arc(24, -94, 5.5, 0, Math.PI * 2); g.fill();
    g.restore();
    // lights and plate
    const braking = speed > 0.05 && !voiced;
    g.fillStyle = braking || speed < 0.05 ? '#ff4a4a' : '#b8322f';
    g.beginPath(); g.roundRect(-78, -58, 26, 14, 5); g.roundRect(52, -58, 26, 14, 5); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-26, -44, 52, 18, 4); g.fill();
    g.fillStyle = '#17242c'; g.font = 'bold 13px sans-serif'; g.textAlign = 'center'; g.fillText('AAH', 0, -30);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.roundRect(-80, -66, 160, 6, 3); g.fill();
    // little puffs while moving
    if (speed > 0.5) { g.fillStyle = 'rgba(255,255,255,.7)'; const t = performance.now() / 200; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(-60 - i * 12, -6 + Math.sin(t + i) * 3, 6 + i * 2, 0, Math.PI * 2); g.fill(); } }
    g.restore();
  }
  (function loop() { if (!alive) return; draw(); requestAnimationFrame(loop); })();

  async function trip() {
    running = true;
    while (alive && (pos < tripLen - 0.01 || police)) {
      // Out of lights: roll on to the seaside by itself once the last light is passed.
      await sleep(50);
    }
    running = false;
  }

  (async () => {
    if (demo) {
      setup(1, true);
      tripLen = SPACING + 8;
      const demoBox = $(el, '#demo'), say = $(el, '#demosay');
      demoBox.hidden = false;
      autopilot = () => {
        const l = lights[0];
        const stopNow = (l.state === 'amber' || l.state === 'red') && l.at - pos < 12;
        const v = !stopNow;
        buddy.update({ open: v ? 0.8 : 0, smileL: v ? 0.2 : 0.4, smileR: v ? 0.2 : 0.4 });
        buddy.el.classList.toggle('aahing', v);
        say.textContent = v ? (l.state === 'go' ? 'Green: aah!' : 'Aah to drive') : 'Red: stop';
        return v;
      };
      await trip();
      autopilot = null;
      buddy.el.classList.remove('aahing');
      if (!alive) return;
      say.textContent = 'Your turn!';
      buddy.update({ smileL: 1, smileR: 1 });
      const go = $(el, '#go');
      go.hidden = false;
      await new Promise((r) => (go.onclick = r));
      go.hidden = true; demoBox.hidden = true;
    }
    setup(LIGHTS);
    msg.textContent = 'Aah to drive';
    await waitTap(el, { float: true });
    if (!alive) return;
    await waitForQuiet(app, gate, () => alive);
    await trip();
    if (!alive) return;
    msg.textContent = 'You made it!';
    sfx.fanfare();
    await sleep(2200);
    const summary = { lights: LIGHTS, reds, goodStops, points, time: Math.round(clock), level };
    const progress = recordGame('drive', summary);
    app.go('results', { game: 'drive', summary, progress });
  })();

  return () => { alive = false; unsub(); window.removeEventListener('resize', resize); };
}
