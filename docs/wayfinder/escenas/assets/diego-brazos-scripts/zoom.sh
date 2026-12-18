#!/usr/bin/env bash
# zoom.sh <blend> <out prefix>: close-ups of both hands
cd "/mnt/e/Cursor Projects/MTO-babygirldrone"
for v in "der-lado:2.9,0.04,1.1:2.22,0.04,1.08:70" "der-frente:2.4,0.9,1.3:2.2,0.0,1.07:70" "izq-lado:1.3,0.04,1.1:1.99,0.04,1.08:70" "izq-frente:1.8,0.9,1.3:2.0,0.0,1.07:70"; do
  IFS=: read nom d h l <<<"$v"
  GPU=0 ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b "$(wslpath -w "$1")" --python-exit-code 1 --python "$(wslpath -w blender/g63_still.py)" -- "$(wslpath -w "$2-$nom.png")" desde=$d hasta=$h lente=$l soloreparto=1 ocultar=manager,hector,alejandro w=900 h=600 2>&1 | grep -E "^STILL"
done
