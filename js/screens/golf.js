// Aah Golf. Hold an 'aah' to putt: the longer you hold it, the further the ball rolls.
// A dashed line grows from the ball while you hold, so you can see how far it will go.
// The ball always drops when it reaches the hole, bounces off stone walls, and otherwise stays where it
// stops for the next putt (js/games/golf-physics.js).
// Nine holes, from tiny to long, with walls, hills and tunnels (js/games/golf-holes.js). Take as many putts as you
// need: 3 points at par or better, one less for each extra putt, at least 1 for getting it in, 0 if skipped.
// Gentle on volume: any aah at normal speaking level counts.
// Turn-taking (Fiona, 31 Dec): on your turn the guide says so in a speech bubble, a soft note sounds, the
// timer and voice bar wake up and the ball has a ring round it. At any other time they are grey and still,
// nothing is moved by sound, and with nothing to say there is no bubble.
// Hold on past a full turn of the timer and it goes round again in a new colour, with the ball still driven on:
// round a wall, a really long aah bounces off the stones and into the hole.
// With { demo: true } the light blue demo face shows one putt first, in grey, then there is a practice hole, then
// the game. The yellow face is always you. A bar along the bottom shows how far you have got.
import { waitTap, demoMode } from '../ui/ready.js';
import { createDuo } from '../ui/duo.js';
import { createGolfView } from '../games/golf-view.js';
import { COURSE, PRACTICE_HOLE, TEE as TEE_AT } from '../games/golf-holes.js';
import { traceRoll } from '../games/golf-physics.js';
import { h, $, sleep } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { createDial } from '../ui/dial.js';
import { voiceGate, roomWatch } from '../engine/voice.js';
import { createLevelBar } from '../ui/levelbar.js';
import { sfx } from '../ui/sound.js';

const FIELD = 440; // green units covered by an aah of CONFIG.golf.fieldS seconds (one turn of the timer)
const MAX_ROLL = 2200; // about 35 seconds: in practice, as long as you like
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
  // (On the demo page, ?level=3 tries another level. The holes are the same at every level.)
  const level = globalThis.FACEVOX_DEMO ? Number(new URLSearchParams(location.search).get('level')) || 1 : gameLevel('golf');
  // ?hole=6 on the demo page goes straight to hole 6, for trying it out.
  const from = globalThis.FACEVOX_DEMO ? Math.min(COURSE.length, Math.max(1, Number(new URLSearchParams(location.search).get('hole')) || 1)) - 1 : 0;
  if (from) demo = false;
  const pxPerS = FIELD / G.fieldS;
  let course = null;        // the hole being played (golf-holes.js)
  let origin = { ...TEE_AT }; // where the ball is now (the tee, or wherever it stopped)
  let onPath = 0;           // on a winding hole: how far along its middle line the ball is
  let route = null;         // the next putt: at(d) = the point d units along it, max, target = where it drops in, bounces
  const inWall = (p, pad = 13) => (course.walls || []).some((w) => p.x > w.x - pad && p.x < w.x + w.w + pad && p.y > w.y - pad && p.y < w.y + w.h + pad);
  const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  // Along the winding hole, from the ball to the cup, where it drops.
  function pathRoute() {
    const P = course.path, s0 = P[0].s, target = Math.max(1, P[course.cup].s - onPath), from = onPath;
    const at = (d) => { const f = Math.min(P.length - 1.001, Math.max(0, (from + d - s0) / (P[1].s - s0))), i = Math.floor(f); return between(P[i], P[i + 1], f - i); };
    return { at, max: target, target, bounces: [], along: (d) => from + d };
  }
  // How far the ball goes after `sec` seconds of aah.
  const reachOf = (sec) => Math.min(sec * pxPerS, route.max);
  // Where a ball that has rolled `d` units ends up: one that stops inside the tunnel, or on the bridge, runs on past it.
  function settle(d) {
    const T = course.tunnel, M = course.moat;
    if (!route.along) return d;
    const s = route.along(d);
    if (M && s > M.s - M.w - 26 && s < M.s + M.w + 44) return Math.min(route.target, d + M.s + M.w + 44 - s);
    return T && s > T.s0 - 12 && s < T.s1 + 92 ? Math.min(route.target, d + T.s1 + 92 - s) : d;
  }
  // On a hill the ball never rests on the slope: it rolls down one side or the other. Returns how far along the
  // hole it ends up, or null. (It only rolls back once per hill, so nobody gets stuck.)
  let helped = new Set();
  function downhill() {
    if (!course.path) return null;
    for (const r of course.hills) {
      const t = (onPath - r.s) / r.w;
      if (t > -0.12 && t < 0.8) return Math.min(course.path[course.cup].s, r.s + r.w * 1.05);
      if (t > -0.8 && t <= -0.12 && !helped.has(r)) { helped.add(r); return r.s - r.w * 1.02; }
    }
    return null;
  }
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
    ...COURSE.map((_, i) => ({ name: `Hole ${i + 1}`, icon: flagIcon(i + 1) })),
  ];
  const el = h(`
    <section class="screen golf${demo ? ' is-demo' : ''}">
      <div class="golf-stage">
        <div class="golf-back" aria-hidden="true"><img src="media/golf-cliffs.webp" alt=""><img class="soft" src="media/golf-cliffs-soft.jpg" alt=""></div>
        <canvas aria-label="Golf green"></canvas>
      </div>
      <button class="golf-skip" id="skip" aria-label="Skip this hole" hidden>⏭</button>
      <div class="golf-bar idle" id="bar">
        <p class="golf-say" id="say" aria-live="polite" hidden></p>
        <div class="golf-faces" id="faces"></div>
        <div id="dialwrap"></div>
        <div id="lbwrap" class="golf-lb"></div>
      </div>
      <ol class="golf-steps${demo ? ' warm' : ''}">${steps.map((s) => `<li aria-label="${s.name}">${s.icon}${s.word ? `<b>${s.word}</b>` : ''}</li>`).join('')}</ol>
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
  // Two faces side by side: blue tells you what to do (or shows you, in the demo), yellow is you, copying your own
  // face live (Fiona, 31 Dec). With no camera, the yellow mouth opens and shuts with your voice instead.
  const duo = createDuo({ guideLabel: 'Guide', youLabel: 'You', guideFill: BLUE, youFill: YELLOW, cls: 'golf-duo' });
  q('#faces').append(duo.el);
  let blue = {};           // what the blue face is doing
  let asking = false;      // blue is showing the aah it is asking for
  let live = false;        // the yellow face copies you
  let seen = 0;
  function guide(expr = {}) { blue = expr; asking = false; duo.guide.set(blue); }
  function mirror(f, voiced) {
    if (asking) { const t = (f.now % 2600) / 2600; duo.guide.set({ open: t < 0.5 ? 0.85 * Math.sin(t * 2 * Math.PI) ** 0.5 : 0 }); }
    if (!live) return;
    seen = f.facePresent && f.faceReady && !f.held ? f.now : seen;
    if (seen && f.now - seen < 600) {
      if (!f.facePresent) return;
      const jaw = f.blend?.jawOpen ?? 0, up = (v) => Math.min(1, Math.max(0, (v || 0) * 1.4));
      duo.you.set({ open: jaw < 0.06 ? 0 : Math.min(1, jaw * 1.7), smileL: up(f.smileLeft), smileR: up(f.smileRight) });
    } else duo.you.set({ open: voiced ? 0.85 + 0.08 * Math.sin(f.now / 90) : 0 });
  }

  // Where we are on the bar: everything before it is ticked.
  const stepEls = [...el.querySelectorAll('.golf-steps li')], lead = demo ? 2 : 0;
  function setStep(k) {
    q('.golf-steps').classList.toggle('warm', k < lead); // demo and practice: the two faces are big and the flags small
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
  const room = roomWatch(app);
  const unsub = app.engine.onFrame((f) => {
    room.hear(f.dt, cur && cur.phase === 'voicing');
    const voiced = gate.voiced({ ...f, ambientDb: app.engine.audio.ambientDb });
    mirror(f, voiced && (!cur || cur.phase === 'voicing' || cur.pre > 60));
    if (!turn) return;
    lb.update(f, gate.threshold(f));
    if (cur) track(cur, f, voiced);
  });

  function track(s, f, voiced) {
    const note = room.hasNote;
    if (s.phase === 'waiting') {
      if (cal.learn && !voiced) { // a steady note just under the line: a soft voice, so listen more closely
        const amb = f.ambientDb ?? cal.noiseDb;
        s.soft = f.db > amb + 4.5 && note ? (s.soft || 0) + f.dt : Math.max(0, (s.soft || 0) - f.dt);
        if (s.soft > 600) cal.aahDb = amb + 10;
      }
      if (!voiced) { s.pre = s.notes = 0; return; }
      // Every moment of the aah counts from its very start, but the line only grows once it is clearly an aah:
      // a sound with a note to it, that has gone on longer than the little "your turn" sound from the speaker.
      s.pre = (s.pre || 0) + f.dt; s.notes = (s.notes || 0) + (note ? f.dt : 0);
      const sure = s.notes > s.pre * 0.4;
      if (s.pre < (f.now - noteAt < 700 ? 600 : sure ? 200 : 700)) return;
      s.phase = 'voicing'; s.lastVoiced = f.now; s.ms = s.pre - f.dt;
      say(''); guide(); duo.turn('you');
      view.setReady(false);
    }
    if (s.phase !== 'voicing') return;
    if (voiced) {
      s.lastVoiced = f.now;
      s.ms += f.dt; s.notes += note ? f.dt : 0;
    }
    if (s.ms > 1300 && s.notes < s.ms * 0.12) { room.isRoom(); s.ms = 0; s.phase = 'ended'; return; } // no note at all: that's the room
    view.setAim(route.at, settle(reachOf(s.ms / 1000)), true);
    dial.update(s.ms / 1000, voiced ? 'good' : 'low');
    if (f.now - s.lastVoiced > A.endAfterSilenceMs) s.phase = 'ended';
  }

  let holePos = null;
  function place(c) {
    course = c; holePos = c.hole;
    view.setCourse(c);
    view.setHole(holePos, tolPx);
  }
  // Aim for the next putt: at the hole if nothing is in the way, otherwise round the wall.
  let goalAt = null; // what this putt is heading for: the hole, or an open end on the way
  function aimNext() {
    if (course.path) { route = pathRoute(); goalAt = holePos; return 'hole'; }
    goalAt = [holePos, ...course.corners.slice().reverse()].find((p) => !blocked(origin, p) && Math.hypot(p.x - origin.x, p.y - origin.y) > 14) || course.corners[0];
    route = traceRoll(course, origin, goalAt, MAX_ROLL);
    return goalAt === holePos ? 'hole' : 'corner';
  }
  // A few faint dashes from the ball show which way the next putt will go.
  function showGuide() { view.setAim(route.at, Math.min(85, route.max), false); }
  // The camera looks along the next stretch of the hole, or at the open end of a wall and what lies past it.
  function look(goal, snap) {
    if (course.path) { const left = route.target; view.lookTowards([route.at(Math.min(left, 230)), route.at(Math.min(left, 400))], snap); return; }
    const next = course.corners[(Math.floor(course.corners.indexOf(goalAt) / 3) + 1) * 3 + 1] || holePos; // past the next open end
    view.lookTowards(goal === 'hole' ? [holePos] : [goalAt, next], snap);
  }
  // Ball on the tee for a new hole.
  function teeUp() {
    origin = { ...TEE_AT }; onPath = 0; helped = new Set();
    view.setBall(origin);
    view.hideAim();
    dial.update(0);
    look(aimNext(), true);
  }
  const tick = () => new Promise((r) => requestAnimationFrame(r));
  // Roll the ball for an aah that reaches `dist` units.
  // Returns whether it went in.
  async function roll(dist, sink, goal = 'hole') {
    sfx.putt();
    view.hideAim();
    const { at, along, target } = route, hits = [...route.bounces];
    // Hit hard, it reaches the cup faster (within reason: it always drops).
    const D = sink ? Math.min(Math.max(dist, target * 1.06), target * 1.5) : dist, end = sink ? target : dist;
    const speed = 2 * D / (900 + D * 3.2); // units per ms at the start; longer putts roll for longer
    if (goal === 'hole' && target != null && target - end < 260) view.liftFlag(true); // the pin comes out when the ball is near, so it never hides it
    let d = 0, last = performance.now();
    while (d < end) {
      await tick();
      if (!alive) return;
      const now = performance.now(), dt = Math.min(50, now - last); last = now;
      // It slows evenly, but also labours up a hill and runs down the other side.
      const slope = (course.height(at(d + 4).x, at(d + 4).y) - course.height(at(d).x, at(d).y)) / 4 * 100;
      d = Math.min(end, d + speed * dt * Math.max(0.06, Math.sqrt(Math.max(0, 1 - d / D))) * Math.min(1.5, Math.max(0.45, 1 - slope)));
      view.setBall(at(d));
      while (hits.length && d >= hits[0].d) { sfx.knock(); view.hit(hits.shift()); }
      duo.guide.set({ look: { x: 0, y: -1 } }); // the guide watches the ball
      if (along) view.lookTowards([at(Math.min(target, d + 230)), at(Math.min(target, d + 400))]);
      // Going round a wall, the camera starts to swing towards the hole as the ball comes past.
      else if (goal === 'corner' && d > end * 0.6) { if (sink) { view.lookTowards([holePos]); view.liftFlag(true); } } else view.setReach(goalAt);
    }
    origin = at(end);
    if (along) onPath = along(end);
    const down = !sink && downhill();
    if (down) { // off the slope it goes, gathering speed and easing to a stop
      const P = course.path, from = onPath, pt = (q) => { const f = Math.min(P.length - 1.001, Math.max(0, (q - P[0].s) / (P[1].s - P[0].s))), i = Math.floor(f); return between(P[i], P[i + 1], f - i); };
      const t1 = performance.now(), ms = 450 + Math.abs(down - from) * 6;
      for (let k = 0; k < 1;) { await tick(); if (!alive) return; k = Math.min(1, (performance.now() - t1) / ms); view.setBall(pt(from + (down - from) * k * k * (3 - 2 * k))); }
      onPath = down; origin = pt(down);
      if (P[course.cup].s - down <= tolPx) { sink = true; view.liftFlag(true); }
    }
    if (sink) {
      sfx.plop();
      const d0 = performance.now();
      for (let k = 0; k < 1 && alive;) { k = Math.min(1, (performance.now() - d0) / 280); view.setBall(origin, k); await tick(); }
    }
    return sink;
  }

  // Skip: a tap leaves the hole (never needed; it's there if a hole is getting tiresome).
  const skipBtn = q('#skip');
  let skipped = false;
  skipBtn.onclick = () => { skipped = true; if (cur) cur.phase = 'ended'; };
  const SKIP_AFTER = 4; // the skip button shows from the 4th putt on a hole

  // One aah: opens your turn, listens, and closes it again. Returns the seconds held (0 if skipped).
  // It listens from the same instant that the ball, the bubble and the timer light up. If you are already
  // saying aah by then, it counts from there (Fiona, 31 Dec: no wait between being told and being heard).
  let noteAt = 0;
  async function listen(words) {
    const ask = () => { say(words); guide(); duo.turn('both'); asking = true; };
    ask();
    live = true;
    cur = { phase: 'waiting', ms: 0 };
    setTurn(true);
    const f = app.engine.lastFrame;
    if (!f || !gate.voiced(f)) { sfx.ready(); noteAt = performance.now(); } // (no note if you are already saying aah)
    for (;;) {
      cur ||= { phase: 'waiting', ms: 0 };
      while (alive && cur.phase !== 'ended') await sleep(30);
      const sec = cur.ms / 1000;
      cur = null;
      if (!alive) return 0;
      if (skipped || sec >= 0.3) { say(''); setTurn(false); guide(); return skipped ? 0 : sec; }
      // a cough or a click doesn't count as a putt: it is still your turn
      dial.update(0); showGuide(); ask(); view.setReady(true);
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
      const sec = await listen(shots === 0 ? 'Say aah…' : 'Aah again…');
      if (!alive) return 0;
      if (skipped) break;
      shots++;
      if (shots >= SKIP_AFTER) skipBtn.hidden = false;
      let dist = sec * pxPerS, sink = route.target != null && dist >= route.target - tolPx;
      if (!sink) { dist = settle(reachOf(sec)); sink = route.target != null && dist >= route.target - tolPx; }
      sink = await roll(dist, sink, goal);
      if (!alive) return 0;
      if (sink) {
        skipBtn.hidden = true;
        duo.turn('both'); guide({ smileL: 1, smileR: 1 });
        sfx.yay(); // (short, so it is over before the next hole starts to listen)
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
    duo.turn('guide'); // yellow watches blue
    place(PRACTICE_HOLE());
    view.setAway(1.1); // a wider view, with more of the coast
    teeUp();
    showGuide();
    await sleep(1800); if (!alive) return; // hold still for a moment, in grey, before anything moves
    say('Aah…');
    q('#bar').classList.remove('idle');
    aahSound.play().catch(() => {});
    const t0 = performance.now(), hold = route.target / pxPerS;
    for (let sec = 0; sec < hold;) {
      await tick(); if (!alive) return;
      sec = Math.min(hold, (performance.now() - t0) / 1000);
      duo.guide.set({ open: Math.min(1, sec * 2) * (0.9 + 0.05 * Math.sin(performance.now() / 90)) });
      view.setAim(route.at, reachOf(sec), true);
      dial.update(sec, 'good');
      lb.update({ db: -38 + 2 * Math.sin(performance.now() / 130) }, -50);
    }
    aahSound.pause();
    lb.update({ db: -100 }, -50);
    q('#bar').classList.add('idle');
    say('');
    guide();
    await sleep(500); if (!alive) return;
    await roll(route.target, true); if (!alive) return;
    guide({ smileL: 1, smileR: 1 });
    await sleep(1500);
    guide(); duo.turn('both');
    endDemo();
  }

  const cheer = async (made) => { say(made === 1 ? 'Hole in one!' : made ? 'It’s in!' : ''); await sleep(1300); say(''); };

  (async () => {
    try { view = await createGolfView(q('.golf-stage')); } catch (e) { console.error(e); say('Sorry, 3D doesn’t work here'); return; }
    if (!alive) { view.dispose(); return; }
    if (demo) { await runDemo(); if (!alive) return; }
    const first = demo ? () => place(PRACTICE_HOLE()) : () => place(COURSE[from].make());
    setStep(demo ? 1 : from);
    view.setFlag(demo ? 'Practice' : String(from + 1));
    first();
    view.setAway(0);
    teeUp();
    await waitTap(q('.golf-stage'), { pill: demo ? 'Your turn!' : 'Play' });
    if (!alive) return;
    view.focus(true);
    live = true;
    if (demo) { // the practice hole doesn't score
      await cheer(await playHole(first));
      if (!alive) return;
    }
    let score = 0, holesInOne = 0;
    const holes = [];
    for (let i = from; i < COURSE.length && alive; i++) {
      setStep(lead + i);
      view.setFlag(String(i + 1));
      const { par, make } = COURSE[i], made = await playHole(() => place(make()));
      if (!alive) return;
      const pts = made ? Math.min(3, Math.max(1, 3 - (made - par))) : 0;
      score += pts;
      if (made === 1) holesInOne++;
      holes.push({ par, tries: made || null, pts });
      setStep(lead + i + 1);
      await cheer(made);
    }
    if (!alive) return;
    const summary = { score, maxScore: COURSE.length * 3, holesInOne, holes };
    if (cal.learn) app.store.addCalibration('voice', { noiseDb: cal.noiseDb, aahDb: cal.aahDb, voicedSec: 0 });
    const progress = recordGame('golf', summary);
    app.go('results', { game: 'golf', summary, progress });
  })();

  return () => { alive = false; unsub(); room.stop(); duo.stop(); document.body.classList.remove('comic'); if (aahSound) aahSound.pause(); if (view) view.dispose(); };
}
