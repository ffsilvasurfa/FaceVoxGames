// Sing: karaoke singing practice (Fiona, 16 Dec). Just for fun (19 Dec): speech recognition
// couldn't follow singing, so nothing listens or scores the words. The words light up in time with
// the music; songs marked crowd: true have a football crowd singing along, clapping and cheering.
// One tap starts (choosing the song when there's more than one); then it runs by itself to the end.
// The backing is our own synth (js/ui/backing.js) and dips a little while you sing.
import { h, $, sleep, clamp } from '../ui/dom.js';
import { recordGame, gameLevel } from '../progress.js';
import { waitTap } from '../ui/ready.js';
import { music } from '../ui/music.js';
import { SONGS, buildSong } from '../games/songs.js';
import { createBacking } from '../ui/backing.js';

// Level sets the speed and how many verses: never rushed at first.
const plan = (song, level) => ({
  bpm: Math.round(song.bpm * (level <= 1 ? 0.85 : level === 2 ? 0.92 : 1)),
  verses: Math.min(song.verses.length, level <= 1 ? 2 : 3 + Math.floor((level - 3) / 2)),
});

export function sing(app) {
  const level = gameLevel('sing');
  const settings = app.store.settings();
  let headphones = !!settings.singHeadphones;
  const lastSong = settings.lastSong ?? -1;
  const el = h(`
    <section class="screen sing">
      <div class="sing-top">
        <span class="sing-title" id="title"></span>
        <button class="sing-hp ${headphones ? 'on' : ''}" id="hp" aria-label="Wearing headphones?" aria-pressed="${headphones}">🎧</button>
      </div>
      <div class="karaoke" id="kar"></div>
      <div class="sing-dots" id="dots" aria-hidden="true"></div>
      <div class="song-pick" id="pick"></div>
    </section>`);
  app.root.append(el);
  const kar = $(el, '#kar'), dots = $(el, '#dots'), pick = $(el, '#pick');
  const hp = $(el, '#hp');
  hp.onclick = () => {
    headphones = !headphones;
    hp.classList.toggle('on', headphones); hp.setAttribute('aria-pressed', headphones);
    app.store.saveSettings({ singHeadphones: headphones });
  };

  let alive = true, raf = 0, backing = null, song = null, built = null;
  const lineEls = [];
  let shown = -2;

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
      d.append(ws);
      if (wi < l.words.length - 1) d.append(' ');
    });
    return d;
  }

  // Show the previous line (small), the current one (big) and the next (faint).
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

  async function play(s) {
    pick.replaceChildren();
    el.classList.remove('picking');
    preview(s);
    const p = plan(s, level);
    built = buildSong(s, p.verses);
    const ctx = app.engine.audio.ctx;
    if (ctx.state === 'suspended') await ctx.resume().catch(() => {});
    backing = createBacking(ctx, built, { bpm: p.bpm, headphones, crowd: !!s.crowd });
    backing.start(0.5);
    const loop = () => {
      if (!alive) return;
      const b = backing.beat();
      // Current line: the one being sung, or the next one coming during a gap.
      let cur = built.lines.findIndex((l) => b < l.end);
      if (cur < 0) cur = built.lines.length - 1;
      const l = built.lines[cur], first = l.syls[0].start;
      showLines(cur);
      // Count-in dots before each verse (one per beat left).
      const left = Math.ceil(first - b);
      const inGap = b < first && (cur === 0 || built.lines[cur - 1].verse !== l.verse);
      dots.innerHTML = inGap ? '<span></span>'.repeat(Math.max(0, Math.min(left, built.beats * 2))) : '';
      kar.classList.toggle('waiting', b < first);
      // Karaoke colour sweep across each syllable.
      for (const x of l.syls) x.el.style.setProperty('--p', clamp((b - x.start) / Math.max(0.5, x.beats)).toFixed(3));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    while (alive && backing.beat() < built.end) await sleep(250);
    if (!alive) return;
    if (s.crowd) await sleep(1500); // let the cheer ring out
    backing.stop(1.5);
    await sleep(1600);
    if (!alive) return;
    cancelAnimationFrame(raf);
    const summary = { song: song.id, icon: song.icon, verses: p.verses, lines: built.lines.length, level };
    const progress = recordGame('sing', summary);
    app.go('results', { game: 'sing', summary, progress });
  }

  // Start: one tap. With one song, a big play button; with more, tapping a song starts it.
  music.stopNow();
  const idx = (lastSong + 1) % SONGS.length;
  preview(SONGS[idx]);
  const begin = (i) => {
    app.store.saveSettings({ lastSong: i });
    app.engine.audio.ctx.resume();
    play(SONGS[i]);
  };
  if (SONGS.length === 1) {
    waitTap(el, { float: true, label: 'Start singing', onTap: () => begin(0) });
  } else {
    el.classList.add('picking');
    $(el, '#title').textContent = '🎤';
    pick.innerHTML = SONGS.map((s, i) => `<button class="song-tile${i === idx ? ' first' : ''}" data-i="${i}" aria-label="Sing ${s.title}"><span>${s.icon}</span>${s.title}</button>`).join('');
    pick.querySelectorAll('button').forEach((b) => (b.onclick = () => begin(+b.dataset.i)));
  }

  return () => {
    alive = false;
    cancelAnimationFrame(raf);
    if (backing) backing.stop(0.3);
  };
}
