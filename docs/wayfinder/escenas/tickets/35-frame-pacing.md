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

In progress on `cc/laggingbit`: phones request WebP faces and the frame probe samples each settled stop again on return. The probe has a regression test. `bun test` and `bun run build` pass.

Still required: prioritize the next cut, suppress hidden draw and animation work, compare draw calls and triangles at each stop against main, capture and compare both viewport sizes, and run `scripts/medir-frame-webkit.mjs` on a Mac. The Mac script has not been validated on Mac; Linux WebKit could not start because system libraries are missing. Real-device frame pacing and visible losses remain unverified.
