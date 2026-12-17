---
title: Sweep streetlights across the cabin
type: build
status: open
assignee:
gate:
blocked_by: [19]
closed_as:
gist:
---

## Question

Synchronize a narrow amber sweep across the dash with the existing 64 m lamp spacing. Retune the two moving point
lights on desktop; on phones, scroll one dash strip and fade to the base bake at low fps. Files:
`src/scripts/vivoSecciones.ts`, `src/scripts/escena.ts`.

Cost: 3–5 h; D 0 / P 0.01 MB, low risk (`docs/wayfinder/escenas/assets/19-mejoras-astra.md`, “Let each pole pass
through the cab”).

## Done-check

- Record the sweep interval and phone strip byte size; low-fps mode returns to the base bake.
- visual: owner checks the sweep reads as passing streetlights.
