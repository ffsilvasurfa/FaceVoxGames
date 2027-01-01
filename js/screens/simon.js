// Copycat (was Smile Simon; renamed 19 Dec). Two comic-album cats side by side, both on screen from
// the start: the cat on the left shows a short run of face moves, and the cat on the right is YOU
// (it copies your face live, so you can always see what you're doing). While it's your turn, the
// left cat turns slightly to watch your cat. Each time you copy the whole run, it grows by one move.
// The game id stays 'simon' so saved progress and calibrations carry over.
//   Moves: SMILE, EYEBROWS UP, KISS and LION FACE (mouth wide, tongue out). See js/games/simon-logic.js
//   for how each one is read and why winks are left out.
// It must reliably register every change, so:
//   - it first learns your relaxed face and your own biggest version of each move (once a day),
//     and leaves out any move the camera can't see clearly for you today;
//   - a move counts at a little under half of your own biggest, once it is clearly the strongest move
//     and held for about a third of a second, and you relax before the next one;
//   - the move you're asked for is accepted more easily than a wrong one, so a wobble isn't a mistake.
// Never rushed: no timers. If you're stuck, the move you need gently pulses. Two goes per round;
// the session ends at 8 in a row or after two misses on the same round.
// Faces appear only to teach (the left cat shows each move; your cat mirrors you).
import { h, $, sleep } from '../ui/dom.js';
import { recordGame, gameLevel } from '../progress.js';
import { createComicCat } from '../ui/comic-cats.js';
import { celebration } from '../ui/art.js';
import { waitTap, demoMode } from '../ui/ready.js';
import { sfx, tone } from '../ui/sound.js';
import { MOVES, MOVE_INFO, faceRaw, quantile, buildCalibration, createReader, extend, startLength, moveSettled, movePeak, MAX_LENGTH, TRIES } from '../games/simon-logic.js';

const NOTES = [392, 494, 587, 698]; // one gentle note per move
const note = (m) => tone({ freq: NOTES[MOVE_INFO[m].note], dur: 0.4, type: 'triangle', vol: 0.2 });
// The pace (Fiona, 29 Dec): players need time to recognise a face and then more time to make it, so
// everything the cat does is slow and well spaced, and nothing the player does is timed.
const SHOW_MS = 3400, GAP_MS = 1600; // the copy cat shows each face this long, then relaxes
const HINT_MS = 12000;              // after this long without a move, the needed move gently pulses

// A pose for the face from move strengths (0..1 each).
const poseFrom = (s) => ({ smileL: s.smile || 0, smileR: s.smile || 0, raise: Math.max(s.brows || 0, (s.lion || 0) * 0.5), pucker: s.kiss || 0, tongue: s.lion || 0 });
// Before today's calibration exists, your cat follows rough typical resting values, so it moves from the start.
const ROUGH = { rest: { smile: 0.05, brows: 0.15, kiss: 0.12, lion: 0.05 }, span: 0.35 };
const TURN = 1; // how far the copy cat turns to watch your cat
// The two cats (js/ui/comic-cats.js): the sandy one shows the faces with cartoon bounce, the blue one is you.
const copyCat = () => createComicCat('sandy', { label: 'The cat to copy', motion: 'bouncy', cls: 'cc-cat' });
const youCat = () => createComicCat('blue', { label: 'Your cat', motion: 'calm', cls: 'cc-cat' });

export function simon(app) {
  const level = gameLevel('simon');
  const profile = app.store.profile();
  const el = h(`
    <section class="screen simon">
      <div class="sdk-head"><button class="icon-btn" id="help" aria-label="Show how">?</button><div class="counter" id="round"></div><div></div></div>
      <p class="cc-phase" id="phase" hidden></p>
      <div class="cc-stage">
        <figure class="cc-side copy" id="copyside"><div id="copycat"></div><figcaption>Copy me</figcaption></figure>
        <figure class="cc-side you" id="youside"><div id="yourcat"></div><figcaption>You</figcaption></figure>
      </div>
      <p class="feedback big simon-say" id="say"></p>
      <div class="simon-seq" id="seq" aria-label="The moves to copy"></div>
      <div class="simon-pads" id="pads"></div>
      <div class="lost" id="lost" hidden>📱🙂</div>
      <div class="slots-party" id="party" hidden></div>
      <div class="beetle-demo simon-demo" id="demo" hidden>
        <div class="bd-say" id="dsay"></div>
        <div class="cc-stage small"><figure class="cc-side copy"><div id="dcopy"></div><figcaption>Copy me</figcaption></figure><figure class="cc-side you"><div id="dyou"></div><figcaption>You</figcaption></figure></div>
      </div>
    </section>`);
  app.root.append(el);
  const phaseEl = $(el, '#phase');
  const say = $(el, '#say'), seqEl = $(el, '#seq'), padsEl = $(el, '#pads'), lost = $(el, '#lost'), party = $(el, '#party'), roundEl = $(el, '#round');

  document.body.classList.add('comic'); // the comic album look, only while this game is open
  // The copy cat shows the moves; your cat copies what the camera sees.
  const guide = copyCat(), you = youCat();
  $(el, '#copycat').append(guide.el); $(el, '#yourcat').append(you.el);
  const copySide = $(el, '#copyside'), youSide = $(el, '#youside');
  // Each cat has a pose and a head turn; turns ease smoothly.
  function turner(face) {
    let pose = {}, turn = 0, anim = 0;
    const draw = () => face.update({ ...pose, turn, look: { x: turn * 0.6, y: 0 } });
    return {
      pose(p = {}) { pose = p; draw(); },
      turnTo(target) {
        cancelAnimationFrame(anim);
        const from = turn, t0 = performance.now();
        const step = (now) => {
          const k = Math.min(1, (now - t0) / 900);
          turn = from + (target - from) * (1 - (1 - k) * (1 - k));
          draw();
          if (k < 1 && alive) anim = requestAnimationFrame(step);
        };
        anim = requestAnimationFrame(step);
      },
      stop() { cancelAnimationFrame(anim); },
    };
  }
  const g = turner(guide), y = turner(you);
  const guidePose = (p) => g.pose(p), turnTo = (t) => g.turnTo(t);
  // Fiona (21 Dec): one cat moves at a time. While the copy cat shows faces, your cat sits still and
  // turns to watch it; only on your turn does your cat become you (and the copy cat watches it).
  function yourCatWatches() { mirror = false; y.pose({}); y.turnTo(-TURN); }
  function yourCatIsYou() { y.turnTo(0); mirror = true; }
  // Which cat to look at right now: a soft highlight round it.
  const focus = (who) => { copySide.classList.toggle('focus', who === 'copy'); youSide.classList.toggle('focus', who === 'you'); };

  // Four pads, like Simon's coloured buttons: a little face, the name, and a live bar.
  const pads = {};
  for (const m of MOVES) {
    const info = MOVE_INFO[m];
    const p = h(`<div class="simon-pad" data-m="${m}" style="--pad:${info.colour}" aria-label="${info.name}"><div class="sp-face"></div><div class="sp-name">${info.name}</div><div class="mc-bar"><div></div></div></div>`);
    const f = createComicCat('sandy', { label: info.name, motion: 'still' }); f.update(info.face); p.querySelector('.sp-face').append(f.el);
    padsEl.append(p); pads[m] = p;
  }
  const light = (m, ms = 700) => { const p = pads[m]; if (!p) return; p.classList.add('lit'); setTimeout(() => p.classList.remove('lit'), ms); };

  let alive = true, demoOn = false, cal = null, reader = null, expect = null, fired = null, watching = false, mirror = false;
  let rest = null; // today's relaxed face, once measured
  let lastRaw = null;
  // Your cat follows you calmly (Fiona, 21 Dec: it was very jumpy): small flickers are ignored and
  // each frame moves it only part of the way, so it settles rather than twitches.
  const shown = { smile: 0, brows: 0, kiss: 0, lion: 0 };
  function mirrorTo(strength, gain) {
    for (const m of MOVES) {
      const v = Math.min(1, Math.max(0, ((strength[m] || 0) * gain - 0.15) / 0.85));
      shown[m] += (v - shown[m]) * 0.2;
    }
    you.update({ ...poseFrom(shown), turn: 0 });
  }
  const unsub = app.engine.onFrame((f) => {
    lost.hidden = f.facePresent || demoOn;
    if (!f.facePresent) return;
    lastRaw = faceRaw(f.blend);
    if (!reader) {
      // Not calibrated yet: your cat still follows you, on rough ranges.
      if (mirror) mirrorTo(Object.fromEntries(MOVES.map((m) => [m, Math.max(0, lastRaw[m] - (rest ? rest[m] : ROUGH.rest[m])) / ROUGH.span])), 1);
      return;
    }
    const r = reader.update(lastRaw, f.now, expect);
    for (const m of MOVES) pads[m].querySelector('.mc-bar div').style.width = Math.min(100, (r.strength[m] || 0) * 100 / 0.45) + '%';
    if (mirror) mirrorTo(r.strength, 1);
    if (watching && r.fired && !demoOn) fired = r.fired;
  });

  // Wait for the next move from the player (null if the screen closed).
  async function nextMove(want) {
    expect = want; fired = null; watching = true;
    const t0 = performance.now();
    let hinted = false;
    while (alive && !fired) {
      if (!hinted && performance.now() - t0 > HINT_MS && want) { hinted = true; pads[want].classList.add('teach'); }
      await sleep(40);
    }
    watching = false; expect = null;
    if (want) pads[want].classList.remove('teach');
    return alive ? fired : null;
  }

  // ---------- Learn the player's face: relaxed, then their own biggest version of each move ----------
  const collect = (ms, pick, { stopEarly = null } = {}) => new Promise((res) => {
    const vals = [], t0 = performance.now();
    const off = app.engine.onFrame((f) => {
      if (f.facePresent && lastRaw) vals.push(pick(lastRaw));
      const t = performance.now() - t0;
      if (!alive || t > ms || (stopEarly && stopEarly(vals, t))) { off(); res(vals); }
    });
  });
  async function waitForFace() { while (alive && !app.engine.lastFrame?.facePresent) await sleep(100); }

  async function learn() {
    await waitForFace();
    guidePose({}); turnTo(TURN); yourCatIsYou(); focus('you');
    say.textContent = 'Relax your face…';
    await sleep(1800); // time to read it and settle
    const restVals = await collect(1600, (r) => r);
    rest = Object.fromEntries(MOVES.map((m) => [m, quantile(restVals.map((r) => r[m]), 0.5)]));
    if (!alive) return;
    const today = new Date().toLocaleDateString('en-CA');
    const saved = app.store.lastCalibration('simon');
    if (saved && new Date(saved.date).toLocaleDateString('en-CA') === today && saved.peaks) {
      // Already learned today: keep today's ranges, with a fresh relaxed face.
      cal = buildCalibration(rest, Object.fromEntries(MOVES.map((m) => [m, rest[m] + (saved.peaks[m] - saved.rest[m])])));
      say.textContent = '';
      return;
    }
    const peaks = {};
    // Fiona (21 Dec): the grey part is only this walk through the four faces, at the start.
    el.classList.add('cc-learning');
    phaseEl.textContent = 'First, learn the 4 faces'; phaseEl.hidden = false;
    for (const m of MOVES) {
      if (!alive) return;
      const info = MOVE_INFO[m];
      // The copy cat shows the face while your cat watches...
      yourCatWatches(); turnTo(0);
      say.innerHTML = `Watch:<br><b>${info.name}</b>`;
      guidePose(info.face); focus('copy'); pads[m].classList.add('teach'); note(m);
      await sleep(SHOW_MS + 400);
      if (!alive) return;
      // ...then it keeps the face and turns to watch you do it.
      turnTo(TURN); yourCatIsYou(); focus('you');
      say.innerHTML = `Now you:<br><b>${info.name}</b>`;
      // Up to 20 s to get started, but moves on as soon as you've held a clear move for a moment.
      const vals = await collect(20000, (r) => r[m] - rest[m], {
        stopEarly: (v, t) => t > 2000 && moveSettled(v),
      });
      pads[m].classList.remove('teach');
      peaks[m] = rest[m] + movePeak(vals);
      guidePose({}); focus(null);
      say.textContent = 'And relax';
      await sleep(2600);
    }
    el.classList.remove('cc-learning'); phaseEl.hidden = true;
    cal = buildCalibration(rest, peaks);
    app.store.addCalibration('simon', { rest: cal.rest, peaks, moves: cal.moves });
    say.textContent = '';
  }

  // ---------- Showing and copying a run of moves ----------
  // The rules in plain words: "How many faces can you copy?" then "Start with 1", "Try 2", "Let's try 3"...
  const roundTitle = (n, first) => first ? `Start with ${n}` : n === 2 ? 'Try 2' : n === 3 ? "Let's try 3" : `Can you do ${n}?`;
  async function bigLine(html, ms) {
    say.innerHTML = html; say.classList.add('cc-title');
    await sleep(ms);
    say.classList.remove('cc-title'); say.textContent = '';
  }
  // One big box per face in this round. While the cat shows them, each box fills with that face's colour.
  // On your turn the boxes go blank, the one you need next is highlighted, and each one you copy gets a tick.
  // Each box shows its number faintly until it's ticked (Fiona, 21 Dec).
  function drawSeq(seq, shown = 0, done = 0, yourTurn = false) {
    seqEl.classList.toggle('your-turn', yourTurn);
    seqEl.innerHTML = seq.map((m, i) => {
      const info = MOVE_INFO[m];
      const cls = i < done ? 'done' : yourTurn ? (i === done ? 'next' : '') : i < shown ? 'shown' : '';
      return `<span class="sq ${cls}" style="--pad:${info.colour}">${i < done ? '✓' : `<i>${i + 1}</i>`}</span>`;
    }).join('');
  }

  async function showSeq(seq) {
    turnTo(0); guidePose({}); focus('copy'); yourCatWatches();
    say.textContent = 'Watch the cat';
    drawSeq(seq);
    await sleep(2000);
    for (let i = 0; i < seq.length && alive; i++) {
      const m = seq[i];
      guidePose(MOVE_INFO[m].face); light(m, SHOW_MS); note(m); drawSeq(seq, i + 1);
      say.textContent = MOVE_INFO[m].name;
      await sleep(SHOW_MS);
      guidePose({});
      say.textContent = '';
      await sleep(GAP_MS);
    }
  }

  // Returns true if the whole run was copied.
  async function copySeq(seq) {
    drawSeq(seq, 0, 0, true);
    turnTo(TURN); yourCatIsYou(); focus('you');   // the copy cat turns to watch your cat
    reader.reset('relax');
    say.textContent = 'Your turn';
    for (let i = 0; i < seq.length; i++) {
      const got = await nextMove(seq[i]);
      if (!alive) return false;
      light(got, 600); note(got);
      if (got !== seq[i]) {
        sfx.miss();
        say.textContent = 'Not quite';
        await sleep(2800);
        return false;
      }
      drawSeq(seq, 0, i + 1, true);
      nod();
      if (i === 0) say.textContent = '';
    }
    return true;
  }

  // The watching cat gives a small approving nod when a move is right.
  function nod() {
    guide.el.classList.remove('nod'); void guide.el.offsetWidth; guide.el.classList.add('nod');
  }

  async function celebrate(text) {
    party.innerHTML = celebration(text);
    party.hidden = false;
    sfx.yay();
    await sleep(2800);
    party.hidden = true; party.innerHTML = '';
  }

  // ---------- Demo (first time, and the ? button): shown once, in grey (the demo look) ----------
  async function showDemo() {
    demoOn = true;
    const box = $(el, '#demo'), dsay = $(el, '#dsay');
    box.hidden = false;
    const endDemo = demoMode(el);
    // Two cats: the left one shows the faces, then turns to watch the right one (you) copy them.
    const face = copyCat(), me = youCat();
    $(el, '#dcopy').replaceChildren(face.el); $(el, '#dyou').replaceChildren(me.el);
    const seq = ['smile', 'lion']; // two are enough to get the idea at this pace
    dsay.innerHTML = 'This cat shows some faces…';
    for (const m of seq) {
      if (!alive) return;
      face.update(MOVE_INFO[m].face); await sleep(SHOW_MS - 400); face.update({}); await sleep(GAP_MS);
    }
    if (!alive) return;
    dsay.innerHTML = 'This cat is <b>you</b>.<br>Copy the faces back.';
    face.update({ turn: TURN, look: { x: 0.5, y: 0 } });
    await sleep(2600);
    for (const m of seq) {
      if (!alive) return;
      me.update(MOVE_INFO[m].face); await sleep(2600); me.update({}); await sleep(1400);
    }
    if (!alive) return;
    dsay.innerHTML = 'Relax after each one.';
    face.update({}); await sleep(3000);
    endDemo();
    box.hidden = true; demoOn = false;
    app.store.saveProfile({ simonSeen: true });
  }
  $(el, '#help').onclick = () => { if (!demoOn) showDemo(); };

  // ---------- The game ----------
  (async () => {
    roundEl.textContent = '';
    if (!profile.simonSeen) await showDemo();
    if (!alive) return;
    await waitTap(el);
    if (!alive) return;
    await learn();
    if (!alive || !cal) return;
    for (const m of MOVES) pads[m].hidden = !cal.moves.includes(m);
    const left = MOVES.filter((m) => !cal.moves.includes(m));
    if (left.length && !cal.fallback) {
      say.innerHTML = `We'll leave out<br><b>${left.map((m) => MOVE_INFO[m].name).join(', ')}</b> today`;
      await sleep(4000);
    }
    reader = createReader(cal);
    padsEl.classList.add('compact'); // the key of faces gets smaller once the game starts
    await bigLine('How many faces<br>can you copy?', 3600);
    if (!alive) return;
    let seq = [];
    for (let i = 0; i < startLength(level); i++) seq = extend(seq, cal.moves);
    let longest = 0, rounds = 0, tries = 0;
    let first = true;
    while (alive) {
      roundEl.textContent = '';
      await bigLine(roundTitle(seq.length, first), 2600);
      first = false;
      if (!alive) return;
      await showSeq(seq);
      if (!alive) return;
      const ok = await copySeq(seq);
      if (!alive) return;
      rounds++;
      if (ok) {
        longest = seq.length; tries = 0;
        yourCatWatches();
        await celebrate(seq.length >= 3 ? `${seq.length} in a row!` : 'Well done!');
        if (seq.length >= MAX_LENGTH) break;
        seq = extend(seq, cal.moves);
      } else if (++tries >= TRIES) break;
      else { say.textContent = 'Watch again'; drawSeq(seq); await sleep(2400); }
    }
    if (!alive) return;
    mirror = false; focus(null);
    const summary = { longest, rounds, moves: cal.moves.length, level };
    const progress = recordGame('simon', summary);
    app.go('results', { game: 'simon', summary, progress });
  })();

  return () => { alive = false; document.body.classList.remove('comic'); unsub(); g.stop(); y.stop(); };
}
