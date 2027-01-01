// Shared input engine: owns the camera, microphone, and one animation loop.
// Screens subscribe with engine.onFrame(fn) and get a snapshot every frame.
import { AudioInput } from './audio.js';
import { FaceInput } from './face.js';
import { initSound } from '../ui/sound.js';

// While a demo plays or the PLAY button is waiting (see ui/ready.js), games get a still face and silence,
// so nothing on screen responds to the player until they have pressed PLAY. Face presence and the face
// points (the live mesh, like the camera picture) still come through so people can get into view.
export const inputGate = { held: 0 };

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
  // { video: false } leaves the camera alone, for a stand-alone voice game.
  // { video: 'optional' } asks for both, goes on with just the microphone if there is no camera (or no leave to
  // use it), and loads face tracking behind the game, so nobody waits for it.
  async start(onStatus = () => {}, { video = true } = {}) {
    if (this.running) return; // already started (e.g. user went back to the start screen)
    onStatus(video ? 'Asking for camera and microphone…' : '');
    const optional = video === 'optional', ask = (camera) => navigator.mediaDevices.getUserMedia({
      audio: {
        // Turn off phone processing so volume readings reflect the user's real effort.
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
      video: camera && { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
    });
    try { this.stream = await ask(!!video); } catch (e) {
      if (!optional) throw e;
      video = false;
      this.stream = await ask(false);
    }
    if (video) {
      this.video.srcObject = this.stream;
      await this.video.play().catch(() => {});
    }
    await this.audio.start(this.stream);
    initSound(this.audio.ctx);
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.tick);
    if (!video) return;
    if (optional) { this.face.start(this.video).then(() => { this.faceReady = true; }).catch((e) => console.warn('no face tracking', e)); return; }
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
      this.checkDark(now);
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
      landmarks: this.face.landmarks,
    };
    if (inputGate.held > 0) {
      const still = {};
      for (const k in frame.blend) still[k] = 0;
      Object.assign(frame, { db: -100, rawDb: -100, pitchHz: 0, pitchConf: 0, smileRaw: 0, smileLeft: 0, smileRight: 0, blend: still, held: true });
    }
    this.lastFrame = frame;
    for (const fn of this.listeners) {
      try { fn(frame); } catch (e) { console.error(e); }
    }
    requestAnimationFrame(this.tick);
  };

  // Is the camera picture black? (PC webcams with a privacy cover or shutter, a camera already
  // in use by another app, or a "virtual camera" chosen by default all give black frames:
  // Fiona's PC, 13 Dec.) Checked about once a second on a tiny copy of the picture.
  checkDark(now) {
    if (now - (this.lastDarkCheck || 0) < 1000) return;
    this.lastDarkCheck = now;
    const v = this.video;
    if (!this.darkCanvas) { this.darkCanvas = document.createElement('canvas'); this.darkCanvas.width = 16; this.darkCanvas.height = 12; }
    let avg = 0;
    try {
      if (v.videoWidth) {
        const g = this.darkCanvas.getContext('2d', { willReadFrequently: true });
        g.drawImage(v, 0, 0, 16, 12);
        const d = g.getImageData(0, 0, 16, 12).data;
        for (let i = 0; i < d.length; i += 4) avg += d[i] + d[i + 1] + d[i + 2];
        avg /= (d.length / 4) * 3;
      }
    } catch { avg = 255; }
    this.darkCount = avg < 6 ? (this.darkCount || 0) + 1 : 0;
    this.cameraDark = this.darkCount >= 3;
  }

  // Try the next camera (PCs often have more than one, e.g. a laptop camera plus a virtual one).
  async switchCamera() {
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput');
    const old = this.stream.getVideoTracks()[0];
    const curId = old && old.getSettings().deviceId;
    const i = cams.findIndex((c) => c.deviceId === curId);
    const next = cams[(i + 1) % Math.max(1, cams.length)];
    const s = await navigator.mediaDevices.getUserMedia({ video: next && next.deviceId ? { deviceId: { exact: next.deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } } : { facingMode: 'user' } });
    if (old) { old.stop(); this.stream.removeTrack(old); }
    s.getVideoTracks().forEach((t) => this.stream.addTrack(t));
    this.video.srcObject = this.stream;
    await this.video.play().catch(() => {});
    this.darkCount = 0; this.cameraDark = false;
    return cams.length;
  }

  onFrame(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
}
