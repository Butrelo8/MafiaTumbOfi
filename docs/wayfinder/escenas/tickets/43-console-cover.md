---
title: Put the release cover back on the console screen and frame it
type: build
status: closed
assignee:
gate:
blocked_by: []
closed_as: done
gist: Console cover back on the 191-triangle patch, stop 1 view offset holds through the stop; main 470e993, efa930b.
---

## Question

Live bug: the cover downloads but never shows ("No se pudo proyectar la portada sobre g63_pantalla"); the bake split leaves two meshes with that name and the first match has 5 triangles. Keep a reference to the 191-triangle patch, fit the card on it, and shift stop 1's view (`setViewOffset`) so the card clears the phone links and the desktop frame (1A + 1B). Also 1C if time: separate the vent metal, switch bank and lower tunnel lift. Full finding, costs, files and API checks: `assets/40-mejoras-astra-r2.md` §1 (1A, 1B, 1C); screenshots `assets/40-astra-r2-shots/`.

## Done-check

- `bun test && bun run build`; phone entry under 3,000,000 bytes (`scripts/medir-peso.mjs`).
- Before/after screenshots of the stop at 390 and 1440 in `assets/43-console/`.
- visual: owner checks it live.

## Resolution

The cover is fitted to the 191-triangle `g63_pantalla` patch instead of the first name match (ce1fda7), and stop 1's `setViewOffset` keeps the panels' rest offset while the stop is active (470e993; tests corrected in efa930b). Shots: `assets/43-console/390.jpg`, `1440.jpg`. Merged checks on main 5b7a1bd: `bun test` 136/136, build ok, `probar-r3` ALL PASS; Mac WebKit pass 33 ms median. Live check stays with the owner. 1C (vent metal, switch bank, tunnel lift) not done.
