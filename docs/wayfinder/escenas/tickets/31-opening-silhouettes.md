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
- Each body is simplified with meshoptimizer's attribute-aware simplifier (the atlas UVs weigh in; position-only collapse smeared the textures; vertices touching the arms stay locked). Round 2 (Astra's review, "the manager's cap is faceted"): the head (triangles weighted to the Head bone, about 36,000 of 145,000) is simplified apart from the rest, to 6,000 triangles, and the rest of the body to 7,000, with the shared edge locked. Round 1 was 10,000 for everything. Each body is now about 13,000 triangles.
- That alone did not remove the facets (mean difference 8.4 -> 7.5). The cause was the carried-over light: a Cycles bake is noisy per vertex, and a vertex of a simplified mesh spreads its value over a large triangle. `scripts/vivo-cuerpo-horno.mjs` now averages the baked vertices of the full cast within 12 mm of each simplified vertex (`CUERPO_RADIO`) and writes the result as `cuerpo/<rig>` entries of `cabina-horno-p.bin` (existing entries copied byte for byte). `hornearReparto` reads them for `_cuerpo` meshes. Without any carried light (first attempt) the caps were near black or grey-blue.
- Cap decals are not in the opening.
- `tests/vivo-cortes.test.mjs`: four clips and six skinned meshes are expected; the opening-file budget goes from 1,500,000 to 1,900,000 bytes (the measured sum is about 1.86 MB; the 3,000,000 entry cap is unchanged). `vivoHorno.test.ts` has a test for the `_cuerpo` bake. `bun test`: 166 pass, 0 fail; `bun run build` completes.
- Only `src/lib/vivoHorno.ts` changed in `src/`; `src/scripts/vivoSecciones.ts` is untouched (the mixers already follow `brazos.animations`, and the swap already keeps the animation time).

**Measured** (`apertura.mjs` with `?f`: the animation frozen at t=0, the full cast held back by a route until the first frame is photographed, then released; `apertura-diff.py`; SwiftShader, deviceScaleFactor 1). The cast mask of a frame is its difference from the same frame with the riders hidden.

```
                                      round 1 (10k, flat)      round 2 (head 6k + body 7k, averaged light)
                                      390         1440         390         1440
mask overlap (IoU)                    0.9735      0.9662       0.9765      0.9706
only in first / only in streamed (px) 658/1,664   6,869/14,707 669/1,393   6,680/12,100
mean / p95 colour difference in mask  8.4 / 26    5.9 / 24     6.7 / 20    4.5 / 20
big connected pieces, first frame     4 (+1)      3 (+2)       4 (+1)      3 (+2)
big connected pieces, streamed        4 (+2)      3 (+5)       4 (+2)      3 (+5)
phone entry (medir-peso.mjs, wrangler dev)  2,168,627 B         2,237,207 B   (limit 3,000,000; before this ticket 1,846,329)
parada-brazos.glb 730,079 -> 1,133,292 (round 1) -> 1,197,964 B; cabina-horno-p.bin 56,777 -> 69,933 -> 73,840 B
triangles at first frame (390)        305,311 before -> 333,255 now
```

The manager's cap in round 2: smooth and the right brown at both sizes, with its crown button and brim edge; the streamed frame still has the panel seams and speckle (texture detail the simplified mesh cannot carry). Round 1's faceting is gone.

Detached limbs: the big pieces in the first frame (four at 390, three at 1440) are the riders; the front riders' arms are part of their body piece, so no arm floats free. The old first frame had only arms (`390-1-parada1-antes.jpg`).

Screenshots, `E:\Cursor Projects\MTO-stonkdrone\docs\wayfinder\escenas\assets\31-silhouettes\`: `{390,1440}-v6-primero.png` (first frame), `-completo.png` (streamed), `-sincast.png` (cabin alone), `-diff.png` (difference x4), `-numeros.json`; `medir-peso-390.txt`.

Left:

- rebuild the simplified Diego from cc/babygirldrone's reparto.glb after it merges (its commit 33b2d92 moves his hands onto his thighs; the opening still has the old pose, so his arms would jump at the swap): run `scripts/vivo-cortar.mjs` then `scripts/vivo-cuerpo-horno.mjs`.
- Héctor's hoodie loses its fur texture in the opening, and the cap decals appear only at the swap.
- Not verified: real-phone decode time of the larger GLB and frame rate (SwiftShader says nothing about either); motion across the swap (the check is a frozen pose; under live animation both mixers use the same `setTime(tiempo)`, by code reading); Safari/WebKit.
- visual: owner checks the opening and the swap.

### Follow-up (2026-12-18, `cc/meltingbit`)

Partial. Reset to `cc/stonkdrone` and rebased onto `main` (`08fbb6d`), which has Diego's updated arm pose (`33ef694`). The simplified Diego in `parada-brazos.glb` and its phone bake still need to be rebuilt from the current `reparto.glb`.

This rebuild uses the existing glTF Transform pipeline; it does not need Blender:

```sh
GT=<toolchain directory containing node_modules> bun scripts/vivo-cortar.mjs public/vivo
GT=<same toolchain directory> bun scripts/vivo-cuerpo-horno.mjs public/vivo
```

The run stopped because the shared install has none of `@gltf-transform/core`, `@gltf-transform/extensions`, `@gltf-transform/functions`, `meshoptimizer` or `draco3dgltf`. A temporary install under `tmp/t31/gltf` was refused by the package registry (`FailedToOpenSocket` / `ConnectionRefused`); no GLB or bake was regenerated.

Checks on the rebased tree: `bun test` passed (181 pass, 0 fail); `bun run build` passed with a temporary config pointing Astro and Vite caches into ignored `tmp/t31/`. The fresh phone-entry measurement is pending: `node scripts/medir-peso.mjs` could not spawn `/bin/sh` to resolve the global Playwright path (`EPERM`). The previous 2,237,207-byte measurement above predates this rebuild and is not evidence for the updated Diego.

**Verifier handoff:** after the rebuild, run `bun test` and `bun run build -- --config tmp/t31/astro.config.mjs` (this worktree-local config keeps both caches out of the shared install), then serve the built site on port 4311 and run `node scripts/medir-peso.mjs http://127.0.0.1:4311/escena/` (entry must stay below 3,000,000 bytes). For visual review, run:

```sh
node docs/wayfinder/escenas/assets/31-silhouettes/apertura.mjs http://127.0.0.1:4311/escena/ t31-final
```

This captures the first frame, streamed frame and cabin-only frame at 390 and 1440 as `390-t31-final-{primero,completo,sincast}.png` and `1440-t31-final-{primero,completo,sincast}.png`. Then run from `docs/wayfinder/escenas/assets/31-silhouettes/`:

```sh
uv run -q --with numpy --with pillow --with scipy python -I apertura-diff.py 390 t31-final
uv run -q --with numpy --with pillow --with scipy python -I apertura-diff.py 1440 t31-final
```

Inspect both viewports for detached limbs and a jump at the swap. No new screenshots were taken in this pass.
