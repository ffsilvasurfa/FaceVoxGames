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
