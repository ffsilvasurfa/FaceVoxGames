// Word puzzles in the style Fiona described (like LinkedIn's word games / NYT Strands):
// the theme's words snake through neighbouring letters and every letter shown belongs to
// exactly one word. A few squares may be blocked out (Fiona, 13 Dec) so puzzles stay gentle. Players see only the theme and the word lengths, so they have to
// find a word in the grid before they can say it.
// Level 1: 4x4, words turn only up/down/left/right. Level 2: 5x5. Level 3+: 6x6, diagonal steps too.
// Theme words are everyday and easy to say; sound-alikes that confuse speech-to-text are avoided.
export const THEMES = [
  { name: 'Garden', icon: '🌷', words: ['ROSE', 'TREE', 'BIRD', 'SEED', 'LEAF', 'POND', 'FROG', 'MOSS', 'SPADE', 'TULIP', 'DAISY', 'HEDGE', 'ROBIN', 'LAWN', 'SHED', 'WORM', 'NEST', 'BENCH', 'POT', 'FLOWER', 'SPROUT'] },
  { name: 'Kitchen', icon: '🍳', words: ['CUP', 'JAM', 'PAN', 'MUG', 'PLATE', 'SPOON', 'BREAD', 'MILK', 'OVEN', 'FORK', 'BOWL', 'KNIFE', 'KETTLE', 'TOAST', 'BUTTER', 'SUGAR', 'APRON', 'SINK', 'JUG', 'TEAPOT'] },
  { name: 'Seaside', icon: '🏖️', words: ['SAND', 'WAVE', 'SHELL', 'BOAT', 'CRAB', 'FISH', 'ROCK', 'PIER', 'GULL', 'BEACH', 'TOWEL', 'BUCKET', 'SEAWEED', 'SURF', 'TIDE', 'DUNE', 'SPADE', 'KITE', 'SHIP', 'ANCHOR'] },
  { name: 'Weather', icon: '🌦️', words: ['RAIN', 'SNOW', 'BREEZE', 'CLOUD', 'STORM', 'FROST', 'MIST', 'SUNNY', 'COLD', 'THUNDER', 'ICE', 'FOG', 'WARM', 'SLEET', 'RAINBOW', 'DRIZZLE', 'SHOWER', 'GALE', 'HOT', 'WET'] },
  { name: 'Animals', icon: '🐾', words: ['CAT', 'DOG', 'HORSE', 'SHEEP', 'GOAT', 'DUCK', 'MOUSE', 'OWL', 'PIG', 'RABBIT', 'TIGER', 'ZEBRA', 'MONKEY', 'LION', 'FOX', 'HEN', 'COW', 'DONKEY', 'PANDA', 'SNAKE'] },
];

export function settingsForLevel(level) {
  // block: how many squares may be left empty (blocked out).
  if (level <= 1) return { size: 4, diag: false, min: 3, max: 4, block: 3 };
  if (level === 2) return { size: 5, diag: false, min: 4, max: 6, block: 5 };
  return { size: 6, diag: true, min: 5, max: 7, block: 6 };
}

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Words from the theme whose lengths add up exactly to the number of cells.
function pickWords(words, total, minCount, maxCount) {
  const pool = shuffle(words.filter((w) => w.length <= total));
  const out = [];
  function dfs(i, sum) {
    if (sum === total) return out.length >= minCount;
    if (out.length >= maxCount || i >= pool.length) return false;
    for (let k = i; k < pool.length; k++) {
      if (sum + pool[k].length > total) continue;
      out.push(pool[k]);
      if (dfs(k + 1, sum + pool[k].length)) return true;
      out.pop();
    }
    return false;
  }
  return dfs(0, 0) ? out : null;
}

// A random path of `len` cells, never visiting a cell twice (Warnsdorff's rule with a little randomness, plus retries).
function snake(n, diag, len) {
  const steps = diag ? [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]] : [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const inside = (r, c) => r >= 0 && c >= 0 && r < n && c < n;
  for (let attempt = 0; attempt < 500; attempt++) {
    const seen = Array.from({ length: n }, () => Array(n).fill(false));
    let r = Math.floor(Math.random() * n), c = Math.floor(Math.random() * n);
    const path = [[r, c]]; seen[r][c] = true;
    const free = (r, c) => steps.filter(([dr, dc]) => inside(r + dr, c + dc) && !seen[r + dr][c + dc]).length;
    while (path.length < len) {
      const opts = shuffle(steps.map(([dr, dc]) => [r + dr, c + dc]).filter(([a, b]) => inside(a, b) && !seen[a][b]));
      if (!opts.length) break;
      opts.sort((x, y) => free(...x) - free(...y));
      [r, c] = opts[0];
      seen[r][c] = true; path.push([r, c]);
    }
    if (path.length === len) return path;
  }
  return null;
}

// Returns { grid: letters[r][c] ('' = blocked square), placed: [{ word, cells: [[r,c],...] }], theme }
export function makeWordSearch(level, themeIndex = Math.floor(Math.random() * THEMES.length)) {
  const { size, diag, min, max, block } = settingsForLevel(level);
  for (let attempt = 0; attempt < 200; attempt++) {
    const theme = THEMES[(themeIndex + attempt) % THEMES.length];
    const letters = size * size - Math.floor(Math.random() * (block + 1));
    const words = pickWords(theme.words, letters, min, max);
    const path = words && snake(size, diag, letters);
    if (!path) continue;
    const grid = Array.from({ length: size }, () => Array(size).fill(''));
    const placed = [];
    let at = 0;
    for (const word of shuffle([...words])) {
      let cells = path.slice(at, at + word.length);
      if (Math.random() < 0.5) cells = cells.reverse(); // words can read either way along the path
      at += word.length;
      cells.forEach(([r, c], i) => (grid[r][c] = word[i]));
      placed.push({ word, cells });
    }
    placed.sort((a, b) => a.word.length - b.word.length || (a.word < b.word ? -1 : 1));
    return { grid, placed, theme };
  }
  throw new Error('could not make a word puzzle');
}
