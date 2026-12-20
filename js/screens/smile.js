// Smile game: match the smile. "ME" (the game character) shows a target smile;
// "YOU" copies the player's smile live. Match it and hold to win the round.
// Both faces are scaled to the player's own calibrated biggest smile, so even a
// small smile can fill the cartoon, while the bar shows the real amount.
import { waitTap } from '../ui/ready.js';
import { h, $, sleep, clamp } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { Feedback } from '../ui/feedback.js';
import { createDuo } from '../ui/duo.js';
import { sfx } from '../ui/sound.js';
import { createDial } from '../ui/dial.js';

// Target for each round, as a fraction of today's calibrated biggest smile: builds up, then pushes past it.
const TARGETS = [0.5, 0.7, 0.85, 1.0, 1.05];

export function smile(app, { cal }) {
  const S = CONFIG.smile;
  const reps = TARGETS.length;
  const span = Math.max(0.05, cal.max - cal.rest);
  const norm = (raw) => Math.max(0, (raw - cal.rest) / span); // 1.0 = today's calibrated biggest smile
  const METER_MAX = 1.3;
  const prevBest = app.store.best('smile', 'peakRaw');

  const el = h(`
    <section class="screen smile-wu">
      <div class="smile-top"><h2 class="game-title">Smile Warm-up</h2><div class="counter" id="rep"></div></div>
      <div id="duo"></div>
      <div class="match-mid"><div id="hold"></div><p class="feedback big" id="msg"></p></div>
      <div class="real" aria-label="Your real smile against the target">
        <div class="hmeter tall">
          <div class="hfill" id="fill"></div>
          <div class="target-line" id="tline"><span>🎯</span></div>
        </div>
      </div>
      <div class="lost" id="lost" hidden>📱🙂</div>
    </section>`);
  app.root.append(el);
  // Two faces at the top (Fiona, 20 Dec): the guide ("Copy me", blue) smiles while your face turns to watch;
  // then the guide turns to watch your face, which copies your smile. Your camera picture sits small in the
  // corner of your face's panel, so you can check you're in view.
  const duo = createDuo();
  $(el, '#duo').replaceWith(duo.el);
  const cam = h('<div class="duo-cam" id="camslot"></div>');
  duo.el.querySelector('.duo-side.you').append(cam);
  app.showCamera(cam);
  const holdDial = createDial({ period: S.holdSeconds, size: 'small' });
  $(el, '#hold').append(holdDial.el);
  const fill = $(el, '#fill'), lost = $(el, '#lost'), tline = $(el, '#tline');
  const fb = new Feedback($(el, '#msg'), 2200);

  let alive = true, p = 0, present = false, rep = null, peakRaw = 0, meNow = 0, meGoal = 0, youLive = false;
  const results = [];

  const unsub = app.engine.onFrame((f) => {
    present = f.facePresent;
    lost.hidden = present;
    // The guide eases towards its target smile.
    meNow += (meGoal - meNow) * Math.min(1, f.dt / 250);
    duo.guide.set({ smileL: meNow, smileR: meNow, look: { x: 0, y: 0.15 } });
    if (!present) return;
    p = norm(f.smileRaw);
    if (f.smileRaw > peakRaw) peakRaw = f.smileRaw;
    if (youLive) duo.you.set({ smileL: clamp(norm(f.smileLeft)), smileR: clamp(norm(f.smileRight)), look: { x: 0, y: 0.15 } });
    fill.style.width = (clamp(p / METER_MAX) * 100).toFixed(1) + '%';
    fill.classList.toggle('good', rep && p >= rep.target * S.holdThreshold);
    if (rep) trackRep(rep, f);
  });

  function trackRep(r, f) {
    if (r.phase !== 'smile') return;
    r.elapsed += f.dt;
    r.peak = Math.max(r.peak, p);
    const matched = p >= r.target * S.holdThreshold;
    el.classList.toggle('matched', matched);
    if (matched) {
      r.held += f.dt;
      if (r.held > 300) fb.say('smileHold');
    } else {
      r.held = Math.max(0, r.held - f.dt * 1.5);
      if (r.elapsed > 2500 && p > r.target * 0.5) fb.say('smileNearly');
    }
    holdDial.update(Math.min(r.held, S.holdSeconds * 1000) / 1000, 'good');
    if (r.held >= S.holdSeconds * 1000) { r.phase = 'done'; r.reached = true; }
    else if (r.elapsed > S.repTimeoutSeconds * 1000) r.phase = 'done';
  }

  (async () => {
    await waitTap($(el, '.match-mid'));
    if (!alive) return;
    fb.text("Let's go!");
    await sleep(1000);
    for (let i = 0; i < reps && alive; i++) {
      $(el, '#rep').textContent = `${i + 1}/${reps}`;
      tline.style.left = (TARGETS[i] / METER_MAX) * 100 + '%';
      // The guide's turn: your face turns to watch it smile.
      youLive = false;
      duo.you.set({ look: { x: 0, y: 0.15 } });
      duo.turn('guide');
      fb.text('Watch…');
      await sleep(600);
      meGoal = TARGETS[i];
      await sleep(1800);
      if (!alive) return;
      // Your turn: the guide keeps its smile and turns to watch your face, which copies you again.
      duo.turn('you');
      youLive = true;
      rep = { phase: 'smile', target: TARGETS[i], elapsed: 0, held: 0, peak: 0, reached: false };
      fb.say('smileGo', true);
      while (alive && rep.phase === 'smile') await sleep(50);
      if (!alive) return;
      const r = rep;
      results.push({ target: r.target, peakPct: r.peak, reached: r.reached });
      el.classList.remove('matched');
      holdDial.update(0);
      if (r.reached) sfx.yay();
      fb.say(r.reached ? 'repDone' : 'repTimeout', true);
      rep = null;
      meGoal = 0; // the guide relaxes and faces you again
      duo.turn('both');
      await sleep(1000);
      if (i === reps - 1) break;
      fb.say('relax', true);
      // Wait until the face has properly relaxed before the next round.
      const t0 = performance.now();
      let relaxedFor = 0;
      while (alive && (performance.now() - t0 < 3000 || relaxedFor < 1000)) {
        relaxedFor = present && p < S.relaxThreshold ? relaxedFor + 100 : 0;
        await sleep(100);
      }
    }
    if (!alive) return;
    const summary = {
      reps: results.length,
      repsReached: results.filter((r) => r.reached).length,
      peakPct: Math.max(...results.map((r) => r.peakPct)),
      avgPeakPct: results.reduce((a, r) => a + r.peakPct, 0) / results.length,
      peakRaw, calRest: cal.rest, calMax: cal.max, rounds: results,
    };
    const progress = recordGame('smile', summary);
    app.go('results', { game: 'smile', summary, prevBest, progress });
  })();

  return () => { alive = false; unsub(); duo.stop(); app.hideCamera(); };
}
