// App shell: a tiny screen router, the shared input engine, and the bottom menu.
import { Engine } from './engine/engine.js';
import { store } from './store.js';
import { ICONS } from './ui/icons.js';
import { music } from './ui/music.js';
import { game, pickDailyGame } from './progress.js';
import { home } from './screens/home.js';
import { name } from './screens/name.js';
import { games } from './screens/games.js';
import { stats } from './screens/stats.js';
import { intro } from './screens/intro.js';
import { calibrate } from './screens/calibrate.js';
import { aah } from './screens/aah.js';
import { smile } from './screens/smile.js';
import { results } from './screens/results.js';
import { settings } from './screens/settings.js';
import { newgame, doseDone } from './screens/dose.js';
import { sudoku } from './screens/sudoku.js';
import { sudokuTrain } from './screens/sudoku-train.js';
import { golf } from './screens/golf.js';

const SCREENS = { home, name, games, stats, intro, calibrate, aah, smile, results, settings, newgame, doseDone, sudoku, golf, sudokuTrain };
// Which menu item is highlighted on each screen.
const SECTION = { home: 'home', name: 'home', calibrate: 'home', newgame: 'home', doseDone: 'home', stats: 'stats', settings: 'stats' };
let cleanup = null;
const MUSIC_SCREENS = ['home', 'name', 'games', 'stats', 'settings', 'results', 'doseDone', 'newgame'];

// Short message banner, used when there is no status line on screen.
function toast(text) {
  if (!/^(We need|Something)/.test(text)) return; // progress messages aren't worth a banner
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), 6000);
}

const nav = document.createElement('nav');
nav.className = 'bottom-nav';
nav.innerHTML = `
  <button data-go="home" aria-label="Home">${ICONS.home}</button>
  <button data-go="games" aria-label="Games">${ICONS.games}</button>
  <button data-go="stats" aria-label="Progress">${ICONS.stats}</button>`;
document.body.append(nav);
nav.addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.go === 'games' && !(await app.ensureEngine())) return;
  app.dose = null; // using the menu leaves the daily flow
  app.go(b.dataset.go);
});

const app = {
  root: document.getElementById('app'),
  engine: new Engine(document.getElementById('camera')),
  store,
  // Camera and mic need a tap to start; every route into a game passes through here.
  async ensureEngine(onStatus = toast) {
    if (app.engine.running) return true;
    try {
      await app.engine.start(onStatus);
      return true;
    } catch (err) {
      console.error(err);
      const msg = err && err.name === 'NotAllowedError'
        ? 'We need the camera and microphone. Please allow them and try again.'
        : 'Something went wrong starting the camera or microphone: ' + (err.message || err);
      onStatus(msg);
      return false;
    }
  },
  // Daily dose: the guided flow from the home arrow.
  // calibrate (if not done today) -> aah warm-up -> smile warm-up -> a new game -> done.
  dose: null,
  // Steps: the two warm-ups, then a random unlocked game (picked when the dose starts).
  get DOSE() { return app.dose ? app.dose.steps : []; },
  startDose(askName) {
    const today = new Date().toLocaleDateString('en-CA');
    // Every press of the arrow starts with the warm-ups (the skip button moves on from any step).
    app.dose = { i: -1, steps: [game('aah'), game('smile'), pickDailyGame()] };
    const calToday = ['voice', 'face'].every((k) => {
      const c = store.lastCalibration(k);
      return c && new Date(c.date).toLocaleDateString('en-CA') === today;
    });
    if (askName) app.go('name');
    else if (!calToday) app.go('calibrate', { next: 'dose' });
    else app.nextDose();
  },
  nextDose() {
    if (!app.dose) return app.go('games');
    const step = app.DOSE[++app.dose.i];
    store.saveDose({ date: new Date().toLocaleDateString('en-CA'), i: app.dose.i, steps: app.DOSE.map((s) => s.id) });
    if (!step) { app.dose = null; return app.go('doseDone'); }
    app.playGame(step.id);
  },
  // Start a game: calibrate first if there has never been one; Aah and Smile open with the therapist video.
  async playGame(id) {
    if (!(await app.ensureEngine())) return;
    const g = game(id);
    const cal = store.lastCalibration(g.cal);
    if (!cal) return app.go('calibrate', { next: app.dose ? 'dose-retry' : 'games' });
    if (id === 'aah' || id === 'smile') app.go('intro', { game: id });
    // First time: practise picking numbers before the puzzle.
    else if (id === 'sudoku' && !store.profile().sudokuTrained) app.go('sudokuTrain', { cal });
    else app.go(id, { cal });
  },
  doseTrail() { return ''; }, // (step icons removed: they confused testers)
  go(name, params = {}) {
    // Theme music on quiet screens only; never during videos, calibration or games (it would reach the mic).
    const quiet = MUSIC_SCREENS.includes(name);
    if (quiet) music.setWanted(true); else music.stopNow();
    if (typeof cleanup === 'function') cleanup();
    cleanup = null;
    app.root.replaceChildren();
    app.screen = name;
    cleanup = SCREENS[name](app, params);
    // During the daily dose, a skip button lets people move on from any step without starting again.
    const skip = app.dose && ['intro', 'aah', 'smile', 'sudoku', 'sudokuTrain', 'golf'].includes(name);
    document.body.classList.toggle('has-skip', !!skip);
    if (skip) {
      const b = document.createElement('button');
      b.className = 'skip-btn';
      b.setAttribute('aria-label', 'Skip to the next one');
      b.innerHTML = '⏭';
      b.onclick = () => app.nextDose();
      app.root.append(b);
    }
    const section = SECTION[name] || (app.dose ? 'home' : 'games');
    for (const b of nav.children) b.classList.toggle('active', b.dataset.go === section);
    if (quiet) {
      const m = document.createElement('button');
      m.className = 'music-btn';
      const show = () => { m.textContent = music.muted ? '🔇' : '🎵'; m.setAttribute('aria-label', music.muted ? 'Turn music on' : 'Turn music off'); };
      show();
      m.onclick = () => { music.setMuted(!music.muted); store.saveSettings({ musicOff: music.muted }); show(); };
      app.root.append(m);
    }
    window.scrollTo(0, 0);
  },
};
window.app = app; // handy for debugging in the console
music.init(store.settings().musicOff);
app.go('home');
