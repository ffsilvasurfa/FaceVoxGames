// App shell: a tiny screen router plus the shared input engine.
import { Engine } from './engine/engine.js';
import { store } from './store.js';
import { start } from './screens/start.js';
import { home } from './screens/home.js';
import { intro } from './screens/intro.js';
import { calibrate } from './screens/calibrate.js';
import { aah } from './screens/aah.js';
import { smile } from './screens/smile.js';
import { results } from './screens/results.js';
import { settings } from './screens/settings.js';

const SCREENS = { start, home, intro, calibrate, aah, smile, results, settings };
let cleanup = null;

const app = {
  root: document.getElementById('app'),
  engine: new Engine(document.getElementById('camera')),
  store,
  go(name, params = {}) {
    if (typeof cleanup === 'function') cleanup();
    cleanup = null;
    app.root.replaceChildren();
    app.screen = name;
    cleanup = SCREENS[name](app, params);
    window.scrollTo(0, 0);
  },
};
window.app = app; // handy for debugging in the console
app.go('start');
