// Beetle (Fiona's design). Guide the beetle to the exit using just three face moves:
//   OOH mouth shape then relax  -> one step forward
//   EEH mouth shape then relax  -> turn left (90° anticlockwise)      (from level 2)
//   LION FACE (tongue out) then relax -> eat the fly in front (from level 16)
// Fiona (19 Dec): frowns were too hard to detect, so ooh and eeh replaced smile and frown. Only the mouth
// shape counts; no sound is needed. A live low note (ooh) and high note (eeh) lets you hear what the
// camera is picking up, and the beetle has its own walking, turning, chomping and bumping noises.
// Each new move is introduced on its own with a teddy demo the first time it appears.
// Puzzles get bigger and trickier level by level (see games/beetle-levels.js). The beetle's level
// is saved; each session plays 3 puzzles. Nothing ever ends badly: a hungry beetle just tries again.
import { h, $, sleep } from '../ui/dom.js';
import { recordGame } from '../progress.js';
import { createCharacter } from '../ui/character.js';
import { waitTap, demoMode } from '../ui/ready.js';
import { sfx, bug as bugSfx, createHum } from '../ui/sound.js';
import { makeLevel, movesForLevel, MOVE_INTRO, DIRS } from '../games/beetle-levels.js';
import { createGestures, mouthRaw, vowelScores } from '../engine/gestures.js';

const CELL = 80, M = 46, PUZZLES = 3;
const MOVE_INFO = {
  go: { face: { pucker: 1 }, word: 'ooh', say: '“Ooh” shape,<br>then relax:<br>beetle walks', icon: '⬆️' },
  turn: { face: { smileL: 0.5, smileR: 0.5, open: 0.12 }, word: 'eeh', say: '“Eeh” shape,<br>then relax:<br>beetle turns', icon: '↺' },
  eat: { face: { tongue: 1 }, word: 'lion', say: 'Lion face, then relax:<br>beetle eats the fly', icon: '🪰' },
};

// ---------- The board: draws a level and animates the beetle ----------
function createBoard(lvl) {
  const n = lvl.size, S = n * CELL + 2 * M;
  const el = h(`<svg viewBox="0 0 ${S} ${S}" class="beetle-board" aria-hidden="true">
    <defs>
      <linearGradient id="btile" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a6e3a1"/><stop offset="1" stop-color="#6fca6c"/></linearGradient>
      <linearGradient id="btile2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#97da93"/><stop offset="1" stop-color="#61bd5f"/></linearGradient>
      <radialGradient id="rock" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#d9dde3"/><stop offset=".6" stop-color="#9aa3ad"/><stop offset="1" stop-color="#5f6872"/></radialGradient>
      <radialGradient id="shell" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="#6ee0ff"/><stop offset=".55" stop-color="#1f9bd6"/><stop offset="1" stop-color="#0f5e94"/></radialGradient>
    </defs>
    <rect x="${M - 14}" y="${M - 14}" width="${n * CELL + 28}" height="${n * CELL + 28}" rx="26" fill="#8a5a36"/>
    <rect x="${M - 14}" y="${M - 6}" width="${n * CELL + 28}" height="${n * CELL + 28}" rx="26" fill="#6b4226" opacity=".5"/>
    ${Array.from({ length: n * n }, (_, i) => { const r = Math.floor(i / n), c = i % n; return `<rect x="${M + c * CELL + 3}" y="${M + r * CELL + 3}" width="${CELL - 6}" height="${CELL - 6}" rx="12" fill="url(#${(r + c) % 2 ? 'btile' : 'btile2'})"/><rect x="${M + c * CELL + 9}" y="${M + r * CELL + 7}" width="${CELL - 18}" height="6" rx="3" fill="#fff" opacity=".25"/>`; }).join('')}
    <g class="exit"></g>
    <g class="rocks"></g>
    <g class="flies"></g>
    <g class="beetle"><g class="bug">
      <g class="legs" stroke="#173447" stroke-width="5" stroke-linecap="round">
        <path d="M-20 -8 L-34 -16 M-22 6 L-36 6 M-20 18 L-34 28 M20 -8 L34 -16 M22 6 L36 6 M20 18 L34 28"/></g>
      <rect class="tongue" x="-4" y="-44" width="8" height="0" rx="4" fill="#ff6f8f"/>
      <ellipse cx="0" cy="8" rx="25" ry="28" fill="url(#shell)" stroke="#0f4d78" stroke-width="3"/>
      <path d="M0 -18 V34" stroke="#0f4d78" stroke-width="3"/>
      <circle cx="-11" cy="10" r="4.5" fill="#0f4d78" opacity=".55"/><circle cx="12" cy="20" r="4" fill="#0f4d78" opacity=".55"/><circle cx="10" cy="0" r="3.5" fill="#0f4d78" opacity=".55"/>
      <ellipse cx="-8" cy="-2" rx="7" ry="11" fill="#fff" opacity=".35"/>
      <circle cx="0" cy="-24" r="15" fill="#173447"/>
      <path d="M-6 -36 Q-12 -50 -20 -52 M6 -36 Q12 -50 20 -52" stroke="#173447" stroke-width="3.5" fill="none" stroke-linecap="round"/>
      <circle cx="-6" cy="-27" r="5.5" fill="#fff"/><circle cx="6" cy="-27" r="5.5" fill="#fff"/>
      <circle cx="-6" cy="-28.5" r="2.6" fill="#173447"/><circle cx="6" cy="-28.5" r="2.6" fill="#173447"/>
    </g></g>
  </svg>`);
  const beetleG = el.querySelector('.beetle'), bug = el.querySelector('.bug'), tongue = el.querySelector('.tongue');
  const center = (r, c) => ({ x: M + c * CELL + CELL / 2, y: M + r * CELL + CELL / 2 });
  let st;
  function drawExit() {
    const { r, c, dir } = lvl.exit, p = center(r, c), [dr, dc] = DIRS[dir];
    const x = p.x + dc * (CELL / 2 + 22), y = p.y + dr * (CELL / 2 + 22), rot = [0, -90, 180, 90][dir];
    const open = st.eaten.size === lvl.flies.length;
    el.querySelector('.exit').innerHTML = `<g transform="translate(${x} ${y}) rotate(${rot})">
      <rect x="-34" y="-20" width="68" height="40" rx="12" fill="${open ? '#ffd23f' : '#9aa3ad'}" stroke="${open ? '#c58f00' : '#5f6872'}" stroke-width="4" class="${open ? 'exit-open' : ''}"/>
      ${open ? '<path d="M-12 8 L0 -8 L12 8" stroke="#1d2433" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' : '<text y="9" text-anchor="middle" font-size="24">🔒</text>'}</g>`;
  }
  function drawThings() {
    el.querySelector('.rocks').innerHTML = lvl.rocks.map(({ r, c }) => { const p = center(r, c); return `<ellipse cx="${p.x}" cy="${p.y + 10}" rx="30" ry="9" fill="#000" opacity=".15"/><ellipse cx="${p.x}" cy="${p.y}" rx="28" ry="24" fill="url(#rock)"/><ellipse cx="${p.x - 8}" cy="${p.y - 9}" rx="9" ry="5" fill="#fff" opacity=".45"/>`; }).join('');
    el.querySelector('.flies').innerHTML = lvl.flies.map(({ r, c }, i) => { if (st.eaten.has(i)) return ''; const p = center(r, c); return `<g transform="translate(${p.x} ${p.y}) scale(1.5)" class="fly"><ellipse class="wing" cx="-9" cy="-8" rx="10" ry="6" fill="#cfeaff" opacity=".9"/><ellipse class="wing w2" cx="9" cy="-8" rx="10" ry="6" fill="#cfeaff" opacity=".9"/><ellipse rx="9" ry="12" fill="#1d2433"/><circle cx="-4" cy="-8" r="3" fill="#e0453a"/><circle cx="4" cy="-8" r="3" fill="#e0453a"/></g>`; }).join('');
  }
  function place(animate = true) {
    const p = center(st.r, st.c);
    beetleG.style.transition = animate ? 'transform .4s ease-in-out, opacity .4s' : 'none';
    beetleG.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${st.angle}deg)`;
  }
  function reset() {
    st = { r: lvl.start.r, c: lvl.start.c, dir: lvl.start.dir, angle: 0, eaten: new Set(), energy: lvl.hunger || null, out: false };
    beetleG.style.opacity = 1;
    drawExit(); drawThings(); place(false);
  }
  async function bump() {
    bugSfx.bump();
    bug.classList.remove('bump'); void bug.getBBox(); bug.classList.add('bump');
    await sleep(400);
  }
  // Perform a move. Returns 'moved' | 'turned' | 'ate' | 'blocked' | 'locked' | 'out' | 'tired' | 'nothing'.
  async function act(move) {
    const [dr, dc] = DIRS[st.dir], nr = st.r + dr, nc = st.c + dc;
    const flyAt = lvl.flies.findIndex((f, i) => f.r === nr && f.c === nc && !st.eaten.has(i));
    if (move === 'turn') {
      st.dir = (st.dir + 1) % 4; st.angle -= 90; place();
      bugSfx.turn(); await sleep(420); return 'turned';
    }
    if (move === 'eat') {
      tongue.setAttribute('height', flyAt >= 0 ? 52 : 18); tongue.setAttribute('y', flyAt >= 0 ? -92 : -56);
      await sleep(260);
      tongue.setAttribute('height', 0); tongue.setAttribute('y', -44);
      if (flyAt < 0) { sfx.miss(); return 'nothing'; }
      st.eaten.add(flyAt); bugSfx.chomp();
      if (lvl.hunger) st.energy = lvl.hunger;
      drawThings();
      if (st.eaten.size === lvl.flies.length) { drawExit(); sfx.yay(); }
      await sleep(300);
      return 'ate';
    }
    // go
    if (st.r === lvl.exit.r && st.c === lvl.exit.c && st.dir === lvl.exit.dir) {
      if (st.eaten.size < lvl.flies.length) { await bump(); return 'locked'; }
      const p = center(st.r, st.c);
      beetleG.style.transition = 'transform .6s ease-in, opacity .6s';
      beetleG.style.transform = `translate(${p.x + dc * CELL}px, ${p.y + dr * CELL}px) rotate(${st.angle}deg)`;
      beetleG.style.opacity = 0;
      st.out = true; sfx.fanfare();
      await sleep(700);
      return 'out';
    }
    const inside = nr >= 0 && nc >= 0 && nr < lvl.size && nc < lvl.size;
    const rock = lvl.rocks.some((q) => q.r === nr && q.c === nc);
    if (!inside || rock || flyAt >= 0) { await bump(); return 'blocked'; }
    st.r = nr; st.c = nc; place();
    bugSfx.walk();
    await sleep(420);
    if (lvl.hunger) { st.energy--; if (st.energy <= 0) return 'tired'; }
    return 'moved';
  }
  reset();
  return { el, act, reset, get state() { return st; } };
}

// A tiny level used to show one move in a demo.
function demoLevel(move) {
  return { n: 0, size: 3, start: { r: 2, c: 1, dir: 0 }, exit: { r: 0, c: 1, dir: 0 }, rocks: [], flies: move === 'eat' ? [{ r: 1, c: 1 }] : [], moves: [move] };
}

export function beetle(app, { cal }) {
  const profile = app.store.profile();
  let level = profile.beetleLevel || 1;
  const seen = new Set(profile.beetleSeen || []);
  const el = h(`
    <section class="screen beetle">
      <div class="sdk-head"><button class="icon-btn" id="help" aria-label="Show how">?</button><div class="counter" id="lv"></div><span class="spacer"></span></div>
      <div class="beetle-wrap" id="wrap"></div>
      <div class="beetle-energy" id="energy" hidden><span>⚡</span><div class="bar"><div id="efill"></div></div></div>
      <div class="move-cards" id="cards"></div>
      <p class="feedback big" id="msg"></p>
      <div class="lost" id="lost" hidden>📱🙂</div>
      <div class="beetle-demo" id="demo" hidden>
        <div class="bd-card"><div id="dteddy"></div><div class="bd-side"><div class="bd-say" id="dsay"></div><div id="dboard" class="bd-board"></div></div></div>
        <p class="bd-note">Just the mouth shape. No sound needed.</p>
      </div>
    </section>`);
  app.root.append(el);
  const wrap = $(el, '#wrap'), cards = $(el, '#cards'), msg = $(el, '#msg'), lost = $(el, '#lost'), lvText = $(el, '#lv');
  const energy = $(el, '#energy'), efill = $(el, '#efill');
  let alive = true, board = null, lvl = null, busy = false, fireQueue = null, demoOn = false, calibrating = false, started = false; // started: PLAY pressed (nothing reacts to your face before it)

  // Move cards: the player's face showing each shape and its word, with a live bar of how strongly it's seen.
  function buildCards(moves) {
    cards.innerHTML = '';
    for (const m of moves) {
      const c = h(`<div class="move-card" data-m="${m}"><div class="mc-face"></div><div class="mc-icon">${MOVE_INFO[m].icon}</div><div class="mc-word">${MOVE_INFO[m].word}</div><div class="mc-bar"><div></div></div></div>`);
      const t = createCharacter('player'); t.update(MOVE_INFO[m].face); c.querySelector('.mc-face').append(t.el);
      cards.append(c);
    }
  }
  const gestures = createGestures(cal, {
    vowels: true,
    moves: movesForLevel(level),
    onChange: (m) => {
      cards.querySelectorAll('.move-card').forEach((c) => c.classList.toggle('on', started && c.dataset.m === m));
      if (started && !demoOn && (m === 'go' || m === 'turn')) bugSfx.heard(m === 'turn');
    },
    onFire: (m) => { if (!busy && !demoOn && !calibrating) fireQueue = m; },
  });
  // The live hum: low note = ooh seen, high note = eeh seen. Silent during demos (they aren't you).
  const hum = createHum();
  const unsub = app.engine.onFrame((f) => {
    lost.hidden = f.facePresent || demoOn;
    const s = gestures.update(f);
    const live = started && !demoOn && f.facePresent;
    if (live) hum.set(s.go, s.turn); else hum.set(0, 0);
    cards.querySelectorAll('.move-card').forEach((c) => { c.querySelector('.mc-bar div').style.width = (live ? Math.min(100, s[c.dataset.m] * 100 / 0.6) : 0) + '%'; });
  });

  async function showDemo(move) {
    demoOn = true;
    const box = $(el, '#demo');
    box.hidden = false;
    $(el, '#dsay').innerHTML = MOVE_INFO[move].say;
    const teddy = createCharacter('player'); teddy.el.classList.add('bd-teddy');
    $(el, '#dteddy').replaceChildren(teddy.el);
    const mini = createBoard(demoLevel(move));
    $(el, '#dboard').replaceChildren(mini.el);
    // Shown once, in grey (the demo look), then it carries on by itself.
    const endDemo = demoMode(el);
    let done = false;
    for (let pass = 0; pass < 1 && alive && !done; pass++) {
      mini.reset(); teddy.update({}); await sleep(700);
      // the face builds up and holds...
      for (let k = 0; k <= 1 && !done; k += 0.1) { const f = {}; for (const [a, v] of Object.entries(MOVE_INFO[move].face)) f[a] = v * k; teddy.update(f); await sleep(60); }
      await sleep(900); if (done) break;
      // ...then relaxes, and the beetle does the move
      teddy.update({}); await mini.act(move);
      await sleep(1500);
    }
    endDemo();
    box.hidden = true;
    demoOn = false;
    seen.add(move);
    app.store.saveProfile({ beetleSeen: [...seen] });
  }
  $(el, '#help').onclick = async () => { if (demoOn) return; for (const m of movesForLevel(level)) await showDemo(m); };

  // Quick personal ooh/eeh check (once a day): relaxed face, then your own biggest ooh (and eeh once
  // turning is in play). Mouths differ a lot between people, so 1.0 becomes your own best shape.
  const sample = (ms) => new Promise((res) => {
    const vals = [], t0 = performance.now();
    const off = app.engine.onFrame((f) => { if (f.facePresent) vals.push(mouthRaw(f)); if (performance.now() - t0 > ms) { off(); res(vals); } });
  });
  const pct = (v, q) => { if (!v.length) return 0; const s = [...v].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; };
  const median = (vals) => ({ pk: pct(vals.map((v) => v.pk), 0.5), st: pct(vals.map((v) => v.st), 0.5), wr: pct(vals.map((v) => v.wr), 0.5) });
  async function calibrateVowels() {
    calibrating = true;
    try { await doCalibrateVowels(); } finally { calibrating = false; gestures.reset(); fireQueue = null; }
  }
  async function shapeCheck(move, text) {
    const card = cards.querySelector(`.move-card[data-m="${move}"]`);
    card && card.classList.add('teach');
    msg.innerHTML = text;
    const vals = await sample(2500);
    card && card.classList.remove('teach');
    return vals;
  }
  async function doCalibrateVowels() {
    msg.textContent = 'Relax your face…';
    const rest = median(await sample(1500));
    if (!alive) return;
    const withTurn = movesForLevel(level).includes('turn');
    const today = new Date().toLocaleDateString('en-CA');
    const saved = app.store.lastCalibration('vowels');
    if (saved && new Date(saved.date).toLocaleDateString('en-CA') === today && (!withTurn || saved.eeh)) {
      gestures.setVowels({ rest, ooh: saved.ooh, eeh: saved.eeh || 0.3 }); msg.textContent = ''; return;
    }
    const oohVals = await shapeCheck('go', 'Now a big <b>“ooh”</b> shape<br><small>no sound needed</small>');
    if (!alive) return;
    const ooh = Math.max(0.08, pct(oohVals.map((v) => vowelScores(v, rest).ooh), 0.85));
    let eeh = 0;
    if (withTurn) {
      msg.textContent = 'Relax…'; await sleep(900);
      if (!alive) return;
      const eehVals = await shapeCheck('turn', 'Now a big <b>“eeh”</b> shape<br><small>no sound needed</small>');
      if (!alive) return;
      eeh = Math.max(0.08, pct(eehVals.map((v) => vowelScores(v, rest).eeh), 0.85));
    }
    const vc = { rest, ooh, eeh: eeh || 0.3 };
    app.store.addCalibration('vowels', { ooh, ...(eeh ? { eeh } : {}) });
    gestures.setVowels(vc);
    msg.textContent = 'Thanks! Relax…';
    await sleep(1200);
    msg.textContent = '';
  }

  function loadLevel() {
    lvl = makeLevel(level);
    board = createBoard(lvl);
    wrap.replaceChildren(board.el);
    lvText.textContent = `Level ${level}`;
    buildCards(lvl.moves);
    energy.hidden = !lvl.hunger;
    updateEnergy();
  }
  function updateEnergy() { if (lvl.hunger) efill.style.width = (board.state.energy / lvl.hunger) * 100 + '%'; }

  // Play one puzzle; resolves when the beetle is out.
  async function play() {
    msg.textContent = level === 1 ? 'Ooh, then relax' : '';
    for (;;) {
      while (alive && !fireQueue) await sleep(40);
      if (!alive) return false;
      const m = fireQueue; fireQueue = null; busy = true;
      const res = await board.act(m);
      updateEnergy();
      busy = false;
      if (res === 'out') return true;
      if (res === 'locked') msg.textContent = 'Eat the fly first!';
      else if (res === 'blocked') msg.textContent = 'Bump! Try turning';
      else if (res === 'tired') {
        msg.textContent = 'Too hungry! Let\'s try again';
        await sleep(2000); board.reset(); updateEnergy(); msg.textContent = '';
      } else msg.textContent = '';
    }
  }

  (async () => {
    loadLevel();
    // New moves are introduced one at a time with a demo.
    for (const m of movesForLevel(level)) if (!seen.has(m)) await showDemo(m);
    if (!alive) return;
    await waitTap(el, { float: true });
    if (!alive) return;
    started = true;
    await calibrateVowels();
    if (!alive) return;
    let solved = 0;
    const startLevel = level;
    while (alive && solved < PUZZLES) {
      const ok = await play();
      if (!alive || !ok) return;
      solved++;
      msg.textContent = ['Out you go!', 'Well done!', 'Brilliant!'][solved % 3];
      level++;
      app.store.saveProfile({ beetleLevel: level });
      await sleep(2500);
      if (solved >= PUZZLES) break;
      const newMoves = movesForLevel(level).filter((m) => MOVE_INTRO[m] === level && !seen.has(m));
      loadLevel();
      gestures.setMoves(movesForLevel(level));
      if (newMoves.length) {
        // a brand-new move: show its demo first
        for (const m of newMoves) await showDemo(m);
        if (newMoves.includes('turn')) await calibrateVowels();
      }
    }
    if (!alive) return;
    const summary = { solved, startLevel, level };
    const progress = recordGame('beetle', summary);
    app.go('results', { game: 'beetle', summary, progress });
  })();

  return () => { alive = false; unsub(); hum.stop(); };
}
