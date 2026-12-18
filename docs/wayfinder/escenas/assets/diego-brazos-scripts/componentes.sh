#!/usr/bin/env bash
# the cabin bake one light at a time (the bake is linear in the light powers): dome, dashboard light, screen emission
set -euo pipefail
D=/mnt/e/tmp/mto-diego-brazos
GT_DOMO=3 GT_TABLERO=0 GT_PANTALLA=0 $D/hornear.sh c-domo
GT_DOMO=0 GT_TABLERO=40 GT_PANTALLA=0 $D/hornear.sh c-tablero
GT_DOMO=0 GT_TABLERO=0 GT_PANTALLA=3 $D/hornear.sh c-pantalla
echo COMPONENTES-OK
