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
