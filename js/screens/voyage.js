// Voyage: a treasure hunt by sailboat (Fiona's idea, 13 Dec; story 21 Dec).
// The King Cobra coral necklace has been stolen from the Mumbai Museum of Antiquities. Follow the
// thief's tracks round the world in your ship, The Mongoose, before Pirate Peg gets there first.
// A short story animation opens the voyage (js/screens/voyage-story.js).
// AAH fills the sail (sustain, not loudness): pause to rest and the boat drifts slowly.
// STEER WITH PITCH, relative to how THIS aah started: start your aah wherever is comfortable, then
// slide a little higher to turn right or a little lower to turn left; back to where you started sails
// straight. So nobody needs to hit a particular note, and a new aah always starts straight.
// Two faces teach it (the guide shows, then you copy), with a short practice once a day.
// STEADY puts The Mongoose back on course: a big button any time, and by itself after a bump or
// when you've been lost for a while.
// Golden arrows on the water show the way; flags show which countries you are passing.
// Each stop gives a passport stamp and one tile of a 3x3 picture; with all nine, the tiles flip to
// show the island where the necklace is hidden, and the next day you sail there. Pirates race you.
// Bumping into another country costs one gold coin. One new stop a day; today's leg can be sailed again.
import { h, $, sleep, clamp, median } from '../ui/dom.js';
import { recordGame, gameLevel } from '../progress.js';
import { createDuo } from '../ui/duo.js';
import { playStory, playFinale, drawNecklace } from './voyage-story.js';
import { inputGate } from '../engine/engine.js';
import { waitTap, demoMode, continueTap } from '../ui/ready.js';
import { sfx, tone, noise } from '../ui/sound.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';
import { COUNTRIES } from '../games/world-map.js';
import { START, STOPS, TREASURE } from '../games/voyage-route.js';
import { TREASURE_URL } from '../ui/treasure-art.js';

const RAD = Math.PI / 180;
const mercY = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / RAD;
const proj = ([lon, lat]) => [lon, mercY(lat)];
const today = () => new Date().toLocaleDateString('en-CA');
export const flagOf = (id) => (/^[A-Z]{2}$/.test(id) && id !== 'XX' ? String.fromCodePoint(...[...id].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '🏳️');
const LAND_COLORS = ['#9ad67e', '#a9d86e', '#c3db78', '#86cf8c', '#b5d98f', '#9fd49a', '#cfd77e', '#a6d383'];
const wrapAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- the map (prepared once) ----------
let LAND = null;
function prepLand() {
  if (LAND) return LAND;
  LAND = [];
  for (const c of COUNTRIES) {
    const country = { id: c.id, name: c.name, color: LAND_COLORS[(c.c || 0) % LAND_COLORS.length] };
    for (const r of c.r) LAND.push(ring(country, r.length / 2, (i) => r[2 * i] / 20, (i) => mercY(r[2 * i + 1] / 20)));
  }
  return LAND;
}
function ring(country, n, fx, fy) {
  const xs = new Float32Array(n), ys = new Float32Array(n);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    xs[i] = fx(i); ys[i] = fy(i);
    x0 = Math.min(x0, xs[i]); x1 = Math.max(x1, xs[i]); y0 = Math.min(y0, ys[i]); y1 = Math.max(y1, ys[i]);
  }
  return { country, xs, ys, n, x0, x1, y0, y1 };
}
function inRing(L, x, y) {
  if (x < L.x0 || x > L.x1 || y < L.y0 || y > L.y1) return false;
  let ins = false;
  for (let i = 0, j = L.n - 1; i < L.n; j = i++) {
    const ay = L.ys[j], by = L.ys[i];
    if ((ay > y) !== (by > y) && x < L.xs[j] + ((y - ay) * (L.xs[i] - L.xs[j])) / (by - ay)) ins = !ins;
  }
  return ins;
}

// ---------- a leg's route ----------
function makeRoute(path) {
  const pts = path.map(proj), cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const len = cum[cum.length - 1];
  function at(s) {
    s = clamp(s, 0, len);
    let i = 1;
    while (i < pts.length - 1 && cum[i] < s) i++;
    const a = pts[i - 1], b = pts[i], t = (s - cum[i - 1]) / Math.max(1e-9, cum[i] - cum[i - 1]);
    return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, dir: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  }
  // Nearest point on the route to (x, y): returns its distance along the route.
  function nearest(x, y) {
    let best = Infinity, bs = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9;
      const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / L2);
      const d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y);
      if (d < best) { best = d; bs = cum[i - 1] + t * (cum[i] - cum[i - 1]); }
    }
    return { s: bs, d: best };
  }
  return { pts, len, at, nearest, start: pts[0], end: pts[pts.length - 1] };
}

// ---------- saved progress ----------
function loadState(app) {
  const v = app.store.profile().voyage || {};
  return { done: v.done || 0, day: v.day || null, coins: v.coins || 0, trip: v.trip || 1, stamps: v.stamps || [] };
}
const saveState = (app, s) => app.store.saveProfile({ voyage: s });

// The passport page: stamps collected so far, and the 3x3 grid of tiles (flipped when complete).
function passportHtml(state, { next = null, tomorrow = false, newIdx = -1 } = {}) {
  const tiles = STOPS.map((st, i) => {
    const got = i < state.done;
    const r = (i % 3) * 50, c = Math.floor(i / 3) * 50;
    return `<div class="vy-tile${got ? ' got' : ''}${i === newIdx ? ' new' : ''}" style="--d:${i * 0.12}s">
      <div class="vy-face front">${got ? `<span class="vy-stamp" style="--ink:${st.ink}">${st.flag}<small>${st.place}</small></span>` : '<span class="vy-q">?</span>'}</div>
      <div class="vy-face back" style="background-image:url('${TREASURE_URL}');background-position:${r}% ${c}%"></div>
    </div>`;
  }).join('');
  let nextHtml = '';
  if (tomorrow) nextHtml = '<div class="vy-next"><span class="vy-moon">🌙</span><b>Next clue tomorrow</b></div>';
  else if (next) nextHtml = `<div class="vy-next"><span class="vy-flag">${next.flag}</span><b>${next.place}</b><span>${next.icon}</span></div>`;
  return `<div class="vy-passport">
      <div class="vy-grid${state.done >= STOPS.length ? ' flipped' : ''}">${tiles}</div>
      ${nextHtml}
    </div>`;
}

export function voyage(app, { cal, demo = false }) {
  const level = gameLevel('voyage');
  const gate = voiceGate(cal, app.engine);
  const settings = app.store.settings();
  const state = loadState(app);
  // Which leg today: a new stop once a day (or straight away with "unlock all" for testing).
  const canAdvance = state.day !== today() || !!settings.unlockAll;
  if (state.done > STOPS.length && canAdvance) { state.done = 0; state.trip++; state.stamps = []; } // treasure found: a new voyage
  const replay = !canAdvance;
  const legIdx = replay ? Math.max(0, state.done - 1) : state.done; // 0..8 = stops, 9 = the final leg to Rio
  const stop = legIdx < STOPS.length ? STOPS[legIdx] : TREASURE;
  const from = legIdx === 0 ? START : STOPS[legIdx - 1];
  const route = makeRoute(stop.path);
  const land = prepLand().slice();

  // Pace: a leg takes about this long at full sail, whatever its real length.
  const LEG_S = Math.min(110, 70 + 8 * (level - 1));
  const V = route.len / LEG_S;                       // map units per second at full sail
  const S0 = V * 6;                                   // camera scale for open water
  const PIRATE = Math.min(0.75, 0.5 + 0.05 * (level - 1)); // pirates' speed, as a share of full sail
  const TIDE = Math.max(20, 45 - 5 * (level - 1)) * RAD; // the keel: help back along the route (per second)
  const SPAN = Math.min(0.9, 0.45 + 0.1 * (level - 1));    // share of your own pitch range for a full turn
  const OMEGA = 40 * RAD;

  const el = h(`
    <section class="screen tower voyage">
      <div class="vy-trip"><span class="vy-end">${from.flag}</span>
        <div class="vy-line"><span class="vy-dot pirate" id="pdot">🏴‍☠️</span><span class="vy-dot boat" id="bdot">⛵</span></div>
        <span class="vy-end">${stop.flag}</span></div>
      <div class="vy-info"><span aria-label="Gold">🪙 <b id="coins">${state.coins}</b></span><span aria-label="Stamps">🛂 <b>${Math.min(state.done, STOPS.length)}</b>/${STOPS.length}</span></div>
      <div class="tower-stage">
        <canvas id="cv" aria-label="Voyage"></canvas>
        <div class="vy-pitch" id="pitch" hidden><span>➡️</span><div class="vy-pbar"><div class="vy-pband"></div><div class="vy-pdot" id="pd"></div></div><span>⬅️</span></div>
        <div class="vy-lost" id="lost" hidden>⬆</div>
        <div class="vy-teach" id="teach" hidden><div id="duo"></div><div class="vy-cue" id="cue"></div></div>
        <button class="vy-steady" id="steady" hidden aria-label="Steady: back on course">⚓ STEADY</button>
        <div class="vy-banner" id="banner" hidden>STEADY!</div>
        <div class="vy-card" id="card" hidden></div>
      </div>
      <p class="feedback big" id="msg"></p>
    </section>`);
  app.root.append(el);
  const canvas = $(el, '#cv'), g = canvas.getContext('2d'), msg = $(el, '#msg');
  const card = $(el, '#card'), pitchEl = $(el, '#pitch'), pd = $(el, '#pd'), lost = $(el, '#lost');
  const bdot = $(el, '#bdot'), pdot = $(el, '#pdot'), coinsEl = $(el, '#coins');
  const teachEl = $(el, '#teach'), cueEl = $(el, '#cue'), steadyBtn = $(el, '#steady'), banner = $(el, '#banner');
  const duo = createDuo({ cls: 'vy-duo' });
  $(el, '#duo').replaceWith(duo.el);
  const cue = (t) => { cueEl.textContent = t; cueEl.hidden = !t; };

  let W = 300, H = 400, dpr = 1;
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(1.75, window.devicePixelRatio || 1);
    W = r.width || 300; H = r.height || 400;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  // ---------- game state ----------
  let alive = true, running = false, autopilot = null, arrived = false;
  const boat = { x: 0, y: 0, th: 0, spd: 0, turn: 0 };
  const cam = { x: 0, y: 0, th: 0, S: S0 * 0.5 };
  let pirates = { s: 0, done: false }, bump = null, bumps = 0, fines = 0, clock = 0, sBoat = 0, voiced = false;
  let nearLand = Infinity, trail = [], waveT = 0, flags = [], flagT = 0, lostMs = 0;
  // pitch steering
  const pc = app.store.lastCalibration('pitch');
  let pcal = pc && new Date(pc.date).toLocaleDateString('en-CA') === today() ? pc : null;
  let base = 0, baseBuf = [], baseMs = 0, pSt = null, pBuf = [], pQuietMs = 0, practicing = false, mirror = false;

  function resetBoat() {
    const a = route.at(0), b = route.at(route.len * 0.02);
    boat.x = a.x; boat.y = a.y; boat.th = Math.atan2(b.x - a.x, b.y - a.y); boat.spd = 0; boat.turn = 0;
    cam.x = boat.x; cam.y = boat.y; cam.th = boat.th; cam.S = S0 * 0.5;
    pirates = { s: -route.len * 0.015, done: false };
    trail = []; bump = null; bumps = 0; fines = 0; clock = 0; sBoat = 0; arrived = false;
  }
  resetBoat();

  // Pitch, in semitones from where this aah started -> turn, -1 (left) .. 1 (right).
  // A full turn needs only part of your own comfortable range (from the practice), and never more than 2 semitones.
  const spans = () => [clamp((pcal ? pcal.highSt : 2) * SPAN, 0.6, 2), clamp((pcal ? -pcal.lowSt : 2) * SPAN, 0.6, 2)];
  function steerFrom(st) {
    if (st == null) return 0;
    const dz = 0.5, [spanR, spanL] = spans();
    if (st > dz) return clamp((st - dz) / spanR);
    if (st < -dz) return -clamp((-st - dz) / spanL);
    return 0;
  }
  function readPitch(f, dtMs) {
    if (voiced && f.pitchHz > 0 && f.pitchConf > 0.75) {
      pQuietMs = 0;
      // The first quarter of a second of each aah sets its starting pitch.
      if (!base) { baseBuf.push(f.pitchHz); baseMs += dtMs; if (baseMs >= 250) base = median(baseBuf); return null; }
      const st = 12 * Math.log2(f.pitchHz / base);
      if (pSt == null || Math.abs(st - pSt) < 7) { // ignore octave jumps
        pBuf.push(st); if (pBuf.length > 5) pBuf.shift();
        const m = median(pBuf);
        pSt = pSt == null ? m : pSt + (1 - Math.exp(-dtMs / 120)) * (m - pSt);
        // Close to the start pitch, follow a slow drift, so a long steady aah keeps sailing straight.
        if (Math.abs(pSt) < 0.5) base *= Math.pow(2, (pSt / 12) * (1 - Math.exp(-dtMs / 6000)));
      }
    } else {
      pQuietMs += dtMs;
      if (pQuietMs > 350) { pSt = null; pBuf = []; base = 0; baseBuf = []; baseMs = 0; }
    }
    return pSt;
  }

  const unsub = app.engine.onFrame((f) => {
    const dt = Math.min(0.05, f.dt / 1000);
    if (autopilot) { const a = autopilot(dt); voiced = a.voiced; boat.turn = a.turn; }
    else {
      voiced = gate.voiced(f);
      const st = readPitch(f, f.dt);
      boat.turn = running || practicing ? steerFrom(st) : 0;
      showPitch(st);
      if (mirror) {
        const jaw = f.blend?.jawOpen ?? 0;
        duo.you.set({ open: f.facePresent ? clamp((jaw - 0.04) * 2.4) : voiced ? 0.6 : 0, smileL: clamp((f.smileLeft || 0) * 1.4), smileR: clamp((f.smileRight || 0) * 1.4), raise: clamp((st || 0) / 1.5), look: { x: 0, y: -clamp((st || 0) / 1.5, -1, 1) } });
      }
    }
    if (running || autopilot || practicing) step(dt);
  });

  function showPitch(st) {
    if (pitchEl.hidden) return;
    if (!voiced) { pd.style.opacity = '0'; return; }
    pd.style.opacity = '1';
    const span = (st >= 0 ? spans()[0] : spans()[1]) + 0.5;
    const y = st == null ? 0 : clamp(st / span, -1.15, 1.15);
    pd.style.top = `${50 - y * 42}%`;
    pd.classList.toggle('flat', st == null);
    pd.classList.toggle('turning', Math.abs(boat.turn) > 0.05);
  }

  function landAt(x, y) { for (const L of land) if (inRing(L, x, y)) return L.country; return null; }

  // ---------- one step of the simulation ----------
  function step(dt) {
    clock += dt;
    const near = route.nearest(boat.x, boat.y);
    sBoat = near.s;
    // the way ahead: a point a couple of seconds along the route
    const guide = route.at(near.s + V * 2);
    const want = Math.atan2(guide.x - boat.x, guide.y - boat.y);
    const off = wrapAng(want - boat.th);
    // speed: the aah fills the sail; resting drifts slowly; a bump stops the boat for a moment
    let target = voiced ? V : V * 0.15;
    if (bump) { bump.t -= dt; target = 0; if (bump.t <= 0) { if (bump.steady) steady(); else bump = null; } }
    if (arrived) target = 0;
    boat.spd += (target - boat.spd) * (1 - Math.exp(-dt / (voiced ? 0.8 : 1.5)));
    // steering: your pitch, plus a gentle tide back towards the route (not while practising)
    const moving = 0.4 + 0.6 * clamp(boat.spd / V);
    let rate = boat.turn * OMEGA * moving;
    // The keel follows the route by itself; a deliberate slide the other way still wins.
    if (!practicing) rate += Math.sign(off) * Math.min(Math.abs(off) / 0.5, 1) * TIDE * (boat.turn * off < 0 ? 1 - 0.7 * Math.abs(boat.turn) : 1);
    if (!arrived) boat.th = wrapAng(boat.th + rate * dt);
    const nx = boat.x + Math.sin(boat.th) * boat.spd * dt, ny = boat.y + Math.cos(boat.th) * boat.spd * dt;
    // arrival
    const dEnd = Math.hypot(route.end[0] - boat.x, route.end[1] - boat.y);
    const arriveR = Math.max(S0 * 0.3, V * 1.2);
    if (!arrived && running && dEnd < arriveR) { arrived = true; }
    if (arrived) {
      boat.x += (route.end[0] - boat.x) * (1 - Math.exp(-dt / 0.8));
      boat.y += (route.end[1] - boat.y) * (1 - Math.exp(-dt / 0.8));
    } else {
      // land? (not right by the start or the finish, where harbours are fiddly)
      const dStart = Math.hypot(route.start[0] - nx, route.start[1] - ny);
      // (and never right on the route line, so narrow straits are safe)
      const hit = running && !bump && near.d > Math.min(S0 * 0.06, 0.08) && dEnd > arriveR * 1.6 && dStart > S0 * 0.4 ? landAt(nx + Math.sin(boat.th) * S0 * 0.03, ny + Math.cos(boat.th) * S0 * 0.03) : null;
      // touching the destination's own coast close to the port counts as arriving
      if (hit && hit.id === stop.id && dEnd < arriveR * 4) arrived = true;
      else if (hit) onBump(hit);
      else if (!bump) { boat.x = nx; boat.y = ny; }
    }
    if (boat.spd > V * 0.1) { trail.push({ x: boat.x, y: boat.y, t: clock }); }
    while (trail.length && clock - trail[0].t > 3) trail.shift();
    // pirates sail the route at a steady pace
    if (running && !pirates.done) {
      pirates.s += V * PIRATE * dt;
      if (pirates.s >= route.len) {
        pirates.s = route.len; pirates.done = true;
        if (running && !arrived) { msg.textContent = '🏴‍☠️ Pirates got there first!'; tone({ freq: 220, to: 150, dur: 0.5, type: 'sawtooth', vol: 0.05 }); }
      }
    }
    // camera: follows the boat, zooms out on open water and in near ports
    const dPort = Math.min(dEnd, Math.hypot(route.start[0] - boat.x, route.start[1] - boat.y));
    // near land, frame it on the side; out on the open sea, pull back to show more of the map
    const zoom = 0.5 + 0.5 * clamp(dPort / (S0 * 2.5));
    const landFit = clamp(nearLand * 1.7, S0 * 0.8, S0 * 1.7);
    cam.S += (landFit * zoom - cam.S) * (1 - Math.exp(-dt / 2.5));
    cam.x = boat.x; cam.y = boat.y;
    cam.th += wrapAng(boat.th - cam.th) * (1 - Math.exp(-dt / 0.45));
    // hud
    bdot.style.left = `${clamp(sBoat / route.len) * 100}%`;
    pdot.style.left = `${clamp(pirates.s / route.len) * 100}%`;
    // lost? point the way
    if (running && !arrived && Math.abs(off) > 65 * RAD) lostMs += dt * 1000; else lostMs = 0;
    lost.hidden = lostMs < 1200;
    if (!lost.hidden) lost.style.transform = `translateX(-50%) rotate(${off}rad)`;
    if (running && !arrived && !bump && lostMs > 2500 && !pirates.done) msg.textContent = off > 0 ? 'Slide higher ➡️' : 'Slide lower ⬅️';
    else if (running && !arrived && !bump && lostMs === 0 && /^Slide (higher|lower)/.test(msg.textContent)) msg.textContent = '';
    // lost for a while, or far off the route: STEADY by itself
    farMs = running && !arrived && near.d > S0 * 1.5 ? farMs + dt * 1000 : 0;
    if (running && !arrived && !bump && (lostMs > 6000 || farMs > 5000)) steady();
    // a soft sea sound now and then while sailing
    waveT += dt;
    if (boat.spd > V * 0.3 && waveT > 2.6) { waveT = 0; noise({ dur: 1.2, from: 300, to: 900, vol: 0.02, q: 0.6 }); }
  }

  // A bump: The Mongoose stops for a moment (the pirates sail on), then STEADY puts her back on course.
  function onBump(country) {
    bumps++;
    boat.spd = 0;
    bump = { t: 1.4, steady: true };
    tone({ freq: 140, to: 60, dur: 0.35, type: 'triangle', vol: 0.35 }); noise({ dur: 0.3, from: 900, to: 300, vol: 0.08 });
    const own = country.id === stop.id;
    if (!own && state.coins > 0) { fines++; state.coins--; coinsEl.textContent = state.coins; coinsEl.parentElement.classList.add('bump'); setTimeout(() => coinsEl.parentElement.classList.remove('bump'), 700); }
    msg.textContent = `${flagOf(country.id)} Bump!${!own && fines ? ' 🪙 −1' : ''}`;
    setTimeout(() => { if (alive && /Bump/.test(msg.textContent)) msg.textContent = ''; }, 2600);
  }
  // STEADY: back onto the route, pointing the right way.
  let farMs = 0;
  function steady() {
    const n = route.nearest(boat.x, boat.y), p = route.at(Math.min(route.len * 0.98, n.s + V * 0.5));
    boat.x = p.x; boat.y = p.y; boat.th = p.dir; boat.turn = 0;
    cam.x = p.x; cam.y = p.y; cam.th = p.dir;
    trail = []; lostMs = 0; farMs = 0; bump = null;
    if (/^Slide/.test(msg.textContent)) msg.textContent = '';
    banner.hidden = false; banner.classList.remove('show'); void banner.offsetWidth; banner.classList.add('show');
    clearTimeout(steady.t); steady.t = setTimeout(() => { banner.hidden = true; }, 1400);
    tone({ freq: 392, dur: 0.18, type: 'triangle', vol: 0.2 }); tone({ freq: 523, dur: 0.3, type: 'triangle', vol: 0.2, delay: 0.15 });
  }
  steadyBtn.onclick = () => { if (running && !arrived) steady(); };

  // ---------- 3D-ish drawing ----------
  // A camera just behind and above the boat, looking ahead; the map is flat, land is raised a little.
  const TILT = Math.atan2(0.84, 1) - 14 * RAD;
  const cosA = Math.cos(TILT), sinA = Math.sin(TILT);
  let F = 300, sc = 0, cc = 1, D = 1, HC = 1, NEAR = 0.05;
  function setCam() {
    F = H * 0.85; D = cam.S; HC = cam.S * 0.84; NEAR = cam.S * 0.08;
    sc = Math.sin(cam.th); cc = Math.cos(cam.th);
  }
  // world (x, y, height) -> camera space [x, up, depth]
  function toCam(px, py, pz = 0) {
    const dx = px - cam.x, dy = py - cam.y;
    const f = dx * sc + dy * cc, r = dx * cc - dy * sc;
    const vy = f + D, vz = pz - HC;
    return [r, vy * sinA + vz * cosA, vy * cosA - vz * sinA];
  }
  const sx = (c) => W / 2 + (F * c[0]) / c[2];
  const sy = (c) => H / 2 - (F * c[1]) / c[2];
  function screen(px, py, pz = 0) { const c = toCam(px, py, pz); return c[2] > NEAR ? { x: sx(c), y: sy(c), z: c[2] } : null; }

  // Trace a land ring into the current path, clipped at the near plane.
  function traceRing(L, pz) {
    let prev = toCam(L.xs[L.n - 1], L.ys[L.n - 1], pz), first = true;
    const put = (c) => { const x = sx(c), y = sy(c); if (first) { g.moveTo(x, y); first = false; } else g.lineTo(x, y); };
    for (let i = 0; i < L.n; i++) {
      const cur = toCam(L.xs[i], L.ys[i], pz);
      const pin = prev[2] > NEAR, cin = cur[2] > NEAR;
      if (pin !== cin) {
        const t = (NEAR - prev[2]) / (cur[2] - prev[2]);
        put([prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t, NEAR]);
      }
      if (cin) put(cur);
      prev = cur;
    }
    if (!first) g.closePath();
  }

  function draw() {
    setCam();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const now = performance.now() / 1000;
    const hy = H / 2 - F * Math.tan(TILT);
    // sky and sea
    const sky = g.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#7cc8ff'); sky.addColorStop(1, '#dff3ff');
    g.fillStyle = sky; g.fillRect(0, 0, W, hy + 1);
    g.fillStyle = '#ffd54a'; g.beginPath(); g.arc(W * 0.8, hy * 0.45, Math.max(8, hy * 0.3), 0, Math.PI * 2); g.fill();
    const sea = g.createLinearGradient(0, hy, 0, H);
    sea.addColorStop(0, '#9fdcf7'); sea.addColorStop(0.35, '#45ace6'); sea.addColorStop(1, '#1f7fc8');
    g.fillStyle = sea; g.fillRect(0, hy, W, H - hy);
    drawWaves(now);
    drawTrail();
    drawRouteArrows();
    // land: shallows, cliff, then the raised top
    const R = cam.S * 9, vis = [];
    for (const L of land) if (L.x1 > cam.x - R && L.x0 < cam.x + R && L.y1 > cam.y - R && L.y0 < cam.y + R) vis.push(L);
    const hL = cam.S * 0.035;
    g.lineJoin = 'round';
    g.beginPath(); for (const L of vis) traceRing(L, 0);
    g.strokeStyle = 'rgba(190,240,255,.75)'; g.lineWidth = 9; g.stroke();
    g.fillStyle = '#b08a4e'; g.fill();
    for (const L of vis) {
      g.beginPath(); traceRing(L, hL);
      g.fillStyle = L.country.color; g.fill();
      g.strokeStyle = '#f6e3a6'; g.lineWidth = 2; g.stroke();
    }
    // haze near the horizon
    const fog = g.createLinearGradient(0, hy, 0, hy + H * 0.14);
    fog.addColorStop(0, 'rgba(223,243,255,1)'); fog.addColorStop(1, 'rgba(223,243,255,0)');
    g.fillStyle = fog; g.fillRect(0, hy, W, H * 0.14);
    // things standing up, far to near: flags, the port, pirates, the boat
    const items = [];
    const bp = screen(boat.x, boat.y, 0);
    if (bp) boatZ = bp.z;
    for (const fl of flags) { const p = screen(fl.x, fl.y, hL); if (p) items.push({ z: p.z, draw: () => drawFlag(p, fl) }); }
    const port = screen(route.end[0], route.end[1], 0); if (port) items.push({ z: port.z, draw: () => drawPort(port, now) });
    const pp = route.at(pirates.s), side = cam.S * 0.12;
    const pr = screen(pp.x - Math.cos(pp.dir) * side, pp.y + Math.sin(pp.dir) * side, 0);
    if (pr && pirates.s > 0 && pr.z > boatZ * 0.8) items.push({ z: pr.z, draw: () => drawShip(pr, now, true, wrapAng(pp.dir - cam.th)) });
    if (bp) items.push({ z: bp.z, draw: () => drawShip(bp, now, false, wrapAng(boat.th - cam.th)) });
    items.sort((a, b) => b.z - a.z).forEach((it) => it.draw());
    // update the passing-country flags now and then
    flagT -= 1 / 60;
    if (flagT <= 0) { flagT = 0.5; pickFlags(vis); }
  }
  let boatZ = 1;
  function depthScale(p) { return boatZ / p.z; }

  function drawWaves(now) {
    const sp = Math.pow(2, Math.round(Math.log2(cam.S * 0.16)));
    const R = cam.S * 2.6;
    const i0 = Math.floor((cam.x - R) / sp), i1 = Math.ceil((cam.x + R) / sp);
    const j0 = Math.floor((cam.y - R) / sp), j1 = Math.ceil((cam.y + R) / sp);
    g.strokeStyle = '#fff'; g.lineCap = 'round';
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const hsh = Math.sin(i * 127.1 + j * 311.7) * 43758.5, r1 = hsh - Math.floor(hsh), r2 = (hsh * 7.31) % 1;
      const wx = (i + r1) * sp, wy = (j + Math.abs(r2)) * sp;
      const c = toCam(wx, wy, 0);
      if (c[2] < NEAR * 2) continue;
      const k = F / c[2], x = sx(c), y = sy(c);
      if (x < -20 || x > W + 20 || y < 0 || y > H) continue;
      const a = 0.5 + 0.5 * Math.sin(now * 1.6 + r1 * 6.28);
      const w = sp * 0.22 * k;
      if (w < 1.5) continue;
      g.globalAlpha = a * 0.55 * clamp(w / 8);
      g.lineWidth = Math.max(1, w * 0.12);
      g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y - w * 0.35, x, y); g.quadraticCurveTo(x + w / 2, y - w * 0.35, x + w, y); g.stroke();
    }
    g.globalAlpha = 1;
  }
  function drawTrail() {
    if (trail.length < 2) return;
    g.lineCap = 'round';
    for (let i = 1; i < trail.length; i++) {
      const a = screen(trail[i - 1].x, trail[i - 1].y), b = screen(trail[i].x, trail[i].y);
      if (!a || !b) continue;
      const age = clock - trail[i].t;
      g.strokeStyle = `rgba(255,255,255,${0.55 * (1 - age / 3)})`;
      g.lineWidth = Math.max(1, (F / b.z) * cam.S * 0.012 * (1 + age * 0.8));
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
  }
  // Golden arrows lying on the water along the way ahead.
  function drawRouteArrows() {
    const step = cam.S * 0.5, s0 = Math.ceil((sBoat + cam.S * 0.25) / step) * step;
    for (let s = s0; s < Math.min(route.len - cam.S * 0.2, sBoat + cam.S * 4); s += step) {
      const p = route.at(s), w = cam.S * 0.09, fx = Math.sin(p.dir), fy = Math.cos(p.dir);
      const pts = [[p.x + fx * w, p.y + fy * w], [p.x - fx * w * 0.6 + fy * w, p.y - fy * w * 0.6 - fx * w], [p.x - fx * w * 0.1, p.y - fy * w * 0.1], [p.x - fx * w * 0.6 - fy * w, p.y - fy * w * 0.6 + fx * w]];
      const sp = pts.map(([x, y]) => screen(x, y, 0));
      if (sp.some((q) => !q)) continue;
      const fade = clamp(1.4 - (s - sBoat) / (cam.S * 4));
      g.globalAlpha = 0.85 * fade;
      g.fillStyle = '#ffd54a'; g.strokeStyle = '#c58f00'; g.lineWidth = 1.5;
      g.beginPath(); sp.forEach((q, i) => (i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); g.fill(); g.stroke();
    }
    g.globalAlpha = 1;
  }
  // The nearest bit of coast of the countries around you gets a flag on a pole.
  function pickFlags(vis) {
    const best = new Map(), R = cam.S * 2.5;
    nearLand = Infinity;
    for (const L of vis) {
      const id = L.country.id;
      if (L.country.treasure) continue;
      for (let i = 0; i < L.n; i += 2) {
        const d = Math.hypot(L.xs[i] - boat.x, L.ys[i] - boat.y);
        if (d < nearLand) nearLand = d;
        if (d < R && (!best.has(id) || d < best.get(id).d)) best.set(id, { d, x: L.xs[i], y: L.ys[i], id, name: L.country.name });
      }
    }
    const list = [...best.values()].sort((a, b) => a.d - b.d).slice(0, 3);
    // keep a flag still if its country is still near, so they don't jump about
    flags = list.map((n) => { const old = flags.find((f) => f.id === n.id); return old && Math.hypot(old.x - n.x, old.y - n.y) < cam.S * 0.6 ? old : n; });
  }
  function drawFlag(p, fl) {
    const k = clamp(depthScale(p), 0.35, 1.6), hgt = 60 * k;
    g.strokeStyle = '#5a3a1a'; g.lineWidth = Math.max(1.5, 3 * k);
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x, p.y - hgt); g.stroke();
    g.font = `${Math.round(30 * k)}px sans-serif`; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(flagOf(fl.id), p.x + 1, p.y - hgt + 12 * k);
    if (k > 0.55) {
      g.font = `700 ${Math.round(13 * k + 3)}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top';
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(fl.name, p.x, p.y + 3); g.fillStyle = '#17242c'; g.fillText(fl.name, p.x, p.y + 3);
    }
  }
  function drawPort(p, now) {
    const k = clamp(depthScale(p), 0.3, 2.2);
    // pulsing ring on the water
    const rr = cam.S * (0.18 + 0.04 * Math.sin(now * 3));
    g.strokeStyle = 'rgba(255,213,74,.9)'; g.lineWidth = 3; g.beginPath();
    for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, q = screen(route.end[0] + Math.cos(a) * rr, route.end[1] + Math.sin(a) * rr); if (!q) continue; i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); }
    g.stroke();
    // a little lighthouse with the destination's flag on top
    const s = 34 * k;
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(p.x - s * 0.35, p.y); g.lineTo(p.x - s * 0.22, p.y - s * 1.6); g.lineTo(p.x + s * 0.22, p.y - s * 1.6); g.lineTo(p.x + s * 0.35, p.y); g.closePath(); g.fill();
    g.fillStyle = '#e94b4b'; g.fillRect(p.x - s * 0.31, p.y - s * 0.55, s * 0.62, s * 0.3); g.fillRect(p.x - s * 0.26, p.y - s * 1.2, s * 0.52, s * 0.28);
    g.fillStyle = '#ffd54a'; g.save(); g.shadowColor = '#ffd54a'; g.shadowBlur = 14 * k; g.beginPath(); g.arc(p.x, p.y - s * 1.75, s * 0.18, 0, Math.PI * 2); g.fill(); g.restore();
    g.font = `${Math.round(32 * k)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'bottom';
    g.fillText(stop.flag, p.x, p.y - s * 1.95);
  }
  // A sailboat seen from behind: ours (white sail, purple teddy) or the pirates' (black sail).
  function drawShip(p, now, pirate, rel) {
    const base = Math.min(W * 0.36, H * 0.24);
    const k = pirate ? clamp(depthScale(p), 0.12, 1.1) : 1;
    const s = base * k;
    const bob = Math.sin(now * 2.1 + (pirate ? 1 : 0)) * s * 0.025;
    const roll = (pirate ? 0 : -boat.turn * 0.22) + Math.sin(now * 1.4 + (pirate ? 2 : 0)) * 0.05;
    const fill = pirate ? 1 : clamp(boat.spd / V);
    g.save(); g.translate(p.x, p.y + bob); g.rotate(roll);
    // shadow and splash
    g.fillStyle = 'rgba(0,40,80,.25)'; g.beginPath(); g.ellipse(0, s * 0.02, s * 0.36, s * 0.07, 0, 0, Math.PI * 2); g.fill();
    if (!pirate && boat.spd > V * 0.2) {
      g.fillStyle = 'rgba(255,255,255,.8)';
      for (let i = 0; i < 4; i++) { const t = now * 6 + i * 1.7; g.beginPath(); g.arc((i % 2 ? 1 : -1) * s * (0.3 + 0.05 * Math.sin(t)), -s * 0.02, s * (0.035 + 0.015 * Math.sin(t * 1.3)), 0, Math.PI * 2); g.fill(); }
    }
    // hull (stern view, turned a little with the boat's heading)
    const tw = Math.cos(rel) * 0.15 + 0.85;
    g.save(); g.scale(tw, 1);
    const hull = g.createLinearGradient(0, -s * 0.2, 0, 0);
    hull.addColorStop(0, pirate ? '#6b4423' : '#ffffff'); hull.addColorStop(1, pirate ? '#3b2412' : '#c9d6e3');
    g.fillStyle = hull;
    g.beginPath(); g.moveTo(-s * 0.36, -s * 0.2); g.lineTo(s * 0.36, -s * 0.2); g.quadraticCurveTo(s * 0.3, 0, 0, s * 0.01); g.quadraticCurveTo(-s * 0.3, 0, -s * 0.36, -s * 0.2); g.fill();
    g.fillStyle = pirate ? '#2a1a0c' : '#e94b4b'; g.fillRect(-s * 0.35, -s * 0.2, s * 0.7, s * 0.035);
    if (!pirate) { g.fillStyle = '#3a9ae6'; g.fillRect(-s * 0.33, -s * 0.12, s * 0.66, s * 0.025); }
    g.restore();
    // mast and sail: a full sail curves out with the aah, a slack one hangs flatter
    g.strokeStyle = pirate ? '#3b2412' : '#7a5230'; g.lineWidth = Math.max(1.5, s * 0.025);
    g.beginPath(); g.moveTo(0, -s * 0.19); g.lineTo(0, -s * 0.95); g.stroke();
    const belly = s * (0.05 + 0.16 * fill) * (pirate ? 1 : 1) + Math.sin(now * (fill > 0.5 ? 3 : 7)) * s * 0.01 * (1 - fill);
    g.fillStyle = pirate ? '#1e2328' : fill > 0.3 ? '#ffffff' : '#eef2f6';
    g.strokeStyle = pirate ? '#000' : '#b8c8d8'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(s * 0.02, -s * 0.92); g.quadraticCurveTo(s * 0.02 + belly * 2.2, -s * 0.6, s * 0.3, -s * 0.26); g.lineTo(s * 0.02, -s * 0.26); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-s * 0.02, -s * 0.85); g.quadraticCurveTo(-s * 0.02 - belly * 1.4, -s * 0.6, -s * 0.2, -s * 0.3); g.lineTo(-s * 0.02, -s * 0.3); g.closePath(); g.fill(); g.stroke();
    if (pirate) {
      g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 0.12, -s * 0.55, s * 0.05, 0, Math.PI * 2); g.fill();
      g.fillRect(s * 0.095, -s * 0.52, s * 0.05, s * 0.04);
      g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, s * 0.015); g.beginPath(); g.moveTo(s * 0.05, -s * 0.43); g.lineTo(s * 0.19, -s * 0.4); g.moveTo(s * 0.19, -s * 0.46); g.lineTo(s * 0.05, -s * 0.38); g.stroke();
      g.fillStyle = '#17242c'; g.beginPath(); g.moveTo(0, -s * 0.95); g.lineTo(s * 0.12, -s * 0.91); g.lineTo(0, -s * 0.87); g.fill();
    } else {
      // pennant (no figure at the helm: faces only where they teach a movement)
      g.fillStyle = '#ffd54a'; g.beginPath(); g.moveTo(0, -s * 0.95); g.lineTo(s * 0.12 + Math.sin(now * 5) * s * 0.01, -s * 0.92); g.lineTo(0, -s * 0.89); g.fill();
    }
    g.restore();
  }
  (function loop() { if (!alive) return; draw(); requestAnimationFrame(loop); })();

  // ---------- the passport card ----------
  function showCard(html) { card.classList.remove('with-result'); card.innerHTML = html; card.hidden = false; }
  const hideCard = () => { card.hidden = true; card.classList.remove('with-result'); card.replaceChildren(); };

  // ---------- the guide's voice: Sarah-Jane's aah, sliding up or down (pitch-shifted) ----------
  // The mic is held while it plays, so it can never count as the player.
  async function guideAah(from = 1, to = 1) {
    inputGate.held++;
    const a = new Audio('media/sarah-aah.mp3');
    a.preservesPitch = false; a.mozPreservesPitch = false; a.webkitPreservesPitch = false;
    a.playbackRate = from;
    duo.guide.el.classList.add('aahing');
    const t0 = performance.now();
    let raf = 0;
    const anim = (now) => {
      const k = clamp((now - t0 - 700) / 1300);  // steady for 0.7 s, then slide
      const r = from + (to - from) * k, up = to > from ? k : to < from ? -k : 0;
      try { a.playbackRate = r; } catch { /* some browsers refuse odd rates */ }
      duo.guide.set({ open: 0.85 + 0.05 * Math.sin(now / 80), smileL: 0.15, smileR: 0.15, raise: Math.max(0, up), look: { x: 0, y: -up } });
      raf = requestAnimationFrame(anim);
    };
    raf = requestAnimationFrame(anim);
    await Promise.race([a.play().catch(() => {}), sleep(1200)]);
    await sleep(2300);
    for (let v = 1; v > 0; v -= 0.2) { a.volume = Math.max(0, v); await sleep(40); }
    a.pause();
    cancelAnimationFrame(raf);
    duo.guide.el.classList.remove('aahing');
    duo.guide.set({ smileL: 0.5, smileR: 0.5 });
    await sleep(150);
    inputGate.held = Math.max(0, inputGate.held - 1);
  }

  // ---------- teaching (demo, grey): the guide shows, the boat does it ----------
  const LESSONS = [
    { say: 'Aah to sail ⛵', v: true, turn: 0, from: 1, to: 1 },
    { say: 'Rest… drift', v: false, turn: 0 },
    { say: 'Aah… slide higher ➡️', v: true, turn: 0.9, from: 1, to: 1.19 },
    { say: 'Aah… slide lower ⬅️', v: true, turn: -0.9, from: 1, to: 0.84 },
  ];
  async function teach() {
    const endDemo = demoMode(el);
    teachEl.hidden = false;
    duo.turn('guide');
    let cur = LESSONS[0], t0 = 0;
    // the boat turns once the guide's aah starts to slide
    autopilot = () => ({ voiced: cur.v, turn: performance.now() - t0 > 900 ? cur.turn : 0 });
    for (const p of LESSONS) {
      if (!alive) break;
      cur = p; t0 = performance.now(); cue(p.say);
      if (p.v) await guideAah(p.from, p.to); else await sleep(2500);
      await sleep(400);
    }
    autopilot = null;
    endDemo();
    cue('');
  }

  // ---------- practice (your turn, once a day): aah, slide higher, slide lower ----------
  async function practice() {
    practicing = true;
    const tasks = [
      { say: 'Aah', from: 1, to: 1, ok: () => voiced, need: 1500 },
      { say: 'Aah… slide higher ➡️', from: 1, to: 1.19, ok: () => boat.turn > 0.4, need: 600 },
      { say: 'Aah… slide lower ⬅️', from: 1, to: 0.84, ok: () => boat.turn < -0.4, need: 600 },
    ];
    let hi = 0, lo = 0;
    const hz = [];
    for (const tk of tasks) {
      if (!alive) return;
      mirror = false; duo.you.set({}); duo.turn('guide'); cue(tk.say);
      await guideAah(tk.from, tk.to);
      if (!alive) return;
      duo.turn('you'); mirror = true; cue('Your turn!');
      let okMs = 0, waited = 0, last = performance.now();
      while (alive && okMs < tk.need && waited < 15000) {
        await sleep(40);
        const now = performance.now(), dt = now - last; last = now; waited += dt;
        if (tk.ok()) okMs += dt;
        if (pSt != null) { hi = Math.max(hi, pSt); lo = Math.min(lo, pSt); }
        const f = app.engine.lastFrame;
        if (f && voiced && f.pitchHz > 0 && f.pitchConf > 0.75) hz.push(f.pitchHz);
      }
      if (!alive) return;
      if (okMs >= tk.need) { sfx.pop(); cue('✓ Great!'); } else cue('Nearly! On we go');
      await sleep(1300);
    }
    mirror = false; practicing = false;
    duo.turn('both');
    // Your comfortable slide, so a full turn only ever needs part of it.
    pcal = { usualHz: median(hz) || 0, highSt: hi > 0.6 ? Math.min(6, hi) : 2, lowSt: lo < -0.6 ? Math.max(-6, lo) : -2 };
    app.store.addCalibration('pitch', pcal);
  }

  // ---------- arriving: stamp, tile, and maybe the big reveal ----------
  async function arrive(beat) {
    running = false;
    const isTreasure = stop === TREASURE;
    if (!replay) {
      state.done = legIdx + 1;
      state.day = today();
      if (!isTreasure) state.stamps = [...(state.stamps || []), stop.id];
    }
    const earned = isTreasure ? 50 : beat ? 10 : 5;
    state.coins += earned;
    saveState(app, state);
    coinsEl.textContent = state.coins;
    msg.textContent = `${stop.flag} ${stop.place}!`;
    sfx.fanfare();
    await sleep(1800);
    if (!alive) return;
    if (isTreasure) {
      // Rio: the Cobra Baddy slithers off into the bush and leaves the necklace; the pirates shake their fists.
      await playFinale($(el, '.tower-stage'));
      if (!alive) return;
      showCard(`<div class="vy-treasure"><canvas class="vy-neck" width="360" height="360"></canvas><div class="vy-found">King Cobra found!</div><div class="vy-coins">🪙 +${earned}</div></div>`);
      const nc = card.querySelector('.vy-neck'), ng = nc.getContext('2d'), nt0 = performance.now();
      const spin = (now) => { if (!alive || !nc.isConnected) return; ng.clearRect(0, 0, 360, 360); drawNecklace(ng, 180, 205, 230, (now - nt0) / 1000); requestAnimationFrame(spin); };
      requestAnimationFrame(spin);
      sfx.levelUp();
      await sleep(3500);
    } else {
      const shown = { ...state, done: replay ? state.done : legIdx }; // before this stop's tile...
      showCard(passportHtml(shown));
      await sleep(900);
      if (!alive) return;
      card.innerHTML = passportHtml(replay ? state : { ...state, done: legIdx + 1 }, { newIdx: legIdx });
      sfx.pop();
      await sleep(1800);
      if (!replay && legIdx === STOPS.length - 1) {
        // all nine: flip the tiles over to show Treasure Island
        card.querySelector('.vy-grid').classList.add('flipped');
        sfx.levelUp();
        msg.textContent = '🐍 To Rio!';
        await sleep(3800);
      } else {
        // The result goes on the card itself (big, above the passport), so nothing can cover it.
        card.classList.add('with-result');
        card.insertAdjacentHTML('afterbegin', `<div class="vy-result">${beat ? '🏆 You beat the pirates!' : '🏴‍☠️ Pirates won this time'} <span>🪙 +${earned}</span></div>`);
        msg.textContent = '';
        await sleep(2600);
      }
    }
    if (!alive) return;
    const summary = { leg: legIdx + 1, stop: stop.id, stamps: Math.min(state.done, STOPS.length), beatPirates: beat, bumps, fines, coins: state.coins, earned, time: Math.round(clock), level, replay, treasure: isTreasure };
    const progress = recordGame('voyage', summary);
    app.go('results', { game: 'voyage', summary, progress });
  }

  (async () => {
    // A new voyage opens with the story: the necklace stolen, Pirate Peg, The Mongoose sets off.
    if (legIdx === 0 && !replay) {
      await playStory($(el, '.tower-stage'), { from: START.name, fromFlag: START.flag, to: stop.place, toFlag: stop.flag });
      if (!alive) return;
    }
    // The clue card: your passport so far and where today's stop is. ">>" moves on.
    showCard(passportHtml(state, { next: replay ? null : stop, tomorrow: replay }));
    if (replay) msg.textContent = `${stop.flag} Sail again?`;
    await continueTap(card);
    if (!alive) return;
    msg.textContent = '';
    hideCard();
    app.engine.audio.pitchOn = true;
    // How to steer: the guide shows (grey demo), then one PLAY.
    await teach();
    resetBoat();
    if (!alive) return;
    await waitTap(el);
    if (!alive) return;
    pitchEl.hidden = false;
    // Practise once a day (your turn, with the two faces), then off you go.
    if (!pcal) { await practice(); resetBoat(); }
    if (!alive) return;
    teachEl.hidden = true;
    await waitForQuiet(app, gate, () => alive);
    running = true;
    steadyBtn.hidden = false;
    msg.textContent = `${stop.flag} ${stop.place}`;
    setTimeout(() => { if (alive && msg.textContent === `${stop.flag} ${stop.place}`) msg.textContent = ''; }, 3000);
    while (alive && !arrived) await sleep(100);
    if (!alive) return;
    steadyBtn.hidden = true;
    const beat = !pirates.done;
    await sleep(1200);
    pitchEl.hidden = true;
    await arrive(beat);
  })();

  return () => { alive = false; app.engine.audio.pitchOn = false; duo.stop(); unsub(); window.removeEventListener('resize', resize); };
}
