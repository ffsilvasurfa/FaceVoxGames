// The web demo of Spoken Crossword: its words, its screens, and nothing from any other game.
import { startDemo } from '../demo-app.js';
import { crossword } from '../../screens/crossword.js';

startDemo({
  title: 'Spoken Crossword', icon: '✏️', uses: '🎤 Microphone',
  how: ['A small crossword of everyday words.', 'Read the clue, then say the whole answer out loud. No spelling, no typing.', 'Stuck? Say “next”, or wait for a letter to appear.'],
  privacy: 'This demo saves nothing. Your browser turns your spoken answers into text, which may use Google’s or Apple’s speech service. Nothing else leaves your device.',
  start: ['crossword', {}],
  screens: { crossword },
});
