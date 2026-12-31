// Two watching faces (Fiona, 20 Dec): the guide ("Copy me", blue) and your mirror ("You", red), side by side.
// They take turns, like a teacher and a pupil:
//   duo.turn('guide')  The guide faces you and shows the move. Your face turns to watch it and stays still.
//   duo.turn('you')    Your face turns back to you and copies you live. The guide turns to watch your face.
//   duo.turn('both')   Both face forward (before PLAY, and while resting).
// Same Pebble face, made different by colour (blush, name tag and a soft floor), never by shape.
// The turn is animated here; games only set the expressions with duo.guide.set({...}) and duo.you.set({...}).
import { createInkFace, BLUSH_YOU } from './inkfaces.js';

const TURN = 1;        // how far a watching face turns
const EASE_MS = 380;   // how quickly it turns

export function createDuo({ guideLabel = 'Copy me', youLabel = 'You', guideFill, youFill, cls = '' } = {}) {
  const el = document.createElement('div');
  el.className = `duo ${cls}`.trim();
  el.innerHTML = `
    <figure class="duo-side guide"><div class="duo-face"></div><figcaption>${guideLabel}</figcaption></figure>
    <figure class="duo-side you"><div class="duo-face"></div><figcaption>${youLabel}</figcaption></figure>`;
  const [gSlot, ySlot] = el.querySelectorAll('.duo-face');
  const sides = [
    { face: createInkFace('pebble', { label: guideLabel, ...(guideFill ? { fill: guideFill } : {}) }), dir: +1, fig: el.querySelector('.guide') }, // watches screen-right
    { face: createInkFace('pebble', { label: youLabel, blush: BLUSH_YOU, ...(youFill ? { fill: youFill } : {}) }), dir: -1, fig: el.querySelector('.you') }, // watches screen-left
  ];
  gSlot.append(sides[0].face.el);
  ySlot.append(sides[1].face.el);
  for (const s of sides) { s.expr = {}; s.turn = 0; s.goal = 0; }

  let raf = 0, last = 0;
  const draw = (s) => s.face.update({ ...s.expr, turn: s.turn });
  function tick(now) {
    const dt = Math.min(100, now - (last || now));
    last = now;
    let moving = false;
    for (const s of sides) {
      const d = s.goal - s.turn;
      if (Math.abs(d) > 0.002) { s.turn += d * Math.min(1, dt / (EASE_MS / 3)); moving = true; } else s.turn = s.goal;
      draw(s);
    }
    raf = moving ? requestAnimationFrame(tick) : 0;
    if (!raf) last = 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  function turn(who) {
    const g = sides[0], y = sides[1];
    g.goal = who === 'you' ? g.dir * TURN : 0;
    y.goal = who === 'guide' ? y.dir * TURN : 0;
    // Who is 'on' shows in the name tags: the one doing the move is lit, the watcher is quieter.
    g.fig.classList.toggle('on', who === 'guide');
    y.fig.classList.toggle('on', who === 'you');
    g.fig.classList.toggle('watching', who === 'you');
    y.fig.classList.toggle('watching', who === 'guide');
    kick();
  }

  const handle = (s) => ({
    el: s.face.el,
    set(expr = {}) { s.expr = expr; if (!raf) draw(s); },
  });
  turn('both');
  return { el, guide: handle(sides[0]), you: handle(sides[1]), turn, stop: () => cancelAnimationFrame(raf) };
}
