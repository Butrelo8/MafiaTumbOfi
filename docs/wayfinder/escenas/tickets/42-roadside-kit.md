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
at x ±14) are instanced opaque repeats in `vivoRoadside.ts`, bucketed in 192 m chunks like the posts and fence bays, so they
fog-cull with them. The tire shop is now two panels: stop 4 keeps the left-hand one (x -45, z -67..-37, 8 m tall) and stop 2
gets its own at x 39, z 21..49, 7 m tall. Stop 2 looks back over the truck's left side; a first try at x 47 landed behind the
treeline card at x 40 and was hidden, so the shop has to stay in front of the cards (x 40 and -46). Step 2, the horizon
card, was not attempted.

```
bun test: 134 pass; bun run build: ok
node scripts/medir-peso.mjs http://127.0.0.1:4872/escena/ (static preview, phone)
  entry_bytes=2332506  limit=3000000  pass
  vivoSecciones.CO_y0VUx.js  149843 B (entry)
  llantera.webp               17525 B (after the first frame; asset unchanged)
streamed bytes added by this ticket: no new files, code only (inside vivoSecciones.js).
  Not isolated: the entry was 2330056 at the ticket 26 re-check, but main has moved since (37, 40, 41, 45, 46).
desktop: same script and asset; not measured separately.
```

Stills in `assets/42-roadside/` (`{390,1440}-stop{2,4}.jpg`, phase 0 because the capture runs with `?f=0`):
- 1440 stop 4: the shop reads clearly (LLANTERA sign, lit front) at the upper left. 390 stop 4: it reads at the left.
- 1440 stop 2: the shop reads behind the truck's left side (sign, windows, tyre emblem), partly under the text panel and the
  "Saltar escena" button. 390 stop 2: only a sliver of the building shows at the left edge; the truck fills the portrait frame.
- Kilometre boards are not recognisable in any still (thin, fogged, mostly off-frame). Shrubs are visible at stop 4.
- The stop 4 stills were captured before the stop 2 move; the stop 4 shop code did not change.
- Not verified: motion (how fast the verge passes, whether it looks busy), and the 150-instance phone cap was not counted in a run.
