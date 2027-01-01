// The web demo of the Smile warm-up: its words, its screens, and nothing from any other game.
import { startDemo } from '../demo-app.js';
import { intro } from '../../screens/intro.js';
import { smile } from '../../screens/smile.js';

startDemo({
  title: 'Smile Warm-up', icon: '😁', uses: '📷 Camera',
  how: ['Sarah-Jane, a speech and language therapist, explains the exercise in a short video.', 'Then it’s your turn: your biggest smile, held, then relax.', 'The face on screen copies your smile, so even a small smile shows.'],
  start: ['intro', { game: 'smile', full: true }],
  screens: { intro, smile }, needs: { smile: 'face' },
});
