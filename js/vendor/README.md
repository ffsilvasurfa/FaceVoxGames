# Vendored libraries

`three.js` is three.js r187 (MIT licence), cut down to only the parts Bowling, Golf and the face-muscles page (`muscles.html`) use and
minified (about 140 KB gzipped). It is loaded only when one of them opens. To rebuild it, list the
names used in `js/screens/bowling.js`, `js/games/golf-view.js` and `js/muscles/scene.js` in an entry file and run:

```bash
npm i three@0.187.0 esbuild
npx esbuild entry.js --bundle --format=esm --minify --legal-comments=inline --outfile=js/vendor/three.js
```
