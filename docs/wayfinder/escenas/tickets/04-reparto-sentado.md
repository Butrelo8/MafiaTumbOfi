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
`cc/deaddrone` 27afeee is merged into `cc/npcdrone` (`git merge-base --is-ancestor 27afeee HEAD` passes). The work is on that branch and **not on `main`: the merge waits for the owner's OK**.
Preview: `https://a69df6e1-mafiatumbada.bube-ncio8.workers.dev/escena` (alias `vivo`; the scene is on `/escena` now, the root is the Gótico home). Work files: `E:\tmp\mto-npcdrone-04\`.

**Where the built files are.** `public/vivo/*.glb`, `draco/`, `coche_*.glb`, `arco_c.glb` and `portico_b.glb` are git-ignored: merging the branch carries only `public/vivo/vivo.json`. The final set is in `E:\tmp\mto-npcdrone-04\final-vivo\` (and in this worktree's `public/vivo/`); `draco/`, `coche_*`, `arco_c` and `portico_b` were taken byte for byte from the old preview. The git-ignored roof-load pieces (`blender/assets/carga-nueva/`) were regenerated in this fresh worktree with `carga_texturas.py`, `carga_atlas.py` and `carga_preparar.py` (`E:\tmp\mto-npcdrone-04\preparar_carga.sh`).

What changed (`blender/g63_nuevo.py`, `blender/props/g63_paradas.json`, `docs/g63-nuevo-dueno.md`):
- `ASIENTO_BAJA` default is now 0.15,0.15,0.12,0.12 (ticket 02, owner #69).
- Seatbelts (Mesh.261, 447 vertices): the buckle end follows its seat with the seat base's pedestal ramp, the D-ring end (raw z 1.123) stays. **Not verified against the seat surface**: one before/after cut (`cinturon\d0-izq.png`, `d15-izq.png`) shows the strip beside the lowered seat back, nothing measured.
- Headliner raised (`FORRO`), because 0.15 puts the manager's head 3.5 cm and Héctor's 1.3 cm into it. Ray measure: headliner at z 1.77-1.82, outer roof at 1.90-1.93. Raised 5.5 cm over the manager and 2.5 cm over Héctor (full inside 0.18 m, smooth to 0.35 m); the gap left to the outer roof is 6.7 cm over the manager and 9 cm over Héctor. Mothership picked this option.
- Cast solved with `--tope=20,20,25,45`, except the manager, re-solved with `--tope=20,8,8,45` (`--solo=manager`): at 14 degrees of spine flexion plus 14 of head pitch the cap brim hid his whole face in the stop-4 opening shot. Dump `volcado-sentados-m8.json`, baked through the old exporter, then the whole `scripts/vivo-g63.sh` chain.
- The four stop-4 shots follow the new heads (head deltas manager +0.03 y -0.035 z, Héctor +0.01/-0.12, Alejandro 0/-0.09, Diego -0.03/-0.05). Diego's shot no longer crops the top of his head. Stop 1 (Cabina) was left as it was; all four heads are in frame (`despues2\1440-parada1.png`).

Solver table (vertices inside the car, deepest point; the first column is deaddrone's 27afeee numbers from its handoff, the second is my first 0.15 run before the headliner and the manager re-solve):
```
                  0.20 seats (27afeee)     0.15, no headliner        final (0.15, headliner, manager re-solved)
manager head      153, 1.2 cm (wheel)      575, 3.5 cm (headliner)   0
manager hand      380, 2.7 cm (wheel)      422, 2.9 cm (wheel)       410, 3.2 cm (wheel)
manager L wrist   5.7 cm from its control  -                         4.8 cm
héctor head       32, 1.7 cm (dashboard)   324, 1.3 cm (headliner)   0
héctor arm        57, 1.7 cm (carbon)      -                         3, 3 mm (carbon)
héctor shin       -                        25, 1.4 cm                16, 5 mm
héctor thigh      -                        -                         62, 9 mm
alejandro         thigh 7 (1.1 cm), shin 13 (5 mm), hand 175 (1.9 cm)  same, hand 0
diego             shin 14 (3 mm), foot 88 (8 mm)                       thigh 22 (4 mm)
heads vs roof     0 for all four          manager, héctor nonzero   0 for all four
heads vs wheel / dashboard                153 / 32 vertices         0
```
Open: the manager's hand is 3.2 cm into the wheel rim and his left wrist 4.8 cm from its control (the hand controls were not moved); a head pitch of 14 degrees instead of 8 would bring the wrist to 2.9 cm but hides his face. Héctor's thigh is 9 mm into the cushion.

Measures. TTFF is `scripts/medir-vivo.mjs` with `SOLO_TTFF=1`, Fast 4G at 390, five interleaved runs, same session. Before = the same page code with the old assets (version 7ab0e867, `/escena`), after = version a69df6e1:
```
TTFF ms before   4897 4624 4700 4668 4631   median 4668   bytes 9,023,889
TTFF ms after    4782 4709 4657 4562 4577   median 4657   bytes 9,095,119   (+71 KB)
```
Both are over the 4 s cap (this machine runs about 1 s slower than the 4.5 s the earlier handoff measured), and the ticket does not change that: the median differs by 11 ms. An earlier run against the old preview 016866e9 (a different page) gave 5488 before / 4859 after; it is not comparable.

`public/vivo/` sizes, bytes (old preview before, this ticket after):
```
file                 before      after
escena.glb         1,692,856   1,706,548
reparto.glb        3,338,412   3,388,136
camion_extras.glb  1,146,816   1,154,640
mundo.glb            478,504     478,504
```
Draw calls per stop (`scripts/vivo-tomas.mjs`, 1440 / 390): identical before and after for the stops and the four member shots, except `banda-hector` at 1440 (64 -> 63); the full 44-view run was on the previous build (21456b87), the last build re-shot parada1 and the four member shots. `390-parada2` is 93, over the cap of 90, before and after. Page errors: 0 before, 0 after. `bun test` 152 pass, `bun run build` passes.

Stills (1440 and 390): stop and member shots `antes` / `despues2`; seat cameras and the wide cabin view `asientos\antes-*` (the owner's 07:15 placement) and `asientos\despues-*` (these two sets are the 0.15 build before the manager re-solve; the manager's pose differs a little); side cuts `asientos\forro-*`. `revisar.sh` on every still without `--ref` (with it the moved cameras fail `align`, as they should): the 10 final stop stills pass, banding 0.0-2.5 % against the 5 % cap; of the 20 seat stills 17 pass, and `antes-390-ancha`, `antes-390-cam_alejandro_asiento` and `despues-390-cam_alejandro_asiento` fail banding at 5.9-7.7 %, flat Workbench grey that the "before" fails too.

Not verified: Diego's wrist twist bones in the exported cast (`vivo_secciones_exportar.py` carries them only when the dump has them) were not inspected in the live page.
