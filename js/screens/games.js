// Games menu, split into Voice games and Face games. Locked tiles show why:
// a level number (not reached yet) or the two warm-up faces (do today's warm-ups first).
import { h } from '../ui/dom.js';
import { GAMES, lockReason } from '../progress.js';

const SECTIONS = [
  { type: 'voice', icon: '🗣️', title: 'Voice' },
  { type: 'face', icon: '🙂', title: 'Face' },
];

export function games(app) {
  app.dose = null; // choosing from the menu leaves the daily flow
  const tile = (g) => {
    const why = lockReason(g);
    const badge = why === 'level' ? `<span class="lock" aria-label="Unlocks at level ${g.unlock}">🔒<b>${g.unlock}</b></span>`
      : why === 'warmup' ? '<span class="lock warm" aria-label="Do today&#39;s warm-ups first">😮😁</span>' : '';
    return `<button class="tile ${g.color}${why ? ' locked' : ''}${why === 'warmup' ? ' needs-warmup' : ''}" data-id="${g.id}" data-why="${why || ''}">
      <span class="tile-icon">${g.icon}</span><span class="tile-title">${g.title}</span>${badge}</button>`;
  };
  const el = h(`
    <section class="screen">
      <h2 class="page-title">Games</h2>
      ${SECTIONS.map((s) => `
        <div class="games-section ${s.type}">
          <h3 class="section-title"><span>${s.icon}</span>${s.title}</h3>
          <div class="tiles">${GAMES.filter((g) => g.type === s.type).map(tile).join('')}</div>
        </div>`).join('')}
    </section>`);
  app.root.append(el);
  el.querySelectorAll('.tile').forEach((t) => {
    t.onclick = () => {
      if (!t.dataset.why) return app.playGame(t.dataset.id);
      if (t.dataset.why === 'warmup') { t.classList.remove('nudge'); void t.offsetWidth; t.classList.add('nudge'); }
    };
  });
}
