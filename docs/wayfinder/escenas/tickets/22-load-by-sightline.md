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

## Resolution

The live `/escena/` rail uses ticket 19's console, roof cargo, windshield and rear B cameras. The first frame waits for
`parada-cabina.glb`, the animated driver and passenger arm cut in `parada-brazos.glb`, and the baked road. While Stop 1 is
visible, the full cast replaces the opening arms at the current animation time, and the exterior and roof cargo stream
for Stop 2. Traffic and signs begin streaming on approach to Stop 2 for Stop 3. Stop 4 reuses the exterior and cargo.
The camera holds at the current stop while the next cut is pending. The new route drops the opening clip and requests
neither the screen truck nor the rack and wheels. The older GLBs remain available to the Blender stills script.

The opening scene files total `1,395,024` bytes on disk, including the arm textures, road textures and scene JSON.
The generator takes the optimized source GLBs and retains the WebP atlases and glTF Transform prune, dedup and Draco
passes. Stop 3 currently shows the dates empty state because the checkout has no dates feed.

```sh
GT=/home/black/projects/scratch-blender-skills bun scripts/vivo-cortar.mjs
bun test
bun run build
node scripts/medir-peso.mjs "$PREVIEW_URL"
```

Pending on the merged preview. Run the last command against `/escena/` and check `entry_bytes <= 3,000,000`.
The request table's `start_ms_from_first_frame` column should place the console, arm and road requests before the
marker and the exterior, cargo and cast requests after it. Check that traffic and signs stay off the initial
waterfall and that no screen video, opening video, legacy scene GLB or full rack and wheels file is fetched.
On a phone, scroll immediately and check that the camera holds until the roof cut is ready. Check the Stop 1
portrait and landscape framing before and after the cast swap, the roof sticker and donut in Stop 2, and the
windshield and rear B views. Mobile transfer, decode/frame times, transition clipping and screenshots are unverified.
