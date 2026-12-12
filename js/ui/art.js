// Character artwork. Everything uses the same blue teddy mascot (js/ui/character.js),
// so the face that welcomes you is the face that shows you what to do.
import { createCharacter } from './character.js';

// Static mascot as HTML, in a given pose. cls sets the size/role (e.g. 'mascot', 'cue-face').
export function mascot(state = {}, cls = 'mascot') {
  const c = createCharacter('mascot');
  c.update(state);
  c.el.classList.add(...cls.split(' '));
  return c.el.outerHTML;
}
// Relaxed, mouth closed: shown just before the 'aah' cue.
export const neutralFace = () => mascot({}, 'cue-face still');
// Mouth wide open, saying 'aah', with sound waves.
export const aahFace = () => mascot({ open: 1 }, 'cue-face aahing');
