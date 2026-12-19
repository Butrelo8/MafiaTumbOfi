---
title: Protect frame pacing at every stop
type: build
status: open
assignee:
gate:
blocked_by: [28]
closed_as:
gist:
---

## Question

The opening reaches 1,061,076 triangles after streaming (ambiente-390-antes-fotos.json:21); the cast alone is 589,969. The low-fps probe runs once after the cast arrives, so later stops can escape it. Prioritize the next visible cut, suppress hidden geometry and animation work, re-check performance at each stop, and use WebP faces on phones until ticket 28's real-GPU numbers say otherwise.

Cost: 7-12 h; ≈0 entry, phone streamed -0.91 to -1.21 MB, medium upload risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- Cold entry, immediate scroll, reverse scroll and sustained driving measured separately on Mac WebKit at iPhone size: median frame ≤ 33.3 ms, target 16.7.
- Phone entry under 3,000,000 bytes.

```sh
bun test && bun run build
```

## Resolution

In progress on `cc/laggingbit`: phones request WebP faces, the frame probe samples every settled stop again on return, required resources start ahead of speculative downloads, and the roadside and traffic are culled conservatively. A browser check confirmed hidden traffic instance buffers stop updating. The test suite and production build pass.

Chromium phone entry passed at 2,373,527 bytes; the five gesture checks also passed. The full transfer report, screenshots and raw measurements are in `docs/wayfinder/escenas/assets/35-frame-pacing/`. The 390-pixel samples below show draw calls / triangles, main → branch; each cell is one rendered frame, not a GPU frame-time verdict. Cold stop 1 has different resources loaded at sample time because the branch preloads the road before the cast.

| Case | Stop 1 | Stop 2 | Stop 3 | Stop 4 |
| --- | --- | --- | --- | --- |
| Cold entry | 77 / 1,061,144 → 87 / 1,086,206 | 96 / 1,106,070 → 94 / 1,088,894 | 84 / 1,096,344 → 83 / 1,080,658 | 100 / 1,106,186 → 99 / 1,090,500 |
| Immediate scroll | 46 / 333,255 → 49 / 329,279 | 96 / 1,106,070 → 94 / 1,088,894 | 84 / 1,096,344 → 83 / 1,080,658 | 100 / 1,106,186 → 99 / 1,090,500 |
| Reverse | 88 / 1,101,892 → 87 / 1,086,206 | 96 / 1,106,070 → 96 / 1,089,018 | 84 / 1,096,344 → 83 / 1,080,658 | 100 / 1,106,186 → 99 / 1,090,500 |
| Sustained driving | 88 / 1,101,892 → 87 / 1,086,206 | 96 / 1,106,070 → 96 / 1,089,018 | 84 / 1,096,344 → 81 / 1,079,012 | 100 / 1,106,186 → 97 / 1,088,854 |

The desktop branch measurements and side-by-side image review remain in progress. The Mac still has to run `scripts/medir-frame-webkit.mjs`; Linux WebKit could not start because system libraries are missing. Physical-device frame pacing and visible losses remain unverified until those checks finish.

gotchas: Car GLBs have an authored offset of roughly 300 m, making an origin-centered culling radius too large to cull anything → transform each model's actual bounding box by the instance matrix.
