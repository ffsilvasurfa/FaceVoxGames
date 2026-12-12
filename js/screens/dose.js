// Daily flow: placeholder for "a new game" step, and the end-of-session celebration.
import { h, $ } from '../ui/dom.js';
import { ICONS } from '../ui/icons.js';
import { mascot } from '../ui/art.js';

export function newgame(app) {
  const el = h(`
    <section class="screen center">
      ${app.doseTrail()}
      <div class="hero-row compact">${mascot({ smileL: .4, smileR: .4 })}<div class="bubble">New game coming soon!</div></div>
      <div class="tile teal locked big-tile"><span class="tile-icon">✈️</span><span class="lock">🔒</span></div>
      <button class="go-btn small" id="go" aria-label="Continue">${ICONS.next}</button>
    </section>`);
  app.root.append(el);
  $(el, '#go').onclick = () => app.nextDose();
}

export function doseDone(app) {
  const streak = app.store.streak();
  const el = h(`
    <section class="screen center">
      <div class="cue-emoji">🎉</div>
      <div class="hero-row compact">${mascot({ smileL: 1, smileR: 1 }, 'mascot party')}<div class="bubble">All done for today!</div></div>
      <div class="streak-big"><span class="flame">🔥</span><span class="streak-n">${streak}</span></div>
      <button class="go-btn small" id="go" aria-label="Home">${ICONS.home}</button>
    </section>`);
  app.root.append(el);
  $(el, '#go').onclick = () => app.go('home');
}
