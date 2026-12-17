---
title: Redesign the stations around the console and the band, close to the truck
type: grilling
status: open
assignee:
gate: owner
blocked_by: []
closed_as:
gist:
---

## Question

Owner 2026-12-17: the six stops (1 Cabina, 2 Caja, 3 Pantalla, 4 Costado, 5 Gira, 6 Placa) move the camera too much "all over the place", and the screen stop where the video plays (3 Pantalla) is awkward and is dropped in its current form. Redo the stations:

- Build them around the fuller truck model and the console (the Tripo console and roof console, 2f0c202; `public/vivo/camion_extras.glb`).
- Keep the camera close to the truck, where the band members are; little or no orbiting outside it.
- Fewer stops, closer together, so camera moves are short and each stop can be baked and streamed on its own.
- The opening scene changes too (ticket 10 dropped); the first stop is also the page's opening view.

Phone target (owner: interactive and smooth on mobile, not a video): live three.js on a fixed scroll rail plus tap hotspots, lighting baked into textures (unlit materials on phones), KTX2 textures and Draco/meshopt geometry, first download ≤ 3 MB, next stop streamed while on the current one, DPR capped ~1.5-2 and lowered when fps drops. A pre-rendered video only as a fallback for phones that fail an fps check. This answers Life-OS decision #83 with the live, slimmed option once one baked stop is measured.

The two stop drafts are `docs/wayfinder/escenas/assets/19-estaciones-astra.md` and
`docs/wayfinder/escenas/assets/19-estaciones-kimi.md`.

## Options

- Astra's three in-cab stops: console/music, portraits, then road/dates and dash plate (`docs/wayfinder/escenas/assets/19-estaciones-astra.md`).
- Kimi's four close holds: console, roof cargo, convoy/dates, then front plate (`docs/wayfinder/escenas/assets/19-estaciones-kimi.md`).
- Mix: console → roof cargo → road with dates → plate.

## Steps (owner gates)

1. Station list: 3-5 stops with what each shows and its copy section (draft for the owner).
2. Layout stills of each stop from the planned camera, in the current scene (Eevee/Workbench, no paid gen); the owner picks.
3. One stop baked and measured: Mac WebKit pass at iPhone size, then the owner's iPhone.
4. The rest of the stops, then retire ticket 09's six-anchor rail for the new one.

## Done-check

- The current direction and remaining stop-set pick are recorded here; the final stop set is still open.
- Layout stills for the chosen set are reviewed and the owner's pick is recorded here.
- Step 3: fps on the owner's iPhone and the stop's download size, with the script used.

## Resolution

Step 1 (work in progress; owner 2026-12-17): Ticket 10 is dropped, as recorded in
`docs/wayfinder/escenas/tickets/10-apertura-cycles.md`. Band-member camera buttons are dropped (already recorded in
`docs/wayfinder/escenas/tickets/09-riel-scroll.md` and `docs/wayfinder/escenas/tickets/10-apertura-cycles.md`). Both
stop drafts are in. Try the portrait strip with real photos and with the 3D models; the small booking plate on the dash
is approved. Phones use live 3D with baked lighting and an entry budget of ≤ 3,000,000 bytes; this answers Life-OS
decision #83 after one baked stop is measured. The Kimi upgrade list (`docs/wayfinder/escenas/assets/19-mejoras-kimi.md`)
is pending.
Still open: which stop set above.
