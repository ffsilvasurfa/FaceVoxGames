// Aah Sudoku (4x4). The game picks the square (flashing yellow). The player picks the number
// with a sustained 'aah' on the zone dial (see zone-picker.js). A miss resets the hand at once;
// a wrong number shakes and clears; Skip square fills in the answer and moves on.
// Gentle on volume: any aah at the user's normal speaking level counts.
import { waitTap } from '../ui/ready.js';
import { h, $, sleep } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { Feedback } from '../ui/feedback.js';
import { aahFace } from '../ui/art.js';
import { sfx } from '../ui/sound.js';
import { makePuzzle } from '../games/sudoku-grid.js';
import { createZonePicker } from '../games/zone-picker.js';

export function sudoku(app, { cal, started = false }) {
  const Z = CONFIG.sudoku;
  // More empty squares as the player's Sudoku level rises.
  const { solution, grid, order } = makePuzzle(Math.min(10, Z.blanks + gameLevel('sudoku') - 1));
  const el = h(`
    <section class="screen sudoku">
      <div class="sdk-head"><button class="icon-btn" id="help" aria-label="Practise picking numbers">?</button><div class="counter" id="count"></div><span class="spacer"></span></div>
      <div class="sdk-grid" id="grid">
        ${grid.map((row, r) => row.map((v, c) => `<div class="cell${v ? ' given' : ''}" data-r="${r}" data-c="${c}">${v || ''}</div>`).join('')).join('')}
      </div>
      <div class="sdk-play"><div class="sdk-cue" id="cue"></div><div id="dialwrap"></div><div id="lbwrap"></div></div>
      <div class="sdk-foot"><p class="feedback big" id="msg"></p><button class="btn skip-square" id="skipsq" aria-label="Skip this square">⏩</button></div>
    </section>`);
  app.root.append(el);
  const cellEl = (r, c) => el.querySelector(`.cell[data-r="${r}"][data-c="${c}"]`);
  const picker = createZonePicker(app, cal);
  $(el, '#dialwrap').append(picker.dial.el);
  $(el, '#lbwrap').append(picker.levelBar.el);
  const cue = $(el, '#cue'), count = $(el, '#count');
  const fb = new Feedback($(el, '#msg'), 2000);
  $(el, '#help').onclick = () => app.go('sudokuTrain', { cal });
  let alive = true, skipRequested = false;
  $(el, '#skipsq').onclick = () => { skipRequested = true; picker.cancel(); };
  const stats = { wrong: 0, skipped: 0 };

  async function askCell(r, c, i) {
    const cell = cellEl(r, c);
    cell.classList.add('target');
    count.textContent = `${i + 1}/${order.length}`;
    let tries = 0;
    skipRequested = false;
    while (alive) {
      cue.innerHTML = aahFace();
      cue.classList.remove('quiet');
      const n = await picker.pick({ onStart: () => { cue.classList.add('quiet'); fb.text(''); } });
      if (!alive) return;
      if (skipRequested || n === null) {
        // Skip square: show the answer and move on.
        stats.skipped++;
        cell.textContent = solution[r][c];
        cell.classList.remove('target');
        cell.classList.add('skipped');
        await sleep(700);
        return;
      }
      if (!n) { fb.text('Missed, try again'); continue; } // hand already reset
      cell.textContent = n;
      if (n === solution[r][c]) {
        cell.classList.remove('target', 'hint');
        cell.classList.add('filled', 'pop');
        sfx.pop();
        fb.say('repDone', true);
        await sleep(1600);
        return;
      }
      // Wrong: quick shake and clear. After two misses, show the answer faintly in the square.
      tries++; stats.wrong++;
      cell.classList.add('wrong');
      fb.text('Try again');
      await sleep(600);
      cell.classList.remove('wrong');
      cell.textContent = '';
      if (tries >= 2) { cell.dataset.hint = solution[r][c]; cell.classList.add('hint'); }
    }
  }

  (async () => {
    // One PLAY (unless the practice screen's PLAY already started it).
    if (!started) await waitTap($(el, '#dialwrap'));
    if (!alive) return;
    fb.text('Aah… stop on your number');
    await sleep(2000);
    for (let i = 0; i < order.length && alive; i++) await askCell(...order[i], i);
    if (!alive) return;
    count.textContent = '';
    cue.innerHTML = '<div class="cue-emoji">🎉</div>';
    fb.text('Solved!');
    await sleep(1600);
    const summary = { cells: order.length, wrong: stats.wrong, skipped: stats.skipped, voicedSec: picker.voicedMs / 1000 };
    const progress = recordGame('sudoku', summary);
    app.go('results', { game: 'sudoku', summary, progress });
  })();

  return () => { alive = false; picker.destroy(); };
}
