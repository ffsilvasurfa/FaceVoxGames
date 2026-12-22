// Therapist intro video before each warm-up (cropped and softened by tools/videos/make-videos.sh). It starts by itself
// where the browser allows; otherwise the ▶ button shows. A spinner shows if the video is still loading.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { createInkFace } from '../ui/inkfaces.js';
import { TRACKS } from '../ui/tracks.js';

const VIDEOS = {
  aah: { title: 'Aah Warm-up', src: 'media/aah-intro.mp4', short: 'media/aah-short.mp4', poster: 'media/aah-intro-poster.jpg', cal: 'voice' },
  smile: { title: 'Smile Warm-up', src: 'media/smile-intro.mp4', short: 'media/smile-short.mp4', poster: 'media/smile-intro-poster.jpg', cal: 'face' },
};
// After this many days of practice, play the short clip (Sarah-Jane just doing the 'aah' or the smile).
// If the short clip file isn't there yet, the full video plays instead.
const SHORT_AFTER_DAYS = 7;

// Start fetching both posters as soon as the app loads, so they are ready when needed.
for (const v of Object.values(VIDEOS)) { const i = new Image(); i.src = v.poster; }

// { full: true } always plays the full video with all of Sarah-Jane's instructions (the web demos).
export function intro(app, { game, full = false }) {
  const v = VIDEOS[game];
  const daysPractised = new Set(app.store.sessions().map((s) => new Date(s.date).toLocaleDateString('en-CA'))).size;
  // Already did this warm-up today? Then the short clip (the full one plays once a day until day 7).
  const today = new Date().toLocaleDateString('en-CA');
  const doneToday = app.store.sessions().some((x) => x.type === game && new Date(x.date).toLocaleDateString('en-CA') === today);
  const src = !full && (daysPractised >= SHORT_AFTER_DAYS || doneToday) ? v.short : v.src;
  const el = h(`
    <section class="screen intro">
      <div class="video-wrap">
        <h2 class="video-title">${v.title}</h2>
        <video id="intro" src="${src}" playsinline preload="auto"></video>
        <img class="poster" id="poster" src="${v.poster}" alt="">
        <div class="spinner" id="spin" hidden></div>
        <button class="play-overlay" id="playvid" aria-label="Play video">▶</button>
      </div>
      <div class="intro-row"><div id="buddy"></div><button class="go-btn small continue-btn" id="skip" aria-label="Go to the warm-up">${ICONS.cont}</button></div>
    </section>`);
  app.root.append(el);
  const video = $(el, '#intro'), poster = $(el, '#poster'), playBtn = $(el, '#playvid'), spin = $(el, '#spin');
  // The mascot joins in: it looks up at Sarah-Jane while she explains,
  // then looks forward and does the aah (or the smile) with her.
  const buddy = createInkFace('pebble', { label: 'FaceVox guide' });
  buddy.el.classList.add('mascot', 'buddy');
  $(el, '#buddy').replaceWith(buddy.el);
  let alive = true, look = { x: 0, y: 0.2 }, open = 0, smileAmt = 0.3;
  (function loop(now) {
    if (!alive) return;
    const track = TRACKS[(video.getAttribute('src') || '').replace(/^media\/|\.mp4$/g, '')];
    const i = Math.floor(video.currentTime * 10);
    const playing = !video.paused && !video.ended;
    const act = playing && track ? track.act[i] || 0 : 0;
    const talk = playing && track ? track.talk[i] || 0 : 0;
    // Ease towards the pose for this moment of the video.
    const goalLook = act ? { x: 0, y: 0.15 } : talk || playing ? { x: 0.25, y: -1 } : { x: 0, y: 0.2 };
    const goalOpen = game === 'aah' && act ? 0.85 + 0.08 * Math.sin(now / 90) : 0;
    const goalSmile = game === 'smile' && act ? Math.min(1, act * 1.05) : 0.3;
    look = { x: look.x + (goalLook.x - look.x) * 0.15, y: look.y + (goalLook.y - look.y) * 0.15 };
    open += (goalOpen - open) * 0.2;
    smileAmt += (goalSmile - smileAmt) * 0.15;
    buddy.update({ open, smileL: smileAmt, smileR: smileAmt, look });
    buddy.el.classList.toggle('aahing', open > 0.3);
    requestAnimationFrame(loop);
  })(performance.now());
  const next = () => app.go(game, { cal: app.store.lastCalibration(v.cal) });
  // When the video ends it stays on the last picture; the arrow moves on (no rushing).
  video.addEventListener('ended', () => $(el, '#skip').classList.add('nudge-glow'));
  video.addEventListener('error', () => {
    if (video.getAttribute('src') === v.src) return;
    video.src = v.src;
    if (playBtn.hidden) video.play().catch(() => {});
  }, { once: true });
  video.addEventListener('playing', () => { poster.hidden = true; spin.hidden = true; });
  video.addEventListener('waiting', () => { spin.hidden = false; });
  playBtn.onclick = () => { playBtn.hidden = true; spin.hidden = !(video.readyState < 3); video.play().catch(() => { playBtn.hidden = false; spin.hidden = true; }); };
  $(el, '#skip').onclick = next;
  // People arrive here with a tap, so most browsers let the video start by itself: one less button
  // before the warm-up's PLAY. If the browser blocks it, the ▶ on the video stays.
  playBtn.onclick();
  return () => { alive = false; video.pause(); };
}
