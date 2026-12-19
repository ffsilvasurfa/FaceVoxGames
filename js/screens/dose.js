// Daily flow: placeholder for "a new game" step, and the end-of-session celebration.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { celebration } from '../ui/art.js';

export function newgame(app) {
  const el = h(`
    <section class="screen center">
      ${app.doseTrail()}
      <p class="headline">New game coming soon!</p>
      <div class="tile teal locked big-tile"><span class="tile-icon">✈️</span><span class="lock">🔒</span></div>
      <button class="go-btn small continue-btn" id="go" aria-label="Continue">${ICONS.cont}</button>
    </section>`);
  app.root.append(el);
  $(el, '#go').onclick = () => app.nextDose();
}

export function doseDone(app) {
  const streak = app.store.streak();
  const el = h(`
    <section class="screen center">
      ${celebration('All done for today!')}
      <div class="streak-big"><span class="flame">🔥</span><span class="streak-n">${streak}</span></div>
      <button class="go-btn small" id="go" aria-label="Home">${ICONS.home}</button>
    </section>`);
  app.root.append(el);
  $(el, '#go').onclick = () => app.go('home');
}
