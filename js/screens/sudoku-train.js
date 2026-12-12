// Sudoku onboarding: practise picking numbers on the dial.
// "Say aah to select [flashing number]" -> "You selected N!" -> after 3 correct, "Try Sudoku".
import { waitTap } from '../ui/ready.js';
import { h, $, sleep } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { sfx } from '../ui/sound.js';
import { createZonePicker } from '../games/zone-picker.js';

export function sudokuTrain(app, { cal }) {
  const el = h(`
    <section class="screen center train">
      <h2 class="game-title">Practice</h2>
      <p class="headline" id="say"></p>
      <div class="train-dial"><div id="dialwrap"></div><div id="lbwrap"></div></div>
      <div class="train-score" id="score"></div>
      <button class="go-btn small" id="go" aria-label="Try Sudoku" hidden>${ICONS.next}</button>
      <button class="btn skip-train" id="skiptrain" aria-label="Skip practice, go to Sudoku">⏩ <span class="mini-grid">1 2<br>3 4</span></button>
    </section>`);
  app.root.append(el);
  const picker = createZonePicker(app, cal);
  $(el, '#dialwrap').append(picker.dial.el);
  $(el, '#lbwrap').append(picker.levelBar.el);
  const say = $(el, '#say'), score = $(el, '#score'), go = $(el, '#go');
  const flashZone = (n) => picker.dial.el.querySelectorAll('[data-z]').forEach((z) => z.classList.toggle('flash', +z.dataset.z === n - 1));
  const big = (n) => `<span class="flash-num">${n}</span>`;
  const NEED = 3;
  let alive = true, correct = 0;
  const showScore = () => { score.innerHTML = Array.from({ length: NEED }, (_, i) => `<span class="${i < correct ? 'on' : ''}">✔</span>`).join(''); };
  showScore();

  $(el, '#skiptrain').onclick = () => { app.store.saveProfile({ sudokuTrained: true }); app.go('sudoku', { cal }); };
  go.onclick = () => { app.store.saveProfile({ sudokuTrained: true }); app.go('sudoku', { cal }); };

  (async () => {
    say.innerHTML = 'Pick a number with aah';
    await waitTap($(el, '.train-dial'), { float: true });
    if (!alive) return;
    let target = 1 + Math.floor(Math.random() * 4), retry = false;
    while (alive && correct < NEED) {
      say.innerHTML = `${retry ? 'Try again! ' : ''}Say aah to select ${big(target)}`;
      flashZone(target);
      const n = await picker.pick({ onStart: () => {} });
      if (!alive || n === null) return;
      flashZone(0);
      say.innerHTML = n ? `You selected ${big(n)}!` : 'Missed! The hand goes back to the start.';
      await sleep(1500);
      if (n === target) {
        correct++; showScore(); retry = false; sfx.pop();
        let next; do { next = 1 + Math.floor(Math.random() * 4); } while (next === target);
        target = next;
      } else retry = true;
    }
    if (!alive) return;
    // The dial isn't used any more here, so take it away and just show the way on.
    picker.cancel();
    $(el, '.train-dial').hidden = true;
    $(el, '#skiptrain').hidden = true;
    sfx.fanfare();
    say.textContent = 'Try Sudoku!';
    go.hidden = false;
  })();

  return () => { alive = false; picker.destroy(); };
}
