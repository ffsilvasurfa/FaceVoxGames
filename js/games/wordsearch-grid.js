// Word search puzzles. Words go across and down at first; higher levels add diagonals
// and backwards words. Words may cross where they share a letter.
// Themes use short, everyday words that are easy to say clearly (avoiding sound-alikes such as SEA/SEE).
export const THEMES = [
  { name: 'Garden', icon: '🌷', words: ['ROSE', 'TREE', 'BIRD', 'SEED', 'LEAF', 'POND', 'FROG', 'MOSS', 'SPADE'] },
  { name: 'Kitchen', icon: '🍳', words: ['CUP', 'PLATE', 'SPOON', 'BREAD', 'JAM', 'MILK', 'OVEN', 'FORK', 'BOWL'] },
  { name: 'Seaside', icon: '🏖️', words: ['SAND', 'WAVE', 'SHELL', 'BOAT', 'CRAB', 'FISH', 'ROCK', 'PIER', 'GULL'] },
  { name: 'Weather', icon: '🌦️', words: ['RAIN', 'SNOW', 'WIND', 'CLOUD', 'STORM', 'FROST', 'MIST', 'SUNNY', 'COLD'] },
  { name: 'Animals', icon: '🐾', words: ['CAT', 'DOG', 'HORSE', 'SHEEP', 'GOAT', 'DUCK', 'MOUSE', 'OWL', 'PIG'] },
];

const ACROSS = [[0, 1], [1, 0]];
const DIAG = [[1, 1]];
const ALL = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];

export function settingsForLevel(level) {
  if (level <= 1) return { size: 6, count: 5, dirs: ACROSS };
  if (level === 2) return { size: 7, count: 6, dirs: [...ACROSS, ...DIAG] };
  return { size: 8, count: 7, dirs: ALL };
}

// Returns { grid: letters[r][c], placed: [{ word, cells: [[r,c],...] }], theme }
export function makeWordSearch(level, themeIndex = Math.floor(Math.random() * THEMES.length)) {
  const { size, count, dirs } = settingsForLevel(level);
  const theme = THEMES[themeIndex % THEMES.length];
  for (let attempt = 0; attempt < 50; attempt++) {
    const grid = Array.from({ length: size }, () => Array(size).fill(''));
    const pool = theme.words.filter((w) => w.length <= size).sort(() => Math.random() - 0.5);
    const placed = [];
    for (const word of pool) {
      if (placed.length >= count) break;
      const spot = findSpot(grid, word, dirs);
      if (!spot) continue;
      spot.forEach(([r, c], i) => (grid[r][c] = word[i]));
      placed.push({ word, cells: spot });
    }
    if (placed.length < count) continue;
    const ABC = 'ABCDEFGHIJKLMNOPRSTUVWY';
    for (const row of grid) for (let c = 0; c < size; c++) if (!row[c]) row[c] = ABC[Math.floor(Math.random() * ABC.length)];
    return { grid, placed, theme };
  }
  throw new Error('could not make a word search');
}

function findSpot(grid, word, dirs) {
  const n = grid.length, options = [];
  for (const [dr, dc] of dirs) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const cells = [];
    let ok = true;
    for (let i = 0; i < word.length; i++) {
      const rr = r + dr * i, cc = c + dc * i;
      if (rr < 0 || cc < 0 || rr >= n || cc >= n) { ok = false; break; }
      const ch = grid[rr][cc];
      if (ch && ch !== word[i]) { ok = false; break; }
      cells.push([rr, cc]);
    }
    if (ok) options.push(cells);
  }
  return options.length ? options[Math.floor(Math.random() * options.length)] : null;
}
