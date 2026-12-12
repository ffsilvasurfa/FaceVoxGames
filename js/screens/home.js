// Home: welcome (first time) or greeting by name, and one big arrow to start today's practice.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';

export function home(app) {
  const name = app.store.profile().name;
  const first = !app.store.profile().visited;
  const el = h(`
    <section class="screen center home">
      ${first
        ? `<h1 class="title">Welcome to<br>FaceVox Games!</h1>
           <p class="lead">Playful daily exercises for your face and voice</p>
           <p class="headline">Let's start</p>`
        : `<h1 class="title">FaceVox Games</h1>
           <p class="headline">Hi${name ? ' ' + escapeHtml(name) : ''}, let's start</p>`}
      <button class="go-btn" id="go" aria-label="Start">${ICONS.next}</button>
      <p class="status" id="status"></p>
      <p class="small muted">Camera and microphone are used on this device only. Nothing is recorded or uploaded.
        ${app.store.demo ? '<br><strong>Demo mode: nothing is saved.</strong>' : ''}</p>
    </section>`);
  app.root.append(el);
  const status = $(el, '#status');
  $(el, '#go').onclick = async (e) => {
    e.currentTarget.disabled = true;
    if (!(await app.ensureEngine((s) => (status.textContent = s)))) { e.currentTarget.disabled = false; return; }
    app.go(first || !name ? 'name' : 'calibrate', { next: 'games' });
  };
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
