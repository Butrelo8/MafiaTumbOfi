#!/usr/bin/env bash
# brazos.sh <out.blend name> : arms-only run on paso5-m8.blend
cd "/mnt/e/Cursor Projects/MTO-babygirldrone"
D=/mnt/e/tmp/mto-diego-brazos
GPU=0 ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b "$(wslpath -w /mnt/e/tmp/mto-npcdrone-04/paso5-m8.blend)" --python-exit-code 1 --python "$(wslpath -w blender/colocacion_g63_sentados.py)" -- "$(wslpath -w $D/$1.blend)" --solo-brazos "${@:2}" 2>&1 | grep -E "^(FRENTE|BRAZOS_DENTRO|ALCANCE brazo|AVISO|COLOCACION)|^Error|Traceback"
