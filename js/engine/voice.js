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
