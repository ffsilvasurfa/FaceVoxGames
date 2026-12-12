// Microphone level meter using the Web Audio API.
// Levels are in dBFS (0 = the mic's maximum). They are NOT calibrated sound pressure levels:
// each phone's mic differs, so every exercise scores the user against their own calibration.
import { CONFIG } from '../config.js';

export class AudioInput {
  constructor() {
    this.db = -100;          // instantaneous level (dBFS)
    this.smoothDb = -100;    // smoothed level, used by the games
    this.ambientDb = -60;    // slow-moving estimate of background noise, for hands-free menus
  }

  async start(stream) {
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    const src = this.ctx.createMediaStreamSource(stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0;
    src.connect(this.analyser);
    this.buf = new Float32Array(this.analyser.fftSize);
  }

  sample(dtMs) {
    if (!this.analyser) return;
    this.analyser.getFloatTimeDomainData(this.buf);
    let sum = 0;
    for (let i = 0; i < this.buf.length; i++) sum += this.buf[i] * this.buf[i];
    const rms = Math.sqrt(sum / this.buf.length);
    this.db = 20 * Math.log10(Math.max(rms, 1e-7));
    const a = 1 - Math.exp(-dtMs / CONFIG.audio.smoothingMs);
    this.smoothDb += a * (this.db - this.smoothDb);
    // Ambient tracker: drops quickly to quiet levels, rises very slowly.
    const k = this.smoothDb < this.ambientDb ? 1 - Math.exp(-dtMs / 300) : 1 - Math.exp(-dtMs / 20000);
    this.ambientDb += k * (this.smoothDb - this.ambientDb);
  }
}
