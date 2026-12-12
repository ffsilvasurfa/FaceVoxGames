// Games: a menu of every game. Locked games show the level that unlocks them.
import { h } from '../ui/dom.js';
import { GAMES, isUnlocked } from '../progress.js';

export function games(app) {
  app.dose = null; // choosing from the menu leaves the daily flow
  const el = h(`
    <section class="screen">
      <h2 class="page-title">Games</h2>
      <div class="tiles">
        ${GAMES.map((g) => {
          const open = isUnlocked(g);
          return `<button class="tile ${g.color}${open ? '' : ' locked'}" data-id="${g.id}" ${open ? '' : 'aria-disabled="true"'}>
            <span class="tile-icon">${g.icon}</span>
            <span class="tile-title">${g.title}</span>
            ${open ? '' : `<span class="lock" aria-label="Unlocks at level ${g.unlock}">🔒<b>${g.unlock}</b></span>`}
          </button>`;
        }).join('')}
      </div>
    </section>`);
  app.root.append(el);
  el.querySelectorAll('.tile:not(.locked)').forEach((t) => { t.onclick = () => app.playGame(t.dataset.id); });
}
