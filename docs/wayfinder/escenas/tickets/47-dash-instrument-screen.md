---
title: A real G63 instrument glass at stop 1
type: build
status: open
assignee:
gate: owner picks a look
blocked_by: []
closed_as:
gist:
---

## Question

Stop 1's dash has one long glass (`g63_pantalla`), pale and blank, with the album card pasted on it and no gauges. Draw the
W463A's two 12.3-inch displays on it from real photos and pick a look. References (20 owner-video frames with source links,
contact sheet, realism notes): `~/cc-out/mto-dash-screen/`, outside the repo. Press photos were not obtained.

## Done-check

- The owner picks A, B or C from `~/cc-out/mto-dash-screen/comparativa-{390,1440}.jpg`.
- Wiring the pick: `bun test && bun run build`; phone entry under 3,000,000 bytes (`scripts/medir-peso.mjs`); retake
  `public/prototipo/r3-1-{h,v}.webp`.

## Resolution

Stills round (2026-12-26): built, not wired. `src/lib/vivoTablero.ts` draws the glass; the page does not import it.
`scripts/vivo-tablero-tomas.mjs` drops it into the running scene (Windows GPU) for stills and visibility masks.

**The glass.** Flat, 0.72 x 0.147 m, with a notch cut from its top left where the gauges go. The module lays one rounded
quad over it (1.5 mm proud) and hides the old card, which stays in place so the page's framing does not change.

| Look | Camera | Gauges seen, 1440 / 390 | Draw calls, 1440 / 390 |
|---|---|---|---|
| today | as is | none drawn | 110 / 99 |
| A faithful (two round dials) | as is | 13 % / 20 % of the gauge display: part of the rev dial, no speedometer | 110 / 99 |
| B speedometer moved right, next to the media screen | moved | whole speedometer | 113 / 97 |
| C central rev counter (AMG style), moved right | as B | whole central dial; mode grid and map hidden | 113 / 97 |

**B's and C's camera** (stop 1 only, lens unchanged): desktop 12 cm right and aimed 11 cm further left (about 13 degrees of
yaw); phone (`APERTURA_ANGOSTA`) 6 cm right, aimed 8 cm further left (about 9 degrees). With the same layout and today's camera
the speedometer shows 57 % / 79 %. A phone move of 12 cm brings the passenger's head into frame.

**Cost.** No network assets; all three looks are 4.6 KB of brotli JavaScript. Texture with mips: 2048x420 (4.6 MB) desktop,
1536x315 (2.6 MB) phone, against the card's 0.5 MB. Phone frame time was not measured.

**Smallest text on screen (CSS px), 1440 / 390:** A rev numbers 9 / 5; B speedometer numbers 8 / 4.7, digital speed 20 / 12;
C dial numbers 7.5 / 4.3, digital speed 23 / 13.

**Still less real than the photos:** the cabin is far brighter and warmer than a real one at night, so the screens do not
dominate; no screen light on the dash or hood; no leather brow over the glass or metal speaker beside it; dials are flatter
than the real chrome; no 3D truck on the media screen. 240 km/h as B's top mark is a drawing choice, not measured.

**If B or C is wired:** the camera change goes in `src/lib/vivoRuta.ts` (and `cameras.json` for desktop); the glass in
`src/lib/vivoPantalla.ts`. At 390 the strawberry then sits under "Saltar escena" behind the copy panel.
