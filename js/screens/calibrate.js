// Calibration runs before every game, so scores always match today's room, phone and user.
//  voice: background noise floor, then a comfortable sustained 'aah'
//  face:  relaxed face, then biggest smile
import { h, $, sleep, median, percentile, clamp } from '../ui/dom.js';
import { CONFIG } from '../config.js';

export function calibrate(app, { next = 'games' }) {
  let kind = 'voice';
  const el = h(`
    <section class="screen center">
      <p class="step-label" id="step">Calibration: voice and smile</p>
      <h2 class="headline" id="instr"></h2>
      <div class="count" id="count"></div>
      <div class="hmeter"><div class="hfill" id="fill"></div></div>
      <p class="feedback" id="msg"></p>
    </section>`);
  app.root.append(el);
  const instr = $(el, '#instr'), count = $(el, '#count'), fill = $(el, '#fill'), msg = $(el, '#msg');
  let alive = true;
  let frame = null;
  let collector = null;
  const unsub = app.engine.onFrame((f) => {
    frame = f;
    if (collector) collector(f);
    // Live meter so the user sees they are being heard or seen.
    const v = kind === 'voice' ? clamp((f.db + 70) / 60) : (f.facePresent ? clamp(f.smileRaw) : 0);
    fill.style.width = (v * 100).toFixed(1) + '%';
  });

  async function countdown(n) {
    for (let i = n; i > 0 && alive; i--) { count.textContent = i; await sleep(800); }
    count.textContent = '';
  }
  // Collect a value every frame for `seconds`, showing a shrinking timer.
  async function record(seconds, pick) {
    const vals = [];
    collector = (f) => { const v = pick(f); if (v != null) vals.push(v); };
    const end = performance.now() + seconds * 1000;
    while (alive && performance.now() < end) {
      count.textContent = Math.ceil((end - performance.now()) / 1000);
      await sleep(100);
    }
    collector = null;
    count.textContent = '';
    return vals;
  }
  async function waitForFace() {
    if (!frame || !frame.faceReady || !frame.facePresent) {
      instr.textContent = 'Looking for your face…';
      msg.textContent = 'Make sure your face is in view and well lit.';
      while (alive && !(frame && frame.faceReady && frame.facePresent)) await sleep(150);
      msg.textContent = '';
    }
  }

  async function runVoice() {
    const C = CONFIG.calibration;
    instr.textContent = 'Stay quiet for a moment';
    msg.textContent = 'Listening to the room…';
    await sleep(1200);
    const quiet = await record(C.quietSeconds, (f) => f.db);
    const noiseDb = percentile(quiet, 0.5);
    msg.textContent = '';
    for (let tries = 0; alive; tries++) {
      instr.textContent = 'Now say “aaah” at your normal speaking volume and hold it';
      await countdown(3);
      instr.textContent = 'Aaaah…';
      const vals = await record(C.aahSeconds, (f) => f.db);
      const voiced = vals.filter((d) => d > noiseDb + CONFIG.aah.voiceAboveNoiseDb);
      const voicedSec = voiced.length / Math.max(1, vals.length) * C.aahSeconds;
      if (voicedSec >= 1.5 || tries >= 2) {
        const aahDb = voiced.length ? median(voiced) : noiseDb + 20;
        return { noiseDb, aahDb, voicedSec };
      }
      instr.textContent = "We didn't quite hear that";
      msg.textContent = "Let's try once more, a little stronger.";
      await sleep(2000);
      msg.textContent = '';
    }
  }

  async function runFace() {
    const C = CONFIG.calibration;
    await waitForFace();
    instr.textContent = 'Relax your face';
    await sleep(1500);
    const restVals = await record(C.restFaceSeconds, (f) => (f.facePresent ? f.smileRaw : null));
    const rest = median(restVals) || 0;
    for (let tries = 0; alive; tries++) {
      await waitForFace();
      instr.textContent = 'Now give your BIGGEST smile';
      await countdown(3);
      instr.textContent = 'Smile! Big as you can';
      const vals = await record(C.bigSmileSeconds, (f) => (f.facePresent ? f.smileRaw : null));
      const max = percentile(vals, 0.9) || 0;
      if (max - rest >= 0.1 || tries >= 1) {
        return { rest, max: Math.max(max, rest + 0.15) };
      }
      instr.textContent = 'Lovely, one more time';
      msg.textContent = 'Really stretch those cheeks!';
      await sleep(2000);
      msg.textContent = '';
    }
  }

  (async () => {
    const voice = await runVoice();
    if (!alive || !voice) return;
    app.store.addCalibration('voice', voice);
    instr.textContent = 'Great voice!';
    await sleep(1200);
    kind = 'face';
    document.body.classList.add('show-cam');
    const face = await runFace();
    if (!alive || !face) return;
    app.store.addCalibration('face', face);
    instr.textContent = 'All set!';
    await sleep(900);
    if (alive) app.go(next);
  })();

  return () => { alive = false; unsub(); document.body.classList.remove('show-cam'); };
}
