// Progression: every game earns 0-3 stars. Stars add up to the player's level, and levels
// unlock new games. Each game also has its own level (from its stars) and a high score.
import { store } from './store.js';

export const STARS_PER_LEVEL = 5;       // player level = 1 + total stars / 5
export const GAME_STARS_PER_LEVEL = 6;  // a game's own level = 1 + its stars / 6

// All games, in menu order. `unlock` is the player level that opens it.
// `kind: 'warmup'` games are fixed steps in the daily dose; 'play' games can fill its third slot.
// `type`: 'voice' or 'face' (the Games menu is split by it). Types of the future games are guesses.
export const GAMES = [
  { id: 'aah', title: 'Aah', icon: '😮', color: 'blue', type: 'voice', kind: 'warmup', unlock: 1, cal: 'voice' },
  { id: 'smile', title: 'Smile', icon: '😁', color: 'yellow', type: 'face', kind: 'warmup', unlock: 1, cal: 'face' },
  // Golf first: it's about voice alone. Sudoku needs more thinking, so it opens later.
  { id: 'golf', title: 'Golf', icon: '⛳', color: 'green', type: 'voice', kind: 'play', unlock: 1, cal: 'voice' },
  { id: 'sudoku', title: 'Sudoku', icon: '🔢', color: 'teal', type: 'voice', kind: 'play', unlock: 2, cal: 'voice' },
  { id: 'plane', title: 'Plane', icon: '✈️', color: 'purple', type: 'voice', kind: 'play', unlock: 3, cal: 'voice' },
  { id: 'words', title: 'Words', icon: '🔤', color: 'yellow', type: 'voice', kind: 'play', unlock: 4, cal: 'voice' },
  { id: 'drive', title: 'Drive', icon: '🚗', color: 'yellow', type: 'voice', kind: 'play', unlock: 3, cal: 'voice' },
  { id: 'voyage', title: 'Voyage', icon: '⛵', color: 'blue', type: 'voice', kind: 'play', unlock: 3, cal: 'voice' },
  // Spoken mini crossword: say each whole answer. One puzzle a day (js/games/crosswords.js).
  { id: 'crossword', title: 'Crossword', icon: '✏️', color: 'teal', type: 'voice', kind: 'play', unlock: 5, cal: 'voice' },
  { id: 'ladder', title: 'Ladder', icon: '🪜', color: 'green', type: 'voice', kind: 'play', unlock: 6, cal: 'voice' },
  // Karaoke singing practice, just for fun, over our own backing music.
  { id: 'sing', title: 'Sing', icon: '🎤', color: 'pink', type: 'voice', kind: 'play', unlock: 4, cal: 'voice' },
  // Sea Snaps (was spoken Battleships): say a square like "cooker 7" to find sea creatures and photograph them.
  { id: 'ships', title: 'Sea Snaps', icon: '📸', color: 'blue', type: 'voice', kind: 'play', unlock: 4, cal: 'voice' },
  { id: 'cow', title: 'Show Jumping', icon: '🐎', color: 'green', type: 'face', kind: 'play', unlock: 2, cal: 'face' },
  { id: 'pet', title: 'Pet', icon: '🐾', color: 'pink', type: 'face', kind: 'play', unlock: 4, cal: 'face' },
  { id: 'football', title: 'Football', icon: '⚽', color: 'teal', type: 'face', unlock: 6, soon: true },
  { id: 'stack', title: 'Tower', icon: '🧱', color: 'pink', type: 'face', kind: 'play', unlock: 5, cal: 'face' },
  // Bowling uses both: aah aims, a smile bowls (it needs both calibrations).
  { id: 'bowling', title: 'Bowling', icon: '🎳', color: 'purple', type: 'face', kind: 'play', unlock: 7, cal: 'voice' },
  // Fruit Stall: a calm fruit-crate game (smile picks a crate, frown rolls it). No stakes, coins only come in.
  { id: 'slots', title: 'Fruit', icon: '🍒', color: 'yellow', type: 'face', kind: 'play', unlock: 3, cal: 'face' },
  // Copycat (was Smile Simon; id kept as 'simon' so saved progress carries over): copy the cat's run of face
  // moves (smile, eyebrows up, kiss, lion face) with your own cat; it grows by one each time.
  { id: 'simon', title: 'Copycat', icon: '🐱', color: 'teal', type: 'face', kind: 'play', unlock: 2, cal: 'face' },
  // Mirror (18 Dec, Sarah; id 'moves' from its first name, Face Moves): your face with the live tracking
  // mesh; move the part that glows. Goals adapt to your own range. (A separate free Mirror tool was
  // dropped 19 Dec: Fiona found the two the same.)
  { id: 'moves', title: 'Mirror', icon: '🪞', color: 'purple', type: 'face', kind: 'play', unlock: 1, cal: 'face' },
  { id: 'beetle', title: 'Beetle', icon: '🪲', color: 'green', type: 'face', kind: 'play', unlock: 5, cal: 'face' },
];
export const game = (id) => GAMES.find((g) => g.id === id);

// Stars for one session: simple, generous rules so effort is always rewarded.
export function starsFor(id, s) {
  switch (id) {
    // Warm-ups are the same basic exercise every day: no stars shown, but doing one still counts 1 towards the level.
    case 'aah': case 'smile': return 1;
    case 'sudoku': return s.wrong === 0 ? 3 : s.wrong <= 2 ? 2 : 1;
    case 'slots': return s.fours >= 3 ? 3 : s.fours >= 1 ? 2 : 1;
    case 'moves': return !s.eased ? 3 : s.eased <= 3 ? 2 : 1;
    case 'simon': return s.longest >= 5 ? 3 : s.longest >= 3 ? 2 : 1;
    case 'beetle': return s.solved >= 3 ? 3 : s.solved >= 2 ? 2 : 1;
    case 'cow': return s.clean >= s.total * 0.8 ? 3 : s.clean >= s.total * 0.5 ? 2 : 1;
    case 'voyage': return s.beatPirates && s.bumps <= 1 ? 3 : s.beatPirates || s.bumps <= 2 ? 2 : 1;
    case 'drive': return !s.points ? 3 : s.points <= 3 ? 2 : 1;
    case 'pet': return s.happy ? 3 : 2;
    case 'crossword': return !s.shown ? 3 : s.shown <= 2 ? 2 : 1; // hints are fine; only shown answers cost stars
    case 'ladder': return !s.skips ? 3 : s.skips <= 2 ? 2 : 1; // all ladders done with no skips = 3 stars (hints are fine)
    case 'sing': return 3; // just for fun: singing a whole song is the achievement
    case 'ships': return s.tries ? triesStars(s.tries, s.squares, s.size) : s.won ? 3 : s.sunk >= s.total / 2 ? 2 : 1; // fewer tries, more stars
    case 'words': return s.hints === 0 ? 3 : s.hints <= 2 ? 2 : 1;
    case 'stack': { const h = s.height ?? s.blocks; if (s.height == null) return s.blocks >= s.total && s.misses <= 1 ? 3 : s.misses <= 3 ? 2 : 1;
      return h >= 20 || (s.record && h >= 5) ? 3 : h >= 10 ? 2 : 1; } // endless wall: height, or beating your best
    case 'plane': return s.hoops >= s.total * 0.8 ? 3 : s.hoops >= s.total * 0.5 ? 2 : 1;
    case 'bowling': return s.score >= s.maxScore * 0.7 ? 3 : s.score >= s.maxScore * 0.45 ? 2 : 1;
    case 'golf': return s.score >= s.maxScore * 0.8 ? 3 : s.score >= s.maxScore * 0.5 ? 2 : 1;
    default: return 1;
  }
}

// High score shown in Progress, per game.
export function highScore(id) {
  const ss = store.sessions().filter((s) => s.type === id);
  if (!ss.length) return null;
  const max = (f) => Math.max(...ss.map(f));
  switch (id) {
    case 'aah': return max((s) => s.bestHold).toFixed(1) + 's';
    case 'smile': return Math.round(max((s) => s.peakPct || 0) * 100) + '%';
    case 'sudoku': return max((s) => s.stars || 0) + '★';
    case 'golf': return max((s) => s.score) + '/' + ss[0].maxScore;
    case 'slots': return '🪙' + max((s) => s.coins || 0);
    case 'simon': return '🐱' + max((s) => s.longest || 0);
    case 'moves': return '🪞' + ss.length;
    case 'beetle': return String(Math.max(...ss.map((s) => s.level || 1)));
    case 'cow': return max((s) => s.clean) + '/' + ss[0].total;
    case 'drive': { const t = ss.filter((s) => s.time).map((s) => s.time); return t.length ? Math.min(...t) + 's' : null; }
    case 'voyage': return '🛂' + Math.max(...ss.map((s) => s.stamps || 0));
    case 'pet': return '🌱' + Math.max(...ss.map((s) => s.stage || 0));
    case 'crossword': return '✏️' + ss.length;
    case 'ladder': return String(Math.max(...ss.map((s) => s.level || 1)));
    case 'sing': return '🎤' + ss.length;
    case 'ships': { const t = ss.filter((s) => s.tries).map((s) => s.tries); return t.length ? '🎯' + Math.min(...t) : null; } // fewest tries
    case 'words': return String(Math.max(...ss.map((s) => s.level || 1)));
    case 'stack': return '🧱' + max((s) => s.height ?? s.blocks ?? 0);
    case 'plane': return max((s) => s.hoops) + '/' + ss[0].total;
    case 'bowling': return '🎳' + max((s) => s.score);
    default: return null;
  }
}

export const totalStars = () => store.sessions().reduce((a, s) => a + (s.stars || 0), 0);
export const gameStars = (id) => store.sessions().filter((s) => s.type === id).reduce((a, s) => a + (s.stars || 0), 0);
export const playerLevel = (stars = totalStars()) => 1 + Math.floor(stars / STARS_PER_LEVEL);
export const gameLevel = (id) => 1 + Math.floor(gameStars(id) / GAME_STARS_PER_LEVEL);
export const levelProgress = (stars = totalStars()) => (stars % STARS_PER_LEVEL) / STARS_PER_LEVEL;

// Games (not warm-ups) open each day only once both warm-ups have been done that day.
export function warmupsDoneToday() {
  const today = new Date().toLocaleDateString('en-CA');
  const done = new Set(store.sessions().filter((s) => new Date(s.date).toLocaleDateString('en-CA') === today).map((s) => s.type));
  return done.has('aah') && done.has('smile');
}
// Why a game can't be played right now: 'level', 'warmup', or null if it can.
export function lockReason(g) {
  if (!isUnlocked(g)) return 'level';
  if (g.kind !== 'warmup' && !store.settings().unlockAll && !warmupsDoneToday()) return 'warmup';
  return null;
}

export function isUnlocked(g) {
  if (g.soon) return false;
  return !!store.settings().unlockAll || playerLevel() >= g.unlock;
}

// Record a finished game with its stars; returns what changed, for the results screen.
export function recordGame(id, summary) {
  const before = playerLevel();
  const unlockedBefore = GAMES.filter(isUnlocked).map((g) => g.id);
  const stars = starsFor(id, summary);
  store.addSession(id, { ...summary, stars });
  const after = playerLevel();
  const newlyUnlocked = GAMES.filter((g) => isUnlocked(g) && !unlockedBefore.includes(g.id));
  return { stars, levelUp: after > before ? after : 0, newlyUnlocked };
}

// The daily dose's third step: a random unlocked 'play' game.
export function pickDailyGame() {
  const pool = GAMES.filter((g) => g.kind === 'play' && isUnlocked(g));
  return pool[Math.floor(Math.random() * pool.length)];
}

// Stars from how many tries it took. Every round ends with everything found, so the score
// is the number of tries, compared with the squares there were to find.
function triesStars(tries, squares, size) {
  const spare = tries - squares;                // looks that found empty sea
  const sea = size * size - squares;            // empty squares there were
  return spare <= sea * 0.4 ? 3 : spare <= sea * 0.65 ? 2 : 1;
}
