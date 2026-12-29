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
import { windingHole, wallHole, onGreen, TEE as TEE_AT } from '../games/golf-holes.js';
import { h, $, sleep } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { Feedback } from '../ui/feedback.js';
import { createDial } from '../ui/dial.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';
import { createLevelBar } from '../ui/levelbar.js';
import { sfx } from '../ui/sound.js';

const FIELD = 440; // green units covered by an aah of CONFIG.golf.fieldS seconds

export function golf(app, { cal, demo = false }) {
  const G = CONFIG.golf, A = CONFIG.aah;
  const gate = voiceGate(cal, app.engine);
  // (On the demo page, ?level=3 tries a higher level, for testing: walls start at level 2.)
  const level = (globalThis.FACEVOX_DEMO && Number(new URLSearchParams(location.search).get('level'))) || gameLevel('golf');
  const pxPerS = FIELD / G.fieldS;
  let course = null;        // the hole being played (golf-holes.js)
  let origin = { ...TEE_AT }; // where the ball is now (the tee, or wherever it stopped)
  let onPath = 0;           // on a winding hole: how far along its middle line the ball is
  let route = null;         // the next putt: { at(d) = the point d units along it, max, target = distance to the hole }
  const inWall = (p, pad = 13) => { const w = course.wall; return w && p.x > w.x - pad && p.x < w.x + w.w + pad && p.y > w.y - pad && p.y < w.y + w.h + pad; };
  const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  // Along the winding hole, from the ball towards the cup (and on past it, if you hold too long).
  function pathRoute() {
    const P = course.path, cupS = P[course.cup].s, d0 = onPath <= cupS ? 1 : -1, s0 = P[0].s, s1 = P[P.length - 1].s;
    const point = (s) => { const f = Math.min(P.length - 1.001, Math.max(0, (s - s0) / (P[1].s - s0))), i = Math.floor(f); return between(P[i], P[i + 1], f - i); };
    return { at: (d) => point(onPath + d0 * d), max: d0 > 0 ? s1 - onPath : onPath - s0, target: Math.abs(cupS - onPath), along: (d) => onPath + d0 * d };
  }
  // Straight towards a point, until the stones stop it.
  function straightRoute(to) {
    const from = origin, L = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const at = (d) => between(from, to, d / L);
    let max = 0;
    while (max < FIELD && onGreen(course.outline, at(max + 2), 25) && !inWall(at(max + 2))) max += 2;
    return { at, max, target: L };
  }
  // How far the ball goes after `sec` seconds of aah.
  const reachOf = (sec) => Math.min(sec * pxPerS, FIELD, route.max);
  // Is the straight line from a to b blocked by the wall?
  const blocked = (a, b) => {
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    for (let t = 0; t <= L; t += 3) if (inWall(between(a, b, t / L))) return true;
    return false;
  };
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
    view.setAim(route.at, reachOf(s.ms / 1000), true);
    dial.update(s.ms / 1000, voiced ? 'good' : 'low');
    if (f.now - s.lastVoiced > A.endAfterSilenceMs) s.phase = 'ended';
  }

  let holePos = null;
  function place(c) {
    course = c; holePos = c.hole;
    view.setCourse(c);
    view.setHole(holePos, tolPx);
  }
  // A winding green, `sec` seconds of aah long.
  const placeHole = (sec, angle, bend) => place(windingHole(sec * pxPerS, angle, bend));
  const holeNo = (i) => placeHole(G.holes[i], G.angles[i] || 0, G.bends[i] || 0);
  // Crazy golf: the hole sits behind a wall, off to one side. Go round the wall's open end,
  // then the line turns by itself towards the hole from wherever the ball stopped.
  const placeDogleg = (side) => place(wallHole(side));
  // Aim for the next putt: at the hole if nothing is in the way, otherwise round the wall.
  function aimNext() {
    if (course.path) { route = pathRoute(); return 'hole'; }
    const goal = blocked(origin, holePos) ? 'corner' : 'hole';
    route = straightRoute(goal === 'hole' ? holePos : course.corner);
    return goal;
  }
  // A few faint dashes from the ball show which way the next putt will go.
  function showGuide() { view.setAim(route.at, Math.min(85, route.max), false); }
  // The camera looks along the shot. From in front of a wall it takes in both the gap and the flag.
  function look(goal, snap) { view.lookTowards(goal === 'hole' ? [holePos] : [course.corner, holePos], snap); }
  // Ball on the tee for a new hole.
  function teeUp() {
    origin = { ...TEE_AT }; onPath = 0;
    view.setBall(origin);
    view.hideAim();
    dial.update(0);
    look(aimNext(), true);
  }
  // Shot counter.
  const shotsEl = q('#shots');
  const showShots = (n) => { shotsEl.textContent = n ? `${n} ${n === 1 ? 'shot' : 'shots'}` : ''; };
  // Roll `dist` units along the putt. The ball stays where it stops.
  async function roll(dist, sink, goal = 'hole') {
    sfx.putt();
    fb.text('');
    view.hideAim();
    const { at, along } = route;
    const t0 = performance.now(), dur = 900 + dist * 3; // longer putts roll for longer
    if (goal === 'hole') view.liftFlag(true); // the pin comes out for a putt, so it never hides the ball
    for (;;) {
      if (!alive) return;
      const k = Math.min(1, (performance.now() - t0) / dur), e = sink ? (1 - (1 - 0.8 * k) ** 2) / 0.96 : 1 - (1 - k) ** 3; // slows as it rolls, but drops in with a little speed left
      view.setBall(at(dist * e));
      // Going round a wall, the camera starts to swing towards the hole as the ball comes past.
      if (goal === 'corner' && k > 0.4) view.lookTowards([holePos]); else view.setReach(holePos);
      if (k >= 1) break;
      await tick();
    }
    origin = at(dist);
    if (along) onPath = along(dist);
    if (sink) {
      sfx.plop();
      const d0 = performance.now();
      for (let k = 0; k < 1 && alive;) { k = Math.min(1, (performance.now() - d0) / 280); view.setBall(origin, k); await tick(); }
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
    if (dogleg) placeDogleg(dogleg); else holeNo(i);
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
      const target = route.target / pxPerS;
      const sink = goal === 'hole' && Math.abs(sec - target) <= tol;
      await roll(sink ? route.target : reachOf(sec), sink, goal);
      if (sink) { skipBtn.hidden = true; if (shots === 1) sfx.levelUp(); else sfx.yay(); return shots; }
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
    placeHole(2.7, -6, 24);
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
      view.setAim(route.at, reachOf(sec), true);
      dial.update(sec, 'good');
    }
    aahSound.pause();
    face.update({});
    fb.text('Stop!');
    await sleep(600); if (!alive) return;
    await roll(route.target, true); if (!alive) return;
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
    holeNo(0);
    teeUp();
    if (demo) {
      await runDemo();
      if (!alive) return;
      q('#hole').textContent = `Hole 1 of ${G.holes.length}`;
      holeNo(0);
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
