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

## Resolution

The studio map is replaced by a resized night environment on desktop and phone, including the phone's still-lit exterior; the baked cabin and cast remain unlit. It is requested on the animation frame after `data-listo`, then converted with `HDRLoader` and PMREM. Until it arrives (or if it fails), the scene has no environment map. Intensity remains 0.12 and needs visual tuning. This is a rural night panorama, not a photograph of a highway; whether its reflections read as the road is unverified.

Source: [Dikhololo Night](https://polyhaven.com/a/dikhololo_night), [original 1k HDR](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/dikhololo_night_1k.hdr); [Poly Haven licence: CC0](https://polyhaven.com/license). Resized locally with `ffmpeg` from 1024×512 to 256×128, retaining Radiance HDR; `public/vivo/dikhololo-night-256.hdr` is 105,956 bytes on disk (original 1,745,132). Three r181's HDRLoader parsed both files successfully; transfer bytes are unmeasured.

Mothership: capture before (parent commit, RoomEnvironment) and after at widths 390 and 1440, stops 2 and 4 B, framing paint and chrome identically after all assets load; ask the owner whether reflections read as a night road and check the first-frame-to-map transition. Run `node scripts/medir-peso.mjs <url>` at 390, confirm entry ≤3,000,000 bytes and record HDR request start and entry/after transfer bytes. Compare 390 median frame time and PMREM conversion hitch against the parent, including the baked phone exterior. Neither screenshots, browser rendering, transfer, fps nor owner approval were verified here; the ticket remains open.

`bun test`: 162 passed. `bun run build`: passed with a temporary Vite cache directory under `/tmp`; the unmodified config first failed because the shared `node_modules/.vite` is read-only. The temporary config edit was reverted.
