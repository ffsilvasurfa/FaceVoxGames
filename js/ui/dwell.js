// Hands-free choice: hold a smile or an 'aah' for a moment to "press" a button.
// Each target shows a filling ring so the user sees it is about to trigger.
import { CONFIG } from '../config.js';

export class Dwell {
  constructor(targets, dwellMs = CONFIG.handsFree.dwellMs) {
    // targets: [{ el, test(frame) -> bool, action() }]
    this.targets = targets.map((t) => ({ ...t, held: 0 }));
    this.dwellMs = dwellMs;
    this.fired = false;
  }
  update(frame) {
    if (this.fired) return;
    for (const t of this.targets) {
      t.held = t.test(frame) ? t.held + frame.dt : Math.max(0, t.held - frame.dt * 2);
      t.el.style.setProperty('--dwell', Math.min(1, t.held / this.dwellMs));
      if (t.held >= this.dwellMs) { this.fired = true; t.action(); return; }
    }
  }
}

// Default tests used by menus. Hands-free voice uses the ambient tracker,
// so it works before any calibration.
export const tests = {
  smile: (profile) => (f) => f.facePresent && (profile
    ? (f.smileRaw - profile.rest) / Math.max(0.05, profile.max - profile.rest) > 0.6
    : f.smileRaw > 0.45),
  aah: () => (f) => f.db > f.ambientDb + 15,
};
