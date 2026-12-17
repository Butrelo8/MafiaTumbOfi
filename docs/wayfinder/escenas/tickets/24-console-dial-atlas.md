---
title: Prioritize the console and dial atlas
type: build
status: open
assignee:
gate:
blocked_by: [20]
closed_as:
gist:
---

## Question

Replace the blanket 512 px WebP resize for one cabin atlas, prioritizing dial ticks, the worn volume knob, seat piping
and cassette label. Keep changing cover art separate and protect dark leather from `aplanar`. Update
`scripts/vivo-optimizar.mjs`.

Cost: 5–8 h; D 2048 px / 0.45 MB, P 1024 px / 0.25 MB including the bake, low risk
(`docs/wayfinder/escenas/assets/19-mejoras-astra.md`, “Spend detail where a thumb lands”).

## Done-check

- Record desktop and phone atlas dimensions and byte sizes against those targets.
- visual: owner checks dial and cassette detail at phone size.
