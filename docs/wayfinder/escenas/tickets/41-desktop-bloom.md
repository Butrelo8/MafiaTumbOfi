---
title: Restrained bloom on desktop lamps
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

Desktop only: a thresholded half-resolution `UnrealBloomPass` (three r181 `EffectComposer` + `OutputPass`, AgX kept) so
headlamps, tail lights, the console screen and LEDs glow a little. It is not a substitute for lighting; reduce the double
glow of `CHARCO`. Phones: off, 0 bytes. The low-fps probe turns it off. File: `src/scripts/vivoSecciones.ts`.

Cost: Kimi's estimate D +0.05–0.10 MB JS, +2–5 ms GPU, medium/high DPR risk; P 0 (`assets/19-mejoras-kimi.md`,
"Desktop-only restrained bloom"), 4–6 h.

## Done-check

- Desktop median frame time at 1440 with and without bloom (`scripts/medir-frame-pacing.mjs`); phone bundle unchanged.
- Before/after stills of all four stops at 1440.
- visual: owner checks the glow reads as lamps at night, not haze.
