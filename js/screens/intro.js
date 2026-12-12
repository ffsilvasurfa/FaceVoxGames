// Therapist intro video, then the game.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';

const VIDEOS = {
  aah: { src: 'media/aah-intro.mp4', poster: 'media/aah-intro-poster.jpg', cal: 'voice' },
  smile: { src: 'media/smile-intro.mp4', poster: 'media/smile-intro-poster.jpg', cal: 'face' },
};

export function intro(app, { game }) {
  const v = VIDEOS[game];
  const el = h(`
    <section class="screen center">
      ${app.doseTrail()}
      <div class="video-wrap">
        <video id="intro" src="${v.src}" poster="${v.poster}" playsinline preload="auto"></video>
        <button class="play-overlay" id="playvid" aria-label="Play video" hidden>▶</button>
      </div>
      <button class="go-btn small" id="skip" aria-label="Go to the game">${ICONS.next}</button>
    </section>`);
  app.root.append(el);
  const video = $(el, '#intro');
  const playBtn = $(el, '#playvid');
  const next = () => app.go(game, { cal: app.store.lastCalibration(v.cal) });
  video.addEventListener('ended', next);
  // Some phones block videos with sound until a tap; then show a big play button.
  video.play().catch((e) => { if (e.name === 'NotAllowedError') playBtn.hidden = false; });
  playBtn.onclick = () => { playBtn.hidden = true; video.play(); };
  $(el, '#skip').onclick = next;
  return () => video.pause();
}
