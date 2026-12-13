// Pet care (Fiona, 13 Dec, reworked after her first try).
// A little creature lives on the screen. She wanders about and asks for things:
//   - trots over to her food bowl and mews  -> AAH to fill the bowl; she eats while you aah
//   - does a play bow and wags her tail      -> SMILE to play ball with her
// About a minute of play, then she yawns, lies down and sleeps BY HERSELF (no eye control: you
// couldn't see it with your eyes shut). A soft lullaby plays while she sleeps, and every time she
// wakes up she is a little bit different: ears, feet, a tail, a warmer coat, arms, a tummy patch,
// a bow... Her Food / Fun / Rest bars drift down slowly between visits (never to empty).
// One tap to start, then hands-free. Saved on the phone in profile.pet.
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
const GIVE_UP = 25;            // she wanders off if nobody answers for this long
const DAILY_DROP = 0.15, FLOOR = 0.2;
const BOWS = ['#3a9ae6', '#ef6aa0', '#8a6bef', '#3fae46', '#e0662c'];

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
    <ellipse cx="100" cy="198" rx="60" ry="7" fill="#000" opacity=".1"/>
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
      <path class="mouth-smile" d="M86 134 Q100 148 114 134" fill="none" stroke="#17242c" stroke-width="4.5" stroke-linecap="round"/>
      <g class="mouth-open"><ellipse cx="100" cy="140" rx="13" ry="11" fill="#5a1a24"/><ellipse cx="100" cy="146" rx="8" ry="4" fill="#ff7b8f"/></g>
      <ellipse class="mouth-sleep" cx="100" cy="138" rx="5" ry="4" fill="#5a1a24"/>
    </g>
  </svg>`;
}

function loadPet() {
  const prof = store.profile();
  const pet = prof.pet || { fun: 0.4, food: 0.4, rest: 0.4, growth: 0, at: Date.now() };
  const days = Math.max(0, (Date.now() - (pet.at || Date.now())) / 86400000);
  for (const k of ['fun', 'food', 'rest']) pet[k] = Math.max(Math.min(pet[k], FLOOR), pet[k] - DAILY_DROP * days);
  return pet;
}
function savePet(pet) { pet.at = Date.now(); store.saveProfile({ pet }); }

// Little voices: a mew when she's hungry, a yip when she wants to play, a yawn when sleepy.
const mew = () => { tone({ freq: 700, to: 1100, dur: 0.18, type: 'triangle', vol: 0.18 }); tone({ freq: 1100, to: 620, dur: 0.35, type: 'triangle', vol: 0.18, delay: 0.17 }); };
const yip = () => { tone({ freq: 520, to: 900, dur: 0.1, type: 'square', vol: 0.06 }); tone({ freq: 620, to: 1000, dur: 0.12, type: 'triangle', vol: 0.18 }); tone({ freq: 620, to: 1000, dur: 0.12, type: 'triangle', vol: 0.18, delay: 0.2 }); };
const yawn = () => { tone({ freq: 500, to: 260, dur: 1.1, type: 'triangle', vol: 0.15 }); noise({ dur: 0.9, from: 900, to: 400, vol: 0.04 }); };
const munch = () => tone({ freq: 300, to: 180, dur: 0.08, type: 'triangle', vol: 0.2 });

// An original lullaby (not a known song).
const LULLABY = [[523, .5], [659, .5], [587, .5], [523, .9], [440, .5], [523, .5], [494, .5], [392, 1.2]];
async function lullaby(alive) {
  for (const [f, d] of LULLABY) { if (!alive()) return; tone({ freq: f, dur: d * 1.1, type: 'sine', vol: 0.16 }); tone({ freq: f / 2, dur: d * 1.1, type: 'triangle', vol: 0.06 }); await sleep(d * 1000); }
}

export function pet(app, { cal }) {
  const voiceCal = store.lastCalibration('voice') || { noiseDb: -60, aahDb: -40 };
  const span = Math.max(0.05, cal.max - cal.rest);
  const p = loadPet();
  const el = h(`
    <section class="screen petgame">
      <div class="pet-bars">
        ${[['food', '🍓'], ['fun', '⚽'], ['rest', '🌙']].map(([k, i]) => `<div class="pet-bar" data-k="${k}"><span class="pet-bar-i">${i}</span><div class="pet-bar-track"><div class="pet-bar-fill"></div></div></div>`).join('')}
      </div>
      <div class="pet-stage">
        <div class="pet-night" id="night"></div>
        <div class="tower-cam pet-cam" id="camslot"></div>
        <div class="pet-bowl" id="bowl">🥣</div>
        <div class="pet-wrap" id="wrap"><div class="pet-ask" id="ask"></div><div class="pet" id="pet">${petSvg(p.growth || 0)}</div><div class="pet-ball">⚽</div></div>
        <div class="pet-fx" id="fx"></div>
      </div>
      <div class="pet-cards">
        <div class="pet-card" data-k="food"><span>😮</span><b>aah</b><span class="arrow">›</span><span>🍓</span></div>
        <div class="pet-card" data-k="fun"><span>😁</span><span class="arrow">›</span><span>⚽</span></div>
      </div>
      <div class="lost" id="lost" hidden>📱🙂</div>
    </section>`);
  app.root.append(el);
  app.showCamera($(el, '#camslot'));
  const petEl = $(el, '#pet'), wrap = $(el, '#wrap'), ask = $(el, '#ask'), fx = $(el, '#fx'), night = $(el, '#night'), lost = $(el, '#lost');
  const bowl = $(el, '#bowl');
  const bars = Object.fromEntries(['fun', 'food', 'rest'].map((k) => [k, el.querySelector(`.pet-bar[data-k="${k}"] .pet-bar-fill`)]));
  const cards = Object.fromEntries(['fun', 'food'].map((k) => [k, el.querySelector(`.pet-card[data-k="${k}"]`)]));
  function drawBars() {
    for (const k of ['fun', 'food', 'rest']) {
      bars[k].style.width = `${Math.round(p[k] * 100)}%`;
      bars[k].classList.toggle('low', p[k] < 0.3);
      bars[k].classList.toggle('full', p[k] >= 0.95);
    }
  }
  drawBars();

  const gate = voiceGate(voiceCal, app.engine);
  let alive = true, smiling = false, voiced = false, active = false;
  const unsub = app.engine.onFrame((f) => {
    lost.hidden = f.facePresent || !active;
    const sm = f.facePresent ? (f.smileRaw - cal.rest) / span : 0;
    smiling = smiling ? sm > OFF : sm > ON;
    voiced = gate.voiced(f);
    // The cards light up whenever your aah or smile is noticed, so you can see it's working.
    cards.food.classList.toggle('on', active && voiced);
    cards.fun.classList.toggle('on', active && smiling);
  });

  let x = 50;
  const setMood = (m) => { petEl.className = `pet ${m}`; };
  async function walkTo(nx, ms = 1800) {
    if (!alive) return;
    wrap.classList.toggle('left', nx < x);
    x = nx;
    wrap.style.transitionDuration = `${ms}ms`;
    wrap.style.left = `${x}%`;
    setMood('walking');
    await sleep(ms);
    if (alive) setMood('idle');
  }
  function floaty(ch, slow = false) {
    const s = document.createElement('span');
    s.className = 'pet-float' + (slow ? ' slow' : '');
    s.textContent = ch;
    s.style.left = `${x - 8 + Math.random() * 16}%`;
    fx.append(s);
    setTimeout(() => s.remove(), slow ? 2600 : 1600);
  }
  function dropBerry() {
    const s = document.createElement('span');
    s.className = 'pet-drop';
    s.textContent = ['🍓', '🫐', '🍒'][Math.floor(Math.random() * 3)];
    bowl.append(s);
    setTimeout(() => s.remove(), 700);
  }

  // One request: she asks, and waits (patiently) until you've aahed or smiled for NEED seconds.
  async function request(kind) {
    if (kind === 'food') { await walkTo(42); wrap.classList.add('left'); } else await walkTo(55 + Math.random() * 20);
    if (!alive) return false;
    setMood(kind === 'food' ? 'ask-food' : 'ask-play');
    ask.textContent = kind === 'food' ? '🍓' : '⚽'; ask.classList.add('on');
    (kind === 'food' ? mew : yip)();
    let done = 0, waited = 0, lastCall = performance.now(), lastFx = 0;
    while (alive && done < NEED && waited < GIVE_UP) {
      await sleep(100);
      const now = performance.now();
      const doing = kind === 'food' ? voiced : smiling;
      if (doing) {
        done += 0.1;
        if (kind === 'food') {
          p.food = Math.min(1, p.food + 0.007);
          setMood('eating'); bowl.classList.add('full');
          if (now - lastFx > 450) { lastFx = now; dropBerry(); munch(); }
        } else {
          p.fun = Math.min(1, p.fun + 0.007);
          setMood('playing'); wrap.classList.add('ball');
          if (now - lastFx > 700) { lastFx = now; floaty(['💛', '✨'][Math.floor(Math.random() * 2)]); tone({ freq: 900 + Math.random() * 300, to: 1300, dur: 0.12, vol: 0.1 }); }
        }
        lastCall = now;
      } else {
        waited += 0.1;
        setMood(kind === 'food' ? 'ask-food' : 'ask-play');
        wrap.classList.remove('ball');
        if (now - lastCall > 4500) { lastCall = now; (kind === 'food' ? mew : yip)(); }
      }
      drawBars();
    }
    ask.classList.remove('on'); wrap.classList.remove('ball'); bowl.classList.remove('full');
    if (!alive) return false;
    if (done >= NEED) { setMood('happy'); sfx.pop(); floaty('💛'); await sleep(1400); }
    else { setMood('idle'); tone({ freq: 400, to: 300, dur: 0.3, vol: 0.1 }); await sleep(800); }
    return done >= NEED;
  }

  (async () => {
    music.stopNow();
    wrap.style.left = '50%';
    setMood('sleeping');
    night.classList.add('on');
    await waitTap(el, { float: true });
    if (!alive) return;
    // She wakes up, stretches and says hello.
    night.classList.remove('on');
    setMood('waking'); yawn();
    await sleep(1800);
    if (!alive) return;
    active = true;
    const t0 = performance.now();
    let answered = 0, asked = 0;
    const kinds = Math.random() < 0.5 ? ['food', 'play'] : ['play', 'food'];
    while (alive && (asked < 2 || (performance.now() - t0) / 1000 < PLAY_TIME)) {
      // wander a little between requests
      await walkTo(20 + Math.random() * 60, 1600);
      await sleep(800 + Math.random() * 900);
      if (!alive) return;
      if (await request(kinds[asked % 2])) answered++;
      asked++;
    }
    active = false;
    if (!alive) return;
    // Sleepy: she yawns, lies down and sleeps by herself while a lullaby plays.
    await walkTo(50, 1500);
    setMood('yawning'); yawn(); floaty('💤', true);
    await sleep(1600);
    setMood('sleeping'); night.classList.add('on');
    const tz = setInterval(() => { if (alive) floaty('💤', true); }, 1400);
    const restFrom = p.rest, t1 = performance.now();
    const fill = setInterval(() => { p.rest = Math.min(1, restFrom + (1 - restFrom) * Math.min(1, (performance.now() - t1) / 5000)); drawBars(); }, 100);
    await lullaby(() => alive);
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
