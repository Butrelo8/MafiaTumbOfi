---
title: Phone roof under the pink ring renders black
type: build
status: closed
assignee:
gate:
blocked_by: []
closed_as: done
gist: Phone roof under the ring now renders navy; entry is 1,846,571 B; main 6628e99.
---

## Question

On phones the roof paint under the pink ring renders black (RGB 0 / 3.6 / 4.6) whatever the environment map (ticket 29 round 2,
cc/middrone). Astra's audit (auditoria-astra-2026-12-17.md, weakness 4): the cabin bake gives unseen exterior roof paint a
near-black unlit mean colour, 34,513 triangles flat vs 167 baked (src/lib/vivoHorno.ts:183-190). Keep outward-facing roof paint
lit and reflective on phones (exclude it from the cab bake or give it the body material).

## Done-check

- Roof pixels under the ring at stop 2 on phone read as navy paint, not black; screenshots at 390, before and after.
- Phone entry under 3,000,000 bytes.

```sh
bun test && bun run build
```

## Resolution

`hornearCabina` now excludes phone triangles whose average vertex normal points upward (Y-up GLTF roof exterior) from the cabin bake and flat unlit fallback. Those triangles keep their original `MeshStandardMaterial`, so the phone exterior remains lit by the scene and its environment. The unit test covers an upward-facing roof triangle that is also listed in the bake, and confirms it retains the source material.

`bun test`: 166 passed. `bun run build`: passed after temporarily setting Vite's cache directory to `.cache/vite-touchgrasbit-39` in this worktree; `astro.config.mjs` was restored afterward. The first build attempt hit `EROFS` under the shared `node_modules/.vite` cache.

**Mothership: take exactly these two screenshots, uncropped, at a 390 CSS-pixel-wide phone viewport:**

1. **Before:** parent build at `335b560af6489f773eb9820765c0a0969bd3436b`, stop 2 (`19-stop2-techo-v`), pink ring and roof in frame; wait for cabin assets and the night environment to finish loading.
2. **After:** this branch's build, same viewport, stop, framing and loaded state as the before shot.

The roof colour and the phone entry size (≤3,000,000 bytes) are not verified here: browser rendering and transfer capture were unavailable. Ticket remains open for those visual and size checks.

### Verification run (2026-12-18, Sonnet; before = main 335b560, after = this branch a5f20e1; SwiftShader, 390x844, deviceScaleFactor 1, `?f=0`, rail at rest on stop 2, exterior, road and cast attached)

Result: PASS. The roof under the pink ring is navy paint after, black before. `bun test` 165 pass (before) / 166 pass (after); phone entry under the cap.

```text
mean RGB of the roof, before -> after (390 px frame)
  seen through the ring hole  x215-290 y565-595   13.0 / 10.6 / 11.3  ->  35.4 / 48.4 / 59.9   (median 0,0,0 -> 34,51,64)
  left of the ring            x15-95   y625-715    5.2 /  5.2 /  5.2  ->   8.7 / 21.2 / 30.0   (median 0,0,0 ->  5,21,31)
  below the ring              x140-300 y745-790     0.4 /  0.4 /  0.3  ->   2.7 / 14.9 / 23.6   (median 0,0,0 ->  2,16,27)
medir-peso (after, phone, 4G emulation): entry_bytes=1,846,571 (cap 3,000,000) pass; after_bytes=7,328,147; gesture 1 842,269 of 1,048,576 pass, gestures 2-5 0
```

Blue-dominant RGB (B > G > R) where it was neutral black: the exterior material is lit again. The roof is still dark, as expected at night (blue channel 24-60 of 255). Not verified: the mid-day variant, a real phone GPU, Safari. The before build's entry bytes were not measured.

Images: `E:\tmp\mto-v-t39-antes-390.png`, `E:\tmp\mto-v-t39-despues-390.png`.
