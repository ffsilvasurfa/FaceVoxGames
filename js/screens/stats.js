// Progress: visual only. Streak flame, and this week's practice as stacked bars per game.
import { h, $ } from '../ui/dom.js';

const SERIES = [
  { type: 'aah', icon: '😮', color: '#2f8fe0', label: 'Aah' },
  { type: 'smile', icon: '😁', color: '#c98a00', label: 'Smile' },
  { type: 'play', icon: '🎲', color: '#8a63d2', label: 'Games', types: ['sudoku', 'golf'] },
];

export function stats(app) {
  const s = app.store;
  const streak = s.streak();
  const sessions = s.sessions();
  const dayKey = (d) => new Date(d).toLocaleDateString('en-CA');

  // Last 7 days ending today.
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const k = dayKey(d);
    const counts = Object.fromEntries(SERIES.map((x) => [x.type, sessions.filter((v) => (x.types || [x.type]).includes(v.type) && dayKey(v.date) === k).length]));
    return { d, counts, total: Object.values(counts).reduce((a, b) => a + b, 0), today: i === 6 };
  });
  const max = Math.max(3, ...days.map((d) => d.total));

  // Chart geometry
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
      // 2px surface gap between stacked segments; rounded top only on the top segment.
      return `<rect x="${x}" y="${y + 1}" width="${bw}" height="${Math.max(0, hgt - 2)}" rx="4" fill="${ser.color}"/>`;
    }).join('');
    const tip = `${d.d.toLocaleDateString(undefined, { weekday: 'long' })}: ` + SERIES.map((x) => `${x.label} ${d.counts[x.type]}`).join(', ');
    return `<g class="bar${d.today ? ' today' : ''}"><title>${tip}</title>
      <rect x="${x - gap / 2}" y="${top}" width="${bw + gap}" height="${base - top + 30}" fill="transparent"/>
      ${segs}
      ${d.total ? `<text x="${x + bw / 2}" y="${y - 6}" class="bar-val">${d.total}</text>` : ''}
      <text x="${x + bw / 2}" y="${base + 22}" class="bar-day">${d.d.toLocaleDateString(undefined, { weekday: 'narrow' })}</text></g>`;
  }).join('');

  const el = h(`
    <section class="screen">
      <header class="bar"><span></span><button class="icon-btn" id="settings" aria-label="Settings">⚙︎</button></header>
      <div class="streak-big" aria-label="${streak} days in a row">
        <span class="flame">🔥</span><span class="streak-n">${streak}</span>
      </div>
      <div class="week-dots" aria-hidden="true">
        ${days.map((d) => `<i class="${d.total ? 'on' : ''}${d.today ? ' today' : ''}"></i>`).join('')}
      </div>
      <div class="chart-card">
        <svg viewBox="0 0 ${W} ${H}" class="week-chart" role="img" aria-label="Games played each day this week">
          <line x1="0" x2="${W}" y1="${base}" y2="${base}" class="axis"/>
          ${bars}
        </svg>
        <div class="legend">${SERIES.map((x) => `<span><i style="background:${x.color}"></i>${x.icon}</span>`).join('')}</div>
      </div>
    </section>`);
  app.root.append(el);
  $(el, '#settings').onclick = () => app.go('settings');
}
