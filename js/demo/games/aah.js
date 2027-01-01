// The web demo of the Aah warm-up: its words, its screens, and nothing from any other game.
import { startDemo } from '../demo-app.js';
import { intro } from '../../screens/intro.js';
import { aah } from '../../screens/aah.js';

startDemo({
  title: 'Aah Warm-up', icon: '😮', uses: '🎤 Microphone',
  how: ['Sarah-Jane, a speech and language therapist, explains the exercise in a short video.', 'Then it’s your turn: a long, steady “aah”.', 'The bar shows your voice, and the dial shows how long you held it.'],
  start: ['intro', { game: 'aah', full: true }],
  screens: { intro, aah }, needs: { aah: 'voice' },
});
