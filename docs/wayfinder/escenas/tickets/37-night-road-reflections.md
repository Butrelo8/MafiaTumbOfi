---
title: Night road reflections and roadside rhythm
type: build
status: open
assignee:
gate:
blocked_by: [29]
closed_as:
gist:
---

## Question

After ticket 29 settles the environment: paint narrow warm road reflections across the cases, spare-wheel rim and bumper; give reflector posts a brief headlight response; bring occasional distant landmarks into the portrait sightline.

Cost: 5-9 h; D +0.10-0.20 MB streamed, P +0.05-0.12 MB, low-medium risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- Screenshots at stops 2 and 4 B at 390 and 1440, before and after.
- Phone entry under 3,000,000 bytes.
- visual: owner checks it reads as night road.

```sh
bun test && bun run build
```

## Resolution

All four effects are in place: warm roof/rear reflections, headlight flashes on the roadside reflectors, two procedural distant chapels created after the first frame, and low-FPS deactivation (the sweep fades and the landmarks hide).

`bun test`: 129 passed, 0 failed across 26 files. `bun run build`: passed.

Phone measurement from the final build (`node scripts/medir-peso.mjs http://127.0.0.1:4323/escena/`): entry 2,330,923 B of 3,000,000 B; after first frame 6,161,298 B. All five measured gestures requested 0 B.

Screenshots in `tmp/vivo/37/`: 12 top-level PNGs; `before-{390,1440}-{3,4}.png` and `after-pole-{390,1440}-{3,4}.png` show stops 3 and 4 before/after with a pole passing. I inspected all eight. `landmarks/390-stop2.png` and `landmarks/390-stop4.png` show the portrait landmarks. The low-FPS cutoff was not exercised on a physical phone.
