// Visual timer, like the second hand on a watch: a hand sweeps round and the
// face fills in behind it. One full turn = `period` seconds; after that it keeps
// going round in a deeper colour, so long holds still feel rewarding.
export function createDial({ period = 10, size = 'big', quarters = false } = {}) {
  const el = document.createElement('div');
  el.className = 'dial ' + size;
  el.innerHTML = `
    <svg viewBox="0 0 200 200" aria-hidden="true">
      <circle cx="100" cy="100" r="92" class="dial-face"/>
      <path class="dial-lap"/>
      <path class="dial-fill"/>
      ${Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * 2 * Math.PI, r1 = i % 3 ? 80 : 72;
        return `<line x1="${100 + Math.sin(a) * r1}" y1="${100 - Math.cos(a) * r1}" x2="${100 + Math.sin(a) * 88}" y2="${100 - Math.cos(a) * 88}" class="dial-tick"/>`;
      }).join('')}
      ${quarters ? [0, 1, 2, 3].map((q) => {
        const a = (q / 4) * 2 * Math.PI, m = ((q + 0.5) / 4) * 2 * Math.PI;
        return `<line x1="100" y1="100" x2="${100 + Math.sin(a) * 92}" y2="${100 - Math.cos(a) * 92}" class="dial-quarter"/>
          <text x="${100 + Math.sin(m) * 54}" y="${100 - Math.cos(m) * 54 + 13}" class="dial-q" data-q="${q + 1}">${q + 1}</text>`;
      }).join('') : ''}
      <line x1="100" y1="100" x2="100" y2="22" class="dial-hand"/>
      <circle cx="100" cy="100" r="9" class="dial-hub"/>
    </svg>`;
  const fill = el.querySelector('.dial-fill'), lap = el.querySelector('.dial-lap'), hand = el.querySelector('.dial-hand');
  const wedge = (f) => {
    if (f <= 0) return '';
    if (f >= 1) return 'M100 8 A92 92 0 1 1 99.99 8 Z';
    const a = f * 2 * Math.PI;
    return `M100 100 L100 8 A92 92 0 ${f > 0.5 ? 1 : 0} 1 ${100 + Math.sin(a) * 92} ${100 - Math.cos(a) * 92} Z`;
  };
  function update(seconds, state = '') {
    const turns = Math.max(0, seconds) / period;
    const laps = Math.floor(turns), f = turns - laps;
    lap.setAttribute('d', laps > 0 ? wedge(1) : '');
    fill.setAttribute('d', wedge(f));
    el.dataset.laps = Math.min(laps, 2);
    el.dataset.state = state;
    hand.setAttribute('transform', `rotate(${f * 360} 100 100)`);
    if (quarters) {
      const done = laps > 0 ? 4 : Math.floor(f * 4);
      el.querySelectorAll('.dial-q').forEach((t) => t.classList.toggle('reached', +t.dataset.q <= done));
    }
  }
  update(0);
  return { el, update };
}
