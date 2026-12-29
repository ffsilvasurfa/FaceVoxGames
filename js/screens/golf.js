// Aah Mini-golf. Hold an 'aah' to putt: the longer you sustain it, the further the ball rolls.
// A dotted aim line grows up the green while you hold, so you can see when to stop.
// 5 holes, each further away. Like real putting, the ball stays where it stops and you keep
// putting until it drops (or skip the hole). A shot counter shows how many putts so far.
// Score per hole: 3 points at par (1 putt, or 2 round a wall), one less for each extra putt, at
// least 1 for getting it in, 0 if skipped.
// Gentle on volume: any aah at normal speaking level counts.
// Drawn in 3D like a comic album (js/games/golf-view.js): the camera sits behind the ball and follows it,
// swinging round after a wall. The clifftop behind goes out of focus when play starts.
// With { demo: true } the guide face shows one putt first, in grey, then PLAY appears.
import { waitTap, demoMode } from '../ui/ready.js';
import { createCharacter } from '../ui/character.js';
import { createGolfView } from '../games/golf-view.js';
import { h, $, sleep } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { Feedback } from '../ui/feedback.js';
import { createDial } from '../ui/dial.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';
import { createLevelBar } from '../ui/levelbar.js';
import { sfx } from '../ui/sound.js';

const W = 300, H = 520, TEE = 480, TOP = 40;

export function golf(app, { cal, demo = false }) {
  const G = CONFIG.golf, A = CONFIG.aah;
  const gate = voiceGate(cal, app.engine);
  // (On the demo page, ?level=3 tries a higher level, for testing: walls start at level 2.)
  const level = (globalThis.FACEVOX_DEMO && Number(new URLSearchParams(location.search).get('level'))) || gameLevel('golf');
  const pxPerS = (TEE - TOP) / G.fieldS;
  let dir = { x: 0, y: -1 }; // direction of the next putt
  let origin = { x: W / 2, y: TEE }; // where the ball is now (the tee, or where it stopped on a crazy-golf hole)
  let wall = null; // crazy-golf obstacle { x, y, w, h }, or null on a straight hole
  const inWall = (p, pad = 13) => wall && p.x > wall.x - pad && p.x < wall.x + wall.w + pad && p.y > wall.y - pad && p.y < wall.y + wall.h + pad;
  const onGreen = (p) => p.x >= 26 && p.x <= W - 26 && p.y >= TOP - 10 && p.y <= TEE + 10;
  // Where the ball ends up after `sec` seconds of aah from `origin`: it stops at the edge of the green or at the wall.
  const at = (sec, from = origin, d0 = dir) => {
    const d = Math.min(sec, G.fieldS) * pxPerS;
    let p = { ...from };
    for (let t = 0; t <= d; t += 2) {
      const n = { x: from.x + d0.x * t, y: from.y + d0.y * t };
      if (!onGreen(n) || inWall(n)) break;
      p = n;
    }
    return p;
  };
  // Is the straight line from a to b blocked by the wall?
  const blocked = (a, b) => {
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    for (let t = 0; t <= L; t += 3) if (inWall({ x: a.x + (b.x - a.x) * t / L, y: a.y + (b.y - a.y) * t / L })) return true;
    return false;
  };
  const unit = (a, b) => { const L = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / L, y: (b.y - a.y) / L }; };
  // The hole gets a little smaller as the player's Golf level rises.
  const tol = Math.max(0.25, G.toleranceS - 0.04 * (level - 1));
  const tolPx = tol * pxPerS;

  const el = h(`
    <section class="screen golf">
      <div class="golf-top"><h2 class="golf-hole" id="hole"></h2></div>
      <div class="golf-stage">
        <div class="golf-back" aria-hidden="true"><img src="media/golf-cliffs.jpg" alt=""><img class="soft" src="media/golf-cliffs-soft.jpg" alt=""></div>
        <canvas aria-label="Golf green"></canvas>
        <div class="golf-shots" id="shots" aria-live="polite"></div>
        <button class="golf-skip" id="skip" aria-label="Skip this hole" hidden>⏭</button>
        <div class="golf-guide" id="guide" hidden><div id="gface"></div></div>
      </div>
      <div class="golf-bar">
        <div id="dialwrap"></div>
        <div id="lbwrap" class="golf-lb"></div>
        <p class="feedback golf-say" id="msg"></p>
      </div>
    </section>`);
  app.root.append(el);
  document.body.classList.add('comic');
  const q = (s) => $(el, s);
  const dial = createDial({ period: G.fieldS, size: 'small' });
  q('#dialwrap').append(dial.el);
  const lb = createLevelBar();
  q('#lbwrap').append(lb.el);
  const fb = new Feedback(q('#msg'), 2000);
  let view = null;
  let ballAt = { x: W / 2, y: TEE };

  let alive = true, cur = null;
  const unsub = app.engine.onFrame((f) => {
    lb.update(f, gate.threshold(f));
    if (cur) track(cur, f);
  });

  function track(s, f) {
    const voiced = gate.voiced(f);
    if (s.phase === 'waiting' && voiced) { s.phase = 'voicing'; s.lastVoiced = f.now; fb.text('Aah…'); }
    if (s.phase !== 'voicing') return;
    if (voiced) {
      s.lastVoiced = f.now;
      s.ms += f.dt;
    }
    view.setAim(origin, at(s.ms / 1000), true);
    dial.update(s.ms / 1000, voiced ? 'good' : 'low');
    if (f.now - s.lastVoiced > A.endAfterSilenceMs) s.phase = 'ended';
  }

  let holePos = null;
  function setHole(p) { holePos = p; view.setHole(p, tolPx); }
  function setWall(wl) { wall = wl; view.setWall(wl); }
  function placeHole(sec, angleDeg) {
    const a = (angleDeg * Math.PI) / 180;
    origin = { x: W / 2, y: TEE };
    setWall(null);
    dir = { x: Math.sin(a), y: -Math.cos(a) };
    setHole(at(sec));
  }
  // Crazy golf: the hole sits behind a wall, off to one side. Go round the wall's open end,
  // then the line turns by itself towards the hole from wherever the ball stopped.
  function placeDogleg(side) {
    origin = { x: W / 2, y: TEE };
    setWall(side < 0 ? { x: 10, y: 300, w: 168, h: 26 } : { x: W - 178, y: 300, w: 168, h: 26 });
    setHole({ x: W / 2 + side * 78, y: 118 });
    corner = { x: W / 2 - side * 80, y: 250 };
  }
  let corner = null;
  // Aim for the next putt: straight at the hole if nothing is in the way, otherwise round the wall.
  function aimNext() {
    if (!wall || !blocked(origin, holePos)) { dir = unit(origin, holePos); return 'hole'; }
    dir = unit(origin, corner); return 'corner';
  }
  // A few faint dashes from the ball show which way the next putt will go.
  function showGuide() {
    view.setAim(origin, { x: origin.x + dir.x * 85, y: origin.y + dir.y * 85 }, false);
  }
  // The camera looks along the shot. From in front of a wall it takes in both the gap and the flag.
  function look(goal, snap) { view.lookTowards(goal === 'hole' ? [holePos] : [corner, holePos], snap); }
  // Ball on the tee for a new hole.
  function teeUp() {
    origin = { x: W / 2, y: TEE };
    ballAt = origin;
    view.setBall(origin);
    view.hideAim();
    dial.update(0);
    look(aimNext(), true);
  }
  // Shot counter.
  const shotsEl = q('#shots');
  const showShots = (n) => { shotsEl.textContent = n ? `${n} ${n === 1 ? 'shot' : 'shots'}` : ''; };
  async function roll(to, sink, goal = 'hole') {
    sfx.putt();
    fb.text('');
    view.hideAim();
    const from = origin, dist = Math.hypot(to.x - from.x, to.y - from.y);
    const t0 = performance.now(), dur = 900 + dist * 3; // longer putts roll for longer
    if (goal === 'hole') view.liftFlag(true); // the pin comes out for a putt, so it never hides the ball
    for (;;) {
      if (!alive) return;
      const k = Math.min(1, (performance.now() - t0) / dur), e = sink ? (1 - (1 - 0.8 * k) ** 2) / 0.96 : 1 - (1 - k) ** 3; // slows as it rolls, but drops in with a little speed left
      ballAt = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e };
      view.setBall(ballAt);
      // Going round a wall, the camera starts to swing towards the hole as the ball comes past.
      if (goal === 'corner' && k > 0.4) view.lookTowards([holePos]); else view.setReach(holePos);
      if (k >= 1) break;
      await tick();
    }
    if (sink) {
      sfx.plop();
      const d0 = performance.now();
      for (let k = 0; k < 1 && alive;) { k = Math.min(1, (performance.now() - d0) / 280); view.setBall(to, k); await tick(); }
    }
  }
  const tick = () => new Promise((r) => requestAnimationFrame(r));

  // Skip: a tap leaves the hole (never needed; it's there if a hole is getting tiresome).
  const skipBtn = q('#skip');
  let skipped = false;
  skipBtn.onclick = () => { skipped = true; if (cur) cur.phase = 'ended'; };
  const SKIP_AFTER = 3; // the skip button shows from the 3rd putt on a hole

  // One hole. The ball stays wherever it stops; each putt aims at the hole from there
  // (or round the wall's open end first). Returns the number of putts it went in on, or 0 if skipped.
  async function playHole(i, dogleg) {
    skipped = false; skipBtn.hidden = true;
    if (dogleg) placeDogleg(dogleg); else placeHole(G.holes[i], G.angles[i] || 0);
    teeUp();
    let shots = 0;
    showShots(0);
    while (alive) {
      const goal = aimNext();
      look(goal, false);
      view.liftFlag(false);
      dial.update(0);
      showGuide();
      fb.text(shots === 0 ? (dogleg ? 'Aah round the wall' : 'Aah to putt') : goal === 'hole' ? (dogleg && shots === 1 ? 'Now to the hole!' : 'Again!') : 'Keep going');
      await sleep(shots === 0 ? 600 : 1200);
      await waitForQuiet(app, gate, () => alive && !skipped);
      if (!alive) return 0;
      if (skipped) break;
      cur = { phase: 'waiting', ms: 0 };
      while (alive && cur.phase !== 'ended') await sleep(40);
      if (!alive) return 0;
      const sec = cur.ms / 1000;
      cur = null;
      if (skipped) break;
      if (sec < 0.3) continue; // a cough or a click doesn't count as a putt
      shots++;
      showShots(shots);
      if (shots >= SKIP_AFTER) skipBtn.hidden = false;
      const target = Math.hypot(holePos.x - origin.x, holePos.y - origin.y) / pxPerS;
      const sink = goal === 'hole' && Math.abs(sec - target) <= tol;
      const to = sink ? holePos : at(sec);
      await roll(to, sink, goal);
      if (sink) { skipBtn.hidden = true; if (shots === 1) sfx.levelUp(); else sfx.yay(); return shots; }
      origin = to; // the ball stays where it stopped
      if (goal === 'hole') { sfx.miss(); fb.text(sec < target ? 'A bit longer' : 'A bit shorter'); await sleep(1500); }
      else sfx.ding();
    }
    skipBtn.hidden = true;
    return 0;
  }

  // The demo: the guide face says 'aah' (Sarah-Jane's voice) while the aim line grows; it stops, and the ball rolls in.
  const aahSound = demo ? new Audio('media/sarah-aah.mp3') : null;
  async function runDemo() {
    const endDemo = demoMode(el);
    const face = createCharacter('player');
    q('#gface').replaceWith(face.el);
    q('#guide').hidden = false;
    placeHole(2.7, 0);
    teeUp();
    showGuide();
    face.update({});
    await sleep(1100); if (!alive) return;
    fb.text('Aah…');
    aahSound.play().catch(() => {});
    const t0 = performance.now();
    for (let sec = 0; sec < 2.7;) {
      await tick(); if (!alive) return;
      sec = Math.min(2.7, (performance.now() - t0) / 1000);
      face.update({ open: Math.min(1, sec * 2) * (0.9 + 0.05 * Math.sin(performance.now() / 90)) });
      view.setAim(origin, at(sec), true);
      dial.update(sec, 'good');
    }
    aahSound.pause();
    face.update({});
    fb.text('Stop!');
    await sleep(600); if (!alive) return;
    await roll(holePos, true); if (!alive) return;
    face.update({ smileL: 1, smileR: 1 });
    fb.text('In!');
    await sleep(1600);
    q('#guide').hidden = true;
    endDemo();
    fb.text('');
  }

  // 'Hole in one!', 'Hole in 2!', ... however many putts it took.
  const holeIn = (n) => (n === 1 ? 'Hole in one!' : n ? `Hole in ${n}!` : 'Next hole');

  (async () => {
    try { view = await createGolfView(q('.golf-stage')); } catch (e) { console.error(e); fb.text('Sorry, 3D is not available here'); return; }
    if (!alive) { view.dispose(); return; }
    q('#hole').textContent = demo ? 'Golf' : `Hole 1 of ${G.holes.length}`;
    placeHole(G.holes[0], G.angles[0] || 0);
    teeUp();
    if (demo) {
      await runDemo();
      if (!alive) return;
      q('#hole').textContent = `Hole 1 of ${G.holes.length}`;
      placeHole(G.holes[0], G.angles[0] || 0);
      teeUp();
    }
    await waitTap(q('.golf-stage'));
    if (!alive) return;
    view.focus(true);
    let score = 0, holesInOne = 0;
    const holes = [];
    // From Golf level 2, some holes become crazy-golf holes (round a wall).
    const doglegs = level >= 3 ? [1, 3, 4] : level >= 2 ? [2, 4] : [];
    for (let i = 0; i < G.holes.length && alive; i++) {
      q('#hole').textContent = `Hole ${i + 1} of ${G.holes.length}`;
      const dog = doglegs.includes(i);
      const made = await playHole(i, dog ? (i % 2 ? 1 : -1) : 0);
      if (!alive) return;
      const par = dog ? 2 : 1;
      const pts = made ? Math.max(1, 3 - (made - par)) : 0;
      score += pts;
      if (made === 1) holesInOne++;
      holes.push({ target: dog ? 'crazy' : G.holes[i], tries: made || null, pts });
      fb.text(holeIn(made));
      await sleep(2400);
    }
    if (!alive) return;
    const summary = { score, maxScore: G.holes.length * 3, holesInOne, holes };
    const progress = recordGame('golf', summary);
    app.go('results', { game: 'golf', summary, progress });
  })();

  return () => { alive = false; unsub(); document.body.classList.remove('comic'); if (aahSound) aahSound.pause(); if (view) view.dispose(); };
}
