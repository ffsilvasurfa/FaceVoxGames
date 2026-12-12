// First screen: one tap on PLAY grants camera and mic, then everything else can be hands-free.
import { h, $ } from '../ui/dom.js';

export function start(app) {
  const el = h(`
    <section class="screen center">
      <h1 class="title">Face &amp; Voice<br>Practice</h1>
      <p class="lead">Prop your phone up about an arm's length away, facing you.</p>
      <button class="btn huge primary" id="play">PLAY</button>
      <p class="status" id="status"></p>
      <p class="small">Camera and microphone are used on this device only. Nothing is recorded or uploaded.
        ${app.store.demo ? '<br><strong>Demo mode: nothing is saved.</strong>' : ''}</p>
      <p class="small muted">Prototype for testing</p>
    </section>`);
  app.root.append(el);
  const status = $(el, '#status');
  $(el, '#play').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      await app.engine.start((s) => (status.textContent = s));
      app.go('home');
    } catch (err) {
      console.error(err);
      e.target.disabled = false;
      status.textContent = err && err.name === 'NotAllowedError'
        ? 'We need the camera and microphone. Please allow them and tap PLAY again.'
        : 'Something went wrong starting the camera or microphone: ' + (err.message || err);
    }
  });
}
