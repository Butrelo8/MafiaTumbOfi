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

### Integration check (2026-12-17, branch `cc/incognitodrone`, merged after 22)

Merge note: in `vivoSecciones.ts` the verge is created at the first frame and its phase is set next to the road's; the old
wheel-spin line from the pre-22 loop no longer exists on the live route.

```
streamed bytes added: llantera.webp 17483 (phone, measured: after the first frame, start +0 ms)
                      vivoRoadside.ts 1294 B minified / 812 B gzip inside vivoSecciones.js (desktop and phone ship the same file)
desktop: same asset, same 17483 B (not separately measured; the page has no desktop-only roadside asset)
verge-only render, phase 100 vs 868 (768 m apart): 390 -> 0 of 329160 px differ, 1440 -> 29 of 1296000 px differ (threshold 8/255)
verge-only render, phase 100 vs 292 (192 m apart):  390 -> 152 px differ, 1440 -> 2104 px differ (gaps are staggered across the old period)
```

Screenshots (`assets/merge-check/`): `{390,1440}-8-carretera-marcha-0..5.jpg` (Stop 3 camera, truck hidden, six frames of
natural driving: posts pass), `-9-llantera-lejos.jpg` / `-9-llantera-cerca.jpg` (shop forced to 70 m / 20 m ahead; at 390
the shop is outside the portrait frustum, only posts and fence show), `-10-verge-fase{100,868,292}.png`. Script
`assets/merge-check/carretera.mjs`, diff `costura.py`. The verge's phase is independent of the road's 192 m wrap, and its own wrap falls on every fourth road wrap, where it repeats
exactly (0 differing pixels at 390, 29 at 1440). The road's own 192 m wrap was not measured; it predates these tickets. The seam
test forces the verge phase; it shows the 768 m wrap repeats exactly, not how it feels in motion.

Reading the frames: the shop reads as a flat painted strip in the fog on the right, in front of the treeline, with the
fence in front of it; the posts are thin, pale and unlit (MeshBasicMaterial), one near post at the right edge looks bright
against the night. Whether that is "quick, distant, right" is the owner's call. Ticket stays open.

### Re-check on the round 3 stops (2026-12-20)

Captured stops 2 and 4 at 390 and 1440 with `scripts/probar-r3.mjs`; all four route captures passed. Reflector posts are
visible in each still. The tire shop is not recognizable in the 390 stop 2/4 or 1440 stop 4 frames; the 1440 stop 2 frame
has only an ambiguous pale structure at the far right. This fails the shop visibility check at these stops. The fixed stills
do not measure how quickly the posts pass.

`llantera.webp` transferred at 17,525 encoded bytes after the first frame in both phone and desktop runs. Total entry was
2,330,056 bytes on phone and 2,386,000 on desktop, both under the 3,000,000-byte cap. The static preview also returns 404
for `/e` and `/data/fechas.json`; neither is a roadside asset.
