// Character artwork. Everything uses the same Pebble guide face (js/ui/inkfaces.js),
// so the face that welcomes you is the face that shows you what to do.
import { createInkFace } from './inkfaces.js';

// Static guide face as HTML, in a given pose. cls sets the size/role (e.g. 'mascot', 'cue-face').
export function mascot(state = {}, cls = 'mascot', opts = {}) {
  const c = createInkFace('pebble', { label: 'FaceVox guide', ...opts });
  c.update(state);
  c.el.classList.add(...cls.split(' '));
  return c.el.outerHTML;
}
// Relaxed, mouth closed: shown just before the 'aah' cue, and for 'Quiet' and 'Relax'.
export const neutralFace = () => mascot({}, 'cue-face still');
// Mouth wide open, saying 'aah'.
export const aahFace = () => mascot({ open: 1 }, 'cue-face aahing');
// Big smile.
export const smileFace = () => mascot({ smileL: 1, smileR: 1 }, 'cue-face still');
// Cheerful face colours for 'Well done!': the rainbow, faded a little (one picked at random each time).
// No browns or skin-like tones, so the face never reads as a particular skin colour.
const BRIGHT = [
  { fill: '#f4a3a3', blush: '#c2273a' }, // red
  { fill: '#f9c08a', blush: '#c2273a' }, // orange
  { fill: '#fbe38e', blush: '#e0505a' }, // yellow
  { fill: '#b5e2a8', blush: '#e0505a' }, // green
  { fill: '#a9d4f2', blush: '#e0505a' }, // blue
  { fill: '#c3b5ec', blush: '#c2273a' }, // indigo
  { fill: '#e3b3e6', blush: '#c2273a' }, // violet
];
export const brightFace = (state, cls) => mascot(state, cls, BRIGHT[Math.floor(Math.random() * BRIGHT.length)]);

// 'Well done!' celebration: a line-art starburst with soft rainbow confetti (no face).
// Clean black rays to match the Pebble's line style; the colour comes from the confetti.
const SOFT = ['#f4a3a3', '#f9c08a', '#fbe38e', '#b5e2a8', '#a9d4f2', '#c3b5ec', '#e3b3e6'];
export function celebration(text = 'Well done!') {
  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2, r0 = i % 2 ? 62 : 54, r1 = i % 2 ? 84 : 96;
    return `<line x1="${(100 + Math.cos(a) * r0).toFixed(1)}" y1="${(100 + Math.sin(a) * r0).toFixed(1)}" x2="${(100 + Math.cos(a) * r1).toFixed(1)}" y2="${(100 + Math.sin(a) * r1).toFixed(1)}"/>`;
  }).join('');
  const bits = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2 + (i % 3) * 0.2, d = 70 + (i * 37) % 30;
    const x = (100 + Math.cos(a) * d).toFixed(1), y = (100 + Math.sin(a) * d).toFixed(1);
    const c = SOFT[i % SOFT.length], rot = (i * 47) % 180;
    const shape = i % 3 === 0 ? `<circle r="5" fill="${c}"/>` : i % 3 === 1 ? `<rect x="-6" y="-3" width="12" height="6" rx="2" fill="${c}" transform="rotate(${rot})"/>` : `<path d="M0 -6 L5 4 L-5 4Z" fill="${c}" transform="rotate(${rot})"/>`;
    return `<g class="cf" style="--dx:${(Math.cos(a) * 26).toFixed(1)}px;--dy:${(Math.sin(a) * 26).toFixed(1)}px;animation-delay:${(i % 6) * 0.05}s"><g transform="translate(${x} ${y})">${shape}</g></g>`;
  }).join('');
  return `<div class="celebrate" role="img" aria-label="${text}">
    <svg viewBox="-20 -20 240 240" overflow="visible">
      <g class="cf-rays" stroke="#1d1d1f" stroke-width="3.5" stroke-linecap="round">${rays}</g>
      ${bits}
    </svg>
    <div class="celebrate-text${text.length > 12 ? ' long' : ''}">${text}</div>
  </div>`;
}
