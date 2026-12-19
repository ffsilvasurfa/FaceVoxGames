// Pet care (Fiona, 13 Dec; redesigned 19 Dec after Sarah couldn't tell what to do).
//
// The screen explains itself:
//   - TOP: your camera beside a prompt that always says what to do now (how to play before the
//     PLAY tap, then "Smile to open", "Aah to feed", "Smile to play", "Relax"...). The prompt lights
//     up when your aah or smile is noticed, and fills as you go.
//   - MIDDLE: a little room (wall, window, wooden floor, rug, food bowl, basket bed).
//   - BOTTOM: the Food / Fun / Rest bars.
// First visit: a gift arrives, you smile to unwrap it, and the pet hops out. Later visits: she is
// asleep in her basket and your smile wakes her.
// While you play, her smile copies yours, and when you aah to feed her she opens her mouth and the
// berries fly straight in. Between requests she hops about and sings a tiny song by herself, so you
// can just watch. After about a minute she goes to her basket and sleeps (lullaby). Each time she
// wakes she is a little bit different. One tap to start, then hands-free. Saved in profile.pet.
import { h, $, sleep } from '../ui/dom.js';
import { store } from '../store.js';
import { recordGame } from '../progress.js';
import { waitTap } from '../ui/ready.js';
import { sfx, tone, noise } from '../ui/sound.js';
import { music } from '../ui/music.js';
import { voiceGate } from '../engine/voice.js';

const ON = 0.45, OFF = 0.3;
const PLAY_TIME = 60;          // seconds of asking and playing before she gets sleepy
const NEED = 5;                // seconds of aah (or smile) to finish one request
const OPEN_NEED = 1.5;         // seconds of smile to open the gift or wake her
const GIVE_UP = 25;            // she gives up on a request if nobody answers for this long
const DAILY_DROP = 0.15, FLOOR = 0.2;
const BOWS = ['#3a9ae6', '#ef6aa0', '#8a6bef', '#3fae46', '#e0662c'];
const BED_X = 79, BOWL_X = 13;

// Her mouth: a smile whose size follows yours (s = 0..1).
const mouthD = (s) => {
  const w = 12 + 6 * s, c = 136 + 3 + 17 * s, y = 135 - 2 * s;
  return `M${100 - w} ${y} Q100 ${c} ${100 + w} ${y}`;
};

// Every time she wakes she gains the next of these (n = number of wakes so far).
//  1 ears, 2 feet, 3 tail, 4 warmer coat, 5 arms, 6 sunny coat, 7 tummy patch, 8 freckles,
//  9 bow, 10 sparkly eyes, 11 tuft. After that her bow colour changes each time.
export function petSvg(n) {
  const coat = n >= 6 ? '#f2c23a' : n >= 4 ? '#b9a27a' : '#5b6478';
  const fuzz = n >= 6 ? 4 : n >= 4 ? 7 : 11;
  const R = 70, N = 26;
  let d = '';
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2, am = ((i - 0.5) / N) * Math.PI * 2;
    const x = 100 + R * Math.cos(a), y = 112 + R * Math.sin(a);
    const cx = 100 + (R + fuzz) * Math.cos(am), cy = 112 + (R + fuzz) * Math.sin(am);
    d += i === 0 ? `M${x.toFixed(1)} ${y.toFixed(1)}` : ` Q${cx.toFixed(1)} ${cy.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  const tail = n >= 3 ? `<g class="tail"><circle cx="168" cy="160" r="18" fill="${coat}"/><circle cx="174" cy="154" r="8" fill="#fff" opacity=".35"/></g>` : `<g class="tail"><circle cx="164" cy="164" r="9" fill="${coat}"/></g>`;
  const ears = n >= 1 ? `<circle cx="48" cy="52" r="22" fill="${coat}"/><circle cx="48" cy="54" r="11" fill="#ffc7d4"/><circle cx="152" cy="52" r="22" fill="${coat}"/><circle cx="152" cy="54" r="11" fill="#ffc7d4"/>` : '';
  const feet = n >= 2 ? `<ellipse cx="70" cy="184" rx="22" ry="12" fill="${coat}"/><ellipse cx="130" cy="184" rx="22" ry="12" fill="${coat}"/><ellipse cx="70" cy="186" rx="11" ry="5" fill="#ffc7d4"/><ellipse cx="130" cy="186" rx="11" ry="5" fill="#ffc7d4"/>` : '';
  const arms = n >= 5 ? `<ellipse cx="34" cy="128" rx="13" ry="22" fill="${coat}" transform="rotate(25 34 128)"/><ellipse cx="166" cy="128" rx="13" ry="22" fill="${coat}" transform="rotate(-25 166 128)"/>` : '';
  const tummy = n >= 7 ? '<ellipse cx="100" cy="152" rx="36" ry="26" fill="#fff4cc"/>' : '';
  const freckles = n >= 8 ? '<g fill="#c98a3a" opacity=".55"><circle cx="50" cy="124" r="2.2"/><circle cx="57" cy="128" r="2.2"/><circle cx="143" cy="124" r="2.2"/><circle cx="150" cy="128" r="2.2"/></g>' : '';
  const bowC = BOWS[Math.max(0, n - 9) % BOWS.length];
  const bow = n >= 9 ? `<g transform="translate(${n >= 11 ? 128 : 100} 46)"><path d="M0 0 L-22 -11 L-22 11Z M0 0 L22 -11 L22 11Z" fill="${bowC}"/><circle r="6.5" fill="#17242c" opacity=".35"/></g>` : '';
  const tuft = n >= 11 ? `<path d="M84 46 Q92 22 100 40 Q106 18 114 44" fill="${coat}" stroke="#c58f00" stroke-width="3"/>` : '';
  const sparkle = n >= 10 ? '<circle cx="70" cy="100" r="2.5" fill="#fff"/><circle cx="122" cy="100" r="2.5" fill="#fff"/>' : '';
  return `
  <svg viewBox="0 0 200 210" class="pet-svg" aria-label="Your pet">
    <defs>
      <radialGradient id="petshade" cx="38%" cy="30%" r="80%"><stop offset=".5" stop-color="#001a40" stop-opacity="0"/><stop offset="1" stop-color="#001a40" stop-opacity=".3"/></radialGradient>
      <radialGradient id="petshine" cx="38%" cy="28%" r="60%"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
    </defs>
    <ellipse class="pet-shadow" cx="100" cy="198" rx="60" ry="7" fill="#000" opacity=".14"/>
    <g class="pet-body">
      ${tail}${feet}${ears}${arms}
      <path d="${d}Z" fill="${coat}"/>
      <path d="${d}Z" fill="url(#petshine)"/>
      <path d="${d}Z" fill="url(#petshade)"/>
      ${tummy}${tuft}${bow}
      <g class="eyes-open">
        <ellipse cx="74" cy="104" rx="17" ry="21" fill="#fff"/><ellipse cx="126" cy="104" rx="17" ry="21" fill="#fff"/>
        <circle cx="76" cy="108" r="11" fill="#17242c"/><circle cx="128" cy="108" r="11" fill="#17242c"/>
        <circle cx="80" cy="102" r="4" fill="#fff"/><circle cx="132" cy="102" r="4" fill="#fff"/>${sparkle}
      </g>
      <g class="eyes-happy" fill="none" stroke="#17242c" stroke-width="5" stroke-linecap="round">
        <path d="M60 108 Q74 92 88 108"/><path d="M112 108 Q126 92 140 108"/>
      </g>
      <g class="eyes-closed" fill="none" stroke="#17242c" stroke-width="5" stroke-linecap="round">
        <path d="M60 104 Q74 116 88 104"/><path d="M112 104 Q126 116 140 104"/>
      </g>
      <ellipse cx="56" cy="132" rx="11" ry="6" fill="#ff8fa8" opacity=".6"/><ellipse cx="144" cy="132" rx="11" ry="6" fill="#ff8fa8" opacity=".6"/>
      ${freckles}
      <path class="mouth-smile" d="${mouthD(0.35)}" fill="none" stroke="#17242c" stroke-width="4.5" stroke-linecap="round"/>
      <g class="mouth-open"><ellipse cx="100" cy="141" rx="15" ry="14" fill="#5a1a24"/><ellipse cx="100" cy="149" rx="9" ry="4.5" fill="#ff7b8f"/></g>
      <ellipse class="mouth-sleep" cx="100" cy="138" rx="5" ry="4" fill="#5a1a24"/>
      <ellipse class="mouth-sing" cx="100" cy="139" rx="7" ry="8" fill="#5a1a24"/>
    </g>
  </svg>`;
}

// The gift box (first visit). The lid lifts as you smile.
const GIFT = `
  <svg viewBox="0 0 160 150" class="gift-svg" aria-label="A gift">
    <ellipse cx="80" cy="144" rx="62" ry="6" fill="#000" opacity=".14"/>
    <rect x="22" y="62" width="116" height="80" rx="6" fill="#3a9ae6"/>
    <rect x="22" y="62" width="116" height="80" rx="6" fill="url(#giftshade)"/>
    <rect x="72" y="62" width="16" height="80" fill="#f2c23a"/>
    <g class="gift-lid">
      <rect x="14" y="44" width="132" height="24" rx="6" fill="#4aaef2"/>
      <rect x="72" y="44" width="16" height="24" fill="#f2c23a"/>
      <path d="M80 44 C60 14 38 26 52 40 C58 46 72 46 80 44 Z M80 44 C100 14 122 26 108 40 C102 46 88 46 80 44 Z" fill="#f2c23a" stroke="#c58f00" stroke-width="3"/>
    </g>
    <defs><linearGradient id="giftshade" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#001a40" stop-opacity=".25"/></linearGradient></defs>
  </svg>`;

// Her basket bed, in two halves so she can sit inside it.
const BED_BACK = `
  <svg viewBox="0 0 200 110" class="bed-svg"><ellipse cx="100" cy="104" rx="96" ry="7" fill="#000" opacity=".14"/>
    <ellipse cx="100" cy="46" rx="92" ry="30" fill="#a8743f"/><ellipse cx="100" cy="50" rx="78" ry="22" fill="#e9a7b8"/>
    <ellipse cx="100" cy="54" rx="60" ry="14" fill="#f6c4d0"/></svg>`;
const BED_FRONT = `
  <svg viewBox="0 0 200 110" class="bed-svg"><defs><pattern id="weave" width="14" height="10" patternUnits="userSpaceOnUse">
    <rect width="14" height="10" fill="#c28a4c"/><path d="M0 5 Q3.5 1 7 5 T14 5" stroke="#8f5e2c" stroke-width="2" fill="none"/></pattern></defs>
    <path d="M8 46 Q100 92 192 46 L180 92 Q100 120 20 92 Z" fill="url(#weave)"/>
    <path d="M8 46 Q100 92 192 46" fill="none" stroke="#7d5126" stroke-width="7" stroke-linecap="round"/>
    <path d="M20 92 Q100 120 180 92 L176 98 Q100 126 24 98 Z" fill="#001a40" opacity=".15"/></svg>`;

function loadPet() {
  const prof = store.profile();
  const pet = prof.pet || { fun: 0.4, food: 0.4, rest: 0.4, growth: 0, at: Date.now() };
  const days = Math.max(0, (Date.now() - (pet.at || Date.now())) / 86400000);
  for (const k of ['fun', 'food', 'rest']) pet[k] = Math.max(Math.min(pet[k], FLOOR), pet[k] - DAILY_DROP * days);
  return pet;
}
function savePet(pet) { pet.at = Date.now(); store.saveProfile({ pet }); }

// Little voices and noises.
const mew = () => { tone({ freq: 700, to: 1100, dur: 0.18, type: 'triangle', vol: 0.18 }); tone({ freq: 1100, to: 620, dur: 0.35, type: 'triangle', vol: 0.18, delay: 0.17 }); };
const yip = () => { tone({ freq: 520, to: 900, dur: 0.1, type: 'square', vol: 0.06 }); tone({ freq: 620, to: 1000, dur: 0.12, type: 'triangle', vol: 0.18 }); tone({ freq: 620, to: 1000, dur: 0.12, type: 'triangle', vol: 0.18, delay: 0.2 }); };
const yawn = () => { tone({ freq: 500, to: 260, dur: 1.1, type: 'triangle', vol: 0.15 }); noise({ dur: 0.9, from: 900, to: 400, vol: 0.04 }); };
const munch = () => tone({ freq: 300, to: 180, dur: 0.08, type: 'triangle', vol: 0.2 });
const boing = () => tone({ freq: 220, to: 520, dur: 0.16, type: 'sine', vol: 0.16 });
const rustle = () => noise({ dur: 0.25, from: 2500, to: 5000, vol: 0.05 });

// Original tunes (not known songs): a lullaby for sleeping and little songs she hums by herself.
const LULLABY = [[523, .5], [659, .5], [587, .5], [523, .9], [440, .5], [523, .5], [494, .5], [392, 1.2]];
const DITTIES = [
  [[784, .25], [880, .25], [784, .25], [659, .5], [698, .25], [784, .6]],
  [[659, .25], [784, .25], [988, .4], [880, .25], [784, .25], [659, .6]],
  [[587, .3], [659, .3], [784, .3], [659, .3], [587, .3], [523, .7]],
];
async function playTune(notes, alive, onNote, vol = 0.16) {
  for (const [f, d] of notes) {
    if (!alive()) return;
    tone({ freq: f, dur: d * 1.1, type: 'sine', vol }); tone({ freq: f / 2, dur: d * 1.1, type: 'triangle', vol: vol * 0.35 });
    if (onNote) onNote();
    await sleep(d * 1000);
  }
}

export function pet(app, { cal }) {
  const voiceCal = store.lastCalibration('voice') || { noiseDb: -60, aahDb: -40 };
  const span = Math.max(0.05, cal.max - cal.rest);
  const p = loadPet();
  const firstVisit = !p.hatched;
  const el = h(`
    <section class="screen petgame">
      <div class="pet-top">
        <div class="pet-cam" id="camslot"></div>
        <div class="pet-prompt" id="prompt"></div>
      </div>
      <div class="pet-stage" id="stage">
        <div class="pet-wall"><div class="pet-window"></div><div class="pet-picture">🌻</div></div>
        <div class="pet-floor"></div>
        <div class="pet-rug"></div>
        <div class="pet-bowl" id="bowl"><span>🍓🫐</span></div>
        <div class="pet-bed back" style="left:${BED_X}%">${BED_BACK}</div>
        <div class="pet-wrap" id="wrap"><div class="pet-ask" id="ask"></div><div class="pet" id="pet">${petSvg(p.growth || 0)}</div><div class="pet-ball">⚽</div></div>
        <div class="pet-bed front" style="left:${BED_X}%">${BED_FRONT}</div>
        <div class="pet-gift" id="gift" hidden>${GIFT}</div>
        <div class="pet-night" id="night"></div>
        <div class="pet-fx" id="fx"></div>
      </div>
      <div class="pet-bars">
        ${[['food', '🍓'], ['fun', '⚽'], ['rest', '🌙']].map(([k, i]) => `<div class="pet-bar" data-k="${k}"><span class="pet-bar-i">${i}</span><div class="pet-bar-track"><div class="pet-bar-fill"></div></div></div>`).join('')}
      </div>
      <div class="lost" id="lost" hidden>📱🙂</div>
    </section>`);
  app.root.append(el);
  app.showCamera($(el, '#camslot'));
  const stage = $(el, '#stage'), petEl = $(el, '#pet'), wrap = $(el, '#wrap'), ask = $(el, '#ask'), fx = $(el, '#fx');
  const night = $(el, '#night'), lost = $(el, '#lost'), bowl = $(el, '#bowl'), gift = $(el, '#gift'), prompt = $(el, '#prompt');
  const bars = Object.fromEntries(['fun', 'food', 'rest'].map((k) => [k, el.querySelector(`.pet-bar[data-k="${k}"] .pet-bar-fill`)]));
  function drawBars() {
    for (const k of ['fun', 'food', 'rest']) {
      bars[k].style.width = `${Math.round(p[k] * 100)}%`;
      bars[k].classList.toggle('low', p[k] < 0.3);
      bars[k].classList.toggle('full', p[k] >= 0.95);
    }
  }
  drawBars();

  // ---- The prompt at the top: always says what to do right now ----
  let want = null; // 'smile' | 'aah' | null: which action the prompt is waiting for
  function howTo() {
    want = null;
    prompt.className = 'pet-prompt howto';
    prompt.innerHTML = `
      <div class="pp-row"><span class="pp-face">😮</span><b>Aah</b><span class="pp-arrow">›</span><span>🍓</span><span class="pp-small">feed</span></div>
      <div class="pp-row"><span class="pp-face">😁</span><b>Smile</b><span class="pp-arrow">›</span><span>⚽</span><span class="pp-small">play</span></div>
      <div class="pp-row"><span class="pp-face">😌</span><b>Relax</b><span class="pp-arrow">›</span><span>💤</span><span class="pp-small">sleep</span></div>`;
  }
  function setPrompt(face, word, goal, action) {
    want = action;
    prompt.className = 'pet-prompt' + (action ? ' ask' : ' calm');
    prompt.innerHTML = `<span class="pp-face">${face}</span><b class="pp-word">${word}</b>${goal ? `<span class="pp-arrow">›</span><span class="pp-goal">${goal}</span>` : ''}<div class="pp-fill"></div>`;
  }
  const setFill = (f) => { const b = prompt.querySelector('.pp-fill'); if (b) b.style.width = `${Math.round(Math.min(1, f) * 100)}%`; };

  // ---- Face and voice ----
  const gate = voiceGate(voiceCal, app.engine);
  let alive = true, smiling = false, voiced = false, active = false, sm = 0;
  const MIRROR = new Set(['idle', 'walking', 'happy', 'playing', 'ask-play', 'hop']);
  const unsub = app.engine.onFrame((f) => {
    lost.hidden = f.facePresent || !active;
    const raw = f.facePresent ? (f.smileRaw - cal.rest) / span : 0;
    sm += (Math.max(0, Math.min(1, raw)) - sm) * 0.35;
    smiling = smiling ? raw > OFF : raw > ON;
    voiced = gate.voiced(f);
    // The prompt lights up whenever the action it asks for is noticed, so you can see it working.
    prompt.classList.toggle('on', active && ((want === 'smile' && smiling) || (want === 'aah' && voiced)));
    // Her smile copies yours while you play.
    if (active && MIRROR.has(mood)) {
      const m = petEl.querySelector('.mouth-smile');
      if (m) m.setAttribute('d', mouthD(sm));
      petEl.classList.toggle('grin', sm > 0.6);
    }
  });

  // ---- Moving her about ----
  let x = 50, mood = 'idle';
  const setMood = (m) => {
    mood = m;
    petEl.className = `pet ${m}`;
    if (!MIRROR.has(m)) { const s = petEl.querySelector('.mouth-smile'); if (s) s.setAttribute('d', mouthD(0.35)); }
  };
  const face = (left) => wrap.classList.toggle('left', left);
  async function walkTo(nx, ms = 1800) {
    if (!alive) return;
    if (Math.abs(nx - x) > 1) face(nx < x);
    x = nx;
    wrap.style.transitionDuration = `${ms}ms`;
    wrap.style.left = `${x}%`;
    setMood('walking');
    await sleep(ms);
    if (alive) setMood('idle');
  }
  async function hopTo(nx) {
    if (!alive) return;
    face(nx < x);
    x = nx;
    wrap.style.transitionDuration = '600ms';
    wrap.style.left = `${x}%`;
    setMood('hop'); boing();
    await sleep(650);
    if (alive) setMood('idle');
  }
  function floaty(ch, cls = '') {
    const s = document.createElement('span');
    s.className = 'pet-float ' + cls;
    s.textContent = ch;
    s.style.left = `${x - 6 + Math.random() * 12}%`;
    fx.append(s);
    setTimeout(() => s.remove(), cls === 'slow' ? 2600 : 1600);
  }
  // A berry flies from the bowl straight into her open mouth.
  function feedBerry() {
    const st = stage.getBoundingClientRect(), b = bowl.getBoundingClientRect(), pr = petEl.getBoundingClientRect();
    const sx = b.left + b.width * 0.5 - st.left, sy = b.top - st.top;
    const ex = pr.left + pr.width * 0.5 - st.left, ey = pr.top + pr.height * (141 / 210) - st.top;
    const s = document.createElement('span');
    s.className = 'pet-berry';
    s.textContent = ['🍓', '🫐', '🍒'][Math.floor(Math.random() * 3)];
    s.style.left = `${sx}px`; s.style.top = `${sy}px`;
    fx.append(s);
    const dx = ex - sx, dy = ey - sy, peak = Math.min(sy, ey) - 50 - sy;
    s.animate([
      { transform: 'translate(-50%,-50%) translate(0,0) scale(1)' },
      { transform: `translate(-50%,-50%) translate(${dx * 0.5}px,${peak}px) scale(1.1)`, offset: 0.5 },
      { transform: `translate(-50%,-50%) translate(${dx}px,${dy}px) scale(.4)` },
    ], { duration: 520, easing: 'ease-in-out' }).onfinish = () => { s.remove(); munch(); };
  }

  // Smile until a bar fills (to open the gift or to wake her). Returns false if the screen closed.
  async function smileFor(secs, onTick) {
    let done = 0;
    while (alive && done < secs) {
      await sleep(100);
      if (smiling) done += 0.1;
      setFill(done / secs);
      if (onTick) onTick(done / secs, smiling);
    }
    return alive;
  }

  // One request: she asks, and waits (patiently) until you've aahed or smiled for NEED seconds.
  async function request(kind) {
    const food = kind === 'food';
    if (food) { await walkTo(BOWL_X + 25); face(true); } else await walkTo(38 + Math.random() * 18);
    if (!alive) return false;
    setPrompt(food ? '😮' : '😁', food ? 'Aah' : 'Smile', food ? '🍓' : '⚽', food ? 'aah' : 'smile');
    setMood(food ? 'ask-food' : 'ask-play');
    ask.textContent = food ? '🍓' : '⚽'; ask.classList.add('on');
    (food ? mew : yip)();
    let done = 0, waited = 0, lastCall = performance.now(), lastFx = 0;
    while (alive && done < NEED && waited < GIVE_UP) {
      await sleep(100);
      const now = performance.now();
      const doing = food ? voiced : smiling;
      if (doing) {
        done += 0.1;
        ask.classList.remove('on');
        if (food) {
          p.food = Math.min(1, p.food + 0.007);
          if (mood !== 'eating') setMood('eating');
          if (now - lastFx > 420) { lastFx = now; feedBerry(); }
        } else {
          p.fun = Math.min(1, p.fun + 0.007);
          if (mood !== 'playing') setMood('playing');
          wrap.classList.add('ball');
          if (now - lastFx > 700) { lastFx = now; floaty(['💛', '✨'][Math.floor(Math.random() * 2)]); tone({ freq: 900 + Math.random() * 300, to: 1300, dur: 0.12, vol: 0.1 }); }
        }
        lastCall = now;
      } else {
        waited += 0.1;
        const m = food ? 'ask-food' : 'ask-play';
        if (mood !== m) setMood(m);
        ask.classList.add('on');
        wrap.classList.remove('ball');
        if (now - lastCall > 4500) { lastCall = now; (food ? mew : yip)(); }
      }
      setFill(done / NEED);
      drawBars();
    }
    ask.classList.remove('on'); wrap.classList.remove('ball');
    if (!alive) return false;
    const ok = done >= NEED;
    setPrompt('😌', 'Relax', '', null);
    if (ok) { setMood('happy'); sfx.pop(); floaty('💛'); await sleep(1400); }
    else { setMood('idle'); tone({ freq: 400, to: 300, dur: 0.3, vol: 0.1 }); await sleep(800); }
    return ok;
  }

  // Between requests she entertains herself: a few hops about the room, or a tiny song.
  async function potter(i) {
    setPrompt('😌', 'Relax', '', null);
    if (i % 2 === 0) {
      for (let k = 0; k < 3 && alive; k++) { await hopTo(Math.max(25, Math.min(58, x + (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10)))); await sleep(250); }
    } else {
      await walkTo(32 + Math.random() * 24, 1400);
      if (!alive) return;
      setMood('singing');
      await playTune(DITTIES[Math.floor(i / 2) % DITTIES.length], () => alive, () => floaty(Math.random() < 0.5 ? '♪' : '♫', 'note'), 0.12);
      if (alive) setMood('happy');
      await sleep(700);
    }
  }

  (async () => {
    music.stopNow();
    howTo();
    if (firstVisit) {
      wrap.classList.add('hidden');
      gift.hidden = false; gift.classList.add('waiting');
    } else {
      x = BED_X; wrap.style.transitionDuration = '0ms'; wrap.style.left = `${x}%`;
      wrap.classList.add('in-bed'); setMood('sleeping'); night.classList.add('on');
    }
    await waitTap(el, { float: true });
    if (!alive) return;
    active = true;

    if (firstVisit) {
      // A gift arrives. Smile to unwrap it, and she hops out.
      gift.classList.remove('waiting'); gift.classList.add('arrive'); sfx.whoosh();
      await sleep(900);
      if (!alive) return;
      setPrompt('😁', 'Smile', '🎁', 'smile');
      let lastR = 0;
      if (!(await smileFor(OPEN_NEED, (f, on) => {
        gift.style.setProperty('--lift', f.toFixed(2));
        gift.classList.toggle('wobble', on);
        if (on && performance.now() - lastR > 300) { lastR = performance.now(); rustle(); }
      }))) return;
      gift.classList.remove('wobble'); gift.classList.add('open'); sfx.pop(); sfx.cheer();
      for (let k = 0; k < 6; k++) setTimeout(() => alive && floaty(['🎉', '✨', '💛'][k % 3]), k * 120);
      await sleep(350);
      x = 50; wrap.style.transitionDuration = '0ms'; wrap.style.left = '50%';
      wrap.classList.remove('hidden'); wrap.classList.add('hatch'); setMood('hop'); boing();
      await sleep(900);
      wrap.classList.remove('hatch'); gift.hidden = true;
      p.hatched = true; savePet(p);
      setMood('happy'); yip();
      setPrompt('😌', 'Relax', '', null);
      await sleep(1400);
    } else {
      // She's asleep in her basket: smile to wake her.
      setPrompt('😁', 'Smile', '☀️', 'smile');
      if (!(await smileFor(OPEN_NEED))) return;
      night.classList.remove('on');
      setMood('waking'); yawn();
      setPrompt('😌', 'Relax', '', null);
      await sleep(1600);
      if (!alive) return;
      wrap.classList.remove('in-bed');
      await hopTo(55);
      setMood('happy');
      await sleep(600);
    }
    if (!alive) return;

    const t0 = performance.now();
    let answered = 0, asked = 0;
    const kinds = Math.random() < 0.5 ? ['food', 'play'] : ['play', 'food'];
    while (alive && (asked < 2 || (performance.now() - t0) / 1000 < PLAY_TIME)) {
      if (asked > 0) await potter(asked - 1);
      else await sleep(400);
      if (!alive) return;
      if (await request(kinds[asked % 2])) answered++;
      asked++;
    }
    if (!alive) return;
    // Sleepy: she goes to her basket, yawns and sleeps by herself while a lullaby plays.
    setPrompt('😌', 'Relax', '💤', null);
    setMood('yawning'); yawn(); floaty('💤', 'slow');
    await sleep(1400);
    await walkTo(BED_X, 1800);
    if (!alive) return;
    wrap.classList.add('in-bed');
    setMood('sleeping'); night.classList.add('on');
    active = false;
    const tz = setInterval(() => { if (alive) floaty('💤', 'slow'); }, 1400);
    const restFrom = p.rest, t1 = performance.now();
    const fill = setInterval(() => { p.rest = Math.min(1, restFrom + (1 - restFrom) * Math.min(1, (performance.now() - t1) / 5000)); drawBars(); }, 100);
    await playTune(LULLABY, () => alive);
    await sleep(800);
    clearInterval(tz); clearInterval(fill);
    if (!alive) return;
    // She wakes up a little bit different.
    p.growth = (p.growth || 0) + 1;
    night.classList.remove('on');
    petEl.classList.add('grow'); sfx.levelUp();
    await sleep(650);
    petEl.innerHTML = petSvg(p.growth);
    setMood('waking');
    await sleep(1600);
    setMood('happy');
    savePet(p);
    await sleep(1600);
    if (!alive) return;
    const summary = { answered, asked, stage: p.growth, happy: answered >= asked };
    const progress = recordGame('pet', summary);
    app.go('results', { game: 'pet', summary, progress });
  })();

  return () => { alive = false; active = false; savePet(p); unsub(); app.hideCamera(); };
}
