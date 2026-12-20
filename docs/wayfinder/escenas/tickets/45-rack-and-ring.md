---
title: Restore the roof rack bars and round the pink ring
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

`vivo-cortar.mjs` drops every `rack_*` node, so straps outline empty space and the bags float. Keep the three crossbars and feet in the cargo cut (3A), and replace the 162-triangle `k3_dona.004` with a smooth torus at the same bounds (3B). Recut cargo only, keeping the vertex order of every baked cut. 3C (decals clear of the cord) if time. Full finding, costs, files and API checks: `assets/40-mejoras-astra-r2.md` §3 (3A, 3B, 3C); screenshots `assets/40-astra-r2-shots/`.

## Done-check

- `bun test && bun run build`; phone entry under 3,000,000 bytes (`scripts/medir-peso.mjs`).
- Before/after screenshots of the stop at 390 and 1440 in `assets/45-rack-ring/`.
- visual: owner checks it live.
