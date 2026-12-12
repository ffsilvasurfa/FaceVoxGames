// Encouragement that stays fresh: varied wording, no instant repeats,
// and a cooldown so the same kind of message never nags.
const POOLS = {
  inZone: ['Great!', 'Steady!', 'Lovely!', 'Yes!'],
  tooQuiet: ['Louder', 'Bit more'],
  tooLoud: ['Softer', 'Gently'],
  wobble: ['Smooth', 'Steady'],
  attemptGood: ['Well done!', 'Great!', 'Brilliant!'],
  attemptOk: ['Good try!', 'Nice!'],
  smileGo: ['Smile!', 'Big smile!'],
  smileHold: ['Hold…', 'Keep it…'],
  smileNearly: ['Bigger!', 'Wider!'],
  relax: ['Relax', 'Rest'],
  repDone: ['Lovely!', 'Great!', 'Super!'],
  repTimeout: ['Good effort!', 'Nice try!'],
};

export class Feedback {
  constructor(el, cooldownMs = 2500) {
    this.el = el;
    this.cooldownMs = cooldownMs;
    this.lastKind = null;
    this.lastAt = 0;
    this.lastText = {};
  }
  pick(kind) {
    const pool = POOLS[kind] || [kind];
    let choices = pool.filter((t) => t !== this.lastText[kind]);
    if (!choices.length) choices = pool;
    const t = choices[Math.floor(Math.random() * choices.length)];
    this.lastText[kind] = t;
    return t;
  }
  // Live hints: rate-limited. Set force=true for phase changes the user must see.
  say(kind, force = false) {
    const now = performance.now();
    if (!force && (now - this.lastAt < this.cooldownMs || kind === this.lastKind && now - this.lastAt < this.cooldownMs * 2)) return;
    this.lastKind = kind;
    this.lastAt = now;
    this.el.textContent = this.pick(kind);
    this.el.classList.remove('pop');
    void this.el.offsetWidth;
    this.el.classList.add('pop');
  }
  text(t) { this.el.textContent = t; this.lastAt = performance.now(); this.lastKind = null; }
}
