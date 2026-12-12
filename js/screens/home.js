// Home: mascot greeting and one big arrow.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { MASCOT } from '../ui/art.js';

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
        <div class="hero-row">${MASCOT}<div class="bubble">${bubble}</div></div>
      </div>
      <div class="home-main">
        ${first ? '<p class="headline">Let\'s start</p>' : ''}
        <button class="go-btn" id="go" aria-label="Start">${ICONS.next}</button>
        <p class="status" id="status"></p>
      </div>
    </section>`);
  app.root.append(el);
  const status = $(el, '#status');
  $(el, '#go').onclick = async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    if (!(await app.ensureEngine((s) => (status.textContent = s)))) { btn.disabled = false; return; }
    app.startDose(first || !name);
  };
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
