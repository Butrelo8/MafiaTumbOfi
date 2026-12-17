---
title: Bake the cabin lighting
type: build
status: open
assignee:
gate:
blocked_by: [19, 20]
closed_as:
gist:
---

## Question

Extend `blender/vivo_bake.py`'s road workflow with a Cycles Combined cabin bake. Bake roof spill on hands, radio light
on the sleeve, and soft console contact shadows; keep moving hands out of the static pass. On phones, use unlit
materials instead of the dome, face lamps and RoomEnvironment. Files: `blender/vivo_bake.py`,
`src/scripts/vivoSecciones.ts`.

Cost: 8–12 h; D 0.25 / P 0.15 MB within the cabin atlas, low risk (`docs/wayfinder/escenas/assets/19-mejoras-astra.md`,
“Light the hands and the dial together”).

## Done-check

- Record the Combined bake output files and their byte sizes; confirm the phone cabin uses unlit materials.
- visual: owner checks the dial spill, sleeve edge and console shadows.
