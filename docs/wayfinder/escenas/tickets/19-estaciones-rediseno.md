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
Step 1 decided (owner 2026-12-17): the mix, in rail order: 1 console → 2 roof cargo → 3 road with dates → 4 plate.
- Stop 1 is Kimi's "Consola encendida" framing on the G63's own console. The Tripo consoles are out (ticket 20).
- Stop 2 is Kimi's "Carga en el techo".
- Stop 3 is Astra's "Dónde andamos": the road ahead through the windshield, the tour dates, and a small booking plate on the
  dash. No screen truck; the owner dislikes it.
- Stop 4 is Kimi's "La placa".
- Short camera moves, little orbiting outside the truck. The portrait strip (real photos against the 3D models) is tried later.

Step 2: stills ready for owner pick: `docs/wayfinder/escenas/assets/19-stills/`, one portrait (`-v`, 1080×1920) and one
landscape (`-h`, 1920×1080) per view; cameras in `19-stills/cameras.json`; made by `blender/estaciones_stills.py`.
- `19-stop1-consola-{v,h}.png`: a, centre line at z 1.72, 22 mm. `19-stop1-consola-b-*`: lower, 24 mm, wider on the console.
- `19-stop2-techo-{v,h}.png`: a, oblique above the tailgate edge, 30 mm, the rooster sticker readable.
  `19-stop2-techo-b-*`: centre line, higher and behind, the whole load in one frame.
- `19-stop3-fechas-{v,h}.png`: a, inside the cab, 30 mm, plate on the dash. `19-stop3-fechas-b-*`: 35 cm farther forward, 34 mm.
- `19-stop4-placa-{v,h}.png`: a, 1.2 m ahead of the bumper, 35 mm. `19-stop4-placa-b-*`: low front three-quarter, 40 mm.
- The a-views move 2.16 m (1→2), 2.64 m (2→3) and 4.15 m (3→4). The last move is the longest because stop 3 is inside the cab.
- They are Workbench layout stills (no night lighting). The framing is calibrated against the live page: its opening camera
  projects the display, headlamp and plate to the same pixels. The page itself is the look reference.
- The dates and the plate's copy are DOM overlays, not in the stills; the dash plate is a copy of `vest_placa` (0.6×).
- Finding for stop 4: the real front plate (`u_placa_vz`, y 2.696) sits behind the bumper's perforated aluminium insert, so
  it is not readable from the front today; the plate stop needs it moved forward or the insert opened (new work, not done here).
- Finding for stop 1: the opening rail key in `vivoSecciones.ts` is at z 1.88, above the headliner (1.77), so the page's
  first view shows the roof lining across the top. Stop 1 here is at z 1.72, under it.

Still open: the owner's pick of a or b per stop, and the portrait strip.
