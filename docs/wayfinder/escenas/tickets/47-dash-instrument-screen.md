---
title: A real G63 instrument glass at stop 1
type: build
status: open
assignee:
gate: owner OKs the merge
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

**Built (2026-12-26/27).** The owner picked C ("build the AMG look with C", 2026-12-26). It is on `cc/uncdrone`, not merged.

- `src/lib/vivoTablero.ts` draws the glass in place of the old card; A and B are deleted. The card's mesh stays, unseen, as
  the framing anchor, still named `pantalla-release`. Album and title come from `catalog.json`; the band name is a literal.
- Glow: a shader patch on the dash materials (`derramarTablero`), no light and no extra draw call. Strength set by eye.
- Speed: `src/lib/vivoMarcha.ts`, the road's own speed in km/h drifting a few km/h. Only the dial redraws, at least 254 ms apart as
  measured, only at stop 1 at rest; canvas draw 0.5 ms and upload 0.4 ms at most. Still with Reduce Motion. Clock fixed
  at 23:47 so still and scene match.
- Desktop camera: C's, in `cameras.json` (`19-r3-inside-b-h`/`-v`). Phone camera unchanged.
- Draw calls at stop 1: 99 at 360 and 390, 108 at 768, 113 at 1440. Phone entry 2,777,965 B (main 2,768,484).
- Stills `public/prototipo/r3-1-{h,v}.webp` retaken.

**Checks.** `probar-r3.mjs`: every section passed on the Windows GPU (a temporary copy that only changes the browser launch).
`probar-stop1-flash.mjs`: unmodified under SwiftShader, 6 of 7 sizes passed and 1440x700 hit its 10-minute wait on a loaded
machine; on the Windows GPU all 7 passed. Shots and recording: `~/cc-out/mto-dash-screen/built/`.

**Needs a real device:** Safari's look and the frame time on an iPhone (the glow adds per-pixel work, not measured there).

### Stills round (before the pick)

`scripts/vivo-tablero-tomas.mjs` dropped each look into the running scene for stills and visibility masks.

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

**Still less real than the photos (as built):** the cabin is brighter and warmer than a real one at night, so the screens do
not dominate; the glow on the dash is subtle; no leather brow over the glass or metal speaker beside it; dials are flatter than
the real chrome. At one end of the desktop sway the "Sport+" header leaves the top edge; at 768 the driver's head covers part
of the gauge side. 240 km/h and the mode names are drawing choices. No rear-middle-seat photo was found, no frame was
identified as Progressive, and Sport against Supersport is not verified.
