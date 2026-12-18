#!/usr/bin/env bash
# the seated-cast bake with Diego's new arms: the exporter command of ticket 04/06 (reconstruir_m8.sh / mto-cap-r2/exportar.sh) on the new dump
set -euo pipefail
cd "/mnt/e/Cursor Projects/MTO-babygirldrone"
D=/mnt/e/tmp/mto-diego-brazos
W() { wslpath -w "$1"; }
mkdir -p $D/crudo-reparto
GPU=0 VIVO_POSE="$(W $D/volcado-diego-brazos.json)" WSLENV=VIVO_POSE \
  ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b --python-exit-code 1 "$(W /mnt/e/tmp/mto-cabina-restos/vivo/vivo-montado.blend)" \
  --python "$(W blender/vivo_secciones_exportar.py)" -- "$(W $D/crudo-reparto)" "$(W /mnt/e/tmp/mto-cabina-restos/vivo/vivo-montado.json)" > $D/exportar-reparto.log 2>&1
cp /mnt/e/tmp/mto-props-nuevos/crudo-reparto/mundo.glb $D/crudo-reparto/mundo.glb
echo EXPORTAR-OK
