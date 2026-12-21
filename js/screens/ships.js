// Sea Snaps (was spoken Battleships). Fiona, 21 Dec: no opponent, no waiting. You're an underwater
// photographer: find the sea creatures hidden in the grid and take a snapshot of each one.
// Some come in groups that stay together: a crab is alone, turtles come in pairs, dolphins in 3s.
// The score is how many tries it took, with your best to beat.
// Say a square out loud: a column WORD and a row number, e.g. "cooker 7" (or "7 cooker").
// Letters (A, B, C...) are hard for speech-to-text, so the columns are words Fiona chose:
// apple, button, cooker, doormat, eggplant, finger, goblin, hangman.
// Gentle confirm: what was heard is shown on the board for a moment, then looked at. Saying a
// different square changes the aim; "no" cancels it. Half a reference ("cooker…") is remembered
// until the other half comes. Hands-free after the one start tap; never rushed.
// If speech can't work here, tap a square to aim instead.
import { h, $, sleep } from '../ui/dom.js';
import { recordGame, gameLevel } from '../progress.js';
import { store } from '../store.js';
import { waitTap, demoMode } from '../ui/ready.js';
import { sfx, tone, noise, wakeSound } from '../ui/sound.js';
import { music } from '../ui/music.js';
import { createListener, speechSupported } from '../engine/speech.js';
import { COLUMNS, CREATURES, setup, makeSea, parseRef } from '../games/ships-logic.js';

const C = 60;                 // cell size in SVG units
const HEAD = C * 1.2;         // column header height (icon + word)
const SIDE = C * 0.75;        // row number column width
const CONFIRM_MS = 2600;      // time a heard square shows before you look there
const ref = (col, row) => `${COLUMNS[col].icon} ${cap(COLUMNS[col].word)} ${row + 1}`;
const cap = (w) => w[0].toUpperCase() + w.slice(1);

const sounds = {
  dive: () => noise({ dur: 0.35, from: 900, to: 300, vol: 0.08, q: 0.7 }),
  bubbles: () => { for (let i = 0; i < 4; i++) tone({ freq: 500 + Math.random() * 500, to: 900 + Math.random() * 600, dur: 0.07, vol: 0.08, delay: i * 0.08 }); },
  spot: () => { tone({ freq: 660, to: 990, dur: 0.18, type: 'triangle', vol: 0.2 }); tone({ freq: 1320, dur: 0.16, type: 'sine', vol: 0.08, delay: 0.12 }); },
  // A camera: shutter click-clack, then the flash whine.
  snap: () => { noise({ dur: 0.05, from: 3000, to: 5000, vol: 0.35, q: 0.6 }); noise({ dur: 0.06, from: 2000, to: 3500, vol: 0.3, q: 0.6, delay: 0.09 }); tone({ freq: 2400, to: 4200, dur: 0.3, vol: 0.03, delay: 0.15 }); },
};

// Your best (fewest tries) on a sea this size with these creatures.
const bestTries = (level, size) => {
  const t = store.sessions().filter((s) => s.type === 'ships' && s.tries && s.size === size && s.level === level).map((s) => s.tries);
  return t.length ? Math.min(...t) : 0;
};
// The board as SVG: word columns along the top, numbers down the side.
function boardSvg(n, id) {
  const W = SIDE + n * C, H = HEAD + n * C;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="sh-board" id="${id}">`;
  for (let c = 0; c < n; c++) {
    const x = SIDE + c * C + C / 2, w = COLUMNS[c].word;
    s += `<g class="sh-col" data-c="${c}"><rect x="${SIDE + c * C + 2}" y="2" width="${C - 4}" height="${HEAD - 4}" rx="10"/>
      <text class="sh-icon" x="${x}" y="${HEAD * 0.4}">${COLUMNS[c].icon}</text>
      <text class="sh-word" x="${x}" y="${HEAD * 0.84}" ${w.length > 6 ? `textLength="${C - 8}" lengthAdjust="spacingAndGlyphs"` : ''}>${w}</text></g>`;
  }
  for (let r = 0; r < n; r++) {
    s += `<g class="sh-rownum" data-r="${r}"><rect x="2" y="${HEAD + r * C + 2}" width="${SIDE - 4}" height="${C - 4}" rx="10"/>
      <text x="${SIDE / 2}" y="${HEAD + r * C + C / 2 + 1}">${r + 1}</text></g>`;
  }
  s += `<g class="sh-cells">`;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++)
    s += `<rect class="sh-cell" data-r="${r}" data-c="${c}" x="${SIDE + c * C + 2}" y="${HEAD + r * C + 2}" width="${C - 4}" height="${C - 4}" rx="8"/>`;
  s += `</g><g class="sh-ships"></g><g class="sh-marks"></g><g class="sh-aim"></g></svg>`;
  return s;
}
const cx = (c) => SIDE + c * C + C / 2, cy = (r) => HEAD + r * C + C / 2;
// A found creature: a sandy patch over its squares, a photo frame round it, the creature big in the middle.
// A found group: each square shows its creature on sand, with a photo frame round the group.
function foundShape(f) {
  const rs = f.cells.map(([r]) => r), cs = f.cells.map(([, c]) => c);
  const r0 = Math.min(...rs), r1 = Math.max(...rs), c0 = Math.min(...cs), c1 = Math.max(...cs);
  const x = SIDE + c0 * C + 3, y = HEAD + r0 * C + 3, w = (c1 - c0 + 1) * C - 6, hh = (r1 - r0 + 1) * C - 6;
  const box = (r1 - r0 + 1) * (c1 - c0 + 1) === f.len;          // a straight line or a square, not an L
  return `<g class="sh-found">
    ${f.cells.map(([r, c]) => `<rect class="sand" x="${SIDE + c * C + 2}" y="${HEAD + r * C + 2}" width="${C - 4}" height="${C - 4}" rx="8"/><text x="${cx(c)}" y="${cy(r) + 2}">${f.icon}</text>`).join('')}
    ${box ? `<rect class="frame" x="${x}" y="${y}" width="${w}" height="${hh}" rx="6"/>` : ''}</g>`;
}
// Empty sea: a few bubbles. Part of something: its icon, small, so you know what you've found.
const emptyMark = (r, c) => `<g class="sh-empty"><circle cx="${cx(c) - 7}" cy="${cy(r) + 6}" r="${C * 0.13}"/><circle cx="${cx(c) + 9}" cy="${cy(r) - 4}" r="${C * 0.09}"/><circle cx="${cx(c) - 2}" cy="${cy(r) - 13}" r="${C * 0.06}"/></g>`;
const partMark = (r, c, icon) => `<g class="sh-part"><rect x="${SIDE + c * C + 2}" y="${HEAD + r * C + 2}" width="${C - 4}" height="${C - 4}" rx="8"/><text x="${cx(c)}" y="${cy(r) + 2}">${icon}</text></g>`;

// `last` is the square just looked at: only that one pops in.
function paint(svg, sea, last = '') {
  let m = '';
  const fresh = (html) => html.replace('<g class="', '<g class="new ');
  sea.looks.forEach((v, k) => {
    const [r, c] = k.split(',').map(Number);
    let g = '';
    if (v === 'empty') g = emptyMark(r, c);
    else { const f = sea.findAt(r, c); if (f.hits < f.len) g = partMark(r, c, f.icon); }
    m += k === last ? fresh(g) : g;
  });
  sea.finds.filter((f) => f.hits === f.len).forEach((f) => {
    const g = foundShape(f);
    m += f.cells.some(([r, c]) => `${r},${c}` === last) ? fresh(g) : g;
  });
  svg.querySelector('.sh-marks').innerHTML = m;
}
// The list of things to find: each creature with dots for the squares it takes.
function albumHtml(sea) {
  return sea.finds.map((f) => `<span class="sh-snap${f.hits === f.len ? ' got' : ''}" title="${f.group}"><b>${f.icon.repeat(f.len)}</b></span>`).join('');
}
function highlight(svg, col, row) {
  svg.querySelectorAll('.sh-col').forEach((g) => g.classList.toggle('on', Number(g.dataset.c) === col));
  svg.querySelectorAll('.sh-rownum').forEach((g) => g.classList.toggle('on', Number(g.dataset.r) === row));
}
// Crosshair on a square, with a ring that fills while the confirm time runs.
function aimAt(svg, col, row, ms = CONFIRM_MS) {
  const x = cx(col), y = cy(row), R = C * 0.42, L = 2 * Math.PI * R;
  svg.querySelector('.sh-aim').innerHTML = `<g class="sh-cross">
    <circle class="track" cx="${x}" cy="${y}" r="${R}"/>
    ${ms ? `<circle class="fill" cx="${x}" cy="${y}" r="${R}" stroke-dasharray="${L}" stroke-dashoffset="${L}" transform="rotate(-90 ${x} ${y})" style="--len:${L};animation-duration:${ms}ms"/>` : ''}
    <line x1="${x - R - 8}" y1="${y}" x2="${x - R + 10}" y2="${y}"/><line x1="${x + R - 10}" y1="${y}" x2="${x + R + 8}" y2="${y}"/>
    <line x1="${x}" y1="${y - R - 8}" x2="${x}" y2="${y - R + 10}"/><line x1="${x}" y1="${y + R - 10}" x2="${x}" y2="${y + R + 8}"/></g>`;
}
const clearAim = (svg) => { svg.querySelector('.sh-aim').innerHTML = ''; highlight(svg, -1, -1); };

function confetti(host, n = 46) {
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
    host.append(c);
    setTimeout(() => c.remove(), 2200);
  }
}

export function ships(app, { cal, demo = false }) {
  return demo ? shipsDemo(app, cal) : shipsGame(app, cal);
}

function flash(wrap) {
  const f = document.createElement('div');
  f.className = 'sh-flash';
  wrap.append(f);
  setTimeout(() => f.remove(), 700);
}

// ---------- Demo: how to say a square (no faces; the board shows it) ----------
function shipsDemo(app, cal) {
  const n = 6;
  const el = h(`
    <section class="screen center sh-demo">
      <h2 class="game-title">Sea Snaps</h2>
      <div class="say-bubble" id="say">Say a square</div>
      <div class="sh-wrap" id="wrap">${boardSvg(n, 'demo')}</div>
    </section>`);
  app.root.append(el);
  const svg = $(el, '#demo'), say = $(el, '#say'), wrap = $(el, '#wrap');
  let alive = true;
  const endDemo = demoMode(el);
  const marks = svg.querySelector('.sh-marks');
  const turtle = { ...CREATURES.turtle, len: 2, cells: [[1, 3], [1, 4]], hits: 2 };
  // Voice-over in Fiona's own voice (ElevenLabs clone, 21 Dec). Each line waits for its clip to end;
  // if a clip can't play (blocked or missing) the demo just waits about as long as it would take.
  let clip = null;
  const voice = (name, ms) => new Promise((done) => {
    const a = new Audio(`media/vo/sea-${name}.mp3`);
    clip = a;
    let over = false;
    const end = () => { if (!over) { over = true; done(); } };
    a.onended = end; a.onerror = end;
    a.play().catch(() => setTimeout(end, ms));
    setTimeout(end, ms + 4000);          // never hang the demo
  });
  const said = { cooker4: 1800, eggplant2: 1900, doormat2: 1900 };
  (async () => {
    clearAim(svg);
    say.textContent = 'Sea creatures are hiding. Say a word and a number';
    await voice('intro', 9800); if (!alive) return;
    await sleep(400); if (!alive) return;
    for (const [col, row, what] of [[2, 3, 'empty'], [4, 1, 'part'], [3, 1, 'found']]) {
      const sq = `${COLUMNS[col].word}${row + 1}`;
      say.textContent = `"${cap(COLUMNS[col].word)} ${row + 1}"`;
      highlight(svg, col, -1);
      const spoken = voice(sq, said[sq]);
      await sleep(700); if (!alive) return;
      highlight(svg, col, row); aimAt(svg, col, row, 2000);
      await Promise.all([spoken, sleep(2100)]); if (!alive) return;
      clearAim(svg);
      let line;
      if (what === 'empty') { marks.insertAdjacentHTML('beforeend', emptyMark(row, col)); sounds.bubbles(); say.textContent = 'Just sea'; line = voice('justsea', 2700); }
      if (what === 'part') { marks.insertAdjacentHTML('beforeend', partMark(row, col, '🐢')); sounds.spot(); say.textContent = 'A turtle! Turtles come in pairs'; line = voice('turtle', 5300); }
      if (what === 'found') { marks.innerHTML = emptyMark(3, 2) + foundShape(turtle); sounds.snap(); flash(wrap); say.textContent = 'Snap! 📸 Both turtles'; await sleep(500); line = voice('snap', 2600); }
      await line; if (!alive) return;
      await sleep(800); if (!alive) return;
    }
    say.textContent = 'Wrong square? Say "no". Find them all in as few tries as you can';
    await voice('end', 5800); if (!alive) return;
    await sleep(600);
    // Shown once in grey, then the game opens with its PLAY button.
    endDemo();
    if (alive) app.go('ships', { cal });
  })();
  return () => { alive = false; if (clip) clip.pause(); };
}

// ---------- The game ----------
function shipsGame(app, cal) {
  const level = gameLevel('ships');
  const { size: n, finds } = setup(level);
  const sea = makeSea(n, finds);
  const best = bestTries(level, n);
  const canSpeak = speechSupported();
  let tapMode = !canSpeak, gotStart = false, gotAnything = false, lastError = '';
  const el = h(`
    <section class="screen sh">
      <div class="sh-top"><div class="sh-tries" id="tries"></div><div class="sh-album" id="album"></div></div>
      <div class="sh-wrap" id="wrap">${boardSvg(n, 'board')}<div class="sh-call" id="call"></div></div>
      <div class="ws-heard" id="heard"><span class="ear">👂</span><span id="heardtext">${canSpeak ? 'Say a square' : 'Tap a square'}</span></div>
    </section>`);
  app.root.append(el);
  const svg = $(el, '#board'), wrap = $(el, '#wrap'), album = $(el, '#album'), call = $(el, '#call'), triesEl = $(el, '#tries');
  const heard = $(el, '#heard'), heardText = $(el, '#heardtext');
  let alive = true, looking = false;
  let partial = { col: null, row: null }, pending = null, fireTimer = null, finished = null;
  let tries = 0;

  const showTries = () => { triesEl.innerHTML = `🎯 <span>${tries}</span>${best ? `<small>🏆 ${best}</small>` : ''}`; };
  function redraw(last) {
    paint(svg, sea, last);
    if (!album.children.length) album.innerHTML = albumHtml(sea);
    sea.finds.forEach((f, i) => album.children[i].classList.toggle('got', f.hits === f.len));
    showTries();
  }
  function say(text, cls = '') {
    heardText.textContent = text;
    heard.classList.remove('match', 'nudge');
    if (cls) heard.classList.add(cls);
  }
  function shout(text, cls = '') {
    call.textContent = text; call.className = 'sh-call on ' + cls;
    setTimeout(() => { if (call.textContent === text) call.className = 'sh-call'; }, 1600);
  }

  // ----- Aiming: show what was heard, then look there after a calm pause unless it's changed -----
  function cancelAim() { clearTimeout(fireTimer); pending = null; partial = { col: null, row: null }; clearAim(svg); }
  function aim(col, row) {
    clearTimeout(fireTimer);
    partial = { col: null, row: null };
    if (sea.looks.has(`${row},${col}`)) {
      pending = null; clearAim(svg); highlight(svg, col, row);
      say(`${ref(col, row)}: looked there already`, 'nudge'); sfx.miss();
      return;
    }
    pending = { col, row };
    highlight(svg, col, row); aimAt(svg, col, row);
    say(`${ref(col, row)}?`, 'match'); sfx.ding();
    fireTimer = setTimeout(() => { if (alive && pending && !looking) look(); }, CONFIRM_MS);
  }
  function hearPart(p) {
    if (p.col != null) partial.col = p.col;
    if (p.row != null) partial.row = p.row;
    if (partial.col != null && partial.row != null) return aim(partial.col, partial.row);
    clearTimeout(fireTimer); pending = null; clearAim(svg);
    highlight(svg, partial.col ?? -1, partial.row ?? -1);
    if (partial.col != null) say(`${COLUMNS[partial.col].icon} ${cap(COLUMNS[partial.col].word)}… and a number?`);
    else say(`${partial.row + 1}… and which word?`);
  }
  async function look() {
    const { col, row } = pending; pending = null; looking = true;
    clearAim(svg);
    sounds.dive();
    await sleep(400); if (!alive) return;
    const res = sea.look(row, col);
    tries++;
    redraw(`${row},${col}`);
    if (res.result === 'empty') { sounds.bubbles(); say(`${ref(col, row)}: just sea`); }
    else if (res.result === 'part') {
      sounds.spot(); shout(`${res.find.icon} ${cap(res.find.name)}!`, 'part');
      say(`${ref(col, row)}: one of ${res.find.group}. They stay together`, 'match');
    } else {
      sounds.snap(); flash(wrap);
      setTimeout(() => sfx.pop(), 350);
      shout(`📸 Snap!`, 'found');
      say(`${cap(res.find.group)}: snapped! ${sea.foundCount} of ${sea.finds.length}`, 'match');
    }
    await sleep(res.result === 'found' ? 2000 : res.result === 'part' ? 1500 : 1000);
    looking = false;
    if (!alive) return;
    if (sea.allFound) { if (finished) finished(); return; }
    clearAim(svg);
    say(canSpeak && !tapMode ? 'Say a square' : 'Tap a square');
  }

  // Tap fallback: tap a square to aim at it (same gentle confirm).
  svg.addEventListener('click', (e) => {
    const t = e.target.closest('.sh-cell, .sh-marks g');
    if (!tapMode || looking || !t) return;
    const cell = t.classList.contains('sh-cell') ? t : null;
    if (cell) aim(Number(cell.dataset.c), Number(cell.dataset.r));
  });

  const listener = createListener({
    onResult(alts, isFinal) {
      // Only the recogniser's final answer counts, and not while a look is happening.
      if (looking || !alive || !finished) return;
      gotAnything = true;
      if (!isFinal) { if (!pending) say(`"${alts[0].trim()}"`); return; }
      const p = parseRef(alts, n);
      if (!p) { if (!pending) say(`"${alts[0].trim()}"`); return; }
      if (p.no) { cancelAim(); say('OK. Say a square'); return; }
      if (p.col != null && p.row != null) return aim(p.col, p.row);
      if (p.tooBig && p.col == null && partial.col == null) { say(`Numbers 1 to ${n}`, 'nudge'); return; }
      if (p.tooBig) { say(`Numbers 1 to ${n}`, 'nudge'); if (p.col != null) hearPart(p); return; }
      hearPart(p);
    },
    onState(state, detail) {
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
    el.classList.add('tap-mode');
    listener.stop();
    app.engine.resumeMic();
    heard.classList.remove('listening');
    say(why === 'service-not-allowed' ? 'Speaking needs Dictation on (Settings › Keyboard). Tap a square for now' : 'Speaking isn\'t working here. Tap a square');
  }

  (async () => {
    music.stopNow();
    redraw();
    if (tapMode) el.classList.add('tap-mode');
    if (canSpeak) app.engine.pauseMic();
    await waitTap(el, { float: true, onTap: () => { wakeSound(); if (canSpeak && !listener.start()) fallBack('start-failed'); } });
    if (!alive) return;
    setTimeout(() => { if (alive && !gotStart && !tapMode) fallBack(lastError || 'no-start'); }, 8000);
    setTimeout(() => {
      if (alive && !gotAnything && !tapMode) { tapMode = true; el.classList.add('tap-mode'); if (!pending && !looking) say('Not hearing you? You can also tap a square'); }
    }, 45000);
    say(canSpeak && !tapMode ? 'Say a square' : 'Tap a square');
    await new Promise((resolve) => { finished = resolve; });
    listener.stop();
    app.engine.resumeMic();
    if (!alive) return;
    const record = !best || tries < best;
    shout(record && best ? 'New best! 🏆' : 'All found!', 'found'); confetti(wrap, 70); sfx.fanfare();
    await sleep(3000);
    if (!alive) return;
    const summary = { won: true, tries, best, record: record && !!best, found: sea.foundCount, total: sea.finds.length, squares: sea.squares, level, size: n };
    const progress = recordGame('ships', summary);
    app.go('results', { game: 'ships', summary, progress });
  })();

  return () => {
    alive = false; clearTimeout(fireTimer);
    if (finished) { const r = finished; finished = null; r(); }
    listener.stop(); app.engine.resumeMic();
  };
}
