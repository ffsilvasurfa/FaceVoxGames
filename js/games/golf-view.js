// The 3D view for Golf, drawn like a clear-line comic album: flat soft colours and even ink outlines.
// Only the green, kerb, wall, hole, flag and ball are 3D (three.js). The clifftop behind is a painted
// picture that goes out of focus when play starts (Fiona, 29 Dec), so the eye stays on the ball and
// phones have little to draw: no lights, no shadows, no live blur (the soft picture is a ready-made copy).
//
// Golf's own rules stay in "green units" (300 wide x 520 long, y = 0 at the far end); this file maps them
// to 3D: 100 units = 1 metre-ish, x across, -z away from the tee.
import { clamp } from '../ui/dom.js';

const S = 100, W = 300, TEE = 480;
const X = (x) => (x - W / 2) / S, Z = (y) => (y - TEE) / S;
const INK = '#1b1a17', PAPER = '#fbf4e2';
const BALL_R = 0.115, KERB_H = 0.17, KERB_W = 0.17, WALL_H = 0.34;

export async function createGolfView(stage) {
  const THREE = await import('../vendor/three.js');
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

  // ---------- The green: mown stripes, with a low stone kerb round it ----------
  const G0 = { x0: 10, x1: W - 10, y0: 10, y1: 510, r: 38 };
  // Points round a rounded rectangle, `out` units outside the edge of the green.
  function outline(out) {
    const pts = [], r = G0.r + out, n = 9;
    const corners = [[G0.x1 - G0.r, G0.y0 + G0.r, -90], [G0.x1 - G0.r, G0.y1 - G0.r, 0], [G0.x0 + G0.r, G0.y1 - G0.r, 90], [G0.x0 + G0.r, G0.y0 + G0.r, 180]];
    for (const [cx, cy, a0] of corners) for (let i = 0; i <= n; i++) {
      const a = (a0 + (i / n) * 90) * Math.PI / 180;
      pts.push([X(cx + Math.cos(a) * r), Z(cy + Math.sin(a) * r)]);
    }
    pts.push(pts[0]);
    return pts;
  }
  {
    const pts = outline(2), pos = [], uv = [];
    const cx = X(W / 2), cz = Z(260);
    const put = ([x, z]) => { pos.push(x, 0, z); uv.push(x / 2.8 + 0.5, -z / 1.3); };
    for (let i = 0; i < pts.length - 1; i++) { put([cx, cz]); put(pts[i + 1]); put(pts[i]); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    const grass = tex(16, 128, (g) => { g.fillStyle = '#8fb062'; g.fillRect(0, 0, 16, 64); g.fillStyle = '#86a75a'; g.fillRect(0, 64, 16, 64); }, true);
    add(geo, new THREE.MeshBasicMaterial({ map: grass, side: THREE.DoubleSide }));
  }
  // A strip of stones joining two outlines at two heights. Ink joints and edges are drawn in the picture.
  const stones = (light) => tex(512, 64, (g, w, hh) => {
    g.fillStyle = light; g.fillRect(0, 0, w, hh);
    g.strokeStyle = INK; g.lineWidth = 5;
    let x = 0; const sizes = [120, 88, 134, 76, 94];
    sizes.forEach((s, i) => {
      if (i % 2) { g.fillStyle = 'rgba(120,100,70,.14)'; g.fillRect(x, 0, s, hh); }
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hh); g.stroke(); x += s;
    });
    g.lineWidth = 9; g.beginPath(); g.moveTo(0, 2); g.lineTo(w, 2); g.moveTo(0, hh - 2); g.lineTo(w, hh - 2); g.stroke();
  }, true);
  const kerbTop = new THREE.MeshBasicMaterial({ map: stones('#dccfae'), side: THREE.DoubleSide });
  const kerbSide = new THREE.MeshBasicMaterial({ map: stones('#b8a785'), side: THREE.DoubleSide });
  function strip(a, ya, b, yb, mat) {
    const pos = [], uv = [];
    let run = 0;
    for (let i = 0; i < a.length - 1; i++) {
      const L = Math.hypot(a[i + 1][0] - a[i][0], a[i + 1][1] - a[i][1]), u0 = run / 1.5, u1 = (run + L) / 1.5; run += L;
      const A = [a[i][0], ya, a[i][1]], B = [a[i + 1][0], ya, a[i + 1][1]], C = [b[i][0], yb, b[i][1]], D = [b[i + 1][0], yb, b[i + 1][1]];
      pos.push(...A, ...B, ...C, ...B, ...D, ...C);
      uv.push(u0, 0, u1, 0, u0, 1, u1, 0, u1, 1, u0, 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    add(geo, mat);
  }
  const inner = outline(0), outer = outline(KERB_W * S);
  strip(inner, 0, inner, KERB_H, kerbSide);
  strip(inner, KERB_H, outer, KERB_H, kerbTop);
  strip(outer, KERB_H, outer, -0.12, kerbSide);

  // ---------- Crazy-golf wall: red brick with a pale coping ----------
  const wallGrp = new THREE.Group(); wallGrp.visible = false; scene.add(wallGrp);
  const brickTex = (w, hh, cols) => tex(w, hh, (g) => {
    g.fillStyle = '#b9543b'; g.fillRect(0, 0, w, hh);
    g.strokeStyle = INK; g.lineWidth = 4;
    const rows = 3, bh = hh / rows, bw = w / cols;
    for (let r = 0; r < rows; r++) for (let c = -1; c <= cols; c++) {
      const x = (c + (r % 2 ? 0.5 : 0)) * bw;
      if ((c * 3 + r * 5) % 4 === 0) { g.fillStyle = 'rgba(60,20,10,.16)'; g.fillRect(x, r * bh, bw, bh); }
      g.strokeRect(x, r * bh, bw, bh);
    }
  });
  let wallMade = '';
  function setWall(w) {
    wallGrp.visible = !!w;
    if (!w) return;
    const key = [w.x, w.y, w.w, w.h].join();
    if (key === wallMade) return;
    wallMade = key;
    clear(wallGrp);
    const lx = w.w / S, lz = w.h / S, cx = X(w.x + w.w / 2), cz = Z(w.y + w.h / 2), t = 0.022;
    const front = new THREE.MeshBasicMaterial({ map: brickTex(512, 110, 6) }), end = new THREE.MeshBasicMaterial({ map: brickTex(100, 110, 1) });
    add(new THREE.BoxGeometry(lx, WALL_H, lz), [end, end, ink, ink, front, front], cx, WALL_H / 2, cz, wallGrp);
    add(new THREE.BoxGeometry(lx + 2 * t, WALL_H + 2 * t, lz + 2 * t), inkHull, cx, WALL_H / 2, cz, wallGrp);
    add(new THREE.BoxGeometry(lx + 0.05, 0.055, lz + 0.07), flat('#e3d6b6'), cx, WALL_H + 0.03, cz, wallGrp);
    add(new THREE.BoxGeometry(lx + 0.05 + 2 * t, 0.055 + 2 * t, lz + 0.07 + 2 * t), inkHull, cx, WALL_H + 0.03, cz, wallGrp);
    const shade = lay(new THREE.PlaneGeometry(lx, 0.16), flat('#6d8b48'), 0.004, wallGrp);
    shade.position.x = cx; shade.position.z = Z(w.y + w.h) + 0.08;
  }

  // ---------- The hole, its landing zone and the flag ----------
  const holeGrp = new THREE.Group(); scene.add(holeGrp);
  const zone = lay(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(256, 256, (g) => {
    g.beginPath(); g.arc(128, 128, 118, 0, 7); g.fillStyle = 'rgba(236,186,72,.75)'; g.fill();
    g.setLineDash([31, 22]); g.lineWidth = 9; g.strokeStyle = INK; g.stroke();
  }) }), 0.008, holeGrp);
  lay(new THREE.CircleGeometry(0.21, 40), flat(PAPER), 0.012, holeGrp);
  lay(new THREE.CircleGeometry(0.18, 40), ink, 0.016, holeGrp);
  const flag = new THREE.Group(); holeGrp.add(flag);
  add(new THREE.CylinderGeometry(0.02, 0.02, 1, 10), flat(PAPER), 0, 0.5, 0, flag);
  add(new THREE.CylinderGeometry(0.036, 0.036, 1.03, 10), inkHull, 0, 0.515, 0, flag);
  // Dark flag with ochre squares: stands out from the green by shade and pattern, not just colour.
  add(new THREE.PlaneGeometry(0.44, 0.264), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: tex(200, 120, (g) => {
    g.fillStyle = '#e8b23a'; g.fillRect(0, 0, 200, 120); g.fillStyle = INK;
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) if ((r + c) % 2) g.fillRect(c * 40, r * 40, 40, 40);
    g.strokeStyle = INK; g.lineWidth = 12; g.strokeRect(0, 0, 200, 120);
  }) }), 0.24, 0.86, 0, flag);
  let hole = { x: 150, y: 100 }, flagUp = 0, flagGoal = 0;
  function setHole(p, tolPx) {
    hole = p;
    holeGrp.position.set(X(p.x), 0, Z(p.y));
    zone.userData.r = Math.max(tolPx, 26) / S;
    flagUp = flagGoal = 0;
  }

  // ---------- The aim line: paper-coloured dashes with an ink edge, and a ring at the tip ----------
  const dashMat = flat(PAPER, { transparent: true }), dashInk = flat(INK, { transparent: true });
  const dashes = Array.from({ length: 34 }, () => {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    lay(new THREE.PlaneGeometry(0.075, 0.15), dashInk, 0.02, g);
    lay(new THREE.PlaneGeometry(0.043, 0.118), dashMat, 0.024, g);
    return g;
  });
  const tip = new THREE.Group(); tip.visible = false; scene.add(tip);
  lay(new THREE.CircleGeometry(0.15, 32), ink, 0.028, tip);
  lay(new THREE.CircleGeometry(0.12, 32), flat(PAPER), 0.032, tip);
  lay(new THREE.CircleGeometry(0.05, 24), flat('#b9543b'), 0.036, tip);
  // From `a` towards `b`. `live` is your aah growing the line; otherwise it is the faint guide.
  function setAim(a, b, live) {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy), gap = 19, ang = Math.atan2(-dx, -dy);
    dashMat.opacity = dashInk.opacity = live ? 1 : 0.5;
    dashes.forEach((d, i) => {
      const s = 24 + i * gap;
      d.visible = s < L - (live ? 10 : 0);
      if (!d.visible) return;
      d.position.set(X(a.x + dx / L * s), 0, Z(a.y + dy / L * s));
      d.rotation.y = ang;
    });
    tip.visible = live && L > 8;
    tip.position.set(X(b.x), 0, Z(b.y));
  }
  function hideAim() { dashes.forEach((d) => { d.visible = false; }); tip.visible = false; }

  // ---------- The ball ----------
  const ballGrp = new THREE.Group(); scene.add(ballGrp);
  const ballMesh = add(new THREE.SphereGeometry(BALL_R, 24, 18), new THREE.MeshBasicMaterial({ map: tex(256, 128, (g) => {
    g.fillStyle = '#fffdf6'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#c9c2b0';
    for (let r = 1; r < 8; r++) { const n = Math.round(14 * Math.sin(r / 8 * Math.PI)) + 2; for (let i = 0; i < n; i++) { g.beginPath(); g.ellipse((i + (r % 2) / 2) * 256 / n, r * 16, 3 / Math.sin(r / 8 * Math.PI), 3, 0, 0, 7); g.fill(); } }
  }) }), 0, BALL_R, 0, ballGrp);
  const ballInk = add(new THREE.SphereGeometry(BALL_R * 1.13, 24, 18), inkHull, 0, BALL_R, 0, ballGrp);
  const ballShade = lay(new THREE.CircleGeometry(BALL_R * 1.25, 28), flat('#5f7d3e'), 0.03, ballGrp);
  ballShade.position.x = 0.05; ballShade.scale.set(1.15, 0.8, 1);
  let ball = { x: 150, y: TEE };
  const axis = new THREE.Vector3(), turn = new THREE.Quaternion();
  // `sink` 0..1 lowers the ball into the cup.
  function setBall(p, sink = 0) {
    const dx = (p.x - ball.x) / S, dz = (p.y - ball.y) / S, L = Math.hypot(dx, dz);
    if (L > 1e-5 && L < 1) { axis.set(dz / L, 0, -dx / L); turn.setFromAxisAngle(axis, L / BALL_R); ballMesh.quaternion.premultiply(turn); }
    ball = { ...p };
    ballGrp.position.set(X(p.x), 0, Z(p.y));
    ballMesh.position.y = ballInk.position.y = BALL_R - sink * BALL_R * 2.6;
    // no shadow over the cup (it would seem to float)
    ballShade.visible = sink === 0 && Math.hypot(p.x - hole.x, p.y - hole.y) > 24;
    ballGrp.visible = sink < 1;
  }

  // ---------- Camera: behind the ball, looking along the shot; it follows with a gentle lag ----------
  // So a putt rolls away and gets smaller, then the camera catches up; after a wall it swings round.
  let heading = 0, wantHeading = 0, reach = 3, wantReach = 3, fx = X(150), fz = Z(TEE);
  const angleTo = (a, b) => Math.atan2(b.x - a.x, a.y - b.y); // 0 = straight up the green, + = right
  // Look from the ball towards one or two places, keeping them all in the picture.
  function lookTowards(targets, snap = false) {
    const as = targets.map((t) => angleTo(ball, t));
    wantHeading = as.reduce((s, a) => s + a, 0) / as.length;
    wantReach = Math.max(...targets.map((t) => Math.hypot(t.x - ball.x, t.y - ball.y) / S));
    if (snap) { heading = wantHeading; reach = wantReach; fx = X(ball.x); fz = Z(ball.y); }
  }
  // While rolling, the camera also draws closer as the ball nears its target.
  function setReach(p) { wantReach = Math.hypot(p.x - ball.x, p.y - ball.y) / S; }

  const backs = stage.querySelector('.golf-back');
  function placeCamera(dt) {
    const k = (tau) => 1 - Math.exp(-dt / tau);
    fx += (X(ball.x) - fx) * k(0.45); fz += (Z(ball.y) - fz) * k(0.45);
    const turnBy = Math.atan2(Math.sin(wantHeading - heading), Math.cos(wantHeading - heading));
    heading += turnBy * (calm ? 1 : k(0.7));
    reach += (wantReach - reach) * k(0.8);
    const sx = Math.sin(heading), cz = -Math.cos(heading);
    const back = 1.75 + 0.2 * reach, up = 1.15 + 0.28 * reach, ahead = 0.55 + 0.42 * reach;
    camera.position.set(fx - sx * back, up, fz - cz * back);
    camera.lookAt(fx + sx * ahead, 0, fz + cz * ahead);
    flag.rotation.y = -heading; // the flag always shows its face
    // The far-off picture slides a little the other way, like a real view does.
    backs.style.transform = `translate3d(${(-clamp(heading / 0.9, -1, 1) * 11).toFixed(2)}%,0,0)`;
  }

  let W0 = 0, H0 = 0;
  function resize() {
    const w = canvas.clientWidth, hh = canvas.clientHeight;
    if (!w || !hh || (w === W0 && hh === H0)) return;
    W0 = w; H0 = hh;
    renderer.setSize(w, hh, false);
    camera.aspect = w / hh;
    // Narrow (portrait) screens need a wider lens to keep the hole in the picture.
    camera.fov = clamp(40 / Math.min(1, camera.aspect) ** 0.6, 40, 62);
    camera.updateProjectionMatrix();
  }

  let alive = true, last = performance.now();
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    resize();
    placeCamera(dt);
    const r = (zone.userData.r || 0.3) * (calm ? 1 : 1 + 0.05 * Math.sin(now / 260));
    zone.scale.set(r, r, 1);
    flagUp += (flagGoal - flagUp) * (1 - Math.exp(-dt / 0.15));
    flag.position.y = flagUp * 1.4;
    flag.visible = flagUp < 0.97;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function clear(grp) {
    for (const m of [...grp.children]) {
      grp.remove(m); m.geometry.dispose();
      for (const mt of [].concat(m.material)) if (mt.map) { mt.map.dispose(); mt.dispose(); }
    }
  }

  return {
    setHole, setWall, setAim, hideAim, setBall, lookTowards, setReach,
    liftFlag(up) { flagGoal = up ? 1 : 0; },
    // Play starts: the clifftop goes softly out of focus.
    focus(on) { stage.classList.toggle('in-play', on); },
    dispose() { alive = false; renderer.dispose(); renderer.forceContextLoss(); },
  };
}
