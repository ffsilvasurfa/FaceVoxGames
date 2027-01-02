#!/usr/bin/env bash
# Make ONE demo game into a folder of its own: a stand-alone game with nothing else in it and no link
# to other demos. Upload the folder's contents to any GitHub repository with Pages turned on (or any
# web host) and the game is at the site's address. Nothing is saved or sent.
#
#   tools/demos/export-game.sh <game> [out-folder]      game: tower | golf | crossword | aah | smile
#                                                        (default out-folder: ../facevox-<game>)
# The folder holds index.html (the game), js/ and css/ (the shared game code), and media/ (Sarah-Jane's
# videos for the warm-ups, her aah sound for Golf, and two small video posters).
set -euo pipefail
cd "$(dirname "$0")/../.."
game=${1:?which game? tower, golf, crossword, aah or smile}
[ -f "demos/$game/index.html" ] || { echo "No demo called $game"; exit 1; }
out=${2:-../facevox-$game}
rm -rf "$out"; mkdir -p "$out"
cp -R js css "$out/"
rm -rf "$out/js/muscles"            # the face-muscles page isn't part of any demo
case $game in
  aah)   media="aah-intro.mp4 aah-short.mp4" ;;
  smile) media="smile-intro.mp4 smile-short.mp4" ;;
  golf)  media="sarah-aah.mp3 golf-cliffs.webp golf-cliffs-soft.jpg golf-bay.webp golf-bay-soft.jpg golf-dunes.webp golf-dunes-soft.jpg golf-plants.webp golf-start.webp" ;;
  *)     media="" ;;
esac
# (The two small video posters always come along: the code fetches both as it loads.)
mkdir -p "$out/media"; for f in $media aah-intro-poster.jpg smile-intro-poster.jpg; do cp "media/$f" "$out/media/"; done
# The page itself: at the top of the folder (no <base>), marked stand-alone (no "More demos" link).
sed -e '/<base href/d' \
    -e 's#window.FACEVOX_DEMO = true;#window.FACEVOX_DEMO = true; window.FACEVOX_STANDALONE = true;#' \
    "demos/$game/index.html" > "$out/index.html"
touch "$out/.nojekyll"
echo "$game copied to $out ($(du -sh "$out" | cut -f1))"
