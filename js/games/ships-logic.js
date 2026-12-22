// Sea Snaps (was spoken Battleships): the sea, what hides in it, and understanding a spoken
// grid reference such as "cooker 7" or "7 cooker".
// Single letters (B, C, D, E...) sound alike to speech-to-text, so the columns are everyday
// words that sound nothing like each other (Fiona's choice, 16 Dec).
import { bestMatch } from '../engine/speech.js';

export const COLUMNS = [
  { word: 'apple', icon: '🍎', also: ['apples', 'chapel', 'apel'] },
  { word: 'button', icon: '🔘', also: ['buttons', 'butt on', 'mutton', 'but on'] },
  { word: 'cooker', icon: '🍳', also: ['cookers', 'cougar', 'cooper', 'hooker', 'kooker', 'cooke'] },
  { word: 'doormat', icon: '🚪', also: ['doormats', 'door mat', 'doormant', 'dormant', 'door matt'] },
  { word: 'eggplant', icon: '🍆', also: ['eggplants', 'egg plant', 'aubergine', 'egg plants'] },
  { word: 'finger', icon: '👆', also: ['fingers', 'finga', 'ginger'] },
  { word: 'goblin', icon: '👺', also: ['goblins', 'gobbling', 'goblet', 'gobblin'] },
  { word: 'hangman', icon: '🪢', also: ['hang man', 'hangmen', 'hangmans', 'hang men'] },
  { word: 'icecream', icon: '🍦', also: ['ice cream', 'ice creams', 'icecreams', 'i scream', 'scream', 'icecreams'] },
  { word: 'jumper', icon: '🧶', also: ['jumpers', 'jumpa', 'jumbo', 'jump her'] },
];

// ---------- What's hiding under the sea ----------
// A solo photo hunt (Fiona, 21 Dec): no opponent, you find sea creatures and take a snapshot of
// each one. Bigger finds are groups that always stay together: a pair of turtles, a pod of 3
// dolphins (one creature per square, Fiona 21 Dec). Shapes are cells [row, col] before turning.
export const CREATURES = {
  crab: { name: 'crab', group: 'a crab', icon: '🦀', cells: [[0, 0]] },
  starfish: { name: 'starfish', group: 'a starfish', icon: '⭐', cells: [[0, 0]] },
  fish: { name: 'fish', group: 'a fish', icon: '🐠', cells: [[0, 0]] },
  shell: { name: 'shell', group: 'a shell', icon: '🐚', cells: [[0, 0]] },
  turtle: { name: 'turtle', group: 'a pair of turtles', icon: '🐢', cells: [[0, 0], [0, 1]] },
  octopus: { name: 'octopus', group: 'a family of 3 octopuses', icon: '🐙', cells: [[0, 0], [1, 0], [1, 1]] },
  dolphin: { name: 'dolphin', group: 'a pod of 3 dolphins', icon: '🐬', cells: [[0, 0], [0, 1], [0, 2]] },
  coral: { name: 'coral', group: 'a reef of 4 corals', icon: '🪸', cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  whale: { name: 'whale', group: 'a pod of 4 whales', icon: '🐋', cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  wreck: { name: 'old battleship', group: 'a fleet of 5 old battleships', icon: '🚢', cells: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]] },
};

// Small seas so a round is quick (Fiona: Ships "takes forever"), with plenty to find.
// Two each of the single crabs, fish and starfish (Fiona, 21 Dec: more to find).
export function setup(level) {
  const singles = ['crab', 'crab', 'fish', 'fish', 'starfish', 'starfish'];
  if (level <= 1) return { size: 6, finds: [...singles, 'turtle', 'dolphin'] };
  if (level === 2) return { size: 7, finds: [...singles, 'shell', 'turtle', 'octopus', 'dolphin'] };
  if (level === 3) return { size: 8, finds: [...singles, 'shell', 'turtle', 'octopus', 'coral', 'whale'] };
  return { size: 8, finds: [...singles, 'shell', 'turtle', 'octopus', 'dolphin', 'coral', 'wreck'] };
}

// The shape turned a quarter turn `q` times, moved so its top-left is 0,0.
function turned(cells, q) {
  let out = cells;
  for (let i = 0; i < q; i++) out = out.map(([r, c]) => [c, -r]);
  const r0 = Math.min(...out.map(([r]) => r)), c0 = Math.min(...out.map(([, c]) => c));
  return out.map(([r, c]) => [r - r0, c - c0]);
}

// Creatures never touch each other (not even at corners): each one is easy to see, and a
// finished one tells you its neighbours are empty sea.
export function placeAll(size, ids, rnd = Math.random) {
  for (let attempt = 0; attempt < 800; attempt++) {
    const taken = new Set(), finds = [];
    let ok = true;
    // Biggest first: they're the hardest to fit.
    const order = [...ids].sort((a, b) => CREATURES[b].cells.length - CREATURES[a].cells.length);
    for (const id of order) {
      let placed = false;
      for (let t = 0; t < 200 && !placed; t++) {
        const shape = turned(CREATURES[id].cells, Math.floor(rnd() * 4));
        const h = Math.max(...shape.map(([r]) => r)) + 1, w = Math.max(...shape.map(([, c]) => c)) + 1;
        if (h > size || w > size) continue;
        const r0 = Math.floor(rnd() * (size - h + 1)), c0 = Math.floor(rnd() * (size - w + 1));
        const cells = shape.map(([r, c]) => [r0 + r, c0 + c]);
        const clash = cells.some(([r, c]) => {
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (taken.has(`${r + dr},${c + dc}`)) return true;
          return false;
        });
        if (clash) continue;
        cells.forEach(([r, c]) => taken.add(`${r},${c}`));
        finds.push({ id, ...CREATURES[id], len: cells.length, cells, hits: 0 });
        placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    // Shown in the order the level lists them (small things first).
    if (ok) return ids.map((id, i) => finds.find((f) => f.id === id && !f.used && (f.used = true))).map((f) => (delete f.used, f));
  }
  throw new Error('could not place the sea creatures');
}

// A sea: the creatures plus where you've looked. look() returns 'empty', 'part', 'found' or 'again'.
export function makeSea(size, ids, rnd) {
  const finds = placeAll(size, ids, rnd);
  const looks = new Map(); // "r,c" -> 'empty' | 'part'
  const findAt = (r, c) => finds.find((s) => s.cells.some(([a, b]) => a === r && b === c));
  return {
    size, finds, looks, findAt,
    look(r, c) {
      const k = `${r},${c}`;
      if (looks.has(k)) return { result: 'again' };
      const s = findAt(r, c);
      if (!s) { looks.set(k, 'empty'); return { result: 'empty' }; }
      looks.set(k, 'part'); s.hits++;
      return { result: s.hits === s.len ? 'found' : 'part', find: s };
    },
    get allFound() { return finds.every((s) => s.hits === s.len); },
    get foundCount() { return finds.filter((s) => s.hits === s.len).length; },
    get squares() { return finds.reduce((a, s) => a + s.len, 0); },
  };
}

// Stars from how many tries it took. Every round ends with everything found, so the score
// is the number of tries, compared with the squares there were to find.
export function triesStars(tries, squares, size) {
  const spare = tries - squares;                // looks that found empty sea
  const sea = size * size - squares;            // empty squares there were
  return spare <= sea * 0.4 ? 3 : spare <= sea * 0.65 ? 2 : 1;
}

// ---------- Understanding a spoken grid reference ----------
const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
// Sound-alikes the recogniser writes instead of a number. Only used when no real number was heard.
const NUMBER_ALIKES = { won: 1, to: 2, too: 2, tu: 2, free: 3, tree: 3, for: 4, fore: 4, fo: 4, fife: 5, sex: 6, sicks: 6, sick: 6, ate: 8, eit: 8, nein: 9, tin: 10, then: 10, tenn: 10 };
const FILLERS = new Set(['a', 'an', 'the', 'at', 'on', 'in', 'is', 'square', 'number', 'please', 'fire', 'go', 'and', 'um', 'er', 'erm', 'uh', 'it', 'its', 'try', 'i', 'say', 'let', 's', 'lets', 'me']);

const tokens = (text) => text.toLowerCase()
  .replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2')
  .replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);

// What the player said, as far as we can tell from one utterance.
// Returns { col, row } (either may be missing), or { no: true } for "no" / "stop", or null.
export function parseRef(alternatives, size) {
  const words = COLUMNS.slice(0, size);
  const best = { col: null, row: null };
  let tooBig = false;
  for (const alt of alternatives) {
    const toks = tokens(alt);
    if (!toks.length) continue;
    if (toks.length <= 2 && toks.some((t) => ['no', 'nope', 'stop', 'wait', 'cancel', 'wrong'].includes(t))) return { no: true };
    // The number: digits and number words first, sound-alikes only if there was none.
    let row = null, rowTok = -1;
    toks.forEach((t, i) => {
      if (row != null) return;
      if (/^\d+$/.test(t)) { row = Number(t); rowTok = i; }
      else if (NUMBER_WORDS[t]) { row = NUMBER_WORDS[t]; rowTok = i; }
    });
    // Joined numbers like "12" from "1 2" or "apple 1 0": 10 is a real row.
    if (row != null && (row < 1 || row > size)) { tooBig = true; row = null; }
    let col = null;
    const rest = toks.filter((t, i) => i !== rowTok && !/^\d+$/.test(t) && !NUMBER_WORDS[t] && !FILLERS.has(t));
    if (rest.length) col = matchColumn(rest.join(' '), words);
    if (row == null) {
      const i = toks.findIndex((t) => NUMBER_ALIKES[t] && NUMBER_ALIKES[t] <= size);
      if (i >= 0) {
        row = NUMBER_ALIKES[toks[i]];
        // The sound-alike was part of the column word? ("hang man" has no alike, but be safe.)
        if (col == null) col = matchColumn(toks.filter((_, k) => k !== i && !FILLERS.has(toks[k])).join(' '), words);
      }
    }
    if (col != null && row != null) return { col, row: row - 1 };
    if (best.col == null && col != null) best.col = col;
    if (best.row == null && row != null) best.row = row - 1;
  }
  if (best.col == null && best.row == null) return tooBig ? { col: null, row: null, tooBig } : null;
  return { ...best, tooBig: tooBig && best.row == null };
}

function matchColumn(text, words) {
  if (!text) return null;
  const flat = text.replace(/ /g, '');
  // Exact words and known sound-alikes first.
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (flat === w.word || flat.includes(w.word) || w.also.some((a) => flat === a.replace(/ /g, '') || text === a)) return i;
  }
  const m = bestMatch([text], words.map((w) => w.word), { min: 0.7 });
  return m ? words.findIndex((w) => w.word === m.word) : null;
}

export const refName = (col, row) => `${COLUMNS[col].word} ${row + 1}`;
