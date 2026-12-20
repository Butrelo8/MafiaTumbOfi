---
title: Show the band as silhouettes through the windshield
type: build
status: open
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
