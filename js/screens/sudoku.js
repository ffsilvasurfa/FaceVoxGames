// Aah Sudoku (4x4). The game picks the square (flashing yellow). The player picks the number
// by how long they sustain an 'aah': a watch-style dial split into quarters fills while they
// hold it, each quarter is the next number (1-4), and stopping selects it.
// Gentle on volume: any aah at the user's normal speaking level counts; loudness never matters.
import { h, $, sleep } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { Feedback } from '../ui/feedback.js';
import { AAH_FACE } from '../ui/art.js';
import { createDial } from '../ui/dial.js';
import { makePuzzle } from '../games/sudoku-grid.js';
import { voiceGate } from '../engine/voice.js';
import { createLevelBar } from '../ui/levelbar.js';

export function sudoku(app, { cal }) {
  const Z = CONFIG.sudoku, A = CONFIG.aah;
  const gate = voiceGate(cal, app.engine);

  // More empty squares as the player's Sudoku level rises.
  const { solution, grid, order } = makePuzzle(Math.min(10, Z.blanks + gameLevel('sudoku') - 1));
  const el = h(`
    <section class="screen sudoku">
      <div class="counter" id="count"></div>
      <div class="sdk-grid" id="grid">
        ${grid.map((row, r) => row.map((v, c) => `<div class="cell${v ? ' given' : ''}" data-r="${r}" data-c="${c}">${v || ''}</div>`).join('')).join('')}
      </div>
      <div class="sdk-play"><div class="sdk-cue" id="cue"></div><div id="dialwrap"></div><div id="lbwrap"></div></div>
      <p class="feedback big" id="msg"></p>
    </section>`);
  app.root.append(el);
  const cellEl = (r, c) => el.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
  const dial = createDial({ period: 4 * Z.stepMs / 1000, quarters: true });
  $(el, '#dialwrap').append(dial.el);
  const lb = createLevelBar();
  $(el, '#lbwrap').append(lb.el);
  const cue = $(el, '#cue'), count = $(el, '#count');
  const fb = new Feedback($(el, '#msg'), 2000);

  let alive = true, cur = null;
  const stats = { voicedMs: 0, wrong: 0 };

  const unsub = app.engine.onFrame((f) => {
    lb.update(f, gate.threshold(f));
    if (cur) track(cur, f);
  });

  function track(s, f) {
    const voiced = gate.voiced(f);
    if (s.phase === 'waiting' && voiced) { s.phase = 'voicing'; s.lastVoiced = f.now; cue.classList.add('quiet'); fb.text(''); }
    if (s.phase !== 'voicing') return;
    if (voiced) {
      s.lastVoiced = f.now;
      s.ms = Math.min(4 * Z.stepMs, s.ms + f.dt);
      stats.voicedMs += f.dt;
    }
    dial.update(s.ms / 1000, voiced ? 'good' : 'low');
    if (f.now - s.lastVoiced > A.endAfterSilenceMs) s.phase = 'ended';
  }

  async function askCell(r, c, i) {
    const cell = cellEl(r, c);
    cell.classList.add('target');
    count.textContent = `${i + 1}/${order.length}`;
    let tries = 0;
    while (alive) {
      cue.innerHTML = AAH_FACE;
      cue.classList.remove('quiet');
      dial.update(0);
      cur = { phase: 'waiting', ms: 0 };
      while (alive && cur.phase !== 'ended') await sleep(40);
      if (!alive) return;
      const n = Math.floor(cur.ms / Z.stepMs);
      cur = null;
      if (!n) { fb.text('Longer aah'); await sleep(1200); continue; }
      cell.textContent = n;
      if (n === solution[r][c]) {
        cell.classList.remove('target', 'hint');
        cell.classList.add('filled', 'pop');
        fb.say('repDone', true);
        await sleep(1100);
        return;
      }
      // Wrong: gentle shake and clear. After two misses, show the answer faintly in the square.
      tries++; stats.wrong++;
      cell.classList.add('wrong');
      fb.text('Try again');
      await sleep(900);
      cell.classList.remove('wrong');
      cell.textContent = '';
      if (tries >= 2) { cell.dataset.hint = solution[r][c]; cell.classList.add('hint'); }
    }
  }

  (async () => {
    fb.text("Let's go!");
    await sleep(1200);
    for (let i = 0; i < order.length && alive; i++) await askCell(...order[i], i);
    if (!alive) return;
    count.textContent = '';
    cue.innerHTML = '<div class="cue-emoji">🎉</div>';
    fb.text('Solved!');
    await sleep(1600);
    const summary = { cells: order.length, wrong: stats.wrong, voicedSec: stats.voicedMs / 1000 };
    const progress = recordGame('sudoku', summary);
    app.go('results', { game: 'sudoku', summary, progress });
  })();

  return () => { alive = false; unsub(); };
}
