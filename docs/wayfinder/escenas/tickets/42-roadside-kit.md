---
title: Finish the near roadside kit (shrubs, kilometre boards)
type: build
status: open
assignee:
gate:
blocked_by: [26, 37]
closed_as:
gist:
---

## Question

Ticket 26 added posts, fence bays and the distant tire shop. Kimi's near-field kit also had low shrubs and kilometre
boards every 6–12 m, and occupied horizon cards (town windows, utility silhouettes, occasional services). Add the shrubs
and boards as instanced opaque repeats in `vivoRoadside.ts` (same 768 m verge, staggered gaps), and one or two narrow
baked horizon cards if ticket 37's landmarks leave room. Keep fog culling and the ~150-instance phone cap. Files:
`src/scripts/vivoRoadside.ts`, `blender/vivo_bake.py` (cards), `public/vivo/`.

Cost: Kimi's estimate D +0.20–0.50 / P +0.10–0.25 MB streamed, 3–5 draw calls, 6–10 h (kit) + 6–12 h (cards)
(`assets/19-mejoras-kimi.md`, "Near-field roadside kit", "Occupied horizon layers").

## Done-check

- Streamed bytes added, desktop and phone; phone entry under 3,000,000 bytes.
- Stills at stops 2 and 4 at 390 and 1440 with the kit passing.
- visual: owner checks speed reads from the verge without the scene looking busy.

## Resolution

Shrubs (olive polygon cards at x ±9, 51 per side per 768 m, staggered) and kilometre boards (8 per 768 m, alternating sides
at x ±9.5) are instanced opaque repeats in `vivoRoadside.ts`, bucketed in 192 m chunks like the posts and fence bays, so they
fog-cull with them. Each board has a rounded vertical white SII-15-style face, black `km` label and stacked digits, with an
instanced support. The 32 boards occupy 16 chunk meshes; one sits at x=-6, z=-7 to make it readable at stop 4. The final
390 and 1440 stop 4 stills show `km 240`: `assets/42-roadside/after-km-final/390-stop4.jpg` and
`assets/42-roadside/after-km-final/1440-stop4.jpg`. No horizon card was started. The tire shop is now two panels: stop 4
keeps the left-hand one (x -45, z -67..-37, 8 m tall) and stop 2
gets its own at x 39, z 21..49, 7 m tall. Stop 2 looks back over the truck's left side; a first try at x 47 landed behind the
treeline card at x 40 and was hidden, so the shop has to stay in front of the cards (x 40 and -46). Step 2, the horizon
card, was not attempted.

```
Final combined checks:
  bun test: 136 pass; bun run build: ok
  entry_bytes=2334121  limit=3000000  pass; after_bytes=6228871
  vivoSecciones.T8OYsn0U.js 151484 B (phone entry)
  kilometraje.svg 494 B transferred after the first frame (801 B source)
  gesture 1..5: 0 B each, limit=1048576 B, pass
  probar-r3: 360, 390 and 1440 captured stops 1–4; rear move, cover and failure injections passed
The overall entry includes other open tickets and is not isolated to ticket 42. Desktop streaming was not measured separately.
```

Stills in `assets/42-roadside/` (`{390,1440}-stop{2,4}.jpg`, phase 0 because the capture runs with `?f=0`):
- 1440 stop 4: the shop reads clearly (LLANTERA sign, lit front) at the upper left. 390 stop 4: it reads at the left.
- 1440 stop 2: the shop reads behind the truck's left side (sign, windows, tyre emblem), partly under the text panel and the
  "Saltar escena" button. 390 stop 2: only a sliver of the building shows at the left edge; the truck fills the portrait frame.
- Earlier kilometre boards were not recognisable (thin, fogged, mostly off-frame); the new stop 4 captures above verify the updated board.
- Shrubs are visible at stop 4.
- The stop 4 stills were captured before the stop 2 move; the stop 4 shop code did not change.
- Not verified: motion density (how fast the verge passes, whether it looks busy), and the 150-instance phone cap was not counted in a run.

## Follow-up measurements (2026-12-21)

- At 390 px, the earlier board digits measured about 6 px and the board was visible in 1/10 sampled frames. After the visibility fix, all three digits are at least 14 px in 5/7 frames where the board is in frame; the board is visible in 7/10 frames. A scene overlay covers two digits in sample 5.
- At 1440 px, no earlier digit baseline was recorded. The board is visible in all 10/10 sampled frames, with digits measuring 42–52 px.
- The current `/escena/` entry is 2,334,000 B against the 3,000,000 B limit. Gestures 1–5 each transfer 0 B against the 1,048,576 B limit.
- Frame positions, digit measurements, and captures: `assets/42-roadside/after-km-v2/measurements.tsv`, `390-stop4-board.png`, `1440-stop4-board.png`, `390-stop4-10-frames.png`, and `1440-stop4-10-frames.png`.
