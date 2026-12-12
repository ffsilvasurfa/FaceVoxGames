// Games: a menu of every game. Games not built yet (or not unlocked) are greyed out.
import { h, $ } from '../ui/dom.js';

const GAMES = [
  { id: 'aah', title: 'Aah', icon: '😮', color: 'blue' },
  { id: 'smile', title: 'Smile', icon: '😁', color: 'yellow' },
  { id: 'sudoku', title: 'Sudoku', icon: '🔢', color: 'teal' },
  { id: 'golf', title: 'Golf', icon: '⛳', color: 'green' },
  { id: 'plane', title: 'Plane', icon: '✈️', color: 'purple', locked: true },
  { id: 'football', title: 'Football', icon: '⚽', color: 'teal', locked: true },
  { id: 'stack', title: 'Stack', icon: '🧱', color: 'pink', locked: true },
  { id: 'crowd', title: 'Crowd', icon: '🏟️', color: 'blue', locked: true },
];

export function games(app) {
  app.dose = null; // choosing from the menu leaves the daily flow
  const el = h(`
    <section class="screen">
      <h2 class="page-title">Games</h2>
      <div class="tiles">
        ${GAMES.map((g) => `
          <button class="tile ${g.color}${g.locked ? ' locked' : ''}" data-id="${g.id}" ${g.locked ? 'aria-disabled="true"' : ''}>
            <span class="tile-icon">${g.icon}</span>
            <span class="tile-title">${g.title}</span>
            ${g.locked ? '<span class="lock" aria-label="Locked">🔒</span>' : ''}
          </button>`).join('')}
      </div>
    </section>`);
  app.root.append(el);
  el.querySelectorAll('.tile:not(.locked)').forEach((t) => {
    t.onclick = async () => {
      if (!(await app.ensureEngine())) return;
      const game = t.dataset.id;
      // Games use the latest calibration; if there has never been one, calibrate first.
      const cal = app.store.lastCalibration(game === 'smile' ? 'face' : 'voice');
      if (!cal) return app.go('calibrate', { next: 'games' });
      // Aah and Smile open with the therapist's video; the others go straight in.
      if (game === 'aah' || game === 'smile') app.go('intro', { game });
      else app.go(game, { cal });
    };
  });
}
