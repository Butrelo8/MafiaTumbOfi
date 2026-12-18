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

### Merge-check measurements (2026-12-17, SwiftShader, DPR 1; before = parent build 854f233 with RoomEnvironment, after = a11b919)

Scripts and raw data: `assets/merge-check/ambiente.mjs`, `ambiente-*.json`, `*-29-*.png`. Cameras: `19-stills/cameras.json` `19-stop2-techo` and `19-stop4-trasera-b` (`-v` at 390, `-h` at 1440), cast frozen (`?f=0`), page overlays hidden, shot after `fases.exterior` and the environment.

```text
HDR                    106,196 B on the wire (body 105,956 + headers; resource timing transfer 106,256)
Request start          3-4 ms after the first frame (5 cold runs at 390 and 1440); response done 37-57 ms later
Map applied            390: +553-610 ms after the first frame (4 runs); 1440: +1.5 s, +1.7 s, +5.1 s, +5.2 s, +5.3 s
                       (software GL load, not network); 6-11 rAF callbacks ran with scene.environment null
First frame            390: 815-834 ms after (3 runs; one 1,717) against 1,302-2,595 before (3 runs)
                       1440: 986-1,104 ms after against 2,041-2,102 before (3 runs): the PMREM build left the first-frame path
Phone entry bytes      1,847,752 (1,846,329 before; limit 3,000,000); the HDR is after-entry, 106,196 B
PMREM / swap hitch     longest frame after the swap 1.65-1.87 s at 390 and 1.65-2.5 s at 1440 (steady 16.7 ms median at
                       that moment); it cannot be told apart from the cast-stream swap that lands in the same seconds,
                       and software GL does not stand for a GPU. Unmeasured on hardware.
Console                no new errors or shader warnings
```

Map content: decoded from the shipped file, luminance mean 0.064, median 0.018, p99 0.68, maximum 1.0 (the sky half averages 0.12, the ground half 0.009). It has no bright peaks.

Mean luma of the full frame (8-bit) before / after at 0.12 / at 0.6 / at 1.2 (the page's `environmentIntensity` overridden after load):

```text
390  stop 2   48.4 / 24.3 / 25.1 / 25.8      stop 4 B  34.5 / 27.6 / 27.7 / 27.8
1440 stop 2   57.4 / 37.8 / 39.3 / 40.7      stop 4 B  30.8 / 25.0 / 25.0 / 25.1
```

With the night map the navy body at stop 4 B renders almost black (spare wheel, door and bumper are gone; only the plate and tail lights read), the chrome flight cases at stop 2 render black, and the pink ring and green figure on the roof lose their colour. Raising the intensity to 1.2 hardly changes it. Compared with the frame with the HDR request blocked (no environment at all) the night-map frame differs by 0.01-0.54 in mean absolute 8-bit level: the map adds almost nothing, so the frames before it arrives look the same as after, and the pop at arrival is invisible; the visible change is the loss of the old studio reflections, present from the first frame.

Shots (E:\Cursor Projects\MTO-speedrundrone\docs\wayfinder\escenas\assets\merge-check\): `{390,1440}-29-antes-parada{2,4b}.png`, `{390,1440}-29-despues-parada{2,4b}.png`, `...-despues-i1.2-parada{2,4b}.png`.

Verdict: the HDR cost and timing pass (106 KB after first frame, entry under the cap, first frame earlier). The look does not: at the shipped intensity the paint and chrome read as black, not as night road. Not ready; the owner decides between restoring the old reflections, a brighter night map, or keeping this one with a different light (not tried). Not closed.
