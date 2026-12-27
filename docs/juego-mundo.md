# /juego/: the world beside the road

Direction: Astra's (`~/cc-out/director/mto-game-world/turn-1.json`), C on a base of A. This slice is 384 m, repeating:
open pasture, wooded cutting, tyre shop, and a last stretch still to be a toll plaza. The shop is a grey box until its model
exists (concept art first, then Tripo). Dry country (olive and straw), no palms, wide umbrella trees or cane fields (owner,
2026-12-27). Road furniture is made by code: guardrail, chevrons, the green MEXICO / VERACRUZ board, the overpass (lowest
beam 10.6 m, above the 9.6 m camera, so it never hides the road; its shade is a strip painted on the road).

Third round (`~/cc-out/director/mto-game-world/turn-2.json`): rock ledges in three strata, thorn scrub, the bridge's section
and the board follow its hex values. One override: the yellow chevrons stay (they are in the owner's photo).

## Code

- `src/lib/juegoOrilla.ts`: ground height, placement, tree groups, tramo wrap, the oncoming car. Test beside it.
- `src/lib/juegoMallas.ts`: each tramo's mesh (ground, plants, rocks, fence, road furniture, the shop's box).
- `src/scripts/juego/camino.ts` (road and headlight pool), `cielo.ts` (sky, ridges, haze), `orilla.ts`.
- `scripts/juego/tomas.mjs`: the same moment on any build. `variantes.mjs`: the flat grey view.

The game no longer loads `/vivo/`'s road, pool, treeline or shop pictures; `/escena/` still does.

## Toll plaza (plan, not built)

1. Each lane runs through its own open booth, barrier already up; four islands (both edges and the two lane lines).
2. Where: road metres 320-348 of the slice (tramo 3), so the overpass at 336 m moves to another tramo. Then the drive loops.
3. Fair: `crearPista` gives no row of cars in the 48 m of `s` (60 road metres) before the booths, and one coin trail a lane.
4. `s` and road metres differ (road = 1.25 s); the slice comes back every 307.2 m of `s`. Cars may roll through: same lanes.
5. Beside the islands (0.4-0.7 s by speed) a swipe is held, done on the way out (next row leaves room); islands never hit.
6. Camera is at 9.6 m: any roof or beam over our lanes starts at 10.6 m or higher, or there is none.
7. Draw calls: 0 more if it is vertex colour, merged into the tramo mesh; 1 more with a texture. No room for over 2.
8. Model: island with booth as one node (we repeat it), barrier arm up, gantry apart; island at most 0.9 m wide, 12 m long.
9. Model: booth at most 3 m tall, about 3,000 triangles an island, one material, under 60 KB or it loads after the start.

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
