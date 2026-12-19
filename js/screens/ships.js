// Spoken Battleships (Fiona, 16 Dec). Take turns with the computer to find each other's ships.
// Say a square out loud: a column WORD and a row number, e.g. "cooker 7" (or "7 cooker").
// Letters (A, B, C...) are hard for speech-to-text, so the columns are words Fiona chose:
// apple, button, cooker, doormat, eggplant, finger, goblin, hangman, icecream, jumper.
// Gentle confirm: what was heard is shown on the board for a few seconds, then fired. Saying a
// different square changes the aim; "no" cancels it. Half a reference ("cooker…") is remembered
// until the other half comes. Hands-free after the one start tap; never rushed.
// Level 1 is a 6x6 sea with 3 ships; 8x8 at level 2; the full 10x10 from level 3.
// If speech can't work here, tap a square to aim instead.
import { h, $, sleep } from '../ui/dom.js';
import { recordGame, gameLevel } from '../progress.js';
import { waitTap, demoMode } from '../ui/ready.js';
import { sfx, tone, noise } from '../ui/sound.js';
import { music } from '../ui/music.js';
import { createListener, speechSupported } from '../engine/speech.js';
import { COLUMNS, setup, makeBoard, computerShot, parseRef } from '../games/ships-logic.js';

const C = 60;                 // cell size in SVG units
const HEAD = C * 1.2;         // column header height (icon + word)
const SIDE = C * 0.75;        // row number column width
const CONFIRM_MS = 3200;      // time a heard square shows before it is fired
const ref = (col, row) => `${COLUMNS[col].icon} ${cap(COLUMNS[col].word)} ${row + 1}`;
const cap = (w) => w[0].toUpperCase() + w.slice(1);

const sounds = {
  fire: () => noise({ dur: 0.45, from: 400, to: 2400, vol: 0.12 }),
  splash: () => { noise({ dur: 0.6, from: 2200, to: 500, vol: 0.22, q: 0.8 }); tone({ freq: 500, to: 180, dur: 0.25, vol: 0.12, delay: 0.05 }); },
  boom: () => { noise({ dur: 0.7, from: 180, to: 60, vol: 0.5, q: 0.6 }); tone({ freq: 120, to: 40, dur: 0.5, type: 'triangle', vol: 0.4 }); },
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
function shipShape(s) {
  const [r0, c0] = s.cells[0], [r1, c1] = s.cells[s.cells.length - 1];
  const x = SIDE + Math.min(c0, c1) * C + 6, y = HEAD + Math.min(r0, r1) * C + 6;
  const w = (Math.abs(c1 - c0) + 1) * C - 12, hgt = (Math.abs(r1 - r0) + 1) * C - 12;
  return `<rect class="sh-ship${s.hits === s.len ? ' sunk' : ''}" x="${x}" y="${y}" width="${w}" height="${hgt}" rx="${Math.min(w, hgt) / 2}"/>`;
}
const missMark = (r, c) => `<g class="sh-miss"><circle cx="${cx(c)}" cy="${cy(r)}" r="${C * 0.16}"/><circle class="ring" cx="${cx(c)}" cy="${cy(r)}" r="${C * 0.3}"/></g>`;
const hitMark = (r, c) => {
  const pts = Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, rr = i % 2 ? C * 0.2 : C * 0.4; return `${(cx(c) + Math.cos(a) * rr).toFixed(1)},${(cy(r) + Math.sin(a) * rr).toFixed(1)}`; }).join(' ');
  return `<g class="sh-hit"><polygon points="${pts}"/><circle cx="${cx(c)}" cy="${cy(r)}" r="${C * 0.12}"/></g>`;
};

// Draw a board's ships (all of them on your own board, only sunk ones on the computer's) and shots.
function paint(svg, board, own) {
  svg.querySelector('.sh-ships').innerHTML = board.ships.filter((s) => own || s.hits === s.len).map(shipShape).join('');
  let m = '';
  board.shots.forEach((v, k) => { const [r, c] = k.split(',').map(Number); m += v === 'hit' ? hitMark(r, c) : missMark(r, c); });
  svg.querySelector('.sh-marks').innerHTML = m;
}
function fleetHtml(board) {
  return board.ships.map((s) => `<span class="sh-pill${s.hits === s.len ? ' sunk' : ''}">${'<i></i>'.repeat(s.len)}</span>`).join('');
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

// ---------- Demo: how to say a square (no faces; the board shows it) ----------
function shipsDemo(app, cal) {
  const n = 6;
  const el = h(`
    <section class="screen center sh-demo">
      <h2 class="game-title">Battleships</h2>
      <div class="say-bubble" id="say">Say a square</div>
      <div class="sh-wrap enemy">${boardSvg(n, 'demo')}</div>
    </section>`);
  app.root.append(el);
  const svg = $(el, '#demo'), say = $(el, '#say');
  let alive = true;
  const endDemo = demoMode(el);
  const marks = svg.querySelector('.sh-marks');
  (async () => {
    for (let pass = 0; pass < 1 && alive; pass++) {
      marks.innerHTML = ''; clearAim(svg);
      say.textContent = 'Say a word and a number';
      await sleep(2200); if (!alive) return;
      for (const [col, row, hit] of [[2, 3, false], [4, 1, true]]) {
        say.textContent = `"${cap(COLUMNS[col].word)} ${row + 1}"`;
        highlight(svg, col, -1); await sleep(700); if (!alive) return;
        highlight(svg, col, row); aimAt(svg, col, row, 2200); await sleep(2300); if (!alive) return;
        clearAim(svg);
        marks.insertAdjacentHTML('beforeend', hit ? hitMark(row, col) : missMark(row, col));
        if (hit) { sounds.boom(); say.textContent = 'Hit!'; } else { sounds.splash(); say.textContent = 'Splash. Missed'; }
        await sleep(2000); if (!alive) return;
      }
      say.textContent = 'Say "no" to change your mind';
      await sleep(2600);
    }
    // Shown once in grey, then the game opens with its PLAY button.
    endDemo();
    if (alive) app.go('ships', { cal });
  })();
  return () => { alive = false; };
}

// ---------- The game ----------
function shipsGame(app, cal) {
  const level = gameLevel('ships');
  const { size: n, ships: lengths, ai } = setup(level);
  const enemy = makeBoard(n, lengths), mine = makeBoard(n, lengths);
  const canSpeak = speechSupported();
  let tapMode = !canSpeak, gotStart = false, gotAnything = false, lastError = '';
  const el = h(`
    <section class="screen sh">
      <div class="sh-top"><div class="sh-who" id="who">🎯</div><div class="sh-fleet" id="fleet"></div></div>
      <div class="sh-wrap enemy" id="wrap">${boardSvg(n, 'board')}<div class="sh-call" id="call"></div></div>
      <div class="ws-heard" id="heard"><span class="ear">👂</span><span id="heardtext">${canSpeak ? 'Say a square' : 'Tap a square'}</span></div>
    </section>`);
  app.root.append(el);
  const svg = $(el, '#board'), wrap = $(el, '#wrap'), who = $(el, '#who'), fleet = $(el, '#fleet'), call = $(el, '#call');
  const heard = $(el, '#heard'), heardText = $(el, '#heardtext');
  let alive = true, myTurn = false, view = 'enemy';
  let partial = { col: null, row: null }, pending = null, fireTimer = null, turnDone = null;
  let shots = 0, hits = 0;

  function show(which) {
    view = which;
    wrap.classList.toggle('enemy', which === 'enemy');
    wrap.classList.toggle('mine', which === 'mine');
    clearAim(svg);
    paint(svg, which === 'enemy' ? enemy : mine, which === 'mine');
    fleet.innerHTML = fleetHtml(which === 'enemy' ? enemy : mine);
    who.innerHTML = which === 'enemy' ? '🎯 <span>Your go</span>' : '💻 <span>My go</span>';
  }
  function say(text, cls = '') {
    heardText.textContent = text;
    heard.classList.remove('match', 'nudge');
    if (cls) heard.classList.add(cls);
  }
  function shout(text, cls = '') {
    call.textContent = text; call.className = 'sh-call on ' + cls;
    setTimeout(() => { if (call.textContent === text) call.className = 'sh-call'; }, 1800);
  }

  // ----- Aiming: show what was heard, then fire after a calm pause unless it's changed -----
  function cancelAim() { clearTimeout(fireTimer); pending = null; partial = { col: null, row: null }; clearAim(svg); }
  function aim(col, row) {
    clearTimeout(fireTimer);
    partial = { col: null, row: null };
    if (enemy.shots.has(`${row},${col}`)) {
      pending = null; clearAim(svg); highlight(svg, col, row);
      say(`${ref(col, row)}: tried already`, 'nudge'); sfx.miss();
      return;
    }
    pending = { col, row };
    highlight(svg, col, row); aimAt(svg, col, row);
    say(`${ref(col, row)}?`, 'match'); sfx.ding();
    fireTimer = setTimeout(() => { if (alive && pending && myTurn) fire(); }, CONFIRM_MS);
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
  async function fire() {
    const { col, row } = pending; pending = null; myTurn = false;
    clearAim(svg);
    sounds.fire();
    await sleep(600); if (!alive) return;
    const res = enemy.shoot(row, col);
    shots++;
    paint(svg, enemy, false);
    if (res.result === 'miss') { sounds.splash(); shout('Splash!', 'miss'); say(`${ref(col, row)}: missed`); }
    else {
      hits++;
      sounds.boom();
      if (res.result === 'sunk') { setTimeout(() => sfx.yay(), 500); shout('Sunk!', 'sunk'); confetti(wrap); fleet.innerHTML = fleetHtml(enemy); }
      else shout('Hit!', 'hit');
      say(`${ref(col, row)}: ${res.result === 'sunk' ? 'sunk!' : 'hit!'}`, 'match');
    }
    await sleep(res.result === 'sunk' ? 2600 : 2000);
    if (turnDone) { const r = turnDone; turnDone = null; r(); }
  }

  // Tap fallback: tap a square to aim at it (same gentle confirm).
  svg.addEventListener('click', (e) => {
    const t = e.target.closest('.sh-cell');
    if (!t || !tapMode || !myTurn || view !== 'enemy') return;
    aim(Number(t.dataset.c), Number(t.dataset.r));
  });

  const listener = createListener({
    onResult(alts, isFinal) {
      // Only listen on your own go, and only the recogniser's final answer counts.
      if (!myTurn || !alive) return;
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

  async function computerTurn() {
    show('mine');
    say('My go…');
    await sleep(1500); if (!alive) return;
    const [row, col] = computerShot(mine, ai);
    highlight(svg, col, row); aimAt(svg, col, row, 0);
    say(ref(col, row));
    await sleep(1500); if (!alive) return;
    sounds.fire();
    await sleep(600); if (!alive) return;
    clearAim(svg);
    const res = mine.shoot(row, col);
    paint(svg, mine, true);
    if (res.result === 'miss') { sounds.splash(); shout('Splash!', 'miss'); say(`${ref(col, row)}: I missed`); }
    else { sounds.boom(); shout(res.result === 'sunk' ? 'Sunk!' : 'Hit!', 'mine-hit'); fleet.innerHTML = fleetHtml(mine); say(`${ref(col, row)}: ${res.result === 'sunk' ? 'I sank one' : 'I hit one'}`); }
    await sleep(2400);
  }

  (async () => {
    music.stopNow();
    show('enemy');
    if (tapMode) el.classList.add('tap-mode');
    if (canSpeak) app.engine.pauseMic();
    await waitTap(el, { float: true, onTap: () => { if (canSpeak && !listener.start()) fallBack('start-failed'); } });
    if (!alive) return;
    setTimeout(() => { if (alive && !gotStart && !tapMode) fallBack(lastError || 'no-start'); }, 8000);
    setTimeout(() => {
      if (alive && !gotAnything && !tapMode) { tapMode = true; el.classList.add('tap-mode'); if (myTurn && !pending) say('Not hearing you? You can also tap a square'); }
    }, 45000);
    while (alive && !enemy.allSunk && !mine.allSunk) {
      show('enemy');
      say(canSpeak && !tapMode ? 'Say a square' : 'Tap a square');
      partial = { col: null, row: null };
      myTurn = true;
      await new Promise((resolve) => { turnDone = resolve; });
      if (!alive || enemy.allSunk) break;
      await computerTurn();
    }
    listener.stop();
    app.engine.resumeMic();
    if (!alive) return;
    const won = enemy.allSunk;
    if (won) { show('enemy'); shout('You won!', 'sunk'); confetti(wrap, 70); sfx.fanfare(); }
    else { show('mine'); shout('I won this time', 'miss'); }
    await sleep(3200);
    if (!alive) return;
    const summary = { won, shots, hits, sunk: enemy.sunkCount, total: enemy.ships.length, lost: mine.sunkCount, level, size: n };
    const progress = recordGame('ships', summary);
    app.go('results', { game: 'ships', summary, progress });
  })();

  return () => {
    alive = false; clearTimeout(fireTimer);
    if (turnDone) { const r = turnDone; turnDone = null; r(); }
    listener.stop(); app.engine.resumeMic();
  };
}
