import { ICONS } from '../ui/icons.js';
// Progress: visual only. Level, streak, this week's games, and each game's level and best.
import { h, $ } from '../ui/dom.js';
import { GAMES, isUnlocked, playerLevel, levelProgress, totalStars, gameLevel, highScore } from '../progress.js';

const SERIES = [
  { type: 'aah', icon: `<span class="legend-svg">${ICONS.aah}</span>`, color: '#2f8fe0', label: 'Aah' },
  { type: 'smile', icon: `<span class="legend-svg">${ICONS.smile}</span>`, color: '#c98a00', label: 'Smile' },
  { type: 'play', icon: `<span class="legend-svg">${ICONS.games}</span>`, color: '#8a63d2', label: 'Games', types: ['sudoku', 'golf', 'plane', 'stack', 'words', 'ladder', 'crossword', 'beetle', 'cow', 'pet', 'drive', 'ships'] },
];

// What each game's best number means.
const BEST_LABEL = { aah: 'Longest aah', smile: 'Biggest smile', golf: 'Best golf score', sudoku: 'Best Sudoku', plane: 'Most hoops', stack: 'Widest tower top', words: 'Word Search level', ladder: 'Word Ladder level', crossword: 'Crosswords done', cow: 'Best show jumping', drive: 'Fastest drive', pet: 'Pet growth', beetle: 'Beetle level', ships: 'Battleships wins' };

export function stats(app) {
  const s = app.store;
  const streak = s.streak();
  const sessions = s.sessions();
  const dayKey = (d) => new Date(d).toLocaleDateString('en-CA');
  const level = playerLevel(), prog = levelProgress(), stars = totalStars();

  // Last 7 days ending today, stacked by game type.
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const k = dayKey(d);
    const counts = Object.fromEntries(SERIES.map((x) => [x.type, sessions.filter((v) => (x.types || [x.type]).includes(v.type) && dayKey(v.date) === k).length]));
    return { d, counts, total: Object.values(counts).reduce((a, b) => a + b, 0), today: i === 6 };
  });
  const max = Math.max(3, ...days.map((d) => d.total));
  const W = 340, H = 200, base = 168, top = 22, bw = 30, gap = (W - 7 * bw) / 8;
  const unit = (base - top) / max;
  const bars = days.map((d, i) => {
    const x = gap + i * (bw + gap);
    let y = base;
    const segs = SERIES.map((ser) => {
      const n = d.counts[ser.type];
      if (!n) return '';
      const hgt = n * unit;
      y -= hgt;
      return `<rect x="${x}" y="${y + 1}" width="${bw}" height="${Math.max(0, hgt - 2)}" rx="4" fill="${ser.color}"/>`;
    }).join('');
    const tip = `${d.d.toLocaleDateString(undefined, { weekday: 'long' })}: ` + SERIES.map((x) => `${x.label} ${d.counts[x.type]}`).join(', ');
    return `<g class="bar${d.today ? ' today' : ''}"><title>${tip}</title>
      <rect x="${x - gap / 2}" y="${top}" width="${bw + gap}" height="${base - top + 30}" fill="transparent"/>
      ${segs}
      ${d.total ? `<text x="${x + bw / 2}" y="${y - 6}" class="bar-val">${d.total}</text>` : ''}
      <text x="${x + bw / 2}" y="${base + 22}" class="bar-day">${d.d.toLocaleDateString(undefined, { weekday: 'narrow' })}</text></g>`;
  }).join('');

  const played = GAMES.filter((g) => isUnlocked(g) && g.kind !== 'tool');
  const el = h(`
    <section class="screen">
      <header class="bar"><button class="icon-btn" id="settings" aria-label="Settings">⚙︎</button><span></span></header>
      <div class="top-badges">
        <div class="level-card" aria-label="Level ${level}. ${Math.round(prog * 5)} of 5 stars to the next level">
          <div class="lv-title">Level ${level}</div>
          <div class="lv-slots">${[0, 1, 2, 3, 4].map((i) => `<span class="${i < Math.round(prog * 5) ? 'on' : ''}">★</span>`).join('')}<span class="lv-next">→ ${level + 1}</span></div>
        </div>
        <div class="streak-big" aria-label="${streak} days in a row"><span class="flame">🔥</span><span class="streak-n">${streak}</span></div>
      </div>
      <div class="chart-card">
        <svg viewBox="0 0 ${W} ${H}" class="week-chart" role="img" aria-label="Games played each day this week">
          <line x1="0" x2="${W}" y1="${base}" y2="${base}" class="axis"/>
          ${bars}
        </svg>
        <div class="legend">${SERIES.map((x) => `<span><i style="background:${x.color}"></i>${x.icon}</span>`).join('')}</div>
      </div>
      <div class="game-rows">
        ${played.map((g) => {
          const hs = highScore(g.id);
          return `<div class="game-row"><span class="mini-tile ${g.color}">${g.icon}</span>
            <span class="gr-what">${BEST_LABEL[g.id] || 'Best'}${g.kind === 'warmup' ? '' : `<small>Level ${gameLevel(g.id)}</small>`}</span>
            <span class="gr-hs">${hs || '–'}</span></div>`;
        }).join('')}
      </div>
    </section>`);
  app.root.append(el);
  $(el, '#settings').onclick = () => app.go('settings');
}
