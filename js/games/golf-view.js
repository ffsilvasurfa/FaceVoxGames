// The 3D view for Golf, drawn like a clear-line comic album: flat soft colours and even ink outlines.
// Only the green, its stone walls, the cup, flag, ball and a few plants are 3D (three.js). The clifftop
// behind is a painted picture that goes out of focus when play starts (Fiona, 29 Dec), so the eye stays on
// the ball and phones have little to draw: all light and shade is painted in, with no lights, no shadow
// maps and no live blur (the soft picture is a ready-made copy).
//
// Golf's own rules stay in "green units" (see golf-holes.js); this file maps them to 3D:
// 100 units = 1 metre-ish, x across, -z away from the tee.
import { clamp } from '../ui/dom.js';
import { onGreen } from './golf-holes.js';

const S = 100, W = 300, TEE = 480;
const X = (x) => (x - W / 2) / S, Z = (y) => (y - TEE) / S;
const INK = '#1b1a17', PAPER = '#fbf4e2';
const BALL_R = 0.115, CUP_R = 0.205, CUP_DEPTH = 0.32;
const EDGE_W = 0.2, GROUND = -0.13;  // thickness of the stone edge, and the rough ground outside it
const SUN = [-0.62, 0.62, -0.48];    // direction to the sun: high, from the far left (as in the painting)

export async function createGolfView(stage) {
  let made = null; // the hole on show
  const up3 = (x, z) => (made ? made.height(x * S + W / 2, z * S + TEE) : 0); // ground height at a 3D spot
  // The bridge over the moat: an arch of planks, and 0 everywhere else.
  const BRIDGE_W = 0.43, BRIDGE_H = 0.2, PLANK = 0.045, bridgeLong = (m) => m.w / S + 0.16;
  const arch = (x, z) => {
    const m = made && made.moat; if (!m) return 0;
    const t = ((x - X(m.x)) * m.ux + (z - Z(m.y)) * m.uy) / bridgeLong(m);
    return Math.abs(t) < 1 ? BRIDGE_H * Math.cos(t * Math.PI / 2) : 0;
  };
  // …and at a spot on the green (on top of the bridge, if that is where it is)
  const upAt = (p) => { if (!made) return 0; const k = arch(X(p.x), Z(p.y)); return made.height(p.x, p.y) + k + (k ? PLANK * Math.min(1, k / 0.03) : 0); };
  const THREE = await import('../vendor/three.js');
  let W0 = 0, H0 = 0, unit = 1; // the size of the picture, and of the text in it (1 = the usual 16 px)
  const canvas = stage.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 40);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const flat = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
  const ink = flat(INK), inkHull = flat(INK, { side: THREE.BackSide });
  const tex = (w, hgt, draw, repeat) => {
    const c = document.createElement('canvas'); c.width = w; c.height = hgt;
    draw(c.getContext('2d'), w, hgt);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    if (repeat) t.wrapS = t.wrapT = 1000; // RepeatWrapping
    return t;
  };
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  // Something lying flat on the green, just above it (`lift` keeps the layers apart).
  const lay = (geo, mat, lift, parent = scene) => { const m = add(geo, mat, 0, lift, 0, parent); m.rotation.x = -Math.PI / 2; return m; };

  const geoOf = (pos, uv, col) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    if (col) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
    return g;
  };
  // Repeatable "random" numbers, so a hole looks the same each time.
  const dice = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // ---------- Surfaces: a little grain in the grass, chips and scratches in the stone ----------
  const speckle = (base, marks) => tex(256, 256, (g) => {
    const r = dice(77); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
    for (const [n, style, w, len, tilt] of marks) {
      g.strokeStyle = style; g.lineWidth = w; g.lineCap = 'round';
      for (let i = 0; i < n; i++) { const x = r() * 256, y = r() * 256, l = len * (0.5 + r()), t = tilt + (r() - 0.5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); }
    }
  }, true);
  const turfMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, map: speckle('#859b4f', [[240, '#7b9148', 2, 5, 1.5], [120, '#8fa558', 2, 4, 1.5]]) });
  const roughMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: speckle('#8d9150', [[120, '#6c743a', 3, 13, 1.5], [70, '#a3a45f', 3, 11, 1.5]]) });
  const grassy = roughMat.map, sandy = speckle('#b3a86c', [[110, '#8b8a4c', 3, 13, 1.5], [90, '#cdc188', 3, 9, 1.5]]);
  const shadeMat = flat('#667f3d', { side: THREE.DoubleSide });
  const stoneMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: speckle('#ffffff', [[70, '#d9d3c8', 3, 6, 0.4], [26, '#8f8676', 2, 13, 0.5]]) });

  // ---------- Dry-stone walls: every stone is its own chunky block with a chamfered top ----------
  const STONE = [[211, 192, 160], [201, 181, 148], [189, 171, 140], [178, 164, 140]].map((c) => { const k = new THREE.Color(`rgb(${c})`); return [k.r, k.g, k.b]; });
  const WOOD = [[176, 128, 78], [164, 117, 70], [187, 139, 88]].map((c) => { const k = new THREE.Color(`rgb(${c})`); return [k.r, k.g, k.b]; });
  function stonework(STONES = STONE) {
    const pos = [], uv = [], col = [], hull = [];
    const quad = (a, b, c, d, tone, k, u) => { // k = how much light it gets, u = which way the chips run
      for (const p of [a, b, c, a, c, d]) { pos.push(...p); uv.push(p[u] * 0.9 + tone[3], (u === 1 ? p[0] + p[2] : p[2]) * 0.9); col.push(tone[0] * k, tone[1] * k, tone[2] * k); }
    };
    const light = (a, b, c) => { // stepped, like flat comic colouring
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], L = Math.hypot(...n) || 1;
      const d = (n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]) / L;
      return d > 0.5 ? 1 : d > 0.15 ? 0.7 : d > -0.3 ? 0.5 : 0.38;
    };
    const box = (f, y0, y1, out) => { // f = four [x, z] corners, clockwise from above
      const cx = (f[0][0] + f[1][0] + f[2][0] + f[3][0]) / 4, cz = (f[0][1] + f[1][1] + f[2][1] + f[3][1]) / 4;
      const push = (p, d) => { const x = p[0] - cx, z = p[1] - cz, L = Math.hypot(x, z) || 1; return [p[0] + x / L * d, p[1] + z / L * d]; };
      const g = f.map((p) => push(p, out));
      return { lo: g.map((p) => [p[0], y0, p[1]]), hi: g.map((p) => [p[0], y1, p[1]]), push };
    };
    return {
      stone(f, y0, y1, r, cap) {
        const base = STONES[Math.floor(r() * STONES.length)], v = 0.92 + r() * 0.14, tone = [base[0] * v, base[1] * v, base[2] * v, r()];
        const c = cap ? 0.022 : 0.012, { lo, hi } = box(f, y0, y1 - c, 0), top = box(f, y0, y1, -c * 1.5).hi;
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          quad(lo[i], lo[j], hi[j], hi[i], tone, light(lo[i], lo[j], hi[j]), 1);
          quad(hi[i], hi[j], top[j], top[i], tone, Math.min(0.94, light(hi[i], hi[j], top[j]) + 0.12), 1);
        }
        quad(top[0], top[1], top[2], top[3], tone, cap ? 1.06 : 0.9, 0);
        const h = box(f, y0 - 0.012, y1 + 0.008, 0.014);
        const face = (a, b, d, e) => { for (const p of [a, b, d, a, d, e]) hull.push(...p); };
        for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; face(h.lo[i], h.lo[j], h.hi[j], h.hi[i]); }
        face(...h.hi); face(h.lo[3], h.lo[2], h.lo[1], h.lo[0]);
      },
      // A block of an upright wall: `f` = four corners [along, up] facing you, between depths z0 (near) and z1 (far).
      block(f, z0, z1, r) {
        const base = STONES[Math.floor(r() * STONES.length)], v = 0.92 + r() * 0.14, tone = [base[0] * v, base[1] * v, base[2] * v, r()];
        const cx = f.reduce((a, p) => a + p[0], 0) / 4, cy = f.reduce((a, p) => a + p[1], 0) / 4;
        const grow = (d) => f.map(([x, y]) => { const L = Math.hypot(x - cx, y - cy) || 1; return [x + (x - cx) / L * d, y + (y - cy) / L * d]; });
        const at = (g, z) => g.map(([x, y]) => [x, y, z]), a = at(grow(-0.018), z0), a1 = at(f, z0 - 0.02), b1 = at(f, z1 + 0.02), b = at(grow(-0.018), z1);
        quad(...a, tone, 0.8, 1); quad(b[3], b[2], b[1], b[0], tone, 0.8, 1);
        const H0 = at(grow(0.014), z0 + 0.008), H1 = at(grow(0.014), z1 - 0.008);
        const face = (p, q, t, u) => { for (const k of [p, q, t, p, t, u]) hull.push(...k); };
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4, k = light(a1[i], b1[i], b1[j]);
          quad(a1[i], b1[i], b1[j], a1[j], tone, k, 2); quad(a[i], a1[i], a1[j], a[j], tone, Math.min(0.95, k + 0.1), 1); quad(b1[i], b[i], b[j], b1[j], tone, k, 1);
          face(H0[i], H1[i], H1[j], H0[j]);
        }
        face(...H0); face(H1[3], H1[2], H1[1], H1[0]);
      },
      // The stones stand on the ground, so they rise and fall with the hills.
      drape(up = up3) { for (const a of [pos, hull]) for (let i = 0; i < a.length; i += 3) a[i + 1] += up(a[i], a[i + 2]); },
      // A rounded boulder: rings of a lopsided shape, with a few flat faces of light and shade.
      boulder(x, z, R, H, r) {
        const m = 9, tone = [0.6, 0.57, 0.52, r()], lop = Array.from({ length: m }, () => 0.84 + r() * 0.3), turnBy = r() * 6;
        const ring = (k, y, d = 0) => lop.map((l, i) => { const a = -i / m * Math.PI * 2 + turnBy; return [x + Math.cos(a) * (R * k * l + d), y, z + Math.sin(a) * (R * k * l + d)]; });
        const shell = [[0.98, 0], [1, H * 0.3], [0.84, H * 0.68], [0.5, H * 0.94]], rows = shell.map(([k, y]) => ring(k, y)), out = shell.map(([k, y]) => ring(k, y + (y > H / 2 ? 0.014 : 0), 0.016));
        const face = (p, q, t, u) => { for (const k of [p, q, t, p, t, u]) hull.push(...k); };
        for (let k = 0; k < 3; k++) for (let i = 0; i < m; i++) { const j = (i + 1) % m; quad(rows[k][i], rows[k][j], rows[k + 1][j], rows[k + 1][i], tone, light(rows[k][i], rows[k][j], rows[k + 1][j]), 1); face(out[k][i], out[k][j], out[k + 1][j], out[k + 1][i]); }
        const top = [x, H, z], topOut = [x, H + 0.014, z];
        for (let i = 0; i < m; i++) { const j = (i + 1) % m; quad(rows[3][i], rows[3][j], top, top, tone, 1.05, 0); face(out[3][i], out[3][j], topOut, topOut); }
      },
      build(parent) { add(geoOf(pos, uv, col), stoneMat, 0, 0, 0, parent); add(geoOf(hull), inkHull, 0, 0, 0, parent); },
    };
  }

  // ---------- Plants and rocks just outside the wall (cut-outs that always face the camera) ----------
  const plantImg = new Image(); plantImg.src = 'media/golf-plants.webp?v=2';
  await plantImg.decode().catch(() => {});
  const plantTex = new THREE.CanvasTexture(plantImg); plantTex.colorSpace = THREE.SRGBColorSpace;
  const plantMat = new THREE.MeshBasicMaterial({ map: plantTex, alphaTest: 0.45, side: THREE.DoubleSide });
  // The picture holds eight, two to a row: tall grass, daisies / rocks, bush / sea pinks, sea holly / gorse, marram grass.
  const PLANT_SIZE = { grass: 0.6, daisies: 0.62, rocks: 0.72, bush: 0.78, pinks: 0.62, holly: 0.62, gorse: 0.86, marram: 0.74 };
  const plantGeo = Object.fromEntries(Object.keys(PLANT_SIZE).map((name, i) => {
    const g = new THREE.PlaneGeometry(1, 0.75), a = g.getAttribute('uv');
    for (let k = 0; k < a.count; k++) a.setXY(k, (a.getX(k) + (i % 2)) / 2, (a.getY(k) * 0.975 + 0.004 + 3 - Math.floor(i / 2)) / 4);
    return [name, g];
  }));
  const plantShapes = Object.values(plantGeo);
  let plants = [];

  const cut = (poly, t, lim, sign) => { // keep the part of a shape where sign * (t - lim) >= 0
    const o = [];
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length], ta = sign * (t(a) - lim), tb = sign * (t(b) - lim);
      if (ta >= 0) o.push(a);
      if ((ta > 0 && tb < 0) || (ta < 0 && tb > 0)) { const k = ta / (ta - tb); o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
    });
    return o;
  };

  // A moat: a little channel of water right across the green and out into the rough, with stone banks and an arched
  // wooden bridge. The ball always rolls over the bridge (Fiona, 1 Jan).
  const waterMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: tex(256, 256, (g) => {
    g.fillStyle = '#4f93bd'; g.fillRect(0, 0, 256, 256);
    g.lineCap = 'round';
    for (const [x, y, l, col] of [[20, 40, 70, '#e6f0ee'], [130, 74, 54, '#8fc0da'], [200, 120, 44, '#e6f0ee'], [40, 138, 50, '#8fc0da'], [112, 176, 74, '#e6f0ee'], [14, 222, 46, '#8fc0da'], [196, 226, 40, '#8fc0da'], [214, 22, 30, '#8fc0da']]) {
      g.strokeStyle = col; g.lineWidth = 6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 4, y - 9, x + l / 2, y); g.quadraticCurveTo(x + l * 0.75, y + 9, x + l, y); g.stroke();
    }
  }, true) });
  const deepMat = flat('#33708f', { side: THREE.DoubleSide });
  function buildMoat(m, r) {
    const w = m.w / S, out = m.wide / S + EDGE_W + 0.62, sx = -m.uy, sz = m.ux; // (sx, sz) points to the right, (ux, uy) onwards
    const at = (side, on) => [X(m.x) + sx * side + m.ux * on, Z(m.y) + sz * side + m.uy * on];
    const shape = (d) => [1, -1].flatMap((e) => Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * Math.PI; return at(e * (out + Math.cos(a) * (w + d)), e * Math.sin(a) * (w + d)); })); // round ends
    const fan = (pts, y, mat) => { const pos = [], uv = []; for (let i = 1; i < pts.length - 1; i++) for (const [x, z] of [pts[0], pts[i], pts[i + 1]]) { pos.push(x, y, z); const dx = x - X(m.x), dz = z - Z(m.y); uv.push((dx * sx + dz * sz) * 1.1, (dx * m.ux + dz * m.uy) * 1.1); } add(geoOf(pos, uv), mat, 0, 0, 0, course); };
    fan(shape(0.075), GROUND + 0.008, shadeMat); fan(shape(0.03), GROUND + 0.014, flat(INK, { side: THREE.DoubleSide })); fan(shape(0), GROUND + 0.02, waterMat);
    const half = m.wide / S;
    fan([at(-half, w), at(half, w), at(half, w - 0.1), at(-half, w - 0.1)], GROUND + 0.026, deepMat); // the far bank's shadow, and the bridge's
    fan([at(-BRIDGE_W + 0.06, w), at(BRIDGE_W + 0.2, w), at(BRIDGE_W + 0.2, -w), at(-BRIDGE_W + 0.06, -w)], GROUND + 0.028, deepMat);
    const st = stonework(); // stone banks, where the turf stops
    for (const sd of [-1, 1]) {
      const n = Math.round(half * 2 / 0.26);
      for (let i = 0; i < n; i++) {
        const a = -half + i * 2 * half / n + 0.007, b = -half + (i + 1) * 2 * half / n - 0.007, o0 = sd > 0 ? w - 0.01 : -w - 0.1, o1 = sd > 0 ? w + 0.1 : -w + 0.01;
        st.stone([at(a, o1), at(b, o1), at(b, o0), at(a, o0)].reverse(), GROUND, 0.028 + r() * 0.012, r, true);
      }
    }
    st.build(course);
    const wd = stonework(WOOD), L = bridgeLong(m), n = Math.round(2 * L / 0.11); // planks across, and a rail on posts each side
    for (let i = 0; i < n; i++) { const a = -L + i * 2 * L / n + 0.005, b = a + 2 * L / n - 0.01, j = (r() - 0.5) * 0.03; wd.stone([at(-BRIDGE_W + j, b), at(BRIDGE_W + j, b), at(BRIDGE_W + j, a), at(-BRIDGE_W + j, a)].reverse(), 0.008, PLANK, r, true); }
    for (const sd of [-1, 1]) {
      const a = sd * BRIDGE_W - 0.03, b = sd * BRIDGE_W + 0.03, k = 6;
      for (const t of [-0.86, 0, 0.86]) wd.stone([at(a - 0.008, t * L + 0.04), at(b + 0.008, t * L + 0.04), at(b + 0.008, t * L - 0.04), at(a - 0.008, t * L - 0.04)].reverse(), PLANK, 0.235, r, true);
      for (let i = 0; i < k; i++) { const p = (-0.95 + 1.9 * i / k) * L, q = (-0.95 + 1.9 * (i + 1) / k) * L; wd.stone([at(a, q + 0.004), at(b, q + 0.004), at(b, p - 0.004), at(a, p - 0.004)].reverse(), 0.17, 0.215, r, true); }
    }
    wd.drape(arch); wd.build(course);
  }

  // The turf: flat, except that every hill cuts it into thin strips that rise and fall, shaded in a few flat steps.
  function turfGeo(flatGeo, c) {
    const p = flatGeo.getAttribute('position'), ix = flatGeo.getIndex(), polys = [];
    for (let i = 0; i < ix.count; i += 3) polys.push([0, 1, 2].map((k) => { const v = ix.getX(i + k); return [p.getX(v), -p.getY(v)]; }));
    flatGeo.dispose();
    let list = polys.map((poly) => ({ poly, tone: 1 }));
    for (const r of c.hills) {
      const cx = X(r.x), cz = Z(r.y), w = r.w / S, t = (q) => ((q[0] - cx) * r.ux + (q[1] - cz) * r.uy) / w, n = 36, out = [];
      const clip = (poly, lim, sign) => cut(poly, t, lim, sign);
      for (const it of list) {
        const ts = it.poly.map(t);
        if (Math.max(...ts) <= -1 || Math.min(...ts) >= 1) { out.push(it); continue; }
        const lo = clip(it.poly, -1, -1), hi = clip(it.poly, 1, 1);
        if (lo.length > 2) out.push({ poly: lo, tone: it.tone }); if (hi.length > 2) out.push({ poly: hi, tone: it.tone });
        for (let k = 0; k < n; k++) {
          const a = -1 + 2 * k / n, b = a + 2 / n;
          if (Math.max(...ts) <= a || Math.min(...ts) >= b) continue;
          const q = clip(clip(it.poly, a, 1), b, -1), mid = (a + b) / 2, up = -Math.sin(mid * Math.PI); // + climbing
          if (q.length > 2) out.push({ poly: q, tone: up > 0.85 ? 0.78 : up > 0.35 ? 0.87 : up > -0.35 ? (Math.abs(mid) < 0.5 ? 1.13 : 1) : 1.06 });
        }
      }
      list = out;
    }
    if (c.moat) { // no turf where the water is
      const m = c.moat, t = (q) => ((q[0] - X(m.x)) * m.ux + (q[1] - Z(m.y)) * m.uy) / (m.w / S);
      list = list.flatMap(({ poly, tone }) => [-1, 1].map((sd) => ({ poly: cut(poly, t, sd, sd), tone })).filter((it) => it.poly.length > 2));
    }
    const pos = [], uv = [], col = [];
    for (const { poly, tone } of list) for (let i = 1; i < poly.length - 1; i++) for (const [x, z] of [poly[0], poly[i], poly[i + 1]]) { pos.push(x, up3(x, z), z); uv.push(x, -z); col.push(tone, tone, tone); }
    return geoOf(pos, uv, col);
  }

  // A tunnel: a stone arch front and back, stone sides and a grassy top. The ball goes in one end and out of the other.
  const TUNNEL_H = 0.66, darkMat = flat('#33301f', { side: THREE.DoubleSide });
  function buildTunnel(t, r, c) {
    const g = new THREE.Group(), L = t.long / S, w = t.wide / S + EDGE_W + 0.07, R = 0.31, RR = 0.47, H = TUNNEL_H, thick = 0.15, st = stonework();
    g.position.set(X(t.x), 0, Z(t.y)); g.rotation.y = -t.a; course.add(g);
    for (const z0 of [L / 2, -L / 2 + thick]) {
      const z1 = z0 - thick;
      for (let i = 0; i < 9; i++) { // the arch
        const a = Math.PI * (1 - i / 9) - 0.012, b = Math.PI * (1 - (i + 1) / 9) + 0.012, o = (q, d) => [Math.cos(q) * d, Math.sin(q) * d];
        const big = i === 4 ? RR + 0.05 : RR; // the keystone
        st.block([o(a, R), o(a, big), o(b, big), o(b, R)].reverse(), z0 + 0.02, z1 - 0.02, r);
      }
      const rows = [GROUND, 0.03, 0.18, 0.33, 0.47, H];
      for (let k = 0; k < rows.length - 1; k++) {
        const y0 = rows[k] + 0.006, y1 = rows[k + 1] - 0.006, edge = (y) => (y < RR ? Math.sqrt(RR * RR - Math.max(0, y) ** 2) + 0.012 : 0);
        for (const sd of [-1, 1]) {
          const n = Math.max(2, Math.round((w - edge(y0)) / 0.26)), cut = (y, i) => { const e = edge(y); return e + (w - e) * i / n; };
          for (let i = 0; i < n; i++) {
            const j = i && i < n ? (k % 2 ? 0.05 : -0.04) : 0, j2 = i + 1 < n ? (k % 2 ? 0.05 : -0.04) : 0;
            const q = [[cut(y0, i) + j + 0.006, y0], [cut(y0, i + 1) + j2 - 0.006, y0], [cut(y1, i + 1) + j2 - 0.006, y1], [cut(y1, i) + j + 0.006, y1]].map(([x, y]) => [x * sd, y]);
            st.block(sd > 0 ? q : q.reverse(), z0, z1, r);
          }
        }
      }
      // flat coping stones along the top
      for (let i = 0, n = Math.round(w * 2 / 0.3); i < n; i++) st.block([[-w - 0.03 + (2 * w + 0.06) * i / n + 0.006, H], [-w - 0.03 + (2 * w + 0.06) * (i + 1) / n - 0.006, H], [-w - 0.03 + (2 * w + 0.06) * (i + 1) / n - 0.006, H + 0.085], [-w - 0.03 + (2 * w + 0.06) * i / n + 0.006, H + 0.085]], z0 + 0.03, z1 - 0.03, r);
    }
    st.build(g);
    const z = L / 2 - 0.05, flatQ = (a, b, c2, d) => [a, b, c2, a, c2, d].flat();
    add(geoOf(flatQ([-w, H, z], [w, H, z], [w, H, -z], [-w, H, -z]), [0, 0, 2 * w, 0, 2 * w, L, 0, 0, 2 * w, L, 0, L]), roughMat, 0, 0, 0, g);
    add(geoOf([...flatQ([-w, GROUND, z], [-w, H, z], [-w, H, -z], [-w, GROUND, -z]), ...flatQ([w, GROUND, z], [w, H, z], [w, H, -z], [w, GROUND, -z])]), flat('#8d806a', { side: THREE.DoubleSide }), 0, 0, 0, g);
    add(new THREE.CylinderGeometry(R + 0.01, R + 0.01, L - 0.1, 20, 1, true), darkMat, 0, 0, 0, g).rotation.x = Math.PI / 2;
    add(geoOf(flatQ([-R, 0.01, L / 2 - 0.1], [R, 0.01, L / 2 - 0.1], [R, 0.01, -L / 2 + 0.1], [-R, 0.01, -L / 2 + 0.1])), darkMat, 0, 0, 0, g);
    // its shadow on the turf in front
    const ww = t.wide / S;
    add(geoOf(flatQ([-ww, 0.007, L / 2], [ww, 0.007, L / 2], [ww, 0.007, L / 2 + 0.24], [-ww + 0.2, 0.007, L / 2 + 0.24])), shadeMat, 0, 0, 0, g);
    for (let i = 0; i < 5; i++) { // a few plants on top
      const kind = c.plants[[1, 0, 2, 0, 1][i]], m = add(plantGeo[kind], plantMat, 0, H + 0.2, 0, course), k = -0.75 + i * 0.37, q = (i % 2 ? 0.2 : -0.15) * L;
      m.position.x = X(t.x) + Math.cos(t.a) * k * w - Math.sin(t.a) * q; m.position.z = Z(t.y) + Math.sin(t.a) * k * w + Math.cos(t.a) * q; m.scale.set(0.5, 0.5, 1); plants.push(m);
    }
  }

  // ---------- A hole: turf with a real cup cut in it, stone edge, rough ground, and maybe a wall across ----------
  const course = new THREE.Group(); scene.add(course);
  function setCourse(c) {
    if (made === c) return;
    made = c;
    for (const m of [...course.children]) { course.remove(m); m.traverse((o) => { if (o.geometry && !plantShapes.includes(o.geometry)) o.geometry.dispose(); }); }
    setScene(c.scene || 'cliffs'); plants = []; roughMat.map = c.sand ? sandy : grassy;
    const r = dice(1234), P = c.outline.map((p) => [X(p.x), Z(p.y)]), n = P.length;
    let area = 0;
    P.forEach((p, i) => { const q = P[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; });
    if (area < 0) P.reverse(); // always clockwise seen from above
    const N = P.map((_, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return [dz / L, -dx / L]; });
    const off = (i, d) => [P[i][0] + N[i][0] * d, P[i][1] + N[i][1] * d];

    const shape = new THREE.Shape(), cup = new THREE.Shape(), hx = X(c.hole.x), hz = Z(c.hole.y);
    P.forEach((_, i) => { const [x, z] = off(i, 0.05); if (i) shape.lineTo(x, -z); else shape.moveTo(x, -z); });
    for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, x = hx + Math.cos(a) * CUP_R, y = -hz + Math.sin(a) * CUP_R; if (i) cup.lineTo(x, y); else cup.moveTo(x, y); }
    shape.holes.push(cup);
    add(turfGeo(new THREE.ShapeGeometry(shape), c), turfMat, 0, 0, 0, course);

    const inMoat = ([x, z], more) => !!c.moat && Math.abs((x - X(c.moat.x)) * c.moat.ux + (z - Z(c.moat.y)) * c.moat.uy) < c.moat.w / S + more;
    // Flat bands following the edge: the wall's shadow on the turf, then rough grass and its ink line outside.
    const band = (d0, d1, y, mat) => {
      const pos = [], uv = [];
      for (let i = 0; i < n; i++) {
        if (inMoat(off(i, 0), 0.03)) continue;
        const j = (i + 1) % n, q = [off(i, d0(i)), off(j, d0(j)), off(j, d1(j)), off(i, d1(i))];
        for (const k of [0, 1, 2, 0, 2, 3]) { const [x, z] = q[k]; pos.push(x, y + up3(x, z), z); uv.push(x, z); }
      }
      add(geoOf(pos, uv), mat, 0, 0, 0, course);
    };
    const facing = (i) => Math.max(0, (N[i][0] * SUN[0] + N[i][1] * SUN[2]) / 0.784);
    band(() => 0.02, (i) => -(0.035 + 0.15 * facing(i)), 0.004, shadeMat);
    // Rough ground all round: overlapping discs along the edge make one clean shape, with an ink line round it.
    {
      const pos = [], uv = [], ink2 = [], disc = (cx, cz, R, y, a, u, level) => {
        const rings = c.hills.length ? 5 : 1, m = 26, q = (k, i) => { const t = (i % m) / m * Math.PI * 2, d = R * k / rings, x = cx + Math.cos(t) * d, z = cz + Math.sin(t) * d; return [x, y + (level ? 0 : up3(x, z)), z]; };
        for (let k = 0; k < rings; k++) for (let i = 0; i < m; i++) for (const p of k ? [q(k, i), q(k + 1, i), q(k + 1, i + 1), q(k, i), q(k + 1, i + 1), q(k, i + 1)] : [q(0, 0), q(1, i), q(1, i + 1)]) { a.push(...p); if (u) u.push(p[0], p[2]); }
      };
      for (let i = 0; i < n; i += 5) {
        const [x, z] = off(i, 0.1), R = 1.0 + 0.16 * Math.sin(i * 0.31) + 0.09 * Math.sin(i * 0.83 + 2);
        disc(x, z, R, GROUND, pos, uv); disc(x, z, R + 0.03, GROUND - 0.042, ink2, null, true);
        if (z > -0.4) { disc(x, z, R * 3.2, GROUND - 0.012, pos, uv, true); } // plenty of level ground round the tee, where the camera stands
      }
      add(geoOf(pos, uv), roughMat, 0, 0, 0, course); add(geoOf(ink2), flat(INK, { side: THREE.DoubleSide }), 0, 0, 0, course);
    }

    // The stone edge: two courses and a cap that overhangs a little.
    const cum = [0];
    for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const total = cum[n];
    const along = (s, d) => {
      s = ((s % total) + total) % total;
      let i = Math.min(n - 1, Math.floor(s / total * n)); while (cum[i] > s) i--; while (cum[i + 1] < s) i++;
      const t = (s - cum[i]) / (cum[i + 1] - cum[i]), a = off(i, d), b = off((i + 1) % n, d);
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    };
    const S1 = stonework(), gap = 0.007;
    const row = (d0, d1, y0, y1, size, cap) => {
      const lens = []; let sum = 0;
      while (sum < total) { const l = size * (0.7 + r() * 0.7); lens.push(l); sum += l; }
      let s = 0;
      for (const l0 of lens) {
        const l = l0 * total / sum, j = () => (r() - 0.5) * 0.02;
        if (!inMoat(along(s + l / 2, 0), 0.1)) S1.stone([along(s + gap, d0 + j()), along(s + l - gap, d0 + j()), along(s + l - gap, d1 + j()), along(s + gap, d1 + j())], y0, y1 + j() * 0.6, r, cap);
        s += l;
      }
    };
    row(0.01, EDGE_W, GROUND, -0.01, 0.34);
    row(0, EDGE_W, 0, 0.085, 0.27);
    row(0.005, EDGE_W, 0.095, 0.165, 0.3);
    row(-0.02, EDGE_W + 0.02, 0.175, 0.24, 0.27, true);

    for (const w of c.walls || []) { // crazy golf: the same stones, three courses high, straight across
      const x0 = X(w.x), x1 = X(w.x + w.w), z0 = Z(w.y), z1 = Z(w.y + w.h);
      for (const [y0, y1, d, size, cap] of [[0, 0.11, 0, 0.33], [0.12, 0.225, 0, 0.29], [0.235, 0.335, 0, 0.34], [0.345, 0.415, 0.025, 0.36, true]]) {
        const k = Math.max(3, Math.round((x1 - x0) / size)), cuts = Array.from({ length: k + 1 }, (_, i) => x0 - d + (x1 - x0 + 2 * d) * (i + (i && i < k ? (r() - 0.5) * 0.5 : 0)) / k);
        for (let i = 0; i < k; i++) {
          const j = () => (r() - 0.5) * 0.02;
          S1.stone([[cuts[i] + gap, z0 - d + j()], [cuts[i + 1] - gap, z0 - d + j()], [cuts[i + 1] - gap, z1 + d + j()], [cuts[i] + gap, z1 + d + j()]].reverse(), y0, y1, r, cap);
        }
      }
      // its shadow falls towards you and to the right
      const sx = 0.2, sz = 0.16, y = 0.006;
      add(geoOf([[x0, z1], [x0 + sx, z1 + sz], [x1 + sx, z1 + sz], [x0, z1], [x1 + sx, z1 + sz], [x1, z1], [x1, z0], [x1, z1], [x1 + sx, z1 + sz], [x1, z0], [x1 + sx, z1 + sz], [x1 + sx, z0 + sz]].flatMap(([x, z]) => [x, y, z])), shadeMat, 0, 0, 0, course);
    }
    if (c.hills.length) S1.drape();
    for (const b of c.rocks || []) { // boulders on the turf, each with its shadow
      const x = X(b.x), z = Z(b.y), R = b.r / S, pos = [], m = 20, q = (i) => { const a = i / m * Math.PI * 2; return [x + R * 0.42 + Math.cos(a) * R * 1.2, 0.007, z + R * 0.34 + Math.sin(a) * R]; };
      for (let i = 0; i < m; i++) pos.push(x + R * 0.42, 0.007, z + R * 0.34, ...q(i), ...q(i + 1));
      add(geoOf(pos), flat('#667f3d', { side: THREE.DoubleSide }), 0, 0, 0, course);
      S1.boulder(x, z, R, R * 1.15, r);
    }
    S1.build(course);
    if (c.moat) buildMoat(c.moat, r);
    if (c.tunnel) buildTunnel(c.tunnel, r, c);
    const T = c.tunnel, inTunnel = ([x, z]) => { if (!T) return false; const dx = x - X(T.x), dz = z - Z(T.y); return Math.abs(dx * Math.sin(T.a) - dz * Math.cos(T.a)) < T.long / S / 2 + 0.2 && Math.hypot(dx, dz) < 1.8; };

    // Plants: never on the near side, where they would stand between you and the ball.
    const plant = (kind, [x, z]) => {
      const size = PLANT_SIZE[kind] * (0.85 + r() * 0.35), m = add(plantGeo[kind], plantMat, x, GROUND + 0.375 * size - 0.01 + up3(x, z), z, course);
      m.scale.set(r() < 0.5 ? -size : size, size, 1);
      plants.push(m);
    };
    const clearOf = ([x, z]) => P.every((p) => Math.hypot(p[0] - x, p[1] - z) > EDGE_W + 0.1);
    for (let s = 0.2, k = 0; s < total; s += 0.26 + r() * 0.34, k++) {
      const i = Math.min(n - 1, Math.floor(s / total * n)), kind = c.plants[k % c.plants.length], at = off(i, EDGE_W + 0.12 + Math.abs(N[i][0]) * PLANT_SIZE[kind] * 0.4 + r() * 0.08); // (clear of the stones beside the green)
      if (N[i][1] > 0.35 || !clearOf(at) || inTunnel(at) || inMoat(at, 0.16)) continue;
      plant(kind, at);
      if (k % 3 === 1) { // and a few further out, across the rough
        const out = off(i, EDGE_W + 0.75 + r() * 0.3);
        if (P.every((p) => Math.hypot(p[0] - out[0], p[1] - out[1]) > EDGE_W + 0.6) && !inMoat(out, 0.25)) plant(c.plants[(k * 2 + 1) % c.plants.length], out);
      }
    }
  }

  // ---------- The cup, its landing zone and the flag ----------
  const holeGrp = new THREE.Group(); scene.add(holeGrp);
  const zone = lay(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), 0.008, holeGrp);
  function setZone(r) { // a pale dashed ring round the cup: stop anywhere in it and the ball drops
    if (zone.userData.r === r) return;
    zone.userData.r = r;
    if (zone.material.map) zone.material.map.dispose();
    zone.material.map = tex(256, 256, (g) => {
      g.beginPath(); g.arc(128, 128, 120, 0, 7); g.fillStyle = 'rgba(238,226,150,.42)'; g.fill();
      g.setLineDash([26, 21.5]); g.lineWidth = 7; g.strokeStyle = PAPER; g.beginPath(); g.arc(128, 128, 121, 0, 7); g.stroke();
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(128, 128, (CUP_R + 0.012) / r * 128, 0, 7); g.fill(); // clear of the cup itself
    });
    zone.material.needsUpdate = true;
  }
  // A real sunken cup: a white liner at the lip, then earth falling into shadow, darkest on the sun's side.
  const cupTex = tex(512, 128, (g, w, hh) => {
    const sunAt = Math.atan2(SUN[0], SUN[2]) / (Math.PI * 2) * w; // cylinder: u = 0 faces +z, turning to +x
    const bands = ['#8c7650', '#6c5a3d', '#4b3f2d', '#2f281e', INK];
    for (let x = 0; x < w; x++) {
      const k = 0.5 + 0.5 * Math.cos((x - sunAt) / w * Math.PI * 2); // 1 on the shaded side
      let y = 0; const step = (1 - 0.6 * k) * 13;
      for (const b of bands) { g.fillStyle = b; g.fillRect(x, y, 1, hh); y += step; }
      g.fillStyle = k > 0.62 ? '#cfc6b0' : '#fffaf0'; g.fillRect(x, 0, 1, 14);
      g.fillStyle = INK; g.fillRect(x, 13, 1, 4);
    }
  });
  add(new THREE.CylinderGeometry(CUP_R, CUP_R * 0.96, CUP_DEPTH, 48, 1, true), new THREE.MeshBasicMaterial({ map: cupTex, side: THREE.BackSide }), 0, -CUP_DEPTH / 2, 0, holeGrp);
  lay(new THREE.CircleGeometry(CUP_R, 40), ink, -CUP_DEPTH, holeGrp);
  lay(new THREE.RingGeometry(CUP_R - 0.002, CUP_R + 0.016, 48), ink, 0.012, holeGrp);
  // the turf dips a little towards the cup: shade on the sun's side, a bright lip opposite
  const lipAt = Math.atan2(SUN[2], -SUN[0]); // direction away from the sun, in the flat ring's own plane
  lay(new THREE.RingGeometry(CUP_R + 0.016, CUP_R + 0.046, 40, 1, lipAt - 1.25, 2.5), flat('#c3d08b'), 0.0115, holeGrp);
  lay(new THREE.RingGeometry(CUP_R + 0.016, CUP_R + 0.05, 40, 1, lipAt + Math.PI - 1.3, 2.6), flat('#667f3d'), 0.0115, holeGrp);

  const flag = new THREE.Group(); holeGrp.add(flag);
  const OCHRE = '#e8b23a';
  [[-0.3, 0.22, PAPER], [0.22, 0.34, INK], [0.34, 0.5, OCHRE], [0.5, 0.62, INK], [0.62, 1.04, PAPER]].forEach(([y0, y1, c]) => add(new THREE.CylinderGeometry(0.021, 0.021, y1 - y0, 10), flat(c), 0, (y0 + y1) / 2, 0, flag));
  add(new THREE.CylinderGeometry(0.034, 0.034, 1.37, 10), inkHull, 0, 0.38, 0, flag);
  add(new THREE.SphereGeometry(0.036, 12, 8), ink, 0, 1.07, 0, flag);
  // The flag says which hole it is: a big number, or "Practice". Ochre with a dark edge and dark letters, so it
  // stands out by shade, not just colour.
  await document.fonts?.load('700 100px "Balsamiq Sans"').catch(() => {});
  const FLAG_W = 0.6, FLAG_H = 0.4;
  const cloth = add(new THREE.PlaneGeometry(FLAG_W, FLAG_H, 12, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 0, 0.83, 0, flag);
  { const p = cloth.geometry.getAttribute('position'); for (let i = 0; i < p.count; i++) { const u = p.getX(i) / FLAG_W + 0.5; p.setY(i, p.getY(i) + 0.02 * Math.sin(u * Math.PI * 2)); } }
  let flagText = null, flagWide = 1, flagSide = 1;
  function setFlag(text) {
    if (text === flagText) return;
    flagText = text; flagWide = text.length > 2 ? 1.5 : 1;
    if (cloth.material.map) cloth.material.map.dispose();
    cloth.material.map = tex(Math.round(300 * flagWide), 200, (g, w, hh) => {
      g.fillStyle = OCHRE; g.fillRect(0, 0, w, hh);
      g.fillStyle = 'rgba(120,70,0,.2)'; g.fillRect(w * 0.62, 0, w * 0.2, hh); // a fold in the cloth
      g.strokeStyle = INK; g.lineWidth = 14; g.strokeRect(0, 0, w, hh);
      g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 ${text.length > 2 ? 100 : 176}px "Balsamiq Sans", sans-serif`;
      g.fillText(text, w / 2, hh / 2 + 9);
    });
    cloth.material.needsUpdate = true;
  }
  setFlag('');
  // The pole's shadow across the turf, away from the sun.
  const poleShade = add(geoOf((() => {
    const L = 0.92, dx = -SUN[0] / 0.784, dz = -SUN[2] / 0.784, w = 0.018, a = CUP_R + 0.05, P = (d, s) => [dx * d - dz * s, 0.0118, dz * d + dx * s];
    return [P(a, -w), P(a, w), P(L, w), P(a, -w), P(L, w), P(L, -w)].flat();
  })()), shadeMat, 0, 0, 0, holeGrp);
  let hole = { x: 150, y: 100 }, flagUp = 0, flagGoal = 0;
  function setHole(p, tolPx) {
    hole = p;
    holeGrp.position.set(X(p.x), upAt(p), Z(p.y));
    setZone(Math.max(tolPx, 27) / S);
    flagUp = flagGoal = 0;
  }

  // ---------- The aim line: ink dashes that follow the curve, and a ring at the tip ----------
  const dashMat = flat(INK, { transparent: true });
  const dashGeo = new THREE.CapsuleGeometry(0.02, 0.085, 3, 8);
  const dashes = Array.from({ length: 120 }, () => { const m = lay(dashGeo, dashMat, 0.02); m.rotation.order = 'YXZ'; m.scale.z = 0.3; m.visible = false; return m; });
  const tip = new THREE.Group(); tip.visible = false; scene.add(tip);
  // (seen through the top of a hill or a tunnel, so you always know where the ball will get to)
  [[0.15, INK], [0.12, PAPER], [0.05, '#b9543b']].forEach(([r, c], i) => { lay(new THREE.CircleGeometry(r, 32), flat(c, { depthTest: false, transparent: true }), 0.028 + i * 0.004, tip).renderOrder = 4 + i; });
  // `at(d)` gives the point d units along the putt; the line is L long. `live` is your aah growing it;
  // otherwise it is the faint guide.
  function setAim(at, L, live) {
    dashMat.opacity = live ? 1 : 0.55;
    dashes.forEach((m, i) => {
      const s = 24 + i * 17;
      m.visible = s < L - (live ? 12 : 0);
      if (!m.visible) return;
      const a = at(s - 4), b = at(s + 4), p = at(s);
      m.position.set(X(p.x), 0.02 + upAt(p), Z(p.y));
      m.rotation.y = Math.atan2(a.x - b.x, a.y - b.y);
      m.rotation.x = -Math.PI / 2 + Math.atan2(upAt(b) - upAt(a), 8 / S);
    });
    const b = at(L);
    tip.visible = live && L > 8;
    tip.position.set(X(b.x), upAt(b), Z(b.y));
    // By the hole it lies on the green, so the flagpole stands through it.
    const seeThrough = Math.hypot(b.x - hole.x, b.y - hole.y) > 45;
    for (const m of tip.children) m.material.depthTest = !seeThrough;
    if (tip.visible) { const p = at(L - 6), q = at(L + 6), dx = (q.x - p.x) / S, dz = (q.y - p.y) / S; tip.rotation.set((upAt(q) - upAt(p)) * dz / (dx * dx + dz * dz + 1e-6), 0, -(upAt(q) - upAt(p)) * dx / (dx * dx + dz * dz + 1e-6)); const down = upAt(q) < upAt(p) ? 0.2 : 1; tip.rotation.x *= -down; tip.rotation.z *= -down; if (down < 1) tip.position.y += 0.05; } // (past the top of a hill it stays nearly level, so you can still see it)
  }
  function hideAim() { dashes.forEach((m) => { m.visible = false; }); tip.visible = false; }

  // ---------- The ball ----------
  const ballGrp = new THREE.Group(); scene.add(ballGrp);
  const ballMesh = add(new THREE.SphereGeometry(BALL_R, 24, 18), new THREE.MeshBasicMaterial({ map: tex(256, 128, (g) => {
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#c9c2b0';
    for (let r = 1; r < 8; r++) { const n = Math.round(14 * Math.sin(r / 8 * Math.PI)) + 2; for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse((i + (r % 2) / 2) * 256 / n, r * 16, 3 / Math.sin(r / 8 * Math.PI), 3, 0, 0, 7); g.fill(); } }
  }) }), 0, BALL_R, 0, ballGrp);
  const ballInk = add(new THREE.SphereGeometry(BALL_R * 1.13, 24, 18), inkHull, 0, BALL_R, 0, ballGrp);
  // Light and shade that stay put while the ball turns: a stepped crescent on the side away from the sun.
  const crescent = add(new THREE.SphereGeometry(BALL_R * 1.006, 64, 48), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }), 0, BALL_R, 0, ballGrp);
  {
    const g = crescent.geometry, p = g.getAttribute('position'), c = [];
    for (let i = 0; i < p.count; i++) {
      const d = (p.getX(i) * (SUN[0] - 0.1) + p.getY(i) * SUN[1] + p.getZ(i) * (SUN[2] + 0.75)) / (BALL_R * 0.99);
      c.push(0.24, 0.2, 0.16, d < -0.42 ? 0.5 : d < 0.02 ? 0.26 : 0);
    }
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c), 4));
  }
  const ballShade = lay(new THREE.CircleGeometry(BALL_R * 1.25, 28), flat('#1f2a0c', { transparent: true, opacity: 0.36, depthWrite: false }), 0.014, ballGrp);
  ballShade.position.x = 0.06; ballShade.position.z = 0.035; ballShade.scale.set(1.15, 0.85, 1);
  let ball = { x: 150, y: TEE };
  const axis = new THREE.Vector3(), turn = new THREE.Quaternion();
  // `sink` 0..1 lowers the ball into the cup.
  function setBall(p, sink = 0) {
    const dx = (p.x - ball.x) / S, dz = (p.y - ball.y) / S, L = Math.hypot(dx, dz);
    if (L > 1e-5 && L < 1) { axis.set(dz / L, 0, -dx / L); turn.setFromAxisAngle(axis, L / BALL_R); ballMesh.quaternion.premultiply(turn); }
    ball = { ...p };
    ballGrp.position.set(X(p.x), upAt(p), Z(p.y));
    ballMesh.position.y = ballInk.position.y = crescent.position.y = BALL_R - sink * (CUP_DEPTH + BALL_R);
    // no shadow over the cup (it would seem to float)
    ballShade.visible = sink === 0 && Math.hypot(p.x - hole.x, p.y - hole.y) > 27;
    ballGrp.visible = sink < 1;
  }

  // ---------- "Your turn": a ring pulses out from the ball. And a knock mark where it hits the stones ----------
  const ring = lay(new THREE.RingGeometry(0.86, 1, 48), flat(PAPER, { transparent: true, depthWrite: false }), 0.016, ballGrp);
  const ringInk = lay(new THREE.RingGeometry(0.82, 1.04, 48), flat(INK, { transparent: true, depthWrite: false }), 0.015, ballGrp);
  ring.renderOrder = 2; ringInk.renderOrder = 1;
  let isReady = false, knockAt = -1e9;
  const knock = add(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, map: tex(128, 128, (g) => {
    g.translate(64, 64); g.beginPath();
    for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, r = i % 2 ? 27 : 56 - (i % 3) * 6; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#f2c14a'; g.fill(); g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke();
  }) }));
  knock.visible = false; knock.renderOrder = 3;
  function hit(p) { knock.position.set(X(p.x), 0.2 + upAt(p), Z(p.y)); knockAt = performance.now(); }

  // ---------- Camera: behind the ball, looking along the shot; it follows with a gentle lag ----------
  // So a putt rolls away and gets smaller, then the camera catches up; after a wall it swings round.
  // On a long hole it looks along the next stretch only, and the rest runs on up the tall screen.
  const REACH = 3.8;
  let ground = 0; // the height of the hill the ball is on
  let settle = false; // a new hole: find the right distance at once, not gradually
  let lift = 0, wantLift = 0; // climbs higher when stones stand between the camera and the ball
  let heading = 0, wantHeading = 0, reach = 3, wantReach = 3, fx = X(150), fz = Z(TEE);
  const angleTo = (a, b) => Math.atan2(b.x - a.x, a.y - b.y); // 0 = straight up the green, + = right
  // Look from the ball towards one or two places, keeping them all in the picture.
  function lookTowards(targets, snap = false) {
    const as = targets.map((t) => angleTo(ball, t));
    wantHeading = as.reduce((s, a) => s + a, 0) / as.length;
    wantReach = Math.min(REACH, Math.max(...targets.map((t) => Math.hypot(t.x - ball.x, t.y - ball.y) / S)));
    let room = 0;
    const T = made && made.tunnel, clear = (x, y) => onGreen(made.outline, { x, y }, 0) && !made.walls?.some((w) => x > w.x && x < w.x + w.w && y > w.y && y < w.y + w.h) && !(T && Math.hypot(x - T.x, y - T.y) < T.long / 2 + 8);
    while (made && room < 100 && clear(ball.x - Math.sin(wantHeading) * room, ball.y + Math.cos(wantHeading) * room)) room += 5;
    wantLift = clamp((85 - room) / 50, 0, 1);
    if (T) { const dx = ball.x - T.x, dy = ball.y - T.y, d = dx * Math.sin(T.a) - dy * Math.cos(T.a); if (d > -T.long / 2 && d < T.long / 2 + 130) wantLift = 1; } // just out of the tunnel: look over it
    if (snap) { lift = wantLift; heading = wantHeading; reach = wantReach; fx = X(ball.x); fz = Z(ball.y); pull = 0; settle = true; }
  }
  // While rolling, the camera also draws closer as the ball nears its target.
  function setReach(p) { wantReach = Math.min(REACH, Math.hypot(p.x - ball.x, p.y - ball.y) / S); }

  const backs = stage.querySelector('.golf-back');
  // Three views of the coast, a sharp and a soft copy of each (the first is in the page already).
  for (const name of ['bay', 'dunes']) backs.insertAdjacentHTML('beforeend', `<img src="media/golf-${name}.webp" data-scene="${name}" alt="" hidden><img class="soft" src="media/golf-${name}-soft.jpg" data-scene="${name}" alt="" hidden>`);
  const setScene = (name) => { for (const i of backs.children) i.hidden = (i.dataset.scene || 'cliffs') !== name; };
  function placeCamera(dt) {
    const k = (tau) => 1 - Math.exp(-dt / tau);
    fx += (X(ball.x) - fx) * k(0.45); fz += (Z(ball.y) - fz) * k(0.45);
    const turnBy = Math.atan2(Math.sin(wantHeading - heading), Math.cos(wantHeading - heading));
    heading += turnBy * (calm ? 1 : k(0.5));
    reach += (wantReach - reach) * k(0.8);
    lift += (wantLift - lift) * k(0.7);
    ground += (upAt(ball) - ground) * k(0.5);
    const sx = Math.sin(heading), cz = -Math.cos(heading);
    // A tall screen has room to look down on the green; a short one looks along it from further back.
    const tall = clamp((H0 / unit - 600) / 320, 0, 1);
    const back = 2.05 + pull + away + 0.2 * reach - 0.75 * lift + 0.5 * (1 - tall) * Math.min(1, reach / 3), up = 1.3 + 0.3 * (pull + away) + (0.24 + 0.12 * tall) * reach + 0.75 * lift, ahead = 0.55 + 0.42 * reach;
    camera.position.set(fx - sx * back, up + ground, fz - cz * back);
    camera.lookAt(fx + sx * ahead, clamp(camera.aspect - 0.75, 0, 0.3) * 0.7 + ground, fz + cz * ahead);
    flag.rotation.y = -heading; // the flag and plants always show their faces
    for (const m of plants) m.rotation.y = -heading;
    // The far-off picture slides a little the other way, like a real view does.
    backs.style.transform = `translate3d(${(-clamp(heading / 0.9, -1, 1) * 11).toFixed(2)}%,0,0)`;
  }

  // Near the right-hand edge the flag flies the other way, and close up a wide one shrinks to fit. It always stays
  // at the top of its pole: if it would be off the screen, the camera moves back instead (fitFlag).
  const flagW = () => FLAG_W * flagWide;
  let far = 1;
  const flagAt = (dx, y) => axis.set(X(hole.x) + dx * far * Math.cos(heading), y * far + upAt(hole), Z(hole.y) + dx * far * Math.sin(heading)).project(camera);
  function placeFlag() {
    far = clamp(Math.hypot(camera.position.x - X(hole.x), camera.position.z - Z(hole.y)) / 5.2, 1, 1.7); // far off, a bigger flag, so the number can still be read
    flag.scale.setScalar(far);
    const pole = flagAt(0, 0.8).x, wide = flagAt(flagW() + 0.03, 0.8).x - pole;
    if (pole > 0.45) flagSide = -1; else if (pole < 0.35) flagSide = 1;
    const fit = clamp((flagSide > 0 ? 0.97 - pole : pole + 0.97) / wide, 0.4, 1);
    cloth.scale.set(flagWide * fit, fit, 1);
    cloth.position.x = flagSide * (flagW() * fit / 2 + 0.015);
    cloth.position.y = 1.03 - FLAG_H * fit / 2;
  }
  let away = 0; // further back still, to take in more of the coast (the demo)
  let pull = 0; // how much further back the camera has gone to get the whole flag in
  function fitFlag(dt) {
    const p = flagAt(0, 1.13), ahead = p.z < 1 && Math.abs(p.x) < 1.1;
    const lim = p.x < -0.3 ? 1 - 170 * unit / H0 : 0.97; // (the ✕ is at the top left)
    const off = ahead && flagGoal === 0 ? p.y - lim : -0.1;
    if (off > 0 || off < -0.06) pull = clamp(pull + clamp(off, -0.25, 0.6) * 7 * dt, 0, 6);
  }

  // The hole fills the whole phone screen, with the face and timer over the foot of it: lift the view, so the
  // ball always sits clear of them and of the speech bubble.
  let barTop = 0, shift = -1;
  const BUBBLE = 112; // the bubble, its tail and the ball's ring (in px at the usual text size; `unit` scales it)
  function liftView(dt, snap) {
    if (!H0) return;
    const y = (1 - axis.set(fx, ground, fz).project(camera).y) / 2 * H0 + Math.max(0, shift);
    const want = Math.max((H0 - barTop) * 0.55, y - (barTop - BUBBLE * unit));
    shift = shift < 0 || snap ? want : shift + (want - shift) * (1 - Math.exp(-dt / 0.5));
    camera.setViewOffset(W0, H0, 0, shift, W0, H0);
  }

  function resize() {
    const w = canvas.clientWidth, hh = canvas.clientHeight;
    if (!w || !hh || (w === W0 && hh === H0)) return;
    W0 = w; H0 = hh; unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    renderer.setSize(w, hh, false);
    camera.aspect = w / hh;
    // Narrow (portrait) screens need a wider lens to keep the hole in the picture.
    camera.fov = clamp(40 / Math.min(1, camera.aspect) ** 0.6, 40, 62);
    const low = stage.parentElement.querySelector('.golf-bar');
    barTop = low ? low.getBoundingClientRect().top - stage.getBoundingClientRect().top : hh;
    camera.updateProjectionMatrix();
  }

  let alive = true, last = performance.now();
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    resize();
    if (settle && H0) for (let i = 0; i < 80; i++) { placeCamera(0); camera.updateMatrixWorld(); liftView(0, true); placeFlag(); fitFlag(0.05); }
    settle = settle && !H0;
    placeCamera(dt);
    camera.updateMatrixWorld();
    liftView(dt);
    const r = (zone.userData.r || 0.3) * (calm ? 1 : 1.03 + 0.03 * Math.sin(now / 260));
    zone.scale.set(r, r, 1);
    const beat = calm ? 0.5 : (now % 1300) / 1300, rr = BALL_R * (1.5 + 1.1 * beat);
    ring.visible = ringInk.visible = isReady;
    ring.scale.set(rr, rr, 1); ringInk.scale.set(rr, rr, 1);
    ring.material.opacity = ringInk.material.opacity = 1 - beat * 0.9;
    const kn = (now - knockAt) / 320;
    knock.visible = kn >= 0 && kn < 1;
    if (knock.visible) { knock.quaternion.copy(camera.quaternion); const z = 0.6 + 0.5 * Math.sqrt(kn); knock.scale.set(z, z, 1); knock.material.opacity = kn < 0.6 ? 1 : (1 - kn) / 0.4; }
    placeFlag(); fitFlag(dt);
    flagUp += (flagGoal - flagUp) * (1 - Math.exp(-dt / 0.15));
    flag.position.y = flagUp * 1.4;
    flag.visible = flagUp < 0.97;
    poleShade.visible = flagUp < 0.3;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    setCourse, setHole, setAim, hideAim, setBall, lookTowards, setReach, hit,
    setFlag,
    setReady(on) { isReady = on; },
    liftFlag(up) { flagGoal = up ? 1 : 0; },
    setAway(d) { away = d; },
    // Play starts: the clifftop goes softly out of focus.
    focus(on) { stage.classList.toggle('in-play', on); },
    dispose() { alive = false; renderer.dispose(); renderer.forceContextLoss(); },
  };
}
