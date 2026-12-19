// Mini crosswords for the spoken Crossword game (Fiona, 16 Dec).
// Each puzzle is plain data, so more can be added later and the game shows one per day.
// rows: the grid, '#' = a black square. Every answer is 4+ letters: 3-letter words are
// often misheard by speech-to-text. Clues are keyed by their grid number.
// Rules for new puzzles: everyday words, no names, avoid two answers that sound alike.
// The set (19 Dec): 30 puzzles, no answer used twice across the set, British spellings
// (LITRE, ODOUR), two grid shapes (black squares top-left and bottom-right, or top-right
// and bottom-left). Clues are short and plain so they read well aloud.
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
  {
    id: 'mini-002',
    rows: [
      '#DASH',
      'FORCE',
      'ANGEL',
      'SOUND',
      'TREE#',
    ],
    across: {
      1: 'A quick run, or a short line in writing',
      5: 'Strength or power, or make someone do something',
      6: 'A heavenly being with wings',
      7: 'Anything you can hear',
      8: 'An oak or an ash, for example',
    },
    down: {
      1: 'Someone who gives blood, or gives to charity',
      2: 'Disagree out loud',
      3: 'Part of a play, or the place where something happened',
      4: 'Kept in your hands',
      5: 'Quick, or go without food',
    },
  },
  {
    id: 'mini-003',
    rows: [
      'CARE#',
      'ALARM',
      'METRO',
      'PRIOR',
      '#TORE',
    ],
    across: {
      1: 'Looking after someone',
      5: 'It wakes you up in the morning',
      7: 'An underground railway, as in Paris or Newcastle',
      8: 'Earlier, or coming before',
      9: 'Ripped',
    },
    down: {
      1: 'Sleep in a tent',
      2: 'Wide awake and watchful',
      3: 'Two to one, for example',
      4: 'A mistake',
      6: 'A greater amount: "Please, sir, I want some ___"',
    },
  },
  {
    id: 'mini-004',
    rows: [
      'STAR#',
      'HABIT',
      'OLIVE',
      'PEDAL',
      '#SELL',
    ],
    across: {
      1: 'It twinkles in the night sky',
      5: "Something you do regularly, or a nun's robe",
      7: 'A small green or black fruit, pressed for oil',
      8: 'Push it with your foot on a bicycle',
      9: 'Swap for money',
    },
    down: {
      1: 'Go buying things',
      2: 'Stories',
      3: "Put up with: \"I can't ___ it\"",
      4: 'A competitor',
      6: 'Inform, or say',
    },
  },
  {
    id: 'mini-005',
    rows: [
      '#CLUB',
      'SLOPE',
      'LOOSE',
      'ASPEN',
      'BEST#',
    ],
    across: {
      1: 'A golf stick, or a group you join',
      5: 'A hillside, for skiing down',
      6: 'Not tight',
      7: 'A tree with quivering leaves',
      8: 'Better than all the rest',
    },
    down: {
      1: 'Shut, or near',
      2: 'Rings made with string or rope',
      3: 'Unhappy, or knock over',
      4: '"Have you ever ___ to Spain?"',
      5: 'A thick flat piece of stone, or of cake',
    },
  },
  {
    id: 'mini-006',
    rows: [
      'EACH#',
      'ALLOW',
      'STORE',
      'TENSE',
      '#REEK',
    ],
    across: {
      1: 'Every one',
      5: 'Let, or permit',
      7: 'A shop, or keep for later',
      8: 'Nervous and on edge',
      9: 'Smell very bad',
    },
    down: {
      1: 'Where the sun rises',
      2: 'Change, as a tailor might a dress',
      3: 'An exact copy, like Dolly the sheep',
      4: 'Animal that pulls a cart or runs in a race',
      6: 'Seven days',
    },
  },
  {
    id: 'mini-007',
    rows: [
      '#SPIN',
      'SHARE',
      'CANOE',
      'AMEND',
      'RELY#',
    ],
    across: {
      1: 'Turn round and round',
      5: 'Split something with others',
      6: 'A narrow boat you paddle',
      7: 'Correct or change, as with a law',
      8: 'Depend on',
    },
    down: {
      1: 'A feeling of guilt, or "What a ___!"',
      2: 'A group of experts on a quiz show',
      3: 'Saying the opposite of what you mean',
      4: 'Must have',
      5: 'A mark left by a healed cut',
    },
  },
  {
    id: 'mini-008',
    rows: [
      'GOSH#',
      'RATED',
      'ASIDE',
      'BINGE',
      '#STEP',
    ],
    across: {
      1: '"Goodness me!"',
      5: 'Given marks or stars',
      7: 'To one side',
      8: 'Eat or watch far too much at once',
      9: 'One stair, or a pace',
    },
    down: {
      1: 'Seize suddenly',
      2: 'A watering hole in the desert',
      3: 'A spell of work',
      4: 'A row of bushes round a garden',
      6: 'Going a long way down',
    },
  },
  {
    id: 'mini-009',
    rows: [
      '#SIPS',
      'CANAL',
      'AUDIO',
      'SCENT',
      'TEXT#',
    ],
    across: {
      1: 'Small drinks, taken slowly',
      5: 'Waterway for narrowboats',
      6: 'Sound, as opposed to video',
      7: 'A smell, or a perfume',
      8: 'A message sent from a mobile phone',
    },
    down: {
      1: 'Ketchup or gravy, for example',
      2: 'The list at the back of a book',
      3: 'Decorate a wall with a brush',
      4: 'A narrow opening for a coin',
      5: 'The actors in a play',
    },
  },
  {
    id: 'mini-010',
    rows: [
      'LIFT#',
      'ATLAS',
      'SCOPE',
      'THREE',
      '#YARD',
    ],
    across: {
      1: 'Raise up, or a British elevator',
      5: 'A book of maps',
      7: 'The range of something',
      8: 'One more than two',
      9: 'Three feet, or a back garden',
    },
    down: {
      1: 'Final, at the end',
      2: 'Wanting a scratch',
      3: 'Plants, as in "___ and fauna"',
      4: 'Get narrower towards the end',
      6: 'A plant grows from it',
    },
  },
  {
    id: 'mini-011',
    rows: [
      '#ALSO',
      'CREEK',
      'ORDER',
      'MAGMA',
      'EYES#',
    ],
    across: {
      1: 'As well, or too',
      5: 'A narrow inlet or small stream',
      6: 'Ask for food in a restaurant',
      7: 'Molten rock under a volcano',
      8: 'You see with them',
    },
    down: {
      1: 'An impressive display or range',
      2: 'A narrow shelf, on a window or a cliff',
      3: 'Appears to be',
      4: "Green pods, also called ladies' fingers",
      5: 'Arrive, or "___ in!"',
    },
  },
  {
    id: 'mini-012',
    rows: [
      'FEEL#',
      'ELVES',
      'ABOVE',
      'TOKEN',
      '#WELD',
    ],
    across: {
      1: 'Touch, or sense',
      5: "Santa's little helpers",
      7: 'Higher than, or overhead',
      8: 'A voucher, or "a ___ of thanks"',
      9: 'Join metal with heat',
    },
    down: {
      1: 'A great achievement',
      2: 'The joint in the middle of your arm',
      3: 'Bring to mind',
      4: 'Flat and even',
      6: 'Post a letter',
    },
  },
  {
    id: 'mini-013',
    rows: [
      '#SANK',
      'BATON',
      'LITRE',
      'UNITE',
      'ETCH#',
    ],
    across: {
      1: 'Went under the water',
      5: "A conductor's stick, or passed on in a relay",
      6: 'A measure of liquid, about one and three quarter pints',
      7: 'Join together',
      8: 'Engrave',
    },
    down: {
      1: 'A holy person',
      2: 'A room in the roof',
      3: 'Up, on a map',
      4: 'The middle joint of your leg',
      5: 'The colour of a clear sky, or a bit sad',
    },
  },
  {
    id: 'mini-014',
    rows: [
      'SCAN#',
      'AUDIT',
      'GRACE',
      'ALPHA',
      '#STEM',
    ],
    across: {
      1: 'Look over quickly, or a hospital picture',
      5: 'A check of the accounts',
      7: 'Elegance, or a prayer before a meal',
      8: 'The first Greek letter, or the top dog of the pack',
      9: 'The stalk of a flower',
    },
    down: {
      1: 'A long story',
      2: 'Ringlets of hair',
      3: 'Change to fit new conditions',
      4: 'A small hollow in a wall',
      6: 'Eleven players, for example',
    },
  },
  {
    id: 'mini-015',
    rows: [
      '#FANG',
      'VALUE',
      'ACORN',
      'SENSE',
      'EDGE#',
    ],
    across: {
      1: 'A long sharp tooth',
      5: 'What something is worth',
      6: 'The nut of an oak tree',
      7: 'Sight, hearing, touch, taste or smell',
      8: 'The rim or border',
    },
    down: {
      1: 'Looked towards',
      2: '"Come ___ with me"',
      3: 'Works on a hospital ward',
      4: 'Passed on from parents, in our DNA',
      5: 'Holds cut flowers',
    },
  },
  {
    id: 'mini-016',
    rows: [
      'LOAD#',
      'ERRED',
      'AGILE',
      'PASTA',
      '#NEAR',
    ],
    across: {
      1: 'Washing for one go in the machine',
      5: 'Made a mistake: "To ___ is human"',
      7: 'Nimble and quick on your feet',
      8: 'Spaghetti or penne',
      9: 'Close by',
    },
    down: {
      1: 'Jump',
      2: 'A big church instrument with pipes',
      3: 'Get up, or come about',
      4: 'Where a river fans out into the sea',
      6: 'Costly, or how a letter begins',
    },
  },
  {
    id: 'mini-017',
    rows: [
      '#BLEW',
      'DRIVE',
      'RAVEN',
      'AVERT',
      'BODY#',
    ],
    across: {
      1: 'Did what the wind did',
      5: 'Steer a car',
      6: 'Large black bird kept at the Tower of London',
      7: 'Turn away, or prevent',
      8: 'Head, arms, legs and all the rest',
    },
    down: {
      1: '"Well done!", after a performance',
      2: 'Had a home, or was alive',
      3: 'Each and all',
      4: 'Left, or travelled',
      5: 'Dull and dreary',
    },
  },
  {
    id: 'mini-018',
    rows: [
      'JADE#',
      'AVIAN',
      'MOTTO',
      'SITED',
      '#DONE',
    ],
    across: {
      1: 'A green stone used in jewellery',
      5: 'To do with birds',
      7: 'A short saying, like "Keep calm and carry on"',
      8: 'Placed in a particular spot',
      9: 'Finished, or "Well ___!"',
    },
    down: {
      1: 'Strawberry and raspberry spreads',
      2: 'Keep away from',
      3: 'The same again',
      4: 'Had for dinner',
      6: 'A point where lines meet',
    },
  },
  {
    id: 'mini-019',
    rows: [
      '#BOND',
      'PATIO',
      'ASHES',
      'PIECE',
      'ACRE#',
    ],
    across: {
      1: 'A close link between people',
      5: 'Paved area outside the back door',
      6: "What's left after a fire, or cricket's famous urn",
      7: 'A part or bit',
      8: 'A measure of land',
    },
    down: {
      1: 'Simple, or the essentials',
      2: 'Different, or the alternative',
      3: "Your sister's daughter",
      4: 'A measured amount of medicine',
      5: 'An old word for father',
    },
  },
  {
    id: 'mini-020',
    rows: [
      'COAT#',
      'AIDED',
      'SLIME',
      'KEEPS',
      '#DUSK',
    ],
    across: {
      1: 'Wear it over your clothes outdoors',
      5: 'Helped',
      7: 'Something slippery left by a snail',
      8: 'Holds on to',
      9: 'Twilight, as the sun goes down',
    },
    down: {
      1: 'A barrel for wine or ale',
      2: 'Greased, like a squeaky hinge',
      3: 'French for goodbye',
      4: 'Office staff hired for a short while',
      6: 'A table for working at',
    },
  },
  {
    id: 'mini-021',
    rows: [
      '#WARD',
      'RODEO',
      'AMONG',
      'CARES',
      'KNEW#',
    ],
    across: {
      1: 'A hospital room with many beds',
      5: 'Cowboy show with bucking broncos',
      6: 'In the middle of',
      7: 'Worries, or looks after',
      8: 'Was sure of',
    },
    down: {
      1: 'An adult female',
      2: 'Love deeply',
      3: 'Make new again, as with a passport',
      4: 'Labradors and spaniels',
      5: 'A shelf for wine, or for toast',
    },
  },
  {
    id: 'mini-022',
    rows: [
      'BITS#',
      'ADEPT',
      'TIARA',
      'HOSES',
      '#MEEK',
    ],
    across: {
      1: 'Small pieces',
      5: 'Skilled',
      7: 'A jewelled crown',
      8: 'Long tubes for watering the garden',
      9: 'Quiet and gentle',
    },
    down: {
      1: 'Have a soak in the tub',
      2: 'A phrase like "raining cats and dogs"',
      3: 'Make fun of, playfully',
      4: 'A shopping ___',
      6: 'A job to do',
    },
  },
  {
    id: 'mini-023',
    rows: [
      '#CRAB',
      'WHILE',
      'AISLE',
      'KNEES',
      'EASY#',
    ],
    across: {
      1: 'Walks sideways on the beach',
      5: 'During the time that',
      6: 'A walkway in a church or a supermarket',
      7: 'You kneel on them',
      8: 'Not hard',
    },
    down: {
      1: 'Fine cups and plates',
      2: 'Goes up, as bread dough does',
      3: 'A narrow lane',
      4: 'They make honey',
      5: 'Stop sleeping',
    },
  },
  {
    id: 'mini-024',
    rows: [
      'THAW#',
      'SOLAR',
      'AMIGO',
      'REBEL',
      '#SIDE',
    ],
    across: {
      1: 'Melt, as ice does',
      5: 'Powered by the sun',
      7: 'Spanish word for friend',
      8: 'Someone who defies authority',
      9: 'The left or the right of something',
    },
    down: {
      1: 'An old Russian emperor',
      2: 'Houses',
      3: 'Proof you were somewhere else',
      4: 'Carried on, as a campaign',
      6: 'A part in a play',
    },
  },
  {
    id: 'mini-025',
    rows: [
      '#WHAT',
      'BEIGE',
      'RAVES',
      'EVENT',
      'WEST#',
    ],
    across: {
      1: '"Pardon?"',
      5: 'Pale sandy brown',
      6: 'Speaks with great enthusiasm',
      7: 'Something that happens, or a race at the Olympics',
      8: 'Where the sun sets',
    },
    down: {
      1: 'Make cloth on a loom',
      2: 'Homes for bees',
      3: 'A spy, or an estate ___',
      4: 'An exam',
      5: 'Make a pot of tea',
    },
  },
  {
    id: 'mini-026',
    rows: [
      '#PLOP',
      'SHAVE',
      'HOTEL',
      'INERT',
      'NEXT#',
    ],
    across: {
      1: 'The sound of a pebble dropping into water',
      5: 'Use a razor',
      6: 'Stay here on holiday',
      7: 'Not moving, or lifeless',
      8: "Following, or \"Who's ___?\"",
    },
    down: {
      1: 'Ring someone',
      2: 'Rubber used in gloves',
      3: 'Open, not hidden',
      4: 'Throw things at, or rain hard',
      5: 'The front of the leg below the knee',
    },
  },
  {
    id: 'mini-027',
    rows: [
      '#PLAN',
      'MAYBE',
      'ARROW',
      'SKIRT',
      'TACT#',
    ],
    across: {
      1: 'Work out in advance',
      5: 'Perhaps',
      6: 'Shot from a bow',
      7: 'Worn round the waist, or go round the edge of',
      8: 'Saying things gently, without offending',
    },
    down: {
      1: 'A hooded winter coat',
      2: 'The words of a song',
      3: 'Call off, as a mission',
      4: 'A small amphibian with a tail',
      5: "Holds up a ship's sails",
    },
  },
  {
    id: 'mini-028',
    rows: [
      '#SLED',
      'EMOJI',
      'VIPER',
      'ELECT',
      'NEST#',
    ],
    across: {
      1: 'Slide down the snow on it',
      5: 'A little picture in a text message',
      6: 'A poisonous snake, like the adder',
      7: 'Choose by voting',
      8: "A bird's home",
    },
    down: {
      1: 'Turn up the corners of your mouth',
      2: 'Runs with long, easy strides',
      3: 'Throw out, or pop out a disc',
      4: 'Mud or soil',
      5: 'Level, or divisible by two',
    },
  },
  {
    id: 'mini-029',
    rows: [
      '#LOFT',
      'RADIO',
      'IDOLS',
      'CLUES',
      'HERD#',
    ],
    across: {
      1: 'The space under the roof',
      5: 'Listen to it for news and music',
      6: 'Stars that fans worship',
      7: 'Hints, like these',
      8: 'A group of cows',
    },
    down: {
      1: 'A big spoon for soup',
      2: 'A smell',
      3: 'Put away in a folder',
      4: 'Flip a coin',
      5: 'Wealthy',
    },
  },
  {
    id: 'mini-030',
    rows: [
      '#LOST',
      'SAPPY',
      'CREEP',
      'AGREE',
      'BEAD#',
    ],
    across: {
      1: "Can't find the way",
      5: 'Soppy, or too sentimental',
      6: 'Move slowly and quietly',
      7: 'Say yes, or share a view',
      8: 'A small ball threaded on a necklace',
    },
    down: {
      1: 'Big',
      2: 'A play that is sung all the way through',
      3: 'How fast something goes',
      4: 'Use a keyboard',
      5: 'A crust that forms over a graze',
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
