// Local-only storage for the prototype. Nothing is sent anywhere.
// Add ?demo to the URL (for the public website) to store nothing at all. The stand-alone web demos
// (demos/) set window.FACEVOX_DEMO before the app loads, which does the same: nothing is saved.
const DEMO = new URLSearchParams(location.search).has('demo') || globalThis.FACEVOX_DEMO === true;
const mem = {};
// Local calendar day (YYYY-MM-DD), so streaks follow the user's own midnight.
const day = (d) => new Date(d).toLocaleDateString('en-CA');

function get(key, fallback) {
  if (DEMO) return key in mem ? mem[key] : fallback;
  try { const v = localStorage.getItem('puk.' + key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function set(key, value) {
  if (DEMO) { mem[key] = value; return; }
  localStorage.setItem('puk.' + key, JSON.stringify(value));
}

export const store = {
  demo: DEMO,
  dose() { return get('dose', null); },
  saveDose(d) { set('dose', d); },
  profile() { return get('profile', {}); },
  saveProfile(p) { set('profile', { ...this.profile(), ...p }); },
  settings() { return get('settings', {}); },
  saveSettings(s) { set('settings', { ...this.settings(), ...s }); },

  // Calibrations are kept as a history, so change in baseline is visible over time.
  lastCalibration(kind) {
    const all = get('calibrations', []).filter((c) => c.kind === kind);
    return all[all.length - 1] || null;
  },
  addCalibration(kind, data) {
    const all = get('calibrations', []);
    all.push({ kind, date: new Date().toISOString(), ...data });
    set('calibrations', all);
  },

  calibrations(kind) { return get('calibrations', []).filter((c) => !kind || c.kind === kind); },
  sessions() { return get('sessions', []); },
  addSession(type, metrics) {
    const all = this.sessions();
    all.push({ type, date: new Date().toISOString(), ...metrics });
    set('sessions', all);
  },
  best(type, field) {
    return this.sessions().filter((s) => s.type === type)
      .reduce((m, s) => Math.max(m, s[field] || 0), 0);
  },

  // Days in a row with at least one exercise, counting today or yesterday as the latest.
  streak() {
    const days = new Set(this.sessions().map((s) => day(s.date)));
    const d = new Date();
    if (!days.has(day(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (days.has(day(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  },
  todayCount() {
    const today = day(new Date());
    return this.sessions().filter((s) => day(s.date) === today).length;
  },

  clearAll() {
    for (const k of ['dose', 'profile', 'settings', 'calibrations', 'sessions']) {
      if (DEMO) delete mem[k]; else localStorage.removeItem('puk.' + k);
    }
  },
};
