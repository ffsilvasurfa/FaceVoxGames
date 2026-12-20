// Adult guide characters drawn as black-and-white "ligne claire" ink line art
// (even line weight, flat fills, one accent colour), to replace the teddy.
// Fiona chose the 'pebble' (an abstract oval face); the mask and frog were dropped (16 Dec).
// Colour is allowed for the cheek blush: blue for the guide, red for 'you'.
//
// Same update() as js/ui/character.js, so it can be swapped in later:
//   update({ smileL, smileR, open, frown, blink, look, raise, pucker, tongue })
//   smile 0..1 per side (player's own side; the face mirrors it), open 0..1 (aah),
//   frown 0..1, blink 0..1, look = { x, y } in -1..1,
//   raise 0..1 (eyebrows up), pucker 0..1 (kiss lips), tongue 0..1 ('lion face': mouth wide, tongue out),
//   turn -1..1 (head turns towards screen-right when positive, so one face can watch another).
// Kinds: 'pebble' (the guide everywhere) and 'cat' (Copycat only).
const INK = '#1d1d1f';
const PAPER = '#fbfaf6';
export const ACCENT = '#2f7fe0';
export const BLUSH_YOU = '#e0505a';

let uid = 0;
const clamp = (x) => Math.max(0, Math.min(1, x || 0));
const f = (n) => n.toFixed(1);

// Shared mouth shape. cx, y = centre of the closed mouth; hw = half width at rest.
function mouth(cx, y, hw, sl, sr, op, fr, { jawOnly = false } = {}) {
  const s = (sl + sr) / 2;
  const xl = cx - hw - sl * hw * 0.75 + op * hw * (jawOnly ? 0 : 0.12);
  const xr = cx + hw + sr * hw * 0.75 - op * hw * (jawOnly ? 0 : 0.12);
  const yl = y - sl * hw * 0.5 + fr * hw * 0.45;
  const yr = y - sr * hw * 0.5 + fr * hw * 0.45;
  const w = xr - xl;
  const isOpen = op > 0.06 || s > 0.62;
  if (!isOpen) {
    const mid = y + s * hw * 0.55 - fr * hw * 0.7;
    return { open: false, d: `M${f(xl)} ${f(yl)} Q${f(cx)} ${f(mid)} ${f(xr)} ${f(yr)}`, xl, yl, xr, yr, s };
  }
  const grin = Math.max(0, s - 0.45);
  const top = y + s * hw * 0.3 - op * hw * (jawOnly ? 0.05 : 0.55);
  const bot = y + hw * 0.15 + op * hw * (jawOnly ? 1.9 : 1.9) + grin * hw * 1.6;
  // The wider the 'aah', the rounder the shape (control points swing out past the corners).
  const r = Math.min(1, op * 1.3);
  const tc = 0.22 - r * 0.34, bc = 0.04 - r * 0.3;
  const d = `M${f(xl)} ${f(yl)} C${f(xl + w * tc)} ${f(top)} ${f(xr - w * tc)} ${f(top)} ${f(xr)} ${f(yr)} ` +
            `C${f(xr - w * bc)} ${f(bot)} ${f(xl + w * bc)} ${f(bot)} ${f(xl)} ${f(yl)}Z`;
  // Upper teeth: a band under the top lip, shown with a smile.
  const tb = hw * (0.28 + s * 0.2);
  const teeth = s > 0.3 ? `M${f(xl)} ${f(yl)} C${f(xl + w * tc)} ${f(top)} ${f(xr - w * tc)} ${f(top)} ${f(xr)} ${f(yr)} ` +
            `L${f(xr)} ${f(yr + tb)} C${f(xr - w * 0.22)} ${f(top + tb * 1.3)} ${f(xl + w * 0.22)} ${f(top + tb * 1.3)} ${f(xl)} ${f(yl + tb)}Z` : '';
  // Tongue: a soft bump at the bottom of a wide-open mouth.
  const tongue = op > 0.25 ? `M${f(cx - w * 0.28)} ${f(bot - 1)} Q${f(cx)} ${f(bot - (bot - top) * 0.42)} ${f(cx + w * 0.28)} ${f(bot - 1)}` : '';
  return { open: true, d, teeth, tongue, xl, yl, xr, yr, s, top, bot };
}

const stroke = (w = 4.5) => `fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;

// ---------- Pebble: an egg-shaped abstract face (McCloud: the simpler the face, the more people see themselves in it)
function pebble(id, { blush = ACCENT, fill = PAPER } = {}) {
  return {
    svg: `
    <ellipse cx="100" cy="194" rx="46" ry="4" fill="${INK}" opacity=".07"/>
    <g class="body">
      <path d="M100 18 C148 18 176 54 176 100 C176 150 140 189 100 189 C60 189 24 150 24 100 C24 54 52 18 100 18Z" fill="${fill}" ${stroke(2.5)}/>
      <g class="feat">
      <path class="forehead" d="M80 38 Q87 34 94 38 Q100 41 106 38 Q113 34 120 38 M85 47 Q92 43 100 46 Q108 43 115 47" ${stroke(2.5)} opacity="0"/>
      <path class="browL" d="M60 82 Q74 73 88 80" ${stroke(5)}/>
      <path class="browR" d="M112 80 Q126 73 140 82" ${stroke(5)}/>
      <g class="eyeL"><ellipse class="eye" cx="76" cy="102" rx="6.5" ry="9" fill="${INK}"/></g>
      <g class="eyeR"><ellipse class="eye" cx="124" cy="102" rx="6.5" ry="9" fill="${INK}"/></g>
      <path class="lidL" ${stroke(3.5)}/>
      <path class="lidR" ${stroke(3.5)}/>
      <g class="cheekL" stroke="${blush}" stroke-width="3" stroke-linecap="round"><path d="M52 128 l4 -7 M60 129 l4 -7 M68 130 l4 -7"/></g>
      <g class="cheekR" stroke="${blush}" stroke-width="3" stroke-linecap="round"><path d="M128 130 l4 -7 M136 129 l4 -7 M144 128 l4 -7"/></g>
      <path d="M101 112 Q95 126 103 128" ${stroke(3.5)}/>
      <clipPath id="${id}mc"><path class="mclip"/></clipPath>
      <path class="mouthOpen" fill="${INK}" ${stroke(4.5).replace('fill="none" ', '')}/>
      <path class="teeth" fill="${PAPER}" clip-path="url(#${id}mc)"/>
      <path class="tongue" fill="none" stroke="${PAPER}" stroke-width="3" stroke-linecap="round" clip-path="url(#${id}mc)"/>
      <path class="tongueOut" fill="${PAPER}" ${stroke(4).replace('fill="none" ', '')}/>
      <path class="mouth" ${stroke(5)}/>
      <path class="dimpleL" ${stroke(3.5)}/>
      <path class="dimpleR" ${stroke(3.5)}/>
      </g>
    </g>`,
    draw(q, v) {
      const { sl, sr, fr, bl, lx, ly, rs, pk, tg, tn } = v, s = (sl + sr) / 2;
      const op = Math.max(v.op, tg * 0.85); // the lion face opens the mouth wide
      // Squash and stretch: a smile widens the egg, an aah stretches it tall.
      const sx = 1 + s * 0.02 - op * 0.03 - Math.abs(tn) * 0.03, sy = 1 - s * 0.02 + op * 0.07;
      // A turn: the egg tilts a touch and the features slide towards that side (a cartoon three-quarter view),
      // with the eyes looking the same way, so it reads as 'watching the other face'.
      q('.body').setAttribute('transform', `rotate(${f(tn * 8)} 100 189) translate(100 189) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-100 -189)`);
      q('.feat').setAttribute('transform', `translate(${f(tn * 22)} ${f(Math.abs(tn) * 2)})`);
      eyes(q, { ...v, lx: Math.max(-1, Math.min(1, lx + tn * 0.9)) }, 76, 124, 102, 9 * (1 + rs * 0.3));
      q('.forehead').setAttribute('opacity', clamp((rs - 0.35) * 2).toFixed(2));
      q('.lidL').setAttribute('d', `M64 ${f(118 - sl * 3)} Q76 ${f(114 - sl * 9)} 88 ${f(118 - sl * 3)}`);
      q('.lidR').setAttribute('d', `M112 ${f(118 - sr * 3)} Q124 ${f(114 - sr * 9)} 136 ${f(118 - sr * 3)}`);
      q('.lidL').style.opacity = clamp((sl - 0.2) * 2);
      q('.lidR').style.opacity = clamp((sr - 0.2) * 2);
      brows(q, op, fr, 74, 81, 126, 81, rs);
      q('.cheekL').style.opacity = clamp(sl * 1.3);
      q('.cheekR').style.opacity = clamp(sr * 1.3);
      q('.cheekL').setAttribute('transform', `translate(0 ${f(-sl * 6)})`);
      q('.cheekR').setAttribute('transform', `translate(0 ${f(-sr * 6)})`);
      if (pk > 0.05 && op < 0.06 && s < 0.3) mouthTo(q, kiss(100, 148, 18, pk));
      else mouthTo(q, mouth(100, 148, 18, sl, sr, op, fr));
      tongueOut(q, tg, 100, 148, 18, op);
    },
  };
}

// ---------- Cat: a simple line-drawn cat head for Copycat (Fiona, 19 Dec). Same moves as the Pebble,
// plus whiskers that lift with a smile and a slight head turn (turn -1..1, + = towards screen-right),
// so the cat you copy can turn to watch the cat you control.
function cat(id, { blush = ACCENT, fill = PAPER } = {}) {
  return {
    svg: `
    <ellipse cx="100" cy="194" rx="50" ry="4" fill="${INK}" opacity=".07"/>
    <g class="body">
      <g class="head">
        <path d="M24 118 C22 90 30 72 41 61 L38 18 L80 45 C93 42 107 42 120 45 L162 18 L159 61 C170 72 178 90 176 118 C176 160 142 188 100 188 C58 188 24 160 24 118Z" fill="${fill}" ${stroke(2.5)}/>
        <path class="earInL" d="M48 55 L46 32 L68 47" ${stroke(2.5)}/>
        <path class="earInR" d="M152 55 L154 32 L132 47" ${stroke(2.5)}/>
      </g>
      <g class="feat">
        <path d="M91 55 L93 66 M100 52 L100 65 M109 55 L107 66" ${stroke(2.5)} opacity=".55"/>
        <path class="browL" d="M64 84 Q75 78 86 83" ${stroke(4.5)}/>
        <path class="browR" d="M114 83 Q125 78 136 84" ${stroke(4.5)}/>
        <g class="eyeL"><ellipse class="eye" cx="76" cy="104" rx="7" ry="10" fill="${INK}"/></g>
        <g class="eyeR"><ellipse class="eye" cx="124" cy="104" rx="7" ry="10" fill="${INK}"/></g>
        <path class="lidL" ${stroke(3.5)}/>
        <path class="lidR" ${stroke(3.5)}/>
        <g class="cheekL" stroke="${blush}" stroke-width="3" stroke-linecap="round"><path d="M48 117 l4 -7 M56 118 l4 -7"/></g>
        <g class="cheekR" stroke="${blush}" stroke-width="3" stroke-linecap="round"><path d="M140 118 l4 -7 M148 117 l4 -7"/></g>
        <g class="whiskL" ${stroke(2)}><path d="M64 127 L18 118 M64 133 L14 134 M64 139 L20 149"/></g>
        <g class="whiskR" ${stroke(2)}><path d="M136 127 L182 118 M136 133 L186 134 M136 139 L180 149"/></g>
        <path d="M93 121 Q100 118 107 121 L100 129Z" fill="${INK}" ${stroke(2.5).replace('fill="none" ', '')}/>
        <path class="philtrum" d="M100 129 L100 137" ${stroke(2.5)}/>
        <clipPath id="${id}mc"><path class="mclip"/></clipPath>
        <path class="mouthOpen" fill="${INK}" ${stroke(4).replace('fill="none" ', '')}/>
        <path class="teeth" fill="${PAPER}" clip-path="url(#${id}mc)"/>
        <path class="tongue" fill="none" stroke="${PAPER}" stroke-width="3" stroke-linecap="round" clip-path="url(#${id}mc)"/>
        <path class="tongueOut" fill="${PAPER}" ${stroke(3.5).replace('fill="none" ', '')}/>
        <path class="mouth" ${stroke(4.5)}/>
        <path class="dimpleL" ${stroke(3)}/>
        <path class="dimpleR" ${stroke(3)}/>
      </g>
    </g>`,
    draw(q, v) {
      const { sl, sr, fr, rs, pk, tg, tn } = v, s = (sl + sr) / 2;
      const op = Math.max(v.op, tg * 0.85);
      const sx = 1 + s * 0.02 - op * 0.03 - Math.abs(tn) * 0.03, sy = 1 - s * 0.02 + op * 0.06;
      // A turn: the head tilts a touch and the features slide towards that side (a cartoon three-quarter view).
      q('.body').setAttribute('transform', `rotate(${f(tn * 7)} 100 188) translate(100 188) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-100 -188)`);
      q('.feat').setAttribute('transform', `translate(${f(tn * 13)} ${f(Math.abs(tn) * 2)})`);
      q('.earInL').setAttribute('transform', `translate(${f(tn * 4)} 0)`);
      q('.earInR').setAttribute('transform', `translate(${f(tn * 4)} 0)`);
      eyes(q, { ...v, lx: Math.max(-1, Math.min(1, v.lx + tn * 0.8)) }, 76, 124, 104, 10 * (1 + rs * 0.3));
      q('.lidL').setAttribute('d', `M64 ${f(120 - sl * 3)} Q76 ${f(116 - sl * 9)} 88 ${f(120 - sl * 3)}`);
      q('.lidR').setAttribute('d', `M112 ${f(120 - sr * 3)} Q124 ${f(116 - sr * 9)} 136 ${f(120 - sr * 3)}`);
      q('.lidL').style.opacity = clamp((sl - 0.2) * 2);
      q('.lidR').style.opacity = clamp((sr - 0.2) * 2);
      brows(q, op, fr, 75, 82, 125, 82, rs);
      q('.cheekL').style.opacity = clamp(sl * 1.3);
      q('.cheekR').style.opacity = clamp(sr * 1.3);
      // Whiskers lift with a smile, droop with a frown, and push forward with a kiss.
      q('.whiskL').setAttribute('transform', `rotate(${f(sl * 12 - fr * 8 - pk * 6)} 64 133)`);
      q('.whiskR').setAttribute('transform', `rotate(${f(-sr * 12 + fr * 8 + pk * 6)} 136 133)`);
      if (pk > 0.05 && op < 0.06 && s < 0.3) mouthTo(q, kiss(100, 147, 15, pk));
      else mouthTo(q, mouth(100, 147, 15, sl, sr, op, fr));
      tongueOut(q, tg, 100, 147, 15, op);
    },
  };
}

// Kiss: the lips purse into a small rounded bud (narrow and pushed forward).
function kiss(cx, y, hw, pk) {
  const w = hw * (1 - pk * 0.45), hgt = hw * (0.15 + pk * 0.55);
  const xl = cx - w, xr = cx + w;
  const d = `M${f(xl)} ${f(y)} C${f(xl + w * 0.3)} ${f(y - hgt)} ${f(cx - w * 0.25)} ${f(y - hgt * 1.1)} ${f(cx)} ${f(y - hgt * 0.55)} ` +
            `C${f(cx + w * 0.25)} ${f(y - hgt * 1.1)} ${f(xr - w * 0.3)} ${f(y - hgt)} ${f(xr)} ${f(y)} ` +
            `C${f(xr - w * 0.3)} ${f(y + hgt * 1.3)} ${f(xl + w * 0.3)} ${f(y + hgt * 1.3)} ${f(xl)} ${f(y)}Z ` +
            `M${f(xl + w * 0.35)} ${f(y + hgt * 0.1)} L${f(xr - w * 0.35)} ${f(y + hgt * 0.1)}`;
  return { open: false, d, xl, yl: y, xr, yr: y, s: 0 };
}
// 'Lion face': the tongue pokes out over the lower lip.
function tongueOut(q, tg, cx, y, hw, op) {
  const t = q('.tongueOut');
  if (tg < 0.15) { t.setAttribute('d', ''); return; }
  const bot = y + hw * 0.15 + op * hw * 1.9, tw = hw * 0.62, len = hw * (0.3 + tg * 0.6);
  const top = bot - hw * 0.5;
  t.setAttribute('d', `M${f(cx - tw)} ${f(top)} L${f(cx - tw)} ${f(bot + len * 0.45)} C${f(cx - tw)} ${f(bot + len * 1.15)} ${f(cx + tw)} ${f(bot + len * 1.15)} ${f(cx + tw)} ${f(bot + len * 0.45)} L${f(cx + tw)} ${f(top)} ` +
    `M${f(cx)} ${f(bot + len * 0.1)} L${f(cx)} ${f(bot + len * 0.55)}`);
}

// --- shared pieces
function eyes(q, v, xl, xr, y, ry) {
  const k = Math.max(v.bl, 0);
  const lx = v.lx * 3, ly = v.ly * 3;
  const el = q('.eyeL .eye'), er = q('.eyeR .eye');
  el.setAttribute('ry', f(Math.max(1.4, ry * (1 - Math.max(k, v.sl * 0.55)))));
  er.setAttribute('ry', f(Math.max(1.4, ry * (1 - Math.max(k, v.sr * 0.55)))));
  q('.eyeL').setAttribute('transform', `translate(${f(lx)} ${f(ly - v.sl * 2)})`);
  q('.eyeR').setAttribute('transform', `translate(${f(lx)} ${f(ly - v.sr * 2)})`);
}
function brows(q, op, fr, lcx, lcy, rcx, rcy, rs = 0) {
  const up = -op * 8 + fr * 8 - rs * 20;
  q('.browL').setAttribute('transform', `translate(${f(fr * 5)} ${f(up)}) rotate(${f(fr * 16 - op * 4)} ${lcx} ${lcy})`);
  q('.browR').setAttribute('transform', `translate(${f(-fr * 5)} ${f(up)}) rotate(${f(-fr * 16 + op * 4)} ${rcx} ${rcy})`);
}
function mouthTo(q, m, { curl = 3.5 } = {}) {
  const mo = q('.mouthOpen'), ml = q('.mouth'), mc = q('.mclip'), th = q('.teeth'), tg = q('.tongue');
  if (m.open) {
    mo.setAttribute('d', m.d); mc.setAttribute('d', m.d);
    th.setAttribute('d', m.teeth || ''); tg.setAttribute('d', m.tongue || '');
    ml.setAttribute('d', '');
  } else {
    ml.setAttribute('d', m.d);
    mo.setAttribute('d', ''); th.setAttribute('d', ''); tg.setAttribute('d', '');
  }
  // Little smile brackets at the corners.
  const k = clamp((m.s - 0.2) * 2.2);
  const c = curl + m.s * 2;
  q('.dimpleL').setAttribute('d', `M${f(m.xl - 2)} ${f(m.yl - c)} Q${f(m.xl - c - 2)} ${f(m.yl)} ${f(m.xl - 2)} ${f(m.yl + c)}`);
  q('.dimpleR').setAttribute('d', `M${f(m.xr + 2)} ${f(m.yr - c)} Q${f(m.xr + c + 2)} ${f(m.yr)} ${f(m.xr + 2)} ${f(m.yr + c)}`);
  q('.dimpleL').style.opacity = k; q('.dimpleR').style.opacity = k;
}

const KINDS = { pebble, cat };
export const INK_FACES = Object.keys(KINDS);

export function createInkFace(kind = 'pebble', { label = '', blush = ACCENT, fill = PAPER, cls = '' } = {}) {
  const id = 'ink' + uid++;
  const def = KINDS[kind](id, { blush, fill });
  const el = document.createElement('div');
  // 'character' lets it reuse the teddy's sizes and animations in the stylesheet.
  el.className = `inkface ${kind} character ${cls}`.trim();
  el.innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="${label || 'Guide face'}" overflow="visible">${def.svg}</svg>`;
  const cache = {};
  const q = (s) => cache[s] || (cache[s] = el.querySelector(s));
  let last = {}, blinking = false;
  function draw() {
    const { smileL = 0, smileR = 0, open = 0, frown = 0, blink = 0, look = { x: 0, y: 0 }, raise = 0, pucker = 0, tongue = 0, turn = 0 } = last;
    // Mirror view: the face's screen-left follows the player's right side.
    def.draw(q, {
      sl: clamp(smileR), sr: clamp(smileL), op: clamp(open), fr: clamp(frown), bl: Math.max(clamp(blink), blinking ? 1 : 0),
      lx: Math.max(-1, Math.min(1, look.x || 0)), ly: Math.max(-1, Math.min(1, look.y || 0)),
      rs: clamp(raise), pk: clamp(pucker), tg: clamp(tongue), tn: Math.max(-1, Math.min(1, turn || 0)),
    });
  }
  function update(state = {}) { last = state; draw(); }
  update();
  // A natural blink every few seconds, even while the face is otherwise still.
  const t0 = performance.now(), period = 4200 + Math.random() * 1600;
  let seen = false;
  (function idle(now) {
    if (el.isConnected) seen = true;
    else if (seen || now - t0 > 8000) return; // removed from the page (or never shown)
    const b = (now - t0) % period > period - 150; // never blinking at the very start (static copies)
    if (b !== blinking) { blinking = b; draw(); }
    requestAnimationFrame(idle);
  })(t0);
  return { el, update };
}
