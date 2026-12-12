// First visit only: ask what to call the user. Skippable.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';

export function name(app) {
  const el = h(`
    <section class="screen center">
      <h2 class="headline">What should we call you?</h2>
      <input class="text-input" id="name" type="text" autocomplete="given-name" maxlength="30" placeholder="Your first name"
        value="${(app.store.profile().name || '').replace(/"/g, '&quot;')}">
      <button class="go-btn" id="go" aria-label="Continue">${ICONS.next}</button>
      <button class="btn" id="skip">Skip</button>
    </section>`);
  app.root.append(el);
  const input = $(el, '#name');
  const done = () => {
    app.store.saveProfile({ name: input.value.trim(), visited: true });
    app.go('calibrate', { next: 'games' });
  };
  $(el, '#go').onclick = done;
  input.onkeydown = (e) => { if (e.key === 'Enter') done(); };
  $(el, '#skip').onclick = () => { app.store.saveProfile({ visited: true }); app.go('calibrate', { next: 'games' }); };
}
