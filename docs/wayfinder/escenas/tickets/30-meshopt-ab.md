---
title: A/B meshopt against Draco on the stop cuts
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

Encode the per-stop cuts (`public/vivo/parada-*.glb`, `reparto.glb`) with glTF Transform 4.5 `meshopt` next to the current
Draco pipeline and load them with r181 `GLTFLoader.setMeshoptDecoder`. The raw decoder drops from 0.251 MB to about
0.025 MB; the GLB sizes are not known until the A/B. Keep the per-vertex bake working (ticket 23 keys it by vertex index
with a count check: re-run or confirm the bake still matches). Switch only if bytes and pixels hold. Files:
`scripts/vivo-optimizar.mjs`, `src/scripts/vivoSecciones.ts`.

Cost: 2–4 h, neutral fps, lower hitch risk (`docs/wayfinder/escenas/assets/19-mejoras-kimi.md`, Textures and materials,
"Meshopt geometry/animation A/B").

## Done-check

- A table of Draco vs meshopt per file: transfer bytes, decoder bytes, decode time; phone entry under 3,000,000.
- Same-frame screenshots at stop 1 show no geometry or bake difference.
- Keep Draco if meshopt is not smaller in total or the bake breaks.

```sh
bun test && bun run build
```
