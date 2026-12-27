# /juego/: the world beside the road

Direction: Astra's (`~/cc-out/director/mto-game-world/turn-1.json`), C on a base of A. This slice is 384 m, repeating:
open pasture (with the taco trailer), wooded cutting (with the overpass), tyre shop, toll plaza. Dry country (olive and straw), no palms, wide umbrella trees or cane fields (owner,
2026-12-27). Road furniture is made by code: guardrail, chevrons, the green MEXICO / VERACRUZ board (road 84), the overpass (lowest
beam 10.6 m, above the 9.6 m camera, so it never hides the road; its shade is a strip painted on the road).

Third round (`~/cc-out/director/mto-game-world/turn-2.json`): rock ledges in three strata, thorn scrub, the bridge's section
and the board follow its hex values. One override: the yellow chevrons stay (they are in the owner's photo).

## Code

- `src/lib/juegoOrilla.ts`: ground height, placement, tree groups, the village (`EDIFICIOS`, `poblado`, `plantasAldea`), tramo
  wrap, the oncoming car. Tests beside it (`juegoAldea.test.ts` for the village).
- `src/scripts/juego/aldea.ts`: the village as one mesh, and the dot-by-dot fade.
- `src/lib/juegoMallas.ts`: each tramo's mesh (ground, plants, rocks, fence, road furniture).
- `src/lib/juegoPlaza.ts`: the plaza's shapes made in code, and the booth and arm cut out of `caseta.glb`. Test beside it.
- `src/scripts/juego/props.ts`: loads `tacos.glb`, `caseta.glb`, `llantera.glb` and `trailer.glb` after the first Jugar, each
  on its own (one that fails only leaves the road without it), lights and places them. Every glow by the road is one mesh.
- `src/scripts/juego/camino.ts` (road and headlight pool), `cielo.ts` (sky, ridges, haze), `orilla.ts`.
- `scripts/juego/tomas.mjs`: the same moment on any build. `variantes.mjs`: the flat grey view. `probar.mjs <server> <out>
  plaza,camion`: crosses the plaza in each lane, and drives a long run among the trailer trucks, in the real browser.

The game no longer loads `/vivo/`'s road, pool, treeline or shop pictures; `/escena/` still does.

## The two sides

They are never mirrored. Ours (right): scrub clumps and bushes, rolling field, the cutting. The far side (left): a flatter
plain, two low flat-topped rises (e 24-38), a dry wash with a pale bed and stones (road 190-213), loose stones, more agave
and a planted agave field in rows over the pasture.

## Village

All of it is in `juegoOrilla.ts`.

- `EDIFICIOS`: each model (`public/juego/<name>.glb`, one vertex-colour material, front +z, lit windows in the alpha), half
  its width and depth, its lamp if it throws light, and up to what height its paint may change.
- `LUGARES`: small places (shop with a house and the painted wall, chapel with houses, long house with the old pickup, houses,
  corn with cows). A low thing stands before the tall one of its mark (negative `dd`), or the driver never sees it.
- `SITIOS`: two marks a slot. Ours: right behind the guardrail (e 7.4, a fifth larger than life, on level dirt yards), which
  is what a portrait phone sees. The far side's stand behind its fence (e 11.2).
- `PASADAS`: which place each slot holds on each of 5 slices (1920 road m); no place is on a side two passes running. The seed
  turns, nudges and paints them.
- The first game starts on pass 1; each new game starts a pass further on (`salto` in `props.ts`).
- `POSTES`: power poles every 32 m on the far side's verge. `plantasAldea()`: the trees and low plants that change with each pass.
- All of this is one mesh sorted along the road, of which only 45 m behind to 250 ahead is drawn: one draw call. It is built
  a stretch at a time after the first Jugar (`aldea.ts`) and fills in dot by dot over 40 m of road, as do the shop, the trailer
  and the billboard (`fundir`). The plaza alone still waits until it has been out of view.
- The billboard (`ESPECTACULAR`, road 362) is its frame and picture in one mesh; `ARTE` is the only place its cover (`public/juego/portada.webp`, cropped to its own red title)
  and words are named: now the single "Una noche más".

## Overpass, hills and tree line

The overpass's concrete (8 m pours, stains, cracks, old paint blots with no letters, warm light from below, dirt at the piers)
is drawn at load into one canvas with the two boards (`ATLAS`), so the solid roadside is one material. The far ridges have
night colour, haze and lit spurs (`cielo.ts`); the tree line's colour runs smoothly along it, its gaps taper and its nearer
row has round crowns.

## Toll plaza

Road metres 324-338 of the slice (`PLAZA`, tramo 3); the overpass moved to the cutting (road 150).

- Islands on the two lane lines and both edges, 0.9 m wide, a booth on the driver's side of each lane, 2.6 m clear in
  every lane. Barriers lift from 62 road metres out and are up at 32 (always up with reduced motion). Our carriageway only.
- From `caseta.glb` only the booth, the post and the arm are used: its slab covers the lane and its roof is 4 m up, below
  the camera. Islands, canopy, columns, booth roofs and lamps are code. The canopy is at 10.6 m (the camera is at 9.6), so
  a landscape screen never shows it: its view ends below the horizon.
- No car and no pickup from 48 m of `s` before the islands until a row's distance past them (`LIBRE`: 211 to 312 m of
  every 307.2). The traffic gap holds even if the models never arrive.
- A swipe that would still be moving beside the islands is held, only the latest one, and made once the tail is out
  (`volante`). Islands are never hit.

## Taco trailer

Tramo 0, road 72, 4.1 m past the white line, behind the guardrail on a level dirt pad, turned 0.3 rad to the road
(`PUESTO`). Once a slice. If it arrives when already near, it fills in dot by dot.

Model notes: the night mask (vertex alpha) covers only the awning's edge, the counter's and the wall lamp; the window's
light is painted in the shader by a box in the model's space (`VENTANA`), with a glow and a pool on the ground.

## Tyre shop

Tramo 2, road 240, its middle 10 m past the white line on the dirt apron, turned 0.6 rad toward the drivers (`TALLER`). Once a
slice; like the trailer, it fills in dot by dot if it arrives when near. In portrait it is in view from far off and leaves the frame's
right side as it comes near. The sign's name is painted at load, in Archivo, on a strip added under the model's texture: no
draw call of its own. It replaced the grey shed and the blank board by the road.

## Trailer truck

`CAMION` in `juegoPatrones.ts`; test beside it. Right lane only. Its place on screen is `(d - s) * 1.15`, so it comes a little
faster than the cars (it is slower on the road). The first one is after 340-400 m of `s`, then one every 420-720 m. Hit box and
gaps use its 16 m. From 24 m of `d` behind its own to 42 past it the right lane holds nothing else, the rows beside it hold one
car at most, and the next row waits a full gap past it. None where it would be beside the plaza. No truck until its model is in.
Its wheels turn and are painted by the cars' shader; its lamps are the model's alpha mask, plus the cars' red pools. There is no
near-miss bonus in the game; the pass sound is timed to the trailer's back half.

## Draw calls

Limit 110. Flat glows and the bridge's shade use `forceSinglePass` (three draws a transparent two-sided mesh twice), and the
props' glows are one instanced mesh (64 at most).

## Photos (reference only, none shipped)

Numbers are those of the contact sheet `~/cc-out/mto-juego/mundo/fotos-referencia.jpg` (Astra cites them).
Flickr pages: `https://www.flickr.com/photos/<id>`.

Night, street or road, Veracruz (6; the brief asked for 8, and no more were found on Flickr or Wikimedia):

| n | What | Page id | Licence |
|---|------|---------|---------|
| 01 | Fortín-Orizaba federal road, lamps in the hills | `7744614@N04/8216498965` | CC BY-NC-ND |
| 02 | Coming down the cumbres toward Veracruz, light trails | `11069977@N06/2237946934` | CC BY-NC-ND |
| 04 | Corner shop, Tlapacoyan | `28820833@N03/5439740866` | CC BY-NC-ND |
| 05 | Churro stall, Tlapacoyan | `28820833@N03/5422087837` | CC BY-NC-ND |
| 12 | Street and lamps, Coatzacoalcos | `49642095@N04/6274049967` | CC BY-NC-SA |
| 18 | Lit street, Xalapa | `12519225@N03/15549206805` | CC BY-NC-SA |

Daytime, used only for land shape and plants: 07, 09 (`58157206@N02/23748254306`, `/23406427739`, San Andrés Tuxtla road,
CC BY-SA), 08 (`58157206@N02/23146218534`, Montepío road, CC BY-SA). Night, Veracruz, not a road: 10, 11 (Cumbres de Maltrata,
`51699823@N00/342802677`, `/346102144`, CC BY-NC-ND). The rest of the sheet (03, 06, 13-17) is off subject or not Veracruz.
