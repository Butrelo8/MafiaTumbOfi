---
title: Bake the light on the three outside stops
type: build
status: open
assignee:
gate:
blocked_by: [19]
closed_as:
gist:
---

## Question

Ticket 23 bakes only the inside stop (stop 1, console). Stops 2 (front three-quarter B behind tinted glass), 3 (roof
cargo 2A) and 4 (rear 4B with the plate) still use live lights plus the night environment from ticket 29. Extend
`blender/vivo_bake.py`'s per-vertex `Horno` bake to the exterior cuts each of those cameras sees (`parada-carroceria.glb`,
`parada-carga.glb`): soft AO and GI under the rack and cargo, warm headlight bounce on the bumper and spare wheel, grounding
against the road. Phones go unlit on baked faces, as in ticket 23; desktop takes it as emissive radiance and keeps live
specular. Keep ticket 29's environment on paint and chrome (the audit's warning: the cabin bake once made exterior paint
near-black). Files: `blender/vivo_bake.py`, `scripts/vivo-horno-empaquetar.py`, `src/lib/vivoHorno.ts`, `src/scripts/vivoSecciones.ts`.

Cost: Kimi's estimate D +0.4–0.8 / P +0.3–0.7 MB per stop streamed, 16–24 h for all stops (`assets/19-mejoras-kimi.md`,
"Per-stop Cycles lightmaps"); stop 1 is already done, so expect less. Streamed after the first frame.

## Done-check

- Record the bake files and byte sizes per stop; phone entry stays under 3,000,000 bytes (`scripts/medir-peso.mjs`).
- Before/after stills of stops 2, 3 and 4 at 390 and 1440; paint and chrome still reflect.
- visual: owner checks the outside stops read grounded and lit by the road, not flat.
