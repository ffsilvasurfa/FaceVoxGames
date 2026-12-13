// Shared input engine: owns the camera, microphone, and one animation loop.
// Screens subscribe with engine.onFrame(fn) and get a snapshot every frame.
import { AudioInput } from './audio.js';
import { FaceInput } from './face.js';
import { initSound } from '../ui/sound.js';

export class Engine {
  constructor(videoEl) {
    this.video = videoEl;
    this.audio = new AudioInput();
    this.face = new FaceInput();
    this.listeners = new Set();
    this.running = false;
    this.faceReady = false;
  }

  // Must be called from a tap (browsers require a user gesture for mic, camera, and audio).
  async start(onStatus = () => {}) {
    if (this.running) return; // already started (e.g. user went back to the start screen)
    onStatus('Asking for camera and microphone…');
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        // Turn off phone processing so volume readings reflect the user's real effort.
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => {});
    await this.audio.start(this.stream);
    initSound(this.audio.ctx);
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.tick);
    onStatus('Loading face tracking…');
    await this.face.start(this.video);
    this.faceReady = true;
  }

  // Speech recognition needs the microphone to itself on many phones (iPhone especially):
  // release our mic while it listens, and take it back afterwards. The camera keeps running.
  pauseMic() {
    if (!this.stream || this.micPaused) return;
    this.micPaused = true;
    this.stream.getAudioTracks().forEach((t) => { t.stop(); this.stream.removeTrack(t); });
  }
  async resumeMic() {
    if (!this.micPaused) return;
    this.micPaused = false;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      s.getAudioTracks().forEach((t) => this.stream.addTrack(t));
      this.audio.connect(s);
      if (this.audio.ctx.state === 'suspended') await this.audio.ctx.resume();
    } catch (e) { console.warn('could not get the microphone back', e); }
  }

  tick = (now) => {
    if (!this.running) return;
    const dt = Math.min(100, now - this.last);
    this.last = now;
    this.audio.sample(dt);
    if (this.faceReady) {
      // Phones can pause the camera video (e.g. after it moves on the page): keep it playing.
      if (this.video.paused && now - (this.lastKick || 0) > 1000) { this.lastKick = now; this.video.play().catch(() => {}); }
      try { this.face.sample(now); } catch (e) { console.warn(e); }
    }
    const frame = {
      now, dt,
      db: this.audio.smoothDb,
      rawDb: this.audio.db,
      ambientDb: this.audio.ambientDb,
      pitchHz: this.audio.pitchHz,
      pitchConf: this.audio.pitchConf,
      facePresent: this.face.present,
      faceReady: this.faceReady,
      smileRaw: this.face.smileRaw,
      smileLeft: this.face.smileLeft,
      smileRight: this.face.smileRight,
      blend: this.face.blend,
    };
    this.lastFrame = frame;
    for (const fn of this.listeners) {
      try { fn(frame); } catch (e) { console.error(e); }
    }
    requestAnimationFrame(this.tick);
  };

  onFrame(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}
