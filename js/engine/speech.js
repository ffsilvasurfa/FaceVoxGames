// Speech-to-text using the browser's built-in speech recognition (Web Speech API).
// Reusable: Word Search uses it to hear the word you found; Crowd singing can use it to
// compare what you sang with the lyrics.
// PRIVACY NOTE: in most browsers (Chrome, Safari) the recognition is done by Google's or
// Apple's servers, so what is said leaves the phone. Everything else in the app stays local.
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const speechSupported = () => !!SR;

// createListener({ onResult(alternatives[], isFinal), onState(state, detail) })
// start() must be called from a tap (browsers need a user gesture). Keeps listening until stop().
export function createListener({ lang = 'en-GB', onResult, onState } = {}) {
  let rec = null, active = false, restartTimer = null;
  function start() {
    if (!SR) return false;
    active = true;
    rec = new SR();
    rec.lang = lang;
    // One phrase at a time, restarted after each: works on iPhone as well as Android/Chrome.
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 5;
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
  return { start, stop, get active() { return active; } };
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
// Best match of what was heard (several guesses) against the words still to find.
// Looks at each heard word, neighbouring pairs run together ("sun flower" = "sunflower") and the whole phrase.
// Short words need to be closer. Returns { word, heard, score } or null.
export function bestMatch(alternatives, candidates, { min = 0.75 } = {}) {
  let best = null;
  for (const alt of alternatives) {
    const toks = norm(alt).split(' ').filter(Boolean);
    const pieces = new Set([...toks, toks.join('')]);
    for (let i = 0; i + 1 < toks.length; i++) pieces.add(toks[i] + toks[i + 1]);
    for (const c of candidates) {
      const need = c.length <= 3 ? 0.99 : c.length <= 4 ? 0.74 : min;
      for (const p of pieces) {
        const sc = similarity(p, c);
        if (sc >= need && (!best || sc > best.score)) best = { word: c, heard: p, score: sc };
      }
    }
  }
  return best;
}
