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
  return { threshold, voiced: (f) => f.db > threshold(f) };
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
