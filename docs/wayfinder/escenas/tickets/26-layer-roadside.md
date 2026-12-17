---
title: Add layered roadside depth
type: build
status: open
assignee:
gate:
blocked_by: [19]
closed_as:
gist:
---

## Question

Break up the repeating 192 m tree cards with near reflector posts, a middle row of fence bays and a distant lit tire
shop. Stagger the gaps across repeats, instance opaque repeats, and bake the shop into the distant strip. Files:
`src/scripts/vivoSecciones.ts`, `public/vivo/mundo.glb`.

Cost: 5–8 h; D 0.15 / P 0.06 MB streamed, low risk
(`docs/wayfinder/escenas/assets/19-mejoras-astra.md`, “Give the verge depth”).

## Done-check

- Record streamed desktop and phone bytes for the added roadside assets.
- visual: owner checks that posts pass quickly and the shop remains distant.

## Resolution

Implemented a separate 768 m moving verge: opaque instanced reflector posts and fence bays have staggered gaps on each side, and a pre-painted transparent shop strip sits in front of the distant right treeline. The shop source is `assets/26-roadside/llantera.svg`; its WebP is `public/vivo/llantera.webp`. The existing `mundo.glb` is unchanged because the baked world on this page uses WebP strips, not that GLB. The layer starts after the first frame and follows the same speed as the road.

The shop WebP is 17,300 bytes on disk; streamed desktop and phone bytes, compressed script overhead, frame rate and visual results have not been measured. The mothership should run `medir-peso` on desktop and phone and compare against the baseline, then capture the four ticket 19 cameras in both crops and inspect motion through a full 768 m wrap: the posts must pass quickly, gaps must change across 192 m periods without a wrap seam, and the shop must read as distant. Owner visual approval remains open.

`bun test` passed (154 tests) in the main checkout and this worktree; the worktree `bun run build` passed with the main checkout's dependencies linked into it. The main checkout build could not write `.astro/content.d.ts` because that checkout is read-only in the sandbox. No browser, screenshots or network-byte measurements were run here.
