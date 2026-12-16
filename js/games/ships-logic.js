// Spoken Battleships: the board, the fleets, the computer's aim, and understanding a spoken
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

// Bigger boards as the game's own level grows: a 6x6 sea with 3 ships to learn on.
export function setup(level) {
  if (level <= 1) return { size: 6, ships: [3, 2, 2], ai: 'easy' };
  if (level === 2) return { size: 8, ships: [4, 3, 2, 2], ai: 'easy' };
  if (level === 3) return { size: 10, ships: [5, 4, 3, 3, 2], ai: 'easy' };
  return { size: 10, ships: [5, 4, 3, 3, 2], ai: 'smart' };
}

// ---------- Fleets ----------
// Ships never touch each other (not even at corners): easier to see, and fairer.
export function placeFleet(size, lengths, rnd = Math.random) {
  for (let attempt = 0; attempt < 500; attempt++) {
    const taken = new Set(), ships = [];
    let ok = true;
    for (const len of lengths) {
      let placed = false;
      for (let t = 0; t < 200 && !placed; t++) {
        const across = rnd() < 0.5;
        const r0 = Math.floor(rnd() * (across ? size : size - len + 1));
        const c0 = Math.floor(rnd() * (across ? size - len + 1 : size));
        const cells = Array.from({ length: len }, (_, k) => [across ? r0 : r0 + k, across ? c0 + k : c0]);
        const clash = cells.some(([r, c]) => {
          for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (taken.has(`${r + dr},${c + dc}`)) return true;
          return false;
        });
        if (clash) continue;
        cells.forEach(([r, c]) => taken.add(`${r},${c}`));
        ships.push({ len, cells, hits: 0, across });
        placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return ships;
  }
  throw new Error('could not place fleet');
}

// A board: the ships plus where shots have landed. shoot() returns 'miss', 'hit', 'sunk' or 'again'.
export function makeBoard(size, lengths, rnd) {
  const ships = placeFleet(size, lengths, rnd);
  const shots = new Map(); // "r,c" -> 'miss' | 'hit'
  const shipAt = (r, c) => ships.find((s) => s.cells.some(([a, b]) => a === r && b === c));
  return {
    size, ships, shots, shipAt,
    shoot(r, c) {
      const k = `${r},${c}`;
      if (shots.has(k)) return { result: 'again' };
      const s = shipAt(r, c);
      if (!s) { shots.set(k, 'miss'); return { result: 'miss' }; }
      shots.set(k, 'hit'); s.hits++;
      return { result: s.hits === s.len ? 'sunk' : 'hit', ship: s };
    },
    get allSunk() { return ships.every((s) => s.hits === s.len); },
    get sunkCount() { return ships.filter((s) => s.hits === s.len).length; },
  };
}

// ---------- The computer's aim ----------
// easy: random shots, but after a hit it tries the squares around it (like a person would).
// smart: also hunts on a checkerboard and follows the line of two hits.
export function computerShot(board, ai = 'easy', rnd = Math.random) {
  const n = board.size, open = (r, c) => r >= 0 && c >= 0 && r < n && c < n && !board.shots.has(`${r},${c}`);
  // Hits on ships not yet sunk.
  const live = [];
  board.shots.forEach((v, k) => {
    if (v !== 'hit') return;
    const [r, c] = k.split(',').map(Number), s = board.shipAt(r, c);
    if (s && s.hits < s.len) live.push([r, c]);
  });
  // Nothing ships touch, so squares beside a sunk ship are pointless: skip them.
  const nearSunk = (r, c) => board.ships.some((s) => s.hits === s.len && s.cells.some(([a, b]) => Math.abs(a - r) <= 1 && Math.abs(b - c) <= 1));
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  if (live.length) {
    let cand = [];
    if (live.length >= 2 && ai === 'smart') {
      const sameRow = live.every(([r]) => r === live[0][0]);
      if (sameRow) { const cs = live.map(([, c]) => c); cand = [[live[0][0], Math.min(...cs) - 1], [live[0][0], Math.max(...cs) + 1]]; }
      else { const rs = live.map(([r]) => r); cand = [[Math.min(...rs) - 1, live[0][1]], [Math.max(...rs) + 1, live[0][1]]]; }
      cand = cand.filter(([r, c]) => open(r, c));
    }
    if (!cand.length) cand = live.flatMap(([r, c]) => [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]).filter(([r, c]) => open(r, c));
    if (cand.length) return pick(cand);
  }
  const all = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (open(r, c) && !(ai === 'smart' && nearSunk(r, c))) all.push([r, c]);
  const even = all.filter(([r, c]) => (r + c) % 2 === 0);
  return pick(ai === 'smart' && even.length ? even : all.length ? all : [[0, 0]]);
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
