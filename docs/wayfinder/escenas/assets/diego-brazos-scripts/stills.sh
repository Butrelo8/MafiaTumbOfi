#!/usr/bin/env bash
# stills.sh <blend (WSL)> <outprefix (WSL)>  -> Diego-only Workbench stills from 3 views
cd "/mnt/e/Cursor Projects/MTO-babygirldrone"
for v in "lado:3.4,-0.05,1.05:2.11,-0.05,1.05:50" "tres:2.9,1.1,1.7:2.1,-0.1,1.0:40" "arriba:2.11,0.2,2.7:2.11,-0.05,1.0:40"; do
  IFS=: read nom d h l <<<"$v"
  GPU=0 ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b "$(wslpath -w "$1")" --python-exit-code 1 --python "$(wslpath -w blender/g63_still.py)" -- "$(wslpath -w "$2-$nom.png")" desde=$d hasta=$h lente=$l soloreparto=1 ocultar=manager,hector,alejandro w=900 h=700 2>&1 | grep -E "STILL|Error|Traceback"
done
