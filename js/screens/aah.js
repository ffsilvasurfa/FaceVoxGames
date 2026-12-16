// Voice exercise: sustained 'aah' at speech level.
// Scores volume (time in the personal target zone), sustain (hold time),
// steadiness (no wavering) and flags shouting. Visual feedback only:
// a sliding bar against the target, and a watch-style dial for the hold.
import { waitTap } from '../ui/ready.js';
import { h, $, sleep, clamp, std } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { Feedback } from '../ui/feedback.js';
import { createDial } from '../ui/dial.js';
import { createInkFace } from '../ui/inkfaces.js';
import { sfx } from '../ui/sound.js';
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
  const fb = new Feedback($(el, '#msg'));
  // The guide face stays in one place the whole time and only animates. Underneath it, one
  // fixed-size slot holds the start button, a short cue ("Let's go!", "Say AAH!") or the timer.
  const buddy = createInkFace('pebble', { label: 'FaceVox guide', cls: 'cue-face' });
  const slot = h('<div class="aah-slot"></div>');
  side.classList.add('both');
  side.replaceChildren(buddy.el, slot);
  const say = (text) => { slot.innerHTML = text ? `<div class="cue-say">${text}</div>` : ''; };
  const showDial = () => slot.replaceChildren(dial.el);
  let openNow = 0, openAnim = 0, wobble = false;
  function animateOpen(goal) {
    cancelAnimationFrame(openAnim);
    buddy.el.classList.toggle('aahing', goal > 0);
    const from = openNow, t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 450);
      openNow = from + (goal - from) * (1 - Math.pow(1 - k, 3));
      // While Sarah's 'aah' plays, the mouth moves a little with the sound.
      const o = wobble ? openNow * (0.92 + 0.06 * Math.sin(now / 80)) : openNow;
      buddy.update({ open: o, smileL: 0.15, smileR: 0.15 });
      if ((k < 1 || wobble) && alive) openAnim = requestAnimationFrame(step);
    };
    openAnim = requestAnimationFrame(step);
  }
  // The face says 'aah' out loud (Sarah-Jane's voice) for about a second, then goes quiet so
  // the microphone only hears the player. The mouth stays open as the cue until they start.
  const aahSound = new Audio('media/sarah-aah.mp3');
  aahSound.preload = 'auto';
  // The mic must never hear this clip: the try only starts after the clip has fully stopped
  // (paused, not just faded) plus 150 ms for the echo.
  async function sayAah() {
    wobble = true;
    animateOpen(1);
    aahSound.currentTime = 0; aahSound.volume = 1;
    // Wait for playback to really start (or fail), so a late start can't sneak in after we stop it.
    await Promise.race([aahSound.play().catch(() => {}), sleep(1500)]);
    await sleep(1000);
    for (let v = 1; v > 0; v -= 0.2) { aahSound.volume = Math.max(0, v); await sleep(40); }
    aahSound.pause();
    aahSound.currentTime = 0;
    wobble = false;
    animateOpen(1);
  }

  let alive = true;
  let cur = null; // live attempt state
  const results = [];

  // The level bar only comes alive at "Your turn!", so it never reacts before the player is told what to do.
  let listening = false;
  const vmeter = $(el, '.vmeter');
  const setListening = (on) => { listening = on; vmeter.classList.toggle('idle', !on); if (!on) { level.style.height = '0%'; level.className = 'vlevel off'; } };
  setListening(false);
  const unsub = app.engine.onFrame((f) => {
    if (!listening) return;
    level.style.height = (pos(f.db) * 100).toFixed(1) + '%';
    level.className = 'vlevel ' + (f.db > shoutDb ? 'loud' : f.db >= zoneLo && f.db <= zoneHi ? 'good' : gate.voiced(f) ? 'low' : 'off');
    if (cur) track(cur, f);
  });

  function track(s, f) {
    const voiced = gate.voiced(f);
    // Sound that was already going when the try began (the tail of the face's clip) doesn't start
    // it: wait for a quiet moment, or 0.4 s of continuous sound, which can only be the player.
    if (!s.armed) { if (!voiced || f.now - s.born > 400) s.armed = true; else return; }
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
    say('');
    // One tap to start; after that the tries follow on by themselves, at a calm pace.
    if (i === 0) await waitTap(slot, { label: 'Start' });
    if (!alive) return null;
    // The face shows what to do straight away: a quick smile, then it says 'aah' (Sarah-Jane's voice).
    say('Let\'s go!');
    buddy.update({ smileL: 0.7, smileR: 0.7 });
    await sleep(500);
    if (!alive) return null;
    await sayAah();
    if (!alive) return null;
    // Now it's the player's turn, straight away: the bar comes alive and the face keeps its mouth
    // open as the cue. The try itself starts listening 150 ms later, once the speaker has fully
    // stopped and its echo has died away, so the clip can never count as the player's aah.
    say('Your turn!');
    setListening(true);
    await sleep(150);
    if (!alive) return null;
    cur = { phase: 'waiting', armed: false, born: performance.now(), hold: 0, voicedMs: 0, zoneMs: 0, shoutMs: 0, wobbleMs: 0,
      win: [], runZone: 0, runLow: 0, runLoud: 0, runWobble: 0 };
    const waitStart = performance.now();
    while (alive && cur.phase !== 'ended') {
      if (cur.phase === 'waiting' && performance.now() - waitStart > 15000) cur.phase = 'ended';
      await sleep(50);
    }
    const s = cur; cur = null;
    animateOpen(0);
    say('');
    setListening(false);
    if (!alive) return null;
    const v = Math.max(1, s.voicedMs);
    const r = { hold: s.hold / 1000, zonePct: s.zoneMs / v, steadyPct: 1 - s.wobbleMs / v, shoutPct: s.shoutMs / v };
    if (r.hold > 0.5) sfx.yay();
    fb.say(r.hold > 0 && r.zonePct > 0.6 && r.steadyPct > 0.7 ? 'attemptGood' : 'attemptOk', true);
    await sleep(3500); // time to enjoy the 'well done' and breathe before the next try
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

  return () => { alive = false; unsub(); cancelAnimationFrame(openAnim); aahSound.pause(); };
}
