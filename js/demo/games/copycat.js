// The web page for trying Copycat: its words, its screens, and nothing from any other game.
// Not on the public demos list (demos/index.html) or in tools/demos/export-site.mjs.
import { startDemo } from '../demo-app.js';
import { simon } from '../../screens/simon.js';

startDemo({
  title: 'Copycat', icon: '🐱', uses: '📷 Camera',
  how: ['The sandy cat pulls some faces.', 'The blue cat is you. Copy the faces back.', 'Each time you get them right, there is one more to remember.'],
  start: ['simon', {}],
  screens: { simon }, needs: {},
});
