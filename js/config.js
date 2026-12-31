// Tunable settings for the prototype. Everything here can be changed without touching game code.
export const CONFIG = {
  // MediaPipe Face Landmarker (runs fully on the device; only the library and model files are downloaded).
  mediapipeVersion: '1.4.0',
  // 'FaceVox Web Help' link on the home screen: detailed instructions and the full videos.
  // For now a page in this repo (help.html); change to the website address when it exists.
  helpUrl: 'help.html',
  wasmBase: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm',
  bundleUrl: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/vision_bundle.mjs',
  faceModelUrl: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',

  audio: {
    smoothingMs: 80,          // level smoothing, so the bar moves calmly
    // Browser levels are dBFS (relative to the mic's maximum), not sound pressure.
    // Estimated dB = dBFS + offset. The default is a rough guess; tune per device in Settings
    // using a sound level meter app held where the user's face is.
    defaultDbOffset: 100,
    stopDropDb: 12,           // an aah has ended when the level falls this far below the held level...
    stopAfterMs: 90,          // ...for this long (or drops below the voice threshold)
    voiceAboveAmbientDb: 8,   // voice counts when this far above the room's background level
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
    zoneHalfWidthDb: 5,       // target zone is target +/- this (generous, so normal speech is enough)
    shoutAboveTargetDb: 14,   // only well above the target counts as shouting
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

  golf: {
    toleranceS: 0.45,         // stopping within this many seconds of the hole drops the ball in
    fieldS: 7,                // one full turn of the timer (440 units of green, see js/games/golf-holes.js for the holes)
  },
  sudoku: {
    blanks: 5,                // squares to fill in one puzzle
    stepMs: 1875,             // each quarter of the dial (= the next number) takes this much sustained aah
  },
};
