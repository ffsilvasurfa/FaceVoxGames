// Visual timer, like the second hand on a watch: a hand sweeps round and the
// face fills in behind it. One full turn = `period` seconds; after that it keeps
// going round in a deeper colour, so long holds still feel rewarding.
// zones: optional [{ from, to, label, color }] as fractions of a turn, drawn as coloured
// bands round the edge; the band the hand is in lights up.
export function createDial({ period = 10, size = 'big', quarters = false, zones = null } = {}) {
  const arc = (r0, r1, a0, a1) => {
    const p = (r, a) => `${100 + Math.sin(a * 2 * Math.PI) * r} ${100 - Math.cos(a * 2 * Math.PI) * r}`;
    const large = a1 - a0 > 0.5 ? 1 : 0;
    return `M${p(r1, a0)} A${r1} ${r1} 0 ${large} 1 ${p(r1, a1)} L${p(r0, a1)} A${r0} ${r0} 0 ${large} 0 ${p(r0, a0)} Z`;
  };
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
      ${zones ? zones.map((z, i) => {
        const m = (z.from + z.to) / 2;
        return `<path d="${arc(50, 90, z.from, z.to)}" fill="${z.color}" class="dial-zone" data-z="${i}"/>
          <text x="${100 + Math.sin(m * 2 * Math.PI) * 70}" y="${100 - Math.cos(m * 2 * Math.PI) * 70 + 12}" class="dial-q zone-label" data-z="${i}">${z.label}</text>`;
      }).join('') : ''}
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
    if (zones) {
      const inZone = laps > 0 ? -1 : zones.findIndex((z) => f >= z.from && f <= z.to);
      el.querySelectorAll('[data-z]').forEach((n) => n.classList.toggle('in', +n.dataset.z === inZone));
    }
    if (quarters) {
      const done = laps > 0 ? 4 : Math.floor(f * 4);
      el.querySelectorAll('.dial-q').forEach((t) => t.classList.toggle('reached', +t.dataset.q <= done));
    }
  }
  update(0);
  return { el, update };
}
