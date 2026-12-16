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
// Bright, cheerful face colours for 'Well done!' (one picked at random each time).
const BRIGHT = [
  { fill: '#ffd54a', blush: '#e0505a' }, // sunny yellow
  { fill: '#ff8a7a', blush: '#c2273a' }, // coral red
  { fill: '#d9a066', blush: '#a8432f' }, // warm brown
];
export const brightFace = (state, cls) => mascot(state, cls, BRIGHT[Math.floor(Math.random() * BRIGHT.length)]);
