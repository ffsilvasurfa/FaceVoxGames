#!/usr/bin/env node
// Copy web games into a folder for a website, with the common parts kept apart (Fiona, 1 Jan):
//
//   index.html    the front page, with its pictures, clips and fonts in home/ (source: demos/site/)
//   shared/        code, styles and fonts that more than one game uses (only what the games asked for need)
//   golf/          one small folder per game: its page, its own code (js/) and its own pictures and sounds (media/)
//   tower/ …
//
//   node tools/demos/export-site.mjs <out-folder> [game …]        game: tower golf crossword aah smile (default: all)
//
// A game works at <site>/<game>/ and needs shared/ beside it. Nothing else from the app comes along. Which files a game
// needs is worked out from its imports, and the imports are rewritten to match the new places. Where a file goes doesn't
// depend on which games are asked for, so a game added later fits beside the ones already there: export it, and put
// both its folder and the new shared/ on the website.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, readdirSync, cpSync } from 'node:fs';
import { join, dirname, relative, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const WARMUP = ['aah-intro-poster.jpg', 'smile-intro-poster.jpg']; // (js/screens/intro.js loads both)
const MEDIA = {
  tower: [],
  golf: ['sarah-aah.mp3', ...readdirSync(join(root, 'media')).filter((f) => f.startsWith('golf-'))],
  crossword: [],
  aah: ['aah-intro.mp4', 'aah-short.mp4', 'sarah-aah.mp3', ...WARMUP],
  smile: ['smile-intro.mp4', 'smile-short.mp4', ...WARMUP],
};
const [out, ...asked] = process.argv.slice(2), games = asked.length ? asked : Object.keys(MEDIA);
if (!out || games.some((g) => !MEDIA[g])) { console.error(`Usage: export-site.mjs <out-folder> [${Object.keys(MEDIA).join(' | ')} …]`); process.exit(1); }

const IMPORT = /(\bfrom\s*|\bimport\s*\(\s*|^\s*import\s+)(['"])(\.[^'"]+)\2/gm;
const read = (f) => readFileSync(join(root, f), 'utf8');
const vendor = (f) => f.startsWith('js/vendor/'); // self-contained
function needs(start) {
  const seen = new Set(), todo = [start];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    if (!vendor(f)) for (const m of read(f).matchAll(IMPORT)) todo.push(join(dirname(f), m[3]));
  }
  return seen;
}
// A game's own code: its start file, and the screens and rules that no other game or common part uses.
const entry = (g) => `js/demo/games/${g}.js`, common = needs('js/demo/demo-app.js');
const all = Object.fromEntries(Object.keys(MEDIA).map((g) => [g, needs(entry(g))]));
const own = (g, f) => f === entry(g) || (/^js\/(screens|games)\//.test(f) && !common.has(f) && Object.keys(all).every((o) => o === g || !all[o].has(f)));
const place = (g, f) => (f === entry(g) ? `${g}/js/start.js` : own(g, f) ? `${g}/js/${basename(f)}` : `shared/${f}`);

const put = (to, text) => { const p = join(out, to); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text); };
const copy = (from, to) => { const p = join(out, to); mkdirSync(dirname(p), { recursive: true }); copyFileSync(join(root, from), p); };
function code(g, f) {
  const to = place(g, f);
  if (vendor(f)) return copy(f, to);
  put(to, read(f).replace(IMPORT, (_, a, q, spec) => {
    let r = relative(dirname(to), place(g, join(dirname(f), spec)));
    if (!r.startsWith('.')) r = './' + r;
    return `${a}${q}${r}${q}`;
  }));
}

for (const d of ['shared', 'home', ...games]) rmSync(join(out, d), { recursive: true, force: true });
for (const g of games) for (const f of all[g]) if (!own(g, f)) code(g, f);
for (const f of ['styles.css', 'demo.css', ...readdirSync(join(root, 'css/fonts')).map((n) => 'fonts/' + n)]) copy('css/' + f, 'shared/css/' + f);
for (const g of games) {
  for (const f of all[g]) if (own(g, f)) code(g, f);
  for (const m of MEDIA[g]) copy('media/' + m, `${g}/media/${m}`);
  put(`${g}/index.html`, read(`demos/${g}/index.html`)
    .replace(/^\s*<base href[^\n]*\n/m, '')
    .replace(/href="css\//g, 'href="../shared/css/')
    .replace(`src="${entry(g)}"`, 'src="js/start.js"')
    .replace('window.FACEVOX_DEMO = true;', 'window.FACEVOX_DEMO = true; window.FACEVOX_STANDALONE = true; window.FACEVOX_HOME = \'../\';')
    // Ask for all the code at once: otherwise the browser finds each file only after reading the one before it.
    .replace('</head>', [...all[g]].map((f) => `  <link rel="modulepreload" href="${relative(g, place(g, f))}">\n`).join('') + '</head>'));
}
// The front page (demos/site/): index.html at the top, and its own pictures, clips and fonts in home/.
cpSync(join(root, 'demos/site'), out, { recursive: true });
const count = (d) => readdirSync(join(out, d), { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(join(d, e.name)) : 1), 0);
for (const d of ['shared', 'home', ...games]) console.log(`${d}/  ${count(d)} files`);
