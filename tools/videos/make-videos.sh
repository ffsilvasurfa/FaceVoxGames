#!/usr/bin/env bash
# Make the app's copies of Sarah-Jane's therapist videos from the untouched recordings in media/originals/:
# cropped shorter (the empty wall above her head goes) and with softer, less intense colour.
#
#   tools/videos/make-videos.sh
#
# Voice-over: drop an audio file named after the clip into tools/videos/voiceover/
# (for example voiceover/aah-intro.m4a, .mp3 or .wav) and run the script again. That clip then
# gets the voice-over as its sound track instead of the original audio. If a voice-over is longer
# than the video, the last picture holds until the voice-over ends.
# If the timing of a clip changes, re-make js/ui/tracks.js so the pebble guide still joins in on cue.
set -euo pipefail
cd "$(dirname "$0")/../.."
here=tools/videos

# Crop: keep 530 of the 720 rows, starting 190 down. Colour: about half the saturation, a little lighter and flatter.
look="crop=406:530:0:190,eq=saturation=0.55:contrast=0.9:brightness=0.035:gamma=1.05,format=yuv420p"

for name in aah-intro smile-intro aah-short smile-short; do
  src=media/originals/$name.mp4
  vo=$(ls "$here"/voiceover/"$name".{m4a,mp3,wav,aac} 2>/dev/null | head -1 || true)
  if [ -n "$vo" ]; then
    echo "$name: with voice-over $vo"
    ffmpeg -v error -y -i "$src" -i "$vo" -filter_complex "[0:v]$look,tpad=stop_mode=clone:stop_duration=600[v]" \
      -map "[v]" -map 1:a -shortest -c:v libx264 -crf 24 -preset slow -c:a aac -b:a 128k -movflags +faststart "media/$name.mp4"
  else
    echo "$name"
    ffmpeg -v error -y -i "$src" -vf "$look" -c:v libx264 -crf 24 -preset slow -c:a copy -movflags +faststart "media/$name.mp4"
  fi
done

# Posters (the still shown before play) get the same crop and colour.
for name in aah-intro smile-intro; do
  ffmpeg -v error -y -i media/originals/$name-poster.jpg -vf "$look" -q:v 3 "media/$name-poster.jpg"
done
echo done
