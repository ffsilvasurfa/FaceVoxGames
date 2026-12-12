// Settings for testing and tuning. Not meant for end users in this form.
import { h, $ } from '../ui/dom.js';
import { CONFIG } from '../config.js';

export function settings(app) {
  const s = app.store.settings();
  const val = {
    dbOffset: s.dbOffset ?? CONFIG.audio.defaultDbOffset,
    avatarGain: s.avatarGain ?? CONFIG.smile.defaultAvatarGain,
    targetBoostDb: s.targetBoostDb ?? CONFIG.aah.targetBoostDb,
  };
  const el = h(`
    <section class="screen">
      <header class="bar"><button class="btn" id="back">Back</button></header>
      <h2 class="headline">Settings</h2>
      <label class="setting">Avatar boost <output id="o-gain"></output>
        <input type="range" id="gain" min="1" max="3" step="0.1" value="${val.avatarGain}"></label>
      <label class="setting">Voice target above comfortable level <output id="o-boost"></output>
        <input type="range" id="boost" min="0" max="8" step="1" value="${val.targetBoostDb}"></label>
      <label class="setting">dB estimate offset <output id="o-off"></output>
        <input type="range" id="off" min="60" max="140" step="1" value="${val.dbOffset}">
        <span class="small muted">Browser mic levels are not true dB. To match a sound level meter app, hold the meter
          where your face is, say “aah”, and adjust until the two readings agree. Live estimate: <strong id="live"></strong></span></label>
      <button class="btn danger" id="clear">Delete all my data on this device</button>
      <p class="small muted">${app.store.sessions().length} exercises stored on this device.${app.store.demo ? ' Demo mode: nothing is saved.' : ''}</p>
    </section>`);
  app.root.append(el);
  const bind = (id, out, key, fmt) => {
    const input = $(el, '#' + id), o = $(el, '#' + out);
    const show = () => (o.textContent = fmt(+input.value));
    show();
    input.oninput = () => { show(); app.store.saveSettings({ [key]: +input.value }); };
  };
  bind('gain', 'o-gain', 'avatarGain', (v) => `×${v.toFixed(1)}`);
  bind('boost', 'o-boost', 'targetBoostDb', (v) => `+${v} dB`);
  bind('off', 'o-off', 'dbOffset', (v) => `${v}`);
  $(el, '#back').onclick = () => app.go('home');
  $(el, '#clear').onclick = (e) => {
    if (e.target.dataset.confirm) { app.store.clearAll(); app.go('home'); return; }
    e.target.dataset.confirm = '1';
    e.target.textContent = 'Tap again to delete everything';
  };
  const live = $(el, '#live'), off = $(el, '#off');
  return app.engine.onFrame((f) => { live.textContent = `≈ ${Math.round(f.db + +off.value)} dB`; });
}
