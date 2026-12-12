// Progression: every game earns 0-3 stars. Stars add up to the player's level, and levels
// unlock new games. Each game also has its own level (from its stars) and a high score.
import { store } from './store.js';

export const STARS_PER_LEVEL = 5;       // player level = 1 + total stars / 5
export const GAME_STARS_PER_LEVEL = 6;  // a game's own level = 1 + its stars / 6

// All games, in menu order. `unlock` is the player level that opens it.
// `kind: 'warmup'` games are fixed steps in the daily dose; 'play' games can fill its third slot.
export const GAMES = [
  { id: 'aah', title: 'Aah', icon: '😮', color: 'blue', kind: 'warmup', unlock: 1, cal: 'voice' },
  { id: 'smile', title: 'Smile', icon: '😁', color: 'yellow', kind: 'warmup', unlock: 1, cal: 'face' },
  { id: 'sudoku', title: 'Sudoku', icon: '🔢', color: 'teal', kind: 'play', unlock: 1, cal: 'voice' },
  { id: 'golf', title: 'Golf', icon: '⛳', color: 'green', kind: 'play', unlock: 2, cal: 'voice' },
  { id: 'plane', title: 'Plane', icon: '✈️', color: 'purple', unlock: 3, soon: true },
  { id: 'football', title: 'Football', icon: '⚽', color: 'teal', unlock: 4, soon: true },
  { id: 'stack', title: 'Stack', icon: '🧱', color: 'pink', unlock: 5, soon: true },
  { id: 'crowd', title: 'Crowd', icon: '🏟️', color: 'blue', unlock: 6, soon: true },
];
export const game = (id) => GAMES.find((g) => g.id === id);

// Stars for one session: simple, generous rules so effort is always rewarded.
export function starsFor(id, s) {
  switch (id) {
    case 'aah': return 1 + (s.bestHold >= 4 ? 1 : 0) + (s.zonePct >= 0.6 && s.steadyPct >= 0.7 ? 1 : 0);
    case 'smile': return s.repsReached >= s.reps ? 3 : s.repsReached >= 3 ? 2 : 1;
    case 'sudoku': return s.wrong === 0 ? 3 : s.wrong <= 2 ? 2 : 1;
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
    default: return null;
  }
}

export const totalStars = () => store.sessions().reduce((a, s) => a + (s.stars || 0), 0);
export const gameStars = (id) => store.sessions().filter((s) => s.type === id).reduce((a, s) => a + (s.stars || 0), 0);
export const playerLevel = (stars = totalStars()) => 1 + Math.floor(stars / STARS_PER_LEVEL);
export const gameLevel = (id) => 1 + Math.floor(gameStars(id) / GAME_STARS_PER_LEVEL);
export const levelProgress = (stars = totalStars()) => (stars % STARS_PER_LEVEL) / STARS_PER_LEVEL;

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
