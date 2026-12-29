// The two Copycat cats, drawn as SVG in the clear-line comic album look and animated like a slapstick
// cartoon (Fiona, 29 Dec): 'sandy' (a tabby with a blue eye patch) and 'blue' (zigzag stripes, tufted ears).
//
//   const c = createComicCat('sandy', { label, motion });  c.el, c.update(state)
//
// update() takes the same state as js/ui/inkfaces.js (smileL/R, open, frown, blink, look, raise, pucker,
// tongue, turn), so the game code is the same for both. The caller only says where the face should GO:
// each part is on a little spring here, which gives the movement its cartoon timing.
//   motion 'bouncy'  the cat that shows the faces: it dips first, springs past the pose, then settles
//   motion 'calm'    your cat: follows you smoothly with no overshoot (a jumpy mirror is hard to read)
//   motion 'still'   a picture that never moves (the key of faces): drawn once, no animation loop
// People who ask their phone for reduced motion get 'calm' in place of 'bouncy'.
const INK = '#1b1a17', CREAM = '#f6eed8', PATCH = '#5f7796';
const LOOKS = {
  sandy: { fur: '#e2b25a', mark: '#b98737', ear: '#e39a82', nose: '#d3705f' },
  blue: { fur: '#5b7596', mark: CREAM, ear: '#dc957c', nose: '#4a5f7b' },
};
let uid = 0;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x || 0));
const mix = (a, b, k) => a + (b - a) * k;
const n = (x) => x.toFixed(1);
const line = (w = 4) => `fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const solid = (c, w = 4) => `fill="${c}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

// ---------- Shapes that change with the expression. The middle of the face is x = 150.
// Head: the chin drops by `jaw`, the cheeks push out by `puff`, and the forehead stretches up by `lift`.
function headPath(jaw, puff, lift) {
  const side = (s) => {
    const x = (v) => n(150 + s * v);
    return [
      `${x(106 + puff * 0.4)} ${n(162 - lift * 0.8)}`,
      `${x(116 + puff)} 182 ${x(119 + puff)} 190 ${x(122 + puff)} 198`,
      [[136, 212], [124, 214], [137, 236], [122, 234], [126, 256], [108, 252]].map(([a, b], i) => `${x(a + puff)} ${n(b + jaw * i * 0.1)}`),
      `${x(88)} ${n(284 + jaw * 0.9)} ${x(48)} ${n(296 + jaw)}`,
    ];
  };
  const [l0, l1, l2, l3] = side(-1), [r0, r1, r2, r3] = side(1);
  const rev = (c) => { const p = c.split(' '); return [p[4], p[5], p[2], p[3], p[0], p[1]]; };
  const rl = rev(l1), chinL = l3.split(' ');
  const hair = [[110, 93], [126, 94], [128, 83], [138, 91], [156, 80], [156, 92], [176, 84], [172, 93], [190, 93]].map(([x, y]) => `${x} ${n(y - lift)}`).join(' L');
  const cheeksL = `M${l0} C${l1} L${l2.join(' L')}`;
  const cheeksR = `M${r0} C${r1} L${r2.join(' L')}`;
  const chin = `C${r3} 150 ${n(296 + jaw)} C${chinL[2]} ${chinL[3]} ${chinL[0]} ${chinL[1]} ${l2[5]}`;
  const back = [...l2].reverse().slice(1).map((p) => 'L' + p).join(' ');
  return {
    fill: `M${r0} C${r1} L${r2.join(' L')} ${chin} ${back} C${rl[2]} ${rl[3]} ${rl[4]} ${rl[5]} ${l0} L${hair} Z`,
    ink: `${cheeksL} ${cheeksR} ${chin} M${hair}`,
  };
}

// Eye: a = how far the top edge rises, b = how far the bottom edge drops (negative: it crosses the middle).
const eyePath = (cx, cy, rx, ry, a, b) => `M${n(cx - rx)} ${n(cy)} C${n(cx - rx)} ${n(cy - ry * a * 1.33)} ${n(cx + rx)} ${n(cy - ry * a * 1.33)} ${n(cx + rx)} ${n(cy)} ` +
  `C${n(cx + rx)} ${n(cy + ry * b * 1.33)} ${n(cx - rx)} ${n(cy + ry * b * 1.33)} ${n(cx - rx)} ${n(cy)}Z`;

// Mouth: one shape that blends between a small cat mouth, a huge grin and a roar.
//   cw half width, cy corners, tm top middle, td dip of the top lip, bot bottom middle, bk squareness of the bottom, o openness
const MOUTHS = {
  rest: { cw: 27, cy: 232, tm: 227, td: 13, bot: 240, bk: 0.6, o: 0 },
  smile: { cw: 80, cy: 219, tm: 229, td: 9, bot: 287, bk: 0.66, o: 1 },
  brows: { cw: 13, cy: 241, tm: 227, td: 1, bot: 240, bk: 0.6, o: 0 },
  lion: { cw: 55, cy: 234, tm: 229, td: -12, bot: 306, bk: 1.12, o: 1 },
  frown: { cw: 32, cy: 246, tm: 227, td: 0, bot: 240, bk: 0.6, o: 0 },
};
function mouthShape(s, l, rs, fr) {
  const free = Math.max(0, 1 - s - l), m = {};
  for (const k of Object.keys(MOUTHS.rest)) {
    const r = MOUTHS.rest[k];
    m[k] = r + (MOUTHS.smile[k] - r) * s + (MOUTHS.lion[k] - r) * l + ((MOUTHS.brows[k] - r) * rs + (MOUTHS.frown[k] - r) * fr) * free;
  }
  m.o = clamp(m.o * 1.5 - 0.12, 0, 1);
  return m;
}
function mouthPath(m) {
  const { cw, cy, tm, td, bot, bk, o } = m;
  // The top lip, as points from the left corner to the middle to the right corner.
  const t = [[-cw, cy], [-cw * 0.7, cy + td], [-cw * 0.22, tm + td * 1.15], [0, tm]];
  // The bottom lip lies on the top lip when shut, and drops as the mouth opens.
  const open = [[-cw, cy], [-cw * Math.max(0.86, bk), mix(cy, bot, 0.72)], [-cw * bk * 0.72, bot], [0, bot]];
  const b = t.map((p, i) => [mix(p[0], open[i][0], o), mix(p[1], open[i][1], o)]);
  const P = (p, s = 1) => `${n(150 + s * p[0])} ${n(p[1])}`;
  const top = `M${P(t[0])} C${P(t[1])} ${P(t[2])} ${P(t[3])} C${P(t[2], -1)} ${P(t[1], -1)} ${P(t[0], -1)}`;
  return `${top} C${P(b[1], -1)} ${P(b[2], -1)} ${P(b[3])} C${P(b[2])} ${P(b[1])} ${P(b[0])}Z`;
}
// The lines between the teeth of the grin: one across the middle, and uprights that fan out a little.
function teethPath(m) {
  const { cw, cy, tm, bot } = m;
  let d = `M${n(150 - cw)} ${n(cy + 4)} C${n(150 - cw * 0.7)} ${n(mix(tm, bot, 0.52))} ${n(150 - cw * 0.35)} ${n(mix(tm, bot, 0.56))} 150 ${n(mix(tm, bot, 0.56))} S${n(150 + cw * 0.7)} ${n(mix(tm, bot, 0.52))} ${n(150 + cw)} ${n(cy + 4)}`;
  for (const k of [-0.84, -0.62, -0.37, -0.12, 0.12, 0.37, 0.62, 0.84]) d += ` M${n(150 + cw * k)} ${n(cy - 8)} Q${n(150 + cw * k * 1.02)} ${n(mix(cy, bot, 0.5))} ${n(150 + cw * k * 0.9)} ${n(bot + 4)}`;
  return d;
}
function fangsPath(m, l) {
  const { cw, cy, bot } = m, len = 30 * l, tri = (x, y, w, h) => `M${n(x - w)} ${n(y)} L${n(x)} ${n(y + h)} L${n(x + w)} ${n(y)}Z`;
  let d = '';
  for (const s of [-1, 1]) {
    d += tri(150 + s * cw * 0.72, cy - 9, 9, len + 7) + tri(150 + s * cw * 0.4, cy - 8, 6, len * 0.35 + 8) + tri(150 + s * cw * 0.14, cy - 8, 6, len * 0.35 + 8);
    d += tri(150 + s * cw * 0.84, bot + 2, 8, -len * 0.95);
  }
  return d;
}
function tonguePath(m, t) {
  const top = mix(m.bot, m.cy, 0.42), end = m.bot + 46 * t, w = 25 + 3 * t;
  return `M${n(150 - w * 0.86)} ${n(m.bot - 8)} C${n(150 - w * 0.9)} ${n(top)} ${n(150 - 5)} ${n(top - 4)} 150 ${n(top + 5)} C${n(155)} ${n(top - 4)} ${n(150 + w * 0.9)} ${n(top)} ${n(150 + w * 0.86)} ${n(m.bot - 8)} ` +
    `L${n(150 + w)} ${n(end - 24)} C${n(150 + w)} ${n(end + 8)} ${n(150 - w)} ${n(end + 8)} ${n(150 - w)} ${n(end - 24)}Z`;
}

// ---------- The drawing
const BROW = 'M-24 7 C-25 -2 -18 -4 -14 -7 C-10 -13 -2 -14 2 -12 C9 -15 15 -9 17 -5 C23 -4 26 2 24 8 C20 11 17 7 15 5 C11 6 8 3 6 0 C1 2 -4 0 -7 -1 C-9 4 -13 4 -15 5 C-17 10 -22 11 -24 7Z';
function earSvg(side, c, kind, id) {
  // Drawn for the left ear; the right one is the same, flipped.
  const flip = side === 'R' ? ' transform="translate(300 0) scale(-1 1)"' : '';
  const nick = kind === 'sandy' && side === 'L'; // the tabby has a nick in one ear
  const outer = nick ? 'M43 166 C42 142 44 124 47 108 L54 104 L47 96 L53 91 C55 72 58 56 62 42 C80 56 98 74 112 96' : 'M43 166 C42 118 50 76 62 42 C80 56 98 74 112 96';
  const tuft = kind === 'blue' ? `<path d="M55 55 L42 45 L52 43 L38 28 L55 35 L52 14 L64 32 L74 20 L72 37 L82 33 L72 53 Z" ${solid(c.fur, 3.5)}/>` : '';
  return {
    back: `<g class="ear${side}"><g${flip}><path d="M62 60 L50 120 L46 190 L100 190 L138 134 L108 96Z" fill="${c.fur}"/><path d="${outer}" ${solid(c.fur)}/>${tuft}</g></g>`,
    front: `<g class="ear${side}"><g${flip}><path d="M58 142 C56 112 60 84 66 64 C80 76 90 90 98 104 L88 108 L92 116 L78 118 L80 130 L66 128 Z" fill="${c.ear}"/>
      <path d="M58 142 C56 112 60 84 66 64 C80 76 90 90 98 104 M98 104 L82 104 M94 110 L76 114 M86 118 L70 122 M78 130 L64 128" ${line(2.6)}/></g></g>`,
  };
}
const MARKS = {
  sandy: {
    // Forehead and cheek stripes; the eye patch is drawn with the face so it stays round the eye.
    head: (c) => `<g class="fore" fill="${c.mark}"><path d="M143 78 L157 78 L155 128 L150 136 L145 128Z"/><path d="M120 78 L133 78 L137 116 L133 121 L126 112Z"/><path d="M180 78 L167 78 L163 116 L167 121 L174 112Z"/></g>
      <g fill="${c.mark}"><path d="M8 196 Q40 190 62 206 Q38 208 8 212Z"/><path d="M4 232 Q40 214 70 226 Q42 236 16 254Z"/><path d="M292 196 Q260 190 238 206 Q262 208 292 212Z"/><path d="M296 232 Q260 214 230 226 Q258 236 284 254Z"/></g>`,
    face: `<ellipse cx="189" cy="164" rx="40" ry="50" fill="${PATCH}"/>`,
    body: (c) => `<g fill="${c.mark}"><path d="M60 330 Q88 318 108 336 Q84 338 54 350Z"/><path d="M240 330 Q212 318 192 336 Q216 338 246 350Z"/><path d="M40 376 Q80 358 104 378 Q76 382 36 398Z"/><path d="M260 376 Q220 358 196 378 Q224 382 264 398Z"/></g>`,
  },
  blue: {
    head: () => `<g class="fore" fill="${CREAM}"><path d="M130 97 L144 99 L139 114 L148 115 L134 146 L136 125 L126 124Z"/><path d="M170 97 L156 99 L161 114 L152 115 L166 146 L164 125 L174 124Z"/></g>
      <path class="muzzle" fill="${CREAM}"/>`,
    face: '',
    body: () => `<path d="M112 290 L104 316 L112 318 L100 344 L110 346 L98 440 L202 440 L190 346 L200 344 L188 318 L196 316 L188 290Z" fill="${CREAM}"/>`,
  },
};

function catSvg(id, kind) {
  const c = LOOKS[kind], mk = MARKS[kind], eL = earSvg('L', c, kind, id), eR = earSvg('R', c, kind, id);
  return `
  <clipPath id="${id}h"><path class="hclip"/></clipPath>
  <clipPath id="${id}m"><path class="mclip"/></clipPath>
  <clipPath id="${id}l"><path class="eclipL"/></clipPath>
  <clipPath id="${id}r"><path class="eclipR"/></clipPath>
  <g class="torso">
    <path d="M104 278 C104 306 92 318 72 330 L78 334 L56 350 L64 353 C48 372 38 402 34 440 L266 440 C262 402 252 372 236 353 L244 350 L222 334 L228 330 C208 318 196 306 196 278Z" ${solid(c.fur)}/>
    ${mk.body(c)}
  </g>
  <g class="skull">
    ${eL.back}${eR.back}
    <path class="hfill" fill="${c.fur}"/>
    ${eL.front}${eR.front}
    <g clip-path="url(#${id}h)">${mk.head(c)}<g class="feat">${mk.face}</g></g>
    <path class="hink" ${line(4)}/>
    <g class="feat">
      ${['L', 'R'].map((s) => `<path class="white${s}" fill="#fffdf6"/><g clip-path="url(#${id}${s.toLowerCase()})"><g class="pupil${s}"><ellipse rx="9.5" ry="13" fill="${INK}"/><circle cx="3" cy="-5" r="3" fill="#fffdf6"/></g></g><path class="eye${s}" ${line(4)}/>`).join('')}
      <path class="brow browL" d="${BROW}" fill="${INK}"/><path class="brow browR" d="${BROW}" fill="${INK}"/>
    </g>
    <g class="snout">
      <g class="whiskL" ${line(2.6)}><path d="M76 214 Q40 196 2 196 M72 226 Q36 218 -4 226 M76 238 Q44 238 6 254"/></g>
      <g class="whiskR" ${line(2.6)}><path d="M224 214 Q260 196 298 196 M228 226 Q264 218 304 226 M224 238 Q256 238 294 254"/></g>
      <path class="philtrum" ${line(3.5)}/>
      <g class="mouth">
        <path class="cavity" fill="#512323"/>
        <path class="teeth" fill="#fffdf6"/>
        <g clip-path="url(#${id}m)"><path class="grid" ${line(2.4)}/><path class="fangs" ${solid('#fffdf6', 2.6)}/></g>
        <path class="lip" ${line(4)}/>
        <path class="tongue" ${solid('#df7a6e', 4)}/><path class="tline" ${line(2.6)}/>
        <path class="dimL" ${line(3.5)}/><path class="dimR" ${line(3.5)}/>
      </g>
      <g class="lips">
        <path d="M-27 1 C-22 7 -14 27 0 28 C14 27 22 7 27 1 C16 4 8 6 0 4 C-8 6 -16 4 -27 1Z" ${solid('#d8605a')}/>
        <path d="M-27 1 C-23 -8 -17 -25 -8 -26 C-4 -26 -1 -22 0 -19 C1 -22 4 -26 8 -26 C17 -25 23 -8 27 1 C16 3 8 7 0 4 C-8 7 -16 3 -27 1Z" ${solid('#c9524e')}/>
        <path d="M-9 -15 L-7 -7 M9 -15 L7 -7 M-7 12 L-6 19 M7 12 L6 19" ${line(2.4)}/>
        <path d="M-13 9 Q-11 16 -7 21" fill="none" stroke="#f0a79d" stroke-width="4" stroke-linecap="round"/>
      </g>
      <path d="M134 199 C142 194 158 194 166 199 C168 204 156 214 150 216 C144 214 132 204 134 199Z" ${solid(c.nose, 3.5)}/>
    </g>
  </g>`;
}

// ---------- Movement
const KEYS = ['smileL', 'smileR', 'open', 'frown', 'raise', 'pucker', 'tongue', 'turn'];
const SPRING = { bouncy: { k: 42, d: 8.4 }, calm: { k: 150, d: 24.5 }, still: { k: 1, d: 1 } };
// Unhurried on purpose (Fiona, 29 Dec): each face takes the best part of a second to form, so it can be followed.
const DIP_MS = 320; // the little dip before a big move ("anticipation")
const REDUCED = globalThis.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

export function createComicCat(kind = 'sandy', { label = '', motion = 'bouncy', cls = '' } = {}) {
  if (motion === 'bouncy' && REDUCED.matches) motion = 'calm';
  const id = 'cat' + uid++;
  const el = document.createElement('div');
  el.className = `comic-cat ${kind} ${cls}`.trim();
  // The key of faces shows just the head; the big cats show the shoulders too.
  el.innerHTML = `<svg viewBox="${motion === 'still' ? '-6 8 312 330' : '-8 -28 316 400'}" preserveAspectRatio="xMidYMin ${motion === 'still' ? 'meet' : 'slice'}" role="img" aria-label="${label || 'Cartoon cat'}">${catSvg(id, kind)}</svg>`;
  const cache = {}, all = (s) => cache[s] || (cache[s] = [...el.querySelectorAll(s)]);
  const set = (s, a, v) => { for (const e of all(s)) e.setAttribute(a, v); };

  const cur = {}, vel = {}, goal = {};
  for (const k of [...KEYS, 'squash', 'ears', 'flop', 'lookX', 'lookY']) cur[k] = vel[k] = goal[k] = 0;
  let next = null, dipUntil = 0, blinkAt = 1800 + Math.random() * 2500, now = 0;

  function draw(blink = 0, breath = 0) {
    // Mirror view: the cat's screen-left follows the player's right side (as in inkfaces.js).
    const sl = clamp(cur.smileR, 0, 1.25), sr = clamp(cur.smileL, 0, 1.25), lion = clamp(Math.max(cur.tongue, cur.open * 0.8), 0, 1.2);
    const s = ((sl + sr) / 2) * (1 - clamp(lion)), rs = clamp(cur.raise, -0.2, 1.3), pk = clamp(cur.pucker, 0, 1.3), fr = clamp(cur.frown), tn = clamp(cur.turn, -1.1, 1.1);
    const m = mouthShape(s, lion, clamp(rs), fr);
    const jaw = Math.max(0, m.bot - 286) + s * 3 + lion * 4, puff = s * 7 - pk * 7 - lion * 2;
    const lift = clamp(rs, 0, 1.3) * 20;
    const sq = cur.squash, stretch = lion * 0.02 + rs * 0.025 - s * 0.025;
    const sx = 1 + sq * 0.09 - stretch, sy = 1 - sq * 0.1 + stretch;
    set('.skull', 'transform', `translate(${n(tn * 7)} ${n(breath * 1.6 - pk * 3)}) rotate(${n(tn * 5)} 150 290) translate(150 292) scale(${(sx + pk * 0.03).toFixed(3)} ${(sy + pk * 0.03).toFixed(3)}) translate(-150 -292)`);
    set('.torso', 'transform', `translate(150 440) scale(${(1 + sq * 0.05 + breath * 0.006).toFixed(3)} ${(1 - sq * 0.03 + breath * 0.006).toFixed(3)}) translate(-150 -440)`);
    const h = headPath(jaw, puff, lift);
    set('.hfill', 'd', h.fill); set('.hclip', 'd', h.fill); set('.hink', 'd', h.ink);
    // Ears: up for the eyebrows, out with a smile, flat back for the roar. They lag behind the head a little.
    const er = clamp(cur.ears, -20, 34), es = 1 + rs * 0.09 - lion * 0.12;
    set('.earL', 'transform', `translate(${n(tn * 5)} ${n(-lift * 0.7)}) rotate(${n(-er - tn * 4)} 84 140) translate(84 140) scale(1 ${es.toFixed(3)}) translate(-84 -140)`);
    set('.earR', 'transform', `translate(${n(tn * 5)} ${n(-lift * 0.7)}) rotate(${n(er - tn * 4)} 216 140) translate(216 140) scale(1 ${es.toFixed(3)}) translate(-216 -140)`);
    set('.fore', 'transform', `translate(${n(tn * 12)} ${n(-lift * 0.8)})`);
    // The face slides round the head for a turn; the nose and mouth stick out, so they slide further.
    set('.feat', 'transform', `translate(${n(tn * 17)} 0)`);
    set('.snout', 'transform', `translate(${n(tn * 25)} 0)`);
    if (kind === 'blue') {
      const x = 150 + tn * 25, b = 300 + jaw;
      set('.muzzle', 'd', `M${n(x)} 204 C${n(x - 22)} 204 ${n(x - 30)} 206 ${n(x - 56)} 200 L${n(x - 74)} 212 L${n(x - 68)} 216 L${n(x - 98)} 232 L${n(x - 88)} 238 L${n(x - 104)} 256 C${n(x - 84)} ${n(b - 8)} ${n(x - 40)} ${n(b)} 150 ${n(b)} C${n(x + 40)} ${n(b)} ${n(x + 84)} ${n(b - 8)} ${n(x + 104)} 256 L${n(x + 88)} 238 L${n(x + 98)} 232 L${n(x + 68)} 216 L${n(x + 74)} 212 L${n(x + 56)} 200 C${n(x + 30)} 206 ${n(x + 22)} 204 ${n(x)} 204Z`);
    }
    // Eyes: wide for the eyebrows, squeezed into happy arcs by a big smile or a roar.
    for (const [sd, x, sm] of [['L', 113, sl], ['R', 187, sr]]) {
      const shut = clamp(Math.max((sm - 0.35) / 0.5, (lion - 0.3) / 0.5)), far = 1 - Math.max(0, (sd === 'L' ? -tn : tn)) * 0.14;
      const rx = (23 + rs * 3) * far, ry = 26 + rs * 9 + pk * 2, y = 166 - rs * 2 + shut * 6;
      let a = mix(1, 0.72, shut), b = mix(1, -0.46, shut);
      const bk = blink * (1 - shut); a = mix(a, -0.2, bk); b = mix(b, 0.34, bk);
      const d = eyePath(x, y, rx, ry, a, b);
      set('.white' + sd, 'd', d); set('.eye' + sd, 'd', d); set('.eclip' + sd, 'd', d);
      const dark = Math.max(shut, bk) > 0.86;
      set('.eye' + sd, 'fill', dark ? INK : 'none');
      set('.pupil' + sd, 'transform', `translate(${n(x + clamp(cur.lookX, -1, 1) * 9 + (sd === 'L' ? 3 : -3))} ${n(y + 1 + clamp(cur.lookY, -1, 1) * 8)}) scale(${(1 - rs * 0.12).toFixed(2)})`);
      // One pair of eyebrows: they fly up over the forehead, or press down and in for the roar.
      const sgn = sd === 'L' ? 1 : -1, ang = lion * 20 + fr * 18 - rs * 10 - s * 4 - pk * 4;
      set('.brow' + sd, 'transform', `translate(${n(x + sgn * lion * 5)} ${n(127 - rs * 42 + lion * 14 + s * 6 + fr * 8 - pk * 5 - sq * -3)}) rotate(${n(sgn * ang)}) scale(${sgn * 1.02} ${(1 + rs * 0.12).toFixed(2)})`);
    }
    // Whiskers
    const w = s * 11 - fr * 9 - pk * 12 + lion * 5 + cur.flop * 10;
    set('.whiskL', 'transform', `translate(${n(pk * 10)} 0) rotate(${n(w)} 78 226)`);
    set('.whiskR', 'transform', `translate(${n(-pk * 10)} 0) rotate(${n(-w)} 222 226)`);
    // Mouth and lips (the lips take over from the mouth for a kiss)
    const kiss = clamp(pk * 1.25 * (1 - clamp(s * 2.5)) * (1 - clamp(lion * 2.5)), 0, 1.3);
    set('.lips', 'opacity', clamp(kiss * 5 - 0.5).toFixed(2));
    set('.lips', 'transform', `translate(150 ${n(242 + kiss * 3)}) scale(${(0.55 + kiss * 0.72).toFixed(3)} ${(0.35 + kiss * 0.7).toFixed(3)})`);
    set('.mouth', 'opacity', clamp(1.5 - kiss * 5).toFixed(2));
    const mp = mouthPath(m);
    set('.cavity', 'd', mp); set('.teeth', 'd', mp); set('.mclip', 'd', mp); set('.lip', 'd', mp);
    set('.philtrum', 'd', `M150 214 L150 ${n(m.tm)}`);
    const grin = clamp(1 - lion * 2.2);
    set('.teeth', 'opacity', grin.toFixed(2));
    set('.grid', 'd', teethPath(m)); set('.grid', 'opacity', (grin * clamp((s - 0.3) * 2.5)).toFixed(2));
    const roar = clamp((lion - 0.35) / 0.5, 0, 1.2);
    set('.fangs', 'd', roar > 0.03 ? fangsPath(m, roar) : '');
    const tg = clamp(clamp((cur.tongue - 0.4) / 0.6, 0, 1.3) + cur.flop * 0.25 * clamp(cur.tongue), 0, 1.5);
    set('.tongue', 'd', tg > 0.05 ? tonguePath(m, tg) : ''); set('.tline', 'd', tg > 0.3 ? `M150 ${n(mix(m.bot, m.cy, 0.3))} L150 ${n(m.bot + 22 * tg)}` : '');
    const dk = clamp((s - 0.35) * 2.5);
    set('.dimL', 'd', `M${n(150 - m.cw - 6)} ${n(m.cy + 7)} Q${n(150 - m.cw - 5)} ${n(m.cy - 6)} ${n(150 - m.cw + 7)} ${n(m.cy - 8)}`); set('.dimL', 'opacity', dk.toFixed(2));
    set('.dimR', 'd', `M${n(150 + m.cw + 6)} ${n(m.cy + 7)} Q${n(150 + m.cw + 5)} ${n(m.cy - 6)} ${n(150 + m.cw - 7)} ${n(m.cy - 8)}`); set('.dimR', 'opacity', dk.toFixed(2));
  }

  const earGoal = () => goal.smileL * 7 + goal.tongue * 24 + goal.pucker * 5 - goal.raise * 7 + goal.frown * 14;
  function apply(state) {
    for (const k of KEYS) goal[k] = k === 'turn' ? clamp(state[k], -1, 1) : clamp(state[k]);
    goal.lookX = clamp(state.look && state.look.x, -1, 1); goal.lookY = clamp(state.look && state.look.y, -1, 1);
    goal.ears = earGoal();
  }
  function update(state = {}) {
    if (motion === 'still') { apply(state); for (const k in goal) cur[k] = goal[k]; draw(); return; }
    // A big new face on the bouncy cat: dip down first, then spring into it.
    const jump = Math.max(...KEYS.filter((k) => k !== 'turn').map((k) => clamp(state[k]) - goal[k]));
    if (motion === 'bouncy' && jump > 0.5 && !next) { goal.squash = 1; dipUntil = now + DIP_MS; next = state; return; }
    if (next) { next = state; return; }
    apply(state);
  }

  function spring(k, dt, K, D) {
    vel[k] += ((goal[k] - cur[k]) * K - vel[k] * D) * dt;
    cur[k] += vel[k] * dt;
  }
  function step(dt) {
    if (next && now >= dipUntil) { goal.squash = 0; vel.squash -= 2; apply(next); next = null; }
    const S = SPRING[motion], h = dt / 1000 / 4;
    for (let i = 0; i < 4; i++) {
      for (const k of KEYS) k === 'turn' ? spring(k, h, 30, 10.5) : spring(k, h, S.k, S.d);
      spring('lookX', h, 200, 26); spring('lookY', h, 200, 26);
      spring('squash', h, 90, motion === 'bouncy' ? 12 : 19);
      spring('ears', h, motion === 'bouncy' ? 34 : 60, motion === 'bouncy' ? 5.5 : 15);
      // The tongue and whiskers are the loosest parts: flung by the other movement, then they settle.
      goal.flop = motion === 'bouncy' ? clamp((vel.tongue + vel.smileL - vel.pucker) * 0.25, -1, 1) : 0;
      spring('flop', h, 50, 4.5);
    }
  }

  update();
  draw();
  if (motion !== 'still') {
    let last = performance.now(), seen = false;
    const born = last;
    requestAnimationFrame(function loop(t) {
      if (el.isConnected) seen = true;
      else if (seen || t - born > 8000) return; // removed from the page (or never shown)
      const dt = clamp(t - last, 0, 50); last = t; now += dt;
      step(dt);
      let blink = 0;
      if (now > blinkAt) { const p = (now - blinkAt) / 190; blink = p < 1 ? Math.sin(p * Math.PI) ** 0.6 : 0; if (p >= 1) blinkAt = now + 3000 + Math.random() * 3000; }
      draw(blink, REDUCED.matches ? 0 : Math.sin(now / 760));
      requestAnimationFrame(loop);
    });
  }
  return { el, update };
}
