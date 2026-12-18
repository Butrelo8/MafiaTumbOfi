#!/usr/bin/env bash
# cabin bake (ticket 23) of the shipped cuts with Diego's new arms; the cast part is keyed to reparto.glb's vertices
#   hornear.sh <out subdir> [spp=192]     light powers through GT_DOMO / GT_TABLERO / GT_PANTALLA (WSLENV passes them on)
set -euo pipefail
cd "/mnt/e/Cursor Projects/MTO-babygirldrone"
D=/mnt/e/tmp/mto-diego-brazos
W() { wslpath -w "$1"; }
O=$D/$1; mkdir -p $O
GT_VIVO="$(W "${VIVO_DIR:-$PWD/public/vivo}")" GT_CAMARAS="$(W "$PWD/docs/wayfinder/escenas/assets/19-stills/cameras.json")" WSLENV=GT_VIVO:GT_CAMARAS:GT_DOMO:GT_TABLERO:GT_PANTALLA \
  ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b --factory-startup --python-exit-code 1 --python "$(W blender/vivo_bake.py)" -- "$(W $O)" cabina ${2:-192} > $O/horno.log 2>&1
uv run -q --with numpy python -I scripts/vivo-horno-empaquetar.py $O/cabina-horno.npz $O 0.2 4 0.22 0.3 >> $O/horno.log 2>&1
echo HORNO-OK
