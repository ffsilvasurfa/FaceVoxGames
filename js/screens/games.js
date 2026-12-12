// Games menu: choose by smiling, by saying 'aah', or by tapping.
import { h, $ } from '../ui/dom.js';
import { Dwell, tests } from '../ui/dwell.js';

export function games(app) {
  const today = app.store.todayCount();
  const el = h(`
    <section class="screen">
      <h2 class="headline">${today ? `${today} exercise${today > 1 ? 's' : ''} done today` : 'Choose a game'}</h2>
      <div class="cards">
        <button class="card dwell" id="voice">
          <span class="card-icon">🗣️</span>
          <span class="card-title">Aah</span>
          <span class="card-hint">Say “aaah” to start</span>
        </button>
        <button class="card dwell" id="smile">
          <span class="card-icon">😁</span>
          <span class="card-title">Smile</span>
          <span class="card-hint">Smile to start</span>
        </button>
      </div>
      <p class="small muted" id="face-status"></p>
    </section>`);
  app.root.append(el);
  const pick = (game) => async () => {
    if (!(await app.ensureEngine())) return;
    // Games use the latest calibration; if there has never been one, calibrate first.
    const cal = app.store.lastCalibration(game === 'aah' ? 'voice' : 'face');
    app.go(cal ? 'intro' : 'calibrate', { game, next: 'games' });
  };
  $(el, '#voice').onclick = pick('aah');
  $(el, '#smile').onclick = pick('smile');

  const dwell = new Dwell([
    { el: $(el, '#voice'), test: tests.aah(), action: pick('aah') },
    { el: $(el, '#smile'), test: tests.smile(app.store.lastCalibration('face')), action: pick('smile') },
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
