// Sing: karaoke singing practice (Fiona, 16 Dec). The words light up in time with the music, and
// speech recognition listens for how clearly the words come through: each word that is heard turns
// green. Clarity, not pitch or loudness, is what counts.
// One tap starts (choosing the song when there's more than one); then it runs by itself to the end.
// The backing is our own synth with no words (js/ui/backing.js), and it dips while you sing, so the
// app's own sound can't be mistaken for you. Only the recogniser's FINAL results are scored.
// If speech recognition isn't available, it becomes a sing-along that notices your voice instead.
import { h, $, sleep, clamp } from '../ui/dom.js';
import { recordGame, gameLevel } from '../progress.js';
import { waitTap } from '../ui/ready.js';
import { music } from '../ui/music.js';
import { SONGS, buildSong, normWord, SMALL_WORDS } from '../games/songs.js';
import { createBacking } from '../ui/backing.js';
import { createListener, speechSupported, closeness } from '../engine/speech.js';

// Level sets the speed and how many verses: never rushed at first.
const plan = (song, level) => ({
  bpm: Math.round(song.bpm * (level <= 1 ? 0.85 : level === 2 ? 0.92 : 1)),
  verses: Math.min(song.verses.length, level <= 1 ? 2 : 3 + Math.floor((level - 3) / 2)),
});
// Recognisers sometimes write numbers for words.
const SPOKEN = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };
const tokens = (t) => t.toLowerCase().replace(/\d+/g, (d) => ` ${SPOKEN[d] || d} `).replace(/[’']/g, '').replace(/[^a-z ]/g, ' ').split(/\s+/).filter(Boolean);

export function sing(app, { cal }) {
  const level = gameLevel('sing');
  const canSpeak = speechSupported();
  const settings = app.store.settings();
  let headphones = !!settings.singHeadphones;
  // Which song: the next one along each time (only one for now).
  const lastSong = settings.lastSong || -1;
  const el = h(`
    <section class="screen sing">
      <div class="sing-top">
        <span class="sing-title" id="title"></span>
        <button class="sing-hp ${headphones ? 'on' : ''}" id="hp" aria-label="Wearing headphones?" aria-pressed="${headphones}">🎧</button>
      </div>
      <div class="karaoke" id="kar"></div>
      <div class="sing-dots" id="dots" aria-hidden="true"></div>
      <div class="ws-heard" id="heard"><span class="ear">👂</span><span id="heardtext">${canSpeak ? '' : 'Sing along!'}</span></div>
      <div class="song-pick" id="pick"></div>
    </section>`);
  app.root.append(el);
  const kar = $(el, '#kar'), dots = $(el, '#dots'), heard = $(el, '#heard'), heardText = $(el, '#heardtext'), pick = $(el, '#pick');
  const hp = $(el, '#hp');
  hp.onclick = () => {
    headphones = !headphones;
    hp.classList.toggle('on', headphones); hp.setAttribute('aria-pressed', headphones);
    app.store.saveSettings({ singHeadphones: headphones });
  };

  let alive = true, raf = 0, backing = null, song = null, built = null, listener = null, tapMode = !canSpeak;
  let gotStart = false, lastError = '';
  const lineEls = [];
  let shown = -2;
  const voice = []; // sing-along mode: share of each line with a voice

  function preview(s) {
    song = s;
    $(el, '#title').textContent = `${s.icon} ${s.title}`;
    const first = buildSong(s, 1).lines[0];
    kar.innerHTML = `<div class="ln now">${first.words.map((w) => `<span class="w">${w.syls.map((x) => x.text).join('')}</span>`).join(' ')}</div>`;
  }

  function lineEl(l) {
    const d = document.createElement('div');
    d.className = 'ln';
    l.words.forEach((w, wi) => {
      const ws = document.createElement('span');
      ws.className = 'w';
      w.syls.forEach((s) => {
        const ss = document.createElement('span');
        ss.className = 'syl'; ss.textContent = s.text.replace(/-$/, '');
        s.el = ss; ws.append(ss);
      });
      w.el = ws;
      d.append(ws);
      if (wi < l.words.length - 1) d.append(' ');
    });
    return d;
  }

  // Show the previous line (small, with its green words), the current one (big) and the next (faint).
  function showLines(cur) {
    if (cur === shown) return;
    shown = cur;
    kar.replaceChildren();
    for (const [i, cls] of [[cur - 1, 'prev'], [cur, 'now'], [cur + 1, 'next']]) {
      if (i < 0 || i >= built.lines.length) { const e = document.createElement('div'); e.className = 'ln ' + cls + ' empty'; kar.append(e); continue; }
      const e = lineEls[i] || (lineEls[i] = lineEl(built.lines[i]));
      e.className = 'ln ' + cls;
      kar.append(e);
    }
  }

  // ----- Hearing the words -----
  function markWord(w) {
    w.heard = true;
    w.el.classList.add('heard');
  }
  // Match what was heard to the words of the line being sung and the two before it
  // (recognisers often answer a little late), in order, each heard word used once.
  function hear(alts) {
    const b = backing ? backing.beat() : 0;
    let cur = built.lines.findIndex((l) => b < l.end + 1);
    if (cur < 0) cur = built.lines.length - 1;
    const open = built.lines.slice(Math.max(0, cur - 2), cur + 1).filter((l) => l.start - 1 <= b);
    // The line being sung first, then the ones before it (a late answer), so a word like "and" goes to the right line.
    const words = open.reverse().flatMap((l) => l.words).filter((w) => !w.heard && w.key);
    if (!words.length) return 0;
    let found = 0;
    for (const alt of alts) {
      const toks = tokens(alt);
      const pieces = [...toks];
      for (let i = 0; i + 1 < toks.length; i++) pieces.push(toks[i] + toks[i + 1]); // "rose mary" = rosemary
      for (const p of pieces) {
        let best = null, bestSc = 0;
        for (const w of words) {
          if (w.heard) continue;
          const sc = closeness(p, w.key);
          const need = w.key.length <= 3 ? 0.66 : 0.72;
          if (sc >= need && sc > bestSc + 0.001) { best = w; bestSc = sc; }
        }
        if (best) { markWord(best); found++; }
      }
    }
    return found;
  }

  function startListening() {
    listener = createListener({
      onResult(alts, isFinal) {
        if (!alive || !built) return;
        heardText.textContent = `"${alts[0].trim()}"`;
        heard.classList.toggle('final', isFinal);
        if (!isFinal) return; // only final answers are scored
        if (hear(alts)) { heard.classList.add('match'); setTimeout(() => heard.classList.remove('match'), 900); }
      },
      onState(state, detail) {
        if (state === 'listening' || state === 'audio') { heard.classList.add('listening'); gotStart = true; }
        if (state === 'error') {
          lastError = detail;
          if (['not-allowed', 'service-not-allowed', 'audio-capture', 'language-not-supported', 'start-failed'].includes(detail)) fallBack();
        }
      },
    });
    if (!listener.start()) fallBack();
  }
  // No speech recognition: keep going as a sing-along, noticing the voice through the meter.
  function fallBack() {
    if (tapMode) return;
    tapMode = true;
    if (listener) listener.stop();
    app.engine.resumeMic();
    heard.classList.remove('listening');
    heardText.textContent = 'Sing along!';
  }

  async function play(s) {
    pick.replaceChildren();
    preview(s);
    const p = plan(s, level);
    built = buildSong(s, p.verses);
    const ctx = app.engine.audio.ctx;
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    backing = createBacking(ctx, built, { bpm: p.bpm, headphones });
    backing.start(0.5);
    setTimeout(() => { if (alive && !tapMode && !gotStart) fallBack(lastError); }, 8000);
    if (tapMode) app.engine.audio.reseedAmbient();
    let lastVoiceCheck = 0;
    const loop = () => {
      if (!alive) return;
      const b = backing.beat();
      // Current line: the one being sung, or the next one coming during a gap.
      let cur = built.lines.findIndex((l) => b < l.end);
      if (cur < 0) cur = built.lines.length - 1;
      const l = built.lines[cur];
      showLines(cur);
      // Count-in dots before each verse (one per beat left).
      const left = Math.ceil(l.start - b);
      const inGap = b < l.start && (cur === 0 || built.lines[cur - 1].verse !== l.verse);
      dots.innerHTML = inGap && left <= built.beats * 2 ? '<span></span>'.repeat(Math.max(0, Math.min(left, built.beats * 2))) : '';
      kar.classList.toggle('waiting', b < l.start);
      // Karaoke colour sweep across each syllable.
      for (const s of l.syls) s.el.style.setProperty('--p', clamp((b - s.start) / Math.max(0.5, s.beats)).toFixed(3));
      if (cur > 0) for (const s of built.lines[cur - 1].syls) s.el.style.setProperty('--p', 1);
      // Sing-along mode: notice a voice during the line.
      if (tapMode && b >= l.start && b < l.end && performance.now() - lastVoiceCheck > 100) {
        lastVoiceCheck = performance.now();
        const f = app.engine.lastFrame, amb = app.engine.audio.ambientDb ?? -60;
        const v = voice[cur] || (voice[cur] = { on: 0, n: 0 });
        v.n++; if (f && f.db > amb + 8) v.on++;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // Wait for the end, plus a moment for the last words to be heard.
    while (alive && backing.beat() < built.end) await sleep(250);
    if (!alive) return;
    backing.stop(1.2);
    await sleep(2500);
    if (!alive) return;
    finish();
  }

  function finish() {
    cancelAnimationFrame(raf);
    if (listener) listener.stop();
    app.engine.resumeMic();
    const all = built.lines.flatMap((l) => l.words).filter((w) => w.key && !SMALL_WORDS.has(w.key));
    const clear = all.filter((w) => w.heard).length;
    const linesSung = tapMode
      ? built.lines.filter((l, i) => voice[i] && voice[i].n && voice[i].on / voice[i].n >= 0.3).length
      : built.lines.filter((l) => l.words.some((w) => w.heard && !SMALL_WORDS.has(w.key))).length;
    const summary = {
      song: song.id, lines: built.lines.length, linesSung, level,
      words: tapMode ? null : all.length, clear: tapMode ? null : clear,
      clarity: tapMode ? null : Math.round((100 * clear) / Math.max(1, all.length)),
    };
    const progress = recordGame('sing', summary);
    app.go('results', { game: 'sing', summary, progress });
  }

  // Start: one tap. With one song, a big play button; with more, tapping a song starts it.
  music.stopNow();
  const idx = (lastSong + 1) % SONGS.length;
  preview(SONGS[idx]);
  const begin = (i) => {
    app.store.saveSettings({ lastSong: i });
    if (canSpeak) { app.engine.pauseMic(); startListening(); }
    else app.engine.audio.ctx.resume();
    play(SONGS[i]);
  };
  if (SONGS.length === 1) {
    waitTap(el, { float: true, label: 'Start singing', onTap: () => begin(0) });
  } else {
    pick.innerHTML = SONGS.map((s, i) => `<button class="song-tile${i === idx ? ' first' : ''}" data-i="${i}"><span>${s.icon}</span>${s.title}</button>`).join('');
    pick.querySelectorAll('button').forEach((b) => (b.onclick = () => begin(+b.dataset.i)));
  }

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    if (backing) backing.stop(0.3);
    if (listener) listener.stop();
    app.engine.resumeMic();
  };
}
