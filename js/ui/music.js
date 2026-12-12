// Background theme (by a project music student). Plays softly on quiet screens only
// (menus, Progress, results) and fades out before any video, calibration or game,
// so it never reaches the microphone. Browsers only allow it after the first tap.
const TARGET_VOL = 0.35, FADE_MS = 1200;
const audio = new Audio('media/theme.mp3');
audio.loop = true;
audio.preload = 'auto';
audio.volume = 0;
let want = false, muted = false, unlocked = false, timer = null;

function fadeTo(vol, then) {
  clearInterval(timer);
  const start = audio.volume, t0 = performance.now();
  timer = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / FADE_MS);
    audio.volume = start + (vol - start) * k;
    if (k >= 1) { clearInterval(timer); if (then) then(); }
  }, 50);
}
function apply() {
  if (want && !muted && unlocked) {
    audio.play().then(() => { if (want && !muted) fadeTo(TARGET_VOL); else audio.pause(); }).catch(() => {});
  } else if (!audio.paused) {
    fadeTo(0, () => audio.pause());
  }
}

export const music = {
  init(isMuted) {
    muted = !!isMuted;
    // The first tap anywhere unlocks audio playback.
    const unlock = () => { unlocked = true; apply(); };
    window.addEventListener('pointerdown', unlock, { once: true, capture: true });
  },
  setWanted(on) { if (on !== want) { want = on; apply(); } },
  // Stop immediately (used before the microphone is needed).
  stopNow() { want = false; clearInterval(timer); audio.volume = 0; audio.pause(); },
  get muted() { return muted; },
  setMuted(m) { muted = m; apply(); },
};
