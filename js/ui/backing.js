// Karaoke backing band, synthesised live (no recordings, no voice): a soft bass, a plucked
// waltz/strum accompaniment and an optional wordless guide melody (a gentle flute-like tone).
// Because nothing in it has words, speech recognition can't mistake it for the singer.
// It DUCKS while the words are being sung (quieter on the phone's speaker, so the mic hears the
// singer), and comes back up between lines. With headphones on, it can stay full.
import { chordNotes } from '../games/songs.js';

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function createBacking(ctx, built, { bpm, headphones = false } = {}) {
  const spb = 60 / bpm;
  const bus = ctx.createGain(), band = ctx.createGain(), guide = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 2200;
  band.connect(lp).connect(bus);
  guide.connect(bus);
  bus.connect(ctx.destination);
  bus.gain.value = 0;

  // Levels. On the speaker the band dips while you sing; the guide tune is only a hint.
  const LV = headphones
    ? { band: 0.9, bandDuck: 0.75, guide: 0.5, guideDuck: 0.35 }
    : { band: 0.7, bandDuck: 0.28, guide: 0.28, guideDuck: 0.12 };
  band.gain.value = LV.band; guide.gain.value = LV.guide;

  const events = [];
  // Bass on the first beat of each bar, chord plucks on the others (oom-pah-pah in 3/4).
  for (const c of built.chords) {
    const notes = chordNotes(c.name);
    for (let b = c.start; b < c.start + c.beats; b++) {
      const inBar = b % built.beats;
      if (inBar === 0) events.push({ t: b, fn: (t) => bass(t, notes[0] - 12, spb * built.beats * 0.9) });
      else events.push({ t: b, fn: (t) => strum(t, notes, spb * 0.9) });
    }
  }
  for (const n of built.melody) events.push({ t: n.start, fn: (t) => flute(t, n.midi, n.beats * spb) });
  // Ducking follows the sung lines.
  for (const l of built.lines) {
    events.push({ t: l.start - 0.25, fn: (t) => duck(t, true) });
    events.push({ t: l.end - 0.6, fn: (t) => duck(t, false) });
  }
  events.sort((a, b) => a.t - b.t);

  let t0 = 0, next = 0, timer = null, stopped = false;

  function env(g, t, peak, attack, dur, release = 0.12) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.setTargetAtTime(0.0001, t + Math.max(attack, dur - release), release / 2.5);
  }
  function bass(t, m, dur) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = hz(m);
    o.connect(g).connect(band);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function strum(t, notes, dur) {
    notes.slice(0, 3).forEach((m, i) => {
      const at = t + i * 0.018;
      for (const [type, vol] of [['triangle', 0.07], ['sine', 0.05]]) {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.value = hz(m + 12) * (type === 'sine' ? 2 : 1);
        o.connect(g).connect(band);
        g.gain.setValueAtTime(0.0001, at);
        g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
        o.start(at); o.stop(at + dur + 0.05);
      }
    });
  }
  function flute(t, m, dur) {
    const o = ctx.createOscillator(), g = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain();
    o.type = 'sine'; o.frequency.value = hz(m);
    vib.frequency.value = 5; vg.gain.value = hz(m) * 0.006;
    vib.connect(vg).connect(o.frequency);
    o.connect(g).connect(guide);
    env(g, t, 0.22, 0.06, dur * 0.95, 0.15);
    o.start(t); vib.start(t); o.stop(t + dur + 0.3); vib.stop(t + dur + 0.3);
  }
  function duck(t, on) {
    band.gain.setTargetAtTime(on ? LV.bandDuck : LV.band, t, 0.25);
    guide.gain.setTargetAtTime(on ? LV.guideDuck : LV.guide, t, 0.25);
  }
  function pump() {
    if (stopped) return;
    const horizon = (ctx.currentTime - t0) / spb + 2 / spb; // schedule about 2 s ahead
    while (next < events.length && events[next].t <= horizon) {
      const e = events[next++];
      const at = t0 + e.t * spb;
      if (at >= ctx.currentTime - 0.05) e.fn(Math.max(at, ctx.currentTime));
    }
  }

  return {
    // Starts in `delay` seconds; returns the audio-clock time of beat 0.
    start(delay = 0.4) {
      t0 = ctx.currentTime + delay;
      bus.gain.setValueAtTime(0, ctx.currentTime);
      bus.gain.linearRampToValueAtTime(1, ctx.currentTime + delay);
      pump();
      timer = setInterval(pump, 200);
      return t0;
    },
    // Where we are, in beats (negative before the start).
    beat() { return (ctx.currentTime - t0) / spb; },
    stop(fade = 0.6) {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      const now = ctx.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(bus.gain.value, now);
      bus.gain.linearRampToValueAtTime(0, now + fade);
      setTimeout(() => { try { bus.disconnect(); } catch { /* ignore */ } }, fade * 1000 + 100);
    },
  };
}
