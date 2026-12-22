#!/usr/bin/env bash
# Copy the stand-alone web demos into a folder of their own, ready to put in any GitHub repository
# (or any web host) with GitHub Pages turned on. Nothing else from the app comes along.
#
#   tools/demos/export.sh [out-folder]        (default: ../facevox-demos)
#
# The result:
#   index.html              goes straight to demos/ (the list of demos)
#   demos/<game>/           one page per demo: aah, smile, tower, golf, crossword
#   js/ css/ media/         the shared game code, styles, and Sarah-Jane's videos
# Each demo works on its own at <site>/demos/<game>/ . Nothing is saved or sent by any demo.
set -euo pipefail
cd "$(dirname "$0")/../.."
out=${1:-../facevox-demos}
mkdir -p "$out"
rm -rf "$out/demos" "$out/js" "$out/css" "$out/media"
cp -R demos js css "$out/"
mkdir -p "$out/media"
# The videos and sounds the demos use (the untouched originals stay behind).
cp media/aah-intro.mp4 media/smile-intro.mp4 media/aah-short.mp4 media/smile-short.mp4 \
   media/aah-intro-poster.jpg media/smile-intro-poster.jpg media/sarah-aah.mp3 "$out/media/"
cat > "$out/index.html" <<'HTML'
<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>FaceVox Games demos</title>
<meta http-equiv="refresh" content="0; url=demos/"></head>
<body><a href="demos/">FaceVox Games demos</a></body></html>
HTML
touch "$out/.nojekyll"
echo "Demos copied to $out"
