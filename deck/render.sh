#!/bin/bash
# render.sh deck.pptx outdir : Keynote opens the pptx and exports one PNG per slide
IN="$(cd "$(dirname "$1")" && pwd)/$(basename "$1")"; OUT="$(mkdir -p "$2" && cd "$2" && pwd)"; rm -f "$OUT"/*.png
osascript <<OSA
tell application "Keynote"
  set d to open POSIX file "$IN"
  delay 1
  export d to POSIX file "$OUT" as slide images with properties {image format:PNG, skipped slides:false}
  close d saving no
end tell
OSA
ls "$OUT"
