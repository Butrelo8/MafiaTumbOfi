---
title: Land the seated cast (cc/deaddrone) and rebuild the live files
type: build
status: closed
assignee:
gate:
blocked_by: [02, 03]
closed_as: done
gist: seated cast built and on the vivo preview (heads 0 against the roof, front seats 0.15, headliner raised, belts follow); merge to main waits for the owner's OK
---

## Question

Bring `cc/deaddrone` 27afeee onto `main`. It already holds `cc/atedrone` 4457d2d and `cc/laggingdrone` 58dc35d: the
seated-pose solver, the hip and leg controls, Diego's wrist twist bones, and the lowered seats in `blender/g63_nuevo.py`.

1. Apply ticket 02's fix and ticket 03's file.
2. Run the whole `scripts/vivo-g63.sh` chain. The handoff warns that `g63-listo`, `g63-rack` and `vivo-g63` were not
   redone.
3. Fix the seatbelt (Mesh.261), which does not lower with the seats.
4. Redo the stop cameras that follow the cast, such as Diego's stop-4 shot cropping the top of Diego's head
   (`docs/handoffs/2026-11-20-g63-nuevo-rack.md`).
5. Upload to the `vivo` preview alias, then go to `main` with the owner's OK to merge.

Respect the page-first rule (map Notes).

## Done-check

- Solver table rerun: heads against the roof, 0 for all four; heads against the wheel or dashboard per ticket 02's
  pick; shins at 1 cm or less.
- Stills from the seat cameras and the stop cameras, before and after, at 1440 and 390, with `revisar` numbers.
- `public/vivo/` file sizes and draw calls per stop, before and after.
- TTFF on Fast 4G at 390, as the median of five, in the same session as the baseline (`scripts/medir-vivo.mjs`).
- The page logs no errors. `bun test && bun run build` passes.

```sh
bun test && bun run build
git merge-base --is-ancestor 27afeee HEAD
```

## Resolution

Ticket 03's file (`colocar-g63-sentados.blend`) does not exist on disk, so the owner picked option 2 (use the solver's placement, redone with the front seats 0.15 m).
`cc/deaddrone` 27afeee is merged into `cc/npcdrone` (`git merge-base --is-ancestor 27afeee HEAD` passes); the work is on that branch, **not on `main`: the merge waits for the owner's OK**.
Preview: `https://21456b87-mafiatumbada.bube-ncio8.workers.dev/escena` (alias `vivo`, version 21456b87). Work files: `E:\tmp\mto-npcdrone-04\`.

What changed (`blender/g63_nuevo.py`, `blender/props/g63_paradas.json`, `docs/g63-nuevo-dueno.md`):
- `ASIENTO_BAJA` default is now 0.15,0.15,0.12,0.12 (ticket 02, owner #69).
- Seatbelts (Mesh.261, 447 vertices) stretch with their seat: the buckle end follows with the seat base's pedestal ramp, the D-ring end (raw z 1.123) stays.
- Headliner raised (`FORRO`), because 0.15 puts the manager's head 3.5 cm and Héctor's 1.3 cm into it. Ray measure: headliner at z 1.77-1.82, outer roof at 1.90-1.93. Raised 5.5 cm over the manager and 2.5 cm over Héctor (full inside 0.18 m, smooth to 0.35 m); the gap left to the outer roof is 6.7 cm over the manager and 9 cm over Héctor. Mothership chose this (option 1 of the three offered).
- Cast re-solved (`--tope=20,20,25,45`), dumped (`volcado-sentados.json`), baked through the old exporter, then the whole `scripts/vivo-g63.sh` chain run (steps 1-6).
- The four stop-4 shots follow the new heads (head deltas manager +0.12 y -0.07 z, Héctor +0.01/-0.12, Alejandro 0/-0.09, Diego -0.03/-0.05). Diego's shot no longer crops the top of his head (`1440-banda-diego.png`, before/after in `E:\tmp\mto-npcdrone-04\antes` and `despues1`). Stop 1 (Cabina) camera was left as it was; all four heads are in frame.

Solver table (vertices inside the car, deepest point; same solver, same `--tope`):
```
                 before (0.20 seats, no headliner)     after (0.15 seats, headliner raised)
manager head     575 verts, 3.5 cm  (headliner)        0
manager hand     422, 2.9 cm (wheel)                   287, 3.3 cm (wheel)   <- open: hand on the wheel rim
héctor head      324, 1.3 cm (headliner)               0
héctor shin      25, 1.4 cm                            16, 5 mm
héctor thigh     -                                     62, 9 mm
alejandro        thigh 7 (1.1 cm), shin 13 (5 mm)      same
diego            thigh 22 (4 mm)                       same
heads vs roof    manager and Héctor nonzero            0 for all four
heads vs wheel / dashboard                             0
```
Open: the manager's hand is still 3.3 cm into the wheel rim (he grips it; the controls were not moved). Héctor's thigh is 9 mm into the cushion.

Measures (same session, `scripts/medir-vivo.mjs`, `SOLO_TTFF=1`, Fast 4G at 390, five interleaved runs; before = version 016866e9 `/`, after = 21456b87 `/escena`):
```
TTFF ms before   6423 5488 5336 5630 5428   median 5488   bytes 8,666,500
TTFF ms after    6001 4784 4814 4880 4859   median 4859   bytes 9,095,779
```
This machine runs ~1 s slower than the 4.5 s the earlier handoff measured, both are over the 4 s cap, and the two versions are different pages (the HEAD page vs the old one), so the 0.6 s gap is not the effect of this ticket. The asset delta is +429 KB.

`public/vivo/` sizes, bytes (glbs are git-ignored; before = the old alias):
```
file               before      after
escena.glb       1,692,856   1,706,760
reparto.glb      3,338,412   3,388,348
camion_extras.glb 1,146,816  1,154,852
mundo.glb          478,504     478,504
```
Draw calls per stop (`scripts/vivo-tomas.mjs`, 1440 / 390) are identical before and after except `banda-hector` at 1440 (64 -> 63). `390-parada2` is 93, over the cap of 90 in both.
Page errors: 0 before, 0 after. `bun test` 152 pass, `bun run build` passes.

Stills (1440 and 390): stop and member shots `antes`/`despues1`; seat cameras and the wide cabin view `asientos\antes-*` (the owner's 07:15 placement) and `asientos\despues-*`; side cuts `asientos\forro-*`. `revisar.sh` on every still (no `--ref`: with it, the moved cameras fail `align`, as they should): 17 of 20 seat stills pass, 10 of 10 stop stills pass; banding at 5.9-7.7 % fails on `antes-390-ancha`, `antes-390-cam_alejandro_asiento` and `despues-390-cam_alejandro_asiento`, flat Workbench grey that the "before" fails too.

Not verified: the manager's head is pitched forward about 25 degrees (the solver's relaxed posture), so his face looks down at the wheel in the side cut; whether the owner likes that is a taste call. Diego's wrist twist bones in the exported cast (`vivo_secciones_exportar.py` carries them only when the dump has them) were not inspected in the live page.
