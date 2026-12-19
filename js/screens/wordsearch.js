// Spoken Word Search, in the style of LinkedIn's Wend / NYT Strands (Fiona, 13 Dec).
// The theme's words snake through neighbouring letters; every letter belongs to exactly one word
// and a few squares may be blocked out. Players see only the theme and one slot per word
// showing its length, so they have to FIND a word before they say it.
// Speech-to-text listens; when it understands a word still on the board, that word's path is
// coloured in and its slot fills. What it heard is shown live.
// If speech can't work on this phone, tapping a letter reveals the word it belongs to.
// With { demo: true } a short teddy demo comes first.
import { h, $, sleep } from '../ui/dom.js';
import { recordGame, gameLevel } from '../progress.js';
import { createCharacter } from '../ui/character.js';
import { waitTap, demoMode } from '../ui/ready.js';
import { sfx } from '../ui/sound.js';
import { music } from '../ui/music.js';
import { makeWordSearch } from '../games/wordsearch-grid.js';
import { createListener, speechSupported, bestMatch } from '../engine/speech.js';

const COLORS = ['#3fa4ec', '#f2b400', '#8a6bef', '#3fae46', '#ef6aa0', '#16bfae', '#e0662c'];
const CELL = 60;

function gridSvg(grid, id = 'ws') {
  const n = grid.length;
  return `<svg viewBox="0 0 ${n * CELL} ${n * CELL}" class="ws-grid" id="${id}" aria-hidden="true">
    ${grid.map((row, r) => row.map((ch, c) => ch ? '' : `<rect x="${c * CELL + 4}" y="${r * CELL + 4}" width="${CELL - 8}" height="${CELL - 8}" rx="10" class="ws-block"/>`).join('')).join('')}
    <g class="ws-found"></g>
    <g class="ws-hint"></g>
    ${grid.map((row, r) => row.map((ch, c) => ch ? `<text x="${c * CELL + CELL / 2}" y="${r * CELL + CELL / 2 + 1}" data-r="${r}" data-c="${c}">${ch}</text>` : '').join('')).join('')}
  </svg>`;
}
// A thick rounded coloured snake through a word's letters, in order.
function snakePath(cells, color) {
  const pts = cells.map(([r, c]) => `${c * CELL + CELL / 2},${r * CELL + CELL / 2}`).join(' ');
  return `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="${CELL * 0.74}" stroke-linecap="round" stroke-linejoin="round" opacity=".6" class="ws-band"/>`;
}
const slotHtml = (p, i) => `<div class="ws-slot" data-i="${i}">${[...p.word].map(() => '<span></span>').join('')}</div>`;

export function wordsearch(app, { cal, demo = false }) {
  return demo ? wordsearchDemo(app, cal) : wordsearchGame(app, cal);
}

function wordsearchDemo(app, cal) {
  const grid = [['D', 'O', 'G', ''], ['C', 'O', 'W', 'C'], ['', 'H', 'E', 'A'], ['', '', 'N', 'T']];
  const CAT = [[1, 3], [2, 3], [3, 3]];
  const el = h(`
    <section class="screen center ws-demo">
      <h2 class="game-title">Word Search</h2>
      <div class="ws-demo-row"><div id="buddy"></div><div class="say-bubble" id="say">Find a word…</div></div>
      <div class="ws-demo-grid">${gridSvg(grid, 'demogrid')}</div>
      <div class="ws-slots"><div class="ws-slot" id="dslot"><span></span><span></span><span></span></div></div>
    </section>`);
  app.root.append(el);
  const buddy = createCharacter('player');
  buddy.el.classList.add('demo-buddy');
  $(el, '#buddy').replaceWith(buddy.el);
  const svg = $(el, '#demogrid'), say = $(el, '#say');
  let alive = true;
  const endDemo = demoMode(el);
  (async () => {
    for (let pass = 0; pass < 1 && alive; pass++) {
      svg.querySelector('.ws-found').innerHTML = '';
      svg.querySelectorAll('text').forEach((t) => t.classList.remove('lit', 'scan'));
      $(el, '#dslot').querySelectorAll('span').forEach((s) => (s.textContent = ''));
      $(el, '#dslot').classList.remove('done'); $(el, '#dslot').style.background = '';
      say.textContent = 'Find a word…'; buddy.update({ look: { x: 0.3, y: 0.6 } });
      await sleep(1600); if (!alive) return;
      for (const [r, c] of CAT) { svg.querySelector(`text[data-r="${r}"][data-c="${c}"]`).classList.add('scan'); await sleep(450); }
      say.textContent = 'Say it: "CAT!"'; buddy.update({ open: 0.6, smileL: 0.3, smileR: 0.3 });
      await sleep(900); if (!alive) return;
      buddy.update({ smileL: 1, smileR: 1 });
      svg.querySelector('.ws-found').innerHTML = snakePath(CAT, COLORS[0]);
      $(el, '#dslot').querySelectorAll('span').forEach((s, i) => (s.textContent = 'CAT'[i]));
      $(el, '#dslot').classList.add('done'); $(el, '#dslot').style.background = COLORS[0];
      svg.querySelectorAll('text.scan').forEach((t) => t.classList.replace('scan', 'lit'));
      sfx.pop();
      say.textContent = 'Found it!';
      await sleep(2600);
    }
    // Shown once in grey, then the game opens with its PLAY button.
    endDemo();
    if (alive) app.go('words', { cal });
  })();
  return () => { alive = false; };
}

function wordsearchGame(app, cal) {
  const level = gameLevel('words');
  const { grid, placed, theme } = makeWordSearch(level);
  const canSpeak = speechSupported();
  let tapMode = !canSpeak, gotStart = false, gotAnything = false, lastError = '';
  const el = h(`
    <section class="screen ws">
      <div class="ws-top"><span class="ws-theme">${theme.icon}</span><span class="ws-theme-name">${theme.name}</span></div>
      <div class="ws-wrap">${gridSvg(grid)}</div>
      <div class="ws-slots">${placed.map(slotHtml).join('')}</div>
      <div class="ws-heard" id="heard"><span class="ear">👂</span><span id="heardtext">${canSpeak ? 'Say a word you find' : 'Tap a word when you find it'}</span></div>
    </section>`);
  app.root.append(el);
  const svg = $(el, '#ws'), found = svg.querySelector('.ws-found'), hintG = svg.querySelector('.ws-hint');
  const heard = $(el, '#heard'), heardText = $(el, '#heardtext');
  const done = new Set();
  let alive = true, hints = 0, lastFind = performance.now();

  function markFound(i) {
    if (done.has(i)) return;
    done.add(i);
    const p = placed[i], color = COLORS[i % COLORS.length];
    found.insertAdjacentHTML('beforeend', snakePath(p.cells, color));
    p.cells.forEach(([r, c]) => svg.querySelector(`text[data-r="${r}"][data-c="${c}"]`).classList.add('lit'));
    const slot = el.querySelector(`.ws-slot[data-i="${i}"]`);
    slot.querySelectorAll('span').forEach((s, k) => (s.textContent = p.word[k]));
    slot.classList.add('done'); slot.style.background = color;
    hintG.innerHTML = '';
    listener.setPhrases(placed.filter((_, k) => !done.has(k)).map((q) => q.word));
    lastFind = performance.now();
    sfx.pop();
  }

  const listener = createListener({
    phrases: placed.map((p) => p.word),
    onResult(alts, isFinal) {
      const remaining = placed.map((p, i) => [p.word, i]).filter(([, i]) => !done.has(i));
      const m = bestMatch(alts, remaining.map(([w]) => w));
      gotAnything = true;
      heardText.textContent = `"${alts[0].trim()}"`;
      heard.classList.toggle('final', isFinal);
      if (m) {
        const i = remaining.find(([w]) => w === m.word)[1];
        markFound(i);
        heardText.textContent = `"${m.word.toLowerCase()}" ✔`;
        heard.classList.add('match');
        setTimeout(() => heard.classList.remove('match'), 1200);
      }
    },
    onState(state, detail) {
      if (state === 'listening' || state === 'audio') { heard.classList.add('listening'); gotStart = true; }
      if (state === 'error') {
        lastError = detail;
        if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported', 'start-failed'].includes(detail)) fallBack(detail);
      }
    },
  });
  // If speaking can't work on this phone, say so plainly and let people tap the words instead.
  function fallBack(why) {
    if (tapMode) return;
    tapMode = true;
    listener.stop();
    app.engine.resumeMic();
    el.classList.add('tap-mode');
    heard.classList.remove('listening');
    heardText.textContent = why === 'service-not-allowed'
      ? 'Speaking needs Dictation on (Settings › Keyboard). Tap a word you find'
      : 'Speaking isn\'t working here. Tap the words you find';
  }
  // Tap mode: tapping any letter reveals the word it belongs to.
  svg.addEventListener('click', (e) => {
    const t = e.target.closest('text'); if (!tapMode || !t) return;
    const r = +t.dataset.r, c = +t.dataset.c;
    const i = placed.findIndex((p) => p.cells.some(([a, b]) => a === r && b === c));
    if (i >= 0) markFound(i);
  });

  (async () => {
    music.stopNow();
    // Speech recognition needs the microphone to itself on many phones: free ours first.
    if (canSpeak) app.engine.pauseMic();
    await waitTap(el, { float: true, onTap: () => { if (canSpeak && !listener.start()) fallBack('start-failed'); } });
    if (!alive) return;
    if (canSpeak) heardText.textContent = 'Listening… say a word you find';
    // Listening never started? Speech isn't really available here: switch to tapping.
    setTimeout(() => { if (alive && !gotStart && !tapMode) fallBack(lastError || 'no-start'); }, 8000);
    // Started, but nothing understood after 45 s: keep listening and also allow tapping.
    setTimeout(() => {
      if (alive && !gotAnything && !tapMode) { tapMode = true; el.classList.add('tap-mode'); heardText.textContent = 'Not hearing you? You can also tap a word'; }
    }, 45000);
    // Gentle hint: after 40 s without finding a word, the first letter of one glows.
    while (alive && done.size < placed.length) {
      await sleep(500);
      if (performance.now() - lastFind > 40000 && !hintG.innerHTML) {
        const i = placed.findIndex((_, k) => !done.has(k));
        const [r, c] = placed[i].cells[0];
        hintG.innerHTML = `<circle cx="${c * CELL + CELL / 2}" cy="${r * CELL + CELL / 2}" r="${CELL * 0.42}" class="ws-hintdot"/>`;
        hints++;
      }
    }
    listener.stop();
    app.engine.resumeMic();
    if (!alive) return;
    sfx.yay();
    await sleep(1800);
    const summary = { words: done.size, total: placed.length, hints, level, theme: theme.name };
    const progress = recordGame('words', summary);
    app.go('results', { game: 'words', summary, progress });
  })();

  return () => { alive = false; listener.stop(); app.engine.resumeMic(); };
}
