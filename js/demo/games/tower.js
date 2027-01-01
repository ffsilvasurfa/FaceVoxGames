// The web demo of Smile Tower: its words, its screens, and nothing from any other game.
import { startDemo } from '../demo-app.js';
import { tower } from '../../screens/tower.js';

startDemo({
  title: 'Smile Tower', icon: '🧱', uses: '📷 Camera',
  how: ['Smile, and the new block slides across.', 'Relax, and it drops onto the tower.', 'Only the part that lands on the block below stays, so line them up and build as high as you can.'],
  start: ['stack', { demo: true }],
  screens: { stack: tower }, needs: { stack: 'face' },
});
