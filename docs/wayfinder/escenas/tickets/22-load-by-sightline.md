---
title: Load the first stop by sightline
type: build
status: open
assignee:
gate:
blocked_by: [19, 21]
closed_as:
gist:
---

## Question

Replace the full `public/vivo/escena.glb` and automatic `resto()` queue with per-stop GLB cuts and a streaming queue.
Load the cab, arms and road first, then stream the faces while Stop 1 is visible. Skip the rack/wheels and screen video
on this route. Keep the existing glTF Transform prune/dedup and Draco pipeline. Files: `src/scripts/vivoSecciones.ts`,
`scripts/medir-peso.mjs`, and `public/vivo/`.

Cost: 8–12 h; opening assets including atlas and road target D ≤ 2.4 MB / P ≤ 1.5 MB. Low steady risk, medium decode
risk (`docs/wayfinder/escenas/assets/19-mejoras-astra.md`, “Cut by sightline”).

## Done-check

- On mobile, first-stop requests are limited to its sightline and the next stop streams before leaving the current one.
- `node scripts/medir-peso.mjs "$PREVIEW_URL"` reports entry within ticket 21's 3,000,000-byte cap.
- visual: owner reviews the Stop 1 framing.
