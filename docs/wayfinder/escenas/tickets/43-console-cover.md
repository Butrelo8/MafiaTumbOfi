---
title: Put the release cover back on the console screen and frame it
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

Live bug: the cover downloads but never shows ("No se pudo proyectar la portada sobre g63_pantalla"); the bake split leaves two meshes with that name and the first match has 5 triangles. Keep a reference to the 191-triangle patch, fit the card on it, and shift stop 1's view (`setViewOffset`) so the card clears the phone links and the desktop frame (1A + 1B). Also 1C if time: separate the vent metal, switch bank and lower tunnel lift. Full finding, costs, files and API checks: `assets/40-mejoras-astra-r2.md` §1 (1A, 1B, 1C); screenshots `assets/40-astra-r2-shots/`.

## Done-check

- `bun test && bun run build`; phone entry under 3,000,000 bytes (`scripts/medir-peso.mjs`).
- Before/after screenshots of the stop at 390 and 1440 in `assets/43-console/`.
- visual: owner checks it live.
