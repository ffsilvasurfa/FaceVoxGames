// Fruit Stall (Fiona's design, 16 Dec). Five crates of fruit at a market stall.
//   Say GO (any short word) or SMILE, then relax -> the crates turn and stop one by one.
//   SMILE and hold, then relax -> the pointer moves to the next crate.
//   FROWN and hold, then relax -> that crate rolls down one: the fruit you can see above comes into the row.
//   Say GO -> keep the row as it is.
// Four of the same fruit in the row earns coins (three earns a few, five the most).
//
// Kept deliberately calm, because many people with Parkinson's take dopamine agonists, which can
// bring on compulsive gambling: nothing is ever staked (spins are free and coins only come in),
// a roll shows you what it brings (a choice, not a gamble), there are no flashing lights or
// "so close!" messages, and a session is a fixed number of spins with no "one more go".
// Faces appear only to teach the moves (the Pebble demo and the move cards); wins get the starburst.
// The game's own sounds never count as the player's "go": the mic is ignored while they play.
import { h, $, sleep } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { recordGame, gameLevel } from '../progress.js';
import { createCharacter } from '../ui/character.js';
import { celebration } from '../ui/art.js';
import { waitTap } from '../ui/ready.js';
import { sfx } from '../ui/sound.js';
import { createGestures, browRaw } from '../engine/gestures.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';
import { REELS, ROLLS, SPINS, STRIP, kindsForLevel, newReels, spin, rowOf, bestOf, coinsFor, fruitAt } from '../games/slots-logic.js';

const HOLD_MS = 350;      // a smile or frown must be held this long to count (then relax)
const VOICE_MS = 120;     // a short "go" is enough

// ---------- The stall: five crates, each showing the row fruit and the fruit waiting above ----------
function createStall(reels) {
  const el = h(`<div class="stall">
    <div class="awning" aria-hidden="true"></div>
    <div class="crates">${reels.map((_, i) => `<div class="crate" data-i="${i}"><div class="reel"></div><div class="pointer">▲</div></div>`).join('')}</div>
  </div>`);
  const crates = [...el.querySelectorAll('.crate')];
  // Each reel has a float position p (row fruit = strip[p], above = strip[p + 1]); bigger p = fruit falls down.
  const st = reels.map((r, i) => {
    const reel = crates[i].querySelector('.reel');
    const cells = Array.from({ length: 4 }, () => { const c = document.createElement('div'); c.className = 'fruit'; reel.append(c); return c; });
    return { r, p: r.pos, cells, anim: null };
  });
  function render(s) {
    const base = Math.floor(s.p), frac = s.p - base;
    s.cells.forEach((c, j) => {
      const k = base - 1 + j;            // fruit index shown by this cell
      const fruit = fruitAt(s.r.strip, k);
      if (c.textContent !== fruit) c.textContent = fruit;
      // k = p -> bottom half (the row), k = p + 1 -> top half (waiting above)
      c.style.transform = `translateY(${((1 - (k - base - frac)) * 100).toFixed(1)}%)`;
    });
  }
  st.forEach(render);
  let alive = true;
  (function loop() {
    if (!alive) return;
    const now = performance.now();
    for (const s of st) {
      if (!s.anim) continue;
      const a = s.anim, t = Math.min(1, (now - a.t0) / a.dur);
      s.p = a.from + (a.to - a.from) * (1 - Math.pow(1 - t, 3)); // gentle ease-out
      render(s);
      if (t >= 1) { s.p = a.to; s.anim = null; render(s); a.done(); }
    }
    requestAnimationFrame(loop);
  })();
  const animate = (i, to, dur) => new Promise((done) => { const s = st[i]; s.anim = { from: s.p, to, dur, t0: performance.now(), done }; });

  return {
    el,
    // Turn every crate; they stop one by one, left to right. onStop(i) runs as each one settles.
    async spin(onStop) {
      const target = reels.map((r) => r.pos);
      await Promise.all(st.map((s, i) => {
        const from = Math.floor(s.p);
        s.p = from;
        // a couple of whole turns, then on to the new position
        const to = from + 2 * STRIP + ((target[i] - from) % STRIP + STRIP) % STRIP;
        return animate(i, to, 1500 + i * 550).then(() => { s.p = s.r.pos = target[i]; render(s); onStop && onStop(i); });
      }));
    },
    // Roll one crate down by one fruit.
    async roll(i) {
      const s = st[i];
      await animate(i, s.p + 1, 550);
      s.r.pos = Math.round(s.p) % STRIP; s.p = s.r.pos; render(s);
    },
    select(i) { crates.forEach((c, k) => c.classList.toggle('sel', k === i)); },
    // Gently mark the crates holding the row's most common fruit (only when there are 2 or more).
    mark(fruit, on = true) {
      const row = rowOf(reels);
      crates.forEach((c, k) => c.classList.toggle('match', on && row[k] === fruit));
    },
    stop() { alive = false; },
  };
}

export function slots(app, { cal }) {
  const level = gameLevel('slots');
  const kinds = kindsForLevel(level);
  const profile = app.store.profile();
  const voiceCal = app.store.lastCalibration('voice');
  const el = h(`
    <section class="screen slots">
      <div class="sdk-head"><button class="icon-btn" id="help" aria-label="Show how">?</button><div class="counter" id="spins"></div><div class="slot-coins" id="coins" aria-label="Coins">🪙 0</div></div>
      <div id="stallslot"></div>
      <div class="slot-rolls" id="rolls" aria-label="Rolls left"></div>
      <p class="feedback big" id="msg"></p>
      <div class="move-cards" id="cards"></div>
      <div class="lost" id="lost" hidden>📱🙂</div>
      <div class="slots-party" id="party" hidden></div>
      <div class="beetle-demo slots-demo" id="demo" hidden>
        <div class="bd-say" id="dsay"></div>
        <div class="sd-row"><div id="dface"></div><div id="dstall" class="sd-stall"></div></div>
        <button class="go-btn small" id="dgo" aria-label="Start">${ICONS.next}</button>
      </div>
    </section>`);
  app.root.append(el);
  const msg = $(el, '#msg'), cards = $(el, '#cards'), lost = $(el, '#lost'), rollsEl = $(el, '#rolls');
  const spinsEl = $(el, '#spins'), coinsEl = $(el, '#coins'), party = $(el, '#party');

  const reels = newReels(kinds);
  spin(reels);
  const stall = createStall(reels);
  $(el, '#stallslot').replaceWith(stall.el);

  let alive = true, demoOn = false, calibrating = false, accept = [], queue = null;
  let deafUntil = 0; // the game's own sounds must never count as the player's "go"
  const play = (fx, ms = 600) => { deafUntil = Math.max(deafUntil, performance.now() + ms + 600); fx(); };

  // Move cards: the Pebble showing each move, with a live bar of how strongly it's seen.
  const MOVES = [
    { m: 'go', face: { smileL: 1, smileR: 1 }, icon: '➡️', label: 'Smile and hold: next crate' },
    { m: 'turn', face: { frown: 1 }, icon: '⬇️', label: 'Frown and hold: roll the crate' },
  ];
  for (const mv of MOVES) {
    const c = h(`<div class="move-card" data-m="${mv.m}" aria-label="${mv.label}"><div class="mc-face"></div><div class="mc-icon">${mv.icon}</div><div class="mc-bar"><div></div></div></div>`);
    const t = createCharacter('player'); t.update(mv.face); c.querySelector('.mc-face').append(t.el);
    cards.append(c);
  }
  const voiceCard = h(`<button class="move-card voice-card" data-m="voice" aria-label="Say go to keep this row"><div class="vc-say">GO</div><div class="mc-icon">🗣️</div><div class="mc-bar"><div></div></div></button>`);
  if (voiceCal) cards.append(voiceCard);
  voiceCard.onclick = () => { if (accept.includes('voice')) queue = 'voice'; }; // a tap works too, for anyone who prefers it

  // Lenient frown: a little under half of your own strongest frown, held briefly.
  const gestures = createGestures(cal, {
    moves: ['go', 'turn'], holdMs: HOLD_MS, on: { go: 0.4, turn: 0.35 }, off: { go: 0.25, turn: 0.2 },
    onChange: (m) => cards.querySelectorAll('.move-card').forEach((c) => c.classList.toggle('on', c.dataset.m === m)),
    onFire: (m) => {
      if (demoOn || calibrating) return;
      const ev = m === 'go' ? 'smile' : 'frown';
      if (accept.includes(ev)) queue = ev;
    },
  });
  const gate = voiceCal ? voiceGate(voiceCal, app.engine) : null;
  let voicedMs = 0, armed = false, quietMs = 0;
  const unsub = app.engine.onFrame((f) => {
    lost.hidden = f.facePresent || demoOn;
    const s = gestures.update(f);
    cards.querySelectorAll('.move-card').forEach((c) => {
      if (c.dataset.m === 'voice') return;
      c.querySelector('.mc-bar div').style.width = Math.min(100, s[c.dataset.m] * 100 / 0.5) + '%';
    });
    if (!gate) return;
    // "Go": any short word. Re-armed only after a moment of quiet, and deaf while the game makes a sound.
    const v = gate.voiced(f) && f.now > deafUntil;
    if (v) { voicedMs += f.dt; quietMs = 0; } else { voicedMs = 0; quietMs += f.dt; if (quietMs > 300) armed = true; }
    voiceCard.querySelector('.mc-bar div').style.width = Math.min(100, (voicedMs / VOICE_MS) * 100) + '%';
    voiceCard.classList.toggle('on', v);
    if (armed && voicedMs >= VOICE_MS) {
      armed = false;
      if (!demoOn && !calibrating && accept.includes('voice')) queue = 'voice';
    }
  });

  // Wait for one of the given moves.
  async function next(events) {
    queue = null; accept = events; gestures.reset();
    cards.querySelectorAll('.move-card').forEach((c) => c.classList.toggle('idle', !events.includes(c.dataset.m === 'go' ? 'smile' : c.dataset.m === 'turn' ? 'frown' : 'voice')));
    while (alive && (!queue || demoOn)) await sleep(40);
    accept = [];
    const ev = queue; queue = null;
    return ev;
  }

  // ---------- Demo: the Pebble shows the moves on a little stall of its own ----------
  // Returns as soon as the button is tapped (the little show stops wherever it is).
  function showDemo() {
    demoOn = true;
    const box = $(el, '#demo'), say = $(el, '#dsay');
    box.hidden = false;
    const face = createCharacter('mascot'); face.el.classList.add('bd-teddy');
    $(el, '#dface').replaceChildren(face.el);
    const run = { done: false, ds: null };
    const over = () => run.done || !alive;
    const pose = async (st, ms) => { face.update(st); await sleep(ms); };
    (async () => {
      const dreels = newReels(4);
      while (!over()) {
        spin(dreels);
        // set the crates up so the show ends with four of a kind
        const want = dreels[0].strip[dreels[0].pos];
        dreels.forEach((r, i) => { if (i > 0 && i < 4) r.pos = r.strip.indexOf(want); });
        const last = dreels[4]; last.pos = (last.strip.indexOf(want) + STRIP - 1) % STRIP;
        if (run.ds) run.ds.stop();
        run.ds = createStall(dreels);
        $(el, '#dstall').replaceChildren(run.ds.el);
        say.innerHTML = 'Say <b>GO</b>, or smile';
        await pose({}, 900); if (over()) break;
        await pose({ smileL: 1, smileR: 1 }, 900); face.update({});
        await run.ds.spin(() => !over() && sfx.putt());
        if (over()) break;
        say.innerHTML = 'Smile and hold:<br>next crate';
        let sel = 0; run.ds.select(sel);
        await pose({}, 900);
        for (let k = 0; k < 4 && !over(); k++) { await pose({ smileL: 1, smileR: 1 }, 700); face.update({}); run.ds.select(++sel); sfx.ding(); await sleep(500); }
        if (over()) break;
        say.innerHTML = 'Frown and hold:<br>roll it down';
        await pose({}, 800);
        await pose({ frown: 1 }, 900); face.update({});
        if (over()) break;
        await run.ds.roll(sel); sfx.putt();
        run.ds.select(-1); run.ds.mark(want);
        say.innerHTML = 'Four the same:<br>🪙 coins!';
        sfx.pop();
        await pose({ smileL: 0.6, smileR: 0.6 }, 2600);
      }
      if (run.ds) run.ds.stop();
    })();
    return new Promise((resolve) => {
      $(el, '#dgo').onclick = () => {
        run.done = true; box.hidden = true; demoOn = false;
        deafUntil = performance.now() + 1200; // the show's last sounds may still be playing
        app.store.saveProfile({ slotsSeen: true });
        gestures.reset(); queue = null;
        resolve();
      };
    });
  }
  $(el, '#help').onclick = () => { if (!demoOn) showDemo(); };

  // ---------- Frown check, once a day (shared with Beetle): relaxed face, then your strongest frown ----------
  const sample = (ms) => new Promise((res) => {
    const vals = [], t0 = performance.now();
    const off = app.engine.onFrame((f) => { if (f.facePresent) vals.push(browRaw(f.blend)); if (performance.now() - t0 > ms) { off(); res(vals.sort((a, b) => a - b)); } });
  });
  const pct = (v, q) => (v.length ? v[Math.min(v.length - 1, Math.floor(v.length * q))] : 0);
  async function calibrateFrown() {
    calibrating = true;
    try {
      msg.textContent = 'Relax your face…';
      const rest = pct(await sample(1500), 0.5);
      if (!alive) return;
      const today = new Date().toLocaleDateString('en-CA');
      const saved = app.store.lastCalibration('frown');
      if (saved && new Date(saved.date).toLocaleDateString('en-CA') === today) { gestures.setFrown({ rest, max: Math.max(rest + 0.06, saved.max) }); return; }
      const card = cards.querySelector('.move-card[data-m="turn"]');
      card && card.classList.add('teach');
      msg.textContent = 'Now frown, hard!';
      const max = pct(await sample(2500), 0.85);
      card && card.classList.remove('teach');
      const fc = { rest, max: Math.max(rest + 0.06, max) };
      app.store.addCalibration('frown', fc);
      gestures.setFrown(fc);
      msg.textContent = 'Thanks! Relax…';
      await sleep(1200);
    } finally { calibrating = false; msg.textContent = ''; gestures.reset(); queue = null; }
  }

  // ---------- The game ----------
  let coins = 0, fours = 0, best = 0, bestFruit = '';
  const showRolls = (n) => { rollsEl.innerHTML = Array.from({ length: ROLLS }, (_, i) => `<span class="${i < n ? '' : 'used'}">⬇️</span>`).join(''); };
  const showCoins = () => { coinsEl.textContent = `🪙 ${coins}`; };

  async function celebrate(text) {
    party.innerHTML = celebration(text);
    party.hidden = false;
    await sleep(2200);
    party.hidden = true; party.innerHTML = '';
  }

  async function playSpin(n) {
    spinsEl.textContent = `${n}/${SPINS}`;
    stall.select(-1); stall.mark(null, false); showRolls(ROLLS);
    msg.innerHTML = voiceCal ? 'Say <b>GO</b>, or smile' : 'Smile, then relax';
    if (gate) await waitForQuiet(app, gate, () => alive);
    await next(['smile', 'voice']);
    if (!alive) return;
    msg.textContent = '';
    spin(reels);
    play(() => sfx.whoosh(), 400);
    await stall.spin(() => play(() => sfx.putt(), 100));
    if (!alive) return;
    let rolls = ROLLS, sel = 0, kept = false;
    for (;;) {
      const b = bestOf(rowOf(reels));
      stall.mark(b.fruit, b.count >= 2);
      if (b.count >= 4 || rolls === 0 || kept) break;
      stall.select(sel);
      msg.textContent = '';
      const ev = await next(['smile', 'frown', 'voice']);
      if (!alive) return;
      if (ev === 'smile') { sel = (sel + 1) % REELS; stall.select(sel); play(() => sfx.ding(), 250); }
      else if (ev === 'frown') { rolls--; showRolls(rolls); stall.select(-1); play(() => sfx.whoosh(), 400); await stall.roll(sel); play(() => sfx.putt(), 100); }
      else kept = true;
    }
    stall.select(-1);
    const b = bestOf(rowOf(reels)), won = coinsFor(b.count);
    if (b.count > best) { best = b.count; bestFruit = b.fruit; }
    coins += won; showCoins();
    if (b.count >= 4) {
      fours++;
      play(() => sfx.yay(), 900);
      await celebrate(`${b.count} ${b.fruit}`);
      msg.textContent = `+${won} 🪙`;
    } else if (won) { play(() => sfx.pop(), 400); msg.textContent = `+${won} 🪙`; }
    else msg.textContent = '';
    await sleep(1800);
  }

  (async () => {
    showRolls(ROLLS); showCoins(); spinsEl.textContent = `0/${SPINS}`;
    // First time: the demo, whose button starts the game (one tap). After that: one tap on ▶.
    if (!profile.slotsSeen) await showDemo();
    else await waitTap(el, { float: true });
    if (!alive) return;
    await calibrateFrown();
    for (let n = 1; n <= SPINS && alive; n++) await playSpin(n);
    if (!alive) return;
    msg.textContent = '';
    const jar = (app.store.profile().coinJar || 0) + coins;
    app.store.saveProfile({ coinJar: jar });
    const summary = { coins, fours, best, bestFruit, spins: SPINS, jar, level, kinds };
    const progress = recordGame('slots', summary);
    app.go('results', { game: 'slots', summary, progress });
  })();

  return () => { alive = false; unsub(); stall.stop(); };
}
