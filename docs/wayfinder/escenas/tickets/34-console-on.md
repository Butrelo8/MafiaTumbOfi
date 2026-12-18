---
title: Make the console look switched on
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

On phones the console controls fall to black while the display glows (ticket 23: console L* 13.7 → 10.3, display 41.7 → 59.4; 390-25-entre.png). Recover vent rims, knob and console edge through local bake adjustments, and put the current release cover and title (src/data/catalog.json) on a small display surface. Keep the amber sweep (ticket 25).

Cost: 6-10 h; +0.01 MB entry, +0.015-0.06 MB streamed, low risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- Stop 1 screenshots at 390 and 1440 with console and display L* measured against ticket 23's numbers.
- visual: owner checks the console reads and the song shows.

```sh
bun test && bun run build
```
