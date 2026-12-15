# Handoff: the roof net as a Blender cloth simulation (copingdrone, 2026-11-20 ~09:55, stopped at the context mark)

Task (cricketship, owner 09:29): net with physics / "act as an IRL net", baked into the build, straps likewise over the alien. Branch `cc/copingdrone`.
Nothing rebuilt or uploaded. The owner's `colocar-g63-carga.blend` was not opened or copied; all tests ran on a copy of the pipeline's `g63-rack.blend`
(same layout as `volcado-carga.json`): `E:\tmp\mto-carga-copingdrone\fisica\prueba.blend`.

## State: implemented, not yet good enough to be the default
`g63_carga.tender_fisica(piezas, alien, rg, padre)` (same return as `tender`): grid 5.5 cm (SIM_SUB 4 per 22 cm cell), starts as a tent (rim 10 cm outside the pieces,
ramp over the same 10 cm, +1.5 cm), six pinned hooks (side-edge vertices nearest each bar, at the bars' top), Blender cloth (tension 60, compression 20, shear 8,
bending 0.5, mass 0.25, damping 25/15/2, air 10, quality 12, 150 frames), colliders: the pieces, the three bars, a roof plane at `rg["zt"]`. Ropes = every 4th grid line,
pushed out of every solid to 12 mm (rope radius 7 mm + 5 mm; `_fuera`, an enclosed vertex goes up 1 cm at a time until free). Straps: 2-row cloth strips pinned on the bars,
colliders the alien (0 mm) and the pieces (14 mm), then the centreline pushed 6 mm off the alien and 12 mm off the pieces.
**Opt-in**: `g63_rack.py ... <dump> fisica`, `FISICA=1 scripts/vivo-g63.sh`, `g63_red_ajustar.py <out> fisica`. Default stays the analytic `tender` (verified again: all checks 0).

## Numbers, last run (settings above), `medir` on the copy
```
cuerda_dentro (exact: rope vertex enclosed by a piece, or closer than 0.7 r)   bolsa 0, dona 0, guitarra_a 0, guitarra_b 1, maleta_a 0, maleta_b 0, mochila 7   (target: all 0)
alien_red_encima 6 (target 0)   alien_hueco_min 2.3 mm (analytic 16.7 mm)   correa_dentro_alien 16 (target 0)   cruces none
settling: mean move in the last 10 frames 27.6 mm (net), 17-18 mm (straps); the largest single vertex 230 mm  -> NOT settled
```
Stills, roof stop camera (0.2,-3.6,3.7 -> 1.72,-0.25,2.3, lens 32, Workbench, 1440x900): `E:\tmp\mto-carga-copingdrone\fisica\roof-analitica.png` (before) and `roof-fisica.png` (after).
Earlier settings drape over the donut and sag to the roof between pieces as wanted (`f3-roof.png`).

## What to do next
1. Find why it does not settle (mean 2-3 cm per 10 frames with stable mean z): likely the free rim swinging, or the stiff/low-mass springs; try more frames, pin the rim to the bars in more places,
   `s.use_dynamic_mesh` off, higher `collision_quality`, or compare the last two frames by a position hash. Log with the `SIM frame` lines.
2. The alien: net vertices above alien vertices (6) and the straps inside it (16): give the net a collision on the alien in a first pass? (the brief wants the alien above the net, so instead raise the
   alien's gap by pushing the net ropes down under it, or let the straps' clearance run on the alien BVH after the push-out loop, which it does only once).
3. `cuerda_dentro` for guitarra_b 1 / mochila 7: the mochila is a bag with flipped normals; `_fuera` uses nearest point, the enclosed test uses six rays.
4. The piece raised 20 cm test (`g63_prueba_mover.py` on a copy, then `g63_red_ajustar.py <out> fisica`) has not been run.
5. Tri budget: the net was not counted on this run (analytic net 9,912 tris, straps 2,344); with 5.5 cm samples the ropes should be ~7k.
6. After it passes: turn the default to physics in `vivo-g63.sh` and rebuild on his save.

## Also done in this stretch
`medir` now counts "inside" exactly (a ray hits the piece in all six directions, or the rope's skin is closer than 0.7 r); the old bounding-box count stays as `cuerda_en_caja` (informational: a draped net sits in the box of a round piece).

## Queued, not started
Héctor's new cap (owner picked v1, the D logo): `/home/black/cc-out/mto-cast-gorras/decal_fbx/hector_D_decal.fbx`, decals in `/home/black/cc-out/mto-cast-gorras/decals_d/`; notes in
`~/.cache/cc-deck/reports/all/read/saltydrone-1795181488.md` and `/mnt/e/Cursor Projects/MTO-rektdrone/docs/handoffs/2026-11-18-caps-repaint.md`. Wire it into the cast bake; band-photo textures stay out of git.

## gotchas
- Cloth on a planar grid cannot hug a vertical wall (the grid's xy spacing fixes the vertices' spread; the pre-drape's 3.5 cm ramp gave 40 cm edges and a tangle) -> start as a tent whose rim is the rack hooks, a taut net not a wall-hugging one.
- medir's bounding-box test counts a draped net as "inside" a round piece -> an exact test (six-ray enclosure + distance to the surface) and the box count only as information.
- Rope vertices are the tube skin 7 mm from the centreline: centreline clearance must be radius + 5 mm for the skin to stay out of medir's 0.7 r band.
- A GPU=0 blender-run line that also renders is refused by the hook -> run the measuring and the rendering as two commands.
