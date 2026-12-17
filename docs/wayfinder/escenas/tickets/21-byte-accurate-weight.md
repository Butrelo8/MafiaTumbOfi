---
title: Measure entry weight in exact bytes
type: task
status: closed
assignee:
gate:
blocked_by: []
closed_as: done
gist: medir-peso splits at first frame; /escena/ entry 2.90 MB, pass (53f03e6)
---

## Question

Adapt `scripts/medir-peso.mjs` to split entry at the first presented live 3D frame, and fail when mobile entry exceeds
3,000,000 bytes. Count the page, engine, decoders and all other requests through that frame. The current check uses
MiB and ends at the cascade marker or network idle.

Cost: no time estimate in the supplied upgrade list.

## Done-check

```sh
node scripts/medir-peso.mjs "$PREVIEW_URL"
```

- Mobile output reports entry bytes through the first live frame and exits nonzero above 3,000,000 bytes.

## Resolution

`scripts/medir-peso.mjs` now totals Chromium's encoded request bytes and splits them at the first `html[data-listo="1"]` marker. The mobile entry limit is 3,000,000 decimal bytes; its sorted request table shows entry and after-frame bytes separately. The URL and optional gesture-count arguments remain available.

Run the preview measurement with `node scripts/medir-peso.mjs "$PREVIEW_URL"`; run the byte-splitting unit test with `node --test tests/medir-peso.test.mjs`. Measured 2026-12-17 on `/escena/` (main build, simulated phone): `entry_bytes=2901241 after_bytes=6366467 limit=3000000 pass`.
0.69 MB of the entry is `prototipo/apertura.mp4`, the opening clip of the dropped ticket 10: removing it frees that room.

medir-peso splits at first frame; /escena/ entry 2.90 MB, pass (53f03e6)
