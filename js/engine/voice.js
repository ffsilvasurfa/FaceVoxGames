// One shared rule for "is the user voicing right now?", used by every voice game.
// It is relative to the room's live background level, so it works on any phone or mic,
// and it never needs more than the user's own comfortable 'aah' from calibration.
import { CONFIG } from '../config.js';

export function voiceGate(cal, engine) {
  if (engine) engine.audio.reseedAmbient();
  const above = CONFIG.audio.voiceAboveAmbientDb;
  const threshold = (f) => {
    const amb = f.ambientDb ?? cal.noiseDb;
    // Normally background + 8 dB; capped so a comfortable aah (from calibration) always counts,
    // but never closer than 4 dB to the background.
    return Math.max(amb + 4, Math.min(amb + above, cal.aahDb - 6));
  };
  // Starting uses the calm, smoothed level. Stopping must be noticed FAST (Fiona's Drive car and a
  // friend's golf ball kept going ~2 s after the aah ended): the end of an aah fades slowly and can
  // stay above the room level for a while, so voicing also ends as soon as the instant level drops
  // well below the level you were holding (or below the threshold) for about 0.1 s.
  let on = false, held = -100, below = 0, last = 0;
  function voiced(f) {
    if (f.now === last) return on;
    const dt = last ? Math.min(100, f.now - last) : 16;
    last = f.now;
    const th = threshold(f), raw = f.rawDb ?? f.db;
    if (!on) {
      if (f.db > th) { on = true; held = Math.max(f.db, raw); below = 0; }
      return on;
    }
    const off = Math.max(th, held - CONFIG.audio.stopDropDb);
    if (raw < off) below += dt;
    else { below = 0; held += (1 - Math.exp(-dt / 500)) * (raw - held); }
    if (below >= CONFIG.audio.stopAfterMs) on = false;
    return on;
  }
  return { threshold, voiced };
}

// Before each try: wait until the user is quiet for a moment. If the room never seems quiet,
// the background estimate must be too low (e.g. the mic started on silence), so reset it to
// the current level: the user is meant to be quiet at this point.
export async function waitForQuiet(app, gate, isAlive = () => true) {
  let quietMs = 0, waitedMs = 0, last = performance.now();
  while (isAlive()) {
    await new Promise((r) => setTimeout(r, 50));
    const now = performance.now(), dt = now - last; last = now;
    const f = app.engine.lastFrame;
    if (!f) continue;
    quietMs = gate.voiced(f) ? 0 : quietMs + dt;
    waitedMs += dt;
    if (quietMs >= 250) return;
    if (waitedMs > 2500) { app.engine.audio.ambientDb = app.engine.audio.smoothDb; app.engine.audio.loudMs = 0; waitedMs = 0; }
  }
}

// The room and your voice, told apart (Golf, Fiona 31 Dec: the ball moved when nobody had said a word).
// The live background level can start far too low (many PC microphones fade in when they open), and then the room
// itself sounds like a voice that never stops. So this keeps its own picture of the last five seconds:
//   - whatever level was there for a good part of that time is the room, not you;
//   - an aah has a note to it. A sound with no note at all (a fan, a car, a rustle) isn't one.
// Call hear() on every frame, also while nothing is being listened for. `busy` = you are saying aah just now.
export function roomWatch(app) {
  const audio = app.engine.audio, bins = [];
  audio.pitchOn = true;
  let sum = 0, n = 0, ms = 0, since = 0;
  return {
    get hasNote() { return audio.pitchConf > 0; },
    hear(dt, busy) {
      if (busy || audio.db < -100) return;
      since += dt;
      if (since < 1000) return; // the microphone is still opening
      sum += audio.smoothDb; n++; ms += dt;
      if (ms >= 200) { bins.push(sum / n); if (bins.length > 25) bins.shift(); sum = n = ms = 0; }
      if (bins.length < 4) { audio.ambientDb = Math.max(audio.ambientDb ?? -100, Math.min(audio.smoothDb, bins[0] ?? 0)); return; }
      const room = [...bins].sort((a, b) => a - b)[Math.floor(bins.length * 0.3)];
      if (audio.ambientDb == null || audio.ambientDb < room) { audio.ambientDb = room; audio.loudMs = 0; }
    },
    // That was the room after all: take it as the background from now on.
    isRoom() { bins.fill(audio.smoothDb); audio.ambientDb = audio.smoothDb; audio.loudMs = 0; },
    stop() { audio.pitchOn = false; },
  };
}
