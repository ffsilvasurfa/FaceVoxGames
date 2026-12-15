// Adult guide characters drawn as black-and-white "ligne claire" ink line art
// (even line weight, flat fills, one accent colour), to replace the teddy.
// Three candidates for Fiona and Sarah to compare: 'pebble' (abstract egg face),
// 'mask' (folk/theatre mask) and 'frog'.
//
// Same update() as js/ui/character.js, so it can be swapped in later:
//   update({ smileL, smileR, open, frown, blink, look })
//   smile 0..1 per side (player's own side; the face mirrors it), open 0..1 (aah),
//   frown 0..1, blink 0..1, look = { x, y } in -1..1.
const INK = '#1d1d1f';
const PAPER = '#fbfaf6';
export const ACCENT = '#2f7fe0';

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
function pebble(id) {
  return {
    svg: `
    <ellipse cx="100" cy="193" rx="52" ry="5" fill="${INK}" opacity=".1"/>
    <g class="body">
      <path d="M100 18 C148 18 176 54 176 100 C176 150 140 189 100 189 C60 189 24 150 24 100 C24 54 52 18 100 18Z" fill="${PAPER}" ${stroke(5)}/>
      <path d="M42 78 C46 54 60 36 80 28" ${stroke(3)} opacity=".35"/>
      <path class="browL" d="M60 82 Q74 73 88 80" ${stroke(5)}/>
      <path class="browR" d="M112 80 Q126 73 140 82" ${stroke(5)}/>
      <g class="eyeL"><ellipse class="eye" cx="76" cy="102" rx="6.5" ry="9" fill="${INK}"/></g>
      <g class="eyeR"><ellipse class="eye" cx="124" cy="102" rx="6.5" ry="9" fill="${INK}"/></g>
      <path class="lidL" ${stroke(3.5)}/>
      <path class="lidR" ${stroke(3.5)}/>
      <g class="cheekL" stroke="${ACCENT}" stroke-width="3.5" stroke-linecap="round"><path d="M52 128 l4 -7 M60 129 l4 -7 M68 130 l4 -7"/></g>
      <g class="cheekR" stroke="${ACCENT}" stroke-width="3.5" stroke-linecap="round"><path d="M128 130 l4 -7 M136 129 l4 -7 M144 128 l4 -7"/></g>
      <path d="M101 112 Q95 126 103 128" ${stroke(3.5)}/>
      <clipPath id="${id}mc"><path class="mclip"/></clipPath>
      <path class="mouthOpen" fill="${INK}" ${stroke(4.5).replace('fill="none" ', '')}/>
      <path class="teeth" fill="${PAPER}" clip-path="url(#${id}mc)"/>
      <path class="tongue" fill="none" stroke="${PAPER}" stroke-width="3" stroke-linecap="round" clip-path="url(#${id}mc)"/>
      <path class="mouth" ${stroke(5)}/>
      <path class="dimpleL" ${stroke(3.5)}/>
      <path class="dimpleR" ${stroke(3.5)}/>
    </g>`,
    draw(q, v) {
      const { sl, sr, op, fr, bl, lx, ly } = v, s = (sl + sr) / 2;
      // Squash and stretch: a smile widens the egg, an aah stretches it tall.
      const sx = 1 + s * 0.02 - op * 0.03, sy = 1 - s * 0.02 + op * 0.07;
      q('.body').setAttribute('transform', `translate(100 189) scale(${sx.toFixed(3)} ${sy.toFixed(3)}) translate(-100 -189)`);
      eyes(q, v, 76, 124, 102, 9);
      q('.lidL').setAttribute('d', `M64 ${f(118 - sl * 3)} Q76 ${f(114 - sl * 9)} 88 ${f(118 - sl * 3)}`);
      q('.lidR').setAttribute('d', `M112 ${f(118 - sr * 3)} Q124 ${f(114 - sr * 9)} 136 ${f(118 - sr * 3)}`);
      q('.lidL').style.opacity = clamp((sl - 0.2) * 2);
      q('.lidR').style.opacity = clamp((sr - 0.2) * 2);
      brows(q, op, fr, 74, 81, 126, 81);
      q('.cheekL').style.opacity = clamp(sl * 1.3);
      q('.cheekR').style.opacity = clamp(sr * 1.3);
      q('.cheekL').setAttribute('transform', `translate(0 ${f(-sl * 6)})`);
      q('.cheekR').setAttribute('transform', `translate(0 ${f(-sr * 6)})`);
      mouthTo(q, mouth(100, 148, 18, sl, sr, op, fr));
    },
  };
}

// ---------- Mask: a carved folk/theatre mask with ribbon ties
function mask(id) {
  return {
    svg: `
    <ellipse cx="100" cy="196" rx="44" ry="4" fill="${INK}" opacity=".1"/>
    <path d="M24 92 C12 96 10 112 4 122 M24 100 C16 108 18 122 12 134" ${stroke(3.5)}/>
    <path d="M176 92 C188 96 190 112 196 122 M176 100 C184 108 182 122 188 134" ${stroke(3.5)}/>
    <g class="body">
      <path d="M100 16 C152 16 178 46 178 88 C178 122 166 142 150 162 C136 180 118 192 100 194 C82 192 64 180 50 162 C34 142 22 122 22 88 C22 46 48 16 100 16Z" fill="${PAPER}" ${stroke(5)}/>
      <path d="M100 30 L108 44 L100 58 L92 44Z" fill="${ACCENT}" ${stroke(3.5).replace('fill="none" ', '')}/>
      <path d="M86 44 C70 40 56 46 46 58 M114 44 C130 40 144 46 154 58" ${stroke(3)}/>
      <clipPath id="${id}eL"><path d="M52 100 Q72 80 92 98 Q72 112 52 100Z"/></clipPath>
      <clipPath id="${id}eR"><path d="M108 98 Q128 80 148 100 Q128 112 108 98Z"/></clipPath>
      <path d="M52 100 Q72 80 92 98 Q72 112 52 100Z" fill="#fff"/>
      <path d="M108 98 Q128 80 148 100 Q128 112 108 98Z" fill="#fff"/>
      <g clip-path="url(#${id}eL)"><g class="eyeL"><circle class="eye" cx="72" cy="98" r="7.5" fill="${INK}"/></g>
        <path class="lidLoL" fill="${PAPER}" ${stroke(3.5).replace('fill="none" ', '')}/><path class="lidUpL" fill="${PAPER}" ${stroke(3.5).replace('fill="none" ', '')}/></g>
      <g clip-path="url(#${id}eR)"><g class="eyeR"><circle class="eye" cx="128" cy="98" r="7.5" fill="${INK}"/></g>
        <path class="lidLoR" fill="${PAPER}" ${stroke(3.5).replace('fill="none" ', '')}/><path class="lidUpR" fill="${PAPER}" ${stroke(3.5).replace('fill="none" ', '')}/></g>
      <path d="M52 100 Q72 80 92 98 Q72 112 52 100Z" ${stroke(4.5)}/>
      <path d="M108 98 Q128 80 148 100 Q128 112 108 98Z" ${stroke(4.5)}/>
      <path class="browL" d="M50 80 Q72 64 94 76" ${stroke(5)}/>
      <path class="browR" d="M106 76 Q128 64 150 80" ${stroke(5)}/>
      <path d="M100 96 L94 130 Q100 136 108 130" ${stroke(4)}/>
      <path class="foldL" ${stroke(3.5)}/>
      <path class="foldR" ${stroke(3.5)}/>
      <clipPath id="${id}mc"><path class="mclip"/></clipPath>
      <path class="mouthOpen" fill="${INK}" ${stroke(4.5).replace('fill="none" ', '')}/>
      <path class="teeth" fill="${PAPER}" clip-path="url(#${id}mc)"/>
      <path class="tongue" fill="none" stroke="${PAPER}" stroke-width="3" stroke-linecap="round" clip-path="url(#${id}mc)"/>
      <path class="mouth" ${stroke(5)}/>
      <path class="dimpleL" ${stroke(3.5)}/>
      <path class="dimpleR" ${stroke(3.5)}/>
      <path class="chin" ${stroke(3)}/>
    </g>`,
    draw(q, v) {
      const { sl, sr, op, fr } = v, s = (sl + sr) / 2;
      // Pupils shift with the gaze; lids squint with a smile and close with a blink.
      const lx = v.lx * 5, ly = v.ly * 3;
      q('.eyeL').setAttribute('transform', `translate(${f(lx)} ${f(ly)})`);
      q('.eyeR').setAttribute('transform', `translate(${f(lx)} ${f(ly)})`);
      const lo = (side, cx, k) => `M${cx - 24} ${f(116 - k * 14)} Q${cx} ${f(100 - k * 14)} ${cx + 24} ${f(116 - k * 14)} L${cx + 24} 130 L${cx - 24} 130Z`;
      const up = (cx, k) => `M${cx - 24} 70 L${cx + 24} 70 L${cx + 24} ${f(78 + k * 22)} Q${cx} ${f(76 + k * 34)} ${cx - 24} ${f(78 + k * 22)}Z`;
      q('.lidLoL').setAttribute('d', lo('L', 72, sl));
      q('.lidLoR').setAttribute('d', lo('R', 128, sr));
      q('.lidUpL').setAttribute('d', up(72, v.bl));
      q('.lidUpR').setAttribute('d', up(128, v.bl));
      brows(q, op, fr, 71, 78, 129, 78);
      // Carved smile folds from nose to mouth deepen and spread with the smile.
      q('.foldL').setAttribute('d', `M${f(86 - sl * 6)} 124 Q${f(72 - sl * 10)} ${f(136)} ${f(70 - sl * 12)} ${f(152 - sl * 6)}`);
      q('.foldR').setAttribute('d', `M${f(114 + sr * 6)} 124 Q${f(128 + sr * 10)} ${f(136)} ${f(130 + sr * 12)} ${f(152 - sr * 6)}`);
      q('.foldL').style.opacity = clamp((sl - 0.15) * 1.6);
      q('.foldR').style.opacity = clamp((sr - 0.15) * 1.6);
      const m = mouth(100, 154, 20, sl, sr, op, fr);
      mouthTo(q, m);
      q('.chin').setAttribute('d', 'M88 172 Q100 176 112 172');
      q('.chin').style.opacity = m.open ? 0 : 1;
      q('.body').setAttribute('transform', `translate(0 ${f(-op * 2)})`);
    },
  };
}

// ---------- Frog: huge natural smile, throat that puffs out for 'aah'
function frog(id) {
  return {
    svg: `
    <ellipse cx="100" cy="194" rx="64" ry="5" fill="${INK}" opacity=".1"/>
    <g class="body">
      <path class="throat" fill="${ACCENT}" fill-opacity=".28" ${stroke(4.5).replace('fill="none" ', '')}/>
      <path d="M30 126 C28 104 34 88 46 78 C40 52 58 36 76 38 C88 40 94 52 94 62 Q100 60 106 62 C106 52 112 40 124 38 C142 36 160 52 154 78 C166 88 172 104 170 126 C168 160 140 180 100 180 C60 180 32 160 30 126Z" fill="${PAPER}" ${stroke(5)}/>
      <clipPath id="${id}eL"><circle cx="72" cy="60" r="13"/></clipPath>
      <clipPath id="${id}eR"><circle cx="128" cy="60" r="13"/></clipPath>
      <circle cx="72" cy="60" r="13" fill="#fff" ${stroke(4).replace('fill="none" ', '')}/>
      <circle cx="128" cy="60" r="13" fill="#fff" ${stroke(4).replace('fill="none" ', '')}/>
      <g clip-path="url(#${id}eL)"><g class="eyeL"><ellipse class="eye" cx="72" cy="61" rx="7" ry="6" fill="${INK}"/></g>
        <path class="lidLoL" fill="${PAPER}" ${stroke(3.5).replace('fill="none" ', '')}/><path class="lidUpL" fill="${PAPER}" ${stroke(3.5).replace('fill="none" ', '')}/></g>
      <g clip-path="url(#${id}eR)"><g class="eyeR"><ellipse class="eye" cx="128" cy="61" rx="7" ry="6" fill="${INK}"/></g>
        <path class="lidLoR" fill="${PAPER}" ${stroke(3.5).replace('fill="none" ', '')}/><path class="lidUpR" fill="${PAPER}" ${stroke(3.5).replace('fill="none" ', '')}/></g>
      <circle cx="72" cy="60" r="13" ${stroke(4)}/>
      <circle cx="128" cy="60" r="13" ${stroke(4)}/>
      <path class="browL" d="M58 36 Q72 28 86 34" ${stroke(4)}/>
      <path class="browR" d="M114 34 Q128 28 142 36" ${stroke(4)}/>
      <circle cx="93" cy="98" r="2.6" fill="${INK}"/><circle cx="107" cy="98" r="2.6" fill="${INK}"/>
      <circle cx="54" cy="104" r="4" ${stroke(2.5)}/><circle cx="62" cy="94" r="2.5" ${stroke(2.5)}/>
      <circle cx="146" cy="104" r="4" ${stroke(2.5)}/><circle cx="138" cy="94" r="2.5" ${stroke(2.5)}/>
      <clipPath id="${id}mc"><path class="mclip"/></clipPath>
      <path class="mouthOpen" fill="${INK}" ${stroke(4.5).replace('fill="none" ', '')}/>
      <path class="tongue" fill="none" stroke="${PAPER}" stroke-width="3" stroke-linecap="round" clip-path="url(#${id}mc)"/>
      <path class="teeth" fill="none"/>
      <path class="mouth" ${stroke(5)}/>
      <path class="dimpleL" ${stroke(3.5)}/>
      <path class="dimpleR" ${stroke(3.5)}/>
    </g>`,
    draw(q, v) {
      const { sl, sr, op, fr } = v;
      const lx = v.lx * 4, ly = v.ly * 3;
      q('.eyeL').setAttribute('transform', `translate(${f(lx)} ${f(ly)})`);
      q('.eyeR').setAttribute('transform', `translate(${f(lx)} ${f(ly)})`);
      const lo = (cx, k) => `M${cx - 16} ${f(84 - k * 18)} Q${cx} ${f(76 - k * 18)} ${cx + 16} ${f(84 - k * 18)} L${cx + 16} 90 L${cx - 16} 90Z`;
      const up = (cx, k) => `M${cx - 16} 40 L${cx + 16} 40 L${cx + 16} ${f(46 + k * 16)} Q${cx} ${f(44 + k * 24)} ${cx - 16} ${f(46 + k * 16)}Z`;
      q('.lidLoL').setAttribute('d', lo(72, sl));
      q('.lidLoR').setAttribute('d', lo(128, sr));
      q('.lidUpL').setAttribute('d', up(72, Math.max(v.bl, fr * 0.35)));
      q('.lidUpR').setAttribute('d', up(128, Math.max(v.bl, fr * 0.35)));
      brows(q, op, fr, 72, 32, 128, 32);
      // A frog's mouth runs right across the face; the lower jaw drops for 'aah'.
      const m = mouth(100, 126, 40, sl * 0.8, sr * 0.8, op * 0.8, fr, { jawOnly: true });
      mouthTo(q, m, { curl: 5 });
      // Throat sac puffs out below the chin.
      const ty = 164 + op * 10, tr = 22 + op * 12, th = 10 + op * 20;
      q('.throat').setAttribute('d', `M${f(100 - tr - 6)} ${f(ty - 8)} C${f(100 - tr)} ${f(ty + th)} ${f(100 + tr)} ${f(ty + th)} ${f(100 + tr + 6)} ${f(ty - 8)}`);
      q('.throat').style.display = op > 0.05 ? '' : 'none';
    },
  };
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
function brows(q, op, fr, lcx, lcy, rcx, rcy) {
  q('.browL').setAttribute('transform', `translate(${f(fr * 5)} ${f(-op * 8 + fr * 8)}) rotate(${f(fr * 16 - op * 4)} ${lcx} ${lcy})`);
  q('.browR').setAttribute('transform', `translate(${f(-fr * 5)} ${f(-op * 8 + fr * 8)}) rotate(${f(-fr * 16 + op * 4)} ${rcx} ${rcy})`);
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

const KINDS = { pebble, mask, frog };
export const INK_FACES = Object.keys(KINDS);

export function createInkFace(kind = 'pebble', { label = '' } = {}) {
  const id = 'ink' + uid++;
  const def = KINDS[kind](id);
  const el = document.createElement('div');
  el.className = 'inkface ' + kind;
  el.innerHTML = `<svg viewBox="0 0 200 200" role="img" aria-label="${label || kind}" overflow="visible">${def.svg}</svg>`;
  const cache = {};
  const q = (s) => cache[s] || (cache[s] = el.querySelector(s));
  function update({ smileL = 0, smileR = 0, open = 0, frown = 0, blink = 0, look = { x: 0, y: 0 } } = {}) {
    // Mirror view: the face's screen-left follows the player's right side.
    def.draw(q, {
      sl: clamp(smileR), sr: clamp(smileL), op: clamp(open), fr: clamp(frown), bl: clamp(blink),
      lx: Math.max(-1, Math.min(1, look.x || 0)), ly: Math.max(-1, Math.min(1, look.y || 0)),
    });
  }
  update();
  return { el, update };
}
