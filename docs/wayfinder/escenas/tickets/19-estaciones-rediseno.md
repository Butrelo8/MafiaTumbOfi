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

Round 3 picks (owner 2026-12-19): inside B opens the page (Música / Videos), then front three-quarter B with the band behind tinted glass (La banda), roof cargo 2A (Redes), and passenger-side rear 4B with the plate (Fechas / Contratación). Tour dates are DOM copy beside the truck, below it on narrow screens. The 2 → 3 transition is a cut. The implementation also cuts 1 → 2 and 3 → 4 to avoid crossing the body.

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

Step 2 picks (owner 2026-12-17): 1A, 2A, 3 no dash plate, 4 rear.
- Stop 1 is A (the owner saw no reason to prefer B for stop 2 either). Stop 3 loses the small booking plate: "the plate does not go
  in there". Stop 4 changes from the front plate to the rear of the truck.
- Stills, in `docs/wayfinder/escenas/assets/19-stills/`, each as `-v` (1080×1920) and `-h` (1920×1080); cameras in
  `19-stills/cameras.json`; made by `blender/estaciones_stills.py`:
  - `19-stop1-consola-{v,h}.png`: centre line at z 1.72, 22 mm.
  - `19-stop2-techo-{v,h}.png`: oblique above the tailgate edge, 30 mm, the rooster sticker readable.
  - `19-stop3-fechas-{v,h}.png`: inside the cab between the front seats, 30 mm, road through the windshield, no dash plate.
  - `19-stop4-trasera-{v,h}.png` (a): 1.7 m behind the tail, 1.05 m high, 35 mm: spare-wheel cover, G63 and AMG badges, tail lights.
    `19-stop4-trasera-b-{v,h}.png`: passenger-side three-quarter, higher, 32 mm, with the roof load in frame. A or B is still open.
- Moves between the a-views: 2.16 m (1→2), 2.64 m (2→3) and 3.6 m (3→4, straight back through the rear glass).
- They are Workbench layout stills (no night lighting). The framing is calibrated against the live page: its opening camera
  projects the display, headlamp and plate to the same pixels. The page itself is the look reference.
- The tour dates are a DOM overlay, not in the stills.
- Finding for stop 4: the G63 model has no rear plate. The bumper's flat centre panel (y -1.99, z 0.55-0.85) is where one would go,
  so a readable rear plate means a new object there (not done). The old front-plate stills are gone; the real front plate
  (`u_placa_vz`) sits behind the bumper's perforated insert, which is why they did not read.
- Finding for stop 1: the opening rail key in `vivoSecciones.ts` is at z 1.88, above the headliner (1.77), so the page's
  first view shows the roof lining across the top. Stop 1 here is at z 1.72, under it.

Step 2 closed (owner 2026-12-17): stop 4 is B, the passenger-side three-quarter. Add a rear plate object on the bumper's flat
centre panel; tapping it opens WhatsApp to book (today booking lives only in the page's Contratar button).

Still open: the portrait strip.

Step 2, round 3 (owner 2026-12-19; draft for review): “2 and 1. One shot on the inside.” The seated cast looks awkward from inside, especially backs of heads at the former stops 1 and 3. Use exactly one inside stop; all other stops are outside, with cast only as silhouettes through tinted glass. This supersedes the previous stop order, not the picks of roof 2A and rear 4B.

1. **Opening / Consola:** low between the front seats, tight on console and dash, shoulders at the edges; **Cabina / Música + Pantalla / Videos** remain here. A and B are framing candidates.
2. **Frente:** front three-quarter, band behind the dark windshield; **Costado / La banda**. A and B are framing candidates.
3. **Techo:** reuse the previous roof 2A stills and camera; **Caja / Redes**.
4. **Costado pasajero:** the chosen previous rear 4B camera, with rear plate; **Gira / fechas + Placa / Contratación**. Place the dates as a DOM overlay in the open space alongside the truck (below the image on narrow screens), clear of the plate and its booking hotspot.

For the A candidates in this order, straight-line camera distances are 4.33 m, 6.91 m and 2.71 m. These are camera-to-camera distances, not collision-free travel paths; the long second move and the interior-to-exterior transition need a route or cut designed and reviewed. Roof and rear picks retain their original cameras, and no page or bake changes are proposed here.

Round 3 picks (owner, 2026-12-22; Design Studio rounds `mto-19-inside-r3` and `mto-19-front-r3`): stop 1 is inside B, stop 2 is front B. The live rail already uses both: `src/lib/vivoRuta.ts:12` lists `19-r3-inside-b-v`, `19-r3-front-b-v`, `19-stop2-techo-v`, `19-r3-rear-b-v`. Still open: the portrait strip and the silhouettes-only check.

Visual review: the front windshield tint still leaves the driver’s eyes and hand discernible; the silhouettes-only check remains open. The round 3 stills and contact sheets are in `assets/19-stills/r3/`; see its README for methods and limitations.
