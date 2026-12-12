// "Pick 1-4 with a sustained aah": a dial with a coloured zone in the middle of each quarter.
// Holding an aah moves the hand round; stopping inside a zone picks that number.
// Used by Aah Sudoku and its practice screen.
import { CONFIG } from '../config.js';
import { createDial } from '../ui/dial.js';
import { voiceGate, waitForQuiet } from '../engine/voice.js';
import { createLevelBar } from '../ui/levelbar.js';
import { sleep } from '../ui/dom.js';

const ZONE_COLORS = ['#7cc8ff', '#ffd54a', '#8fe08a', '#ff9fc4'];

export function createZonePicker(app, cal) {
  const Z = CONFIG.sudoku, A = CONFIG.aah;
  const zones = [1, 2, 3, 4].map((n) => ({ from: (n - 1 + 0.2) / 4, to: (n - 0.2) / 4, label: n, color: ZONE_COLORS[n - 1] }));
  const fullMs = 4 * Z.stepMs;
  const dial = createDial({ period: fullMs / 1000, zones });
  const lb = createLevelBar();
  const gate = voiceGate(cal, app.engine);
  let cur = null, voicedMs = 0;

  const unsub = app.engine.onFrame((f) => {
    lb.update(f, gate.threshold(f));
    if (!cur) return;
    const s = cur, voiced = gate.voiced(f);
    if (s.phase === 'waiting' && voiced) { s.phase = 'voicing'; s.lastVoiced = f.now; s.onStart && s.onStart(); }
    if (s.phase !== 'voicing') return;
    if (voiced) { s.lastVoiced = f.now; s.ms += f.dt; voicedMs += f.dt; }
    dial.update(s.ms / 1000, voiced ? 'good' : 'low');
    // Went past the last zone: that's a miss, reset straight away.
    if (s.ms > zones[3].to * fullMs + 150) s.phase = 'ended';
    if (f.now - s.lastVoiced > A.endAfterSilenceMs) s.phase = 'ended';
  });

  return {
    dial, levelBar: lb,
    get voicedMs() { return voicedMs; },
    // Resolves with 1-4, 0 for a miss (stopped between zones or overshot), or null if cancelled.
    async pick({ onStart } = {}) {
      dial.update(0);
      const me = { phase: 'quiet', ms: 0, onStart };
      cur = me;
      // A short silence first, so a still-running aah doesn't start the next try.
      await waitForQuiet(app, gate, () => cur === me);
      if (cur !== me) return null;
      me.phase = 'waiting';
      while (cur === me && me.phase !== 'ended') await sleep(30);
      if (cur !== me) return null;
      cur = null;
      const frac = me.ms / fullMs;
      const z = zones.findIndex((zz) => frac >= zz.from - 0.005 && frac <= zz.to + 0.005);
      dial.update(0); // reset the hand immediately
      return z + 1;
    },
    cancel() { cur = null; },
    destroy() { cur = null; unsub(); },
  };
}
