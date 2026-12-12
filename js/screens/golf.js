// Aah Mini-golf. Hold an 'aah' to putt: the longer you sustain it, the further the ball rolls.
// A dotted aim line grows up the green while you hold, so you can see when to stop.
// 5 holes, each further away; 3 tries per hole. Score: 3 points for a hole in one, 2, 1, or 0.
// Gentle on volume: any aah at normal speaking level counts.
import { waitTap } from '../ui/ready.js';
import { h, $, sleep } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { Feedback } from '../ui/feedback.js';
import { createDial } from '../ui/dial.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';
import { createLevelBar } from '../ui/levelbar.js';
import { sfx } from '../ui/sound.js';

const W = 300, H = 520, TEE = 480, TOP = 40;
// Dark flag with yellow stripes: stands out from the green by shade and texture, not just colour.
export const FLAG_PATTERN = '<pattern id="flagstripes" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#1d2433"/><rect width="5" height="10" fill="#ffd23f"/></pattern>';

export function golf(app, { cal }) {
  const G = CONFIG.golf, A = CONFIG.aah;
  const gate = voiceGate(cal, app.engine);
  const pxPerS = (TEE - TOP) / G.fieldS;
  let dir = { x: 0, y: -1 }; // direction from the tee to the current hole
  // Point on the putting line `sec` seconds of aah from the tee (stays on the green).
  const at = (sec) => {
    const d = Math.min(sec, G.fieldS) * pxPerS;
    return { x: Math.max(26, Math.min(W - 26, W / 2 + dir.x * d)), y: Math.max(TOP - 10, TEE + dir.y * d) };
  };
  // The hole gets a little smaller as the player's Golf level rises.
  const tol = Math.max(0.25, G.toleranceS - 0.04 * (gameLevel('golf') - 1));
  const tolPx = tol * pxPerS;

  const el = h(`
    <section class="screen golf">
      <div class="golf-top"><div class="counter" id="hole"></div></div>
      <div class="golf-field">
        <svg viewBox="0 0 ${W} ${H}" class="green" aria-hidden="true">
          <defs><pattern id="stripes" width="60" height="60" patternUnits="userSpaceOnUse">
            <rect width="60" height="30" fill="#5cc46a"/><rect y="30" width="60" height="30" fill="#52b860"/></pattern>
            ${FLAG_PATTERN}</defs>
          <rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="60" fill="url(#stripes)" stroke="#3d9a4a" stroke-width="6"/>
          <circle id="zone" r="${Math.max(tolPx, 22)}" fill="#fff59a" opacity=".55" stroke="#fff" stroke-width="4" stroke-dasharray="8 8" class="golf-zone"/>
          <circle id="cupring" r="21" fill="#fff"/>
          <circle id="cup" r="16" fill="#1d3b22"/>
          <g id="flag"><line x1="0" y1="0" x2="0" y2="-70" stroke="#fff" stroke-width="4"/><path d="M0 -70 L40 -58 L0 -46Z" fill="url(#flagstripes)" stroke="#1d2433" stroke-width="2"/></g>
          <line id="aim" x1="${W / 2}" x2="${W / 2}" y1="${TEE}" y2="${TEE}" stroke="#fff" stroke-width="6" stroke-dasharray="2 14" stroke-linecap="round"/>
          <circle id="aimdot" cx="${W / 2}" cy="${TEE}" r="9" fill="none" stroke="#fff" stroke-width="4" opacity="0"/>
          <rect x="${W / 2 - 22}" y="${TEE - 4}" width="44" height="12" rx="6" fill="#3d9a4a"/>
          <g id="spares"></g>
          <circle id="ball" cx="${W / 2}" cy="${TEE}" r="12" fill="#fff" stroke="#9aa9b6" stroke-width="2"/>
        </svg>
        <div class="golf-dial" id="dialwrap"></div>
        <div id="lbwrap" class="golf-lb"></div>
      </div>
      <p class="feedback big" id="msg"></p>
    </section>`);
  app.root.append(el);
  const q = (s) => $(el, s);
  const ball = q('#ball'), aim = q('#aim'), aimdot = q('#aimdot'), cup = q('#cup'), flag = q('#flag'), zone = q('#zone');
  const dial = createDial({ period: G.fieldS, size: 'small' });
  q('#dialwrap').append(dial.el);
  const lb = createLevelBar();
  q('#lbwrap').append(lb.el);
  const fb = new Feedback(q('#msg'), 2000);

  let alive = true, cur = null;
  const unsub = app.engine.onFrame((f) => {
    lb.update(f, gate.threshold(f));
    if (cur) track(cur, f);
  });

  function track(s, f) {
    const voiced = gate.voiced(f);
    if (s.phase === 'waiting' && voiced) { s.phase = 'voicing'; s.lastVoiced = f.now; fb.text(''); aimdot.setAttribute('opacity', 1); }
    if (s.phase !== 'voicing') return;
    if (voiced) {
      s.lastVoiced = f.now;
      s.ms += f.dt;
    }
    const p = at(s.ms / 1000);
    aim.setAttribute('x2', p.x); aim.setAttribute('y2', p.y);
    aimdot.setAttribute('cx', p.x); aimdot.setAttribute('cy', p.y);
    dial.update(s.ms / 1000, voiced ? 'good' : 'low');
    if (f.now - s.lastVoiced > A.endAfterSilenceMs) s.phase = 'ended';
  }

  const cupring = q('#cupring');
  function placeHole(sec, angleDeg) {
    const a = (angleDeg * Math.PI) / 180;
    dir = { x: Math.sin(a), y: -Math.cos(a) };
    const p = at(sec);
    for (const n of [cup, cupring, zone]) { n.setAttribute('cx', p.x); n.setAttribute('cy', p.y); }
    flag.setAttribute('transform', `translate(${p.x} ${p.y})`);
    flag.style.opacity = 1;
  }
  // Spare balls wait beside the tee; the next one rolls onto the tee for each putt.
  const SPARE_X = (k) => W / 2 - 48 - k * 30;
  function drawSpares(n) {
    q('#spares').innerHTML = Array.from({ length: n }, (_, k) =>
      `<circle cx="${SPARE_X(k)}" cy="${TEE + 2}" r="11" fill="#fff" stroke="#9aa9b6" stroke-width="2"/>`).join('');
    q('#spares').setAttribute('aria-label', `${n} spare balls`);
  }
  async function resetBall(spares, fromSpare) {
    drawSpares(spares);
    ball.setAttribute('cy', TEE); ball.setAttribute('r', 12); ball.style.opacity = 1;
    if (fromSpare) {
      // Next ball rolls in from the spares.
      for (let k = 0; k <= 1; k += 0.08) { ball.setAttribute('cx', SPARE_X(0) + (W / 2 - SPARE_X(0)) * (1 - (1 - k) ** 2)); await sleep(16); }
    }
    ball.setAttribute('cx', W / 2);
    for (const [k, v] of [['x2', W / 2], ['y2', TEE]]) aim.setAttribute(k, v);
    aimdot.setAttribute('cx', W / 2); aimdot.setAttribute('cy', TEE); aimdot.setAttribute('opacity', 0);
    dial.update(0);
  }
  async function roll(to, sink) {
    sfx.putt();
    const t0 = performance.now(), dur = 1000;
    for (;;) {
      const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - (1 - k) ** 3; // ease out, like a ball slowing
      ball.setAttribute('cx', W / 2 + (to.x - W / 2) * e);
      ball.setAttribute('cy', TEE + (to.y - TEE) * e);
      if (k >= 1) break;
      await sleep(16);
    }
    if (sink) {
      sfx.plop();
      flag.style.opacity = 0;
      for (let r = 12; r > 3; r -= 1) { ball.setAttribute('r', r); await sleep(25); }
      ball.style.opacity = 0;
    }
  }

  (async () => {
    q('#hole').innerHTML = `Hole 1 <small>of ${G.holes.length}</small>`;
    placeHole(G.holes[0], G.angles[0] || 0);
    await resetBall(G.tries - 1, false);
    await waitTap(el, { float: true });
    if (!alive) return;
    let score = 0, holesInOne = 0;
    const holes = [];
    for (let i = 0; i < G.holes.length && alive; i++) {
      const target = G.holes[i];
      q('#hole').innerHTML = `Hole ${i + 1} <small>of ${G.holes.length}</small>`;
      placeHole(target, G.angles[i] || 0);
      let made = 0, putted = false;
      for (let t = 1; t <= G.tries && alive; t++) {
        // Ball on the tee, spares beside it.
        await resetBall(G.tries - t, putted);
        putted = false;
        fb.text(t === 1 ? 'Aah to putt' : 'Again!');
        await waitForQuiet(app, gate, () => alive);
        cur = { phase: 'waiting', ms: 0 };
        while (alive && cur.phase !== 'ended') await sleep(40);
        if (!alive) return;
        const sec = cur.ms / 1000;
        cur = null;
        if (sec < 0.3) { t--; continue; } // a cough or a click doesn't use up a try
        putted = true;
        const sink = Math.abs(sec - target) <= tol;
        await roll(sink ? at(target) : at(sec), sink);
        if (sink) { made = t; drawSpares(0); if (t === 1) sfx.levelUp(); else sfx.yay(); break; }
        sfx.miss();
        fb.text(sec < target ? 'A bit longer' : 'A bit shorter');
        await sleep(2000);
      }
      const pts = made ? G.tries + 1 - made : 0;
      score += pts;
      if (made === 1) holesInOne++;
      holes.push({ target, tries: made || null, pts });
      fb.text(made === 1 ? 'Hole in one! 🎉' : made ? 'In the hole!' : 'Next hole');
      await sleep(2400);
    }
    if (!alive) return;
    const summary = { score, maxScore: G.holes.length * G.tries, holesInOne, holes };
    const progress = recordGame('golf', summary);
    app.go('results', { game: 'golf', summary, progress });
  })();

  return () => { alive = false; unsub(); };
}
