// Screenshots of the stand-alone web demos (demos/), for the FaceVox website.
//
//   node tools/demos/screenshots.mjs [out-folder]      (default: screenshots/)
//
// Needs Playwright with Chromium. No camera, microphone or face tracking is used: the script
// plays the part of the player by setting the smile and voice levels directly, and the camera
// picture is a plain drawn silhouette (so no real person appears as "you").
// Phone-sized pictures (412 x 915 CSS px) at 2x, so they stay sharp on the website.
import { createServer } from 'http';
import { readFile, mkdir } from 'fs/promises';
import { extname, join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = await import('playwright')); }

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = resolve(process.argv[2] || join(root, 'screenshots'));
await mkdir(out, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try {
    const body = await readFile(join(root, p));
    res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}`;

// Runs in the page: replace the camera, microphone and face tracking with values we set.
function stubEngine() {
  const e = window.app.engine;
  Object.assign(e.face, { present: true, smileRaw: 0.1, smileLeft: 0.1, smileRight: 0.1, blend: {}, landmarks: null, sample() {}, start: async () => {} });
  e.audio.sample = () => {};
  Object.assign(e.audio, { db: -62, smoothDb: -62, ambientDb: -62 });
  // The "camera": a soft drawn head-and-shoulders silhouette.
  const c = document.createElement('canvas'); c.width = 480; c.height = 480;
  const g = c.getContext('2d');
  const draw = () => {
    const bg = g.createLinearGradient(0, 0, 0, 480); bg.addColorStop(0, '#dfe9f2'); bg.addColorStop(1, '#c4d4e3');
    g.fillStyle = bg; g.fillRect(0, 0, 480, 480);
    g.fillStyle = '#8ea4b8';
    g.beginPath(); g.ellipse(240, 200, 88, 108, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(240, 500, 190, 150, 0, Math.PI, 0); g.fill();
  };
  draw();
  setInterval(draw, 200);
  const stream = c.captureStream(5);
  e.start = async function start() {
    if (this.running) return;
    this.stream = stream;
    this.video.srcObject = stream;
    await this.video.play().catch(() => {});
    this.audio.ctx = new AudioContext();
    this.running = true; this.faceReady = true; this.last = performance.now();
    requestAnimationFrame(this.tick);
  };
  e.pauseMic = () => {}; e.resumeMic = async () => {};
  window.setSmile = (v) => Object.assign(e.face, { smileRaw: v, smileLeft: v, smileRight: v });
  window.setDb = (d) => Object.assign(e.audio, { db: d, smoothDb: d });
  window.setJaw = (v) => { e.face.blend = { ...e.face.blend, jawOpen: v }; }; // mouth open, for the aah
  // Calibrations as if the player had just done them.
  e.app = window.app;
  window.app.store.addCalibration('voice', { noiseDb: -62, aahDb: -30, voicedSec: 5 });
  window.app.store.addCalibration('face', { rest: 0.1, max: 0.8 });
}

// A pretend speech recogniser for the Crossword: it "hears" whatever window.say(text) is given.
function fakeSpeech() {
  const live = new Set();
  class FakeSR {
    start() { live.add(this); setTimeout(() => this.onstart && this.onstart(), 10); }
    stop() { live.delete(this); }
    abort() { live.delete(this); }
  }
  window.webkitSpeechRecognition = window.SpeechRecognition = FakeSR;
  window.say = (text) => {
    for (const r of live) {
      const res = [{ transcript: text }]; res.isFinal = true;
      r.onresult && r.onresult({ resultIndex: 0, results: [res] });
      // Like a real recogniser: the phrase ends, and the game starts listening again.
      setTimeout(() => { live.delete(r); r.onend && r.onend(); }, 50);
    }
  };
}

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(demo, { speech = false } = {}) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`[${demo}] page error:`, e.message));
  if (speech) await page.addInitScript(fakeSpeech);
  await page.goto(`${base}/demos/${demo}/`);
  await page.waitForFunction(() => window.app && window.app.screen === 'welcome');
  await page.evaluate(stubEngine);
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const shot = async (page, name) => { await page.screenshot({ path: join(out, name + '.png') }); console.log('saved', name); };
const play = (page) => page.locator('.play-btn').first().click();

// The demos list
{
  const page = await ctx.newPage();
  await page.goto(`${base}/demos/`);
  await page.evaluate(() => document.fonts.ready);
  await shot(page, '00-demos-list');
  await page.close();
}

// Smile Tower: start card, the grey demo, then a few blocks built by smiling and relaxing.
{
  const page = await open('tower');
  await shot(page, 'tower-1-start');
  await page.click('#go');
  await wait(1800);
  await shot(page, 'tower-2-demo');
  await page.waitForSelector('.play-btn', { timeout: 30000 });
  await play(page);
  const slides = [0.9, 0.75, 1.05, 0.8, 0.95, 0.7, 1.0];
  for (const s of slides) {
    await page.evaluate(() => setSmile(0.75));
    await wait(s * 1000);
    await page.evaluate(() => setSmile(0.1));
    await wait(1700);
  }
  await page.evaluate(() => setSmile(0.75));
  await wait(700);
  await shot(page, 'tower-3-play');
  await page.close();
}

// Aah Golf: start card, the grey demo, a hole in one on hole 1, then a long aah on hole 3.
{
  const page = await open('golf');
  await shot(page, 'golf-1-start');
  await page.click('#go');
  await wait(2500);
  await shot(page, 'golf-2-demo');
  await page.waitForSelector('.play-btn', { timeout: 40000 });
  await play(page);
  const holeIs = (n) => page.waitForFunction((k) => (document.querySelector('#hole') || {}).textContent?.startsWith(`Hole ${k} `), n, { timeout: 30000 });
  const aah = async (s) => { await page.evaluate(() => setDb(-30)); await wait(s * 1000); await page.evaluate(() => setDb(-62)); };
  await wait(1500);
  await aah(1.5);
  await wait(2500);
  await shot(page, 'golf-4-putt');
  await holeIs(2); await wait(2000); await aah(2.5);
  await holeIs(3); await wait(2000);
  await page.evaluate(() => setDb(-30));
  await wait(3000);
  await shot(page, 'golf-3-aah');
  await page.close();
}

// Spoken Crossword: start card, then a few answers said out loud.
{
  const page = await open('crossword', { speech: true });
  await shot(page, 'crossword-1-start');
  await page.click('#go');
  await page.waitForSelector('.play-btn');
  await play(page);
  await wait(1500);
  // Say the answer to whichever clue is showing, five times over.
  const entries = await page.evaluate(async () => (await import('./js/games/crosswords.js')).todaysCrossword().entries.map((e) => [e.clue, e.answer]));
  for (let n = 0; n < 5; n++) {
    const clue = await page.evaluate(() => document.querySelector('#ctext').textContent);
    const hit = entries.find(([c]) => c === clue);
    if (hit) await page.evaluate((w) => say(w.toLowerCase()), hit[1]);
    await wait(4500);
  }
  await shot(page, 'crossword-2-play');
  await page.close();
}

// Warm-ups: start card, Sarah-Jane's full instructions video, then the exercise itself.
for (const game of ['aah', 'smile']) {
  const page = await open(game);
  await shot(page, `${game}-1-start`);
  await page.click('#go');
  await page.waitForFunction(() => { const v = document.querySelector('#intro'); return v && v.currentTime > 4; }, null, { timeout: 30000 });
  await page.evaluate(() => document.querySelector('#intro').pause());
  await shot(page, `${game}-2-video`);
  await page.click('#skip');
  await page.waitForSelector('.play-btn', { timeout: 30000 });
  await play(page);
  await wait(2500);
  if (game === 'aah') await page.evaluate(() => { setDb(-30); setJaw(0.7); }); else await page.evaluate(() => setSmile(0.72));
  await wait(2600);
  await shot(page, `${game}-3-play`);
  await page.close();
}

await browser.close();
server.close();
console.log('Screenshots in', out);
