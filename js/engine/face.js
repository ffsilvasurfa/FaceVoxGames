// Face tracking with MediaPipe Face Landmarker. Everything runs on the device;
// no camera images leave the phone.
import { CONFIG } from '../config.js';

export class FaceInput {
  constructor() {
    this.present = false;
    this.blend = {};       // blendshape name -> 0..1
    this.smileRaw = 0;     // mean of left and right smile blendshapes
    this.smileLeft = 0;    // user's own left (appears on the right of a mirrored view)
    this.smileRight = 0;
    this.lastVideoTime = -1;
  }

  async start(video) {
    this.video = video;
    const { FaceLandmarker, FilesetResolver } = await import(CONFIG.bundleUrl);
    const fileset = await FilesetResolver.forVisionTasks(CONFIG.wasmBase);
    const opts = (delegate) => ({
      baseOptions: { modelAssetPath: CONFIG.faceModelUrl, delegate },
      runningMode: 'VIDEO',
      numFaces: 1,
      outputFaceBlendshapes: true,
      minFaceDetectionConfidence: 0.4,
      minFacePresenceConfidence: 0.4,
      minTrackingConfidence: 0.4,
    });
    try {
      this.landmarker = await FaceLandmarker.createFromOptions(fileset, opts('GPU'));
    } catch (e) {
      console.warn('GPU face tracking unavailable, using CPU', e);
      this.landmarker = await FaceLandmarker.createFromOptions(fileset, opts('CPU'));
    }
  }

  sample(nowMs) {
    const v = this.video;
    if (!this.landmarker || !v || v.readyState < 2 || v.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = v.currentTime;
    const res = this.landmarker.detectForVideo(v, nowMs);
    const shapes = res.faceBlendshapes && res.faceBlendshapes[0];
    if (!shapes) { this.present = false; return; }
    this.present = true;
    const b = {};
    for (const c of shapes.categories) b[c.categoryName] = c.score;
    this.blend = b;
    this.smileLeft = b.mouthSmileLeft || 0;
    this.smileRight = b.mouthSmileRight || 0;
    this.smileRaw = (this.smileLeft + this.smileRight) / 2;
  }
}
