// The web demo of Aah Golf: its words, its screens, and nothing from any other game.
import { startDemo, WEBSITE } from '../demo-app.js';
import { golf } from '../../screens/golf.js';
import { golfDemo } from '../../screens/golf-demo.js';
import { h, $ } from '../../ui/dom.js';

const info = {
  title: 'Aah Golf', video: 'optional', // the camera is only for the yellow face, which copies yours
  start: ['golfDemo', {}],
  welcome: golfStart, // its own start screen, in Fiona's words
  privacy: 'This game saves nothing. The microphone moves the ball, and the camera lets the yellow face copy yours. Both are only used live, on your device. Nothing is recorded or sent anywhere. You can play without a camera.',
  screens: { golf, golfDemo }, // (no voice check: it learns your level on the practice hole)
};

// Golf's start screen: the picture, the name, one sentence, one button. The small print sits behind ⓘ.
function golfStart(app) {
  const el = h(`
    <section class="screen golf-start" style="background-image: url(media/golf-start.webp)">
      <div class="gs-top"><h1 class="gs-title">Aah Golf</h1><button class="gs-info" id="info" aria-label="About this game" aria-expanded="false">i</button></div>
      <p class="gs-line">Use your voice to move the ball</p>
      <div class="gs-go">
        <button class="gs-btn" id="go">How to play <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M15 9 L39 24 L15 39 Z" fill="currentColor" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/></svg></button>
        <p class="gs-status" id="status" role="status"></p>
      </div>
      <div class="gs-about" id="about" hidden>
        <p>${info.privacy}</p>
        <p><a href="${WEBSITE}" target="_blank" rel="noopener">About FaceVox Games</a>${globalThis.FACEVOX_STANDALONE ? '' : ' · <a href="demos/">More games</a>'}${globalThis.FACEVOX_HOME ? ` · <a href="${globalThis.FACEVOX_HOME}">All games</a>` : ''}</p>
      </div>
    </section>`);
  app.root.append(el);
  document.body.classList.add('comic');
  warmUp(app);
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

// While the start screen is read, fetch what comes next: first the hole's pictures, then the face tracking (about
// 8 MB, by far the biggest part), so that neither arrives in the middle of the demo.
let warm = false;
async function warmUp(app) {
  if (warm) return;
  warm = true;
  if (document.readyState !== 'complete') await new Promise((r) => addEventListener('load', r, { once: true }));
  await Promise.all(['golf-cliffs.webp', 'golf-cliffs-soft.jpg', 'golf-plants.webp?v=2'].map((f) => { const i = new Image(); i.src = 'media/' + f; return i.decode().catch(() => {}); }));
  if (!navigator.connection?.saveData) app.engine.face.load().catch(() => {}); // (tried again when the game starts)
}

startDemo(info);
