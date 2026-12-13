// Speech-to-text using the browser's built-in speech recognition (Web Speech API).
// Reusable: Word Search uses it to hear the word you found; Crowd singing can use it to
// compare what you sang with the lyrics.
// PRIVACY NOTE: in most browsers (Chrome, Safari) the recognition is done by Google's or
// Apple's servers, so what is said leaves the phone. Everything else in the app stays local.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const speechSupported = () => !!SR;

// createListener({ onResult(alternatives[], isFinal), onState(state, detail) })
// start() must be called from a tap (browsers need a user gesture). Keeps listening until stop().
export function createListener({ lang = 'en-GB', onResult, onState, phrases = [] } = {}) {
  let rec = null, active = false, restartTimer = null, hints = phrases;
  // Newer Chrome can be told which words to expect (contextual biasing), but ONLY when it
  // recognises on the phone itself. With Google's servers (the normal case) setting phrases makes
  // every attempt fail with 'phrases-not-supported' (Fiona's Pixel, 13 Dec). So hints are only
  // given for on-device recognition, and dropped for good after that error.
  let hintsOk = true;
  function applyHints() {
    try {
      if (!rec || !('phrases' in rec) || !window.SpeechRecognitionPhrase) return;
      rec.phrases = hintsOk && rec.processLocally ? hints.map((w) => new window.SpeechRecognitionPhrase(w.toLowerCase(), 5)) : [];
    } catch { /* not supported */ }
  }
  function start() {
    if (!SR) return false;
    active = true;
    rec = new SR();
    rec.lang = lang;
    // One phrase at a time, restarted after each: works on iPhone as well as Android/Chrome.
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    applyHints();
    rec.onstart = () => onState && onState('listening');
    rec.onaudiostart = () => onState && onState('audio');
    rec.onnomatch = () => onState && onState('nomatch');
    rec.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const alts = Array.from(r, (a) => a.transcript);
        onResult && onResult(alts, r.isFinal);
      }
    };
    rec.onerror = (e) => {
      if (e.error === 'phrases-not-supported') { hintsOk = false; applyHints(); return; } // onend restarts without them
      onState && onState('error', e.error);
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture' || e.error === 'language-not-supported') active = false;
    };
    // Browsers stop listening after a pause: start again straight away while the game wants it.
    rec.onend = () => {
      if (!active) { onState && onState('stopped'); return; }
      clearTimeout(restartTimer);
      restartTimer = setTimeout(() => { if (active) try { rec.start(); } catch { /* already started */ } }, 250);
    };
    try { rec.start(); } catch (e) { onState && onState('error', 'start-failed'); return false; }
    return true;
  }
  function stop() {
    active = false;
    clearTimeout(restartTimer);
    try { rec && rec.abort(); } catch { /* ignore */ }
  }
  return { start, stop, get active() { return active; }, setPhrases(p) { hints = p; applyHints(); } };
}

// ---------- Tolerant matching ----------
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
function lev(a, b) {
  const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
// 1 = identical, 0 = nothing alike.
export function similarity(a, b) {
  a = norm(a); b = norm(b);
  if (!a || !b) return 0;
  return 1 - lev(a, b) / Math.max(a.length, b.length);
}
// A rough "how it sounds" spelling, so sound-alikes match (wind / winned / whined, rose / rows, knife / nife).
export function sounds(w) {
  let s = norm(w).replace(/ /g, '');
  const rules = [[/^kn/, 'n'], [/^wr/, 'r'], [/^wh/, 'w'], [/^ps/, 's'], [/ph/g, 'f'], [/ck/g, 'k'], [/q/g, 'k'], [/x/g, 'ks'],
    [/c(?=[eiy])/g, 's'], [/c/g, 'k'], [/dge/g, 'j'], [/eigh?/g, 'a'], [/gh/g, ''], [/z/g, 's'], [/(ee|ea|ie|ey)/g, 'i'], [/(oo|ou|ew|ue)/g, 'u'],
    [/(ai|ay)/g, 'a'], [/(oa|ow)/g, 'o'], [/y$/, 'i'], [/ed$/, 'd'], [/es$/, 's'], [/(.)e$/, '$1'], [/h/g, ''], [/(.)\1+/g, '$1']];
  for (const [a, b] of rules) s = s.replace(a, b);
  return s;
}
// Best of spelling and sound similarity.
export function closeness(heard, word) {
  return Math.max(similarity(heard, word), similarity(sounds(heard), sounds(word)));
}
// Best match of what was heard (all the recogniser's guesses) against the words still to find.
// Looks at each heard word, neighbouring pairs run together ("sea weed" = "seaweed") and the whole phrase,
// by spelling and by sound. Generous, because only the words still on the board can match;
// but if two board words are equally close, it waits for a clearer try. Returns { word, heard, score } or null.
export function bestMatch(alternatives, candidates, { min = 0.7 } = {}) {
  const scores = new Map();
  let heardBy = new Map();
  for (const alt of alternatives) {
    const toks = norm(alt).split(' ').filter(Boolean);
    const pieces = new Set([...toks, toks.join('')]);
    for (let i = 0; i + 1 < toks.length; i++) pieces.add(toks[i] + toks[i + 1]);
    for (const c of candidates) {
      for (const p of pieces) {
        const sc = closeness(p, c);
        if (sc > (scores.get(c) || 0)) { scores.set(c, sc); heardBy.set(c, p); }
      }
    }
  }
  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return null;
  const [word, score] = ranked[0];
  const need = word.length <= 3 ? 0.66 : min;
  if (score < need) return null;
  if (ranked[1] && ranked[1][1] >= score - 0.01 && ranked[1][1] >= need) return null; // too close to call
  return { word, heard: heardBy.get(word), score };
}
