#!/usr/bin/env bash
set -euo pipefail

salida="$PWD/tmp/38-fallback-stills"
camaras="docs/wayfinder/escenas/assets/19-stills/cameras.json"
mkdir -p "$salida"

stills=(
  19-stop1-consola-v 19-stop1-consola-h
  19-stop2-techo-v 19-stop2-techo-h
  19-stop3-fechas-v 19-stop3-fechas-h
  19-stop4-trasera-b-v 19-stop4-trasera-b-h
)
only="$(IFS=,; printf '%s' "${stills[*]}")"

~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b --factory-startup --python-exit-code 1 \
  --python "$(wslpath -w blender/estaciones_stills.py)" -- \
  "$(wslpath -w "$salida")" "$(wslpath -w "$camaras")" "only=$only" samples=32

for mapa in \
  19-stop1-consola-v:1:v 19-stop1-consola-h:1:h \
  19-stop2-techo-v:2:v 19-stop2-techo-h:2:h \
  19-stop3-fechas-v:3:v 19-stop3-fechas-h:3:h \
  19-stop4-trasera-b-v:4:v 19-stop4-trasera-b-h:4:h; do
  IFS=: read -r camara parada formato <<<"$mapa"
  ffmpeg -v error -y -i "$salida/$camara.png" -frames:v 1 -c:v libwebp -preset picture -quality 78 \
    "public/prototipo/parada-$parada-$formato.webp"
done

du -b public/prototipo/parada-{1,2,3,4}-{v,h}.webp
