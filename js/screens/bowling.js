// Ten-pin Bowling, in real 3D (three.js). 5 frames, up to 2 balls each.
//   AAH to aim: while you hold an 'aah', the aim line sweeps slowly across the lane (left to right,
//   then back). Stop when it points where you want. Aah again to nudge it on. It's about how LONG
//   you hold, not how loud, so a gentle aah works. Higher levels sweep more slowly (longer aahs).
//   SMILE to bowl: once you've aimed and gone quiet, a smile sends the ball down the lane.
//   A bigger smile rolls it a little faster.
// After each ball the game carries on by itself with calm pauses: no taps between balls.
// The app's own sounds (rolling, pins, Sarah-Jane's demo 'aah') always finish before the mic
// listens again, so they can never count as your aah.
// Levels 1-2 have bumpers along the gutters (the ball can't fall in).
import { h, $, sleep, clamp } from '../ui/dom.js';
import { recordGame, gameLevel } from '../progress.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';
import { createInkFace } from '../ui/inkfaces.js';
import { createDial } from '../ui/dial.js';
import { waitTap } from '../ui/ready.js';
import { sfx, tone, noise } from '../ui/sound.js';
import { LANE, rack, createRoll } from '../games/bowling-physics.js';

const FRAMES = 5;
const SMILE_ON = 0.45;          // fraction of your own biggest smile that bowls the ball
const POCKET = 0.08;            // the demo aims just right of the head pin

export function bowling(app, { cal, demo = false }) {
  const faceCal = app.store.lastCalibration('face');
  if (!faceCal) { app.go('calibrate', { next: app.dose ? 'dose-retry' : 'games' }); return; }
  const level = gameLevel('bowling');
  const bumpers = level <= 2;
  const sweepS = Math.min(6, 3.2 + 0.5 * (level - 1));   // seconds of aah for one sweep across
  const range = bumpers ? 0.44 : 0.6;                      // aim limits (at the head pin)
  const gate = voiceGate(cal, app.engine);
  const span = Math.max(0.05, faceCal.max - faceCal.rest);

  const el = h(`
    <section class="screen bowling">
      <div class="bowl-frames" id="frames">${Array.from({ length: FRAMES }, (_, i) => `<div class="bf" data-i="${i}"><span></span><span></span></div>`).join('')}</div>
      <div class="bowl-stage">
        <canvas id="cv" aria-label="Bowling lane"></canvas>
        <div class="bowl-guide" id="guide" hidden><div id="gface"></div><div class="cue-say" id="gsay"></div></div>
        <div class="bowl-dial"><div id="dial"></div></div>
        <div class="bowl-call" id="call"></div>
      </div>
      <p class="feedback big" id="msg"></p>
      <div class="lost" id="lost" hidden>📱🙂</div>
    </section>`);
  app.root.append(el);
  const canvas = $(el, '#cv'), msg = $(el, '#msg'), call = $(el, '#call'), lost = $(el, '#lost');
  const guide = createInkFace('pebble', { label: 'FaceVox guide', cls: 'bowl-guide-face' });
  $(el, '#gface').replaceWith(guide.el);
  const dial = createDial({ period: sweepS, size: 'small' });
  $(el, '#dial').replaceWith(dial.el);

  let alive = true, THREE = null, view = null;
  // Live input: either you, or the guide's autopilot during the demo.
  let auto = null;                  // { voiced, smile } while the demo plays
  let voiced = false, smile = 0, present = true;
  const unsub = app.engine.onFrame((f) => {
    present = f.facePresent;
    lost.hidden = present || !!auto;
    if (auto) { voiced = auto.voiced; smile = auto.smile; }
    else { voiced = gate.voiced(f); smile = present ? clamp((f.smileRaw - faceCal.rest) / span, 0, 1.5) : 0; }
  });

  // ---------- Game state ----------
  let pins = [], roll = null, phase = 'idle';   // idle | aim | roll
  let aimX = -range, aimDir = 1, aimed = false, holdS = 0;
  const ballStart = { x: 0, d: 0.35 };
  const frames = [];                          // [[k1, k2?], ...]
  let abort = false;                          // ends a demo roll early

  function marks(fr) {
    const [a, b] = fr;
    if (a === 10) return ['X', ''];
    const m1 = a === 0 ? '–' : String(a);
    if (b === undefined) return [m1, ''];
    return [m1, a + b === 10 ? '/' : b === 0 ? '–' : String(b)];
  }
  function showFrames(cur = -1) {
    el.querySelectorAll('.bf').forEach((box, i) => {
      const [s1, s2] = box.children;
      const m = frames[i] ? marks(frames[i]) : ['', ''];
      s1.textContent = m[0]; s2.textContent = m[1];
      box.classList.toggle('cur', i === cur);
      box.classList.toggle('x', !!frames[i] && frames[i][0] === 10);
    });
  }
  // Celebration: a burst of confetti and stars from the pins (no faces: Fiona, 16 Dec).
  function confetti(n = 40) {
    const stage = $(el, '.bowl-stage');
    const cols = ['#ffd23f', '#5fe08a', '#ff6b6b', '#5cc0ff', '#b99cff', '#ffffff'];
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i');
      c.className = 'bowl-confetti' + (i % 4 === 0 ? ' star' : '');
      if (i % 4 === 0) c.textContent = '★';
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4, v = 120 + Math.random() * 220;
      c.style.setProperty('--dx', `${Math.cos(a) * v}px`);
      c.style.setProperty('--dy', `${Math.sin(a) * v}px`);
      c.style.setProperty('--r', `${(Math.random() - 0.5) * 900}deg`);
      c.style.color = c.style.background = cols[i % cols.length];
      if (i % 4 === 0) c.style.background = 'none';
      c.style.animationDelay = `${Math.random() * 0.15}s`;
      stage.append(c);
      setTimeout(() => c.remove(), 2200);
    }
  }
  function shout(text, cls = '') {
    if (cls === 'strike') confetti(60); else if (cls === 'spare') confetti(36);
    call.textContent = text; call.className = 'bowl-call on ' + cls;
    setTimeout(() => { if (call.textContent === text) call.className = 'bowl-call'; }, 1800);
  }

  // ---------- Sounds (only while the mic isn't listening for an aah) ----------
  const rumble = (s) => noise({ dur: s, from: 90, to: 160, vol: 0.22, q: 0.7 });
  function crash(n) {
    noise({ dur: 0.35, from: 2500, to: 900, vol: 0.25, q: 0.6 });
    for (let i = 0; i < Math.min(8, n + 2); i++) tone({ freq: 700 + Math.random() * 900, to: 300, dur: 0.07, type: 'triangle', vol: 0.12, delay: 0.03 + i * 0.045 + Math.random() * 0.03 });
  }

  // ---------- One ball ----------
  // Resolves with how many of the standing pins went down.
  async function bowl({ guideAim = null } = {}) {
    const upBefore = pins.filter((p) => p.state === 'up');
    aimX = -range; aimDir = 1; aimed = false; holdS = 0;
    dial.update(0);
    view.resetBall();
    view.camTo('aim');
    phase = 'aim';
    msg.textContent = 'Aah to aim';
    if (!auto) await waitForQuiet(app, gate, () => alive);
    // Aim (voice) then wait for the smile.
    let wasVoiced = false, quietSince = performance.now(), last = performance.now(), peak = 0, windup = 0;
    while (alive && !abort) {
      await new Promise((r) => requestAnimationFrame(r));
      const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (guideAim !== null && auto) auto.voiced = aimX < guideAim || !aimed;
      if (voiced) {
        aimed = true; holdS += dt;
        aimX += aimDir * (2 * range / sweepS) * dt;
        if (aimX > range) { aimX = range; aimDir = -1; }
        if (aimX < -range) { aimX = -range; aimDir = 1; }
        quietSince = now; windup = 0; peak = 0;
        dial.update(holdS, 'good');
        if (!wasVoiced) msg.textContent = 'Aah…';
      } else {
        if (wasVoiced) { msg.textContent = 'Smile to bowl!'; dial.update(holdS, ''); }
        // Smile counts once you've aimed and been quiet a moment (so an aah never bowls by accident).
        if (aimed && now - quietSince > 350) {
          if (smile > SMILE_ON) { windup += dt; peak = Math.max(peak, smile); }
          else windup = 0;
          if (windup > 0.25) break;
        }
      }
      wasVoiced = voiced;
      view.aimAt(aimX, aimed && !voiced);
    }
    if (!alive || abort) return 0;
    // Roll!
    phase = 'roll';
    msg.textContent = '';
    const speed = 4.3 + 2.2 * clamp((peak - SMILE_ON) / 0.55);
    roll = createRoll(pins, { aimX, speed, bumpers });
    view.aimAt(null);
    rumble(Math.min(2.2, LANE.D0 / speed + 0.3));
    sfx.whoosh();
    let crashed = false, clacks = 0, t0 = performance.now(), last2 = t0;
    while (alive && !abort && !roll.done) {
      await new Promise((r) => requestAnimationFrame(r));
      const now = performance.now(), dt = Math.min(0.05, (now - last2) / 1000); last2 = now;
      const n = Math.ceil(dt / (1 / 240));
      for (let i = 0; i < n; i++) roll.step(dt / n);
      for (const e of roll.events.splice(0)) {
        if (e.type === 'hit' && !crashed) { crashed = true; crash(upBefore.length); }
        else if (e.type === 'clack' && clacks++ < 10) tone({ freq: 900 + Math.random() * 700, to: 400, dur: 0.05, type: 'triangle', vol: 0.08 });
        else if (e.type === 'gutter') tone({ freq: 160, to: 110, dur: 0.4, vol: 0.12 });
        else if (e.type === 'bumper') tone({ freq: 240, to: 180, dur: 0.12, type: 'triangle', vol: 0.15 });
      }
      view.camTo('follow', roll.ball);
      if (now - t0 > 12000) break;
    }
    phase = 'idle';
    roll = null;
    return upBefore.filter((p) => p.state !== 'up').length;
  }

  // Sweep away the fallen pins (the standing ones stay where they are).
  async function sweep() {
    view.sweepOut();
    await sleep(900);
    pins = pins.filter((p) => p.state === 'up');
    pins.forEach((p) => { p.vx = p.vd = 0; });
    view.setPins(pins);
  }

  async function playFrames() {
    for (let f = 0; f < FRAMES && alive; f++) {
      showFrames(f);
      pins = rack(); view.setPins(pins);
      const k1 = await bowl();
      if (!alive) return;
      frames[f] = [k1]; showFrames(f);
      await sleep(400);
      if (k1 === 10) { shout('STRIKE!', 'strike'); sfx.yay(); await sleep(2400); continue; }
      shout(k1 === 0 ? 'Oops!' : String(k1), k1 === 0 ? 'soft' : '');
      await sleep(1600);
      await sweep();
      const k2 = await bowl();
      if (!alive) return;
      frames[f] = [k1, k2]; showFrames(f);
      await sleep(400);
      if (k1 + k2 === 10) { shout('SPARE!', 'spare'); sfx.pop(); }
      else shout(k2 === 0 ? 'Next time!' : `${k1 + k2}`, 'soft');
      await sleep(2200);
    }
  }

  // The guide shows one ball first (aah to aim, smile to bowl). Tapping Start skips it.
  async function runDemo() {
    const gbox = $(el, '#guide'), gsay = $(el, '#gsay');
    gbox.hidden = false;
    const clip = new Audio('media/sarah-aah.mp3');
    clip.loop = true;
    auto = { voiced: false, smile: 0 };
    pins = rack(0); view.setPins(pins);
    gsay.textContent = 'Aah to aim';
    let stopAnim = false;
    (async () => {
      let was = false;
      while (alive && !stopAnim) {
        const v = auto && auto.voiced;
        if (v && !was) { clip.currentTime = 0; clip.play().catch(() => {}); }
        if (!v && was) clip.pause();
        was = v;
        if (phase === 'aim' && aimed && !v) gsay.textContent = 'Smile to bowl!';
        gsay.hidden = phase === 'roll';
        guide.update({ open: v ? 0.85 : 0, smileL: auto ? auto.smile : 0, smileR: auto ? auto.smile : 0 });
        await sleep(50);
      }
      clip.pause();
    })();
    // after the aim is set, the guide smiles
    const smiler = (async () => {
      while (alive && !abort && !(aimed && auto && !auto.voiced)) await sleep(50);
      await sleep(900);
      if (auto) auto.smile = 1;
    })();
    await sleep(1000);
    const k = await bowl({ guideAim: POCKET });
    await smiler;
    if (alive && !abort) {
      auto.smile = 0.4;
      gsay.hidden = false;
      gsay.textContent = k === 10 ? 'Strike!' : k + '!';
      await sleep(1800);
      gsay.textContent = 'Your turn!';
    }
    stopAnim = true; clip.pause();
    auto = null;
    return k;
  }

  (async () => {
    try { THREE = await import('../vendor/three.js'); } catch (e) { console.error(e); msg.textContent = 'Sorry, 3D is not available here'; return; }
    if (!alive) return;
    view = createView(THREE, canvas, { bumpers });
    pins = rack(); view.setPins(pins);
    showFrames();
    (function loop() { if (!alive) return; view.render(pins, roll, phase); requestAnimationFrame(loop); })();
    const start = waitTap($(el, '.bowl-stage'), { label: 'Start' });
    if (demo) {
      const d = runDemo();
      await Promise.race([start, d]);
      abort = true;
      await d;
      abort = false;
      $(el, '#guide').hidden = true;
      await start;
    } else await start;
    if (!alive) return;
    auto = null;
    await playFrames();
    if (!alive) return;
    await sleep(600);
    const score = frames.reduce((a, fr) => a + fr.reduce((x, y) => x + y, 0), 0);
    const summary = {
      score, maxScore: FRAMES * 10, level,
      strikes: frames.filter((fr) => fr[0] === 10).length,
      spares: frames.filter((fr) => fr.length === 2 && fr[0] + fr[1] === 10).length,
      frames,
    };
    const progress = recordGame('bowling', summary);
    app.go('results', { game: 'bowling', summary, progress });
  })();

  return () => { alive = false; abort = true; unsub(); if (view) view.dispose(); };
}

// ---------------------------------------------------------------------------------------------
// The 3D scene. Lane coordinates (x across, d down the lane) map to three.js as (x, y, -d).
function createView(THREE, canvas, { bumpers }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1c2a4f');
  scene.fog = new THREE.Fog('#1c2a4f', 14, 30);
  const camera = new THREE.PerspectiveCamera(46, 1, 0.05, 60);

  // Lights: soft sky light plus a warm key light that casts the pins' shadows.
  scene.add(new THREE.HemisphereLight('#ffffff', '#6b5a48', 1.6));
  const key = new THREE.DirectionalLight('#fff4e0', 2.2);
  key.position.set(1.2, 6, -4.5);
  key.target.position.set(0, 0, -8.2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 3.5, bottom: -3.5, near: 1, far: 14 });
  key.shadow.bias = -0.0005;
  scene.add(key, key.target);
  const deckLight = new THREE.PointLight('#ffffff', 6, 5, 1.6);
  deckLight.position.set(0, 1.6, -7.6);
  scene.add(deckLight);

  const canvasTex = (w, hgt, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = hgt;
    draw(c.getContext('2d'), w, hgt);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return t;
  };

  // ---- Lane: maple boards with the aiming arrows and dots
  const LEN = LANE.deckEnd;
  const woodTex = canvasTex(256, 2048, (g, w, hh) => {
    const boards = 39;
    for (let i = 0; i < boards; i++) {
      const l = 74 + ((i * 37) % 11) - 5;
      g.fillStyle = `hsl(33 ${58 + (i % 3) * 4}% ${l}%)`;
      g.fillRect(i * w / boards, 0, w / boards + 1, hh);
    }
    g.globalAlpha = 0.08;
    for (let k = 0; k < 500; k++) { g.fillStyle = k % 2 ? '#7a4a1c' : '#fff'; g.fillRect(Math.random() * w, Math.random() * hh, 1, 20 + Math.random() * 80); }
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,.12)';
    for (let i = 1; i < boards; i++) g.fillRect(i * w / boards, 0, 0.6, hh);
    // positions along the lane (texture top = far end)
    const at = (d) => hh * (1 - d / LEN);
    // arrows (every 5th board) at about 40% of the way
    g.fillStyle = '#7b3b1a';
    for (let a = 0; a < 7; a++) {
      const bx = (2.5 + a * 5.5) * w / boards + w / boards / 2, depth = [0, 1, 2, 3, 2, 1, 0][a] * 0.12;
      const y = at(3.2 + depth);
      g.beginPath(); g.moveTo(bx, y - 40); g.lineTo(bx - 4, y + 12); g.lineTo(bx + 4, y + 12); g.fill();
    }
    // dots near the foul line
    for (let a = 0; a < 7; a++) { g.beginPath(); g.arc((2.5 + a * 5.5) * w / boards + w / boards / 2, at(1.2), 2.4, 0, Math.PI * 2); g.fill(); }
    // pin spots
    g.fillStyle = 'rgba(90,50,20,.35)';
    rack(0).forEach((p) => { g.beginPath(); g.ellipse(w / 2 + p.x / (2 * LANE.half) * w, at(p.d), 4, 4 * (2 * LANE.half * hh) / (LEN * w), 0, 0, Math.PI * 2); g.fill(); });
  });
  const laneMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.32, metalness: 0.0 });
  function addLane(xc, withRails) {
    const grp = new THREE.Group();
    const lane = new THREE.Mesh(new THREE.BoxGeometry(LANE.half * 2, 0.1, LEN), laneMat);
    lane.position.set(0, -0.05, -LEN / 2); lane.receiveShadow = true; grp.add(lane);
    // gutters: rounded channels on either side
    const gutMat = new THREE.MeshStandardMaterial({ color: '#8d97a6', roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const geo = new THREE.CylinderGeometry(LANE.gutter / 2, LANE.gutter / 2, LEN, 20, 1, true, Math.PI / 2, Math.PI);
      const gut = new THREE.Mesh(geo, gutMat);
      gut.rotation.x = Math.PI / 2; gut.rotation.y = 0;
      gut.position.set(s * (LANE.half + LANE.gutter / 2), 0, -LEN / 2);
      gut.receiveShadow = true; grp.add(gut);
      // divider cap between lanes
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, LEN + 3), new THREE.MeshStandardMaterial({ color: '#2b3e74', roughness: 0.5 }));
      cap.position.set(s * (LANE.half + LANE.gutter + 0.08), 0.0, -LEN / 2 + 1.5); grp.add(cap);
      // side walls by the pins
      const kick = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 2.6), new THREE.MeshStandardMaterial({ color: '#33467e', roughness: 0.6 }));
      kick.position.set(s * (LANE.half + LANE.gutter + 0.04), 0.37, -(LANE.D0 + 0.6)); grp.add(kick);
      if (withRails && bumpers) {
        const rail = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, LANE.D0 + 0.2, 6, 12), new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.4 }));
        rail.rotation.x = Math.PI / 2;
        rail.position.set(s * (LANE.half + 0.03), 0.05, -(LANE.D0 + 0.2) / 2 - 0.3);
        rail.castShadow = true; grp.add(rail);
      }
    }
    // approach (where you stand) and the foul line
    const appr = new THREE.Mesh(new THREE.BoxGeometry(LANE.half * 2 + 0.6, 0.1, 3), new THREE.MeshStandardMaterial({ color: '#e3c08e', roughness: 0.4 }));
    appr.position.set(0, -0.05, 1.5); appr.receiveShadow = true; grp.add(appr);
    const foul = new THREE.Mesh(new THREE.BoxGeometry(LANE.half * 2 + 0.5, 0.004, 0.025), new THREE.MeshBasicMaterial({ color: '#c0262d' }));
    foul.position.set(0, 0.002, 0); grp.add(foul);
    // pit and back wall
    const pit = new THREE.Mesh(new THREE.BoxGeometry(LANE.half * 2 + LANE.gutter * 2, 0.05, 1.2), new THREE.MeshStandardMaterial({ color: '#0e1222' }));
    pit.position.set(0, -0.3, -(LEN + 0.6)); grp.add(pit);
    const back = new THREE.Mesh(new THREE.BoxGeometry(LANE.half * 2 + LANE.gutter * 2 + 0.3, 1.4, 0.05), new THREE.MeshStandardMaterial({ color: '#111628', roughness: 0.9 }));
    back.position.set(0, 0.4, -(LEN + 1.1)); grp.add(back);
    // masking panel above the pins, brightly painted
    const maskTex = canvasTex(512, 128, (g, w, hh) => {
      const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#2f7fe0'); gr.addColorStop(0.5, '#8a6bef'); gr.addColorStop(1, '#2f7fe0');
      g.fillStyle = gr; g.fillRect(0, 0, w, hh);
      g.fillStyle = '#ffd23f';
      for (let i = 0; i < 9; i++) { const x = 30 + i * 56, y = 64 + Math.sin(i) * 22; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 7 : 17, a = k * Math.PI / 5 - Math.PI / 2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }
    });
    const mask = new THREE.Mesh(new THREE.BoxGeometry(LANE.half * 2 + LANE.gutter * 2 + 0.3, 0.5, 0.06), new THREE.MeshStandardMaterial({ map: maskTex, roughness: 0.6 }));
    mask.position.set(0, 1.15, -(LANE.D0 - 0.4)); grp.add(mask);
    grp.position.x = xc;
    scene.add(grp);
  }
  addLane(0, true);
  addLane(-2.0, false);
  addLane(2.0, false);
  // floor under everything
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 40), new THREE.MeshStandardMaterial({ color: '#25335e', roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, -0.12, -12); scene.add(floor);

  // ---- Pins: lathe-turned, white with two red neck stripes
  const prof = [[0.0, 0.0], [0.026, 0.0], [0.034, 0.02], [0.047, 0.06], [0.057, 0.1], [0.0605, 0.14], [0.056, 0.18], [0.044, 0.215], [0.031, 0.245], [0.024, 0.27], [0.0225, 0.29], [0.026, 0.31], [0.031, 0.335], [0.031, 0.355], [0.024, 0.372], [0.0, 0.381]];
  const pinTex = canvasTex(4, 256, (g, w, hh) => {
    // lathe UV v runs along the profile points, so find the height at each row
    const n = prof.length - 1;
    for (let y = 0; y < hh; y++) {
      const v = 1 - y / hh, j = Math.min(n - 1, Math.floor(v * n)), t = v * n - j;
      const ht = prof[j][1] + (prof[j + 1][1] - prof[j][1]) * t;
      const red = (ht > 0.238 && ht < 0.252) || (ht > 0.262 && ht < 0.276);
      g.fillStyle = red ? '#d4232c' : '#fbfbf8'; g.fillRect(0, y, w, 1);
    }
  });
  const pinGeo = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28);
  const pinMat = new THREE.MeshStandardMaterial({ map: pinTex, roughness: 0.28 });
  const pinMeshes = Array.from({ length: 10 }, () => {
    const m = new THREE.Mesh(pinGeo, pinMat); m.castShadow = true; m.receiveShadow = true; m.visible = false; scene.add(m); return m;
  });
  // the neighbours' pins stand still, for atmosphere
  for (const xc of [-2, 2]) rack(0).forEach((p) => { const m = new THREE.Mesh(pinGeo, pinMat); m.position.set(xc + p.x, 0, -p.d); m.castShadow = true; scene.add(m); });

  // ---- Ball: glossy swirled blue, with finger holes
  const ballTex = canvasTex(512, 256, (g, w, hh) => {
    const bg = g.createLinearGradient(0, 0, w, hh); bg.addColorStop(0, '#1f5fbf'); bg.addColorStop(1, '#5a3fc0');
    g.fillStyle = bg; g.fillRect(0, 0, w, hh);
    g.lineCap = 'round';
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = ['rgba(120,200,255,.35)', 'rgba(255,255,255,.18)', 'rgba(40,20,120,.35)', 'rgba(160,120,255,.3)'][i % 4];
      g.lineWidth = 2 + Math.random() * 7;
      g.beginPath(); const x = Math.random() * w, y = Math.random() * hh; g.moveTo(x, y);
      g.bezierCurveTo(x + 60 * Math.random() - 30, y + 60, x + 120 * Math.random() - 60, y - 40, x + 140 * Math.random() - 70, y + 30 * Math.random()); g.stroke();
    }
    g.fillStyle = '#0b0f1e';
    for (const [x, y, r] of [[250, 40, 11], [276, 46, 11], [262, 82, 13]]) { g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2); g.fill(); }
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(LANE.ballR, 48, 32), new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.15, metalness: 0.15 }));
  ball.castShadow = true;
  scene.add(ball);
  const ballQ = new THREE.Quaternion();

  // ---- Aim: glowing dots down the lane and an arrowhead in front of the ball
  const DOTS = 26;
  const dotGeo = new THREE.CircleGeometry(0.035, 16);
  const dotMat = new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.95, depthWrite: false });
  const badMat = new THREE.MeshBasicMaterial({ color: '#ff6b6b', transparent: true, opacity: 0.8, depthWrite: false });
  const dots = Array.from({ length: DOTS }, () => { const m = new THREE.Mesh(dotGeo, dotMat); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m; });
  const arrowShape = new THREE.Shape(); arrowShape.moveTo(0, 0.2); arrowShape.lineTo(-0.11, 0); arrowShape.lineTo(-0.04, 0); arrowShape.lineTo(-0.04, -0.06); arrowShape.lineTo(0.04, -0.06); arrowShape.lineTo(0.04, 0); arrowShape.lineTo(0.11, 0); arrowShape.closePath();
  const arrow = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.95, depthWrite: false }));
  arrow.rotation.x = -Math.PI / 2;
  arrow.visible = false; scene.add(arrow);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.15, 32), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.9, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false; scene.add(ring);
  let aim = null, aimLocked = false;

  // ---- Camera moves: behind the ball while aiming, then following it towards the pins
  const AIM_POS = [0, 1.75, 1.5], AIM_LOOK = [0, 0, -3.6];
  const camPos = new THREE.Vector3(...AIM_POS), camLook = new THREE.Vector3(...AIM_LOOK);
  const camGoal = { pos: camPos.clone(), look: camLook.clone() };
  let sweepT = -1, ballState = { x: 0, d: 0.35, sink: 0, spin: 0 };

  let W = 0, H = 0;
  function resize() {
    const r = canvas.getBoundingClientRect();
    if (!r.width || (r.width === W && r.height === H)) return;
    W = r.width; H = r.height;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    // narrow phone screens: widen the view a little so the lane and gutters fit
    camera.fov = camera.aspect < 0.75 ? 52 : 44;
    camera.updateProjectionMatrix();
  }

  const t0 = performance.now();
  const api = {
    setPins(ps) {
      pinMeshes.forEach((m, i) => { m.visible = i < ps.length; m.position.y = 0; m.userData.out = 0; });
      sweepT = -1;
    },
    resetBall() { ballState = { x: 0, d: 0.35, sink: 0, spin: 0, gone: false }; ballQ.identity(); },
    aimAt(x, locked = false) { aim = x; aimLocked = locked; },
    sweepOut() { sweepT = performance.now(); },
    camTo(mode, b) {
      if (mode === 'aim') { camGoal.pos.set(...AIM_POS); camGoal.look.set(...AIM_LOOK); return; }
      const d = Math.min(b.d, LANE.D0 - 2.6), k = clamp(d / (LANE.D0 - 2.6));
      camGoal.pos.set(b.x * 0.4, 1.75 - 0.6 * k, 1.5 - d);
      camGoal.look.set(b.x * 0.25, 0, -(3.6 + (LANE.D0 + 0.2 - 3.6) * k));
    },
    render(ps, rollNow) {
      resize();
      const now = performance.now(), t = (now - t0) / 1000;
      if (rollNow) ballState = rollNow.ball;
      // ball
      const b = ballState;
      ball.visible = !b.gone;
      ball.position.set(b.x, LANE.ballR - (b.sink || 0) * 0.07, -b.d);
      if (rollNow) {
        const sp = Math.hypot(b.vx, b.vd);
        if (sp > 0) {
          const axis = new THREE.Vector3(-b.vd / sp, 0, -b.vx / sp); // roll forward
          const ang = (b.spin - (ball.userData.lastSpin || 0));
          ballQ.premultiply(new THREE.Quaternion().setFromAxisAngle(axis, ang));
        }
        ball.userData.lastSpin = b.spin;
      } else ball.userData.lastSpin = 0;
      ball.quaternion.copy(ballQ);
      // pins
      const sweepK = sweepT > 0 ? clamp((now - sweepT) / 700) : 0;
      ps.forEach((p, i) => {
        const m = pinMeshes[i];
        if (!m) return;
        m.visible = true;
        const down = p.state !== 'up';
        let y = 0;
        if (p.state === 'gone') y = -0.35;
        if (down && sweepK > 0) y -= sweepK * 0.6;
        m.position.set(p.x, y + Math.sin(p.tilt) * 0.05, -p.d);
        if (p.tilt > 0) {
          const ax = new THREE.Vector3(-p.fd, 0, -p.fx).normalize();
          m.quaternion.setFromAxisAngle(ax, p.tilt);
        } else m.quaternion.identity();
        if (p.state === 'gone' || (down && sweepK >= 1)) m.visible = false;
      });
      for (let i = ps.length; i < pinMeshes.length; i++) pinMeshes[i].visible = false;
      // aim line
      const show = aim !== null;
      arrow.visible = ring.visible = show;
      dots.forEach((m) => (m.visible = show));
      if (show) {
        const sx = 0, sd = 0.35, ex = aim, ed = LANE.D0;
        const ang = Math.atan2(ex - sx, ed - sd);
        const flow = (t * (aimLocked ? 0.6 : 0.25)) % 1;
        const edge = LANE.half - LANE.ballR * 0.35;
        dots.forEach((m, i) => {
          const k = (i + flow) / DOTS, d = sd + 0.35 + k * (ed - sd - 0.35), x = sx + (ex - sx) * (d - sd) / (ed - sd);
          m.position.set(x, 0.004, -d);
          m.material = Math.abs(x) > edge && !bumpers ? badMat : dotMat;
          const s = 1 + 2.2 * k; m.scale.setScalar(s);
        });
        arrow.position.set(sx + Math.sin(ang) * 0.2, 0.005, -(sd + Math.cos(ang) * 0.2));
        arrow.rotation.z = -ang;
        const pulse = aimLocked ? 1 + 0.15 * Math.sin(t * 6) : 1;
        arrow.scale.setScalar(pulse);
        ring.position.set(ex, 0.005, -ed + 0.25); ring.scale.setScalar(pulse);
        arrow.material.color.set(aimLocked ? '#5fe08a' : '#ffd23f');
        ring.material.color.set(aimLocked ? '#5fe08a' : '#ffd23f');
        dotMat.color.set(aimLocked ? '#5fe08a' : '#ffd23f');
      }
      // camera eases towards its goal
      camPos.lerp(camGoal.pos, 0.06); camLook.lerp(camGoal.look, 0.06);
      camera.position.copy(camPos); camera.lookAt(camLook);
      renderer.render(scene, camera);
    },
    dispose() {
      renderer.dispose();
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    },
  };
  return api;
}
