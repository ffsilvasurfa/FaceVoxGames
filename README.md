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

- **Home**: mascot greeting ("Welcome to FaceVox Games!" first time, "Hi NAME, let's start" after) and one big arrow.
- **Daily dose** (the arrow): name (first visit) → calibration (if not done today) → Aah warm-up →
  Smile warm-up → a random unlocked game (Sudoku or Golf) → "All done for today!". A row of step icons
  shows where you are.
- **Calibration**: quiet room, comfortable "aah", relaxed face, biggest smile. Saved for Progress.
- **Bottom menu** on every screen: Home, Games (all games; future ones greyed and locked), Progress
  (streak and this week's games as a chart). Settings are behind the cog on Progress.

## The exercises

**Voice: sustained "aah"** (`js/screens/aah.js`)
- Target = the user's calibrated comfortable level (a boost is settable), with a ±4 dB green zone.
- Sliding vertical bar shows the live level against the target; a watch-style dial shows how long the hold lasts.
- Scores per attempt (3 attempts): hold time, % of time on target, steadiness (wavering = level
  varying more than 2.5 dB over 0.8 s), and shouting (more than 9 dB above target).
- Gentle live hints only once a problem persists, with a cooldown, so feedback never nags.

**Smile: match the smile** (`js/screens/smile.js`)
- Two cartoons: ME (the game) shows a target smile, YOU copies the player live. Match it and hold
  for 2 s (watch-style dial) to win the round. 5 rounds: 50%, 70%, 85%, 100%, 105% of today's
  calibrated biggest smile.
- Both cartoons are scaled to the player's own biggest smile, so a small smile can still fill the
  cartoon; the bar underneath shows the real amount against the target.

**Aah Sudoku** (`js/screens/sudoku.js`, puzzle in `js/games/sudoku-grid.js`)
- 4x4 sudoku. The game picks the square (flashing yellow) in an order that never needs guessing.
- Hold an "aah" and a watch-style dial split into quarters fills: each quarter (1.5 s) is the next
  number, and stopping selects it. It trains sustain, not loudness: any aah at normal speaking level
  counts, and only shouting gets a gentle "Softer".
- Wrong answer: gentle shake, try again; after two misses the answer shows faintly in the square.
- It is the third step of the daily dose and has its own tile in Games.

**Aah Mini-golf** (`js/screens/golf.js`)
- Hold an "aah" to putt: the longer the hold, the further the ball rolls. A dotted aim line grows
  while you hold. 5 holes, each further away; 3 tries each; 3/2/1 points; score out of 15.

**Crossword: spoken mini crossword** (`js/screens/crossword.js`, puzzles in `js/games/crosswords.js`)
- A 5x5 grid of everyday words, all 4+ letters (3-letter words are often misheard). One clue at a time,
  big, with its squares highlighted. Say the whole answer (no spelling); any other answer said counts too.
- Hands-free: after a right answer the next clue comes up by itself. Say "next" to go to another clue.
  Hints: a letter at 25 s, another at 45 s; at 70 s it gently moves on (that clue comes back later).
  A show-the-answer button appears at 45 s. A word already filled in by its crossings is still read aloud.
- Puzzles are plain data (grid rows plus numbered clues), one a day, going round the list. Add more to
  `CROSSWORDS`. Stars: no answers shown = 3, 1-2 shown = 2.

**Sing: karaoke** (`js/screens/sing.js`, songs in `js/games/songs.js`, music in `js/ui/backing.js`)
- Singing practice for clear words. One tap starts; the big words fill with colour in time with the music, the
  next line shows faintly below, and dots count in each verse. It then runs by itself to the end.
- Speech recognition listens (final results only) and each word that comes through clearly turns green.
  The score is the share of words heard clearly (little words like "the" and "and" are shown but not counted).
- The backing is synthesised by the app (bass, plucked chords and a soft wordless guide tune), so it has no
  words that could be mistaken for the singer. It dips while a line is being sung and comes back between lines.
  The 🎧 button keeps it fuller for people wearing headphones.
- Level 1 is slower with 2 verses; it speeds up a little and adds verses as the Sing level rises.
- Without speech recognition (e.g. Firefox) it becomes a sing-along that just notices your voice on each line.
- Songs must be public domain, tune and words. Scarborough Fair is the traditional tune and verses (not the
  Simon & Garfunkel arrangement). To add a song, copy its entry in `js/games/songs.js` (instructions at the top).

**Battleships** (`js/screens/ships.js`, board, computer and speech parsing in `js/games/ships-logic.js`)
Say a square out loud: a column word and a row number, such as "cooker 7" (either order). Letters
blur in speech-to-text, so the columns are apple, button, cooker, doormat, eggplant, finger, goblin,
hangman, icecream and jumper. What was heard shows on the board for about 3 seconds and then fires;
saying another square changes the aim and "no" cancels. Half a square ("cooker…") is kept until the
number comes. Level 1 is 6x6 with 3 ships, level 2 is 8x8, and level 3 and up is the full 10x10
(the computer gets smarter from level 4). Tap a square if speech isn't available.

## Progression (`js/progress.js`)

- Every game earns 1–3 stars. Every 5 stars is a new player level; levels unlock games
  (Golf from the start, Sudoku at level 2, future games at 3–6). Settings has "Unlock all games" for testing.
- Each game also has its own level (every 6 stars), which raises difficulty: more Sudoku squares,
  a smaller golf hole. Progress shows level, streak, the week's chart, and each game's level and best.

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
| `media/` | Sarah-Jane's intro videos, cropped shorter with softer colour (originals in `media/originals/`, remake with `tools/videos/make-videos.sh`, which can also add a voice-over) |

MediaPipe and its face model are downloaded from jsDelivr and Google at start-up. No camera or
microphone data leaves the device.

**Voyage** (`js/screens/voyage.js`, route in `js/games/voyage-route.js`, map in `js/games/world-map.js`)
- A passport treasure hunt by sailboat, seen from just behind the boat on a stylised world map.
- Aah fills the sail (sustain, not loudness); resting lets the boat drift. Steer by pitch relative to
  your own usual aah: a little higher turns right, a little lower turns left. A short pitch check once a
  day finds your usual pitch and range (saved as a 'pitch' calibration); about 1 semitone is enough to turn at first.
- Golden arrows show the way, flags mark the countries you pass, pirates race you to each stop. Bumping
  another country's coast stops you briefly (the pirates gain) and costs one gold coin.
- One new stop a day: Salvador, Reykjavik, London, Bergen, Lisbon, Casablanca, Dakar, Bridgetown,
  New York. Each gives a stamp and a tile of a 3x3 picture; with all nine the tiles flip to show
  Treasure Island, and the next day you sail there. "Unlock all games" in Settings skips the daily wait.
- The map is simplified from Natural Earth (public domain); pitch is found with the YIN method in `js/engine/audio.js`.

**Fruit Stall** (`js/screens/slots.js`, rules in `js/games/slots-logic.js`)
- Five crates of fruit at a market stall. Say "go" (any short word) or smile to turn them; they stop one by one.
- Each crate shows the fruit in the row and the fruit waiting above it. Smile and hold moves the pointer to the
  next crate; frown and hold rolls that crate down one, so the fruit above drops into the row (3 rolls a spin).
  Say "go" to keep the row. 3 / 4 / 5 of the same fruit earn 3 / 10 / 25 coins, kept in a coin jar.
- Gambling-safe by design (dopamine agonists can trigger compulsive gambling): nothing is ever staked, a roll shows
  what it brings, no flashing or near-miss messages, 8 spins a session and no "play again" button.
- Fewer kinds of fruit at the start (4), more as the game's level rises (up to 7). Frown is calibrated per person.

## Face-muscles page (`muscles.html`)

A stand-alone page for the website (not part of the app): a large 3D face that copies the
visitor's expressions live, at https://ffsilvasurfa.github.io/FaceVoxGames/muscles.html.
It collects no data: face tracking runs in the browser and nothing is saved or sent.

- **Face**: the standard MediaPipe face model (not the visitor's own face). Each frame the 478
  tracked points are lined up with the model (so head movement doesn't count) and compared with
  the relaxed face captured at the start ("Relax & reset" captures it again).
- **Muscles**: 13 key facial muscles, our own simplified line-art drawing on the face surface, with
  labels. Each lights up from the blendshape scores it drives (`js/muscles/muscle-map.js`).
- **Points / Arrows**: the landmark mesh, and arrows showing how each point has moved (drawn 2.5x).
- **Boost x1/x2** (x3 dropped: it distorted the face) multiplies the movement and the muscle glow, for people with small expressions.
- **Colour**: pale blue (default) or pale yellow face; the muscles stay red.
- **Demo** plays built-in expressions for visitors without a camera (the default on opening).
