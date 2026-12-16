// Fruit Stall: the rules, kept free of the page so they can be tested with node.
// Five crates (reels) of fruit. Each crate is a loop of fruit; you see the one in the row and
// the one waiting above it. Rolling a crate brings the fruit above down into the row, so a roll
// is a choice you can see, not a gamble. Nothing is ever staked: spins are free, coins only come in.
export const FRUITS = ['🍒', '🍊', '🍐', '🍉', '🍋', '🍓', '🍇'];
export const REELS = 5;
export const STRIP = 10;          // fruit per crate loop
export const ROLLS = 3;           // rolls per spin
export const SPINS = 8;           // spins per session (then the session ends: no "one more go")
export const PAY = { 3: 3, 4: 10, 5: 25 }; // coins for 3, 4 or 5 of the same fruit in the row

// Fewer kinds of fruit at the start, so four of a kind comes within everyone's reach.
export const kindsForLevel = (level) => Math.min(FRUITS.length, 3 + Math.max(1, level));

export function rng(seed = Date.now()) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// One crate loop: every kind appears at least once, the rest at random, never the same fruit twice in a row.
export function makeStrip(kinds, rand = Math.random) {
  const pool = FRUITS.slice(0, kinds);
  for (;;) {
    const s = [...pool];
    while (s.length < STRIP) s.push(pool[Math.floor(rand() * kinds)]);
    for (let i = s.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; }
    if (s.every((f, i) => f !== s[(i + 1) % s.length])) return s;
  }
}

export const fruitAt = (strip, pos) => strip[((pos % strip.length) + strip.length) % strip.length];
// The row the player sees, and the fruit waiting above each crate (what a roll brings down).
export const rowOf = (reels) => reels.map((r) => fruitAt(r.strip, r.pos));
export const aboveOf = (reels) => reels.map((r) => fruitAt(r.strip, r.pos + 1));

// The most common fruit in the row and how many of it (ties: the leftmost).
export function bestOf(row) {
  const n = {};
  for (const f of row) n[f] = (n[f] || 0) + 1;
  let fruit = row[0];
  for (const f of row) if (n[f] > n[fruit]) fruit = f;
  return { fruit, count: n[fruit] };
}
export const coinsFor = (count) => PAY[count] || 0;

export function newReels(kinds, rand = Math.random) {
  return Array.from({ length: REELS }, () => ({ strip: makeStrip(kinds, rand), pos: 0 }));
}
// A spin: each crate lands somewhere new.
export function spin(reels, rand = Math.random) {
  for (const r of reels) r.pos = Math.floor(rand() * STRIP);
}
