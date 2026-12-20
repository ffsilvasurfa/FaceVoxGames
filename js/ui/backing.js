// Karaoke backing band, synthesised live (no recordings): a soft bass, a plucked waltz/strum
// accompaniment and a wordless guide melody (a gentle flute-like tone). Songs marked crowd: true
// get a football-ground feel instead: a crowd of "aah" voices singing the tune, a murmur, claps on
// the off-beats and a cheer at the end.
// It dips a little while the words are sung, so your own voice stays on top, and comes back up
// between lines. With headphones on, it stays full.
import { chordNotes } from '../games/songs.js';

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

export function createBacking(ctx, built, { bpm, headphones = false, crowd = false, lookahead = 2 } = {}) {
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
    ? { band: 0.9, bandDuck: 0.75, guide: crowd ? 0.8 : 0.5, guideDuck: crowd ? 0.65 : 0.35 }
    : { band: 0.7, bandDuck: 0.4, guide: crowd ? 0.7 : 0.3, guideDuck: crowd ? 0.45 : 0.18 };
  band.gain.value = LV.band; guide.gain.value = LV.guide;

  const events = [];
  // Bass on the first beat of each bar, chord plucks on the others (oom-pah-pah in 3/4).
  for (const c of built.chords) {
    const notes = chordNotes(c.name);
    for (let b = c.start; b < c.start + c.beats; b++) {
      const inBar = b % built.beats;
      // 3/4: bass on 1, chords on 2 and 3. 4/4: bass on 1 and 3 (the fifth on 3), chords on 2 and 4.
      const bassBeat = built.beats === 4 ? inBar === 0 || inBar === 2 : inBar === 0;
      if (bassBeat) events.push({ t: b, fn: (t) => bass(t, notes[0] - 12 + (inBar === 2 ? 7 : 0), spb * (built.beats === 4 ? 1.8 : built.beats * 0.9)) });
      else {
        events.push({ t: b, fn: (t) => strum(t, notes, spb * 0.9) });
        if (crowd) events.push({ t: b, fn: (t) => clap(t) });
      }
    }
  }
  for (const n of built.melody) events.push({ t: n.start, fn: (t) => (crowd ? choir : flute)(t, n.midi, n.beats * spb) });
  if (crowd) {
    events.push({ t: -0.5, fn: (t) => murmur(t, (built.end + 1) * spb) });
    events.push({ t: built.end - built.beats * 2, fn: (t) => cheer(t) });
  }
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
  // A crowd singing "aah": a few slightly out-of-step voices, each a buzzy tone shaped by
  // the two resonances of an open "ah" vowel, an octave apart (men and women).
  const vowel = ctx.createGain(), f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(), vMix = ctx.createGain();
  f1.type = 'bandpass'; f1.frequency.value = 750; f1.Q.value = 4;
  f2.type = 'bandpass'; f2.frequency.value = 1200; f2.Q.value = 5;
  vowel.connect(f1).connect(vMix); vowel.connect(f2).connect(vMix);
  vMix.gain.value = 2.2; vMix.connect(guide);
  const VOICES = [[-12, -9], [-12, 7], [0, -5], [0, 11], [0, 2], [-12, 0]];
  function choir(t, m, dur) {
    VOICES.forEach(([oct, cents], i) => {
      const at = t + (i % 3) * 0.025;
      const o = ctx.createOscillator(), g = ctx.createGain(), vib = ctx.createOscillator(), vg = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = hz(m + oct); o.detune.value = cents;
      vib.frequency.value = 4.5 + i * 0.4; vg.gain.value = 9;
      vib.connect(vg).connect(o.detune);
      o.connect(g).connect(vowel);
      env(g, at, 0.05, 0.08, dur * 0.97, 0.12);
      o.start(at); vib.start(at); o.stop(at + dur + 0.3); vib.stop(at + dur + 0.3);
    });
  }
  // Hand claps: a crowd's worth of short noise bursts, slightly spread out.
  let noiseBuf = null;
  const noiseBuffer = () => {
    if (noiseBuf) return noiseBuf;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  };
  function noiseNode(t, dur, type, freq, q) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuffer(); src.loop = true;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    src.connect(f).connect(g);
    src.start(t, Math.random()); src.stop(t + dur + 0.1);
    return { g, f };
  }
  function clap(t) {
    for (let i = 0; i < 4; i++) {
      const at = t + Math.random() * 0.03, { g } = noiseNode(at, 0.12, 'bandpass', 1100 + Math.random() * 600, 1.4);
      g.connect(band);
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.12, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
    }
  }
  // Background murmur of a crowd, gently rising and falling.
  function murmur(t, dur) {
    const { g, f } = noiseNode(t, dur, 'bandpass', 450, 0.8);
    g.connect(band);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + 2); g.gain.setValueAtTime(0.05, t + dur - 1.5); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    const lfo = ctx.createOscillator(), lg = ctx.createGain();
    lfo.frequency.value = 0.15; lg.gain.value = 120; lfo.connect(lg).connect(f.frequency); lfo.start(t); lfo.stop(t + dur);
  }
  // The cheer at the end: a roar that swells and fades, with a couple of whistles.
  function cheer(t) {
    const { g } = noiseNode(t, 4.5, 'bandpass', 900, 0.6);
    g.connect(bus);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.8); g.gain.setTargetAtTime(0.0001, t + 2.2, 0.8);
    [0.4, 1.3].forEach((d) => {
      const o = ctx.createOscillator(), wg = ctx.createGain();
      o.frequency.setValueAtTime(1900, t + d); o.frequency.exponentialRampToValueAtTime(2600, t + d + 0.25); o.frequency.exponentialRampToValueAtTime(1800, t + d + 0.5);
      o.connect(wg).connect(bus);
      wg.gain.setValueAtTime(0.0001, t + d); wg.gain.exponentialRampToValueAtTime(0.05, t + d + 0.05); wg.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.55);
      o.start(t + d); o.stop(t + d + 0.6);
    });
  }
  function duck(t, on) {
    band.gain.setTargetAtTime(on ? LV.bandDuck : LV.band, t, 0.25);
    guide.gain.setTargetAtTime(on ? LV.guideDuck : LV.guide, t, 0.25);
  }
  function pump() {
    if (stopped) return;
    const horizon = (ctx.currentTime - t0) / spb + lookahead / spb; // schedule a couple of seconds ahead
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
      bus.gain.linearRampToValueAtTime(1.6, ctx.currentTime + delay); // phone speakers are small: a little louder overall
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
