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

| Look | Camera, 1440 / 390 | Gauges seen, 1440 / 390 | Draw calls, 1440 / 390 |
|---|---|---|---|
| today | as is | none drawn | 110 / 99 |
| A faithful (two round dials) | as is / as is | 13 % / 20 % of the gauge display (about 75x166 / 49x90 CSS px box): part of the rev dial, no speedometer | 110 / 99 |
| B speedometer moved right, next to the media screen | moved / as is | speedometer: all of it (117x146 px box) / 79 % (61x87 px box) | 113 / 99 |
| C central rev counter (AMG style), moved right | moved / as is | central dial: most of it on the phone, all on desktop; mode grid and map hidden | 113 / 99 |

**Sway ends** (speedometer of B). Desktop: whole at rest and at one end; at the other about 4 px of the rim leave the top of
the screen. Phone, today's camera: 79 % at rest, 97 % and 68 % at the two ends.

**B's and C's desktop camera** (stop 1 only, lens unchanged): 12 cm right and aimed 11 cm further left (about 13 degrees of
yaw). It opens one small black sliver beside the console. With today's desktop camera the speedometer shows 57 % and the copy
panel covers the digital speed.

**Phone camera: keep today's.** An optional move (6 cm right, aimed 8 cm further left) shows the whole speedometer but opens
black gaps in the floor beside the console (`stills/B-390-camara-6cm.png`), and the strawberry slides under "Saltar escena".
12 cm brings the passenger's head into frame.

**Cost.** No network assets; all three looks are 4.6 KB of brotli JavaScript. Texture with mips: 2048x420 (4.6 MB) desktop,
1536x315 (2.6 MB) phone, against the card's 0.5 MB. Phone frame time was not measured.

**Smallest text on screen (CSS px), 1440 / 390:** A rev numbers 9 / 5; B speedometer numbers 8 / 5.5, digital speed 20 / 14;
C dial numbers 7.5 / 5, digital speed 23 / 16.

**Still less real than the photos:** the cabin is far brighter and warmer than a real one at night, so the screens do not
dominate; no screen light on the dash or hood; no leather brow over the glass or metal speaker beside it; dials are flatter
than the real chrome; no 3D truck on the media screen. 240 km/h as B's top mark is a drawing choice, not measured. No
rear-middle-seat photo was found, no frame was identified as Progressive, and Sport against Supersport is not verified.

**If B or C is wired:** the desktop camera change goes in `src/lib/vivoRuta.ts` and `cameras.json`; the glass in
`src/lib/vivoPantalla.ts`. `cc/laggingbit` has uncommitted edits in `vivoRuta.ts` (cast visibility, not the poses); the
offsets above are against `d824766`.
