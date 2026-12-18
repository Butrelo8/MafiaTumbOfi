---
title: Give each stop its content
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

Música and Redes have headings without content, tour dates are hardcoded empty, and touch users get no booking cue at the plate (src/pages/escena.astro:58-79; ticket 15 Resolution). Add Escuchar, working social links beside the cases, windshield dates with a useful empty state, and a discreet 'Toca la placa para escribirnos' cue at rear B. Copy in Spanish; client facts from research/contenido/.

Cost: 7-11 h; +0.005-0.015 MB entry, low risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- Every link works (Escuchar, socials, /wa); dates show or an empty state.
- Screenshots of each stop at 390 and 1440.
- visual: owner reads the copy.

```sh
bun test && bun run build
```
