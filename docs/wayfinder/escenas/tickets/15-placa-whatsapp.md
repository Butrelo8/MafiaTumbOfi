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

### Round 2 (2026-12-17, branch `cc/spaghettidrone`): the Veracruz face

Owner: "redo the plate with the Veracruz look". `placaWhatsApp.ts` no longer draws a canvas. The plate is the face that
`blender/placa_veracruz.py` already makes (white field, VERACRUZ heading, olive stepped fret in both top corners, faint crest
watermark, QR to `https://mafiatumbada.com/wa/5212283538827` (the number in `research/contenido/socials.ts`), MT-420-VER, MT
monogram in the national-seal spot, TRANSPORTE PRIVADO AUTOMOVIL, NOM-001-SCT-2-2016 slots, 14 mm corners, 3 mm rim, no real
national seals). The script's PNG (1200 × 600) is resized to 1024 × 512 and saved as `public/vivo/placa-veracruz.webp`
(35 kB, corners transparent, `alphaTest` .5). The texture loads with `TextureLoader` and the plate joins the truck when it
arrives, so it never blocks the entry. Plane stays .58 × .29 m (300 × 150 mm), same spot, same tap to `/wa`, `wa_click`,
tail-light flash and sound rule. To change the face: edit `blender/placa_veracruz.py`, run it, then
`uv run -q --with pillow python -I -c "from PIL import Image; Image.open('tmp/utileria/placa-veracruz.png').resize((1024,512), Image.LANCZOS).save('public/vivo/placa-veracruz.webp', quality=88, method=6)"`.

Row trace: `docs/design/DESIGN.md` › Scene prop, licence plate (owner approved 2026-11-13 03:36, extended 2026-12-17 with the live
file and script) → `docs/design/references.md` › Scene props, round 2 › placa (the owner's reference image, NOM-001 rows) and
› Stop 4 rear plate, round 2 (`user:` row, `refs-check.py --sections placa-trasera`: all five checks pass except
`row-cites-library`, which lists 16 older rows of other sections and none of this one) → `blender/placa_veracruz.py`.

```
tap on the plate (390 touch, 1440 mouse), sound off: popup /wa/5212283538827?text=..., POST /e {"id":"wa_click"} x1, AudioContext created: 0
same tap, sound on:                                   popup /wa/..., wa_click x1, AudioContext created: 1
tap beside the plate:                                 no popup, no event
hover flash (1440, writes to emissiveIntensity):      10.8 @932 ms, 3.6 @1052, 10.8 @1178, 3.6 @1292 = two pulses (baseline 3.6)
medir-peso /escena/ (390, 3x): entry_bytes=1883189 (limit 3000000); placa-veracruz.webp 35,590 bytes, only 320 of them before the entry cut
bun test: 162 pass, 0 fail; bun run build: ok
```

Not verified: `revisar.sh` web mode on `/escena/` died with a 30 s screenshot timeout (software GL, the live canvas); it is
the same page as round 1 apart from the plate texture. `slop-check.py src/pages/escena.astro`: no FAIL, one REVIEW (`pill-button`,
css:12, not touched by this ticket).

Screenshots from the stop 4 B camera: `assets/merge-check/1440-7-placa-parada4B.jpg`, `assets/merge-check/390-7-placa-parada4B.jpg`
(the round 1 shots are replaced; they are in git history). Data `assets/merge-check/placa-{390,1440}.json`.
At 390 the characters MT-420-VER stand about 19 px high and read; VERACRUZ is about 8 px and the fret, QR and legend line are
texture, not text. At 1440 the whole face reads, down to TRANSPORTE PRIVADO AUTOMOVIL at a slant.

**The plate alone no longer says "book here"** (round 1 said CONTRATAR). The words that do are in the DOM already
(Escribir por WhatsApp Tecla top left, Contratar fixed in the header), and at 390 they sit in the same screen as the plate.
Proposed, not built: when the camera settles at stop 4, a one-line caption under the Tecla, "Toca la placa para escribirnos",
removed on the first tap or when the camera leaves; the twin stays the Tecla.

### Re-check on the round 3 stops (2026-12-20)

Used the ticket's `placa.mjs` check with the current anchors (`banda` for stop 2 and `gira` for stop 4); the original `caja` / `placa` anchors targeted the prior rail and timed out before reaching the plate. At stop 4 B, `MT-420-VER` reads in both the 390 and 1440 stills. Tap with sound off at both sizes opened `/wa/5212283538827?...`, posted one `{"t":"click","id":"wa_click","p":"/escena/"}` to `/e`, and created 0 AudioContexts. Sound on created 1 AudioContext and posted one `wa_click`. Desktop hover logged 10.8 → 3.6 → 10.8 → 3.6 at 120 ms intervals (two pulses). Screenshots: `tmp/vivo/verify-r3/15-stop4-390.png`, `15-stop4-1440.png`.

The 390 off-plate control coordinate overlapped the visible DOM Contratar button, so its `/wa` popup is not evidence of a plate hit; the desktop off-plate point produced no popup. The required plate tap and sound-off checks pass.
