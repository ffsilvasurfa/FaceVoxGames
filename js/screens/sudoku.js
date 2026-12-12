// Aah Sudoku (4x4). The game picks the square (flashing yellow). The player picks the number
// by how long they sustain an 'aah': a watch-style dial split into quarters fills while they
// hold it. Each quarter has a coloured zone in its middle; stop while the hand is in a zone
// to choose that number. Stopping between zones doesn't count (no penalty: just try again).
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
  const ZONE_COLORS = ['#7cc8ff', '#ffd54a', '#8fe08a', '#ff9fc4'];
  const zones = [1, 2, 3, 4].map((n) => ({ from: (n - 1 + 0.2) / 4, to: (n - 0.2) / 4, label: n, color: ZONE_COLORS[n - 1] }));
  const fullMs = 4 * Z.stepMs;
  const dial = createDial({ period: fullMs / 1000, zones });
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
      s.ms = Math.min(zones[3].to * fullMs, s.ms + f.dt); // the hand stops at the end of the 4 zone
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
      if (!tries && i > 0) fb.text('Aah… stop on your number');
      dial.update(0);
      cur = { phase: 'waiting', ms: 0 };
      while (alive && cur.phase !== 'ended') await sleep(40);
      if (!alive) return;
      const frac = cur.ms / fullMs;
      const z = zones.findIndex((zz) => frac >= zz.from - 0.005 && frac <= zz.to + 0.005);
      const n = z + 1;
      const heard = cur.ms > 300;
      cur = null;
      if (!n) { fb.text(heard ? 'Stop in a colour' : 'Aah…'); await sleep(1400); continue; }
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
    // Simple instruction: aah moves the hand, stop in a colour to pick its number.
    fb.text('Aah… stop on your number');
    await sleep(2500);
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
