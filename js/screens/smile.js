// Smile exercise: biggest possible smile, held, then relax. Repeated for a few reps.
// The avatar amplifies the smile so even small movements show, while the meter
// shows the real amount against the user's personal target.
import { h, $, sleep, clamp } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { Feedback } from '../ui/feedback.js';
import { createAvatar } from '../ui/avatar.js';

export function smile(app, { cal }) {
  const S = CONFIG.smile;
  const gain = app.store.settings().avatarGain ?? S.defaultAvatarGain;
  const span = Math.max(0.05, cal.max - cal.rest);
  const norm = (raw) => Math.max(0, (raw - cal.rest) / span); // 1.0 = today's calibrated biggest smile
  const METER_MAX = 1.3;
  const prevBest = app.store.best('smile', 'peakRaw');

  const el = h(`
    <section class="screen">
      <header class="bar">
        <button class="icon-btn" id="quit" aria-label="Stop">✕</button>
        <div class="step-label" id="rep"></div>
        <div class="dots" id="dots"></div>
      </header>
      <div class="avatar-stage" id="stage"></div>
      <p class="feedback big" id="msg"></p>
      <div class="hold-bar"><div id="hold"></div></div>
      <div class="real">
        <div class="real-label">Your real smile <strong id="pct">0%</strong></div>
        <div class="hmeter tall">
          <div class="hfill" id="fill"></div>
          <div class="target-line" style="left:${(1 / METER_MAX) * 100}%"><span>target</span></div>
        </div>
      </div>
      <div class="lost" id="lost" hidden>Can't see your face.<br>Check the phone is facing you.</div>
    </section>`);
  app.root.append(el);
  document.body.classList.add('show-cam');
  const avatar = createAvatar();
  $(el, '#stage').append(avatar.el);
  const fill = $(el, '#fill'), pct = $(el, '#pct'), hold = $(el, '#hold'), lost = $(el, '#lost');
  const dots = $(el, '#dots');
  dots.innerHTML = Array.from({ length: S.reps }, () => '<i></i>').join('');
  const fb = new Feedback($(el, '#msg'), 2200);
  $(el, '#quit').onclick = () => app.go('home');

  let alive = true;
  let p = 0, present = false;
  let rep = null;
  let peakRaw = 0;
  const reps = [];

  const unsub = app.engine.onFrame((f) => {
    present = f.facePresent;
    lost.hidden = present;
    if (!present) return;
    p = norm(f.smileRaw);
    if (f.smileRaw > peakRaw) peakRaw = f.smileRaw;
    avatar.update(clamp(norm(f.smileLeft) * gain), clamp(norm(f.smileRight) * gain));
    fill.style.width = (clamp(p / METER_MAX) * 100).toFixed(1) + '%';
    fill.classList.toggle('good', p >= S.holdThreshold);
    pct.textContent = Math.round(p * 100) + '%';
    if (rep) trackRep(rep, f);
  });

  function trackRep(r, f) {
    if (r.phase !== 'smile') return;
    r.elapsed += f.dt;
    if (p > r.peak) { r.peak = p; r.peakL = norm(f.smileLeft); r.peakR = norm(f.smileRight); }
    if (p >= S.holdThreshold) {
      r.held += f.dt;
      if (r.held > 300) fb.say('smileHold');
    } else {
      r.held = Math.max(0, r.held - f.dt * 1.5);
      if (r.elapsed > 2500 && p > S.holdThreshold * 0.6) fb.say('smileNearly');
    }
    hold.style.width = clamp(r.held / (S.holdSeconds * 1000)) * 100 + '%';
    if (r.held >= S.holdSeconds * 1000) { r.phase = 'done'; r.reached = true; }
    else if (r.elapsed > S.repTimeoutSeconds * 1000) r.phase = 'done';
  }

  (async () => {
    fb.text('Get ready to smile');
    await sleep(1800);
    for (let i = 0; i < S.reps && alive; i++) {
      $(el, '#rep').textContent = `Smile ${i + 1} of ${S.reps}`;
      rep = { phase: 'smile', elapsed: 0, held: 0, peak: 0, reached: false };
      fb.say('smileGo', true);
      while (alive && rep.phase === 'smile') await sleep(50);
      if (!alive) return;
      const r = rep; rep = null;
      reps.push({ peakPct: r.peak, reached: r.reached, asym: Math.abs((r.peakL || 0) - (r.peakR || 0)) });
      dots.children[i].className = r.reached ? 'done' : 'tried';
      hold.style.width = '0%';
      fb.say(r.reached ? 'repDone' : 'repTimeout', true);
      await sleep(1000);
      if (i === S.reps - 1) break;
      fb.say('relax', true);
      // Wait until the face has properly relaxed before the next rep.
      const t0 = performance.now();
      let relaxedFor = 0;
      while (alive && (performance.now() - t0 < 2000 || relaxedFor < 800)) {
        relaxedFor = present && p < S.relaxThreshold ? relaxedFor + 100 : 0;
        await sleep(100);
      }
    }
    if (!alive) return;
    const summary = {
      reps: reps.length,
      repsReached: reps.filter((r) => r.reached).length,
      peakPct: Math.max(...reps.map((r) => r.peakPct)),
      avgPeakPct: reps.reduce((a, r) => a + r.peakPct, 0) / reps.length,
      asymmetry: reps.reduce((a, r) => a + r.asym, 0) / reps.length,
      peakRaw,
      calRest: cal.rest,
      calMax: cal.max,
    };
    app.store.addSession('smile', summary);
    app.go('results', { game: 'smile', summary, prevBest });
  })();

  return () => { alive = false; unsub(); document.body.classList.remove('show-cam'); };
}
