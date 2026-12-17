---
title: Measure entry weight in exact bytes
type: task
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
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
