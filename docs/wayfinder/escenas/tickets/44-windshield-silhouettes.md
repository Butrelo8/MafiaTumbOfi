---
title: Show the band as silhouettes through the windshield
type: build
status: closed
assignee:
gate:
blocked_by: []
closed_as: dropped
gist: Superseded: the owner found the tint too dark (2026-12-22); the windshield is clear and the riders are lit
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

**Initial finding (before the recheck below):** the riders read as soft slate shapes with round heads, no faces or eyes, and the bottle was muted slate. They were lighter than the cab; the left rider showed a faint pattern, and travel directions and restoration had not been verified. 2B (name strip inside the glass) was not started.

## Recheck (2026-12-20)

**Changes.** `src/scripts/vivoParabrisas.ts` now uses unlit dark slate `#414b56` (front row) and `#252c35` (rear row). The decals stay hidden while the silhouette is active, removing the faint text pattern. `src/scripts/vivoSecciones.ts` applies the current `enBanda` state as soon as the streamed cast attaches, covering a cold jump that reaches stop 2 first.

**Assertions.** `assets/44-windshield/verificar-direcciones.mjs` passed both directions: stop 1 → stop 2 found 4 untextured dark silhouettes and 3 hidden decals; stop 2 → stop 1 restored all 4 original body materials and all 3 decal visibilities. Its cold mobile pass held the cast GLB, jumped to stop 2 before it attached, then found the same four silhouettes and verified all original textured materials and decals returned inside.

**Current screenshots.** `assets/44-windshield/after-{390,1440}.jpg` are from the served build after the material change. The earlier pixel-area table above belongs to the previous light-slate build. The phone visual check remains for the owner.

## Superseded (owner, 2026-12-22 18:57)

"The window tint is too dark": the slate silhouettes and the dark glass are gone. At stop 2 the windshield is now clear with a soft
reflection, the side windows somewhat darker, and the riders are lit (`src/scripts/vivoParabrisas.ts`: `crearVidrios`,
`iluminarReparto`; the other stops keep the cab's own glass and bake). The name strip is fitted to the glass outline at load
(`src/lib/vivoFranja.ts`, test against the shipped GLB), and the old truck's dash pennant, which floated outside the windshield,
is removed. `scripts/medir-parabrisas.mjs` still measures how much of the glass crop the band changes.

Superseded: the owner found the tint too dark (2026-12-22); the windshield is clear and the riders are lit
