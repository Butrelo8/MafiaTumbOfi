---
title: Finish the near roadside kit (shrubs, kilometre boards)
type: build
status: open
assignee:
gate:
blocked_by: [26, 37]
closed_as:
gist:
---

## Question

Ticket 26 added posts, fence bays and the distant tire shop. Kimi's near-field kit also had low shrubs and kilometre
boards every 6–12 m, and occupied horizon cards (town windows, utility silhouettes, occasional services). Add the shrubs
and boards as instanced opaque repeats in `vivoRoadside.ts` (same 768 m verge, staggered gaps), and one or two narrow
baked horizon cards if ticket 37's landmarks leave room. Keep fog culling and the ~150-instance phone cap. Files:
`src/scripts/vivoRoadside.ts`, `blender/vivo_bake.py` (cards), `public/vivo/`.

Cost: Kimi's estimate D +0.20–0.50 / P +0.10–0.25 MB streamed, 3–5 draw calls, 6–10 h (kit) + 6–12 h (cards)
(`assets/19-mejoras-kimi.md`, "Near-field roadside kit", "Occupied horizon layers").

## Done-check

- Streamed bytes added, desktop and phone; phone entry under 3,000,000 bytes.
- Stills at stops 2 and 4 at 390 and 1440 with the kit passing.
- visual: owner checks speed reads from the verge without the scene looking busy.
