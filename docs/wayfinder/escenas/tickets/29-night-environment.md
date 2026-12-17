---
title: Night environment map for paint and chrome
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

Replace the studio `fromScene(new RoomEnvironment())` / `environmentIntensity=.12` with a small highway-night HDR through
r181 `HDRLoader` + `PMREMGenerator.fromEquirectangular`, so the navy paint and chrome reflect the road at night instead
of studio white. Phones draw the cab and cast unlit (ticket 23); the exterior body still uses the environment on phones,
so check whether the phone keeps RoomEnvironment or gets the baked night map. Pick a CC0 HDR (Poly Haven) and record its
source and licence. Files: `src/scripts/vivoSecciones.ts`, `public/vivo/`.

Cost: 2–4 h; D +0.10–0.25 MB HDR after the first frame, P +0 when baked, low fps risk
(`docs/wayfinder/escenas/assets/19-mejoras-kimi.md`, Lighting, "Night-specific environment").

## Done-check

- Record the HDR's source, licence, size and when it loads; phone entry stays under 3,000,000 bytes (`scripts/medir-peso.mjs`).
- Screenshots of the body and chrome at stops 2 and 4 B, before and after, at 390 and 1440.
- visual: owner checks the paint and chrome read as night road.

```sh
bun test && bun run build
```
