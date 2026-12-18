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
