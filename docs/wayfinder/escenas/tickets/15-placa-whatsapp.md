---
title: Stop 4, a rear plate that books by WhatsApp
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

Owner 2026-12-17 (ticket 19, step 2): stop 4 is the rear of the truck, view B (passenger-side three-quarter, still
`docs/wayfinder/escenas/assets/19-stills/19-stop4-trasera-b-{v,h}.png`, camera in `19-stills/cameras.json`). The G63
model has no rear plate: add one as a new object on the bumper's flat centre panel (y -1.99, z 0.55-0.85), readable
from the stop 4 B camera. It is the booking hotspot.

**What it does.** On hover, the tail lights flash twice (120 ms pulses). On a click or tap, the horn sounds, but only if
the visitor turned sound on in the header. Then WhatsApp opens through the existing `/wa` counter route.

**The twin.** The DOM twin is the Tecla "Escribir por WhatsApp". **Contratar** stays in the fixed header the whole
time, so a booker never has to ride to the end.

Plan v2 §2, scene 6 row (now stop 4). Respect the page-first rule. Keep the phone entry budget (≤ 3,000,000 bytes,
`scripts/medir-peso.mjs`).

## Done-check

- A tap reaches `/wa` and is counted in `/e` (`wa_click`).
- With sound off, the horn never plays.
- The horn weighs 40 kB or less, or is synthesized.
- The plate reads from the stop 4 B camera: a still or screenshot at 1440 and 390.
- Screenshots at 1440 and 390.

```sh
bun test && bun run build
```
