// Golf demo, shown before each round: the purple teddy says 'aah' (Sarah-Jane's voice) and the ball's aim line grows
// while it holds; when it stops, the ball rolls into the hole. Shown once, in grey (demo look), then the
// golf screen opens with its PLAY button.
import { h, $, sleep } from '../ui/dom.js';
import { demoMode } from '../ui/ready.js';
import { createCharacter } from '../ui/character.js';
import { FLAG_PATTERN } from './golf.js';
import { sfx } from '../ui/sound.js';

export function golfDemo(app, { cal }) {
  const TEE = 330, HOLE = 90;
  const el = h(`
    <section class="screen center golf-demo">
      <h2 class="game-title">Golf</h2>
      <div class="demo-row">
        <div id="buddy"></div>
        <svg viewBox="0 0 160 370" class="demo-green" aria-hidden="true">
          <defs>${FLAG_PATTERN}</defs>
          <rect x="6" y="6" width="148" height="358" rx="40" fill="#5cc46a" stroke="#3d9a4a" stroke-width="5"/>
          <circle cx="80" cy="${HOLE}" r="17" fill="#fff"/><circle cx="80" cy="${HOLE}" r="13" fill="#1d3b22"/>
          <g id="flag" transform="translate(80 ${HOLE})"><line y2="-56" stroke="#fff" stroke-width="4"/><path d="M0 -56 L32 -46 L0 -36Z" fill="url(#flagstripes)" stroke="#1d2433" stroke-width="2"/></g>
          <line id="aim" x1="80" x2="80" y1="${TEE}" y2="${TEE}" stroke="#fff" stroke-width="5" stroke-dasharray="2 12" stroke-linecap="round"/>
          <circle id="ball" cx="80" cy="${TEE}" r="10" fill="#fff" stroke="#9aa9b6" stroke-width="2"/>
        </svg>
      </div>
      <p class="headline" id="say"></p>
    </section>`);
  app.root.append(el);
  // The demo uses YOUR purple teddy, with Sarah-Jane's real 'aah' sound.
  const buddy = createCharacter('player');
  const aahSound = new Audio('media/sarah-aah.mp3');
  aahSound.preload = 'auto';
  buddy.el.classList.add('demo-buddy');
  $(el, '#buddy').replaceWith(buddy.el);
  const aim = $(el, '#aim'), ball = $(el, '#ball'), flag = $(el, '#flag'), say = $(el, '#say');
  let alive = true;
  const endDemo = demoMode(el);

  (async () => {
    for (let pass = 0; pass < 1 && alive; pass++) {
      ball.setAttribute('cy', TEE); ball.setAttribute('r', 10); ball.style.opacity = 1; flag.style.opacity = 1;
      aim.setAttribute('y2', TEE);
      buddy.update({});
      say.textContent = '';
      await sleep(900); if (!alive) return;
      // Hold 'aah': aim line grows towards the hole.
      say.textContent = 'Aah…';
      buddy.el.classList.add('aahing');
      aahSound.currentTime = 0; aahSound.play().catch(() => {});
      const t0 = performance.now(), dur = 2700;
      while (alive) {
        const k = Math.min(1, (performance.now() - t0) / dur);
        buddy.update({ open: Math.min(1, k * 6) * (0.9 + 0.05 * Math.sin(performance.now() / 90)) });
        aim.setAttribute('y2', TEE - (TEE - HOLE) * k);
        if (k >= 1) break;
        await sleep(16);
      }
      buddy.el.classList.remove('aahing');
      buddy.update({});
      say.textContent = 'Stop!';
      await sleep(500); if (!alive) return;
      // Putt: the ball rolls up the line and drops in.
      sfx.putt();
      const r0 = performance.now();
      while (alive) {
        const k = Math.min(1, (performance.now() - r0) / 900), e = 1 - (1 - k) ** 3;
        ball.setAttribute('cy', TEE - (TEE - HOLE) * e);
        if (k >= 1) break;
        await sleep(16);
      }
      if (!alive) return;
      sfx.plop(); flag.style.opacity = 0;
      for (let r = 10; r > 3; r--) { ball.setAttribute('r', r); await sleep(25); }
      ball.style.opacity = 0;
      say.textContent = 'In!';
      buddy.update({ smileL: 1, smileR: 1 });
      await sleep(1500);
    }
    endDemo();
    if (alive) app.go('golf', { cal });
  })();
  return () => { alive = false; aahSound.pause(); };
}
