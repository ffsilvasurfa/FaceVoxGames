// Encouragement that stays fresh: varied wording, no instant repeats,
// and a cooldown so the same kind of message never nags.
const POOLS = {
  start: ['Ready when you are', 'Take a comfortable breath', 'Nice and relaxed to begin'],
  inZone: ["That's it", 'Lovely and steady', 'Spot on', 'Keep it there', 'Beautifully held'],
  tooQuiet: ['A little stronger', 'Bit more voice', 'Lift it a touch'],
  tooLoud: ['A little softer, no need to shout', 'Ease off slightly', 'Gentler, you have plenty'],
  wobble: ['Keep it smooth', 'Nice and even', 'Steady does it'],
  attemptGood: ['Well done', 'Great effort', 'That was strong', 'Lovely work'],
  attemptOk: ['Good try', 'Nicely done', "That's the way"],
  smileGo: ['Big smile!', 'Show those cheeks!', 'Biggest smile you can', 'Smile wide!'],
  smileHold: ['Hold it…', 'Keep it up…', 'Nearly there…'],
  smileNearly: ['A bit bigger', 'Push those cheeks up', 'Wider still'],
  relax: ['And relax', 'Rest your face', 'Let it go'],
  repDone: ['Lovely', 'Great smile', 'Brilliant', 'Super'],
  repTimeout: ['Good effort, rest a moment', "That's fine, take a breather"],
  best: ['New personal best!'],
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
