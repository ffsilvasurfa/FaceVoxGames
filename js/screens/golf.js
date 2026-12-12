// Aah Mini-golf. Hold an 'aah' to putt: the longer you sustain it, the further the ball rolls.
// A dotted aim line grows up the green while you hold, so you can see when to stop.
// 5 holes, each further away; 3 tries per hole. Score: 3 points for a hole in one, 2, 1, or 0.
// Gentle on volume: any aah at normal speaking level counts.
import { h, $, sleep } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { Feedback } from '../ui/feedback.js';
import { createDial } from '../ui/dial.js';
import { voiceGate } from '../engine/voice.js';
import { createLevelBar } from '../ui/levelbar.js';

const W = 300, H = 520, TEE = 480, TOP = 40;

export function golf(app, { cal }) {
  const G = CONFIG.golf, A = CONFIG.aah;
  const gate = voiceGate(cal, app.engine);
  const yAt = (sec) => TEE - (Math.min(sec, G.fieldS) / G.fieldS) * (TEE - TOP);
  // The hole gets a little smaller as the player's Golf level rises.
  const tol = Math.max(0.25, G.toleranceS - 0.04 * (gameLevel('golf') - 1));
  const tolPx = (tol / G.fieldS) * (TEE - TOP);

  const el = h(`
    <section class="screen golf">
      <div class="golf-top"><div class="counter" id="hole"></div><div class="tries" id="tries"></div></div>
      <div class="golf-field">
        <svg viewBox="0 0 ${W} ${H}" class="green" aria-hidden="true">
          <defs><pattern id="stripes" width="60" height="60" patternUnits="userSpaceOnUse">
            <rect width="60" height="30" fill="#5cc46a"/><rect y="30" width="60" height="30" fill="#52b860"/></pattern></defs>
          <rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="60" fill="url(#stripes)" stroke="#3d9a4a" stroke-width="6"/>
          <ellipse id="zone" cx="${W / 2}" rx="${tolPx * 1.6}" ry="${tolPx}" fill="#7fd98a" opacity=".6"/>
          <circle id="cup" cx="${W / 2}" r="16" fill="#1d3b22"/>
          <g id="flag"><line x1="0" y1="0" x2="0" y2="-70" stroke="#fff" stroke-width="4"/><path d="M0 -70 L40 -58 L0 -46Z" fill="#e0453a"/></g>
          <line id="aim" x1="${W / 2}" x2="${W / 2}" y1="${TEE}" y2="${TEE}" stroke="#fff" stroke-width="6" stroke-dasharray="2 14" stroke-linecap="round"/>
          <circle id="aimdot" cx="${W / 2}" cy="${TEE}" r="9" fill="none" stroke="#fff" stroke-width="4" opacity="0"/>
          <rect x="${W / 2 - 22}" y="${TEE - 4}" width="44" height="12" rx="6" fill="#3d9a4a"/>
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
    const y = yAt(s.ms / 1000);
    aim.setAttribute('y2', y);
    aimdot.setAttribute('cy', y);
    dial.update(s.ms / 1000, voiced ? 'good' : 'low');
    if (f.now - s.lastVoiced > A.endAfterSilenceMs) s.phase = 'ended';
  }

  function placeHole(sec) {
    const y = yAt(sec);
    cup.setAttribute('cy', y);
    zone.setAttribute('cy', y);
    flag.setAttribute('transform', `translate(${W / 2} ${y})`);
    flag.style.opacity = 1;
  }
  function resetBall() {
    ball.setAttribute('cy', TEE); ball.setAttribute('r', 12); ball.style.opacity = 1;
    aim.setAttribute('y2', TEE); aimdot.setAttribute('cy', TEE); aimdot.setAttribute('opacity', 0);
    dial.update(0);
  }
  async function roll(toY, sink) {
    const from = TEE, t0 = performance.now(), dur = 900;
    for (;;) {
      const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - (1 - k) ** 3; // ease out, like a ball slowing
      ball.setAttribute('cy', from + (toY - from) * e);
      if (k >= 1) break;
      await sleep(16);
    }
    if (sink) {
      flag.style.opacity = 0;
      for (let r = 12; r > 3; r -= 1) { ball.setAttribute('r', r); await sleep(25); }
      ball.style.opacity = 0;
    }
  }

  (async () => {
    let score = 0, holesInOne = 0;
    const holes = [];
    for (let i = 0; i < G.holes.length && alive; i++) {
      const target = G.holes[i];
      q('#hole').textContent = `⛳ ${i + 1}/${G.holes.length}`;
      placeHole(target);
      let made = 0;
      for (let t = 1; t <= G.tries && alive; t++) {
        q('#tries').innerHTML = Array.from({ length: G.tries }, (_, k) => `<i class="${k < t - 1 ? 'used' : ''}"></i>`).join('');
        resetBall();
        fb.text(t === 1 ? 'Aah to putt' : 'Again!');
        cur = { phase: 'waiting', ms: 0 };
        while (alive && cur.phase !== 'ended') await sleep(40);
        if (!alive) return;
        const sec = cur.ms / 1000;
        cur = null;
        if (sec < 0.3) { t--; continue; } // a cough or a click doesn't use up a try
        const sink = Math.abs(sec - target) <= tol;
        await roll(sink ? yAt(target) : yAt(sec), sink);
        if (sink) { made = t; break; }
        fb.text(sec < target ? 'A bit longer' : 'A bit shorter');
        await sleep(1300);
      }
      const pts = made ? G.tries + 1 - made : 0;
      score += pts;
      if (made === 1) holesInOne++;
      holes.push({ target, tries: made || null, pts });
      fb.text(made === 1 ? 'Hole in one! 🎉' : made ? 'In the hole!' : 'Next hole');
      await sleep(1600);
    }
    if (!alive) return;
    const summary = { score, maxScore: G.holes.length * G.tries, holesInOne, holes };
    const progress = recordGame('golf', summary);
    app.go('results', { game: 'golf', summary, progress });
  })();

  return () => { alive = false; unsub(); };
}
