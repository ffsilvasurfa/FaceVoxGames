// Smile Simon (16 Dec): the Pebble shows a short run of face moves, and you copy them back.
// Each time you get the whole run right, it grows by one move.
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
// Faces appear only to teach (the Pebble shows each move; during your turn it copies what it sees).
import { h, $, sleep } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { recordGame, gameLevel } from '../progress.js';
import { createCharacter } from '../ui/character.js';
import { celebration } from '../ui/art.js';
import { waitTap } from '../ui/ready.js';
import { sfx, tone } from '../ui/sound.js';
import { MOVES, MOVE_INFO, faceRaw, quantile, buildCalibration, createReader, extend, startLength, MAX_LENGTH, TRIES } from '../games/simon-logic.js';

const NOTES = [392, 494, 587, 698]; // one gentle note per move, like the original Simon's colours
const note = (m) => tone({ freq: NOTES[MOVE_INFO[m].note], dur: 0.4, type: 'triangle', vol: 0.2 });
const SHOW_MS = 1500, GAP_MS = 700;  // the Pebble holds each face this long, then relaxes
const HINT_MS = 9000;               // after this long without a move, the needed move gently pulses

// A pose for the face from move strengths (0..1 each).
const poseFrom = (s) => ({ smileL: s.smile || 0, smileR: s.smile || 0, raise: Math.max(s.brows || 0, (s.lion || 0) * 0.5), pucker: s.kiss || 0, tongue: s.lion || 0 });

export function simon(app) {
  const level = gameLevel('simon');
  const profile = app.store.profile();
  const el = h(`
    <section class="screen simon">
      <div class="sdk-head"><button class="icon-btn" id="help" aria-label="Show how">?</button><div class="counter" id="round"></div><div></div></div>
      <div class="simon-stage"><div class="simon-face" id="face"></div></div>
      <p class="feedback big simon-say" id="say"></p>
      <div class="simon-seq" id="seq" aria-label="The moves to copy"></div>
      <div class="simon-pads" id="pads"></div>
      <div class="lost" id="lost" hidden>📱🙂</div>
      <div class="slots-party" id="party" hidden></div>
      <div class="beetle-demo simon-demo" id="demo" hidden>
        <div class="bd-say" id="dsay"></div>
        <div id="dface" class="simon-dface"></div>
        <button class="go-btn small" id="dgo" aria-label="Start">${ICONS.next}</button>
      </div>
    </section>`);
  app.root.append(el);
  const say = $(el, '#say'), seqEl = $(el, '#seq'), padsEl = $(el, '#pads'), lost = $(el, '#lost'), party = $(el, '#party'), roundEl = $(el, '#round');

  // The guide (blue) shows the moves; 'you' (red) copies what the camera sees during your turn.
  const guide = createCharacter('mascot'), you = createCharacter('player');
  guide.el.classList.add('simon-guide'); you.el.classList.add('simon-you');
  $(el, '#face').append(guide.el, you.el);
  const showGuide = (on) => { guide.el.hidden = !on; you.el.hidden = on; };
  showGuide(true);

  // Four pads, like Simon's coloured buttons: a little face, the name, and a live bar.
  const pads = {};
  for (const m of MOVES) {
    const info = MOVE_INFO[m];
    const p = h(`<div class="simon-pad" data-m="${m}" style="--pad:${info.colour}" aria-label="${info.name}"><div class="sp-face"></div><div class="sp-name">${info.name}</div><div class="mc-bar"><div></div></div></div>`);
    const f = createCharacter('mascot'); f.update(info.face); p.querySelector('.sp-face').append(f.el);
    padsEl.append(p); pads[m] = p;
  }
  const light = (m, ms = 700) => { const p = pads[m]; if (!p) return; p.classList.add('lit'); setTimeout(() => p.classList.remove('lit'), ms); };

  let alive = true, demoOn = false, cal = null, reader = null, expect = null, fired = null, watching = false, mirror = false;
  let lastRaw = null;
  const unsub = app.engine.onFrame((f) => {
    lost.hidden = f.facePresent || demoOn;
    if (!f.facePresent) return;
    lastRaw = faceRaw(f.blend);
    if (!reader) return;
    const r = reader.update(lastRaw, f.now, expect);
    for (const m of MOVES) pads[m].querySelector('.mc-bar div').style.width = Math.min(100, (r.strength[m] || 0) * 100 / 0.45) + '%';
    if (mirror) you.update(poseFrom(Object.fromEntries(MOVES.map((m) => [m, Math.min(1, (r.strength[m] || 0) * 1.4)]))));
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
    showGuide(true); guide.update({});
    say.textContent = 'Relax your face…';
    const restVals = await collect(1600, (r) => r);
    const rest = Object.fromEntries(MOVES.map((m) => [m, quantile(restVals.map((r) => r[m]), 0.5)]));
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
    for (const m of MOVES) {
      if (!alive) return;
      const info = MOVE_INFO[m];
      say.innerHTML = `Copy me:<br><b>${info.name}</b>`;
      guide.update(info.face); pads[m].classList.add('teach'); note(m);
      // Up to 7 s, but moves on as soon as you've held a clear move for a moment.
      const vals = await collect(7000, (r) => r[m] - rest[m], {
        stopEarly: (v, t) => {
          if (t < 2000) return false;
          const best = Math.max(...v);
          const recent = v.slice(-20);
          return best > 0.12 && recent.length >= 20 && recent.every((x) => x > best * 0.6);
        },
      });
      pads[m].classList.remove('teach');
      peaks[m] = rest[m] + quantile(vals, 0.9);
      guide.update({});
      say.textContent = 'And relax';
      await sleep(1400);
    }
    cal = buildCalibration(rest, peaks);
    app.store.addCalibration('simon', { rest: cal.rest, peaks, moves: cal.moves });
    say.textContent = '';
  }

  // ---------- Showing and copying a run of moves ----------
  function drawSeq(seq, shown = 0, done = 0) {
    seqEl.innerHTML = seq.map((m, i) => {
      const info = MOVE_INFO[m];
      const cls = i < done ? 'done' : i < shown ? 'shown' : '';
      return `<span class="sq ${cls}" style="--pad:${info.colour}"></span>`;
    }).join('');
  }

  async function showSeq(seq) {
    mirror = false; showGuide(true); guide.update({});
    say.textContent = 'Watch';
    drawSeq(seq);
    await sleep(900);
    for (let i = 0; i < seq.length && alive; i++) {
      const m = seq[i];
      guide.update(MOVE_INFO[m].face); light(m, SHOW_MS); note(m); drawSeq(seq, i + 1);
      say.textContent = MOVE_INFO[m].name;
      await sleep(SHOW_MS);
      guide.update({});
      say.textContent = '';
      await sleep(GAP_MS);
    }
  }

  // Returns true if the whole run was copied.
  async function copySeq(seq) {
    showGuide(false); mirror = true; drawSeq(seq, 0);
    reader.reset('relax');
    say.textContent = 'Your turn';
    for (let i = 0; i < seq.length; i++) {
      const got = await nextMove(seq[i]);
      if (!alive) return false;
      light(got, 600); note(got);
      if (got !== seq[i]) {
        sfx.miss();
        say.textContent = 'Not quite';
        await sleep(1500);
        return false;
      }
      drawSeq(seq, 0, i + 1);
      if (i === 0) say.textContent = '';
    }
    return true;
  }

  async function celebrate(text) {
    party.innerHTML = celebration(text);
    party.hidden = false;
    sfx.yay();
    await sleep(2000);
    party.hidden = true; party.innerHTML = '';
  }

  // ---------- Demo (first time, and the ? button) ----------
  function showDemo() {
    demoOn = true;
    const box = $(el, '#demo'), dsay = $(el, '#dsay');
    box.hidden = false;
    const face = createCharacter('mascot'); face.el.classList.add('bd-teddy');
    $(el, '#dface').replaceChildren(face.el);
    const run = { done: false };
    const over = () => run.done || !alive;
    (async () => {
      while (!over()) {
        dsay.innerHTML = 'Watch the faces…';
        for (const m of ['smile', 'brows', 'lion']) {
          if (over()) return;
          face.update(MOVE_INFO[m].face); await sleep(1300); face.update({}); await sleep(600);
        }
        if (over()) return;
        dsay.innerHTML = '…then copy them back.<br>Relax after each one.';
        await sleep(3200);
      }
    })();
    return new Promise((resolve) => {
      $(el, '#dgo').onclick = () => {
        run.done = true; box.hidden = true; demoOn = false;
        app.store.saveProfile({ simonSeen: true });
        resolve();
      };
    });
  }
  $(el, '#help').onclick = () => { if (!demoOn) showDemo(); };

  // ---------- The game ----------
  (async () => {
    roundEl.textContent = '';
    if (!profile.simonSeen) await showDemo();
    else await waitTap(el, { float: true });
    if (!alive) return;
    await learn();
    if (!alive || !cal) return;
    for (const m of MOVES) pads[m].hidden = !cal.moves.includes(m);
    const left = MOVES.filter((m) => !cal.moves.includes(m));
    if (left.length && !cal.fallback) {
      say.innerHTML = `We'll leave out<br><b>${left.map((m) => MOVE_INFO[m].name).join(', ')}</b> today`;
      await sleep(2600);
    }
    reader = createReader(cal);
    let seq = [];
    for (let i = 0; i < startLength(level); i++) seq = extend(seq, cal.moves);
    let longest = 0, rounds = 0, tries = 0;
    while (alive) {
      roundEl.textContent = String(seq.length);
      await showSeq(seq);
      if (!alive) return;
      const ok = await copySeq(seq);
      if (!alive) return;
      rounds++;
      if (ok) {
        longest = seq.length; tries = 0;
        mirror = false;
        await celebrate(seq.length >= 3 ? `${seq.length} in a row!` : 'Well done!');
        if (seq.length >= MAX_LENGTH) break;
        seq = extend(seq, cal.moves);
      } else if (++tries >= TRIES) break;
      else { say.textContent = 'Watch again'; await sleep(1200); }
    }
    if (!alive) return;
    mirror = false;
    const summary = { longest, rounds, moves: cal.moves.length, level };
    const progress = recordGame('simon', summary);
    app.go('results', { game: 'simon', summary, progress });
  })();

  return () => { alive = false; unsub(); };
}
