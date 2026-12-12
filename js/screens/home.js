// Home: choose an exercise by smiling, by saying 'aah', or by tapping.
import { h, $ } from '../ui/dom.js';
import { Dwell, tests } from '../ui/dwell.js';

export function home(app) {
  const streak = app.store.streak();
  const today = app.store.todayCount();
  const el = h(`
    <section class="screen">
      <header class="bar">
        <span class="home-space"></span>
        <div class="streak" title="Days in a row">${streak > 0 ? `🔥 ${streak} day${streak > 1 ? 's' : ''}` : 'Welcome'}</div>
        <button class="icon-btn" id="settings" aria-label="Settings">⚙︎</button>
      </header>
      <h2 class="headline">${today ? `You've done ${today} exercise${today > 1 ? 's' : ''} today` : "Today's practice"}</h2>
      <div class="cards">
        <button class="card dwell" id="voice">
          <span class="card-icon">🗣️</span>
          <span class="card-title">Voice</span>
          <span class="card-hint">Say “aaah” to start</span>
        </button>
        <button class="card dwell" id="smile">
          <span class="card-icon">😁</span>
          <span class="card-title">Smile</span>
          <span class="card-hint" id="smile-hint">Smile to start</span>
        </button>
      </div>
      <p class="small muted" id="face-status"></p>
    </section>`);
  app.root.append(el);
  const goVoice = () => app.go('intro', { game: 'aah' });
  const goSmile = () => app.go('intro', { game: 'smile' });
  $(el, '#voice').onclick = goVoice;
  $(el, '#smile').onclick = goSmile;
  $(el, '#settings').onclick = () => app.go('settings');

  const faceCal = app.store.lastCalibration('face');
  const dwell = new Dwell([
    { el: $(el, '#voice'), test: tests.aah(), action: goVoice },
    { el: $(el, '#smile'), test: tests.smile(faceCal), action: goSmile },
  ]);
  const faceStatus = $(el, '#face-status');
  // Short grace period so leftover sound or a smile from the last screen doesn't trigger a choice.
  const readyAt = performance.now() + 1200;
  return app.engine.onFrame((f) => {
    faceStatus.textContent = !f.faceReady ? 'Loading face tracking…'
      : f.facePresent ? '' : "Can't see your face yet. Check the phone is facing you.";
    if (f.now > readyAt) dwell.update(f);
  });
}
