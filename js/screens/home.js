// Home: mascot greeting and one big arrow.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { CONFIG } from '../config.js';
import { createInkFace } from '../ui/inkfaces.js';

export function home(app) {
  const name = app.store.profile().name;
  const first = !app.store.profile().visited;
  const bubble = first
    ? 'Welcome to FaceVox Games!<br><span>Playful daily exercises for your face and voice</span>'
    : `Hi${name ? ' ' + escapeHtml(name) : ''}, let's start`;
  const el = h(`
    <section class="screen home">
      <div class="hero">
        <h1 class="brand">FaceVox Games</h1>
        <div class="hero-row"><div id="mascot"></div><div class="bubble">${bubble}</div></div>
      </div>
      <div class="home-main">
        ${first ? '<p class="headline">Let\'s start</p>' : ''}
        <button class="go-btn" id="go" aria-label="Start">${ICONS.next}</button>
        <p class="status" id="status"></p>
        <div class="home-extras"><span id="music-slot"></span><a class="help-link" href="${CONFIG.helpUrl}" target="_blank" rel="noopener">FaceVox Web Help</a></div>
      </div>
    </section>`);
  app.root.append(el);
  // The mascot says hello: a big smile, glancing at you and then at its speech bubble.
  const m = createInkFace('pebble', { label: 'FaceVox guide' });
  m.el.classList.add('mascot', 'hello');
  $(el, '#mascot').replaceWith(m.el);
  let alive = true;
  const t0 = performance.now();
  (function loop(now) {
    if (!alive) return;
    const t = (now - t0) / 1000;
    const smile = Math.min(1, t / 0.6) * (0.75 + 0.2 * Math.sin(t * 1.3));
    const lookBubble = (t % 6) > 3.5;
    m.update({ smileL: smile, smileR: smile, look: lookBubble ? { x: 0.9, y: -0.1 } : { x: 0, y: 0.2 } });
    requestAnimationFrame(loop);
  })(t0);
  const status = $(el, '#status');
  $(el, '#go').onclick = async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    if (!(await app.ensureEngine((s) => (status.textContent = s)))) { btn.disabled = false; return; }
    app.startDose(first || !name);
  };
  return () => { alive = false; };
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
