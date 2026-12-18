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
