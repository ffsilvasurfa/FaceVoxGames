// Mini crosswords for the spoken Crossword game (Fiona, 16 Dec).
// Each puzzle is plain data, so more can be added later and the game shows one per day.
// rows: the grid, '#' = a black square. Every answer is 4+ letters: 3-letter words are
// often misheard by speech-to-text. Clues are keyed by their grid number.
// Rules for new puzzles: everyday words, no names, avoid two answers that sound alike.
export const CROSSWORDS = [
  {
    id: 'mini-001',
    rows: [
      '#TREK',
      'CRANE',
      'HANDY',
      'EDGES',
      'FEED#',
    ],
    across: {
      1: 'A long, hard walk',
      5: 'Tall bird, or a building-site machine',
      6: 'Useful, and close by',
      7: 'The outer rims of things',
      8: 'Give food to',
    },
    down: {
      1: 'Buying and selling',
      2: 'A cooker, or a line of mountains',
      3: 'Finished',
      4: 'They open locks',
      5: 'A cook in a restaurant',
    },
  },
];

// Number the grid the usual way, and list the answers with their squares.
export function buildPuzzle(p) {
  const R = p.rows.length, C = p.rows[0].length;
  const open = (r, c) => r >= 0 && c >= 0 && r < R && c < C && p.rows[r][c] !== '#';
  const numbers = Array.from({ length: R }, () => Array(C).fill(0));
  const entries = [];
  let n = 0;
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    if (!open(r, c)) continue;
    const a = !open(r, c - 1) && open(r, c + 1), d = !open(r - 1, c) && open(r + 1, c);
    if (!a && !d) continue;
    numbers[r][c] = ++n;
    for (const [dir, ok, dr, dc] of [['across', a, 0, 1], ['down', d, 1, 0]]) {
      if (!ok) continue;
      const cells = [];
      for (let rr = r, cc = c; open(rr, cc); rr += dr, cc += dc) cells.push([rr, cc]);
      const answer = cells.map(([rr, cc]) => p.rows[rr][cc]).join('');
      const clue = p[dir][n];
      if (!clue) console.warn(`Crossword ${p.id}: no clue for ${n} ${dir} (${answer})`);
      entries.push({ key: `${n}${dir[0]}`, num: n, dir, cells, answer, clue: clue || '?' });
    }
  }
  // Across first, then down, each in number order.
  entries.sort((x, y) => (x.dir === y.dir ? x.num - y.num : x.dir === 'across' ? -1 : 1));
  return { id: p.id, R, C, rows: p.rows, numbers, entries };
}

// Today's puzzle: a new one each day, going round the list.
export function todaysCrossword(date = new Date()) {
  const day = Math.floor(new Date(date.toLocaleDateString('en-CA')).getTime() / 86400000);
  return buildPuzzle(CROSSWORDS[((day % CROSSWORDS.length) + CROSSWORDS.length) % CROSSWORDS.length]);
}
