// Beetle puzzle levels (Fiona's plan). Moves: 'go' (ooh shape + relax: one tile forward),
// 'turn' (eeh shape + relax: 90° anticlockwise), 'eat' (lion face, tongue out: eat the fly in front).
//  L1      4x4, exit straight ahead.                 moves: go
//  L2      exit on the left: one turn needed.        moves: go, turn
//  L3-5    exit on the far side, not straight ahead: two turns.
//  L6-15   rocks to go round (more as levels rise); 5x5 from L6, 6x6 from L11.
//  L16+    a fly to eat before the exit opens.       moves: go, turn, eat
//  L20+    hunger: each step uses energy, a fly fills it up (2 flies, 7x7).
// Directions: 0 = up, 1 = left, 2 = down, 3 = right (a turn adds 1 = anticlockwise).
export const DIRS = [[-1, 0], [0, -1], [1, 0], [0, 1]];

export function movesForLevel(n) {
  return n >= 16 ? ['go', 'turn', 'eat'] : n >= 2 ? ['go', 'turn'] : ['go'];
}
// The level at which each move is first introduced (for its demo).
export const MOVE_INTRO = { go: 1, turn: 2, eat: 16 };

const rnd = (n) => Math.floor(Math.random() * n);

export function makeLevel(n) {
  const size = n <= 5 ? 4 : n <= 10 ? 5 : n <= 19 ? 6 : 7;
  const moves = movesForLevel(n);
  for (let attempt = 0; attempt < 400; attempt++) {
    const start = { r: size - 1, c: rnd(size), dir: 0 };
    let exit;
    if (n === 1) exit = { r: 0, c: start.c, dir: 0 };
    else if (n === 2) exit = { r: rnd(size - 1), c: 0, dir: 1 };
    else if (n <= 5) { let c; do c = rnd(size); while (c === start.c); exit = { r: 0, c, dir: 0 }; }
    else {
      const side = [0, 1, 3][rnd(3)];
      exit = side === 0 ? { r: 0, c: rnd(size), dir: 0 } : { r: rnd(size - 1), c: side === 1 ? 0 : size - 1, dir: side };
    }
    const taken = new Set([`${start.r},${start.c}`, `${exit.r},${exit.c}`]);
    const free = () => { let r, c; do { r = rnd(size); c = rnd(size); } while (taken.has(`${r},${c}`)); taken.add(`${r},${c}`); return { r, c }; };
    const rocks = [];
    if (n >= 6) for (let i = 0; i < Math.min(1 + Math.floor((n - 6) / 2), Math.floor(size * size / 4)); i++) rocks.push(free());
    const flies = [];
    if (n >= 16) for (let i = 0; i < (n >= 20 ? 2 : 1); i++) flies.push(free());
    const lvl = { n, size, start, exit, rocks, flies, moves };
    const sol = solve(lvl);
    if (!sol) continue;
    // Later rock levels should need a bit of route-finding, not a straight walk.
    if (n >= 6 && sol.turns < 2) continue;
    if (n >= 20) lvl.hunger = sol.steps + 4; // energy: enough for the best route, with some to spare
    lvl.best = sol;
    return lvl;
  }
  throw new Error('no beetle level');
}

// Breadth-first search for the fewest moves. Returns { moves, steps, turns } or null.
export function solve({ size, start, exit, rocks, flies }) {
  const rock = new Set(rocks.map((p) => `${p.r},${p.c}`));
  const allEaten = (1 << flies.length) - 1;
  const key = (s) => `${s.r},${s.c},${s.dir},${s.m}`;
  const first = { r: start.r, c: start.c, dir: start.dir, m: 0, moves: 0, steps: 0, turns: 0 };
  const seen = new Set([key(first)]), queue = [first];
  while (queue.length) {
    const s = queue.shift();
    const [dr, dc] = DIRS[s.dir];
    const nr = s.r + dr, nc = s.c + dc;
    // Out through the exit?
    if (s.r === exit.r && s.c === exit.c && s.dir === exit.dir && s.m === allEaten) return { moves: s.moves + 1, steps: s.steps + 1, turns: s.turns };
    const next = [];
    const flyAt = flies.findIndex((f) => f.r === nr && f.c === nc);
    const flyHere = flyAt >= 0 && !(s.m & (1 << flyAt));
    if (nr >= 0 && nc >= 0 && nr < size && nc < size && !rock.has(`${nr},${nc}`) && !flyHere) next.push({ ...s, r: nr, c: nc, steps: s.steps + 1 });
    next.push({ ...s, dir: (s.dir + 1) % 4, turns: s.turns + 1 });
    if (flyHere) next.push({ ...s, m: s.m | (1 << flyAt) });
    for (const t of next) { t.moves = s.moves + 1; const k = key(t); if (!seen.has(k)) { seen.add(k); queue.push(t); } }
  }
  return null;
}
