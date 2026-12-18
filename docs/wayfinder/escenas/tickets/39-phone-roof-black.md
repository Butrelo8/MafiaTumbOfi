---
title: Phone roof under the pink ring renders black
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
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
