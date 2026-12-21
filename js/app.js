// App shell: a tiny screen router, the shared input engine, and the bottom menu.
import { Engine } from './engine/engine.js';
import { store } from './store.js';
import { ICONS } from './ui/icons.js';
import { music } from './ui/music.js';
import { resetGates } from './ui/ready.js';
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
import { golfDemo } from './screens/golf-demo.js';
import { plane } from './screens/plane.js';
import { tower } from './screens/tower.js';
import { wordsearch } from './screens/wordsearch.js';
import { ladder } from './screens/ladder.js';
import { cow } from './screens/cow.js';
import { pet } from './screens/pet.js';
import { drive } from './screens/drive.js';
import { beetle } from './screens/beetle.js';
import { voyage } from './screens/voyage.js';
import { bowling } from './screens/bowling.js';
import { sing } from './screens/sing.js';
import { ships } from './screens/ships.js';
import { slots } from './screens/slots.js';
import { simon } from './screens/simon.js';
import { crossword } from './screens/crossword.js';
import { faceMirror } from './screens/mirror.js';

const SCREENS = { home, name, games, stats, intro, calibrate, aah, smile, results, settings, newgame, doseDone, sudoku, golf, sudokuTrain, golfDemo, plane, stack: tower, words: wordsearch, ladder, beetle, cow, pet, drive, voyage, bowling, sing, ships, slots, simon, crossword, moves: faceMirror };
// Which menu item is highlighted on each screen.
const SECTION = { home: 'home', name: 'home', calibrate: 'home', newgame: 'home', doseDone: 'home', stats: 'stats', settings: 'stats' };
let cleanup = null;
// Screens that are part of playing: each gets the exit button (and the skip button in the daily dose).
const PLAY_SCREENS = ['intro', 'calibrate', 'aah', 'smile', 'sudoku', 'sudokuTrain', 'golf', 'golfDemo', 'plane', 'stack', 'words', 'ladder', 'beetle', 'cow', 'pet', 'drive', 'voyage', 'bowling', 'sing', 'ships', 'slots', 'simon', 'crossword', 'moves'];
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
    // Quick practice before every Sudoku and a quick demo before every Golf (each has a skip button).
    else if (id === 'sudoku') app.go('sudokuTrain', { cal });
    else if (id === 'golf') app.go('golfDemo', { cal });
    else if (id === 'plane' || id === 'stack' || id === 'words' || id === 'ladder' || id === 'cow' || id === 'drive' || id === 'voyage' || id === 'bowling' || id === 'ships') app.go(id, { cal, demo: true });
    else app.go(id, { cal });
  },
  // Show the one real camera video inside a screen (phones can't reliably show the same camera
  // in two video elements: the face tracker's copy stops). Put it back when the screen closes.
  // A help bar when a face game is open but the camera picture is black.
  watchCamera() {
    if (app.camWatch) return;
    const bar = document.createElement('div');
    bar.className = 'cam-dark'; bar.hidden = true;
    bar.innerHTML = '<span class="cam-dark-i">📷⚫</span><span>The camera picture is black. Is the camera covered, or open in another app?</span><button class="cam-switch" aria-label="Try another camera">🔄 📷</button>';
    document.body.append(bar);
    bar.querySelector('button').onclick = async () => { try { await app.engine.switchCamera(); } catch (e) { console.warn(e); } };
    app.camWatch = setInterval(() => {
      const inSlot = app.engine && app.engine.video.classList.contains('in-slot');
      bar.hidden = !(inSlot && app.engine.cameraDark);
    }, 500);
  },
  showCamera(slot) {
    app.watchCamera();
    const v = app.engine.video;
    slot.append(v); v.classList.add('in-slot'); v.play().catch(() => {});
  },
  hideCamera() {
    const v = app.engine.video;
    if (!v.classList.contains('in-slot')) return;
    document.body.append(v); v.classList.remove('in-slot'); v.play().catch(() => {});
  },
  // Leave the game now: back to the Games list (or Home, from the daily dose).
  exitGame() {
    const fromDose = !!app.dose;
    app.dose = null;
    app.go(fromDose ? 'home' : 'games');
  },
  doseTrail() { return ''; }, // (step icons removed: they confused testers)
  go(name, params = {}) {
    // Theme music on quiet screens only; never during videos, calibration or games (it would reach the mic).
    const quiet = MUSIC_SCREENS.includes(name);
    if (quiet) music.setWanted(true); else music.stopNow();
    if (typeof cleanup === 'function') cleanup();
    resetGates();
    app.hideCamera();
    cleanup = null;
    app.root.replaceChildren();
    app.screen = name;
    cleanup = SCREENS[name](app, params);
    // Every game (and its intro, demo and calibration) has an exit button in the top-left corner, above
    // everything else, so nobody is ever stuck in a game or a full-screen demo. Escape does the same.
    const inGame = PLAY_SCREENS.includes(name);
    // During the daily dose, a skip button lets people move on from any step without starting again.
    const skip = app.dose && inGame && name !== 'calibrate';
    // (has-skip makes room at the top of the screen for the corner buttons.)
    document.body.classList.toggle('has-skip', inGame);
    document.body.classList.toggle('has-dose-skip', !!skip);
    if (inGame) {
      const x = document.createElement('button');
      x.className = 'exit-btn';
      x.setAttribute('aria-label', app.dose ? 'Stop and go home' : 'Leave this game');
      x.innerHTML = '<span aria-hidden="true">✕</span>';
      x.onclick = () => app.exitGame();
      app.root.append(x);
    }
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
    // Music on/off button: on the home screen, under the play arrow (see home.js).
    const slot = app.root.querySelector('#music-slot');
    if (slot) {
      const m = document.createElement('button');
      m.className = 'music-btn';
      const show = () => { m.textContent = music.muted ? '🔇' : '🎵'; m.classList.toggle('off', music.muted); m.setAttribute('aria-label', music.muted ? 'Turn music on' : 'Turn music off'); };
      show();
      m.onclick = () => { music.setMuted(!music.muted); store.saveSettings({ musicOn: !music.muted }); show(); };
      slot.replaceWith(m);
    }
    window.scrollTo(0, 0);
  },
};
// Escape (keyboard, or a switch/remote that sends it) leaves a game too.
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && PLAY_SCREENS.includes(app.screen)) app.exitGame();
});
window.app = app; // handy for debugging in the console
// Music starts off (phones block it until a tap); the player turns it on with the 🎵 button.
music.init(!store.settings().musicOn);
app.go('home');
