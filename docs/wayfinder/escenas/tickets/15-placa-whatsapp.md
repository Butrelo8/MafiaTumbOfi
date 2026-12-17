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

## Resolution

Implemented a separate rear plate on the bumper, pointer activation, two tail-light pulses, a synthesized opt-in horn,
the WhatsApp Tecla, fixed Contratar and sound controls, and click tracking through `/e`. The plate uses the existing `/wa`
route. No audio file is downloaded. The scene module is isolated for the parallel rail changes.

Pending integration and verification: the current branch still has the old six-stop rail, so the selected stop 4 B camera
must be integrated before checking the plate. The mothership should capture 1440 and 390 screenshots at that camera and
verify plate legibility, tail-light pulses, pointer/touch activation, sound on/off and the `/wa` plus `wa_click` requests;
run `scripts/medir-peso.mjs` on the integrated phone entry and verify it stays at or below 3,000,000 bytes. Browser and
network interaction were not tested in this worktree. Ticket remains open until these checks pass.

### Integration check (2026-12-17, branch `cc/incognitodrone`, merged after 22 and 26)

The rail on this branch reaches the stop 4 B camera (`19-stop4-trasera-b`), so no debug camera was needed. Two fixes were
needed to pass the checks:
- The tail-light material (`web_luz_calavera`) lives in `parada-carroceria.glb`, which streams after the first frame, so
  `placaWhatsApp()` found no lights at start-up and the hover flash did nothing. It now looks the material up on the first
  flash, and `cargarExterior()` marks it `userData.solo` before the static merge (otherwise the merge folds it into the
  body's shared emissive material and a flash would drive the whole body).
- "CONTRATAR" at 78 px bold overflowed the plate's frame (C and R cut by the border); the three lines now pass a 440 px
  `maxWidth` to `fillText`.

```
tap on the plate (390 touch, 1440 mouse), sound off: popup /wa/5212283538827?text=... , POST /e {"id":"wa_click"} x1, AudioContext created: 0
same tap, sound on:                                   popup /wa/..., wa_click x1, AudioContext created: 1
tap beside the plate:                                 no popup, no event
hover flash (1440, every write to emissiveIntensity logged): 10.8 @653 ms, 3.6 @773, 10.8 @893, 3.6 @1013 = two 120 ms pulses (baseline 3.6)
on screen (luces.mjs + luces.py, value pinned at 3.6 / 10.8 / 3.6, lamp's brightest 300 px, mean RGB): both lamps 217,142,124 -> 217,181,166 -> 217,142,124
horn: synthesized (two oscillators), 0 audio bytes downloaded
entry_bytes with this branch merged: 1691387 (limit 3000000), see 22
```

Screenshots: `assets/merge-check/{390,1440}-7-placa-parada4B.jpg`, `1440-11-luces-{base-a,flash,base-b}.png`; scripts
`assets/merge-check/placa.mjs`, `luces.mjs`, `luces.py`; data `placa-{390,1440}.json`. Whole-box pixel diffs were useless (truck sway
changes more pixels than the flash), hence the lamp colour test. At 1440 the plate reads clearly. At 390 "CONTRATAR" reads (about 13 px high) while "MAFIA
TUMBADA" and "WHATSAPP" are 6-7 px and do not. The plate's look (cream field, sans lettering) is not the owner-picked
Veracruz plate of `docs/design/references.md` (placa rows, round 2) and is not traced in `DESIGN.md`: owner decision.
Ticket stays open for the owner's visual check.
