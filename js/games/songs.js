// Songs for the karaoke Sing game. Only public-domain songs (traditional tune AND words), with
// our own backing played by the app's synth (js/ui/backing.js): no recordings, no singer.
//
// ADDING A SONG: copy the Scarborough Fair entry and change it.
//  - beats: beats in a bar (3 for a waltz, 4 for most songs). bpm: a comfortable, unhurried speed.
//  - tune: the tune's lines, in order. Each line has
//      notes:  'pitch:beats' separated by spaces, e.g. 'E4:2 B4 F#4:1.5'. A note with no ':beats' is 1 beat.
//              Pitch is a letter, an optional # or b, and an octave (C4 = middle C). '_' is a rest.
//              Sing in the middle of an ordinary voice: roughly C4 to E5. Men sing it an octave lower by themselves.
//      chords: 'Chord:beats', covering the same number of beats as the notes (Em, D, A, G7, Am, Bm…).
//    Lines are counted from the start of the song, so if line 1 starts on the first beat of a bar, the
//    backing keeps in time: just make each line's chords add up to the same beats as its notes.
//  - verses: the words, one string per tune line. Split words into syllables with hyphens
//    ("Scar-bo-rough"); each syllable gets the next note. If a line has one syllable more than the tune
//    has notes, the longest note is shared; if fewer, a syllable holds on over two notes. Check new songs
//    in the browser: the words light up in time with the tune.
//    A verse can also use other tune lines (e.g. a chorus): { tune: [4, 5, 6, 7], lines: [...] }.
//  - intro: bars of the first chord before singing, and between verses.
//  - crowd: true for a terrace/stadium feel: a wordless crowd choir, claps and a cheer at the end.
export const SONGS = [
  {
    id: 'scarborough',
    title: 'Scarborough Fair',
    icon: '🌿',
    // Traditional English ballad (the "Elfin Knight" family); tune and words are public domain.
    // This is the traditional tune in E Dorian, NOT the Simon & Garfunkel arrangement or their counter-melody.
    source: 'Traditional English',
    beats: 3,
    bpm: 96,
    intro: 2,
    tune: [
      { notes: 'E4:2 E4 B4 B4 B4 F#4 G4 F#4 E4:4', chords: 'Em:3 Em:3 D:3 Em:4' },
      { notes: 'B4 D5 E5:2 D5 B4 C#5 A4 B4:5', chords: 'Em:2 Em:3 A:3 Em:3 Em:2' },
      { notes: 'E5 E5:2 E5 D5:2 B4 B4 A4 G4 F#4 D4:5', chords: 'Em:1 Em:3 G:3 G:3 D:3 D:3' },
      { notes: 'E4 E4 B4 A4:2 G4 F#4 E4 D4 E4:6', chords: 'Em:3 A:3 D:3 Em:6' },
    ],
    verses: [
      ['Are you go-ing to Scar-bo-rough Fair?', 'Pars-ley, sage, rose-ma-ry and thyme;', 'Re-mem-ber me to one who lives there,', 'For once she was a true love of mine.'],
      ['Tell her to make me a cam-bric shirt,', 'Pars-ley, sage, rose-ma-ry and thyme;', 'With-out a-ny seam or nee-dle-work,', 'And then she\'ll be a true love of mine.'],
      ['Tell her to find me an a-cre of land,', 'Pars-ley, sage, rose-ma-ry and thyme;', 'Be-tween the salt wa-ter and the sea strand,', 'And then she\'ll be a true love of mine.'],
    ],
  },
  {
    id: 'saints',
    title: 'When the Saints',
    icon: '🎺',
    // Traditional American spiritual, sung at football grounds for decades; tune and words are public domain.
    source: 'Traditional (spiritual)',
    beats: 4,
    bpm: 100,
    intro: 1,
    crowd: true, // a crowd sings along (wordless "aah" voices), claps on 2 and 4, and cheers at the end
    tune: [
      { notes: '_ C4 E4 F4 G4:4', chords: 'C:4 C:4' },
      { notes: '_ C4 E4 F4 G4:4', chords: 'C:4 C:4' },
      { notes: '_ C4 E4 F4 G4:2 E4:2 C4:2 E4:2 D4:4', chords: 'C:4 C:4 G7:4 G7:4' },
      { notes: '_ E4 E4 D4 C4:3 C4 E4:2 G4:2 G4 F4:2 F4', chords: 'C:4 C:4 C7:4 F:4' },
      { notes: '_ C4 E4 F4 G4:2 E4:2 C4:2 D4:2 C4:4', chords: 'C:4 C:4 G7:4 C:4' },
    ],
    verses: [
      ['Oh when the saints', 'go march-ing in,', 'Oh when the saints go march-ing in,', 'Oh Lord, I want to be in that num-ber,', 'Oh when the saints go march-ing in.'],
      ['Oh when the sun', 're-fuse to shine,', 'Oh when the sun re-fuse to shine,', 'Oh Lord, I want to be in that num-ber,', 'Oh when the sun re-fuse to shine.'],
      ['Oh when the stars', 'fall from the sky,', 'Oh when the stars fall from the sky,', 'Oh Lord, I want to be in that num-ber,', 'Oh when the saints go march-ing in.'],
    ],
  },
];

// ---------- Building the timeline ----------
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(p) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(p);
  if (!m) throw new Error('Bad note ' + p);
  return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const parseSpans = (s) => s.trim().split(/\s+/).map((t) => { const [p, b] = t.split(':'); return { p, beats: b ? +b : 1 }; });

// Words -> syllables: [{ text, word }]. Hyphens join syllables of one word; punctuation stays on show.
function syllables(line) {
  const out = [];
  line.trim().split(/\s+/).forEach((w, wi) => {
    const parts = w.split('-');
    parts.forEach((s, k) => out.push({ text: s + (k < parts.length - 1 ? '-' : ''), word: wi }));
  });
  return out;
}

// Fit syllables to a line's notes (a note list of { p, beats }). Returns [{ text, word, notes: [...] }].
function fit(syls, notes) {
  notes = notes.map((n) => ({ ...n }));
  const sung = () => notes.filter((n) => n.p !== '_');
  // More syllables than notes: share the longest note (earliest first, not the last one).
  while (sung().length < syls.length) {
    const s = sung().slice(0, -1);
    const longest = s.reduce((a, n) => (n.beats > a.beats ? n : a), s[0]);
    if (!longest || longest.beats < 1) break;
    const i = notes.indexOf(longest), half = longest.beats >= 2 ? Math.ceil(longest.beats / 2) : longest.beats / 2;
    notes.splice(i, 1, { p: longest.p, beats: half }, { p: longest.p, beats: longest.beats - half });
  }
  const out = syls.map((s) => ({ ...s, notes: [] }));
  // Fewer syllables than notes: the second-last syllable holds on over the spare notes.
  const count = out.map(() => 1);
  const spare = sung().length - out.length;
  if (spare > 0) count[Math.max(0, out.length - 2)] += spare;
  let k = 0;
  for (const n of notes) {
    if (n.p === '_') { if (k > 0) out[k - 1].rest = (out[k - 1].rest || 0) + n.beats; continue; }
    while (k < out.length - 1 && out[k].notes.length >= count[k]) k++;
    out[k].notes.push(n);
    if (out[k].notes.length >= count[k] && k < out.length - 1) k++;
  }
  return out;
}

// The whole performance as a list of lines with beat times, plus the backing's notes and chords.
// verses: how many verses to sing. Beat 0 is the first beat of the intro.
export function buildSong(song, verses = song.verses.length) {
  const lines = [], chords = [], melody = [];
  let beat = 0;
  const introChord = parseSpans(song.tune[0].chords)[0].p;
  const vs = song.verses.slice(0, verses);
  vs.forEach((v, vi) => {
    const spec = Array.isArray(v) ? { lines: v, tune: v.map((_, i) => i % song.tune.length) } : v;
    // Intro before the first verse, a short gap between verses.
    const gap = (song.intro || 2) * song.beats;
    chords.push({ name: introChord, start: beat, beats: gap });
    beat += gap;
    spec.lines.forEach((text, li) => {
      const t = song.tune[spec.tune[li]];
      const notes = parseSpans(t.notes);
      // Rests before the first word (a pickup) just delay it.
      let lead = 0;
      while (notes.length && notes[0].p === '_') lead += notes.shift().beats;
      const syls = fit(syllables(text), notes);
      let b = beat + lead;
      for (const s of syls) {
        s.start = b;
        s.beats = s.notes.reduce((a, n) => a + n.beats, 0);
        let nb = b;
        for (const n of s.notes) { melody.push({ midi: midi(n.p), start: nb, beats: n.beats }); nb += n.beats; }
        b += s.beats + (s.rest || 0);
      }
      const words = [];
      syls.forEach((s) => { (words[s.word] = words[s.word] || { syls: [], text: '' }).syls.push(s); });
      words.forEach((w) => { w.text = w.syls.map((s) => s.text.replace(/-$/, '')).join(''); w.key = normWord(w.text); });
      lines.push({ verse: vi, start: beat, end: b, text, syls, words });
      let cb = beat;
      for (const c of parseSpans(t.chords)) { chords.push({ name: c.p, start: cb, beats: c.beats }); cb += c.beats; }
      beat = b;
    });
  });
  // A bar to finish on the home chord.
  chords.push({ name: introChord, start: beat, beats: song.beats * 2 });
  const end = beat + song.beats * 2;
  return { lines, chords, melody, end, beats: song.beats };
}

export const normWord = (w) => w.toLowerCase().replace(/[’']/g, '').replace(/[^a-z]/g, '');
// Chord name -> MIDI notes (root position, around the octave below middle C).
export function chordNotes(name) {
  const m = /^([A-G])([#b]?)(m(?!aj))?(maj7|7)?$/.exec(name);
  if (!m) throw new Error('Bad chord ' + name);
  let root = 48 + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  if (root > 54) root -= 12;
  const third = m[3] ? 3 : 4;
  const out = [root, root + third, root + 7];
  if (m[4] === '7') out.push(root + 10);
  if (m[4] === 'maj7') out.push(root + 11);
  return out;
}
