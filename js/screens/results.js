// End-of-game: celebration, three big icon tiles, and two buttons.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { MASCOT } from '../ui/art.js';

const pct = (x) => Math.round(x * 100) + '%';

export function results(app, { game, summary: s, prevBest, progress = { stars: 0 } }) {
  let best, tiles;
  if (game === 'aah') {
    best = prevBest > 0 && s.bestHold > prevBest;
    tiles = [['⏱️', s.bestHold.toFixed(1) + 's', 'Longest hold'], ['🎯', pct(s.zonePct), 'On target'], ['〰️', pct(s.steadyPct), 'Steady']];
  } else if (game === 'golf') {
    best = false;
    tiles = [['⛳', `${s.score}/${s.maxScore}`, 'Score'], ['🏆', String(s.holesInOne), 'Holes in one']];
  } else if (game === 'sudoku') {
    best = false;
    tiles = [['✅', `${s.cells}/${s.cells}`, 'Squares filled'], ['⏱️', Math.round(s.voicedSec) + 's', 'Aah time']];
  } else {
    best = prevBest > 0 && s.peakRaw > prevBest;
    tiles = [['😁', `${s.repsReached}/${s.reps}`, 'Smiles held'], ['⭐', pct(s.peakPct), 'Biggest smile']];
  }
  const el = h(`
    <section class="screen center">
      ${app.doseTrail()}
      <div class="hero-row compact">${MASCOT}<div class="bubble">${best ? 'New best! 🎉' : 'Well done!'}</div></div>
      ${game === 'aah' || game === 'smile' ? '' : `<div class="stars-row" aria-label="${progress.stars} of 3 stars">${[1, 2, 3].map((n) => `<span class="${n <= progress.stars ? 'on' : ''}" style="animation-delay:${n * 0.25}s">★</span>`).join('')}</div>`}
      ${progress.levelUp ? `<div class="levelup">⬆️ Level ${progress.levelUp}!${(progress.newlyUnlocked || []).map((g) => ` <span class="unlocked">🔓 ${g.icon} ${g.title}</span>`).join('')}</div>` : ''}
      <div class="stats">
        ${tiles.map(([i, v, k]) => `<div class="stat" aria-label="${k}"><div class="stat-i">${i}</div><div class="stat-v">${v}</div></div>`).join('')}
      </div>
      <div class="row">
        <button class="round-btn" id="again" aria-label="Play again">↻</button>
        <button class="go-btn small" id="done" aria-label="Back to games">${ICONS.next}</button>
      </div>
    </section>`);
  app.root.append(el);
  $(el, '#done').onclick = () => (app.dose ? app.nextDose() : app.go('games'));
  $(el, '#again').onclick = () => app.go(game, { cal: app.store.lastCalibration(game === 'smile' ? 'face' : 'voice') });
}
