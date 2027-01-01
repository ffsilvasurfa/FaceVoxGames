// Stand-alone web demos (demos/<game>/index.html): one game each, for the FaceVox website.
// They reuse the app's own game screens, but nothing is saved (window.FACEVOX_DEMO puts the store in
// memory-only mode), there is no menu, progress or daily dose, and each page opens on a short
// "what this is" card with one Start button. The page sets window.FACEVOX_DEMO_GAME to pick the game,
// and window.FACEVOX_STANDALONE for a single-game copy (tools/demos/export-game.sh) with no link to other demos.
import { Engine } from '../engine/engine.js';
import { store } from '../store.js';
import { ICONS } from '../ui/icons.js';
import { resetGates } from '../ui/ready.js';
import { h, $ } from '../ui/dom.js';
import { createInkFace } from '../ui/inkfaces.js';
import { intro } from '../screens/intro.js';
import { calibrate } from '../screens/calibrate.js';
import { aah } from '../screens/aah.js';
import { smile } from '../screens/smile.js';
import { results } from '../screens/results.js';
import { golf } from '../screens/golf.js';
import { golfDemo } from '../screens/golf-demo.js';
import { tower } from '../screens/tower.js';
import { crossword } from '../screens/crossword.js';
import { simon } from '../screens/simon.js';

export const WEBSITE = 'https://facevoxgames.research.londonmet.ac.uk/';
const PLACE = 'Put your phone or computer about an arm’s length away, at face height, in a quiet room.';
const PRIVATE = 'This demo saves nothing. The camera and microphone are only used live, on your device. Nothing is recorded or sent anywhere.';

// What each demo page shows before Start, and where Start goes.
export const DEMOS = {
  tower: {
    title: 'Smile Tower', icon: '🧱', uses: '📷 Camera',
    how: ['Smile, and the new block slides across.', 'Relax, and it drops onto the tower.', 'Only the part that lands on the block below stays, so line them up and build as high as you can.'],
    start: ['stack', { demo: true }],
  },
  golf: {
    title: 'Aah Golf', video: 'optional', // the camera is only for the yellow face, which copies yours
    start: ['golfDemo', {}],
    welcome: golfStart, // its own start screen, in Fiona's words
    privacy: 'This game saves nothing. The microphone moves the ball, and the camera lets the yellow face copy yours. Both are only used live, on your device. Nothing is recorded or sent anywhere. You can play without a camera.',
  },
  crossword: {
    title: 'Spoken Crossword', icon: '✏️', uses: '🎤 Microphone',
    how: ['A small crossword of everyday words.', 'Read the clue, then say the whole answer out loud. No spelling, no typing.', 'Stuck? Say “next”, or wait for a letter to appear.'],
    privacy: 'This demo saves nothing. Your browser turns your spoken answers into text, which may use Google’s or Apple’s speech service. Nothing else leaves your device.',
    start: ['crossword', {}],
  },
  // Not on the public demos list: a quick way to try Copycat (demos/copycat/).
  copycat: {
    title: 'Copycat', icon: '🐱', uses: '📷 Camera',
    how: ['The sandy cat pulls some faces.', 'The blue cat is you. Copy the faces back.', 'Each time you get them right, there is one more to remember.'],
    start: ['simon', {}],
  },
  aah: {
    title: 'Aah Warm-up', icon: '😮', uses: '🎤 Microphone',
    how: ['Sarah-Jane, a speech and language therapist, explains the exercise in a short video.', 'Then it’s your turn: a long, steady “aah”.', 'The bar shows your voice, and the dial shows how long you held it.'],
    start: ['intro', { game: 'aah', full: true }],
  },
  smile: {
    title: 'Smile Warm-up', icon: '😁', uses: '📷 Camera',
    how: ['Sarah-Jane, a speech and language therapist, explains the exercise in a short video.', 'Then it’s your turn: your biggest smile, held, then relax.', 'The face on screen copies your smile, so even a small smile shows.'],
    start: ['intro', { game: 'smile', full: true }],
  },
};

// Which calibration each game screen needs. A game opened without one calibrates (just that half) first.
// (Golf doesn't: it learns your voice level on its practice hole, so "How to play" goes straight to the demo.)
const NEEDS = { stack: 'face', smile: 'face', aah: 'voice' };
const SCREENS = { welcome: DEMOS[globalThis.FACEVOX_DEMO_GAME]?.welcome || welcome, intro, calibrate, aah, smile, results, golf, golfDemo, stack: tower, crossword, simon };

const which = DEMOS[globalThis.FACEVOX_DEMO_GAME] ? globalThis.FACEVOX_DEMO_GAME : 'tower';
const info = DEMOS[which];
document.title = `${info.title} · FaceVox Games demo`;

function toast(text) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), 6000);
}

let cleanup = null;
const app = {
  root: document.getElementById('app'),
  engine: new Engine(document.getElementById('camera')),
  store,
  demoSite: true,
  dose: null,
  DOSE: [],
  nextDose() { app.go('welcome'); },
  doseTrail() { return ''; },
  async ensureEngine(onStatus = toast) {
    if (app.engine.running) return true;
    try {
      await app.engine.start(onStatus, { video: info.video ?? true });
      return true;
    } catch (err) {
      console.error(err);
      onStatus(err && err.name === 'NotAllowedError'
        ? (info.video === 'optional' ? 'Please allow the microphone, then try again.' : 'This demo needs the camera and microphone. Please allow them and press Start again.')
        : 'Something went wrong starting the camera or microphone: ' + (err.message || err));
      return false;
    }
  },
  // (Same as the app: the one camera video moves into a screen's slot; phones can't show it twice.)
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
  playGame() { app.go('welcome'); },
  go(name, params = {}) {
    if (!SCREENS[name]) name = 'welcome'; // the app's menu screens (games, home) aren't in a demo: back to the start
    // A game with no calibration yet calibrates first (only the half it needs), then opens.
    const need = NEEDS[name];
    if (need && !params.cal) {
      const cal = store.lastCalibration(need);
      if (cal) params = { ...params, cal };
      else return show('calibrate', { only: need, then: () => app.go(name, params) });
    }
    // No levels or unlocks in a demo: they'd point to games that aren't here.
    if (name === 'results' && params.progress) params = { ...params, progress: { ...params.progress, levelUp: 0, newlyUnlocked: [] } };
    show(name, params);
  },
};

function show(name, params) {
  if (typeof cleanup === 'function') cleanup();
  resetGates();
  app.hideCamera();
  cleanup = null;
  app.root.replaceChildren();
  app.screen = name;
  cleanup = SCREENS[name](app, params);
  // Always a way out, as in the app: ✕ in the top-left corner (or Escape) goes back to this demo's start card.
  // (has-skip makes room at the top of the screen for the corner button.)
  const inGame = name !== 'welcome' && name !== 'results';
  document.body.classList.toggle('has-skip', inGame);
  if (inGame) {
    const x = document.createElement('button');
    x.className = 'exit-btn';
    x.setAttribute('aria-label', 'Stop and go back to the start');
    x.innerHTML = '<span aria-hidden="true">✕</span>';
    x.onclick = () => app.go('welcome');
    app.root.append(x);
  }
  window.scrollTo(0, 0);
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && app.screen !== 'welcome') app.go('welcome'); });

// The start card: what the game is, how to play, what it uses, and one big Start.
function welcome(app) {
  const el = h(`
    <section class="screen demo-welcome">
      <p class="demo-brand"><a href="${WEBSITE}" target="_blank" rel="noopener">FaceVox Games</a> · free demo</p>
      <div class="demo-hero"><div id="guide"></div><h1 class="demo-title"><span aria-hidden="true">${info.icon}</span> ${info.title}</h1></div>
      <ol class="demo-how">${info.how.map((t) => `<li>${t}</li>`).join('')}</ol>
      <p class="demo-place">📏 ${PLACE}</p>
      <div class="demo-start">
        <button class="go-btn" id="go" aria-label="Start">${ICONS.next}</button>
        <p class="demo-uses">${info.uses}</p>
        <p class="status" id="status"></p>
      </div>
      <p class="demo-private">🔒 ${info.privacy || PRIVATE}</p>
      <p class="demo-more">${globalThis.FACEVOX_STANDALONE ? '' : '<a href="demos/">More demos</a> · '}<a href="${WEBSITE}" target="_blank" rel="noopener">About FaceVox Games</a></p>
    </section>`);
  app.root.append(el);
  const g = createInkFace('pebble', { label: 'FaceVox guide' });
  g.el.classList.add('mascot', 'hello');
  $(el, '#guide').replaceWith(g.el);
  let alive = true, t0 = performance.now();
  (function loop(now) {
    if (!alive) return;
    const s = 0.55 + 0.35 * Math.sin((now - t0) / 900);
    g.update({ smileL: s, smileR: s, look: { x: 0, y: 0.2 } });
    requestAnimationFrame(loop);
  })(t0);
  const status = $(el, '#status'), go = $(el, '#go');
  go.onclick = async () => {
    go.disabled = true;
    const ok = await app.ensureEngine((t) => { status.textContent = t; });
    go.disabled = false;
    if (!ok || !alive) return;
    app.go(...info.start);
  };
  return () => { alive = false; };
}

// Golf's start screen: the picture, the name, one sentence, one button. The small print sits behind ⓘ.
function golfStart(app) {
  const el = h(`
    <section class="screen golf-start">
      <div class="gs-top"><h1 class="gs-title">Aah Golf</h1><button class="gs-info" id="info" aria-label="About this game" aria-expanded="false">i</button></div>
      <p class="gs-line">Use your voice to move the ball</p>
      <div class="gs-go">
        <button class="gs-btn" id="go">How to play <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 9 L39 24 L15 39 Z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/></svg></button>
        <p class="gs-status" id="status" role="status"></p>
      </div>
      <div class="gs-about" id="about" hidden>
        <p>${info.privacy}</p>
        <p><a href="${WEBSITE}" target="_blank" rel="noopener">About FaceVox Games</a>${globalThis.FACEVOX_STANDALONE ? '' : ' · <a href="demos/">More games</a>'}</p>
      </div>
    </section>`);
  app.root.append(el);
  document.body.classList.add('comic');
  let alive = true;
  const status = $(el, '#status'), go = $(el, '#go'), about = $(el, '#about'), i = $(el, '#info');
  i.onclick = () => { about.hidden = !about.hidden; i.setAttribute('aria-expanded', String(!about.hidden)); };
  go.onclick = async () => {
    go.disabled = true;
    const ok = await app.ensureEngine((t) => { status.textContent = t; });
    go.disabled = false;
    if (ok && alive) app.go(...info.start);
  };
  return () => { alive = false; document.body.classList.remove('comic'); };
}

window.app = app; // handy for debugging in the console
app.go('welcome');
