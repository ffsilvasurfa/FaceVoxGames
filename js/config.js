// Tunable settings for the prototype. Everything here can be changed without touching game code.
export const CONFIG = {
  // MediaPipe Face Landmarker (runs fully on the device; only the library and model files are downloaded).
  mediapipeVersion: '1.4.0',
  wasmBase: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm',
  bundleUrl: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/vision_bundle.mjs',
  faceModelUrl: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',

  audio: {
    smoothingMs: 80,          // level smoothing, so the bar moves calmly
    // Browser levels are dBFS (relative to the mic's maximum), not sound pressure.
    // Estimated dB = dBFS + offset. The default is a rough guess; tune per device in Settings
    // using a sound level meter app held where the user's face is.
    defaultDbOffset: 100,
  },

  calibration: {
    quietSeconds: 3,
    aahSeconds: 5,
    restFaceSeconds: 3,
    bigSmileSeconds: 3,
  },

  aah: {
    attempts: 3,
    targetBoostDb: 0,         // target = calibrated comfortable 'aah' + this (0 = their normal speaking level)
    zoneHalfWidthDb: 4,       // target zone is target +/- this (generous, so normal speech is enough)
    shoutAboveTargetDb: 9,    // above target + this counts as shouting
    voiceAboveNoiseDb: 8,     // voice is "on" when this far above the noise floor
    endAfterSilenceMs: 700,   // the hold ends after this much quiet
    maxAttemptSeconds: 25,
    wobbleWindowMs: 800,
    wobbleStdDb: 2.5,         // level variation above this is flagged as wavering
  },

  smile: {
    reps: 5,                 // (smile game now uses its own round targets in smile.js)
    holdSeconds: 2,
    holdThreshold: 0.85,      // fraction of the personal target that counts as "reached"
    relaxThreshold: 0.3,
    repTimeoutSeconds: 12,
    defaultAvatarGain: 1.6,   // avatar shows smile x gain (capped), so small smiles still show
  },

  sudoku: {
    blanks: 5,                // squares to fill in one puzzle
    stepMs: 1500,             // each quarter of the dial (= the next number) takes this much sustained aah
  },
};
