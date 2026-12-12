// Slim vertical level bar: live voice level, with a line showing where voice starts to count.
// Turns green while voice counts. Range follows the room's background level.
import { clamp } from './dom.js';

export function createLevelBar() {
  const el = document.createElement('div');
  el.className = 'levelbar';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = '<div class="lb-fill"></div><div class="lb-line"></div><span class="lb-icon">🔊</span>';
  const fill = el.querySelector('.lb-fill'), line = el.querySelector('.lb-line');
  function update(f, threshold) {
    const lo = threshold - 14, hi = threshold + 22; // the line sits ~40% up the bar
    const pos = (db) => clamp((db - lo) / (hi - lo));
    fill.style.height = (pos(f.db) * 100).toFixed(1) + '%';
    line.style.bottom = (pos(threshold) * 100).toFixed(1) + '%';
    el.classList.toggle('on', f.db > threshold);
  }
  return { el, update };
}
