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
