# Face & Voice Practice: browser prototype

A mobile-first browser prototype of two hands-free exercises for people with Parkinson's
(wellness, not clinical). No backend: everything runs and is stored on the device.

## Try it on a phone (GitHub Pages)

1. On GitHub, open the repo, then **Settings → Pages**.
2. Under **Build and deployment**, set Source to **Deploy from a branch**, Branch to **main** and folder **/ (root)**, then **Save**.
3. After a minute or two, open https://ffsilvasurfa.github.io/FaceVoxGames/ on the phone.

Every change pushed to `main` updates the site automatically.

## Run it on a computer

Camera and microphone only work on `localhost` or over HTTPS.

```bash
npm start            # serves this folder at http://localhost:8080
# or: python3 -m http.server 8080
```

Open http://localhost:8080 in Chrome or Safari. To try it on a phone you need HTTPS, for example
by putting the folder on GitHub Pages or Netlify, or with a tunnel such as `npx localtunnel --port 8080`.

Add `?demo` to the URL (for the public website) and nothing is saved at all.

## Flow

- **Home**: first visit says "Welcome to FaceVox Games!"; later visits say "Hi NAME, let's start".
  The big arrow starts the camera and mic (the only tap needed), asks for a name the first time,
  then runs **calibration**.
- **Calibration**: 3 s of quiet (background noise), a comfortable sustained "aah" (voice level),
  a relaxed face, then the biggest smile. Every calibration is kept, so it shows in Progress.
- **Games**: choose Aah or Smile by saying "aaah", holding a smile, or tapping. Each game opens with
  Sarah-Jane's video and uses the latest calibration (or calibrates first if there has never been one).
- **Progress**: streak, days practised, games played, bests, and recent calibrations. Settings live here.
- The bottom menu (Home, Games, Progress) is on every screen, so you can always leave a game.

## The exercises

**Voice: sustained "aah"** (`js/screens/aah.js`)
- Target = the user's calibrated comfortable level + 2 dB (settable), with a ±3 dB green zone.
- Sliding vertical bar shows the live level against the target; a big timer shows how long the hold lasts.
- Scores per attempt (3 attempts): hold time, % of time on target, steadiness (wavering = level
  varying more than 2.5 dB over 0.8 s), and shouting (more than 9 dB above target).
- Gentle live hints only once a problem persists, with a cooldown, so feedback never nags.

**Smile** (`js/screens/smile.js`)
- 5 reps: reach 85% of today's calibrated biggest smile and hold for 2 s, then relax.
- The avatar copies the smile, boosted ×1.6 (settable) so small smiles still show. Left and right
  sides move separately, mirror-style.
- Under it, "Your real smile" shows the true amount against the target line.
- Also records the left/right difference at each peak, for later analysis.

## About the dB numbers

Browsers report microphone level in dBFS (relative to the mic's maximum), not true sound pressure,
and every phone differs. So scoring is always **relative to the user's own calibration**. The
"≈ dB (estimate)" label is dBFS plus an offset you can tune in Settings against a sound level meter
app. Treat it as indicative only. The mic's own processing (noise suppression, auto gain) is turned
off so the readings reflect real effort.

## Code map

| File | What it does |
|---|---|
| `js/config.js` | All thresholds and timings in one place |
| `js/engine/` | Shared input engine: mic level (Web Audio) and face blendshapes (MediaPipe Face Landmarker, on device) |
| `js/screens/` | One file per screen |
| `js/ui/avatar.js` | Placeholder SVG avatar, easy to swap for real art |
| `js/ui/feedback.js` | Encouraging phrases, varied and rate-limited |
| `js/ui/dwell.js` | Hands-free "hold a smile or aah to choose" |
| `js/store.js` | Local-only storage of calibrations and sessions (`localStorage`) |
| `media/` | Sarah-Jane's intro videos, converted to MP4 (H.264, 720p) |

MediaPipe and its face model are downloaded from jsDelivr and Google at start-up. No camera or
microphone data leaves the device.
