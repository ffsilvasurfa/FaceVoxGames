# Vendored libraries

`three.js` is three.js r187 (MIT licence), cut down to only the parts the Bowling game uses and
minified (about 140 KB gzipped). It is loaded only when Bowling opens. To rebuild it, list the
names used in `js/screens/bowling.js` in an entry file and run:

```bash
npm i three@0.187.0 esbuild
npx esbuild entry.js --bundle --format=esm --minify --legal-comments=inline --outfile=js/vendor/three.js
```
