// Simple SVG avatar whose smile follows the user's in real time.
// Values passed in are already amplified by the game, 0 (neutral) to 1 (huge smile).
// The avatar is a mirror: the user's left smile shows on the right side of the screen.
import { clamp } from './dom.js';

export function createAvatar({ skin = '#ffd9b0', rim = '#e5b07f', hair = null } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'avatar';
  wrap.innerHTML = `
  <svg viewBox="0 0 200 200" role="img" aria-label="Avatar face that copies your smile">
    <circle cx="100" cy="100" r="88" fill="${skin}" stroke="${rim}" stroke-width="4"/>
    ${hair ? `<path d="M18 92 Q14 20 100 14 Q186 20 182 92 Q160 46 100 44 Q40 46 18 92Z" fill="${hair}"/>` : ''}
    <ellipse class="cheek cl" cx="58" cy="122" rx="16" ry="10" fill="#ff8f8f"/>
    <ellipse class="cheek cr" cx="142" cy="122" rx="16" ry="10" fill="#ff8f8f"/>
    <path class="brow bl" d="M55 64 Q70 56 85 64" stroke="#5a3a22" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path class="brow br" d="M115 64 Q130 56 145 64" stroke="#5a3a22" stroke-width="5" fill="none" stroke-linecap="round"/>
    <ellipse class="eye el" cx="70" cy="86" rx="9" ry="11" fill="#2b2b2b"/>
    <ellipse class="eye er" cx="130" cy="86" rx="9" ry="11" fill="#2b2b2b"/>
    <path class="mouth" fill="#7a2531" stroke="#5a1a24" stroke-width="4" stroke-linejoin="round"/>
    <path class="teeth" fill="#ffffff"/>
  </svg>`;
  const q = (s) => wrap.querySelector(s);
  const mouth = q('.mouth'), teeth = q('.teeth');
  const el = q('.el'), er = q('.er'), cl = q('.cl'), cr = q('.cr');

  function update(left, right) {
    // Screen-left corner shows the user's right side (mirror view).
    const sL = clamp(right), sR = clamp(left), s = (sL + sR) / 2;
    const yL = 130 - sL * 22, yR = 130 - sR * 22;   // corners lift
    const xL = 66 - sL * 14, xR = 134 + sR * 14;    // and widen
    const upper = 128 + s * 4;
    const lower = 134 + s * 72;                     // mouth opens into a grin
    mouth.setAttribute('d',
      `M${xL} ${yL} Q100 ${upper} ${xR} ${yR} Q100 ${lower} ${xL} ${yL} Z`);
    if (s > 0.35) {
      const ty = upper + 2, tb = upper + 6 + (s - 0.35) * 18;
      teeth.setAttribute('d', `M${xL + 10} ${yL + 2} Q100 ${ty - 2} ${xR - 10} ${yR + 2} Q100 ${tb + 8} ${xL + 10} ${yL + 2} Z`);
      teeth.style.opacity = 1;
    } else teeth.style.opacity = 0;
    // Eyes squint and cheeks lift and glow with a real (Duchenne) smile.
    el.setAttribute('ry', 11 - sL * 6);
    er.setAttribute('ry', 11 - sR * 6);
    cl.setAttribute('cy', 122 - sL * 10); cl.style.opacity = 0.25 + sL * 0.6;
    cr.setAttribute('cy', 122 - sR * 10); cr.style.opacity = 0.25 + sR * 0.6;
  }
  update(0, 0);
  return { el: wrap, update };
}
