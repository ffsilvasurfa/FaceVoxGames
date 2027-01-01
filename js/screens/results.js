// End-of-game screen. Warm-ups: just "Well done!" and a big play button on to the next step.
// Games: stars, a level-up/unlock message, the score, and again / next buttons.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { celebration } from '../ui/art.js';
import { sfx } from '../ui/sound.js';
import { game as gameInfo } from '../progress.js';
import { SONGS } from '../games/songs.js';

export function results(app, { game, summary: s, prevBest, progress = { stars: 0 } }) {
  const warmup = game === 'aah' || game === 'smile';
  const again = () => app.go(game, { cal: app.store.lastCalibration((gameInfo(game) || {}).cal || 'voice') });
  const next = () => (app.dose ? app.nextDose() : app.go('games'));

  if (warmup) {
    // What comes next in today's dose decides the call to action.
    const upcoming = app.dose ? app.DOSE[app.dose.i + 1] : null;
    const cta = !upcoming ? '' : upcoming.id === 'smile' ? "Let's smile!" : "Let's play!";
    const el = h(`
      <section class="screen center results warm">
        ${celebration()}
        ${cta ? `<p class="headline cta">${cta}</p>` : ''}
        <button class="go-btn continue-btn" id="done" aria-label="${cta || 'Next'}">${ICONS.cont}</button>
        ${app.dose ? '' : '<button class="round-btn" id="again" aria-label="Play again">↻</button>'}
      </section>`);
    app.root.append(el);
    sfx.fanfare();
    $(el, '#done').onclick = next;
    if (!app.dose) $(el, '#again').onclick = again;
    return;
  }

  // Fruit Stall has no 'play again' button: a session is a fixed number of spins (gambling-safe design).
  const noAgain = game === 'slots';
  let tiles;
  if (game === 'moves') tiles = [['🪞', `${s.parts}`, 'Face parts moved'], ['🎯', s.eased ? String(s.eased) : '✔', s.eased ? 'Goals eased' : 'All goals reached']];
  else if (game === 'simon') tiles = [['🐱', String(s.longest), 'Longest run copied']];
  else if (game === 'beetle') tiles = [['🪲', String(s.solved), 'Puzzles solved'], ['⬆️', String(s.level), 'Beetle level']];
  else if (game === 'slots') tiles = [['🪙', `+${s.coins}`, 'Coins this time'], [s.bestFruit || '🍒', `×${s.best}`, 'Best row'], ['🫙', String(s.jar), 'Coins in your jar']];
  else if (game === 'cow') tiles = [['🐎', `${s.clean}/${s.total}`, 'Big-smile jumps']];
  else if (game === 'drive') tiles = [['⏱', `${s.time ?? '–'}s`, 'Journey time'], ['🪪', String(s.points ?? 0), 'Points on licence']];
  else if (game === 'voyage') tiles = s.treasure ? [['🐍', `🪙 ${s.coins}`, 'Necklace found']] : [['🛂', `${s.stamps}/9`, 'Stamps'], ['🏴‍☠️', s.beatPirates ? '🏆' : '😅', 'Pirates'], ['🪙', String(s.coins), 'Gold']];
  else if (game === 'pet') tiles = [['🐾', s.happy ? '💛' : '🙂', 'Pet happy'], ['🌱', String(s.stage), 'Growth']];
  else if (game === 'crossword') tiles = [['✏️', `${s.said}/${s.total}`, 'Answers said'], ['⏭', String(s.shown || 0), 'Answers shown']];
  else if (game === 'ladder') {
    tiles = [['🪜', `${s.solved}/${s.total}`, 'Ladders climbed'], ['⏭', String(s.skips || 0), 'Skips']];
    const week = app.store.sessions().filter((x) => x.type === 'ladder' && Date.now() - new Date(x.date) < 7 * 86400000);
    if (week.length && week.every((x) => !x.skips)) tiles.push(['🏅', '✔', 'No skips this week']);
  }
  else if (game === 'sing') { const sg = SONGS.find((x) => x.id === s.song); tiles = [[sg ? sg.icon : '🎤', `${s.verses}`, 'Verses sung'], ['🎤', String(app.store.sessions().filter((x) => x.type === 'sing').length), 'Songs sung so far']]; }
  else if (game === 'ships') tiles = [['📸', `${s.found}/${s.total}`, 'Sea creatures snapped'], ['🎯', String(s.tries), 'Tries'], ...(s.best ? [['🏆', s.record ? 'New!' : String(s.best), s.record ? 'New best' : 'Best so far']] : [])];
  else if (game === 'words') tiles = [['🔤', `${s.words}/${s.total}`, 'Words found']];
  else if (game === 'bowling') tiles = [['🎳', `${s.score}/${s.maxScore}`, 'Pins'], ['💥', String(s.strikes), 'Strikes'], ['✨', String(s.spares), 'Spares']];
  else if (game === 'plane') tiles = [['⭕', `${s.hoops}/${s.total}`, 'Hoops']];
  else if (game === 'golf') tiles = [['⛳', `${s.score}/${s.maxScore}`, 'Score'], ['🏆', String(s.holesInOne), 'Holes in one']];
  else if (game === 'stack') tiles = [['🧱', String(s.blocks ?? 0), 'Blocks']];
  else tiles = [['✅', `${s.cells}/${s.cells}`, 'Squares filled']];
  const el = h(`
    <section class="screen center results">
      ${celebration()}
      <div class="stars-row" aria-label="${progress.stars} of 3 stars">${[1, 2, 3].map((n) => `<span class="${n <= progress.stars ? 'on' : ''}" style="animation-delay:${n * 0.25}s">★</span>`).join('')}</div>
      ${progress.levelUp ? `<div class="levelup">⬆️ Level ${progress.levelUp}!${(progress.newlyUnlocked || []).map((g) => ` <span class="unlocked">🔓 ${g.icon} ${g.title}</span>`).join('')}</div>` : ''}
      ${game === 'stack' && s.height != null ? towerCompare(s) : `<div class="stats">
        ${tiles.map(([i, v, k]) => `<div class="stat" aria-label="${k}"><div class="stat-i">${i}</div><div class="stat-v">${v}</div></div>`).join('')}
      </div>`}
      <div class="row">
        ${noAgain ? '' : '<button class="round-btn" id="again" aria-label="Play again">↻</button>'}
        <button class="go-btn small continue-btn" id="done" aria-label="Next">${ICONS.cont}</button>
      </div>
    </section>`);
  app.root.append(el);
  if (game === 'golf') document.body.classList.add('comic'); // the comic album look, like the game itself
  if (progress.levelUp) sfx.levelUp(); else sfx.fanfare();
  $(el, '#done').onclick = next;
  if (!noAgain) $(el, '#again').onclick = again;
  return () => { if (game === 'golf') document.body.classList.remove('comic'); };
}

// Tower: two little brick walls side by side, this game's height next to your best before it.
// A new record gets the trophy; otherwise a dashed line shows how far there is to go.
function towerCompare({ height, best = 0, record }) {
  const top = Math.max(height, best, 1), rows = 12;              // draw at most 12 rows; scale taller walls down
  const toRows = (n) => (n <= 0 ? 0 : Math.max(1, Math.round((n / top) * rows)));
  const RH = 14, BW = 70, H = rows * RH;
  const wall = (n, x, cls) => Array.from({ length: toRows(n) }, (_, r) => {
    const y = H - (r + 1) * RH, off = r % 2 ? BW / 4 : 0;
    return `<rect class="${cls}" x="${x + off}" y="${y + 1}" width="${BW / 2 - 2}" height="${RH - 2}" rx="3"/>`
      + `<rect class="${cls}" x="${x + off + BW / 2}" y="${y + 1}" width="${BW / 2 - 2 - off}" height="${RH - 2}" rx="3"/>`
      + (off ? `<rect class="${cls}" x="${x}" y="${y + 1}" width="${off - 2}" height="${RH - 2}" rx="3"/>` : '');
  }).join('');
  const bestY = H - toRows(best) * RH;
  const label = record ? 'New record' : best ? `Wall ${height} bricks high, best ${best}` : `Wall ${height} bricks high`;
  return `<div class="tower-compare" aria-label="${label}">
    <svg viewBox="-10 -34 ${best ? 230 : 110} ${H + 74}" role="img">
      ${wall(height, 10, 'b-now')}
      <text x="${10 + BW / 2}" y="${H - toRows(height) * RH - 8}" class="t-now">${record ? '🏆 ' : ''}${height}</text>
      <text x="${10 + BW / 2}" y="${H + 30}" class="t-k">Now</text>
      ${best ? `${wall(best, 120, 'b-best')}
      <text x="${120 + BW / 2}" y="${bestY - 8}" class="t-best">${best}</text>
      <text x="${120 + BW / 2}" y="${H + 30}" class="t-k">${record ? 'Old best' : 'Best'}</text>
      ${record ? '' : `<line x1="0" x2="200" y1="${bestY}" y2="${bestY}" class="l-best"/>`}` : ''}
      <line x1="0" x2="${best ? 200 : 90}" y1="${H}" y2="${H}" class="l-ground"/>
    </svg>
  </div>`;
}
