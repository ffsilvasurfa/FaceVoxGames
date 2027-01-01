#!/usr/bin/env bash
# Make www/: the stand-alone Golf game with everything it needs stored inside the app, so it plays with no
# internet. Starts from the same export as the website copy, then swaps the three things that copy downloads
# (the face-tracking library, its model and the Fredoka font) for local files.
set -euo pipefail
cd "$(dirname "$0")"
bash ../../tools/demos/export-game.sh golf "$PWD/www"
rm www/.nojekyll

mp=node_modules/@mediapipe/tasks-vision fonts=node_modules/@fontsource/fredoka/files
want=$(sed -n "s/.*mediapipeVersion: '\(.*\)'.*/\1/p" ../../js/config.js)
have=$(node -p "require('./$mp/package.json').version")
[ "$want" = "$have" ] || { echo "js/config.js uses MediaPipe $want but package.json here has $have"; exit 1; }
mkdir -p www/vendor/wasm
cp $mp/vision_bundle.mjs $mp/LICENSE www/vendor/
cp $mp/wasm/vision_wasm_internal.* www/vendor/wasm/
for w in 500 600 700; do cp $fonts/fredoka-latin-$w-normal.woff2 www/vendor/; done
model=$(sed -n "s/.*faceModelUrl: '\(.*\)'.*/\1/p" ../../js/config.js)
curl -fsSL --retry 3 "$model" -o www/vendor/face_landmarker.task

# (perl, because sed -i differs between Linux and the Mac)
perl -pi -e "s#wasmBase: '.*'#wasmBase: '/vendor/wasm'#;" \
         -e "s#bundleUrl: '.*'#bundleUrl: '/vendor/vision_bundle.mjs'#;" \
         -e "s#faceModelUrl: '.*'#faceModelUrl: '/vendor/face_landmarker.task'#;" www/js/config.js
cp app.css app.js www/
perl -ni -e 'next if m#fonts\.g#;' \
         -e 's#</head>#  <link rel="stylesheet" href="app.css">\n</head>#;' \
         -e 's#</body>#  <script type="module" src="app.js"></script>\n</body>#; print;' www/index.html

# Nothing may be fetched from the internet (the game's own link to the FaceVox website is fine).
if grep -rnE "https?://" www/index.html www/app.* www/js www/css --include=*.html --include=*.js --include=*.css \
   | grep -vE "w3\.org|facevoxgames\.research\.londonmet\.ac\.uk"; then echo "^ still on the internet"; exit 1; fi
echo "www/ ready ($(du -sh www | cut -f1))"
