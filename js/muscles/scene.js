// The 3D face on muscles.html: a standard face model that copies the visitor's movements,
// with switchable layers (skin, muscles, landmark mesh, movement arrows) and muscle labels.
import { CANON_POINTS, CANON_TRIANGLES, CANON_UV } from '../engine/face-canon.js';
import { MUSCLES } from './muscle-map.js';
import { N, EYE_R, EYE_L } from './track.js';

const TEX_W = 1024, TEX_H = 1152;          // muscle texture; pixels are square on the face
const PX_PER_CM = 0.0517 * TEX_W;          // texture pixels per cm (from the model's uv layout)
export const ARROW_SCALE = 2.5;            // arrows are drawn this much longer than the movement

// Mirror partner of every point (person's right <-> left).
const SYM = (() => {
  const m = new Int16Array(N);
  for (let i = 0; i < N; i++) {
    let best = i, bd = 1e9;
    for (let j = 0; j < N; j++) {
      const d = (CANON_POINTS[j * 3] + CANON_POINTS[i * 3]) ** 2 + (CANON_POINTS[j * 3 + 1] - CANON_POINTS[i * 3 + 1]) ** 2
        + (CANON_POINTS[j * 3 + 2] - CANON_POINTS[i * 3 + 2]) ** 2;
      if (d < bd) { bd = d; best = j; }
    }
    m[i] = best;
  }
  return m;
})();

// The model's triangles minus those that close the eyes and the mouth, so they can open.
const LIPS_IN = [78, 191, 80, 81, 82, 13, 312, 311, 310, 415, 308, 324, 318, 402, 317, 14, 87, 178, 88, 95];
function openTriangles() {
  const holes = [new Set(EYE_R), new Set(EYE_L), new Set(LIPS_IN)];
  const keep = [];
  for (let t = 0; t < CANON_TRIANGLES.length; t += 3) {
    const tri = [CANON_TRIANGLES[t], CANON_TRIANGLES[t + 1], CANON_TRIANGLES[t + 2]];
    if (!holes.some((h) => tri.every((v) => h.has(v)))) keep.push(...tri);
  }
  return new Uint16Array(keep);
}

// Every muscle on each side it appears: { m, side: 'Right'|'Left'|null, path: [[idx...]...] }.
const PARTS = [];
for (const m of MUSCLES) {
  if (m.single) PARTS.push({ m, side: null, path: m.path });
  else {
    PARTS.push({ m, side: 'Right', path: m.path });
    PARTS.push({ m, side: 'Left', path: m.path.map((pt) => pt.map((i) => SYM[i])) });
  }
}

export function createFaceScene(THREE, canvas, overlay) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 400);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8a8378', 1.5));
  const key = new THREE.DirectionalLight('#fff7ec', 2.1);
  key.position.set(-18, 22, 40);
  const fill = new THREE.DirectionalLight('#dfe8ff', 0.7);
  fill.position.set(25, -5, 20);
  const rim = new THREE.DirectionalLight('#ffffff', 0.8);
  rim.position.set(0, 10, -30);
  scene.add(key, fill, rim);

  const head = new THREE.Group();      // turned by dragging
  const face = new THREE.Group();      // mirrored, so the face moves like a mirror image
  face.scale.x = -1;
  face.position.set(0, 0.6, -2.5);
  head.add(face);
  scene.add(head);

  // Face surface shared by skin, inside and muscle layers.
  const pos = new Float32Array(CANON_POINTS);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(CANON_UV, 2));
  geo.setIndex(new THREE.BufferAttribute(openTriangles(), 1));
  geo.computeVertexNormals();

  const skinMat = new THREE.MeshStandardMaterial({ color: '#cfe0f2', roughness: 0.82, metalness: 0,
    polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2, transparent: true, opacity: 1 });
  const skin = new THREE.Mesh(geo, skinMat);
  const inside = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#4a3533', roughness: 1, side: THREE.BackSide }));
  face.add(skin, inside);

  // Eyes: plain balls with a dark iris, sitting behind the eye openings.
  const eyeR = 1.25;
  const eyes = [EYE_R, EYE_L].map((ring) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(eyeR, 32, 20), new THREE.MeshStandardMaterial({ color: '#f6f3ec', roughness: 0.35 }));
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 12), new THREE.MeshStandardMaterial({ color: '#3a4049', roughness: 0.25 }));
    iris.scale.z = 0.2;
    face.add(ball, iris);
    return { ring, ball, iris };
  });

  // Dark inside of the mouth, seen when the lips part.
  const mouthIn = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ color: '#3b2a29', roughness: 1 }));
  mouthIn.scale.set(2.7, 1.7, 1.4);
  face.add(mouthIn);

  // Muscles: drawn into a texture laid over the face, so they stretch with the skin.
  const mCanvas = document.createElement('canvas');
  mCanvas.width = TEX_W; mCanvas.height = TEX_H;
  const mctx = mCanvas.getContext('2d');
  const mTex = new THREE.CanvasTexture(mCanvas);
  mTex.colorSpace = THREE.SRGBColorSpace;
  mTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const muscleMat = new THREE.MeshStandardMaterial({ map: mTex, transparent: true, roughness: 0.6,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, depthWrite: false });
  const muscleMesh = new THREE.Mesh(geo, muscleMat);
  muscleMesh.renderOrder = 1;
  face.add(muscleMesh);

  // Landmark mesh: triangle edges plus a dot on every point.
  const edges = new Set();
  for (let t = 0; t < CANON_TRIANGLES.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const a = CANON_TRIANGLES[t + k], b = CANON_TRIANGLES[t + (k + 1) % 3];
      edges.add(a < b ? a * 1000 + b : b * 1000 + a);
    }
  }
  const edgeIdx = new Uint16Array(edges.size * 2);
  let e = 0;
  for (const k of edges) { edgeIdx[e++] = Math.floor(k / 1000); edgeIdx[e++] = k % 1000; }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', geo.getAttribute('position'));
  wireGeo.setIndex(new THREE.BufferAttribute(edgeIdx, 1));
  const wire = new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: '#2b5c9e', transparent: true, opacity: 0.55 }));
  wire.renderOrder = 2;
  const dots = new THREE.Points(wireGeo, new THREE.PointsMaterial({ color: '#163a6b', size: 3.5, sizeAttenuation: false, transparent: true }));
  dots.renderOrder = 3;
  face.add(wire, dots);

  // Movement arrows: flat arrows (a shaft of two triangles and a head), facing the viewer.
  const arrowPos = new Float32Array(N * 9 * 3);
  const arrowCol = new Float32Array(N * 9 * 3);
  const arrowGeo = new THREE.BufferGeometry();
  arrowGeo.setAttribute('position', new THREE.BufferAttribute(arrowPos, 3));
  arrowGeo.setAttribute('color', new THREE.BufferAttribute(arrowCol, 3));
  const arrows = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, side: THREE.DoubleSide }));
  arrows.renderOrder = 4;
  face.add(arrows);

  // Labels (HTML) with leader lines (SVG).
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.classList.add('leaders');
  overlay.appendChild(svg);
  const labels = MUSCLES.map((m) => {
    const el = document.createElement('div');
    el.className = 'mlabel ' + m.label;
    el.innerHTML = `<span class="mname"></span><span class="mbar"><i></i></span>`;
    el.querySelector('.mname').textContent = m.name;
    overlay.appendChild(el);
    const line = document.createElementNS(svgNS, 'path');
    svg.appendChild(line);
    const dot = document.createElementNS(svgNS, 'circle');
    dot.setAttribute('r', '3.5');
    svg.appendChild(dot);
    // Anchor: the points on the side the label is on (person's right = canonical x < 0).
    const idx = [];
    const part = m.single ? m.path : (m.label === 'right' ? m.path : m.path.map((pt) => pt.map((i) => SYM[i])));
    for (const pt of part) for (const i of pt) {
      const x = CANON_POINTS[i * 3];
      if (!m.single || (m.label === 'right' ? x <= 0.01 : x >= -0.01)) idx.push(i);
    }
    return { m, el, line, dot, idx, act: 0 };
  });

  const state = { skin: true, muscles: true, mesh: false, arrows: false, boost: 1, yaw: 0, pitch: 0 };
  const acts = new Map();       // part -> activation 0..1
  let drawnActs = null;
  let width = 1, height = 1;

  function resize() {
    const r = canvas.getBoundingClientRect();
    width = Math.max(1, r.width); height = Math.max(1, r.height);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // Fit the face's height, and leave room at the sides for the labels when they show.
    const halfH = 10.5, halfW = state.muscles ? (width < 640 ? 9.2 : 15) : 9;
    const tanV = Math.tan((camera.fov / 2) * Math.PI / 180);
    const dist = Math.max(halfH / tanV, halfW / (tanV * camera.aspect));
    camera.position.set(0, 0, dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
    drawnActs = null;
  }

  // --- muscle texture -----------------------------------------------------------------------
  const uvPx = (i) => [CANON_UV[i * 2] * TEX_W, (1 - CANON_UV[i * 2 + 1]) * TEX_H];
  const avgPx = (pt) => {
    let x = 0, y = 0;
    for (const i of pt) { const p = uvPx(i); x += p[0]; y += p[1]; }
    return [x / pt.length, y / pt.length];
  };
  // Smooth curve through the points (Catmull-Rom), `n` samples.
  function curve(pts, closed, n) {
    const out = [];
    const L = pts.length;
    const get = (k) => closed ? pts[(k + L) % L] : pts[Math.max(0, Math.min(L - 1, k))];
    const segs = closed ? L : L - 1;
    for (let s = 0; s < n; s++) {
      const f = (s / (closed ? n : n - 1)) * segs;
      const k = Math.min(segs - 1, Math.floor(f)), t = f - k;
      const p0 = get(k - 1), p1 = get(k), p2 = get(k + 1), p3 = get(k + 2);
      const t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((c) => 0.5 * ((2 * p1[c]) + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2
        + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)));
    }
    return out;
  }
  const profile = (shape, t) => shape === 'spindle' ? 0.35 + 0.65 * Math.pow(Math.sin(Math.PI * t), 0.8)
    : shape === 'fan' ? 0.3 + 0.7 * t : shape === 'sheet' ? 0.8 + 0.2 * Math.sin(Math.PI * t) : 1;
  // Each part's outline geometry is fixed (in texture space), so work it out once.
  const shapes = PARTS.map((part) => {
    const closed = part.m.shape === 'ring';
    const c = curve(part.path.map(avgPx), closed, closed ? 96 : 40);
    const n = c.length;
    const rows = []; // for each sample: centre, unit normal, half width
    for (let k = 0; k < n; k++) {
      const a = c[closed ? (k - 1 + n) % n : Math.max(0, k - 1)], b = c[closed ? (k + 1) % n : Math.min(n - 1, k + 1)];
      const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
      const t = closed ? 0 : k / (n - 1);
      rows.push({ p: c[k], nx: -dy / l, ny: dx / l, hw: (part.m.width * PX_PER_CM / 2) * profile(part.m.shape, t) });
    }
    return { part, rows, closed };
  });

  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const IDLE = [214, 160, 146], HOT = [255, 84, 44], IDLE_F = [168, 98, 88], HOT_F = [176, 36, 14];

  function drawMuscles() {
    mctx.clearRect(0, 0, TEX_W, TEX_H);
    for (const s of shapes) {
      const a = acts.get(s.part) || 0;
      const { rows, closed } = s;
      const edge = (f) => rows.map((r) => [r.p[0] + r.nx * r.hw * f, r.p[1] + r.ny * r.hw * f]);
      const L = edge(1), R = edge(-1);
      mctx.save();
      mctx.beginPath();
      if (closed) {
        L.forEach((p, i) => (i ? mctx.lineTo(...p) : mctx.moveTo(...p))); mctx.closePath();
        R.forEach((p, i) => (i ? mctx.lineTo(...p) : mctx.moveTo(...p))); mctx.closePath();
      } else {
        L.forEach((p, i) => (i ? mctx.lineTo(...p) : mctx.moveTo(...p)));
        for (let i = R.length - 1; i >= 0; i--) mctx.lineTo(...R[i]);
        mctx.closePath();
      }
      const [r, g, b] = mix(IDLE, HOT, a);
      if (a > 0.05) { mctx.shadowColor = `rgba(255,110,50,${0.9 * a})`; mctx.shadowBlur = 40 * a; }
      mctx.fillStyle = `rgba(${r},${g},${b},${0.78 + 0.2 * a})`;
      mctx.fill('evenodd');
      mctx.shadowBlur = 0;
      // Fibres along the muscle.
      mctx.clip('evenodd');
      const [fr, fg, fb] = mix(IDLE_F, HOT_F, a);
      mctx.strokeStyle = `rgba(${fr},${fg},${fb},0.55)`;
      mctx.lineWidth = 1.6;
      const maxHw = Math.max(...rows.map((q) => q.hw));
      const nf = Math.max(3, Math.round((2 * maxHw) / 9));
      for (let f = 0; f < nf; f++) {
        const off = -0.9 + (1.8 * (f + 0.5)) / nf;
        const line = edge(off);
        mctx.beginPath();
        line.forEach((p, i) => (i ? mctx.lineTo(...p) : mctx.moveTo(...p)));
        if (closed) mctx.closePath();
        mctx.stroke();
      }
      mctx.restore();
      // Ink outline, line-art style.
      mctx.strokeStyle = 'rgba(40,26,24,0.75)';
      mctx.lineWidth = 2.4;
      mctx.lineJoin = 'round';
      const outline = (pts, close) => {
        mctx.beginPath(); pts.forEach((p, i) => (i ? mctx.lineTo(...p) : mctx.moveTo(...p)));
        if (close) mctx.closePath(); mctx.stroke();
      };
      if (closed) { outline(L, true); outline(R, true); }
      else outline([...L, ...R.slice().reverse()], true);
    }
    mTex.needsUpdate = true;
  }

  // --- per-frame update ---------------------------------------------------------------------
  const v3 = new THREE.Vector3();
  const COL_LO = [0.05, 0.42, 0.55], COL_HI = [0.95, 0.3, 0.05];

  function update(disp, blend, iris) {
    const k = state.boost;
    for (let i = 0; i < N * 3; i++) pos[i] = CANON_POINTS[i] + disp[i] * k;
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();

    // Eyes follow the eye openings.
    eyes.forEach((eye, n) => {
      let cx = 0, cy = 0, cz = 0;
      for (const i of eye.ring) { cx += CANON_POINTS[i * 3]; cy += CANON_POINTS[i * 3 + 1]; cz += CANON_POINTS[i * 3 + 2]; }
      cx /= eye.ring.length; cy /= eye.ring.length; cz /= eye.ring.length;
      const bz = cz - eyeR - 0.05;
      eye.ball.position.set(cx, cy, bz);
      const off = (iris && iris[n]) || [0, 0];
      const ox = Math.max(-0.6, Math.min(0.6, off[0])), oy = Math.max(-0.4, Math.min(0.4, off[1]));
      eye.iris.position.set(cx + ox, cy + oy, bz + Math.sqrt(Math.max(0, eyeR * eyeR - ox * ox - oy * oy)) + 0.02);
      eye.iris.lookAt(face.localToWorld(v3.set(cx + ox * 3, cy + oy * 3, bz + 10)));
    });

    let mx = 0, my = 0, mz = 0;
    for (const i of LIPS_IN) { mx += pos[i * 3]; my += pos[i * 3 + 1]; mz += pos[i * 3 + 2]; }
    mouthIn.position.set(mx / LIPS_IN.length, my / LIPS_IN.length, mz / LIPS_IN.length - 2.1);

    // How hard each muscle works (Boost makes small movements count for more).
    let changed = !drawnActs;
    for (const s of shapes) {
      const side = s.part.side || 'Right';
      const a = Math.max(0, Math.min(1, s.part.m.drive(blend, side) * k));
      acts.set(s.part, a);
      if (drawnActs && Math.abs((drawnActs.get(s.part) || 0) - a) > 0.02) changed = true;
    }
    if (state.muscles && changed) { drawMuscles(); drawnActs = new Map(acts); }

    if (state.arrows) {
      for (let i = 0; i < N; i++) {
        const x0 = CANON_POINTS[i * 3], y0 = CANON_POINTS[i * 3 + 1], z0 = CANON_POINTS[i * 3 + 2] + 0.15;
        const dx = disp[i * 3] * k * ARROW_SCALE, dy = disp[i * 3 + 1] * k * ARROW_SCALE, dz = disp[i * 3 + 2] * k * ARROW_SCALE;
        const len = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dy);
        const o = i * 27;
        if (len < 0.15) { arrowPos.fill(0, o, o + 27); continue; }
        // Shaft along the movement; width and head in the screen-facing plane.
        const ux = flat > 1e-4 ? dx / flat : 1, uy = flat > 1e-4 ? dy / flat : 0;
        const bx = -uy, by = ux;
        const hl = Math.min(0.5, len * 0.45), hw = 0.06, hb = Math.min(0.24, 0.1 + len * 0.08);
        const f = 1 - hl / len;
        const x1 = x0 + dx * f, y1 = y0 + dy * f, z1 = z0 + dz * f, x2 = x0 + dx, y2 = y0 + dy, z2 = z0 + dz;
        arrowPos.set([
          x0 + bx * hw, y0 + by * hw, z0, x0 - bx * hw, y0 - by * hw, z0, x1 + bx * hw, y1 + by * hw, z1,
          x0 - bx * hw, y0 - by * hw, z0, x1 - bx * hw, y1 - by * hw, z1, x1 + bx * hw, y1 + by * hw, z1,
          x1 + bx * hb, y1 + by * hb, z1, x1 - bx * hb, y1 - by * hb, z1, x2, y2, z2,
        ], o);
        const t = Math.min(1, len / 2);
        const c = COL_LO.map((v, j) => v + (COL_HI[j] - v) * t);
        for (let j = 0; j < 9; j++) arrowCol.set(c, o + j * 3);
      }
      arrowGeo.attributes.position.needsUpdate = true;
      arrowGeo.attributes.color.needsUpdate = true;
    }
  }

  // Muscle with the most work right now (for the caption).
  function busiest() {
    let best = null, ba = 0.18;
    for (const [part, a] of acts) if (a > ba) { ba = a; best = part.m; }
    return best;
  }

  // --- labels -------------------------------------------------------------------------------
  function placeLabels() {
    const show = state.muscles;
    svg.style.display = show ? '' : 'none';
    for (const L of labels) L.el.style.display = show ? '' : 'none';
    if (!show) return;
    face.updateMatrixWorld(true);
    const margin = width < 640 ? 6 : 14;
    const cols = { left: [], right: [] };
    for (const L of labels) {
      let x = 0, y = 0, z = 0;
      for (const i of L.idx) { x += pos[i * 3]; y += pos[i * 3 + 1]; z += pos[i * 3 + 2]; }
      v3.set(x / L.idx.length, y / L.idx.length, z / L.idx.length + 0.2);
      face.localToWorld(v3);
      v3.project(camera);
      L.ax = (v3.x + 1) / 2 * width; L.ay = (1 - v3.y) / 2 * height;
      // Strongest side's activation for the label.
      let a = 0;
      for (const [part, v] of acts) if (part.m === L.m) a = Math.max(a, v);
      L.act = a;
      L.el.classList.toggle('on', a > 0.25);
      L.el.querySelector('.mbar i').style.width = Math.round(a * 100) + '%';
      L.h = L.el.offsetHeight || 24;
      cols[L.m.label].push(L);
    }
    for (const side of ['left', 'right']) {
      const list = cols[side].sort((p, q) => p.ay - q.ay);
      let y = 8;
      for (const L of list) { L.ly = Math.max(y, L.ay - L.h / 2); y = L.ly + L.h + 6; }
      let over = y - 6 - (height - 8);
      for (let i = list.length - 1; i >= 0 && over > 0; i--) {
        const L = list[i];
        const lim = i === 0 ? 8 : list[i - 1].ly + list[i - 1].h + 6;
        const can = Math.min(over, L.ly - lim);
        // Shift this and every label below it up.
        for (let j = i; j < list.length; j++) list[j].ly -= can;
        over -= can;
      }
      for (const L of list) {
        L.el.style.top = L.ly + 'px';
        const w = L.el.offsetWidth;
        const lx = side === 'left' ? margin + w : width - margin - w;
        if (side === 'left') { L.el.style.left = margin + 'px'; L.el.style.right = ''; }
        else { L.el.style.right = margin + 'px'; L.el.style.left = ''; }
        const ly = L.ly + L.h / 2;
        const ex = side === 'left' ? lx + 4 : lx - 4;
        L.line.setAttribute('d', `M${ex},${ly} C${(ex + L.ax) / 2},${ly} ${(ex + L.ax) / 2},${L.ay} ${L.ax},${L.ay}`);
        L.line.setAttribute('class', L.act > 0.25 ? 'on' : '');
        L.dot.setAttribute('cx', L.ax); L.dot.setAttribute('cy', L.ay);
        L.dot.setAttribute('class', L.act > 0.25 ? 'on' : '');
      }
    }
  }

  function render() {
    head.rotation.set(state.pitch, state.yaw, 0);
    skin.visible = state.skin || true;
    skinMat.opacity = state.skin ? 1 : 0.18;
    skinMat.depthWrite = state.skin;
    inside.visible = state.skin;
    eyes.forEach((eye) => { eye.ball.visible = eye.iris.visible = state.skin; });
    mouthIn.visible = state.skin;
    muscleMesh.visible = state.muscles;
    wire.visible = dots.visible = state.mesh;
    arrows.visible = state.arrows;
    renderer.render(scene, camera);
    placeLabels();
  }

  function set(opts) {
    const relayout = 'muscles' in opts && opts.muscles !== state.muscles;
    Object.assign(state, opts);
    if ('muscles' in opts) drawnActs = null;
    if (relayout) resize();
  }

  // Drag to turn the head; double-tap to face front again.
  let drag = null;
  canvas.addEventListener('pointerdown', (ev) => { drag = { x: ev.clientX, y: ev.clientY, yaw: state.yaw, pitch: state.pitch }; canvas.setPointerCapture(ev.pointerId); });
  canvas.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    state.yaw = Math.max(-1.3, Math.min(1.3, drag.yaw + (ev.clientX - drag.x) * 0.008));
    state.pitch = Math.max(-0.6, Math.min(0.6, drag.pitch + (ev.clientY - drag.y) * 0.006));
  });
  const end = () => { drag = null; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('dblclick', () => { state.yaw = 0; state.pitch = 0; });

  resize();
  return { update, render, resize, set, state, busiest, setSkinColour: (c) => skinMat.color.set(c), dispose: () => renderer.dispose() };
}
