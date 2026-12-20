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

### Integration check (2026-12-17, branch `cc/incognitodrone`, merged with 26 and 15)

Measured on `wrangler dev` serving the built `/escena/`, Chromium on SwiftShader, 390x844 phone profile, 9 Mbps / 40 ms
(`scripts/medir-peso.mjs`; full table `assets/merge-check/medir-peso-390.txt`). Before today the entry was 2,901,241.

```
entry_bytes=1691387  after_bytes=5962080  limit=3000000  pass   (first scroll gesture: 841975 of 1048576, pass)
before the first frame: parada-cabina.glb 565111, parada-brazos.glb 730079, draco decoder+wrapper 75866,
                        vivoSecciones.js 171109, road webps (arboles x2, suelo, ancho, faros) ~ 98 k, fonts 28886
at the first frame (+12 ms): reparto.glb 3473576 (full cast), parada-carroceria.glb 902671, parada-carga.glb 726375, llantera.webp 17483
on the first scroll (stop 2 reached): coche_*.glb x4, portico_b.glb, arco_c.glb, letreros.png (842 k)
never requested: escena.glb, camion_extras.glb, mundo.glb, any .mp4
```

The 1,691,387 B entry counts everything fetched before the first frame (HTML, JS 171 kB, fonts, Draco decoder, road webps and the
cab and arm GLBs). The scene files alone (cab + arms GLB, road textures, scene JSON) are the 1,395,024 B counted above, against this
ticket's own P <= 1.5 MB opening-asset target; ticket 21's 3,000,000 cap applies to the entry figure.

Order matches the done-check: cab, arms and road before the marker; cast, exterior and roof cargo stream while Stop 1 is
visible; traffic and signs only on approach to Stop 2. Screenshots (`assets/merge-check/`): `{390,1440}-1-parada1-antes.jpg`
(arms only), `-2-parada1-despues.jpg` (full cast), `-3-parada2-techo.jpg`, `-4-parada3-marcha-N.jpg`. No console errors at
either size. In SwiftShader the exterior cut was in 74 s (390) / 100 s (1440) after navigation and the traffic cut 220 s /
294 s, because software GL compiles the 1 M-triangle scene slowly; that says nothing about a phone's decode time.

Not verified: real-phone decode and hold time (the rail waits at Stop 2 until the traffic cut is in, 842 kB is about 0.75 s
on this link), Stop 1 framing (owner visual check), Safari/HEVC. Ticket stays open for the owner's Stop 1 check.

### Re-check on the round 3 stops (2026-12-20)

`node scripts/medir-peso.mjs http://127.0.0.1:4331/escena/`: `entry_bytes=2,330,056`, `after_bytes=6,161,251`, 3,000,000-byte entry cap **pass**. Before the first-frame marker: `parada-cabina.glb` 805,245 B, `parada-brazos.glb` 941,753 B, Draco decoder/wrapper 202,897 B, `vivoSecciones` 147,416 B, `cabina-horno-p.bin` 67,166 B, and road textures. After the marker: cargo and exterior start at +3 ms; `llantera.webp` starts at +0 ms; the full cast starts at +6,232 ms, its bake at +5,952 ms; traffic models start at +9,822 ms and signs at +11,306 ms. No legacy `escena.glb`, `camion_extras.glb`, `mundo.glb` or MP4 request appeared. Stop 1 phone still: `tmp/vivo/verify-r3/390-stop1.png`.
