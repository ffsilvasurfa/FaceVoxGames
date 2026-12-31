// The one way every game starts, so people always know when the game is really listening to them.
//
//  demoMode(screenEl)  The short "watch first" demo: the screen turns grey and a DEMO banner shows at the
//                      top. Nothing reacts to your face or voice while it runs (the engine is held).
//                      Returns end(), which brings the colour back.
//  waitTap(place, …)   The big PLAY button. Always in the same place (the centre of the screen), over a soft
//                      veil, in every game. Until it is tapped the engine is held: the game sees a still face
//                      and silence, so nothing on screen moves because of you. (`place` is kept for older
//                      callers; the button no longer moves around per game.)
//  continueTap(place)  A ">>" button for moving on to the next step (never used to start play).
//
// Testers' rule (Fiona, 19 Dec): demo looks different from play (grey vs colour), then ONE clear PLAY.
import { inputGate } from '../engine/engine.js';
import { ICONS } from './icons.js';

let demoEndedAt = -1e9;
let screenGen = 0; // bumped on every screen change, so a demo still finishing on an old screen can't release the new one
function hold() {
  inputGate.held++;
  const gen = screenGen;
  let done = false;
  return () => { if (done || gen !== screenGen) return; done = true; inputGate.held = Math.max(0, inputGate.held - 1); };
}

// (`text: null` shows no banner, for a game that marks its demo another way, like Golf's progress bar.)
export function demoMode(screenEl, { text = 'DEMO · just watch' } = {}) {
  const release = hold();
  const gen = screenGen;
  screenEl.classList.add('is-demo');
  const banner = document.createElement('div');
  banner.className = 'demo-banner gate-layer';
  banner.setAttribute('role', 'status');
  banner.innerHTML = `<span class="demo-eye" aria-hidden="true">👀</span><span>${text}</span>`;
  if (text) document.body.append(banner);
  let ended = false;
  return function end() {
    if (ended) return;
    ended = true;
    release();
    screenEl.classList.remove('is-demo');
    banner.remove();
    if (gen === screenGen) demoEndedAt = performance.now();
  };
}

// Shown right after a demo, the PLAY button says "Your turn" above it.
const ARROW = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 9 L39 24 L15 39 Z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/></svg>';
export function waitTap(place, { label = 'Play', word = 'PLAY', title = null, onTap = null, pill = null } = {}) {
  return new Promise((resolve) => {
    const release = hold();
    const afterDemo = performance.now() - demoEndedAt < 4000;
    const heading = title ?? (afterDemo ? 'Your turn!' : '');
    const veil = document.createElement('div');
    veil.className = 'play-gate gate-layer';
    // `pill`: the words and the arrow together in one wide button, with nothing above it (Golf, Fiona 31 Dec).
    veil.innerHTML = pill ? `<button class="play-btn pill"><span>${pill}</span>${ARROW}</button>` : `
      ${heading ? `<p class="play-title">${heading}</p>` : ''}
      <button class="play-btn" aria-label="${label}">
        <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M17 11 L37 24 L17 37 Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>
        <span>${word}</span>
      </button>`;
    // onTap runs inside the tap itself (needed to start things like speech recognition on phones).
    veil.querySelector('button').onclick = () => { veil.remove(); release(); if (onTap) onTap(); resolve(); };
    document.body.append(veil);
  });
}

// ">>": move on to the next step.
export function continueTap(place, { label = 'Continue' } = {}) {
  return new Promise((resolve) => {
    const b = document.createElement('button');
    b.className = 'go-btn small continue-btn';
    b.setAttribute('aria-label', label);
    b.innerHTML = ICONS.cont;
    b.onclick = () => { b.remove(); resolve(); };
    place.append(b);
  });
}

// Called on every screen change: take away any PLAY veil or DEMO banner and let input through again.
export function resetGates() {
  document.querySelectorAll('.gate-layer').forEach((n) => n.remove());
  inputGate.held = 0;
  screenGen++;
  demoEndedAt = -1e9;
}
