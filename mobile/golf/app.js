// Only in the phone app (the game itself is unchanged).
const { engine } = window.app;

// Leaving the app lets go of the camera and microphone. Coming back opens the start screen again.
document.addEventListener('visibilitychange', () => {
  if (!engine.running) return;
  if (document.hidden) engine.stream.getTracks().forEach((t) => t.stop());
  else location.reload();
});

// Trial check: after playing, ✕ then ⓘ shows how this phone got on. Nothing is saved or sent.
let frames = 0, ms = 0, slow = 0, loudest = -100, sawFace = false;
engine.onFrame((f) => {
  frames++; ms += f.dt; if (f.dt > 50) slow++;
  if (f.rawDb > loudest) loudest = f.rawDb;
  if (f.facePresent) sawFace = true;
});
function report() {
  if (!frames) return 'Phone check: play a hole, press ✕, then look here.';
  const camera = engine.stream.getVideoTracks().length > 0;
  return `Phone check: ${Math.round(frames / (ms / 1000))} pictures a second, ${Math.round(100 * slow / frames)}% slow. `
    + `Loudest sound ${Math.round(loudest)}. `
    + (!camera ? 'Camera off.' : !engine.faceReady ? 'Face tracking did not start.' : sawFace ? 'Face seen.' : 'No face seen.');
}
new MutationObserver(() => {
  const about = document.getElementById('about');
  if (!about || about.querySelector('.phone-check')) return;
  const p = document.createElement('p');
  p.className = 'phone-check';
  about.append(p);
  document.getElementById('info').addEventListener('click', () => { p.textContent = report(); });
}).observe(window.app.root, { childList: true });
window.app.go('welcome'); // (drawn once before this file loaded)
