---
title: Fallback stills that match the four stops
type: build
status: open
assignee:
gate:
blocked_by: [32]
closed_as:
gist:
---

## Question

The poster and reduced-motion stills still show the retired truck and screen-truck compositions. Replace them with the four approved night compositions (blender/estaciones_stills.py, docs/wayfinder/escenas/assets/19-stills/), including rear B and the Veracruz plate, and avoid a visual jump before WebGL appears.

Cost: 3-5 h; D +0.03-0.07 MB entry, P +0.015-0.04 MB, negligible risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- Reduced-motion and no-WebGL views at 390 and 1440 show the four new stops.
- Phone entry under 3,000,000 bytes.

```sh
bun test && bun run build
```
