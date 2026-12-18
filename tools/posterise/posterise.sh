#!/usr/bin/env bash
# Posterise Sarah-Jane's therapist videos so they match the app's flat blue-and-ink look.
#
#   tools/posterise/posterise.sh            # all four clips, keeping her own voice
#
# The untouched recordings live in media/originals/. The app plays the posterised copies in media/.
#
# Voice-over: drop an audio file named after the clip into tools/posterise/voiceover/
# (for example voiceover/aah-intro.m4a, .mp3 or .wav) and run the script again. That clip then
# gets the voice-over as its sound track instead of the original audio. If a voice-over is longer
# than the video, the last picture holds until the voice-over ends.
# If the timing of a clip changes, re-make js/ui/tracks.js so the pebble guide still joins in on cue.
set -euo pipefail
cd "$(dirname "$0")/../.."
here=tools/posterise
cube=$(mktemp --suffix=.cube)
trap 'rm -f "$cube"' EXIT
python3 "$here/make-cube.py" "$cube" >/dev/null

# Smooth the picture (keeping edges), flatten it into the app's five colours, then draw thin ink outlines on top.
look="[0:v]hqdn3d=3:3:6:6,format=gbrp,bilateral=sigmaS=8:sigmaR=0.1,split[a][b];\
[a]lut3d=file=$cube[p];\
[b]format=gray,smartblur=1.5,edgedetect=low=0.08:high=0.2,negate,format=gbrp[e];\
[p][e]blend=all_mode=multiply,format=yuv420p"

for name in aah-intro smile-intro aah-short smile-short; do
  src=media/originals/$name.mp4
  vo=$(ls "$here"/voiceover/"$name".* 2>/dev/null | head -1 || true)
  if [ -n "$vo" ]; then
    echo "$name: posterising, with voice-over $vo"
    ffmpeg -v error -y -i "$src" -i "$vo" -filter_complex "$look,tpad=stop_mode=clone:stop_duration=600[v]" \
      -map "[v]" -map 1:a -shortest -c:v libx264 -crf 28 -preset slow -c:a aac -b:a 128k -movflags +faststart "media/$name.mp4"
  else
    echo "$name: posterising"
    ffmpeg -v error -y -i "$src" -filter_complex "$look[v]" \
      -map "[v]" -map 0:a -c:v libx264 -crf 28 -preset slow -c:a copy -movflags +faststart "media/$name.mp4"
  fi
done

# Posters (the still shown before play) come from the same look.
for name in aah-intro smile-intro; do
  ffmpeg -v error -y -i media/originals/$name-poster.jpg -filter_complex "$look" -q:v 4 "media/$name-poster.jpg"
done
echo done
