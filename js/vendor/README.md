# Vendored libraries

`three.js` is three.js r187 (MIT licence), cut down to only the parts the Bowling game and the face-muscles page (`muscles.html`) use and
minified for Safari 15 and later (older Safari cannot read newer class syntax; about 140 KB gzipped). It is loaded only when Bowling or the face-muscles page opens. To rebuild it, list the
names used in `js/screens/bowling.js` and `js/muscles/scene.js` in an entry file and run:

```bash
npm i three@0.187.0 esbuild
npx esbuild entry.js --bundle --format=esm --minify --legal-comments=inline --target=safari15 --outfile=js/vendor/three.js
```
