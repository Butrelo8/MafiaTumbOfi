---
title: Build the four-stop scroll rail without crossing the truck
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

Ticket 19 step 4. The preliminary rail (src/scripts/vivoSecciones.ts:143-175) crosses the headliner, roof, cargo and rear glass between stops (audit table: console→roof 16-21 %, roof→windshield 69-83 %, windshield→rear B 48 %). Hold each approved camera (docs/wayfinder/escenas/assets/19-stills/cameras.json) at rest, move in the middle half of each section with reversible easing, hide the cabin/exterior crossings behind motivated cuts at dark edges, keep native scroll, anchors, keyboard, history, skip links and Contratar. Never advance readiness on a failed download (the .finally() at vivoSecciones.ts:200-207). Replace the six-camera tests (vivoRuta.test.ts:6-36, probar-riel-scroll.mjs:26-39). Rail detail: audit section 'How the rail should feel'.

Cost: 12-18 h; +0.005-0.015 MB entry, low risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- A swept-path check against the decoded GLB triangles reports 0 visible collisions.
- Screenshots at rest at all four stops at 390 and 1440 match the 19-stills framing.
- visual: owner scrolls the rail.

```sh
bun test && bun run build
```
