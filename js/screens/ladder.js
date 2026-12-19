// Spoken Word Ladder (Lewis Carroll's "Doublets"), Fiona 13 Dec.
// Turn the top word into the bottom word by changing ONE letter at a time; every step must be
// a real word. Say each new word out loud: speech-to-text listens, and when it hears a word that
// is one letter away from the current one, it goes on the ladder.
// Hands-free after the one start tap: 3 ladders a session, moving on by themselves.
// Hints after a while: the letter to change glows, later the next word shows faintly.
// If speech can't work on this phone, three word buttons appear to tap instead.
import { h, $, sleep } from '../ui/dom.js';
import { recordGame, gameLevel } from '../progress.js';
import { createCharacter } from '../ui/character.js';
import { waitTap, demoMode } from '../ui/ready.js';
import { sfx } from '../ui/sound.js';
import { music } from '../ui/music.js';
import { makeLadder, allNeighbours, isWord, isCommon, oneLetterApart, nextStep } from '../games/ladder-words.js';
import { createListener, speechSupported, bestMatch } from '../engine/speech.js';

const LADDERS = 3;
const row = (word, cls = '', changed = -1) =>
  `<div class="lad-row ${cls}">${[...word].map((ch, i) => `<span class="${i === changed ? 'chg' : ''}">${ch.trim()}</span>`).join('')}</div>`;
// Recognisers sometimes write short words as numbers or symbols.
const SPOKEN = { 'π': ' pie ', '1': ' one ', '2': ' two ', '4': ' four ', '5': ' five ', '6': ' six ', '8': ' eight ', '9': ' nine ', '10': ' ten ' };
const spoken = (t) => t.replace(/π|10|[1245689]/g, (m) => SPOKEN[m]);
const changedAt = (a, b) => [...a].findIndex((c, i) => c !== b[i]);

export function ladder(app, { cal, demo = false }) {
  return demo ? ladderDemo(app, cal) : ladderGame(app, cal);
}

function ladderDemo(app, cal) {
  const steps = ['CAT', 'COT', 'DOT', 'DOG'];
  const el = h(`
    <section class="screen center lad-demo">
      <h2 class="game-title">Word Ladder</h2>
      <div class="ws-demo-row"><div id="buddy"></div><div class="say-bubble" id="say">One letter at a time…</div></div>
      <div class="lad-board" id="board"></div>
    </section>`);
  app.root.append(el);
  const buddy = createCharacter('player');
  buddy.el.classList.add('demo-buddy');
  $(el, '#buddy').replaceWith(buddy.el);
  const board = $(el, '#board'), say = $(el, '#say');
  let alive = true;
  const endDemo = demoMode(el);
  (async () => {
    for (let pass = 0; pass < 1 && alive; pass++) {
      board.innerHTML = row('CAT', 'start') + row('   ', 'rung now') + row('   ', 'rung') + row('DOG', 'target');
      say.textContent = 'CAT to DOG, one letter at a time'; buddy.update({ look: { x: 0, y: 0.6 }, open: 0, smileL: 0.3, smileR: 0.3 });
      await sleep(2600); if (!alive) return;
      for (let k = 1; k < steps.length; k++) {
        const w = steps[k], ch = changedAt(steps[k - 1], w);
        say.textContent = `"${w}!"`; buddy.update({ open: 0.6, smileL: 0.4, smileR: 0.4 });
        await sleep(800); if (!alive) return;
        buddy.update({ open: 0, smileL: 1, smileR: 1 });
        const rows = board.querySelectorAll('.lad-row');
        if (k < steps.length - 1) {
          rows[k].outerHTML = row(w, 'said', ch);
          board.querySelectorAll('.lad-row')[k + 1].classList.add('now');
        } else rows[k].outerHTML = row(w, 'target said', ch);
        sfx.pop();
        await sleep(1500); if (!alive) return;
      }
      say.textContent = 'Done!'; sfx.yay();
      await sleep(2600);
    }
    // Shown once in grey, then the game opens with its PLAY button.
    endDemo();
    if (alive) app.go('ladder', { cal });
  })();
  return () => { alive = false; };
}

function ladderGame(app, cal) {
  const level = gameLevel('ladder');
  const canSpeak = speechSupported();
  let tapMode = !canSpeak, gotStart = false, gotAnything = false, lastError = '', usedUtterance = false;
  const el = h(`
    <section class="screen lad">
      <div class="lad-top"><span class="lad-icon">🪜</span><div class="counter" id="count">1/${LADDERS}</div></div>
      <div class="lad-board" id="board"></div>
      <div class="lad-choices" id="choices"></div>
      <button class="lad-skip" id="skip" hidden aria-label="Skip this word">⏭</button>
      <div class="ws-heard" id="heard"><span class="ear">👂</span><span id="heardtext">${canSpeak ? 'Say the next word' : 'Tap the next word'}</span></div>
    </section>`);
  app.root.append(el);
  const board = $(el, '#board'), choices = $(el, '#choices'), heard = $(el, '#heard'), heardText = $(el, '#heardtext'), count = $(el, '#count');
  let alive = true, hints = 0, solved = 0, said = 0;
  let puzzle = null, path = [], lastStep = 0, hintLevel = 0, waiting = null, skips = 0;
  const skipped = new Set();   // path indexes that were skipped, not said
  // Skip (Fiona, 13 Dec): if the phone just won't hear a word, a tap fills in the next rung so you
  // still finish the ladder. It counts as a skip; a week without skips earns a badge.
  const skipBtn = $(el, '#skip');
  skipBtn.onclick = () => {
    if (!puzzle || current() === puzzle.target) return;
    const nx = nextStep(current(), puzzle.dist);
    if (!nx) return;
    skips++; skipped.add(path.length);
    accept(nx);
  };
  const used = [];

  const current = () => path[path.length - 1];
  function draw() {
    const left = Math.max(0, puzzle.dist.get(current()) - 1);
    const done = current() === puzzle.target;
    let html = row(path[0], 'start');
    for (let k = 1; k < path.length; k++) {
      const isTarget = path[k] === puzzle.target;
      html += row(path[k], (isTarget ? 'target said' : 'said') + (skipped.has(k) ? ' skipped' : ''), changedAt(path[k - 1], path[k]));
    }
    if (!done) {
      for (let k = 0; k < left; k++) html += row(' '.repeat(puzzle.target.length), k === 0 ? 'rung now' : 'rung');
      html += row(puzzle.target, left === 0 ? 'target now' : 'target');
    }
    board.innerHTML = html;
    if (!done && hintLevel) showHint();
    drawChoices();
  }
  function showHint() {
    const nx = nextStep(current(), puzzle.dist);
    if (!nx) return;
    const i = changedAt(current(), nx);
    const rows = board.querySelectorAll('.lad-row');
    const curRow = rows[path.length - 1];
    curRow.children[i].classList.add('hint');
    if (hintLevel >= 2 && nx !== puzzle.target) {
      const next = board.querySelector('.lad-row.now');
      if (next) [...nx].forEach((ch, k) => (next.children[k].textContent = ch));
      next && next.classList.add('ghost');
    }
  }
  function drawChoices() {
    if (!tapMode || current() === puzzle.target) { choices.innerHTML = ''; return; }
    const good = nextStep(current(), puzzle.dist);
    const others = allNeighbours(current()).filter(isCommon).filter((w) => w !== good && puzzle.dist.get(w) >= puzzle.dist.get(current()));
    const opts = [good, ...others.sort(() => Math.random() - 0.5).slice(0, 2)].sort(() => Math.random() - 0.5);
    choices.innerHTML = opts.map((w) => `<button class="lad-choice" data-w="${w}">${w}</button>`).join('');
    choices.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      if (b.dataset.w === good) accept(good);
      else { b.classList.add('nope'); sfx.miss(); setTimeout(() => b.classList.remove('nope'), 500); }
    }));
  }

  // Phrase hints for the recogniser: the everyday words one letter away from here.
  const hintWords = () => allNeighbours(current()).filter(isCommon).concat(allNeighbours(current()).filter((x) => !isCommon(x))).slice(0, 40);
  function accept(w) {
    path.push(w); said++;
    listener.setPhrases(hintWords());
    lastStep = performance.now(); hintLevel = 0; if (w === puzzle.target) skipBtn.hidden = true; // once shown, skip stays for the rest of this ladder
    sfx.pop();
    draw();
    if (w === puzzle.target && waiting) { const r = waiting; waiting = null; r(); }
  }
  function flash(text, cls) {
    heardText.textContent = text;
    heard.classList.add(cls);
    setTimeout(() => heard.classList.remove(cls), 1200);
  }

  const listener = createListener({
    onResult(alts, isFinal) {
      if (!puzzle || current() === puzzle.target) return;
      gotAnything = true;
      heardText.textContent = `"${alts[0].trim()}"`;
      heard.classList.toggle('final', isFinal);
      // Only the recogniser's FINAL answer counts, and only one word per thing said: half-heard
      // guesses on the way used to add extra rungs Fiona never said (13 Dec).
      if (!isFinal || usedUtterance) return;
      // Any real word one letter away counts. Exact words first, then sound-alikes
      // ("pi" = PIE), first among all real words, then among everyday ones if that was a tie.
      alts = alts.map(spoken);
      const cand = allNeighbours(current());
      const toks = alts.flatMap((a) => a.toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/)).filter(Boolean);
      const first = alts[0].toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(Boolean);
      // The best guess first; then the target if any guess was it; then any other exact word.
      let w = first.find((t) => cand.includes(t))
        || (cand.includes(puzzle.target) && toks.includes(puzzle.target) ? puzzle.target : null)
        || toks.find((t) => cand.includes(t));
      if (!w) { const m = bestMatch(alts, cand, { min: 0.75 }) || bestMatch(alts, cand.filter(isCommon), { min: 0.75 }); if (m) w = m.word; }
      if (w) { usedUtterance = true; accept(w); flash(`"${w.toLowerCase()}" ✔`, 'match'); return; }
      // A real word but not one letter away: a gentle nudge.
      const real = isFinal && toks.find((t) => t.length === current().length && isWord(t) && t !== current() && !oneLetterApart(t, current()));
      if (real) heardText.textContent = `"${real.toLowerCase()}": change just one letter`;
    },
    onState(state, detail) {
      if (state === 'listening') usedUtterance = false; // a fresh listen: ready for the next word
      if (state === 'listening' || state === 'audio') { heard.classList.add('listening'); gotStart = true; }
      if (state === 'error') {
        lastError = detail;
        if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported', 'start-failed'].includes(detail)) fallBack(detail);
      }
    },
  });
  function fallBack(why) {
    if (tapMode) return;
    tapMode = true;
    listener.stop();
    app.engine.resumeMic();
    heard.classList.remove('listening');
    heardText.textContent = why === 'service-not-allowed'
      ? 'Speaking needs Dictation on (Settings › Keyboard). Tap the next word for now'
      : 'Speaking isn\'t working here. Tap the next word';
    if (puzzle) drawChoices();
  }

  function newLadder() {
    puzzle = makeLadder(level, used);
    used.push(puzzle.start, puzzle.target);
    path = [puzzle.start]; hintLevel = 0; lastStep = performance.now(); skipped.clear(); skipBtn.hidden = true;
    listener.setPhrases(hintWords());
    draw();
  }

  (async () => {
    music.stopNow();
    newLadder();
    if (canSpeak) app.engine.pauseMic();
    await waitTap(el, { float: true, onTap: () => { if (canSpeak && !listener.start()) fallBack('start-failed'); } });
    if (!alive) return;
    lastStep = performance.now();
    if (canSpeak) heardText.textContent = 'Listening… say the next word';
    setTimeout(() => { if (alive && !gotStart && !tapMode) fallBack(lastError || 'no-start'); }, 8000);
    setTimeout(() => {
      if (alive && !gotAnything && !tapMode) { tapMode = true; drawChoices(); heardText.textContent = 'Not hearing you? You can also tap the next word'; }
    }, 45000);
    for (let n = 0; n < LADDERS && alive; n++) {
      if (n > 0) newLadder();
      count.textContent = `${n + 1}/${LADDERS}`;
      await new Promise((resolve) => {
        waiting = resolve;
        const tick = setInterval(() => {
          if (!alive) { clearInterval(tick); resolve(); return; }
          if (!waiting) { clearInterval(tick); return; }
          const wait = performance.now() - lastStep;
          if ((hintLevel === 0 && wait > 25000) || (hintLevel === 1 && wait > 45000)) { hintLevel++; hints++; draw(); }
          if (wait > 35000 && skipBtn.hidden) skipBtn.hidden = false;
        }, 500);
      });
      if (!alive) return;
      solved++;
      sfx.yay();
      board.classList.add('won');
      await sleep(2600);
      board.classList.remove('won');
    }
    listener.stop();
    app.engine.resumeMic();
    if (!alive) return;
    const summary = { solved, total: LADDERS, hints, said, skips, level };
    const progress = recordGame('ladder', summary);
    app.go('results', { game: 'ladder', summary, progress });
  })();

  return () => { alive = false; if (waiting) { const r = waiting; waiting = null; r(); } listener.stop(); app.engine.resumeMic(); };
}
