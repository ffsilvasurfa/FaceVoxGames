// Pet care (Fiona, 13 Dec). A little creature to look after every day.
//   SMILE  -> play with it (Fun bar fills; it bounces and giggles)
//   AAH    -> feed it (Food bar fills; berries float into its mouth)
//   CLOSE YOUR EYES -> it sleeps (Rest bar fills; soft lullaby notes so you know it's working,
//                      and a chime when it's rested, so you know to open your eyes)
// The bars drift down slowly while you play, and a little between visits (never to empty).
// When all three are full it sings you a little song, and it grows: it starts as a grey fluffy
// ball and, every 2 happy visits, gains ears, feet, arms, a sunny yellow coat and finally a bow.
// One tap to start, then hands-free. Saved on the phone in profile.pet.
import { h, $, sleep } from '../ui/dom.js';
import { store } from '../store.js';
import { recordGame } from '../progress.js';
import { waitTap } from '../ui/ready.js';
import { sfx, tone } from '../ui/sound.js';
import { music } from '../ui/music.js';
import { voiceGate } from '../engine/voice.js';

const ON = 0.45, OFF = 0.3;
const DRIFT = 0.0033;                          // per second while playing (about 1% every 3 s)
const FILL = { fun: 0.03, food: 0.035, rest: 0.04 };   // about half a minute of each to fill from empty
const DAILY_DROP = 0.15, FLOOR = 0.2;
const SESSION_MAX = 240;                       // seconds: ends kindly after 4 minutes anyway
export const STAGE_VISITS = 2;                 // happy visits per growth stage
const COATS = ['#5b6478', '#666f84', '#9a8f7a', '#d9b45a', '#f2c23a', '#f2c23a'];

// The creature, drawn for a growth stage 0..5. Expressions are switched by CSS classes on .pet.
export function petSvg(stage) {
  const coat = COATS[stage], fuzz = stage < 3 ? 11 : stage < 4 ? 7 : 4;
  const R = 70, N = 26;
  let d = '';
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, am = ((i - 0.5) / N) * Math.PI * 2;
    const x = 100 + R * Math.cos(a), y = 112 + R * Math.sin(a);
    const cx = 100 + (R + fuzz) * Math.cos(am), cy = 112 + (R + fuzz) * Math.sin(am);
    d += i === 0 ? `M${x.toFixed(1)} ${y.toFixed(1)}` : ` Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  const ears = stage >= 1 ? `<circle cx="48" cy="52" r="22" fill="${coat}"/><circle cx="48" cy="54" r="11" fill="#ffc7d4"/><circle cx="152" cy="52" r="22" fill="${coat}"/><circle cx="152" cy="54" r="11" fill="#ffc7d4"/>` : '';
  const feet = stage >= 2 ? `<ellipse cx="70" cy="184" rx="22" ry="12" fill="${coat}"/><ellipse cx="130" cy="184" rx="22" ry="12" fill="${coat}"/><ellipse cx="70" cy="186" rx="11" ry="5" fill="#ffc7d4"/><ellipse cx="130" cy="186" rx="11" ry="5" fill="#ffc7d4"/>` : '';
  const arms = stage >= 3 ? `<g class="arms"><ellipse class="armL" cx="34" cy="128" rx="13" ry="22" fill="${coat}" transform="rotate(25 34 128)"/><ellipse class="armR" cx="166" cy="128" rx="13" ry="22" fill="${coat}" transform="rotate(-25 166 128)"/></g>` : '';
  const tummy = stage >= 4 ? '<ellipse cx="100" cy="150" rx="38" ry="28" fill="#fff4cc"/>' : '';
  const bow = stage >= 5 ? '<g transform="translate(100 46)"><path d="M0 0 L-24 -12 L-24 12Z M0 0 L24 -12 L24 12Z" fill="#3a9ae6"/><circle r="7" fill="#1f6fb5"/></g>' : '';
  return `
  <svg viewBox="0 0 200 210" class="pet-svg" aria-label="Your pet">
    <defs>
      <radialGradient id="petshade" cx="38%" cy="30%" r="80%"><stop offset=".5" stop-color="#001a40" stop-opacity="0"/><stop offset="1" stop-color="#001a40" stop-opacity=".3"/></radialGradient>
      <radialGradient id="petshine" cx="38%" cy="28%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse cx="100" cy="198" rx="60" ry="7" fill="#000" opacity=".1"/>
    <g class="pet-body">
      ${feet}${ears}${arms}
      <path d="${d}Z" fill="${coat}"/>
      <path d="${d}Z" fill="url(#petshine)"/>
      <path d="${d}Z" fill="url(#petshade)"/>
      ${tummy}${bow}
      <g class="eyes-open">
        <ellipse cx="74" cy="104" rx="17" ry="21" fill="#fff"/><ellipse cx="126" cy="104" rx="17" ry="21" fill="#fff"/>
        <circle cx="76" cy="108" r="11" fill="#17242c"/><circle cx="128" cy="108" r="11" fill="#17242c"/>
        <circle cx="80" cy="102" r="4" fill="#fff"/><circle cx="132" cy="102" r="4" fill="#fff"/>
      </g>
      <g class="eyes-happy" fill="none" stroke="#17242c" stroke-width="5" stroke-linecap="round">
        <path d="M60 108 Q74 92 88 108"/><path d="M112 108 Q126 92 140 108"/>
      </g>
      <g class="eyes-closed" fill="none" stroke="#17242c" stroke-width="5" stroke-linecap="round">
        <path d="M60 104 Q74 116 88 104"/><path d="M112 104 Q126 116 140 104"/>
      </g>
      <ellipse cx="56" cy="132" rx="11" ry="6" fill="#ff8fa8" opacity=".6"/><ellipse cx="144" cy="132" rx="11" ry="6" fill="#ff8fa8" opacity=".6"/>
      <path class="mouth-smile" d="M86 134 Q100 148 114 134" fill="none" stroke="#17242c" stroke-width="4.5" stroke-linecap="round"/>
      <g class="mouth-open"><ellipse cx="100" cy="140" rx="13" ry="11" fill="#5a1a24"/><ellipse cx="100" cy="146" rx="8" ry="4" fill="#ff7b8f"/></g>
      <ellipse class="mouth-sleep" cx="100" cy="138" rx="5" ry="4" fill="#5a1a24"/>
    </g>
  </svg>`;
}

export function petStage(pet) { return Math.min(5, Math.floor((pet.growth || 0) / STAGE_VISITS)); }

function loadPet() {
  const prof = store.profile();
  const pet = prof.pet || { fun: 0.4, food: 0.4, rest: 0.4, growth: 0, at: Date.now() };
  const days = Math.max(0, (Date.now() - (pet.at || Date.now())) / 86400000);
  for (const k of ['fun', 'food', 'rest']) pet[k] = Math.max(Math.min(pet[k], FLOOR), pet[k] - DAILY_DROP * days);
  return pet;
}
function savePet(pet) {
  pet.at = Date.now();
  store.saveProfile({ ...store.profile(), pet });
}

// An original little tune (not a known song) for when it's happy.
const SONG = [[659, .3], [784, .3], [880, .45], [784, .3], [659, .3], [587, .6], [659, .3], [784, .3], [659, .3], [523, .3], [587, .3], [523, .9]];
async function singSong(onNote, alive) {
  let t = 0;
  for (const [f, d] of SONG) {
    if (!alive()) return;
    tone({ freq: f, dur: d * 0.95, type: 'triangle', vol: 0.22 });
    tone({ freq: f * 2, dur: d * 0.6, type: 'sine', vol: 0.05 });
    onNote(t++);
    await sleep(d * 1000);
  }
}

export function pet(app, { cal }) {
  const voiceCal = store.lastCalibration('voice') || { noiseDb: -60, aahDb: -40 };
  const span = Math.max(0.05, cal.max - cal.rest);
  const p = loadPet();
  let stage = petStage(p);
  const el = h(`
    <section class="screen petgame">
      <div class="pet-bars">
        ${[['fun', '🎈'], ['food', '🍓'], ['rest', '🌙']].map(([k, i]) => `<div class="pet-bar" data-k="${k}"><span class="pet-bar-i">${i}</span><div class="pet-bar-track"><div class="pet-bar-fill"></div></div></div>`).join('')}
      </div>
      <div class="pet-stage">
        <div class="tower-cam pet-cam" id="camslot"></div>
        <div class="pet-grow" id="grow" aria-label="Growth"></div>
        <div class="pet-night" id="night"></div>
        <div class="pet" id="pet">${petSvg(stage)}</div>
        <div class="pet-fx" id="fx"></div>
      </div>
      <div class="pet-cards">
        <div class="pet-card" data-k="fun"><span>😁</span><span class="arrow">›</span><span>🎈</span></div>
        <div class="pet-card" data-k="food"><span>😮</span><span class="arrow">›</span><span>🍓</span></div>
        <div class="pet-card" data-k="rest"><span>😌</span><span class="arrow">›</span><span>🌙</span></div>
      </div>
      <div class="lost" id="lost" hidden>📱🙂</div>
    </section>`);
  app.root.append(el);
  app.showCamera($(el, '#camslot'));
  const petEl = $(el, '#pet'), fx = $(el, '#fx'), night = $(el, '#night'), lost = $(el, '#lost'), grow = $(el, '#grow');
  const bars = Object.fromEntries(['fun', 'food', 'rest'].map((k) => [k, el.querySelector(`.pet-bar[data-k="${k}"] .pet-bar-fill`)]));
  const cards = Object.fromEntries(['fun', 'food', 'rest'].map((k) => [k, el.querySelector(`.pet-card[data-k="${k}"]`)]));
  function drawGrow() {
    const into = (p.growth || 0) % STAGE_VISITS;
    grow.innerHTML = stage >= 5 ? '⭐' : Array.from({ length: STAGE_VISITS }, (_, i) => `<span class="${i < into ? 'on' : ''}"></span>`).join('');
  }
  drawGrow();
  function drawBars() {
    for (const k of ['fun', 'food', 'rest']) {
      bars[k].style.width = `${Math.round(p[k] * 100)}%`;
      bars[k].classList.toggle('low', p[k] < 0.3);
      bars[k].classList.toggle('full', p[k] >= 0.95);
    }
  }
  drawBars();

  const gate = voiceGate(voiceCal, app.engine);
  let alive = true, running = false, smiling = false, sleepMs = 0, asleep = false, eyeBase = null, eyeN = 0, eyeSum = 0;
  let state = 'idle', lastFx = 0, lastNote = 0, restedChimed = false;
  const unsub = app.engine.onFrame((f) => {
    lost.hidden = f.facePresent || !running;
    const dt = Math.min(0.1, f.dt / 1000);
    const sm = f.facePresent ? (f.smileRaw - cal.rest) / span : 0;
    smiling = smiling ? sm > OFF : sm > ON;
    const b = f.blend || {};
    const eyes = ((b.eyeBlinkLeft || 0) + (b.eyeBlinkRight || 0)) / 2;
    if (f.facePresent && eyeN < 45) { eyeSum += eyes; eyeN++; if (eyeN === 45) eyeBase = eyeSum / 45; }
    const closed = f.facePresent && eyeBase !== null && eyes > Math.max(0.5, eyeBase + 0.3);
    sleepMs = closed ? sleepMs + f.dt : 0;
    asleep = sleepMs > 600;
    const voiced = gate.voiced(f);
    if (!running) return;
    const now = performance.now();
    // Bars drift down slowly; the matching action fills each one.
    for (const k of ['fun', 'food', 'rest']) p[k] = Math.max(0, p[k] - DRIFT * dt);
    let next = 'idle';
    if (asleep) { next = 'sleeping'; p.rest = Math.min(1, p.rest + FILL.rest * dt); }
    else if (voiced) { next = 'eating'; p.food = Math.min(1, p.food + FILL.food * dt); }
    else if (smiling) { next = 'playing'; p.fun = Math.min(1, p.fun + FILL.fun * dt); }
    if (next !== state) { state = next; petEl.className = `pet ${state}`; night.classList.toggle('on', state === 'sleeping'); }
    for (const k of ['fun', 'food', 'rest']) cards[k].classList.toggle('on', (k === 'fun' && state === 'playing') || (k === 'food' && state === 'eating') || (k === 'rest' && state === 'sleeping'));
    if (state === 'playing' && now - lastFx > 600) { lastFx = now; floaty(['💛', '🎈', '✨'][Math.floor(Math.random() * 3)]); tone({ freq: 880 + Math.random() * 300, to: 1300, dur: 0.12, vol: 0.12 }); }
    if (state === 'eating' && now - lastFx > 500) { lastFx = now; berry(); }
    if (state === 'sleeping') {
      if (now - lastNote > 1100) { lastNote = now; floaty('💤', true); tone({ freq: [392, 330, 294, 262][Math.floor(now / 1100) % 4], dur: 0.9, type: 'sine', vol: 0.1 }); }
      if (p.rest >= 0.95 && !restedChimed) { restedChimed = true; sfx.cheer(); }
    }
    if (p.rest < 0.9) restedChimed = false;
    drawBars();
  });

  function floaty(ch, slow = false) {
    const s = document.createElement('span');
    s.className = 'pet-float' + (slow ? ' slow' : '');
    s.textContent = ch;
    s.style.left = `${35 + Math.random() * 30}%`;
    fx.append(s);
    setTimeout(() => s.remove(), slow ? 2600 : 1600);
  }
  function berry() {
    const s = document.createElement('span');
    s.className = 'pet-berry';
    s.textContent = ['🍓', '🫐', '🍒'][Math.floor(Math.random() * 3)];
    s.style.setProperty('--from', `${Math.random() < 0.5 ? -1 : 1}`);
    fx.append(s);
    setTimeout(() => { s.remove(); if (alive) tone({ freq: 300, to: 180, dur: 0.08, type: 'triangle', vol: 0.2 }); }, 900);
  }

  (async () => {
    music.stopNow();
    petEl.className = 'pet hello';
    await waitTap(el, { float: true });
    if (!alive) return;
    running = true;
    const t0 = performance.now();
    while (alive && !(p.fun >= 0.95 && p.food >= 0.95 && p.rest >= 0.95) && performance.now() - t0 < SESSION_MAX * 1000) {
      await sleep(250);
      if (Math.floor((performance.now() - t0) / 1000) % 10 === 0) savePet({ ...p });
    }
    running = false;
    if (!alive) return;
    const happy = p.fun >= 0.95 && p.food >= 0.95 && p.rest >= 0.95;
    night.classList.remove('on');
    Object.values(cards).forEach((c) => c.classList.remove('on'));
    let grew = false;
    if (happy) {
      // Wait for open eyes, then a little song.
      const before = stage;
      p.growth = (p.growth || 0) + 1;
      stage = petStage(p);
      petEl.className = 'pet singing';
      await sleep(800);
      await singSong(() => floaty(['🎵', '🎶'][Math.floor(Math.random() * 2)]), () => alive);
      if (!alive) return;
      if (stage !== before) {
        grew = true;
        sfx.levelUp();
        petEl.classList.add('grow');
        await sleep(700);
        petEl.innerHTML = petSvg(stage);
        await sleep(1600);
      }
      drawGrow();
    } else {
      petEl.className = 'pet hello';
      sfx.ding();
    }
    savePet(p);
    await sleep(1500);
    if (!alive) return;
    const summary = { happy, stage, grew, fun: p.fun, food: p.food, rest: p.rest };
    const progress = recordGame('pet', summary);
    app.go('results', { game: 'pet', summary, progress });
  })();

  return () => { if (running) savePet(p); alive = false; running = false; unsub(); app.hideCamera(); };
}
