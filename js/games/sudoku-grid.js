// 4x4 sudoku: digits 1-4, each once per row, column and 2x2 box.
const BASE = [
  [1, 2, 3, 4],
  [3, 4, 1, 2],
  [2, 1, 4, 3],
  [4, 3, 2, 1],
];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// Random valid solution: relabel digits, swap rows within bands, swap bands, same for columns.
export function makeSolution() {
  const map = shuffle([1, 2, 3, 4]);
  const bands = () => { const b = shuffle([0, 1]); return b.flatMap((x) => shuffle([x * 2, x * 2 + 1])); };
  const rows = bands(), cols = bands();
  return rows.map((r) => cols.map((c) => map[BASE[r][c] - 1]));
}

export function candidates(grid, r, c) {
  const used = new Set();
  for (let i = 0; i < 4; i++) { used.add(grid[r][i]); used.add(grid[i][c]); }
  const br = r - (r % 2), bc = c - (c % 2);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) used.add(grid[br + i][bc + j]);
  return [1, 2, 3, 4].filter((n) => !used.has(n));
}

// Remove `blanks` cells, keeping the puzzle solvable by simple logic (every blank,
// filled in the game's order, has a single candidate) so it is never a guess.
export function makePuzzle(blanks = 5) {
  for (let attempt = 0; attempt < 200; attempt++) {
    const solution = makeSolution();
    const grid = solution.map((r) => r.slice());
    const cells = shuffle([...Array(16).keys()]).slice(0, blanks);
    for (const k of cells) grid[Math.floor(k / 4)][k % 4] = 0;
    const order = solveOrder(grid);
    if (order) return { solution, grid, order };
  }
  throw new Error('Could not make a puzzle');
}

// The order in which the game will ask for cells: always one with a single possible answer.
function solveOrder(grid) {
  const g = grid.map((r) => r.slice());
  const order = [];
  for (;;) {
    let next = null;
    for (let r = 0; r < 4 && !next; r++) for (let c = 0; c < 4 && !next; c++) {
      if (!g[r][c] && candidates(g, r, c).length === 1) next = [r, c];
    }
    if (!next) break;
    const [r, c] = next;
    g[r][c] = candidates(g, r, c)[0];
    order.push(next);
  }
  return g.every((row) => row.every(Boolean)) ? order : null;
}
