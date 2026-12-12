// Therapist intro video, then calibration, then the game.
import { h, $ } from '../ui/dom.js';
import { Dwell, tests } from '../ui/dwell.js';

const VIDEOS = {
  aah: { src: 'media/aah-intro.mp4', poster: 'media/aah-intro-poster.jpg', title: 'Voice: Aah', calibrate: 'voice' },
  smile: { src: 'media/smile-intro.mp4', poster: 'media/smile-intro-poster.jpg', title: 'Smile', calibrate: 'face' },
};

export function intro(app, { game }) {
  const v = VIDEOS[game];
  const el = h(`
    <section class="screen center">
      <h2 class="headline">${v.title}</h2>
      <div class="video-wrap">
        <video id="intro" src="${v.src}" poster="${v.poster}" playsinline preload="auto"></video>
        <button class="btn primary overlay-btn dwell" id="playvid" hidden>▶ Play video<span class="card-hint">or smile</span></button>
      </div>
      <div class="row">
        <button class="btn" id="back">Back</button>
        <button class="btn primary" id="skip">Skip</button>
      </div>
    </section>`);
  app.root.append(el);
  const video = $(el, '#intro');
  const playBtn = $(el, '#playvid');
  const next = () => app.go('calibrate', { kind: v.calibrate, next: game });
  video.addEventListener('ended', next);
  const playNow = () => { playBtn.hidden = true; video.play(); };
  // Some phones block videos with sound until a tap; then offer a big button that a smile can also press.
  video.play().catch((e) => {
    if (e.name !== 'NotAllowedError') return;
    playBtn.hidden = false;
  });
  playBtn.onclick = playNow;
  const dwell = new Dwell([{ el: playBtn, test: tests.smile(app.store.lastCalibration('face')), action: playNow }]);
  const unsub = app.engine.onFrame((f) => { if (!playBtn.hidden) dwell.update(f); });
  $(el, '#skip').onclick = next;
  $(el, '#back').onclick = () => app.go('home');
  return () => { video.pause(); unsub(); };
}
