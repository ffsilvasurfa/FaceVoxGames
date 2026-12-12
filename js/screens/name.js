// First visit only: ask what to call the user. Skippable.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { MASCOT } from '../ui/art.js';

export function name(app) {
  const el = h(`
    <section class="screen center">
      <div class="hero-row compact">${MASCOT}<div class="bubble">What's your name?</div></div>
      <input class="text-input" id="name" type="text" autocomplete="given-name" maxlength="30" aria-label="Your first name"
        value="${(app.store.profile().name || '').replace(/"/g, '&quot;')}">
      <button class="go-btn" id="go" aria-label="Continue">${ICONS.next}</button>
    </section>`);
  app.root.append(el);
  const input = $(el, '#name');
  const done = () => {
    app.store.saveProfile({ name: input.value.trim(), visited: true });
    app.startDose(false);
  };
  $(el, '#go').onclick = done;
  input.onkeydown = (e) => { if (e.key === 'Enter') done(); };
}
