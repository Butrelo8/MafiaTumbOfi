#!/usr/bin/env bash
set -euo pipefail

# Convert the owner-picked round-three stills into the page's reduced-motion fallback.
for spec in 19-r3-inside-b:1 19-r3-front-b:2 19-stop2-techo:3 19-r3-rear-b:4; do
  IFS=: read -r camara parada <<< "$spec"
  for formato in v h; do
    fuente="docs/wayfinder/escenas/assets/19-stills/r3/$camara-$formato.png"
    if [[ $parada = 3 ]]; then fuente="docs/wayfinder/escenas/assets/19-stills/$camara-$formato.png"; fi
    escala=()
    if [[ $parada = 1 && $formato = v ]]; then escala=(-vf scale=540:-2); fi
    ffmpeg -v error -y -i "$fuente" "${escala[@]}" -frames:v 1 -c:v libwebp -preset picture -quality 78 \
      "public/prototipo/r3-$parada-$formato.webp"
  done
done
