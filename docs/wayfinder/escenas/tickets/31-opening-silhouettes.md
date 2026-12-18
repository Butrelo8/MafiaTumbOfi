---
title: Complete the band in the opening frame
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

The first frame shows only the front riders' arms; the cast streams in later and changes the composition (merge-check/390-1-parada1-antes.jpg vs 390-2-parada1-despues.jpg; scripts/vivo-cortar.mjs:72-89). Include simplified heads, caps, shoulders, torsos and visible rear-rider fragments from the first frame, keep the animated arms, and swap to the detailed cast at the same pose with no visible jump.

Cost: 8-14 h; D +0.45-0.70 MB entry, P +0.30-0.55 MB entry, medium decode risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- Phone entry stays under 3,000,000 bytes (scripts/medir-peso.mjs).
- Zero frames with detached limbs: first presented frame vs fully streamed frame, at 390 and 1440.
- visual: owner checks the opening and the swap.

```sh
bun test && bun run build
```

## Resolution

Reference: the streamed cast of `merge-check/390-2-parada1-despues.jpg` is the target, and the old first frame (`390-1-parada1-antes.jpg`, arms only) is what changes. Matched on purpose: the pose, the framing, the textures and, on phones, the baked light. Changed on purpose: the first frame now carries all four riders as simplified bodies, so heads, caps, shoulders, torsos and the rear riders' heads and shoes are there from the start; only their detail arrives later.

**Method.**

- `scripts/vivo-cortar.mjs` keeps the arm meshes of `parada-brazos.glb` exactly as before (their per-vertex bake in `cabina-horno-p.bin` is keyed to them) and adds, for Héctor and the manager, the triangles the arm cut leaves out as `<rig>_cuerpo`, and for Diego and Alejandro their whole body. Every `_cuerpo` mesh sits on the same skin as its rider, so all four clips drive it and the later swap happens at the same animation time with the same pose.
- The bodies are simplified to 10,000 triangles each (`SIL_TRIS`, from about 107,000 to 145,000) with meshoptimizer's attribute-aware simplifier. The atlas UVs weigh in, and the vertices that touch the arms stay locked so body and arms meet edge to edge. Position-only simplification (first attempt) smeared the textures. Cap decals are not in the opening.
- Phones: `scripts/vivo-cuerpo-horno.mjs` carries the full cast's baked light onto each simplified vertex by position (the match is exact, 0.0001 m, because simplification keeps original vertices) and appends `cuerpo/<rig>` entries to `cabina-horno-p.bin`, copying the existing entries byte for byte. `hornearReparto` reads them for `_cuerpo` meshes. Without it the bodies were lit with one flat factor: the manager's cap was near black and Héctor's grey-blue (first attempt).
- `tests/vivo-cortes.test.mjs` now expects four clips and six skinned meshes, and its opening-file budget goes from 1,500,000 to 1,800,000 bytes. `vivoHorno.test.ts` has a test for the `_cuerpo` bake. `bun test`: 166 pass, 0 fail; `bun run build` completes.
- Only `src/lib/vivoHorno.ts` changed in `src/`; `src/scripts/vivoSecciones.ts` is untouched (the mixers already follow `brazos.animations`, and the swap already keeps the animation time).

**Measured** (`apertura.mjs` with `?f`: the animation frozen at t=0, the full cast held back by a route until the first frame is photographed, then released; `apertura-diff.py`; SwiftShader, deviceScaleFactor 1). The cast mask of a frame is its difference from the same frame with the riders hidden.

```
                                   390x844      1440x900
cast mask, first frame (px)          85,958       624,334
cast mask, streamed frame (px)       86,964       632,172
mask overlap (IoU)                   0.9735       0.9662
only in first / only in streamed       658 / 1,664  6,869 / 14,707
mean / p95 colour difference in mask  8.4 / 26     5.9 / 24
big connected pieces, first            4 (+1 of 339 px)   3 (+2 of ~1,100 px)
big connected pieces, streamed         4 (+2 of 404 and 2,584 px)   3 (+5 small)
phone entry (medir-peso.mjs, wrangler dev)  2,168,627 B, limit 3,000,000, pass
  before this ticket (audit, same script)   1,846,329 B   (+322,298 B)
  parada-brazos.glb 730,079 -> 1,133,292 B; cabina-horno-p.bin 56,777 -> 69,933 B
triangles at first frame (390)       305,311 before -> 321,291 now
```

Detached limbs: the three big pieces (1440) and four (390) in the first frame are the riders; the front riders' arms are part of their body piece, so no arm floats free. The old first frame had only arms (`390-1-parada1-antes.jpg`). Both viewports: the first frame has no riders missing; every piece of the streamed frame at that size has its counterpart.

Screenshots: `E:\Cursor Projects\MTO-stonkdrone\docs\wayfinder\escenas\assets\31-silhouettes\` holds `{390,1440}-v4-primero.png` (first frame), `-completo.png` (streamed), `-sincast.png` (cabin alone) and `-diff.png` (difference x4).

Not verified:

- Real-phone decode time of the larger GLB, and frame rate; SwiftShader says nothing about either.
- Motion across the swap: the check is a frozen pose. Under live animation the swap uses `setTime(tiempo)` on both mixers (code reading, not a measurement).
- Safari/WebKit.
- visual: owner checks the opening and the swap. Known gaps: the manager's cap in the opening is faceted and loses its seam lines, Héctor's hoodie loses its fur texture, and the cap decals appear only at the swap.
