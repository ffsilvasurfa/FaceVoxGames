// Placeholder artwork (to be replaced with the project's own graphics).
export const MASCOT = `
<svg class="mascot" viewBox="0 0 200 220" aria-hidden="true">
  <ellipse cx="100" cy="212" rx="62" ry="7" fill="#000" opacity=".08"/>
  <path d="M38 70 Q20 30 52 34 Q60 50 62 62Z M162 70 Q180 30 148 34 Q140 50 138 62Z" fill="#2fb6b0"/>
  <rect x="34" y="40" width="132" height="168" rx="66" fill="#3fc7c0"/>
  <path d="M82 150 q18 -22 36 0 q-18 28 -36 0z" fill="#ff9a3c"/>
  <circle cx="76" cy="92" r="20" fill="#fff"/><circle cx="124" cy="92" r="20" fill="#fff"/>
  <circle cx="79" cy="95" r="10" fill="#3b2412"/><circle cx="121" cy="95" r="10" fill="#3b2412"/>
  <circle cx="83" cy="90" r="3.5" fill="#fff"/><circle cx="125" cy="90" r="3.5" fill="#fff"/>
  <ellipse cx="60" cy="118" rx="10" ry="6" fill="#ff8f8f" opacity=".7"/><ellipse cx="140" cy="118" rx="10" ry="6" fill="#ff8f8f" opacity=".7"/>
  <path d="M84 120 Q100 136 116 120" stroke="#1d4d5a" stroke-width="5" fill="none" stroke-linecap="round"/>
</svg>`;

// Same face, relaxed with mouth closed: shown just before the 'aah' cue.
export const NEUTRAL_FACE = `
<svg class="cue-face still" viewBox="0 0 200 200" aria-hidden="true">
  <circle cx="100" cy="100" r="88" fill="#ffd9b0" stroke="#e5b07f" stroke-width="4"/>
  <path d="M58 78 Q70 70 82 78 M118 78 Q130 70 142 78" stroke="#3b2412" stroke-width="6" fill="none" stroke-linecap="round"/>
  <path d="M80 136 L120 136" stroke="#7a2531" stroke-width="7" stroke-linecap="round"/>
</svg>`;

// Simple "open your mouth and say aah" cue face.
export const AAH_FACE = `
<svg class="cue-face" viewBox="0 0 200 200" aria-hidden="true">
  <circle cx="100" cy="100" r="88" fill="#ffd9b0" stroke="#e5b07f" stroke-width="4"/>
  <path d="M58 78 Q70 70 82 78 M118 78 Q130 70 142 78" stroke="#3b2412" stroke-width="6" fill="none" stroke-linecap="round"/>
  <ellipse cx="100" cy="132" rx="26" ry="34" fill="#7a2531"/>
  <ellipse cx="100" cy="150" rx="15" ry="10" fill="#e0606e"/>
  <g class="waves" stroke="#3fa4ec" stroke-width="7" fill="none" stroke-linecap="round">
    <path d="M168 110 q10 20 0 40"/><path d="M182 98 q16 32 0 64"/>
    <path d="M32 110 q-10 20 0 40"/><path d="M18 98 q-16 32 0 64"/>
  </g>
</svg>`;
