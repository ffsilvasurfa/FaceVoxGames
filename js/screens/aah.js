// Voice exercise: sustained 'aah' at speech level.
// Scores volume (time in the personal target zone), sustain (hold time),
// steadiness (no wavering) and flags shouting.
import { h, $, sleep, clamp, std } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { Feedback } from '../ui/feedback.js';

export function aah(app, { cal }) {
  const A = CONFIG.aah;
  const settings = app.store.settings();
  const dbOffset = settings.dbOffset ?? CONFIG.audio.defaultDbOffset;
  const boost = settings.targetBoostDb ?? A.targetBoostDb;
  const noise = cal.noiseDb;
  // Target follows the user's own comfortable level, but is kept clearly above the room noise.
  const target = Math.max(cal.aahDb + boost, noise + 15);
  const zoneLo = target - A.zoneHalfWidthDb, zoneHi = target + A.zoneHalfWidthDb;
  const shoutDb = target + A.shoutAboveTargetDb;
  const voiceDb = Math.max(noise + A.voiceAboveNoiseDb, target - 15);
  const lo = voiceDb - 6, hi = shoutDb + 6;
  const pos = (db) => clamp((db - lo) / (hi - lo));
  const prevBest = app.store.best('aah', 'bestHold');

  const el = h(`
    <section class="screen">
      <header class="bar">
        <button class="icon-btn" id="quit" aria-label="Stop">✕</button>
        <div class="step-label" id="attempt"></div>
        <div class="dots" id="dots"></div>
      </header>
      <div class="aah-stage">
        <div class="vmeter" aria-hidden="true">
          <div class="vzone shout" style="bottom:${pos(shoutDb) * 100}%;top:0"></div>
          <div class="vzone target" style="bottom:${pos(zoneLo) * 100}%;height:${(pos(zoneHi) - pos(zoneLo)) * 100}%">
            <span>target</span></div>
          <div class="vlevel" id="level"></div>
        </div>
        <div class="aah-side">
          <div class="timer" id="timer">0.0<small>s</small></div>
          <div class="small muted" id="best">${prevBest ? `Your best: ${prevBest.toFixed(1)}s` : ''}</div>
          <div class="estimate" id="est"></div>
        </div>
      </div>
      <p class="feedback big" id="msg"></p>
    </section>`);
  app.root.append(el);
  const level = $(el, '#level'), timer = $(el, '#timer'), est = $(el, '#est');
  const attemptLabel = $(el, '#attempt'), dots = $(el, '#dots');
  const fb = new Feedback($(el, '#msg'));
  dots.innerHTML = Array.from({ length: A.attempts }, () => '<i></i>').join('');
  $(el, '#quit').onclick = () => app.go('home');

  let alive = true;
  let cur = null; // live attempt state
  const results = [];

  const unsub = app.engine.onFrame((f) => {
    const p = pos(f.db);
    level.style.height = (p * 100).toFixed(1) + '%';
    level.className = 'vlevel ' + (f.db > shoutDb ? 'loud' : f.db >= zoneLo && f.db <= zoneHi ? 'good' : f.db > voiceDb ? 'low' : 'off');
    est.textContent = f.db > voiceDb ? `≈ ${Math.round(f.db + dbOffset)} dB (estimate)` : '';
    if (cur) track(cur, f);
  });

  function track(s, f) {
    const voiced = f.db > voiceDb;
    if (s.phase === 'waiting' && voiced) { s.phase = 'voicing'; s.start = f.now; s.lastVoiced = f.now; }
    if (s.phase !== 'voicing') return;
    if (voiced) {
      s.lastVoiced = f.now;
      s.voicedMs += f.dt;
      s.win.push([f.now, f.db]);
      while (s.win.length && s.win[0][0] < f.now - A.wobbleWindowMs) s.win.shift();
      const inZone = f.db >= zoneLo && f.db <= zoneHi;
      const loud = f.db > shoutDb;
      const wobbly = s.win.length > 10 && std(s.win.map((w) => w[1])) > A.wobbleStdDb;
      if (inZone) s.zoneMs += f.dt;
      if (loud) s.shoutMs += f.dt;
      if (wobbly) s.wobbleMs += f.dt;
      // Live hints only after a condition persists, so they never flicker.
      s.runZone = inZone ? s.runZone + f.dt : 0;
      s.runLow = !inZone && f.db < zoneLo ? s.runLow + f.dt : 0;
      s.runLoud = loud ? s.runLoud + f.dt : 0;
      s.runWobble = wobbly ? s.runWobble + f.dt : 0;
      if (s.runLoud > 300) fb.say('tooLoud');
      else if (s.runLow > 900) fb.say('tooQuiet');
      else if (s.runWobble > 600) fb.say('wobble');
      else if (s.runZone > 1500) fb.say('inZone');
    }
    s.hold = (voiced ? f.now : s.lastVoiced) - s.start;
    timer.innerHTML = (s.hold / 1000).toFixed(1) + '<small>s</small>';
    timer.classList.toggle('good', f.db >= zoneLo && f.db <= zoneHi);
    if (f.now - s.lastVoiced > A.endAfterSilenceMs || s.hold > A.maxAttemptSeconds * 1000) s.phase = 'ended';
  }

  async function attempt(i) {
    attemptLabel.textContent = `Attempt ${i + 1} of ${A.attempts}`;
    timer.innerHTML = '0.0<small>s</small>';
    fb.say('start', true);
    await sleep(1600);
    for (let n = 3; n > 0 && alive; n--) { fb.text(String(n)); await sleep(700); }
    while (alive) {
      fb.text('Aaaah…');
      cur = { phase: 'waiting', hold: 0, voicedMs: 0, zoneMs: 0, shoutMs: 0, wobbleMs: 0,
        win: [], runZone: 0, runLow: 0, runLoud: 0, runWobble: 0 };
      const waitStart = performance.now();
      while (alive && cur.phase !== 'ended') {
        if (cur.phase === 'waiting' && performance.now() - waitStart > 8000) fb.say('start');
        await sleep(50);
      }
      // Ignore coughs and false starts.
      if (cur.hold >= 700) break;
      fb.text("Didn't catch that, try again");
      await sleep(1200);
    }
    const s = cur; cur = null;
    if (!alive) return null;
    const v = Math.max(1, s.voicedMs);
    const r = {
      hold: s.hold / 1000,
      zonePct: s.zoneMs / v,
      steadyPct: 1 - s.wobbleMs / v,
      shoutPct: s.shoutMs / v,
    };
    dots.children[i].className = 'done';
    fb.say(r.zonePct > 0.6 && r.steadyPct > 0.7 ? 'attemptGood' : 'attemptOk', true);
    await sleep(2200);
    return r;
  }

  (async () => {
    for (let i = 0; i < A.attempts && alive; i++) {
      const r = await attempt(i);
      if (r) results.push(r);
    }
    if (!alive || !results.length) return;
    const avg = (k) => results.reduce((a, r) => a + r[k], 0) / results.length;
    const summary = {
      bestHold: Math.max(...results.map((r) => r.hold)),
      zonePct: avg('zonePct'),
      steadyPct: avg('steadyPct'),
      shoutPct: avg('shoutPct'),
      targetDbfs: target,
      noiseDbfs: noise,
      attempts: results,
    };
    app.store.addSession('aah', summary);
    app.go('results', { game: 'aah', summary, prevBest });
  })();

  return () => { alive = false; unsub(); };
}
