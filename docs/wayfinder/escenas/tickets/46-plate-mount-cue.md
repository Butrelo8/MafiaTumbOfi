---
title: Mount the plate and put the WhatsApp cue beside it
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

At stop 4 the plate hangs like a bright white sheet. Fit a shallow dark backing to the bumper shoulders, set the face just proud and tint the white slightly (4A). Put "WhatsApp · Toca la placa" next to the plate on phones and a short "Escribir por WhatsApp" label on desktop (4B). Keep ticket 15's tap, `/wa`, `wa_click` and sound rules. Full finding, costs, files and API checks: `assets/40-mejoras-astra-r2.md` §4 (4A, 4B); screenshots `assets/40-astra-r2-shots/`.

## Done-check

- `bun test && bun run build`; phone entry under 3,000,000 bytes (`scripts/medir-peso.mjs`).
- Before/after screenshots of the stop at 390 and 1440 in `assets/46-plate/`.
- visual: owner checks it live.

## Resolution

Away run, 50 min budget, stopped early: the machine's load average was 25-34 and software-GL frames took several seconds, so no browser run reached stop 4. **Both changes are built and compile; neither has been looked at in a browser.**

**4B (commit `c96c4bb`).** `placaCue.ts` no longer watches `aria-current` with a 400 ms timer. `placaWhatsApp().revisar()` sets `data-placa` on `<html>` every frame from the same `elegible() && placa.parent` check that gates the raycast, and the cue follows that flag (plus coarse pointer, no reduced motion, gone after the first tap on the plate). Copy is now "WhatsApp · Toca la placa". On phones it takes the last 29 px of the 55vh gap under the plate, in front of the dates, and keeps its box while hidden (`visibility`, not `display`) so the dates never jump. On desktop the cue is not shown and the section Tecla reads "Escribir por WhatsApp" (`.solo-pc` / `.solo-tel` spans; phones keep "Contratar"). The header "Contratar" is untouched.

**4A (second commit).** `placaWhatsApp.ts`: the face material is tinted `0xe6e1d3`; a `BoxGeometry(.62, .33, PROFUNDO)` backing in dark `MeshStandardMaterial` sits behind the face with the face 6 mm proud; it joins the truck with the plate and is not a raycast target (`rayo.intersectObject(placa)` still tests the face alone). **`PROFUNDO = .06` m is a placeholder, not measured.** The ticket asks for the depth to reach the bumper shoulders; the measurement (`tmp/hombros.mjs`, rays from the plate edges along the plate's -z) never ran. Set it from the shoulder hit distances before judging the look.

```
bun test: 129 pass, 0 fail (3544 expects)
bun run build: ok; dist/escena/index.html carries "WhatsApp · Toca la placa" and "Escribir por WhatsApp"
```

The initial open gaps were phone entry size, screenshots, cue fit at 390, the 601–700 px label wrap, ticket 15's tap check, and the backing's look from approach angles. The recheck below closes entry size, screenshots, cue fit at 390, and ticket 15's tap check. The 601–700 px label wrap and live phone visual check remain open.

## Recheck (2026-12-20)

**Backing depth.** Shoulder rays from the plate edges along local −z hit `g63_carpaint` at 0.37101 m and 0.37109 m. The bottom midpoint hit at 0.35954 m; the top midpoint at 0.07102 m. `PROFUNDO = 0.365` m makes the rear reach both shoulders while leaving the face about 6 mm proud. The backing is not a raycast target.

**Browser check.** Fixed the recheck script's stale progress expectation (`#caja` is stop 3, progress 2), then passed at 390 and 1440: stop 3 cue hidden, stop 4 cue visible on phone and hidden on desktop, desktop action label present, one `/wa` stub and one `wa_click` per plate tap, zero audio contexts with sound off and one with sound on, and zero popup on a blank-area miss. Screenshots: `assets/46-plate/despues-{390,1440}.jpg`. The owner still needs to inspect the mount and cue live on a phone.

The final served phone-entry measurement is 2,333,913 B (limit 3,000,000 B); outside bake streams arrive after the first frame.
