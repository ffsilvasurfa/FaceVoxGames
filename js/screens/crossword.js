// Spoken mini Crossword (Fiona, 16 Dec). A small 5x5 grid of everyday words (4+ letters).
// The game shows one clue at a time, big, and highlights its squares. Say the whole answer
// out loud (no spelling): speech-to-text listens and fills it in. Any other answer you know
// counts too, whenever you say it. Hands-free after the one start tap:
// - a right answer fills in, then after a gentle pause the next clue comes up by itself;
// - say "next" (or "pass") to go to another clue; stuck clues come back later;
// - hints after a while: a letter appears (25 s), then another (45 s); after 70 s the game
//   gently moves on to another clue.
// - two buttons are always there (Fiona, 21 Dec): ⏩ goes to the next clue WITHOUT giving the
//   answer, and ❓ fills in one blank letter. Once every letter is filled, ❓ accepts the word for
//   when the phone just won't hear it (that counts as "shown", like Word Ladder's skips).
// When a word is already filled in by its crossings, it still asks you to say it: easy reading
// aloud is good practice too. If speech can't work here, three word buttons appear to tap instead.
// Puzzles live as data in js/games/crosswords.js: one a day, going round the list.
import { h, $, sleep } from '../ui/dom.js';
import { recordGame } from '../progress.js';
import { waitTap } from '../ui/ready.js';
import { sfx } from '../ui/sound.js';
import { music } from '../ui/music.js';
import { todaysCrossword } from '../games/crosswords.js';
import { createListener, speechSupported, bestMatch } from '../engine/speech.js';

const HINT1 = 25000, HINT2 = 45000, MOVE_ON = 70000;
const NEXT_WORDS = ['next', 'pass', 'skip', 'another', 'next one', 'next clue'];
// Everyday words to offer as wrong choices in tap mode.
const DECOYS = {
  4: ['LAMP', 'BOAT', 'MILK', 'ROAD', 'SHOE', 'BELL', 'COAT', 'DOOR', 'FISH', 'GOLD', 'NEST', 'SOAP'],
  5: ['TABLE', 'CHAIR', 'BREAD', 'RIVER', 'PLANT', 'HOUSE', 'TRAIN', 'CLOUD', 'STONE', 'APPLE', 'MONEY', 'TOWEL'],
};
const ARROW = { across: '➡', down: '⬇' };

export function crossword(app, { cal }) {
  const puz = todaysCrossword();
  const E = puz.entries;
  // Alternate across and down, so crossing letters help as you go.
  const acr = E.filter((e) => e.dir === 'across'), dwn = E.filter((e) => e.dir === 'down');
  const order = [];
  for (let i = 0; i < Math.max(acr.length, dwn.length); i++) { if (acr[i]) order.push(acr[i]); if (dwn[i]) order.push(dwn[i]); }

  const canSpeak = speechSupported();
  let tapMode = !canSpeak, gotStart = false, gotAnything = false, lastError = '', usedUtterance = false;
  const el = h(`
    <section class="screen xw">
      <div class="xw-top"><span class="lad-icon">✏️</span><div class="counter" id="count">0/${E.length}</div></div>
      <div class="xw-grid" id="grid" style="--cols:${puz.C};--rows:${puz.R}"></div>
      <div class="xw-clue" id="clue"><span class="xw-num" id="cnum"></span><span class="xw-text" id="ctext"></span></div>
      <div class="lad-choices" id="choices"></div>
      <div class="xw-btns">
        <button class="xw-btn" id="next" aria-label="Next clue">⏩</button>
        <button class="xw-btn" id="letter" aria-label="Fill in a letter">❓</button>
      </div>
      <div class="ws-heard" id="heard"><span class="ear">👂</span><span id="heardtext">${canSpeak ? 'Say the answer' : 'Tap the answer'}</span></div>
    </section>`);
  app.root.append(el);
  const grid = $(el, '#grid'), clueBox = $(el, '#clue'), cnum = $(el, '#cnum'), ctext = $(el, '#ctext');
  const choices = $(el, '#choices'), heard = $(el, '#heard'), heardText = $(el, '#heardtext'), count = $(el, '#count');
  const nextBtn = $(el, '#next'), letterBtn = $(el, '#letter');

  // Grid state: letter shown in each square, and how it got there.
  const letter = Array.from({ length: puz.R }, () => Array(puz.C).fill(''));
  const how = Array.from({ length: puz.R }, () => Array(puz.C).fill(''));   // 'said' | 'shown' | 'hint'
  const solved = new Set(), shown = new Set();
  let focus = null, focusSince = 0, hintLevel = new Map(), busy = false, alive = true, hints = 0;
  let done = null; // resolves when the whole grid is said

  const cells = [];
  for (let r = 0; r < puz.R; r++) for (let c = 0; c < puz.C; c++) {
    const block = puz.rows[r][c] === '#';
    const d = document.createElement('div');
    d.className = 'xw-cell' + (block ? ' block' : '');
    if (!block) d.innerHTML = `${puz.numbers[r][c] ? `<span class="xw-n">${puz.numbers[r][c]}</span>` : ''}<span class="xw-l"></span>`;
    grid.append(d); cells.push(d);
  }
  const cellEl = (r, c) => cells[r * puz.C + c];

  function draw() {
    const inFocus = new Set(focus ? focus.cells.map(([r, c]) => r * puz.C + c) : []);
    for (let r = 0; r < puz.R; r++) for (let c = 0; c < puz.C; c++) {
      if (puz.rows[r][c] === '#') continue;
      const d = cellEl(r, c);
      d.querySelector('.xw-l').textContent = letter[r][c];
      d.classList.toggle('focus', inFocus.has(r * puz.C + c));
      d.classList.toggle('said', how[r][c] === 'said');
      d.classList.toggle('shown', how[r][c] === 'shown');
      d.classList.toggle('hint', how[r][c] === 'hint');
    }
    count.textContent = `${solved.size}/${E.length}`;
    if (focus) {
      cnum.textContent = `${focus.num} ${ARROW[focus.dir]}`;
      ctext.textContent = focus.clue;
      const full = focus.cells.every(([r, c]) => letter[r][c] && how[r][c] !== 'hint');
      clueBox.classList.toggle('full', full);
    }
    drawChoices();
  }

  function fill(entry, kind) {
    entry.cells.forEach(([r, c], i) => {
      letter[r][c] = entry.answer[i];
      // A letter already said stays green; a shown answer only greys the squares it adds.
      if (how[r][c] !== 'said') how[r][c] = kind;
      if (kind === 'said') how[r][c] = 'said';
    });
  }

  function nextUnsolved(after) {
    const i0 = after ? order.indexOf(after) : -1;
    for (let k = 1; k <= order.length; k++) {
      const e = order[(i0 + k) % order.length];
      if (!solved.has(e.key) && e !== after) return e;
    }
    return solved.has(after && after.key) ? null : after;
  }

  function setFocus(e) {
    focus = e; focusSince = performance.now();
    clueBox.classList.remove('pop'); void clueBox.offsetWidth; clueBox.classList.add('pop');
    const full = e && e.cells.every(([r, c]) => letter[r][c] && how[r][c] !== 'hint');
    if (!tapMode) heardText.textContent = full ? 'Say it out loud' : 'Say the answer';
    listener.setPhrases(E.filter((x) => !solved.has(x.key)).map((x) => x.answer));
    draw();
  }

  async function solve(entry, kind) {
    if (busy || solved.has(entry.key)) return;
    busy = true;
    solved.add(entry.key);
    if (kind === 'shown') shown.add(entry.key);
    fill(entry, kind);
    // Any other word that's now complete AND was already said stays solved; others still need saying.
    const wasFocus = focus === entry;
    if (kind === 'said') sfx.pop();
    draw();
    entry.cells.forEach(([r, c]) => { const d = cellEl(r, c); d.classList.remove('flash'); void d.offsetWidth; d.classList.add('flash'); });
    if (solved.size === E.length) { focus = null; draw(); busy = false; if (done) done(); return; }
    // A gentle pause, then the next clue (only if the one on screen was the one solved).
    await sleep(1600);
    busy = false;
    if (!alive) return;
    if (wasFocus || solved.has(focus.key)) setFocus(nextUnsolved(entry));
    else draw();
  }

  function moveOn(note) {
    if (busy || !focus) return;
    const nx = nextUnsolved(focus);
    if (!nx || nx === focus) return;
    if (note) heardText.textContent = note;
    setFocus(nx);
  }

  function giveHint(auto = true) {
    const lv = (hintLevel.get(focus.key) || 0) + 1;
    if (auto) hintLevel.set(focus.key, lv);
    // Timed hints: the first letter not yet known, then one from the middle. ❓ fills the next blank.
    const unknown = focus.cells.filter(([r, c]) => !letter[r][c]);
    if (!unknown.length) return false;
    const pick = auto && lv !== 1 ? unknown[Math.floor(unknown.length / 2)] : unknown[0];
    const i = focus.cells.indexOf(pick);
    letter[pick[0]][pick[1]] = focus.answer[i]; how[pick[0]][pick[1]] = 'hint';
    hints++;
    if (!tapMode && focus.cells.every(([r, c]) => letter[r][c])) heardText.textContent = 'Say it out loud';
    draw();
    return true;
  }

  // ⏩ another clue (this one comes back later); ❓ one more letter, and when the word is full, take it.
  nextBtn.onclick = () => { if (focus && !busy) { sfx.pop(); moveOn(); } };
  letterBtn.onclick = () => {
    if (!focus || busy) return;
    if (!giveHint(false)) solve(focus, 'shown');
  };

  function drawChoices() {
    if (!tapMode || !focus || solved.has(focus.key)) { choices.innerHTML = ''; return; }
    if (choices.dataset.for === focus.key) return;
    choices.dataset.for = focus.key;
    const len = focus.answer.length;
    const others = E.filter((x) => x !== focus && x.answer.length === len && !solved.has(x.key)).map((x) => x.answer)
      .concat((DECOYS[len] || []).slice().sort(() => Math.random() - 0.5));
    const opts = [focus.answer, ...[...new Set(others)].filter((w) => w !== focus.answer).slice(0, 2)].sort(() => Math.random() - 0.5);
    choices.innerHTML = opts.map((w) => `<button class="lad-choice" data-w="${w}">${w}</button>`).join('');
    choices.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      if (b.dataset.w === focus.answer) { choices.dataset.for = ''; solve(focus, 'said'); }
      else { b.classList.add('nope'); sfx.miss(); setTimeout(() => b.classList.remove('nope'), 500); }
    }));
  }

  function flash(text, cls) {
    heardText.textContent = text;
    heard.classList.add(cls);
    setTimeout(() => heard.classList.remove(cls), 1200);
  }

  const norm = (t) => t.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
  const listener = createListener({
    onResult(alts, isFinal) {
      if (!focus || busy) return;
      gotAnything = true;
      heardText.textContent = `"${alts[0].trim()}"`;
      heard.classList.toggle('final', isFinal);
      // Only the recogniser's FINAL answer counts, one answer per thing said.
      if (!isFinal || usedUtterance) return;
      const open = E.filter((x) => !solved.has(x.key));
      const first = alts[0].toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(Boolean);
      const toks = alts.flatMap((a) => a.toUpperCase().replace(/[^A-Z ]/g, ' ').split(/\s+/)).filter(Boolean);
      // The clue on screen first (generous), then any other answer still to find (stricter).
      let hit = (first.includes(focus.answer) || toks.includes(focus.answer)) ? focus
        : open.find((x) => first.includes(x.answer)) || open.find((x) => toks.includes(x.answer));
      if (!hit) { const m = bestMatch(alts, [focus.answer], { min: 0.7 }); if (m) hit = focus; }
      if (!hit) {
        const others = open.filter((x) => x !== focus);
        const m = others.length && bestMatch(alts, others.map((x) => x.answer), { min: 0.8 });
        if (m) hit = others.find((x) => x.answer === m.word);
      }
      if (hit) { usedUtterance = true; flash(`"${hit.answer.toLowerCase()}" ✔`, 'match'); solve(hit, 'said'); return; }
      if (alts.some((a) => NEXT_WORDS.includes(norm(a)))) { usedUtterance = true; moveOn(); }
    },
    onState(state, detail) {
      if (state === 'listening') usedUtterance = false;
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
      ? 'Speaking needs Dictation on (Settings › Keyboard). Tap the answer for now'
      : 'Speaking isn\'t working here. Tap the answer';
    drawChoices();
  }

  let tick = null;
  (async () => {
    music.stopNow();
    setFocus(order[0]);
    if (canSpeak) app.engine.pauseMic();
    await waitTap(el, { float: true, onTap: () => { if (canSpeak && !listener.start()) fallBack('start-failed'); } });
    if (!alive) return;
    focusSince = performance.now();
    if (canSpeak) heardText.textContent = 'Listening… say the answer';
    setTimeout(() => { if (alive && !gotStart && !tapMode) fallBack(lastError || 'no-start'); }, 8000);
    setTimeout(() => {
      if (alive && !gotAnything && !tapMode) { tapMode = true; drawChoices(); heardText.textContent = 'Not hearing you? You can also tap the answer'; }
    }, 45000);
    tick = setInterval(() => {
      if (!alive || !focus || busy) return;
      const wait = performance.now() - focusSince, lv = hintLevel.get(focus.key) || 0;
      if ((lv === 0 && wait > HINT1) || (lv === 1 && wait > HINT2)) giveHint();
      if (wait > MOVE_ON) moveOn('Let\'s try another. That one comes back later');
    }, 500);
    await new Promise((r) => { done = r; });
    clearInterval(tick);
    listener.stop();
    app.engine.resumeMic();
    if (!alive) return;
    clueBox.classList.add('hidden-clue');
    el.querySelector('.xw-btns').style.visibility = 'hidden';
    heardText.textContent = 'All done!';
    sfx.yay();
    grid.classList.add('won');
    await sleep(2800);
    if (!alive) return;
    const summary = { said: E.length - shown.size, total: E.length, shown: shown.size, hints, puzzle: puz.id };
    const progress = recordGame('crossword', summary);
    app.go('results', { game: 'crossword', summary, progress });
  })();

  return () => { alive = false; clearInterval(tick); if (done) done(); listener.stop(); app.engine.resumeMic(); };
}
