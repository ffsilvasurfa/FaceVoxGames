// Aah Golf. Hold an 'aah' to putt: the longer you hold it, the further the ball rolls.
// A dashed line grows from the ball while you hold, so you can see how far it will go.
// The ball always drops when it reaches the hole, bounces off stone walls, and otherwise stays where it
// stops for the next putt (js/games/golf-physics.js).
// Score per hole: 3 points at par (1 putt, or 2 round a wall), one less for each extra putt, at
// least 1 for getting it in, 0 if skipped. (A hole in one off the wall still counts 3.)
// Gentle on volume: any aah at normal speaking level counts.
// Turn-taking (Fiona, 31 Dec): on your turn the guide says so in a speech bubble, a soft note sounds, the
// timer and voice bar wake up and the ball has a ring round it. At any other time they are grey and still,
// nothing is listening, and with nothing to say there is no bubble.
// Hold on past a full turn of the timer and it goes round again in a new colour, with the ball still driven on:
// round a wall, a really long aah bounces off the stones and into the hole.
// With { demo: true } the light blue demo face shows one putt first, in grey, then there is a practice hole, then
// the game. The yellow face is always you. A bar along the bottom shows how far you have got.
import { waitTap, demoMode } from '../ui/ready.js';
import { createCharacter } from '../ui/character.js';
import { createGolfView } from '../games/golf-view.js';
import { windingHole, wallHole, TEE as TEE_AT } from '../games/golf-holes.js';
import { traceRoll } from '../games/golf-physics.js';
import { h, $, sleep } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { createDial } from '../ui/dial.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';
import { createLevelBar } from '../ui/levelbar.js';
import { sfx } from '../ui/sound.js';

const PRACTICE = [2.7, -6, 24]; // the hole used for the demo and the practice: seconds, angle, bend
const FIELD = 440; // green units covered by an aah of CONFIG.golf.fieldS seconds (one turn of the timer)
const MAX_ROLL = 1300; // about 20 seconds: in practice, as long as you like
const BLUE = '#a9d6f5', YELLOW = '#f3bd3a'; // the demo face, and you

// Progress bar icons: a face saying aah (on grey for the demo), and a numbered flag.
const faceIcon = (fill, grey) => `<svg viewBox="0 0 60 60" aria-hidden="true">${grey ? '<rect x="1.5" y="1.5" width="57" height="57" rx="13" fill="#b9b6ae"/>' : ''}
  <ellipse cx="30" cy="30" rx="20.5" ry="24" fill="${fill}" stroke="#1b1a17" stroke-width="3.5"/><ellipse cx="22.5" cy="25" rx="2.7" ry="3.8" fill="#1b1a17"/><ellipse cx="37.5" cy="25" rx="2.7" ry="3.8" fill="#1b1a17"/><ellipse cx="30" cy="41" rx="6" ry="7" fill="#1b1a17"/></svg>`;
const flagIcon = (n) => `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M11 5 V56" stroke="#1b1a17" stroke-width="5" stroke-linecap="round"/><path class="cloth" d="M12 7 H55 V38 H12 Z" stroke="#1b1a17" stroke-width="3.5" stroke-linejoin="round"/><text x="33.5" y="33.5" text-anchor="middle" font-size="31">${n}</text></svg>`;

export function golf(app, { cal, demo = false }) {
  const G = CONFIG.golf, A = CONFIG.aah;
  // The web demo has no voice check first (it would be one more screen): it starts from usual levels and
  // listens more closely if a soft voice isn't getting through (see track).
  if (!cal) cal = { noiseDb: -60, aahDb: -10, learn: true };
  const gate = voiceGate(cal, app.engine);
  // (On the demo page, ?level=3 tries another level. The demo saves no progress, so it opens at 2, where walls start.)
  const level = globalThis.FACEVOX_DEMO ? Number(new URLSearchParams(location.search).get('level')) || 2 : gameLevel('golf');
  const pxPerS = FIELD / G.fieldS;
  let course = null;        // the hole being played (golf-holes.js)
  let origin = { ...TEE_AT }; // where the ball is now (the tee, or wherever it stopped)
  let onPath = 0;           // on a winding hole: how far along its middle line the ball is
  let route = null;         // the next putt: at(d) = the point d units along it, max, target = where it drops in, bounces
  const inWall = (p, pad = 13) => { const w = course.wall; return w && p.x > w.x - pad && p.x < w.x + w.w + pad && p.y > w.y - pad && p.y < w.y + w.h + pad; };
  const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  // Along the winding hole, from the ball to the cup, where it drops.
  function pathRoute() {
    const P = course.path, s0 = P[0].s, target = Math.max(1, P[course.cup].s - onPath), from = onPath;
    const at = (d) => { const f = Math.min(P.length - 1.001, Math.max(0, (from + d - s0) / (P[1].s - s0))), i = Math.floor(f); return between(P[i], P[i + 1], f - i); };
    return { at, max: target, target, bounces: [], along: (d) => from + d };
  }
  // How far the ball goes after `sec` seconds of aah.
  const reachOf = (sec) => Math.min(sec * pxPerS, route.max);
  // Is the straight line from a to b blocked by the wall?
  const blocked = (a, b) => {
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    for (let t = 0; t <= L; t += 3) if (inWall(between(a, b, t / L))) return true;
    return false;
  };
  // The hole gets a little smaller as the player's Golf level rises.
  const tol = Math.max(0.25, G.toleranceS - 0.04 * (level - 1));
  const tolPx = tol * pxPerS;

  const steps = [
    ...(demo ? [{ name: 'Demo', word: 'Demo', icon: faceIcon(BLUE, true) }, { name: 'Practice', word: 'Practice', icon: faceIcon(YELLOW) }] : []),
    ...G.holes.map((_, i) => ({ name: `Hole ${i + 1}`, icon: flagIcon(i + 1) })),
  ];
  const el = h(`
    <section class="screen golf">
      <div class="golf-stage">
        <div class="golf-back" aria-hidden="true"><img src="media/golf-cliffs.jpg" alt=""><img class="soft" src="media/golf-cliffs-soft.jpg" alt=""></div>
        <canvas aria-label="Golf green"></canvas>
      </div>
      <button class="golf-skip" id="skip" aria-label="Skip this hole" hidden>⏭</button>
      <div class="golf-bar idle" id="bar">
        <p class="golf-say" id="say" aria-live="polite" hidden></p>
        <div class="golf-face" id="face"></div>
        <div id="dialwrap"></div>
        <div id="lbwrap" class="golf-lb"></div>
      </div>
      <ol class="golf-steps">${steps.map((s) => `<li aria-label="${s.name}">${s.icon}${s.word ? `<b>${s.word}</b>` : ''}</li>`).join('')}</ol>
    </section>`);
  app.root.append(el);
  document.body.classList.add('comic');
  const q = (s) => $(el, s);
  const dial = createDial({ period: G.fieldS, size: 'small' });
  q('#dialwrap').append(dial.el);
  const lb = createLevelBar();
  q('#lbwrap').append(lb.el);

  // The face at the bottom does all the talking. Nothing to say: no bubble.
  const sayEl = q('#say');
  function say(text) {
    sayEl.hidden = !text;
    sayEl.textContent = text;
    sayEl.classList.remove('pop'); void sayEl.offsetWidth; sayEl.classList.add('pop');
  }
  let face = null;
  function showFace(kind) { face = createCharacter(kind === 'demo' ? 'mascot' : 'player', { fill: kind === 'demo' ? BLUE : YELLOW }); q('#face').replaceChildren(face.el); face.update({}); }

  // Where we are on the bar: everything before it is ticked.
  const stepEls = [...el.querySelectorAll('.golf-steps li')], lead = demo ? 2 : 0;
  function setStep(k) {
    stepEls.forEach((n, i) => { n.className = i < k ? 'done' : i === k ? 'now' : ''; if (i === k) n.setAttribute('aria-current', 'step'); else n.removeAttribute('aria-current'); });
  }

  let view = null, alive = true, cur = null, turn = false;
  // Your turn or not: the timer, voice bar and ball all wake up together, or go grey and still together.
  function setTurn(on) {
    turn = on;
    q('#bar').classList.toggle('idle', !on);
    view.setReady(on);
    if (!on) lb.update({ db: -100 }, -50);
  }
  const unsub = app.engine.onFrame((f) => {
    if (!turn) return;
    lb.update(f, gate.threshold(f));
    if (cur) track(cur, f);
  });

  function track(s, f) {
    const voiced = gate.voiced(f);
    if (s.phase === 'waiting') {
      if (cal.learn && !voiced) { // a steady sound just under the line: a soft voice, so listen more closely
        const amb = f.ambientDb ?? cal.noiseDb;
        s.soft = f.db > amb + 4.5 ? (s.soft || 0) + f.dt : 0;
        if (s.soft > 600) cal.aahDb = amb + 10;
      }
      if (!voiced) return;
      s.phase = 'voicing'; s.lastVoiced = f.now;
      say('');
      view.setReady(false);
    }
    if (s.phase !== 'voicing') return;
    if (voiced) {
      s.lastVoiced = f.now;
      s.ms += f.dt;
    }
    face.update({ open: voiced ? 0.85 + 0.08 * Math.sin(f.now / 90) : 0.15 });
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
    route = traceRoll(course, origin, goal === 'hole' ? holePos : course.corner, MAX_ROLL);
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
  const tick = () => new Promise((r) => requestAnimationFrame(r));
  // Roll the ball for an aah that reaches `dist` units. It slows evenly, like a real putt, and stays where it stops.
  async function roll(dist, sink, goal = 'hole') {
    sfx.putt();
    view.hideAim();
    const { at, along, target } = route, hits = [...route.bounces];
    // Hit hard, it reaches the cup faster (within reason: it always drops).
    const D = sink ? Math.min(Math.max(dist, target * 1.06), target * 1.5) : dist, end = sink ? target : dist;
    const t0 = performance.now(), dur = 900 + D * 3.2; // longer putts roll for longer
    if (goal === 'hole') view.liftFlag(true); // the pin comes out for a putt, so it never hides the ball
    for (;;) {
      if (!alive) return;
      const k = Math.min(1, (performance.now() - t0) / dur), d = Math.min(end, D * (1 - (1 - k) ** 2));
      const p = at(d);
      view.setBall(p);
      while (hits.length && d >= hits[0].d) { sfx.knock(); view.hit(hits.shift()); }
      face.update({ look: { x: 0, y: -1 } }); // the guide watches the ball
      // Going round a wall, the camera starts to swing towards the hole as the ball comes past.
      if (goal === 'corner' && k > 0.4) { view.lookTowards([holePos]); if (sink) view.liftFlag(true); } else view.setReach(holePos);
      if (k >= 1 || d >= end) break;
      await tick();
    }
    origin = at(end);
    if (along) onPath = along(end);
    if (sink) {
      sfx.plop();
      const d0 = performance.now();
      for (let k = 0; k < 1 && alive;) { k = Math.min(1, (performance.now() - d0) / 280); view.setBall(origin, k); await tick(); }
    }
  }

  // Skip: a tap leaves the hole (never needed; it's there if a hole is getting tiresome).
  const skipBtn = q('#skip');
  let skipped = false;
  skipBtn.onclick = () => { skipped = true; if (cur) cur.phase = 'ended'; };
  const SKIP_AFTER = 3; // the skip button shows from the 3rd putt on a hole

  // One aah: opens your turn, listens, and closes it again. Returns the seconds held (0 if skipped).
  async function listen(words) {
    await waitForQuiet(app, gate, () => alive && !skipped);
    if (!alive || skipped) return 0;
    say(words);
    face.update({});
    setTurn(true);
    sfx.ready();
    await sleep(300); // so the note itself isn't heard as a voice
    for (;;) {
      cur = { phase: 'waiting', ms: 0 };
      while (alive && cur.phase !== 'ended') await sleep(30);
      const sec = cur.ms / 1000;
      cur = null;
      if (!alive) return 0;
      if (skipped || sec >= 0.3) { say(''); setTurn(false); face.update({}); return skipped ? 0 : sec; }
      // a cough or a click doesn't count as a putt: it is still your turn
      dial.update(0); showGuide(); say(words); view.setReady(true); face.update({});
    }
  }

  // One hole. The ball stays wherever it stops; each putt aims at the hole from there
  // (or round the wall's open end first). Returns the number of putts it went in on, or 0 if skipped.
  async function playHole(put) {
    skipped = false; skipBtn.hidden = true;
    put();
    teeUp();
    for (let shots = 0; alive;) {
      const goal = aimNext();
      look(goal, false);
      view.liftFlag(false);
      dial.update(0);
      showGuide();
      await sleep(shots === 0 ? 700 : 900); // the camera settles behind the ball
      if (!alive) return 0;
      const sec = await listen(shots === 0 ? 'Say aah…' : 'Aah again…');
      if (!alive) return 0;
      if (skipped) break;
      shots++;
      if (shots >= SKIP_AFTER) skipBtn.hidden = false;
      const sink = route.target != null && sec * pxPerS >= route.target - tolPx;
      await roll(sink ? sec * pxPerS : reachOf(sec), sink, goal);
      if (!alive) return 0;
      if (sink) {
        skipBtn.hidden = true;
        face.update({ smileL: 1, smileR: 1 });
        if (shots === 1) sfx.levelUp(); else sfx.yay();
        return shots;
      }
    }
    skipBtn.hidden = true;
    return 0;
  }

  // The demo: the player's face says 'aah' (Sarah-Jane's voice) while the line grows; it stops, and the ball rolls in.
  const aahSound = demo ? new Audio('media/sarah-aah.mp3') : null;
  async function runDemo() {
    const endDemo = demoMode(el, { text: null }); // grey, with 'Demo' lit on the bar
    setStep(0);
    showFace('demo');
    placeHole(...PRACTICE);
    teeUp();
    showGuide();
    await sleep(1100); if (!alive) return;
    say('Aah…');
    q('#bar').classList.remove('idle');
    aahSound.play().catch(() => {});
    const t0 = performance.now(), hold = PRACTICE[0];
    for (let sec = 0; sec < hold;) {
      await tick(); if (!alive) return;
      sec = Math.min(hold, (performance.now() - t0) / 1000);
      face.update({ open: Math.min(1, sec * 2) * (0.9 + 0.05 * Math.sin(performance.now() / 90)) });
      view.setAim(route.at, reachOf(sec), true);
      dial.update(sec, 'good');
      lb.update({ db: -38 + 2 * Math.sin(performance.now() / 130) }, -50);
    }
    aahSound.pause();
    lb.update({ db: -100 }, -50);
    q('#bar').classList.add('idle');
    say('');
    face.update({});
    await sleep(500); if (!alive) return;
    await roll(route.target, true); if (!alive) return;
    face.update({ smileL: 1, smileR: 1 });
    await sleep(1500);
    endDemo();
  }

  const cheer = async (made) => { say(made === 1 ? 'Hole in one!' : made ? 'It’s in!' : ''); await sleep(2000); say(''); };

  (async () => {
    try { view = await createGolfView(q('.golf-stage')); } catch (e) { console.error(e); say('Sorry, 3D doesn’t work here'); return; }
    if (!alive) { view.dispose(); return; }
    if (demo) { await runDemo(); if (!alive) return; }
    const first = demo ? () => placeHole(...PRACTICE) : () => holeNo(0);
    setStep(demo ? 1 : 0);
    showFace('you');
    view.setFlag(demo ? 'Practice' : '1');
    first();
    teeUp();
    await waitTap(q('.golf-stage'), { pill: demo ? 'Your turn!' : 'Play' });
    if (!alive) return;
    view.focus(true);
    if (demo) { // the practice hole doesn't score
      await cheer(await playHole(first));
      if (!alive) return;
    }
    let score = 0, holesInOne = 0;
    const holes = [];
    // From Golf level 2, some holes become crazy-golf holes (round a wall).
    const doglegs = level >= 3 ? [1, 3, 4] : level >= 2 ? [2, 4] : [];
    for (let i = 0; i < G.holes.length && alive; i++) {
      setStep(lead + i);
      view.setFlag(String(i + 1));
      const dog = doglegs.includes(i);
      const made = await playHole(() => (dog ? placeDogleg(i % 4 ? 1 : -1) : holeNo(i)));
      if (!alive) return;
      const par = dog ? 2 : 1;
      const pts = made ? Math.min(3, Math.max(1, 3 - (made - par))) : 0;
      score += pts;
      if (made === 1) holesInOne++;
      holes.push({ target: dog ? 'crazy' : G.holes[i], tries: made || null, pts });
      setStep(lead + i + 1);
      await cheer(made);
    }
    if (!alive) return;
    const summary = { score, maxScore: G.holes.length * 3, holesInOne, holes };
    if (cal.learn) app.store.addCalibration('voice', { noiseDb: cal.noiseDb, aahDb: cal.aahDb, voicedSec: 0 });
    const progress = recordGame('golf', summary);
    app.go('results', { game: 'golf', summary, progress });
  })();

  return () => { alive = false; unsub(); document.body.classList.remove('comic'); if (aahSound) aahSound.pause(); if (view) view.dispose(); };
}
