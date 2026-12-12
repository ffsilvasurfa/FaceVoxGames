// Voice exercise: sustained 'aah' at speech level.
// Scores volume (time in the personal target zone), sustain (hold time),
// steadiness (no wavering) and flags shouting. Visual feedback only:
// a sliding bar against the target, and a watch-style dial for the hold.
import { h, $, sleep, clamp, std } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { Feedback } from '../ui/feedback.js';
import { createDial } from '../ui/dial.js';
import { AAH_FACE, NEUTRAL_FACE } from '../ui/art.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';

export function aah(app, { cal }) {
  const A = CONFIG.aah;
  const settings = app.store.settings();
  const boost = settings.targetBoostDb ?? A.targetBoostDb;
  const noise = cal.noiseDb;
  // Target follows the user's own comfortable level, but is kept clearly above the room noise.
  const target = Math.max(cal.aahDb + boost, noise + 15);
  const zoneLo = target - A.zoneHalfWidthDb, zoneHi = target + A.zoneHalfWidthDb;
  const shoutDb = target + A.shoutAboveTargetDb;
  const gate = voiceGate(cal, app.engine);
  const lo = target - 22, hi = shoutDb + 4;
  const pos = (db) => clamp((db - lo) / (hi - lo));
  const prevBest = app.store.best('aah', 'bestHold');

  const el = h(`
    <section class="screen">
      <h2 class="game-title">Aah Warm-up</h2>
      <div class="counter" id="attempt"></div>
      <div class="aah-stage">
        <div class="vmeter" aria-hidden="true">
          <div class="vzone shout" style="bottom:${pos(shoutDb) * 100}%;top:0"></div>
          <div class="vzone target" style="bottom:${pos(zoneLo) * 100}%;height:${(pos(zoneHi) - pos(zoneLo)) * 100}%"><span>🎯</span></div>
          <div class="vlevel" id="level"></div>
        </div>
        <div class="aah-side" id="side"></div>
      </div>
      <p class="feedback big" id="msg"></p>
    </section>`);
  app.root.append(el);
  const level = $(el, '#level'), side = $(el, '#side'), attemptLabel = $(el, '#attempt');
  const dial = createDial({ period: 30 }); // one full turn = 30 s
  const cue = h('<div class="cue"></div>');
  const fb = new Feedback($(el, '#msg'));
  const showCue = (html) => { cue.innerHTML = html; side.replaceChildren(cue); };
  const showDial = () => side.replaceChildren(dial.el);

  let alive = true;
  let cur = null; // live attempt state
  const results = [];

  const unsub = app.engine.onFrame((f) => {
    level.style.height = (pos(f.db) * 100).toFixed(1) + '%';
    level.className = 'vlevel ' + (f.db > shoutDb ? 'loud' : f.db >= zoneLo && f.db <= zoneHi ? 'good' : gate.voiced(f) ? 'low' : 'off');
    if (cur) track(cur, f);
  });

  function track(s, f) {
    const voiced = gate.voiced(f);
    if (s.phase === 'waiting' && voiced) { s.phase = 'voicing'; s.start = f.now; s.lastVoiced = f.now; showDial(); fb.text(''); }
    if (s.phase !== 'voicing') return;
    const inZone = f.db >= zoneLo && f.db <= zoneHi;
    if (voiced) {
      s.lastVoiced = f.now;
      s.voicedMs += f.dt;
      s.win.push([f.now, f.db]);
      while (s.win.length && s.win[0][0] < f.now - A.wobbleWindowMs) s.win.shift();
      const loud = f.db > shoutDb;
      const wobbly = s.win.length > 10 && std(s.win.map((w) => w[1])) > A.wobbleStdDb;
      if (inZone) s.zoneMs += f.dt;
      if (loud) s.shoutMs += f.dt;
      if (wobbly) s.wobbleMs += f.dt;
      // Short cues only after a condition persists, so they never flicker.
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
    dial.update(s.hold / 1000, f.db > shoutDb ? 'loud' : inZone ? 'good' : 'low');
    if (f.now - s.lastVoiced > A.endAfterSilenceMs || s.hold > A.maxAttemptSeconds * 1000) s.phase = 'ended';
  }

  async function attempt(i) {
    attemptLabel.textContent = `${i + 1}/${A.attempts}`;
    dial.update(0);
    fb.text('');
    showCue('<div class="cue-text">Let\'s go!</div>');
    await sleep(1400);
    for (let n = 3; n > 0 && alive; n--) { showCue(`<div class="cue-num">${n}</div>`); await sleep(800); }
    // Every try counts, however long. If nothing is heard for 15 s, move on gently.
    // Clear start signal: relaxed face, then it opens into 'aah' with "Say AAH!".
    showCue(NEUTRAL_FACE);
    await waitForQuiet(app, gate, () => alive);
    await sleep(700);
    showCue(`${AAH_FACE}<div class="cue-say">Say AAH!</div>`);
    cur = { phase: 'waiting', hold: 0, voicedMs: 0, zoneMs: 0, shoutMs: 0, wobbleMs: 0,
      win: [], runZone: 0, runLow: 0, runLoud: 0, runWobble: 0 };
    const waitStart = performance.now();
    while (alive && cur.phase !== 'ended') {
      if (cur.phase === 'waiting' && performance.now() - waitStart > 15000) cur.phase = 'ended';
      await sleep(50);
    }
    const s = cur; cur = null;
    if (!alive) return null;
    const v = Math.max(1, s.voicedMs);
    const r = { hold: s.hold / 1000, zonePct: s.zoneMs / v, steadyPct: 1 - s.wobbleMs / v, shoutPct: s.shoutMs / v };
    fb.say(r.hold > 0 && r.zonePct > 0.6 && r.steadyPct > 0.7 ? 'attemptGood' : 'attemptOk', true);
    await sleep(2000);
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
      zonePct: avg('zonePct'), steadyPct: avg('steadyPct'), shoutPct: avg('shoutPct'),
      targetDbfs: target, noiseDbfs: noise, attempts: results,
    };
    const progress = recordGame('aah', summary);
    app.go('results', { game: 'aah', summary, prevBest, progress });
  })();

  return () => { alive = false; unsub(); };
}
