# Handoff: the roof net settled by physics, now the default (youdrone, 2026-11-20 ~10:35)

Successor of `2026-11-20-red-fisica.md`. Branch `cc/youdrone`; nothing merged, pushed, rebuilt or uploaded. The owner's `colocar-g63-carga.blend` was not opened.
All tests ran on copies of the pipeline's `g63-rack.blend` in `E:\tmp\mto-carga-youdrone\` (`prueba*.blend` inputs, `final-*.blend` outputs, `*.log`).

## What changed
`g63_carga.tender_fisica` no longer uses Blender's cloth modifier. Blender cloth plateaued at 17-37 mm of mean move per 10 frames from 150 to 400 frames,
with collider thickness 0 and 10 mm alike (movers 100+ mm from any collider), so it was replaced by a small position-based rope solver (`_relajar`):
ropes may go slack but never stretch past their cut length (3 % slack), gravity, damping, contact with the pieces, bars, roof and alien by a swept ray plus a
nearest-point push (needs no normals, so the flipped mochila is harmless). It steps until 40 steps in a row move the points under 0.1 mm per 10 steps.
The alien is a ceiling over the net (the start state is clamped under its underside). Straps: a chain pinned on the bars, cut 1.5 % short, resting on the highest
of the pieces' tops and the alien across the ribbon's width, same solver. `_fuera` now loops until clean (enclosed points go up first).
**Default**: `g63_rack.py` and `g63_red_ajustar.py` use physics; the 4th / 2nd argument `analitica` (or `ANALITICA=1 scripts/vivo-g63.sh`) keeps the formula drape `tender` as the fallback.

## Numbers (`medir` + the solver's own log)
```
case                    steps  mean move/10  inside(any)  alien_red_encima  correa_dentro_alien  cruces
base                    1031   0.070 mm      0            0                 0                    none
donut raised 20 cm       735   0.068 mm      0            0                 0                    none
mochila raised 20 cm    1086   0.060 mm      0            2                 0                    none
analytic (fallback)      -     -             0            0                 0                    none
```
Straps settle in 114 and 157 steps (0.015 / 0.023 mm). Roughly 80 s of Blender per net.
The mochila case fails `alien_red_encima` by 2 samples (3-5 mm): its top (z 2.51) is above the alien's lower rim (2.46) at the nose, so the net has to pass over a ledge of the alien; it is a layout conflict, not a solver miss. The bolsa raised 20 cm goes through the alien itself (194 overlaps, `cruces`).

## Not verified
- `g63_rack.py` end to end: `blender/assets/carga-nueva/*.glb` (the prepared pieces) are not in this checkout or in `MTO/`, so `G.traer()` fails here. `tender_fisica` has the same signature there; the net was run through `g63_red_ajustar.py` on a pipeline-made `g63-rack.blend`.
- No rebuild into `public/vivo/` (shared `E:\tmp\mto-g63-nuevo` untouched). The net is a bit heavier than the analytic one; count tris on the next rebuild (`G63 RACK red tris`).
- Look: Workbench stills only. The straps do not show orange in Workbench.

## gotchas
- Blender cloth never settled (limit cycle of the free edges and contacts, not fixed by frames or collider thickness) -> a PBD rope net with unilateral length constraints and swept-ray contact settles by construction.
- Environment variables set on the WSL side do not reach `blender.exe` (the first two "variants" re-ran the same settings) -> pass parameters after `--`.
- `g63_prueba_mover.py` needs the object's real name (`k3_dona.004`, `k3_alien.004` in this copy), `k3_dona` alone raises KeyError.
