// End-of-exercise summary: a few big, plain numbers and one kind sentence.
import { h, $ } from '../ui/dom.js';
import { Dwell, tests } from '../ui/dwell.js';

const pct = (x) => Math.round(x * 100) + '%';

export function results(app, { game, summary: s, prevBest }) {
  let title, stats, note;
  if (game === 'aah') {
    const best = prevBest > 0 && s.bestHold > prevBest;
    title = best ? '🎉 New personal best!' : 'Well done!';
    stats = [
      ['Longest hold', s.bestHold.toFixed(1) + 's'],
      ['On target', pct(s.zonePct)],
      ['Steadiness', pct(s.steadyPct)],
    ];
    note = s.shoutPct > 0.15 ? 'Lovely power. Next time try a little softer, at your speaking voice.'
      : s.zonePct < 0.4 ? 'Good work. Next time aim to keep the bar inside the green.'
      : s.steadyPct < 0.6 ? 'Good volume. Next time try to keep it smooth and even.'
      : 'Strong, steady voice. Keep it up!';
  } else {
    const best = prevBest > 0 && s.peakRaw > prevBest;
    title = best ? '🎉 Biggest smile yet!' : 'Great smiling!';
    stats = [
      ['Smiles held', `${s.repsReached} of ${s.reps}`],
      ['Biggest smile', pct(s.peakPct)],
      ['Average', pct(s.avgPeakPct)],
    ];
    note = s.repsReached === s.reps ? 'Every smile reached the target. Wonderful!'
      : 'Every smile helps. Keep stretching those cheeks!';
  }
  const el = h(`
    <section class="screen center">
      <h2 class="headline">${title}</h2>
      <div class="stats">
        ${stats.map(([k, v]) => `<div class="stat"><div class="stat-v">${v}</div><div class="stat-k">${k}</div></div>`).join('')}
      </div>
      <p class="lead">${note}</p>
      <div class="row">
        <button class="btn" id="again">Again</button>
        <button class="btn primary dwell" id="home">Done<span class="card-hint">or smile</span></button>
      </div>
    </section>`);
  app.root.append(el);
  const goHome = () => app.go('games');
  $(el, '#home').onclick = goHome;
  $(el, '#again').onclick = () => app.go(game, { cal: app.store.lastCalibration(game === 'aah' ? 'voice' : 'face') });
  const dwell = new Dwell([{ el: $(el, '#home'), test: tests.smile(app.store.lastCalibration('face')), action: goHome }]);
  // Wait a few seconds so the user can read the results first.
  const readyAt = performance.now() + 3000;
  return app.engine.onFrame((f) => { if (f.now > readyAt) dwell.update(f); });
}
