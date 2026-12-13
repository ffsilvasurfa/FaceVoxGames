// Microphone level meter using the Web Audio API.
// Levels are in dBFS (0 = the mic's maximum). They are NOT calibrated sound pressure levels:
// each phone's mic differs, so every exercise scores the user against their own calibration.
import { CONFIG } from '../config.js';

export class AudioInput {
  constructor() {
    this.db = -100;          // instantaneous level (dBFS)
    this.smoothDb = -100;    // smoothed level, used by the games
    this.ambientDb = null;   // live estimate of the room's background level (see sample)
    this.loudMs = 0;
    this.pitchOn = false;    // voice pitch is only worked out while a game asks for it (it costs a little CPU)
    this.pitchHz = 0;        // detected voice pitch (0 = none), with pitchConf 0..1
    this.pitchConf = 0;
  }

  async start(stream) {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0;
    this.connect(stream);
    this.buf = new Float32Array(this.analyser.fftSize);
  }

  // (Re)attach a microphone stream to the level meter.
  connect(stream) {
    if (this.src) try { this.src.disconnect(); } catch { /* ignore */ }
    this.src = this.ctx.createMediaStreamSource(stream);
    this.src.connect(this.analyser);
  }

  // Called when a voice game starts (the user is usually quiet then). If the background
  // estimate is too low, raise it to the current level; it falls back quickly if that was a voice.
  reseedAmbient() {
    if (this.ambientDb == null || this.smoothDb > this.ambientDb) this.ambientDb = this.smoothDb;
    this.loudMs = 0;
  }

  // Voice pitch by the YIN method (de Cheveigné & Kawahara, 2002) on the current buffer,
  // halved in sample rate to keep it cheap. Looks for 65-500 Hz, which covers speaking voices.
  detectPitch() {
    const sr = this.ctx.sampleRate / 2, n = this.buf.length >> 1;
    if (!this.half || this.half.length !== n) { this.half = new Float32Array(n); this.yin = new Float32Array(n); }
    const x = this.half;
    for (let i = 0; i < n; i++) x[i] = (this.buf[2 * i] + this.buf[2 * i + 1]) * 0.5;
    const tMin = Math.floor(sr / 500), tMax = Math.min(Math.floor(sr / 65), (n >> 1) - 1), w = n - tMax;
    const d = this.yin;
    let run = 0, best = -1;
    d[0] = 1;
    for (let t = 1; t <= tMax; t++) {
      let s = 0;
      for (let i = 0; i < w; i++) { const v = x[i] - x[i + t]; s += v * v; }
      run += s;
      d[t] = run > 0 ? (s * t) / run : 1;
    }
    for (let t = tMin; t <= tMax; t++) {
      if (d[t] < 0.2) { while (t + 1 <= tMax && d[t + 1] < d[t]) t++; best = t; break; }
    }
    if (best < 0) { this.pitchHz = 0; this.pitchConf = 0; return; }
    // parabolic interpolation around the dip
    let tt = best;
    if (best > 1 && best < tMax) {
      const a = d[best - 1], b = d[best], c = d[best + 1], den = a + c - 2 * b;
      if (den > 0) tt = best + (a - c) / (2 * den);
    }
    this.pitchHz = sr / tt;
    this.pitchConf = 1 - d[best];
  }

  sample(dtMs) {
    if (!this.analyser) return;
    this.analyser.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (let i = 0; i < this.buf.length; i++) sum += this.buf[i] * this.buf[i];
    const rms = Math.sqrt(sum / this.buf.length);
    this.db = 20 * Math.log10(Math.max(rms, 1e-7));
    if (this.pitchOn) this.detectPitch(); else this.pitchHz = 0;
    if (!this.started) { this.started = true; this.smoothDb = this.db; } // start from the real level, not -100
    const a = 1 - Math.exp(-dtMs / CONFIG.audio.smoothingMs);
    this.smoothDb += a * (this.db - this.smoothDb);
    // Room background tracker, so "is the user voicing?" works the same on any phone or mic:
    //  - follows quieter levels quickly,
    //  - follows small rises over a few seconds (a fan, traffic),
    //  - ignores anything clearly above it (that's the user's voice), so a long aah never "becomes" background,
    //  - but if something loud never stops for 45 s, accepts it as the new background.
    //  - ignores digital silence (some mics send exact zeros while starting up),
    //  - errs high when unsure: it falls to the true background within a second, whereas a
    //    value that is too low would make every sound count as voice.
    if (this.db < -100) return;
    if (this.ambientDb == null) { this.ambientDb = this.smoothDb; return; }
    const above = this.smoothDb - this.ambientDb;
    let tau;
    if (above <= 0) { tau = 400; this.loudMs = 0; }
    else if (above < CONFIG.audio.voiceAboveAmbientDb) { tau = 4000; this.loudMs = 0; }
    else { this.loudMs += dtMs; tau = this.loudMs > 45000 ? 2000 : Infinity; }
    if (tau !== Infinity) this.ambientDb += (1 - Math.exp(-dtMs / tau)) * (this.smoothDb - this.ambientDb);
  }
}
