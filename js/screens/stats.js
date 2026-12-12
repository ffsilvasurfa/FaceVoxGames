// Progress overview built from the sessions and calibrations kept on this device.
import { h, $ } from '../ui/dom.js';
import { CONFIG } from '../config.js';

export function stats(app) {
  const s = app.store;
  const sessions = s.sessions();
  const aah = sessions.filter((x) => x.type === 'aah');
  const smile = sessions.filter((x) => x.type === 'smile');
  const days = new Set(sessions.map((x) => new Date(x.date).toLocaleDateString('en-CA'))).size;
  const offset = s.settings().dbOffset ?? CONFIG.audio.defaultDbOffset;
  const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

  // Pair each day's latest voice and face calibration for the history list.
  const byDay = new Map();
  for (const c of s.calibrations()) {
    const k = new Date(c.date).toLocaleDateString('en-CA');
    byDay.set(k, { ...(byDay.get(k) || {}), date: c.date, [c.kind]: c });
  }
  const history = [...byDay.values()].slice(-7).reverse();

  const tile = (v, k) => `<div class="stat"><div class="stat-v">${v}</div><div class="stat-k">${k}</div></div>`;
  const el = h(`
    <section class="screen">
      <h2 class="headline">Your progress</h2>
      <div class="stats">
        ${tile(s.streak(), 'days in a row')}
        ${tile(days, 'days practised')}
        ${tile(sessions.length, 'games played')}
      </div>
      <div class="stats two">
        ${tile(aah.length ? s.best('aah', 'bestHold').toFixed(1) + 's' : '–', 'longest aah')}
        ${tile(smile.length ? smile.reduce((a, x) => a + x.repsReached, 0) : '–', 'smiles held')}
      </div>
      <h3 class="subhead">Calibration history</h3>
      ${history.length ? `<table class="history">
        <thead><tr><th>Day</th><th>Voice</th><th>Smile</th></tr></thead>
        <tbody>${history.map((d) => `<tr><td>${fmtDate(d.date)}</td>
          <td>${d.voice ? '≈ ' + Math.round(d.voice.aahDb + offset) + ' dB' : '–'}</td>
          <td>${d.face ? Math.round(d.face.max * 100) + '%' : '–'}</td></tr>`).join('')}</tbody>
      </table>
      <p class="small muted">Voice is an estimate from your phone's microphone. Smile is the strength the camera measured for your biggest smile.</p>`
      : '<p class="lead">Your calibrations will show here after your first practice.</p>'}
      <button class="btn" id="settings">Settings</button>
    </section>`);
  app.root.append(el);
  $(el, '#settings').onclick = () => app.go('settings');
}
