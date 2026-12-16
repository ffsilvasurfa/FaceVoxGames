// Aah Mini-golf. Hold an 'aah' to putt: the longer you sustain it, the further the ball rolls.
// A dotted aim line grows up the green while you hold, so you can see when to stop.
// 5 holes, each further away; 3 tries per hole. Score: 3 points for a hole in one, 2, 1, or 0.
// Gentle on volume: any aah at normal speaking level counts.
import { waitTap } from '../ui/ready.js';
import { h, $, sleep } from '../ui/dom.js';
import { CONFIG } from '../config.js';
import { recordGame, gameLevel } from '../progress.js';
import { Feedback } from '../ui/feedback.js';
import { createDial } from '../ui/dial.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';
import { createLevelBar } from '../ui/levelbar.js';
import { sfx } from '../ui/sound.js';

const W = 300, H = 520, TEE = 480, TOP = 40;
// Dark flag with yellow stripes: stands out from the green by shade and texture, not just colour.
export const FLAG_PATTERN = '<pattern id="flagstripes" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#1d2433"/><rect width="5" height="10" fill="#ffd23f"/></pattern>';

export function golf(app, { cal }) {
  const G = CONFIG.golf, A = CONFIG.aah;
  const gate = voiceGate(cal, app.engine);
  const pxPerS = (TEE - TOP) / G.fieldS;
  let dir = { x: 0, y: -1 }; // direction of the next putt
  let origin = { x: W / 2, y: TEE }; // where the ball is now (the tee, or where it stopped on a crazy-golf hole)
  let wall = null; // crazy-golf obstacle { x, y, w, h }, or null on a straight hole
  const inWall = (p, pad = 13) => wall && p.x > wall.x - pad && p.x < wall.x + wall.w + pad && p.y > wall.y - pad && p.y < wall.y + wall.h + pad;
  const onGreen = (p) => p.x >= 26 && p.x <= W - 26 && p.y >= TOP - 10 && p.y <= TEE + 10;
  // Where the ball ends up after `sec` seconds of aah from `origin`: it stops at the edge of the green or at the wall.
  const at = (sec, from = origin, d0 = dir) => {
    const d = Math.min(sec, G.fieldS) * pxPerS;
    let p = { ...from };
    for (let t = 0; t <= d; t += 2) {
      const n = { x: from.x + d0.x * t, y: from.y + d0.y * t };
      if (!onGreen(n) || inWall(n)) break;
      p = n;
    }
    return p;
  };
  // Is the straight line from a to b blocked by the wall?
  const blocked = (a, b) => {
    const L = Math.hypot(b.x - a.x, b.y - a.y);
    for (let t = 0; t <= L; t += 3) if (inWall({ x: a.x + (b.x - a.x) * t / L, y: a.y + (b.y - a.y) * t / L })) return true;
    return false;
  };
  const unit = (a, b) => { const L = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / L, y: (b.y - a.y) / L }; };
  // The hole gets a little smaller as the player's Golf level rises.
  const tol = Math.max(0.25, G.toleranceS - 0.04 * (gameLevel('golf') - 1));
  const tolPx = tol * pxPerS;

  const el = h(`
    <section class="screen golf">
      <div class="golf-top"><div class="counter" id="hole"></div></div>
      <div class="golf-field">
        <svg viewBox="0 0 ${W} ${H}" class="green" aria-hidden="true">
          <defs><pattern id="stripes" width="60" height="60" patternUnits="userSpaceOnUse">
            <rect width="60" height="30" fill="#5cc46a"/><rect y="30" width="60" height="30" fill="#52b860"/></pattern>
            <pattern id="bricks" width="24" height="12" patternUnits="userSpaceOnUse"><rect width="24" height="12" fill="#e07a3f"/><path d="M0 6H24M12 0V6M0 6V12M24 6V12" stroke="#a8532a" stroke-width="2"/></pattern>
            ${FLAG_PATTERN}</defs>
          <rect x="10" y="10" width="${W - 20}" height="${H - 20}" rx="60" fill="url(#stripes)" stroke="#3d9a4a" stroke-width="6"/>
          <circle id="zone" r="${Math.max(tolPx, 22)}" fill="#fff59a" opacity=".55" stroke="#fff" stroke-width="4" stroke-dasharray="8 8" class="golf-zone"/>
          <g id="wall" style="display:none"><rect id="wallside" fill="#8a4b2a"/><rect id="walltop" fill="url(#bricks)" stroke="#5e3118" stroke-width="3" rx="5"/></g>
          <circle id="cupring" r="21" fill="#fff"/>
          <circle id="cup" r="16" fill="#1d3b22"/>
          <g id="flag"><line x1="0" y1="0" x2="0" y2="-70" stroke="#fff" stroke-width="4"/><path d="M0 -70 L40 -58 L0 -46Z" fill="url(#flagstripes)" stroke="#1d2433" stroke-width="2"/></g>
          <line id="aim" x1="${W / 2}" x2="${W / 2}" y1="${TEE}" y2="${TEE}" stroke="#fff" stroke-width="6" stroke-dasharray="2 14" stroke-linecap="round"/>
          <circle id="aimdot" cx="${W / 2}" cy="${TEE}" r="9" fill="none" stroke="#fff" stroke-width="4" opacity="0"/>
          <rect x="${W / 2 - 22}" y="${TEE - 4}" width="44" height="12" rx="6" fill="#3d9a4a"/>
          <g id="spares"></g>
          <circle id="ball" cx="${W / 2}" cy="${TEE}" r="12" fill="#fff" stroke="#9aa9b6" stroke-width="2"/>
        </svg>
        <div class="golf-dial" id="dialwrap"></div>
        <div id="lbwrap" class="golf-lb"></div>
      </div>
      <p class="feedback big" id="msg"></p>
    </section>`);
  app.root.append(el);
  const q = (s) => $(el, s);
  const ball = q('#ball'), aim = q('#aim'), aimdot = q('#aimdot'), cup = q('#cup'), flag = q('#flag'), zone = q('#zone');
  const dial = createDial({ period: G.fieldS, size: 'small' });
  q('#dialwrap').append(dial.el);
  const lb = createLevelBar();
  q('#lbwrap').append(lb.el);
  const fb = new Feedback(q('#msg'), 2000);

  let alive = true, cur = null;
  const unsub = app.engine.onFrame((f) => {
    lb.update(f, gate.threshold(f));
    if (cur) track(cur, f);
  });

  function track(s, f) {
    const voiced = gate.voiced(f);
    if (s.phase === 'waiting' && voiced) { s.phase = 'voicing'; s.lastVoiced = f.now; fb.text(''); aimdot.setAttribute('opacity', 1); }
    if (s.phase !== 'voicing') return;
    if (voiced) {
      s.lastVoiced = f.now;
      s.ms += f.dt;
    }
    const p = at(s.ms / 1000);
    aim.setAttribute('opacity', 1);
    aim.setAttribute('x2', p.x); aim.setAttribute('y2', p.y);
    aimdot.setAttribute('cx', p.x); aimdot.setAttribute('cy', p.y);
    dial.update(s.ms / 1000, voiced ? 'good' : 'low');
    if (f.now - s.lastVoiced > A.endAfterSilenceMs) s.phase = 'ended';
  }

  const cupring = q('#cupring');
  let holePos = null;
  function setHole(p) {
    holePos = p;
    for (const n of [cup, cupring, zone]) { n.setAttribute('cx', p.x); n.setAttribute('cy', p.y); }
    flag.setAttribute('transform', `translate(${p.x} ${p.y})`);
    flag.style.opacity = 1;
  }
  function setWall(wl) {
    wall = wl;
    const g = q('#wall');
    g.style.display = wl ? '' : 'none';
    if (!wl) return;
    // a brick wall with a darker front face, for a 3D look
    const top = q('#walltop'), side = q('#wallside');
    for (const [n, dy] of [[top, 0], [side, 8]]) { n.setAttribute('x', wl.x); n.setAttribute('y', wl.y + dy); n.setAttribute('width', wl.w); n.setAttribute('height', wl.h); }
  }
  function placeHole(sec, angleDeg) {
    const a = (angleDeg * Math.PI) / 180;
    origin = { x: W / 2, y: TEE };
    setWall(null);
    dir = { x: Math.sin(a), y: -Math.cos(a) };
    setHole(at(sec));
  }
  // Crazy golf: the hole sits behind a wall, off to one side. Go round the wall's open end,
  // then the line turns by itself towards the hole from wherever the ball stopped.
  function placeDogleg(side) {
    origin = { x: W / 2, y: TEE };
    setWall(side < 0 ? { x: 10, y: 300, w: 168, h: 26 } : { x: W - 178, y: 300, w: 168, h: 26 });
    setHole({ x: W / 2 + side * 78, y: 118 });
    corner = { x: W / 2 - side * 80, y: 250 };
  }
  let corner = null;
  // Aim for the next putt: straight at the hole if nothing is in the way, otherwise round the wall.
  function aimNext() {
    if (!wall || !blocked(origin, holePos)) { dir = unit(origin, holePos); return 'hole'; }
    dir = unit(origin, corner); return 'corner';
  }
  // A faint arrow from the ball shows which way the next putt will go.
  function showGuide() {
    aim.setAttribute('x1', origin.x); aim.setAttribute('y1', origin.y);
    aim.setAttribute('x2', origin.x + dir.x * 60); aim.setAttribute('y2', origin.y + dir.y * 60);
    aim.setAttribute('opacity', 0.45);
    aimdot.setAttribute('cx', origin.x); aimdot.setAttribute('cy', origin.y); aimdot.setAttribute('opacity', 0);
  }
  // Spare balls wait beside the tee; the next one rolls onto the tee for each putt.
  const SPARE_X = (k) => W / 2 - 48 - k * 30;
  function drawSpares(n) {
    q('#spares').innerHTML = Array.from({ length: n }, (_, k) =>
      `<circle cx="${SPARE_X(k)}" cy="${TEE + 2}" r="11" fill="#fff" stroke="#9aa9b6" stroke-width="2"/>`).join('');
    q('#spares').setAttribute('aria-label', `${n} spare balls`);
  }
  async function resetBall(spares, fromSpare) {
    drawSpares(spares);
    ball.setAttribute('cy', TEE); ball.setAttribute('r', 12); ball.style.opacity = 1;
    if (fromSpare) {
      // Next ball rolls in from the spares.
      for (let k = 0; k <= 1; k += 0.08) { ball.setAttribute('cx', SPARE_X(0) + (W / 2 - SPARE_X(0)) * (1 - (1 - k) ** 2)); await sleep(16); }
    }
    ball.setAttribute('cx', W / 2);
    origin = { x: W / 2, y: TEE };
    for (const [k, v] of [['x1', W / 2], ['y1', TEE], ['x2', W / 2], ['y2', TEE]]) aim.setAttribute(k, v);
    aimdot.setAttribute('cx', W / 2); aimdot.setAttribute('cy', TEE); aimdot.setAttribute('opacity', 0);
    dial.update(0);
  }
  async function roll(to, sink) {
    sfx.putt();
    const t0 = performance.now(), dur = 1000;
    for (;;) {
      const k = Math.min(1, (performance.now() - t0) / dur), e = 1 - (1 - k) ** 3; // ease out, like a ball slowing
      ball.setAttribute('cx', origin.x + (to.x - origin.x) * e);
      ball.setAttribute('cy', origin.y + (to.y - origin.y) * e);
      if (k >= 1) break;
      await sleep(16);
    }
    if (sink) {
      sfx.plop();
      flag.style.opacity = 0;
      for (let r = 12; r > 3; r -= 1) { ball.setAttribute('r', r); await sleep(25); }
      ball.style.opacity = 0;
    }
  }

  // One crazy-golf hole: up to DOG_TRIES putts; the ball stays where it stops between putts.
  // In two putts = 3 points, three = 2, four = 1. Returns the putt it went in on, or 0.
  const DOG_TRIES = 4;
  async function playDogleg(side) {
    placeDogleg(side);
    await resetBall(DOG_TRIES - 1, true);
    for (let t = 1; t <= DOG_TRIES && alive; t++) {
      drawSpares(DOG_TRIES - t);
      const goal = aimNext();
      showGuide();
      fb.text(t === 1 ? 'Aah round the wall' : goal === 'hole' ? 'Now to the hole!' : 'Keep going');
      await sleep(t === 1 ? 600 : 1200);
      await waitForQuiet(app, gate, () => alive);
      cur = { phase: 'waiting', ms: 0 };
      while (alive && cur.phase !== 'ended') await sleep(40);
      if (!alive) return 0;
      const sec = cur.ms / 1000;
      cur = null;
      if (sec < 0.3) { t--; continue; }
      const target = Math.hypot(holePos.x - origin.x, holePos.y - origin.y) / pxPerS;
      const sink = goal === 'hole' && Math.abs(sec - target) <= tol;
      const to = sink ? holePos : at(sec);
      await roll(to, sink);
      if (sink) { drawSpares(0); sfx.yay(); return t; }
      origin = to; // the ball stays where it stopped
      if (goal === 'hole') { sfx.miss(); fb.text(sec < target ? 'A bit longer' : 'A bit shorter'); await sleep(1500); }
      else sfx.ding();
    }
    return 0;
  }

  // 'Hole in one!', 'Hole in 2!', ... however many putts it took.
  const holeIn = (n) => (n === 1 ? 'Hole in one! 🎉' : n ? `Hole in ${n}!` : 'Next hole');

  (async () => {
    q('#hole').innerHTML = `Hole 1 <small>of ${G.holes.length}</small>`;
    placeHole(G.holes[0], G.angles[0] || 0);
    await resetBall(G.tries - 1, false);
    // Start button sits up on the green, centred, clear of the tee and the first hole.
    await waitTap(q('.golf-field'));
    if (!alive) return;
    let score = 0, holesInOne = 0;
    const holes = [];
    // From Golf level 2, some holes become crazy-golf holes (two putts round a wall).
    const lvl = gameLevel('golf');
    const doglegs = lvl >= 3 ? [1, 3, 4] : lvl >= 2 ? [2, 4] : [];
    for (let i = 0; i < G.holes.length && alive; i++) {
      const target = G.holes[i];
      q('#hole').innerHTML = `Hole ${i + 1} <small>of ${G.holes.length}</small>`;
      if (doglegs.includes(i)) {
        const made = await playDogleg(i % 2 ? 1 : -1);
        if (!alive) return;
        const pts = made ? Math.max(1, DOG_TRIES + 1 - made) : 0;
        score += pts;
        holes.push({ target: 'crazy', tries: made || null, pts });
        fb.text(holeIn(made));
        await sleep(2400);
        continue;
      }
      placeHole(target, G.angles[i] || 0);
      let made = 0, putted = false;
      for (let t = 1; t <= G.tries && alive; t++) {
        // Ball on the tee, spares beside it.
        await resetBall(G.tries - t, putted);
        putted = false;
        fb.text(t === 1 ? 'Aah to putt' : 'Again!');
        await waitForQuiet(app, gate, () => alive);
        cur = { phase: 'waiting', ms: 0 };
        while (alive && cur.phase !== 'ended') await sleep(40);
        if (!alive) return;
        const sec = cur.ms / 1000;
        cur = null;
        if (sec < 0.3) { t--; continue; } // a cough or a click doesn't use up a try
        putted = true;
        const sink = Math.abs(sec - target) <= tol;
        await roll(sink ? at(target) : at(sec), sink);
        if (sink) { made = t; drawSpares(0); if (t === 1) sfx.levelUp(); else sfx.yay(); break; }
        sfx.miss();
        fb.text(sec < target ? 'A bit longer' : 'A bit shorter');
        await sleep(2000);
      }
      const pts = made ? G.tries + 1 - made : 0;
      score += pts;
      if (made === 1) holesInOne++;
      holes.push({ target, tries: made || null, pts });
      fb.text(holeIn(made));
      await sleep(2400);
    }
    if (!alive) return;
    const summary = { score, maxScore: G.holes.length * G.tries, holesInOne, holes };
    const progress = recordGame('golf', summary);
    app.go('results', { game: 'golf', summary, progress });
  })();

  return () => { alive = false; unsub(); };
}
