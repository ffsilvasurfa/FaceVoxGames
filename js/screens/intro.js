// Therapist intro video before each warm-up. The picture and the ▶ button show straight away;
// a spinner shows if the video is still loading after you press play.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';

const VIDEOS = {
  aah: { title: 'Aah Warm-up', src: 'media/aah-intro.mp4', poster: 'media/aah-intro-poster.jpg', cal: 'voice' },
  smile: { title: 'Smile Warm-up', src: 'media/smile-intro.mp4', poster: 'media/smile-intro-poster.jpg', cal: 'face' },
};

// Start fetching both posters as soon as the app loads, so they are ready when needed.
for (const v of Object.values(VIDEOS)) { const i = new Image(); i.src = v.poster; }

export function intro(app, { game }) {
  const v = VIDEOS[game];
  const el = h(`
    <section class="screen center">
      <h2 class="game-title">${v.title}</h2>
      <div class="video-wrap">
        <video id="intro" src="${v.src}" playsinline preload="auto"></video>
        <img class="poster" id="poster" src="${v.poster}" alt="">
        <div class="spinner" id="spin" hidden></div>
        <button class="play-overlay" id="playvid" aria-label="Play video">▶</button>
      </div>
      <button class="go-btn small" id="skip" aria-label="Go to the warm-up">${ICONS.next}</button>
    </section>`);
  app.root.append(el);
  const video = $(el, '#intro'), poster = $(el, '#poster'), playBtn = $(el, '#playvid'), spin = $(el, '#spin');
  const next = () => app.go(game, { cal: app.store.lastCalibration(v.cal) });
  video.addEventListener('ended', next);
  video.addEventListener('playing', () => { poster.hidden = true; spin.hidden = true; });
  video.addEventListener('waiting', () => { spin.hidden = false; });
  playBtn.onclick = () => { playBtn.hidden = true; spin.hidden = !(video.readyState < 3); video.play().catch(() => { playBtn.hidden = false; spin.hidden = true; }); };
  $(el, '#skip').onclick = next;
  return () => video.pause();
}
