// Word Ladder (Lewis Carroll's "Doublets"): turn one word into another, changing ONE letter
// per step, every step a real word. E.g. CAT -> COT -> DOT -> DOG.
// Only everyday words that are easy to say are used. Words that sound like another word on
// the list (sew/so, bear/bare, tow/toe...) are left out so speech-to-text can't confuse them.
const THREE = `CAT BAT HAT MAT RAT SAT PAT FAT VAT COT DOT HOT LOT POT NOT GOT ROT CUT HUT NUT GUT BUT
CAP MAP TAP NAP LAP GAP SAP RAP CAN FAN MAN PAN RAN TAN VAN BAN COG DOG FOG HOG JOG LOG BOG
DIG BIG FIG PIG WIG JIG BAG RAG TAG WAG NAG BED RED FED LED WED BET GET JET LET MET NET PET SET VET WET YET
BIN FIN PIN TIN WIN BIT FIT HIT KIT PIT SIT BOX FOX BUG HUG JUG MUG RUG TUG DUG BUN FUN GUN RUN SUN PUN
BUS COW HOW NOW ROW WOW CUP PUP DAY BAY HAY LAY MAY PAY RAY SAY WAY DEN HEN MEN PEN TEN
DIP HIP LIP RIP SIP TIP ZIP DOE TOE FOE HOE FAR CAR BAR JAR TAR WAR FEW DEW NEW FIX MIX SIX
HAM JAM RAM DAM YAM HID KID LID RID BID DID HOP MOP POP TOP COP HUM GUM SUM JOB COB MOB ROB LOB
LEG BEG PEG MUD BUD PEA SEA TEA PIE TIE LIE POD NOD ROD COD RUB CUB TUB PUB SUB HUB TOY BOY JOY
WEB YES ZOO CAB JAB TAB LAB DAB LAD MAD SAD DAD BAD PAD HAD GEM ANT ART OWL OAK EGG KEY HIM TAX WAX`;

const FOUR = `CAKE BAKE LAKE MAKE RAKE TAKE WAKE FAKE CANE LANE MANE SANE VANE CAME GAME NAME SAME TAME FAME
CAPE TAPE CARE BARE DARE MARE RARE CASE VASE BASE CAVE GAVE PAVE SAVE WAVE DATE GATE HATE LATE MATE RATE
FACE LACE PACE RACE BALL CALL FALL HALL MALL TALL WALL BELL CELL FELL SELL TELL WELL YELL BILL FILL HILL MILL PILL WILL
BOLD COLD FOLD GOLD HOLD SOLD TOLD BAND HAND LAND SAND WAND BEND LEND MEND SEND TEND BIND FIND KIND MIND
BOND POND FOND BOAT COAT GOAT MOAT BONE CONE LONE TONE ZONE BOOK COOK HOOK LOOK NOOK TOOK BOOT HOOT ROOT
COOL FOOL POOL TOOL WOOL BORE CORE MORE SORE TORE WORE BORN CORN HORN TORN WORN CART DART PART TART
CASH DASH MASH RASH WASH CAST FAST LAST MAST PAST VAST CORD LORD WORD DEAR FEAR GEAR HEAR NEAR REAR YEAR
DEEP KEEP PEEP WEEP JEEP BEEP DOVE LOVE COVE MOVE DUST MUST RUST GUST JUST FARM HARM WARM WORM
FINE LINE MINE NINE PINE WINE DINE VINE FIRE HIRE WIRE TIRE FISH DISH WISH FIVE DIVE HIVE LIVE
FORK WORK CORK PORK GOLF WOLF HEAT MEAT SEAT BEAT NEAT HEAD HOME DOME COME HOPE ROPE HOSE NOSE ROSE POSE
JUMP BUMP LUMP PUMP KING RING SING WING LAMP DAMP CAMP RAMP KICK LICK PICK SICK TICK LIFT GIFT
LOCK DOCK ROCK SOCK LOAD ROAD TOAD LONG SONG LOST COST MAIL NAIL RAIL TAIL SAIL MILK SILK MINT HINT TINT
MOON SOON NOON NEST BEST REST TEST VEST WEST PALM CALM PARK BARK DARK MARK RICE MICE DICE NICE
RIDE HIDE SIDE WIDE TIDE SALT HALT SEED NEED WEED FEED SHIP SHOP SHOT SHUT TALK WALK TIME LIME DIME
TREE FREE COAL GOAL FOAL BOLT COLT CARD HARD YARD BARN YARN DEAL MEAL REAL SEAL DOWN TOWN GOWN
FOOD MOOD HOOD WOOD GOOD HAIR FAIR PAIR MASK TASK MOST POST HOST NOTE VOTE RAIN MAIN GAIN
COIN JOIN HOLE POLE MOLE CODE MODE BEAN MEAN LEAN BIRD FILM`;

import { ACCEPT_WORDS } from './ladder-dict.js';

const lists = { 3: THREE, 4: FOUR };
const WORDS = {};
const NEXT = {};
for (const n of [3, 4]) {
  WORDS[n] = [...new Set(lists[n].split(/\s+/).filter(Boolean))];
  const set = new Set(WORDS[n]);
  NEXT[n] = new Map(WORDS[n].map((w) => [w, []]));
  // Neighbours: every word that differs in exactly one letter.
  for (const w of WORDS[n]) {
    for (let i = 0; i < n; i++) {
      for (let k = 65; k <= 90; k++) {
        const ch = String.fromCharCode(k);
        if (ch === w[i]) continue;
        const v = w.slice(0, i) + ch + w.slice(i + 1);
        if (set.has(v)) NEXT[n].get(w).push(v);
      }
    }
  }
}

// Every real word is a valid step, not just the curated ones (Fiona: PIP and PIE both work).
const ACCEPT = new Set([...ACCEPT_WORDS.toUpperCase().split(' '), ...WORDS[3], ...WORDS[4]]);
const CURATED = new Set([...WORDS[3], ...WORDS[4]]);
export const isWord = (w) => ACCEPT.has(w);
export const isCommon = (w) => CURATED.has(w);
// Curated neighbours only (used to build ladders).
export const neighbours = (w) => (NEXT[w.length] && NEXT[w.length].get(w)) || [];
// All real words one letter away (used to accept what the player says).
const allCache = new Map();
export function allNeighbours(w) {
  if (allCache.has(w)) return allCache.get(w);
  const out = [];
  for (let i = 0; i < w.length; i++) for (let k = 65; k <= 90; k++) {
    const ch = String.fromCharCode(k);
    if (ch === w[i]) continue;
    const v = w.slice(0, i) + ch + w.slice(i + 1);
    if (ACCEPT.has(v)) out.push(v);
  }
  allCache.set(w, out);
  return out;
}
export const oneLetterApart = (a, b) => a.length === b.length && [...a].filter((c, i) => c !== b[i]).length === 1;

// Steps from every word to `target` (breadth-first search).
export function distancesTo(target, next = neighbours) {
  const dist = new Map([[target, 0]]);
  const queue = [target];
  while (queue.length) {
    const w = queue.shift();
    for (const v of next(w)) if (!dist.has(v)) { dist.set(v, dist.get(w) + 1); queue.push(v); }
  }
  return dist;
}

// Level 1: 2 changes, level 2: 3 changes, level 3+: 4 changes, always 4-letter words.
export function settingsForLevel(level) {
  // 4-letter words only: short 3-letter words are too often mis-heard (Fiona, 13 Dec: PAN / NAP).
  if (level <= 1) return { len: 4, steps: 2 };
  if (level === 2) return { len: 4, steps: 3 };
  return { len: 4, steps: 4 };
}

const pick = (a) => a[Math.floor(Math.random() * a.length)];

// { start, target, steps, dist } where dist maps every real word to its steps from target.
export function makeLadder(level, avoid = []) {
  const { len, steps } = settingsForLevel(level);
  for (let attempt = 0; attempt < 400; attempt++) {
    const target = pick(WORDS[len]);
    if (avoid.includes(target)) continue;
    const common = distancesTo(target);
    // Starts exactly `steps` away by everyday words AND by any real word (so the rungs shown are right).
    const cand = WORDS[len].filter((w) => common.get(w) === steps && !avoid.includes(w));
    if (!cand.length) continue;
    const dist = distancesTo(target, allNeighbours);
    const starts = cand.filter((w) => dist.get(w) === steps);
    if (!starts.length) continue;
    const start = pick(starts);
    return { start, target, steps, dist };
  }
  throw new Error('could not make a ladder');
}

// A next word that gets one step closer (used for hints and tap mode).
export function nextStep(word, dist) {
  const d = dist.get(word);
  const better = allNeighbours(word).filter((v) => dist.get(v) === d - 1);
  const easy = better.filter(isCommon);
  return easy.length ? pick(easy) : better.length ? pick(better) : null;
}
