// The Voyage story intro (Fiona's storyboard, 21 Dec), drawn on a canvas in the game's own style:
//  1 the King Cobra coral necklace on display in the Mumbai Museum of Antiquities
//  2 CRASH: the glass breaks and the necklace is gone
//  3 a newspaper spins in: KING COBRA STOLEN!
//  4 Pirate Pike's ship: "STEADY!" and it takes off
//  5 The Mongoose in Mumbai port: the wind fills her sails and she's off
//  6 today's first leg on a little map
// playStory(stage, { to }) resolves when it ends or the skip button is tapped.
import { tone, noise, sfx } from '../ui/sound.js';

const CORAL = '#ff6f61', CORAL_D = '#d9483b', GOLD = '#f4c430';

// The necklace: a coral bead chain curled like a snake, with a cobra-hood main gem.
export function drawNecklace(g, x, y, s, t = 0) {
  g.save(); g.translate(x, y);
  // chain: a loose spiral of beads
  const n = 26;
  for (let i = 0; i < n; i++) {
    const k = i / n, a = Math.PI * 0.75 + k * Math.PI * 2.6;
    const r = s * (0.55 - k * 0.28);
    const bx = Math.cos(a) * r, by = Math.sin(a) * r * 0.75 + s * 0.05;
    g.fillStyle = i % 2 ? CORAL : CORAL_D;
    g.beginPath(); g.arc(bx, by, s * (0.06 - k * 0.02), 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(bx - s * 0.015, by - s * 0.015, s * 0.015, 0, Math.PI * 2); g.fill();
  }
  // cobra hood gem
  const hy = -s * 0.45;
  g.fillStyle = GOLD; g.strokeStyle = '#a77a00'; g.lineWidth = Math.max(1, s * 0.02);
  g.beginPath(); g.moveTo(0, hy - s * 0.3); g.bezierCurveTo(s * 0.32, hy - s * 0.2, s * 0.26, hy + s * 0.2, 0, hy + s * 0.28);
  g.bezierCurveTo(-s * 0.26, hy + s * 0.2, -s * 0.32, hy - s * 0.2, 0, hy - s * 0.3); g.fill(); g.stroke();
  const gem = g.createRadialGradient(-s * 0.04, hy - s * 0.06, s * 0.01, 0, hy, s * 0.17);
  gem.addColorStop(0, '#ffd2cc'); gem.addColorStop(0.5, CORAL); gem.addColorStop(1, CORAL_D);
  g.fillStyle = gem; g.beginPath(); g.ellipse(0, hy, s * 0.13, s * 0.18, 0, 0, Math.PI * 2); g.fill();
  // eyes and a little tongue
  g.fillStyle = '#17242c'; g.beginPath(); g.arc(-s * 0.06, hy - s * 0.12, s * 0.022, 0, Math.PI * 2); g.arc(s * 0.06, hy - s * 0.12, s * 0.022, 0, Math.PI * 2); g.fill();
  g.strokeStyle = CORAL_D; g.lineWidth = Math.max(1, s * 0.015);
  g.beginPath(); g.moveTo(0, hy + s * 0.28); g.lineTo(0, hy + s * 0.36); g.lineTo(-s * 0.03, hy + s * 0.4); g.moveTo(0, hy + s * 0.36); g.lineTo(s * 0.03, hy + s * 0.4); g.stroke();
  // sparkle
  const tw = 0.5 + 0.5 * Math.sin(t * 4);
  g.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * tw})`;
  star(g, s * 0.12, hy - s * 0.22, s * 0.07 * (0.6 + 0.4 * tw));
  g.restore();
}
function star(g, x, y, r) {
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.3 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}

// Ships, side view (the game itself shows them from behind).
function drawShip(g, x, y, s, { pirate = false, fill = 1, name = '' } = {}) {
  g.save(); g.translate(x, y);
  g.fillStyle = pirate ? '#4a2e16' : '#ffffff';
  g.beginPath(); g.moveTo(-s * 0.5, -s * 0.12); g.lineTo(s * 0.5, -s * 0.12); g.lineTo(s * 0.36, s * 0.06); g.lineTo(-s * 0.4, s * 0.06); g.closePath(); g.fill();
  g.fillStyle = pirate ? '#24160a' : '#e94b4b'; g.fillRect(-s * 0.48, -s * 0.12, s * 0.97, s * 0.04);
  if (name) { g.fillStyle = '#1f4fbf'; g.font = `700 ${Math.round(s * 0.075)}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 0, -s * 0.03); }
  g.strokeStyle = pirate ? '#24160a' : '#7a5230'; g.lineWidth = Math.max(2, s * 0.025);
  g.beginPath(); g.moveTo(0, -s * 0.12); g.lineTo(0, -s * 0.95); g.stroke();
  const belly = s * (0.04 + 0.2 * fill);
  g.fillStyle = pirate ? '#1e2328' : '#fff'; g.strokeStyle = pirate ? '#000' : '#b8c8d8'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(s * 0.03, -s * 0.9); g.quadraticCurveTo(s * 0.03 + belly * 2, -s * 0.55, s * 0.38, -s * 0.18); g.lineTo(s * 0.03, -s * 0.18); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(-s * 0.03, -s * 0.85); g.quadraticCurveTo(-s * 0.03 - belly * 1.2, -s * 0.55, -s * 0.3, -s * 0.2); g.lineTo(-s * 0.03, -s * 0.2); g.closePath(); g.fill(); g.stroke();
  if (pirate) {
    g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 0.16, -s * 0.52, s * 0.06, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, s * 0.018);
    g.beginPath(); g.moveTo(s * 0.08, -s * 0.4); g.lineTo(s * 0.25, -s * 0.36); g.moveTo(s * 0.25, -s * 0.42); g.lineTo(s * 0.08, -s * 0.34); g.stroke();
    g.fillStyle = '#17242c'; g.beginPath(); g.moveTo(0, -s * 0.95); g.lineTo(s * 0.15, -s * 0.91); g.lineTo(0, -s * 0.87); g.fill();
  } else {
    g.fillStyle = '#ffd54a'; g.beginPath(); g.moveTo(0, -s * 0.95); g.lineTo(s * 0.15, -s * 0.92); g.lineTo(0, -s * 0.89); g.fill();
  }
  g.restore();
}
function sea(g, W, H, top, t) {
  const sg = g.createLinearGradient(0, top, 0, H); sg.addColorStop(0, '#5bbcef'); sg.addColorStop(1, '#1f7fc8');
  g.fillStyle = sg; g.fillRect(0, top, W, H - top);
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.lineCap = 'round';
  for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) {
    const x = ((c + (r % 2) * 0.5) / 5.5) * W + Math.sin(t + r) * 6, y = top + 14 + r * (H - top) / 6.5, w = 10 + r * 2;
    g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w / 2, y - w * 0.35, x, y); g.quadraticCurveTo(x + w / 2, y - w * 0.35, x + w, y); g.stroke();
  }
}
function sky(g, W, top) {
  const s = g.createLinearGradient(0, 0, 0, top); s.addColorStop(0, '#7cc8ff'); s.addColorStop(1, '#dff3ff');
  g.fillStyle = s; g.fillRect(0, 0, W, top);
}
// Mumbai waterfront: a big arched gateway and a few buildings, as soft silhouettes.
function skyline(g, W, top) {
  g.fillStyle = '#c9b7a0';
  g.fillRect(W * 0.05, top - 40, W * 0.12, 40); g.fillRect(W * 0.62, top - 55, W * 0.1, 55); g.fillRect(W * 0.76, top - 30, W * 0.2, 30);
  const x = W * 0.22, w = W * 0.34, h = 70;
  g.fillStyle = '#e3c99a'; g.fillRect(x, top - h, w, h);
  g.fillStyle = '#d4b27c'; [0.1, 0.9].forEach((k) => { g.beginPath(); g.arc(x + w * k, top - h - 2, 9, 0, Math.PI * 2); g.fill(); g.fillRect(x + w * k - 6, top - h - 18, 12, 18); });
  g.fillStyle = '#7fb8d8'; g.beginPath(); g.moveTo(x + w * 0.36, top); g.lineTo(x + w * 0.36, top - h * 0.55); g.arc(x + w * 0.5, top - h * 0.55, w * 0.14, Math.PI, 0); g.lineTo(x + w * 0.64, top); g.fill();
}
function caption(g, W, H, text, alpha = 1) {
  if (!text) return;
  g.save(); g.globalAlpha = alpha;
  const fs = Math.round(Math.min(W * 0.07, 30));
  g.font = `700 ${fs}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const lines = wrap(g, text, W * 0.86), lh = fs * 1.2, y0 = H - Math.max(28, H * 0.06) - lines.length * lh;
  g.fillStyle = 'rgba(255,255,255,.92)';
  g.beginPath(); g.roundRect(W * 0.05, y0 - 8, W * 0.9, lines.length * lh + 16, 18); g.fill();
  g.fillStyle = '#17242c';
  lines.forEach((l, i) => g.fillText(l, W / 2, y0 + lh * (i + 0.5)));
  g.restore();
}
function wrap(g, text, maxW) {
  const out = []; let line = '';
  for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}

export function playStory(stage, { from = 'Mumbai', fromFlag = '🇮🇳', to = 'Dar es Salaam', toFlag = '🇹🇿' } = {}) {
  return new Promise((resolve) => {
    const wrapEl = document.createElement('div');
    wrapEl.className = 'vy-story';
    wrapEl.innerHTML = '<canvas></canvas><button class="vy-skip" aria-label="Skip the story">Skip ⏭</button>';
    document.body.append(wrapEl); // on top of everything (not inside the game stage, whose canvas rules would squash it)
    const cv = wrapEl.querySelector('canvas'), g = cv.getContext('2d');
    let W = 300, H = 400, dpr = 1, done = false, t0 = performance.now(), crashed = false, steadyed = false, whooshed = false, filled = false;
    const r = wrapEl.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1); W = r.width || 300; H = r.height || 400;
    cv.width = W * dpr; cv.height = H * dpr;
    const shards = Array.from({ length: 16 }, (_, i) => ({ a: (i / 16) * Math.PI * 2 + Math.random() * 0.3, v: 120 + Math.random() * 160, r: Math.random() * 6, s: 6 + Math.random() * 10 }));
    const finish = () => { if (done) return; done = true; wrapEl.remove(); resolve(); };
    wrapEl.querySelector('.vy-skip').onclick = finish;
    const END = 27;
    function frame(now) {
      if (done) return;
      if (!stage.isConnected) return finish();
      const t = (now - t0) / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const fade = (a, b) => Math.min(1, Math.max(0, (t - a) / 0.5), Math.max(0, (b - t) / 0.5));
      if (t < 8.5) museum(t, fade(0, 8.5));
      else if (t < 12.5) paper(t - 8.5, fade(8.5, 12.5));
      else if (t < 17.5) pirates(t - 12.5, fade(12.5, 17.5));
      else if (t < 23) mongoose(t - 17.5, fade(17.5, 23));
      else mapCard(t - 23, fade(23, END + 1));
      if (t > END) return finish();
      requestAnimationFrame(frame);
    }
    function museum(t, a) {
      const shake = t > 5 && t < 5.6 ? (Math.random() - 0.5) * 14 : 0;
      g.save(); g.translate(shake, shake * 0.6);
      g.fillStyle = '#f1e2c6'; g.fillRect(-20, -20, W + 40, H + 40);
      g.fillStyle = '#c9a77a'; g.fillRect(-20, H * 0.72, W + 40, H);
      g.fillStyle = '#e6cfa6'; g.fillRect(W * 0.04, H * 0.12, W * 0.1, H * 0.6); g.fillRect(W * 0.86, H * 0.12, W * 0.1, H * 0.6);
      // banner
      g.fillStyle = '#8a2c2c'; g.beginPath(); g.roundRect(W * 0.12, H * 0.11, W * 0.76, H * 0.1, 10); g.fill();
      g.fillStyle = '#ffe6a6'; g.font = `700 ${Math.round(W * 0.045)}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('MUMBAI MUSEUM', W / 2, H * 0.14); g.font = `600 ${Math.round(W * 0.032)}px Fredoka, sans-serif`; g.fillText('OF ANTIQUITIES', W / 2, H * 0.183);
      // spotlight
      const sp = g.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.45, W * 0.45);
      sp.addColorStop(0, 'rgba(255,248,220,.9)'); sp.addColorStop(1, 'rgba(255,248,220,0)');
      g.fillStyle = sp; g.fillRect(0, 0, W, H);
      // pedestal and case
      const cx = W / 2, cy = H * 0.46, cw = W * 0.66, ch = H * 0.22;
      g.fillStyle = '#7a4f2a'; g.fillRect(cx - cw * 0.45, cy + ch / 2, cw * 0.9, H * 0.2);
      g.fillStyle = '#5e3a1c'; g.fillRect(cx - cw * 0.55, cy + ch / 2, cw * 1.1, 12);
      g.fillStyle = '#8b2240'; g.fillRect(cx - cw / 2, cy + ch / 2 - 14, cw, 14);
      if (t < 5) drawNecklace(g, cx, cy + ch * 0.12, cw * 0.4, t);
      else if (t < 5.8) { const k = (t - 5) / 0.8; g.globalAlpha = 1 - k; drawNecklace(g, cx + k * W * 0.6, cy - k * H * 0.4, cw * 0.42, t); g.globalAlpha = 1; }
      if (t < 5) { g.fillStyle = 'rgba(200,235,255,.28)'; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.beginPath(); g.rect(cx - cw / 2, cy - ch / 2, cw, ch); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(cx - cw * 0.35, cy - ch * 0.4); g.lineTo(cx - cw * 0.2, cy - ch * 0.1); g.stroke(); }
      else {
        // broken glass flying out
        const k = Math.min(1.5, t - 5);
        g.fillStyle = 'rgba(200,235,255,.7)'; g.strokeStyle = '#fff'; g.lineWidth = 1.5;
        for (const s of shards) { const x = cx + Math.cos(s.a) * s.v * k, y = cy + Math.sin(s.a) * s.v * k + 160 * k * k; g.save(); g.translate(x, y); g.rotate(s.r + k * 6); g.beginPath(); g.moveTo(0, -s.s); g.lineTo(s.s * 0.7, s.s * 0.5); g.lineTo(-s.s * 0.6, s.s * 0.4); g.closePath(); g.fill(); g.stroke(); g.restore(); }
        g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - cw / 2, cy + ch / 2); g.lineTo(cx - cw / 2, cy + ch * 0.2); g.lineTo(cx - cw * 0.35, cy + ch * 0.35); g.moveTo(cx + cw / 2, cy + ch / 2); g.lineTo(cx + cw / 2, cy); g.lineTo(cx + cw * 0.3, cy + ch * 0.3); g.stroke();
      }
      if (t > 5 && t < 5.25) { g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(-20, -20, W + 40, H + 40); }
      if (t > 5 && t < 7.5) {
        const k = Math.min(1, (t - 5) / 0.25);
        g.save(); g.translate(W / 2, H * 0.3); g.rotate(-0.12); g.scale(k * 1.1, k * 1.1);
        g.font = `900 ${Math.round(W * 0.16)}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 10; g.strokeStyle = '#17242c'; g.strokeText('CRASH!', 0, 0); g.fillStyle = '#ffd54a'; g.fillText('CRASH!', 0, 0);
        g.restore();
      }
      g.restore();
      if (t > 5 && !crashed) { crashed = true; noise({ dur: 0.6, from: 6000, to: 1500, vol: 0.25, q: 0.5 }); tone({ freq: 90, to: 40, dur: 0.4, type: 'triangle', vol: 0.4 }); for (let i = 0; i < 6; i++) tone({ freq: 2400 + Math.random() * 2400, dur: 0.08, vol: 0.06, delay: 0.1 + i * 0.07 }); }
      caption(g, W, H, t < 5 ? 'The King Cobra coral necklace…' : t > 6 ? '…is gone!' : '', a);
    }
    function paper(t, a) {
      g.fillStyle = '#2b3a4a'; g.fillRect(0, 0, W, H);
      const k = Math.min(1, t / 1.2), ang = (1 - k) * Math.PI * 4, sc = 0.2 + 0.8 * k;
      g.save(); g.translate(W / 2, H * 0.44); g.rotate(ang); g.scale(sc, sc);
      const pw = W * 0.82, ph = H * 0.58;
      g.fillStyle = '#f7f3e8'; g.fillRect(-pw / 2, -ph / 2, pw, ph);
      g.fillStyle = '#17242c'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `700 ${Math.round(pw * 0.06)}px Georgia, serif`; g.fillText('The Mumbai Times', 0, -ph * 0.42);
      g.fillRect(-pw * 0.44, -ph * 0.36, pw * 0.88, 2);
      g.font = `900 ${Math.round(pw * 0.11)}px Fredoka, sans-serif`; g.fillText('KING COBRA', 0, -ph * 0.25); g.fillText('STOLEN!', 0, -ph * 0.11);
      g.fillStyle = '#e7e1d0'; g.fillRect(-pw * 0.4, -ph * 0.02, pw * 0.42, ph * 0.42);
      drawNecklace(g, -pw * 0.19, ph * 0.22, pw * 0.16, 0);
      g.fillStyle = '#c2bba6'; for (let i = 0; i < 7; i++) g.fillRect(pw * 0.06, -ph * 0.01 + i * ph * 0.06, pw * 0.34, ph * 0.025);
      g.restore();
      if (t > 1.2 && t < 1.3 && !whooshed) { whooshed = true; sfx.whoosh(); }
      caption(g, W, H, t > 1.4 ? 'Who stole it?' : '', a);
    }
    function pirates(t, a) {
      const top = H * 0.42; sky(g, W, top); sea(g, W, H, top, t);
      const go = Math.max(0, t - 2.2);
      const x = W * 0.58 - go * go * W * 0.18, s = W * 0.75;
      drawShip(g, x, top + H * 0.16 + Math.sin(t * 2) * 3, s, { pirate: true, fill: go > 0 ? 1 : 0.3 });
      if (t > 0.8 && t < 2.8) {
        g.save(); const bx = x - s * 0.1, by = top - H * 0.2;
        g.fillStyle = '#fff'; g.strokeStyle = '#17242c'; g.lineWidth = 3;
        g.beginPath(); g.roundRect(bx - W * 0.22, by - 30, W * 0.44, 60, 20); g.fill(); g.stroke();
        g.beginPath(); g.moveTo(bx + 10, by + 30); g.lineTo(bx + 30, by + 55); g.lineTo(bx + 30, by + 28); g.fill();
        g.font = `900 ${Math.round(W * 0.09)}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#c0272d'; g.fillText('STEADY!', bx, by);
        g.restore();
        if (!steadyed) { steadyed = true; tone({ freq: 200, to: 140, dur: 0.35, type: 'sawtooth', vol: 0.08 }); tone({ freq: 150, to: 110, dur: 0.4, type: 'sawtooth', vol: 0.08, delay: 0.3 }); }
      }
      if (go > 0 && go < 0.1) sfx.whoosh();
      caption(g, W, H, t < 2.6 ? 'Pirate Pike and her shifty crew…' : '…are after it too!', a);
    }
    function mongoose(t, a) {
      const top = H * 0.45; sky(g, W, top); skyline(g, W, top); sea(g, W, H, top, t);
      // jetty
      g.fillStyle = '#8c5a2b'; g.fillRect(0, top + H * 0.2, W * 0.35, 10); for (let i = 0; i < 4; i++) g.fillRect(W * 0.04 + i * W * 0.09, top + H * 0.2, 7, 40);
      const fill = Math.min(1, Math.max(0, (t - 1.5) / 1));
      if (fill > 0 && !filled) { filled = true; noise({ dur: 1.2, from: 300, to: 2000, vol: 0.12, q: 0.6 }); }
      const go = Math.max(0, t - 2.6), s = W * 0.8;
      drawShip(g, W * 0.52 + go * go * W * 0.09, top + H * 0.24 + Math.sin(t * 2) * 3, s, { fill, name: 'THE MONGOOSE' });
      // wind lines
      if (fill > 0) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const y = top - H * 0.25 + i * 22, x0 = ((t * 260 + i * 90) % (W + 100)) - 100; g.beginPath(); g.moveTo(x0, y); g.quadraticCurveTo(x0 + 30, y - 10, x0 + 60, y); g.stroke(); } }
      caption(g, W, H, t < 2.6 ? 'Your ship, The Mongoose, is ready…' : 'Follow the thief round the world!', a);
    }
    function mapCard(t, a) {
      g.fillStyle = '#4ab8ef'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#f7f1dc'; g.beginPath(); g.roundRect(W * 0.08, H * 0.14, W * 0.84, H * 0.5, 24); g.fill();
      g.font = `${Math.round(W * 0.14)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(fromFlag, W * 0.25, H * 0.32); g.fillText(toFlag, W * 0.75, H * 0.32);
      g.strokeStyle = '#e94b4b'; g.lineWidth = 4; g.setLineDash([10, 8]);
      const k = Math.min(1, t / 1.5);
      g.beginPath(); g.moveTo(W * 0.32, H * 0.32); g.quadraticCurveTo(W * 0.5, H * 0.18, W * 0.32 + (W * 0.36) * k, H * 0.32 - Math.sin(k * Math.PI) * H * 0.07); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#17242c';
      const name = (txt, x) => { let fs = Math.round(W * 0.055); g.font = `700 ${fs}px Fredoka, sans-serif`; while (g.measureText(txt).width > W * 0.38 && fs > 10) { fs--; g.font = `700 ${fs}px Fredoka, sans-serif`; } g.fillText(txt, x, H * 0.43); };
      name(from, W * 0.29); name(to, W * 0.71);
      g.font = `700 ${Math.round(W * 0.06)}px Fredoka, sans-serif`; g.fillText('Leave port today!', W / 2, H * 0.56);
      caption(g, W, H, 'Steer The Mongoose with your voice', a);
    }
    requestAnimationFrame(frame);
  });
}

// ---------- the finale in Rio (Fiona, 21 Dec) ----------
// A sneaky Cobra Baddy is in love with the cobra-shaped necklace. When The Mongoose arrives, it
// slithers away into the bush and leaves the necklace on the sand; Pirate Pike's crew arrive too late,
// shouting and shaking their fists.
const SNAKE = '#3f9e48', SNAKE_D = '#2a7333', BELLY = '#f2d36b';
function drawCobra(g, x, y, s, t, { mode = 'coil', alarm = false } = {}) {
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  let hx, hy;
  if (mode === 'coil') {
    // coiled body on the sand
    g.strokeStyle = SNAKE_D; g.lineWidth = s * 0.2;
    g.beginPath(); g.ellipse(x, y, s * 0.55, s * 0.16, 0, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = SNAKE; g.lineWidth = s * 0.16;
    g.beginPath(); g.ellipse(x, y, s * 0.55, s * 0.16, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.ellipse(x + s * 0.05, y - s * 0.1, s * 0.36, s * 0.1, 0, 0, Math.PI * 2); g.stroke();
    // neck rising, swaying a little
    hx = x + Math.sin(t * 1.5) * s * 0.08; hy = y - s * 0.9 - (alarm ? s * 0.12 : 0);
    g.strokeStyle = SNAKE; g.lineWidth = s * 0.15;
    g.beginPath(); g.moveTo(x + s * 0.3, y - s * 0.1); g.quadraticCurveTo(x + s * 0.35, y - s * 0.55, hx, hy + s * 0.2); g.stroke();
    g.strokeStyle = BELLY; g.lineWidth = s * 0.05;
    g.beginPath(); g.moveTo(x + s * 0.27, y - s * 0.12); g.quadraticCurveTo(x + s * 0.3, y - s * 0.55, hx - s * 0.02, hy + s * 0.22); g.stroke();
  } else {
    // slithering: an S-wave, head in front
    const len = s * 1.6;
    g.strokeStyle = SNAKE; g.lineWidth = s * 0.14;
    g.beginPath();
    for (let i = 0; i <= 30; i++) { const k = i / 30, px = x - len + k * len, py = y + Math.sin(k * 9 - t * 14) * s * 0.1 * (0.3 + k * 0.7); i ? g.lineTo(px, py) : g.moveTo(px, py); }
    g.stroke();
    hx = x + s * 0.12; hy = y - s * 0.1;
  }
  // hood and head
  g.fillStyle = SNAKE; g.beginPath(); g.ellipse(hx, hy, s * (mode === 'coil' ? 0.3 : 0.16), s * (mode === 'coil' ? 0.32 : 0.14), 0, 0, Math.PI * 2); g.fill();
  if (mode === 'coil') { g.fillStyle = BELLY; g.beginPath(); g.ellipse(hx, hy + s * 0.05, s * 0.14, s * 0.2, 0, 0, Math.PI * 2); g.fill(); }
  const hs = mode === 'coil' ? s : s * 0.6;
  g.fillStyle = SNAKE_D; g.beginPath(); g.ellipse(hx, hy - hs * 0.12, hs * 0.16, hs * 0.13, 0, 0, Math.PI * 2); g.fill();
  // eyes: dreamy half-closed while it gazes at the necklace, wide open when startled
  g.fillStyle = '#fff';
  [-1, 1].forEach((d) => {
    g.beginPath(); g.arc(hx + d * hs * 0.07, hy - hs * 0.16, hs * 0.045, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#17242c'; g.beginPath(); g.arc(hx + d * hs * 0.07, hy - hs * 0.16, hs * 0.022, 0, Math.PI * 2); g.fill(); g.fillStyle = '#fff';
    if (!alarm && mode === 'coil') { g.fillStyle = SNAKE_D; g.fillRect(hx + d * hs * 0.07 - hs * 0.05, hy - hs * 0.215, hs * 0.1, hs * 0.04); g.fillStyle = '#fff'; }
  });
  // flicking tongue
  if (Math.sin(t * 6) > 0.3) { g.strokeStyle = '#d32f2f'; g.lineWidth = Math.max(1.5, hs * 0.02); g.beginPath(); g.moveTo(hx, hy - hs * 0.02); g.lineTo(hx, hy + hs * 0.06); g.lineTo(hx - hs * 0.03, hy + hs * 0.1); g.moveTo(hx, hy + hs * 0.06); g.lineTo(hx + hs * 0.03, hy + hs * 0.1); g.stroke(); }
  if (alarm) { g.fillStyle = '#d32f2f'; g.font = `900 ${Math.round(hs * 0.4)}px Fredoka, sans-serif`; g.textAlign = 'center'; g.fillText('!', hx + hs * 0.3, hy - hs * 0.35); }
  g.restore();
}
function rioBay(g, W, H, top) {
  sky(g, W, top);
  // the famous sugarloaf-shaped peaks over the bay
  g.fillStyle = '#6f9e7a';
  g.beginPath(); g.moveTo(W * 0.46, top); g.bezierCurveTo(W * 0.47, top - H * 0.3, W * 0.66, top - H * 0.3, W * 0.68, top); g.fill();
  g.fillStyle = '#88b08f';
  g.beginPath(); g.moveTo(W * 0.64, top); g.bezierCurveTo(W * 0.66, top - H * 0.17, W * 0.88, top - H * 0.17, W * 0.94, top); g.fill();
  g.fillStyle = '#a9c9a0'; g.beginPath(); g.moveTo(0, top); g.bezierCurveTo(W * 0.1, top - H * 0.12, W * 0.3, top - H * 0.08, W * 0.45, top); g.fill();
}
function bush(g, x, y, s, shake = 0) {
  g.save(); g.translate(x + shake, y);
  [[-0.3, 0, 0.35], [0.1, -0.15, 0.42], [0.45, 0.02, 0.33], [0.05, 0.12, 0.38]].forEach(([dx, dy, r], i) => {
    g.fillStyle = i % 2 ? '#2f8f3c' : '#3fae4c'; g.beginPath(); g.arc(dx * s, dy * s, r * s, 0, Math.PI * 2); g.fill();
  });
  g.restore();
}
export function playFinale(stage) {
  return new Promise((resolve) => {
    const wrapEl = document.createElement('div');
    wrapEl.className = 'vy-story';
    wrapEl.innerHTML = '<canvas></canvas><button class="vy-skip" aria-label="Skip">Skip ⏭</button>';
    document.body.append(wrapEl); // on top of everything (not inside the game stage, whose canvas rules would squash it)
    const cv = wrapEl.querySelector('canvas'), g = cv.getContext('2d');
    const r = wrapEl.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), W = r.width || 300, H = r.height || 400;
    cv.width = W * dpr; cv.height = H * dpr;
    let done = false, alarmed = false, shouted = false, cheered = false;
    const t0 = performance.now(), END = 16;
    const finish = () => { if (done) return; done = true; wrapEl.remove(); resolve(); };
    wrapEl.querySelector('.vy-skip').onclick = finish;
    function frame(now) {
      if (done) return;
      if (!stage.isConnected) return finish();
      const t = (now - t0) / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const top = H * 0.42;
      rioBay(g, W, H, top);
      sea(g, W, H, top, t);
      // beach on the right, with the bush at the far end
      g.fillStyle = '#f3dc9b'; g.beginPath(); g.moveTo(W * 0.38, H); g.quadraticCurveTo(W * 0.5, top + H * 0.2, W, top + H * 0.12); g.lineTo(W, H); g.fill();
      const sy = top + H * 0.34, s = W * 0.38;
      const rustle = t > 9 && t < 11 ? Math.sin(t * 40) * 4 : 0;
      // pirates arrive late, behind
      if (t > 8.5) {
        const px = -W * 0.2 + Math.min(1, (t - 8.5) / 2.5) * W * 0.34;
        drawShip(g, px, top + H * 0.035, W * 0.28, { pirate: true, fill: 0.8 });
        if (t > 11) {
          if (!shouted) { shouted = true; tone({ freq: 180, to: 120, dur: 0.4, type: 'sawtooth', vol: 0.08 }); tone({ freq: 160, to: 100, dur: 0.5, type: 'sawtooth', vol: 0.08, delay: 0.35 }); }
          g.font = `${Math.round(W * 0.07)}px sans-serif`; g.textAlign = 'center';
          for (let i = 0; i < 3; i++) g.fillText('✊', px - W * 0.08 + i * W * 0.08, top - H * 0.13 + Math.sin(t * 18 + i * 2) * 5);
          g.font = `900 ${Math.round(W * 0.06)}px Fredoka, sans-serif`; g.fillStyle = '#c0272d';
          g.fillText('Arrr!', px - W * 0.04, top - H * 0.24); g.fillText('Blast!', px + W * 0.14, top - H * 0.2);
        }
      }
      // The Mongoose sails in
      const mx = -W * 0.3 + Math.min(1, Math.max(0, (t - 3.5) / 3)) * W * 0.66;
      drawShip(g, mx, top + H * 0.26 + Math.sin(t * 2) * 3, W * 0.56, { fill: t < 6.5 ? 1 : 0.4, name: 'THE MONGOOSE' });
      // the necklace: worn by the cobra, then dropped on the sand
      const nx = W * 0.66, ny = sy + s * 0.05;
      if (t < 6.5) {
        drawCobra(g, W * 0.68, sy, s, t);
        drawNecklace(g, W * 0.7, sy - s * 0.25, s * 0.42, t);
        // little hearts float up: it loves the necklace
        g.fillStyle = '#ff5c8a'; g.font = `${Math.round(s * 0.22)}px sans-serif`; g.textAlign = 'center';
        for (let i = 0; i < 3; i++) { const k = ((t * 0.5 + i / 3) % 1); g.globalAlpha = 1 - k; g.fillText('♥', W * 0.6 + i * s * 0.25, sy - s * 1.1 - k * s * 0.6); }
        g.globalAlpha = 1;
      } else {
        const glow = t > 12 ? Math.min(1, (t - 12) / 1.5) : 0;
        drawNecklace(g, nx + (W * 0.5 - nx) * glow, ny - (ny - H * 0.48) * glow, s * (0.42 + glow * 0.6), t);
        if (t < 7.2) drawCobra(g, W * 0.68, sy, s, t, { alarm: true });
        else if (t < 10) { if (!alarmed) { alarmed = true; noise({ dur: 1.2, from: 3000, to: 6000, vol: 0.05, q: 2 }); } drawCobra(g, W * 0.7 + (t - 7.2) * W * 0.12, sy - s * 0.1, s, t, { mode: 'slither' }); }
      }
      bush(g, W * 0.98, sy - s * 0.05, s * 0.75, rustle);
      const cap = t < 3.5 ? 'A sneaky Cobra Baddy loves the necklace…' : t < 6.5 ? 'The Mongoose arrives!' : t < 10.5 ? '…and the Cobra Baddy slithers away!' : t < 13 ? 'Pirate Pike is too late!' : 'You found the King Cobra necklace!';
      caption(g, W, H, cap, 1);
      if (t > 12 && !cheered) { cheered = true; sfx.levelUp(); }
      if (t > END) return finish();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  });
}
