// Calibration: measures voice and smile strength and saves them (shown in Progress).
//  1 quiet room (noise floor)  2 comfortable sustained 'aah'  3 relaxed face  4 biggest smile
import { waitTap } from '../ui/ready.js';
import { h, $, sleep, median, percentile, clamp } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { createDial } from '../ui/dial.js';
import { aahFace, neutralFace, smileFace } from '../ui/art.js';

// { only: 'voice' | 'face' } runs just that half (the web demos), and { then } is called when it's done.
export function calibrate(app, { next = 'games', only = null, then = null }) {
  const C = CONFIG.calibration;
  const el = h(`
    <section class="screen center">
      <div class="counter" id="step"></div>
      <div class="cal-cue" id="cue"></div>
      <h2 class="headline" id="instr"></h2>
      <div class="cal-dial" id="dialwrap"></div>
      <div class="hmeter"><div class="hfill" id="fill"></div></div>
    </section>`);
  app.root.append(el);
  const step = $(el, '#step'), cue = $(el, '#cue'), instr = $(el, '#instr'), fill = $(el, '#fill'), dialwrap = $(el, '#dialwrap');
  let alive = true, frame = null, collector = null, kind = 'voice';
  const unsub = app.engine.onFrame((f) => {
    frame = f;
    if (collector) collector(f);
    // Live meter so the user sees they are being heard or seen.
    const v = kind === 'voice' ? clamp((f.db + 70) / 60) : (f.facePresent ? clamp(f.smileRaw) : 0);
    fill.style.width = (v * 100).toFixed(1) + '%';
  });
  const total = only ? 2 : 4, skip = only === 'face' ? 2 : 0;
  const set = (n, icon, text) => { step.textContent = `${n - skip}/${total}`; cue.innerHTML = icon; instr.textContent = text; };
  // Each step is shown first and starts only when the player taps.
  // One tap to start (step 1); the later steps follow on by themselves after a calm pause.
  let started = false;
  const ready = async () => { if (!started) { started = true; await waitTap(dialwrap, { word: 'START', label: 'Start' }); } else await sleep(1800); return alive; };

  async function countdown() {
    const save = cue.innerHTML;
    for (let i = 3; i > 0 && alive; i--) { cue.innerHTML = `<div class="cue-num">${i}</div>`; await sleep(800); }
    cue.innerHTML = save;
  }
  // Collect a value every frame for `seconds`, with a dial sweeping round once.
  async function record(seconds, pick) {
    const dial = createDial({ period: seconds, size: 'small' });
    dialwrap.replaceChildren(dial.el);
    const vals = [];
    collector = (f) => { const v = pick(f); if (v != null) vals.push(v); };
    const t0 = performance.now();
    while (alive && performance.now() - t0 < seconds * 1000) {
      dial.update((performance.now() - t0) / 1000, 'good');
      await sleep(50);
    }
    collector = null;
    dialwrap.replaceChildren();
    return vals;
  }
  async function waitForFace() {
    if (frame && frame.faceReady && frame.facePresent) return;
    const prev = [cue.innerHTML, instr.textContent];
    cue.innerHTML = '<div class="cue-emoji">📱🙂</div>';
    instr.textContent = 'Face the phone';
    while (alive && !(frame && frame.faceReady && frame.facePresent)) await sleep(150);
    [cue.innerHTML, instr.textContent] = prev;
  }

  async function runVoice() {
    set(1, neutralFace(), 'Quiet');
    if (!(await ready())) return null;
    await sleep(600);
    const quiet = await record(C.quietSeconds, (f) => f.db);
    const noiseDb = percentile(quiet, 0.2); // low percentile: robust to a brief noise during the quiet step
    for (let tries = 0; alive; tries++) {
      set(2, aahFace(), tries ? 'Aah, a bit louder' : 'Aah');
      if (!(await ready())) return null;
      await countdown();
      const vals = await record(C.aahSeconds, (f) => f.db);
      const voiced = vals.filter((d) => d > noiseDb + CONFIG.aah.voiceAboveNoiseDb);
      const voicedSec = voiced.length / Math.max(1, vals.length) * C.aahSeconds;
      if (voicedSec >= 1.5 || tries >= 2) return { noiseDb, aahDb: voiced.length ? median(voiced) : noiseDb + 20, voicedSec };
    }
  }

  async function runFace() {
    await waitForFace();
    set(3, neutralFace(), 'Relax');
    if (!(await ready())) return null;
    await sleep(600);
    const restVals = await record(C.restFaceSeconds, (f) => (f.facePresent ? f.smileRaw : null));
    const rest = median(restVals) || 0;
    for (let tries = 0; alive; tries++) {
      await waitForFace();
      set(4, smileFace(), tries ? 'Bigger smile!' : 'Big smile!');
      if (!(await ready())) return null;
      await countdown();
      const vals = await record(C.bigSmileSeconds, (f) => (f.facePresent ? f.smileRaw : null));
      const max = percentile(vals, 0.9) || 0;
      if (max - rest >= 0.1 || tries >= 1) return { rest, max: Math.max(max, rest + 0.15) };
    }
  }

  (async () => {
    if (only !== 'face') {
      const voice = await runVoice();
      if (!alive || !voice) return;
      app.store.addCalibration('voice', voice);
    }
    if (only !== 'voice') {
      kind = 'face';
      document.body.classList.add('show-cam');
      const face = await runFace();
      if (!alive || !face) return;
      app.store.addCalibration('face', face);
    }
    step.textContent = '';
    cue.innerHTML = smileFace();
    instr.textContent = 'All set!';
    await sleep(2200);
    if (!alive) return;
    if (then) then();
    else if (next === 'dose') app.nextDose();
    else if (next === 'dose-retry') app.playGame(app.DOSE[app.dose.i].id);
    else app.go(next);
  })();

  return () => { alive = false; unsub(); document.body.classList.remove('show-cam'); };
}
