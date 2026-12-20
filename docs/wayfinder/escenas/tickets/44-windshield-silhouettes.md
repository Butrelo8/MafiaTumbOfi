---
title: Show the band as silhouettes through the windshield
type: build
status: built, owner checks live
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

At stop 2 the windshield reads empty: hiding the cast changes under 1% of pixels, because double-sided `web_vidrio` at 0.9 stacks two layers. Isolate the windshield, single face at about 0.84, unlit slate silhouette materials on the riders at stop 2 only, restore on exit (2A). Then 2B: seat the name strip inside the glass. Full finding, costs, files and API checks: `assets/40-mejoras-astra-r2.md` §2 (2A, 2B); screenshots `assets/40-astra-r2-shots/`.

## Done-check

- `bun test && bun run build`; phone entry under 3,000,000 bytes (`scripts/medir-peso.mjs`).
- Before/after screenshots of the stop at 390 and 1440 in `assets/44-windshield/`.
- visual: owner checks it live.

## Resolution

Built in `src/scripts/vivoParabrisas.ts` (`aislarParabrisas` before the static merge, `crearSiluetas` after the cast loads), switched from the frame loop in `vivoSecciones.ts` at stop 2 only. Windshield: one face at 0.84; side glass stays in the merge. Riders: unlit matcap slate `#788999` (front row) / `#444b59` (rear row) with an edge gradient, cap decals hidden, the drink in the rear tone. All restored when the stop changes.

Measured with `scripts/medir-parabrisas.mjs` (windshield crop, cast hidden vs shown, channel difference over 8/255, software GL, one run each):

| width | crop px | before (main) | after |
|---|---|---|---|
| 390 | 10,561 | 66 (0.6 %) | 4,945 (46.8 %) |
| 1440 | 66,080 | 469 (0.7 %) | 38,591 (58.4 %) |

Phone entry: 2,332,810 bytes (limit 3,000,000). `bun test` 134 pass, `bun run build` ok.
Shots: `assets/44-windshield/{before,after}-{390,1440}.jpg` (full frame) and `recorte-{390,1440}-antes-sin-con-despues-sin-con.jpg` (crop: before without/with cast, then after without/with cast).

Seen in the shots: the riders read as soft slate shapes with round heads, no faces or eyes, and the bottle is now a muted slate shape. They are lighter than the cab, not dark figures; the left rider carries a faint pattern (text showing through) that I did not trace. Not verified: both travel directions, a cold direct jump, and the return inside with the originals restored (no browser run covered them). 2B (name strip inside the glass) not started.
