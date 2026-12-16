// The FaceVox characters: a friendly teddy-style creature (not human, so nobody is cast
// as a particular skin tone). Blue = the game's mascot, purple = the player.
// update({ smileL, smileR, open, look }) animates it: smile 0..1 per side, open 0..1 (aah),
// look = { x, y } in -1..1 for where the eyes point.
export const PALETTES = {
  mascot: { fur: '#3a9ae6', dark: '#1f6fb5', light: '#cfe9ff', ear: '#9fd2ff' },
  player: { fur: '#8a6bef', dark: '#5f45c4', light: '#e6ddff', ear: '#c7b6ff' },
};

import { createInkFace, ACCENT, BLUSH_YOU } from './inkfaces.js';

// Fiona (16 Dec): one face throughout, and faces only where they teach a movement.
// Every demo/guide now gets the Pebble line-art face: blue blush for the guide, red for 'you'.
// The beetle's 'lion face' (tongue) shows as a wide-open mouth.
export function createCharacter(kind = 'mascot', { label = '' } = {}) {
  const face = createInkFace('pebble', { label: label || (kind === 'mascot' ? 'FaceVox guide' : 'You'), blush: kind === 'mascot' ? ACCENT : BLUSH_YOU });
  const update = (st = {}) => face.update({ ...st, open: Math.max(st.open || 0, (st.tongue || 0) * 0.9) });
  return { el: face.el, update };
}

// The old teddy, kept for reference only (not used).
let uid = 0;
export function createTeddy(kind = 'mascot', { label = '' } = {}) {
  const c = PALETTES[kind], id = 'ch' + uid++;
  const el = document.createElement('div');
  el.className = 'character ' + kind;
  el.innerHTML = `
  <svg viewBox="0 0 200 200" role="img" aria-label="${label || (kind === 'mascot' ? 'FaceVox teddy' : 'You')}">
    <defs>
      <radialGradient id="${id}g" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <radialGradient id="${id}s" cx="38%" cy="30%" r="80%"><stop offset=".55" stop-color="#001a40" stop-opacity="0"/><stop offset="1" stop-color="#001a40" stop-opacity=".28"/></radialGradient>
      <radialGradient id="${id}m" cx="45%" cy="25%" r="85%"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#001a40" stop-opacity=".12"/></radialGradient>
      <clipPath id="${id}eL"><ellipse cx="70" cy="96" rx="17" ry="20"/></clipPath>
      <clipPath id="${id}eR"><ellipse cx="130" cy="96" rx="17" ry="20"/></clipPath>
    </defs>
    <ellipse cx="100" cy="194" rx="56" ry="5" fill="#000" opacity=".08"/>
    <circle cx="44" cy="46" r="28" fill="${c.fur}"/><circle cx="44" cy="46" r="28" fill="url(#${id}s)"/><circle cx="44" cy="48" r="15" fill="${c.ear}"/><circle cx="44" cy="46" r="15" fill="url(#${id}s)"/>
    <circle cx="156" cy="46" r="28" fill="${c.fur}"/><circle cx="156" cy="46" r="28" fill="url(#${id}s)"/><circle cx="156" cy="48" r="15" fill="${c.ear}"/><circle cx="156" cy="46" r="15" fill="url(#${id}s)"/>
    <circle cx="100" cy="108" r="82" fill="${c.fur}"/>
    <circle cx="100" cy="108" r="82" fill="url(#${id}g)"/>
    <circle cx="100" cy="108" r="82" fill="url(#${id}s)"/>
    <ellipse cx="72" cy="58" rx="26" ry="12" fill="#fff" opacity=".22" transform="rotate(-20 72 58)"/>
    <path d="M86 30 Q92 18 100 28 Q108 16 114 30" fill="${c.fur}" stroke="${c.dark}" stroke-width="3" stroke-linecap="round"/>
    <g class="eyeL" clip-path="url(#${id}eL)">
      <ellipse cx="70" cy="96" rx="17" ry="20" fill="#fff"/>
      <g class="pupil"><circle cx="70" cy="98" r="10.5" fill="#17242c"/><circle cx="73.5" cy="93.5" r="3.6" fill="#fff"/></g>
      <ellipse class="lid" cx="70" cy="128" rx="24" ry="16" fill="${c.fur}"/>
    </g>
    <g class="eyeR" clip-path="url(#${id}eR)">
      <ellipse cx="130" cy="96" rx="17" ry="20" fill="#fff"/>
      <g class="pupil"><circle cx="130" cy="98" r="10.5" fill="#17242c"/><circle cx="133.5" cy="93.5" r="3.6" fill="#fff"/></g>
      <ellipse class="lid" cx="130" cy="128" rx="24" ry="16" fill="${c.fur}"/>
    </g>
    <path class="browL" d="M54 70 Q68 62 82 68" stroke="${c.dark}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path class="browR" d="M118 68 Q132 62 146 70" stroke="${c.dark}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <ellipse cx="100" cy="146" rx="46" ry="34" fill="${c.light}"/>
    <ellipse cx="100" cy="146" rx="46" ry="34" fill="url(#${id}m)"/>
    <ellipse class="cheekL" cx="50" cy="134" rx="12" ry="7" fill="#ff8fa8" opacity=".55"/>
    <ellipse class="cheekR" cx="150" cy="134" rx="12" ry="7" fill="#ff8fa8" opacity=".55"/>
    <path d="M89 126 Q100 120 111 126 Q108 136 100 138 Q92 136 89 126Z" fill="#17242c"/>
    <path d="M100 138 L100 145" stroke="#17242c" stroke-width="3.5" stroke-linecap="round"/>
    <path class="mouth" fill="none" stroke="#17242c" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <g class="open"><ellipse class="oMouth" cx="100" cy="158" rx="14" ry="10" fill="#5a1a24"/><ellipse class="tongue" cx="100" cy="166" rx="9" ry="5" fill="#ff7b8f"/></g>
  </svg>`;
  const q = (s) => el.querySelector(s);
  const mouth = q('.mouth'), open = q('.open'), oMouth = q('.oMouth'), tongue = q('.tongue');
  const pupils = el.querySelectorAll('.pupil'), lids = el.querySelectorAll('.lid');
  const cheekL = q('.cheekL'), cheekR = q('.cheekR'), browL = q('.browL'), browR = q('.browR');
  const clamp = (x) => Math.max(0, Math.min(1, x || 0));

  // frown 0..1: brows pull down and in, mouth corners turn down. tongue 0..1: 'lion face', mouth open with tongue out.
  function update({ smileL = 0, smileR = 0, open: o = 0, look = { x: 0, y: 0 }, frown = 0, tongue: tg = 0 } = {}) {
    // Mirror view: the character's left (screen right) follows the player's left.
    const sl = clamp(smileR), sr = clamp(smileL), s = (sl + sr) / 2, fr = clamp(frown), tgo = clamp(tg);
    const op = Math.max(clamp(o), tgo * 0.75);
    const px = Math.max(-1, Math.min(1, look.x)) * 5, py = Math.max(-1, Math.min(1, look.y)) * 6;
    pupils.forEach((p) => p.setAttribute('transform', `translate(${px} ${py})`));
    // Happy squint: lower lids rise with the smile.
    lids[0].setAttribute('cy', 128 - sl * 16);
    lids[1].setAttribute('cy', 128 - sr * 16);
    cheekL.setAttribute('cy', 134 - sl * 8); cheekL.setAttribute('opacity', 0.45 + sl * 0.45);
    cheekR.setAttribute('cy', 134 - sr * 8); cheekR.setAttribute('opacity', 0.45 + sr * 0.45);
    // Brows: up for 'aah', down and angled in for a frown.
    browL.setAttribute('transform', `translate(${fr * 6} ${-op * 6 + fr * 10}) rotate(${fr * 18} 68 66)`);
    browR.setAttribute('transform', `translate(${-fr * 6} ${-op * 6 + fr * 10}) rotate(${-fr * 18} 132 66)`);
    if (op > 0.08) {
      mouth.setAttribute('d', '');
      open.style.display = '';
      oMouth.setAttribute('rx', 12 + s * 10 + op * 7);
      oMouth.setAttribute('ry', 6 + op * 20);
      oMouth.setAttribute('cy', 152 + op * 8);
      tongue.setAttribute('cy', 158 + op * 17 + tgo * 14);
      tongue.setAttribute('rx', 6 + op * 4 + tgo * 3);
      tongue.setAttribute('ry', 5 + tgo * 9);
    } else {
      open.style.display = 'none';
      // Smile: corners lift and widen; a big smile becomes a wide grin.
      const xl = 100 - 16 - sl * 16, xr = 100 + 16 + sr * 16;
      const yl = 152 - sl * 10, yr = 152 - sr * 10;
      // Frown: corners drop and the curve turns upside down.
      mouth.setAttribute('d', `M${xl + fr * 4} ${yl + fr * 8} Q100 ${156 + s * 16 - fr * 16} ${xr - fr * 4} ${yr + fr * 8}`);
    }
  }
  update();
  return { el, update };
}
