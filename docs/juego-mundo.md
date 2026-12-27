# /juego/: the world beside the road

Direction: Astra's (`~/cc-out/director/mto-game-world/turn-1.json`), C on a base of A. This slice is 384 m, repeating:
open pasture (with the taco trailer), wooded cutting (with the overpass), tyre shop, toll plaza. Dry country (olive and straw), no palms, wide umbrella trees or cane fields (owner,
2026-12-27). Road furniture is made by code: guardrail, chevrons, the green MEXICO / VERACRUZ board, the overpass (lowest
beam 10.6 m, above the 9.6 m camera, so it never hides the road; its shade is a strip painted on the road).

Third round (`~/cc-out/director/mto-game-world/turn-2.json`): rock ledges in three strata, thorn scrub, the bridge's section
and the board follow its hex values. One override: the yellow chevrons stay (they are in the owner's photo).

## Code

- `src/lib/juegoOrilla.ts`: ground height, placement, tree groups, the village (`EDIFICIOS`, `poblado`, `plantasAldea`), tramo
  wrap, the oncoming car. Tests beside it (`juegoAldea.test.ts` for the village).
- `src/scripts/juego/aldea.ts`: the village as one mesh.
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

- Buildings are a list, `EDIFICIOS`: the model's name (`public/juego/<name>.glb`, one vertex-colour material, front +z,
  lit windows in the alpha), its reach from its middle (up to `ALCANCE_CASA`, 4 m) and, if it throws light, where its lamp
  is. A new building is one line there.
- `GRUPOS_CASA` are the level plots (ground repeats every 384 m slice). `poblado()` fills them from a fixed seed for 5 slices
  (1920 road m) before repeating: which groups stand, which plot is left open, the building, its distance, turn and paint
  (`tono`, the walls' and doors' hue). Plots no house is on stay as open ground.
- `plantasAldea()`: the mesquites, bare trees, bushes and agave that change with each pass.
- Houses, board and these plants are one mesh sorted along the road; only the stretch from 45 m behind to 250 ahead is drawn
  (`setDrawRange`): one draw call. The night is painted when it is built.
- It loads after the first Jugar. In that run it shows from 240 m past where the truck was, so nothing appears on screen; later
  runs have it from the first metre. On a portrait phone the far side is only in view far ahead (its carriageway fills the frame
  near the truck).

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
(`PUESTO`). Once a slice. It first shows on the second time round: it is never made to appear on screen.

Model notes: the night mask (vertex alpha) covers only the awning's edge, the counter's and the wall lamp; the window's
light is painted in the shader by a box in the model's space (`VENTANA`), with a glow and a pool on the ground.

## Tyre shop

Tramo 2, road 240, its middle 10 m past the white line on the dirt apron, turned 0.6 rad toward the drivers (`TALLER`). Once a
slice; it first shows on the second time round, like the trailer. In portrait it is in view from far off and leaves the frame's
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
