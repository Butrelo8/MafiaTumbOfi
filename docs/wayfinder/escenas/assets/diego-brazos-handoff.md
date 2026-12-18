# Handoff: Diego's arms (2026-12-18, paused for the usage limit)

Branch `cc/babygirldrone`. Plan: `diego-brazos-plan-astra.md`. Result so far: `diego-brazos-resultado.md` (read it first; it holds the recipe).
Commits: `33b2d92` (fix) and `a93163d` (result doc). The fix works and its done-check passed (`bun test` 167 pass, `bun run build`, pose assertion on
both GLBs and on the page, phone entry 1,846,329 bytes). What is left is review fixes, not the pose.

## Done

- Solver: `blender/colocacion_g63_sentados.py --solo-brazos` (hands onto the thighs, elbows down and out). Dump `E:\tmp\mto-diego-brazos\volcado-diego-brazos.json`.
- `public/vivo/reparto.glb`, `reparto-ktx2.glb` (Diego's clip only, by `scripts/g63/trasplantar_clip.mjs`), `cabina-horno-reparto-p.bin` (rebaked).
- `pose_en_glb.mjs` / `pose_en_pagina.mjs` assertion, `tests/vivo-diego-brazos.test.mjs`, `scripts/g63/toma_diego.mjs`, `HORNO_REF_NPZ` in the packer.
- Screenshots before/after, 1440 and 390: `E:\tmp\mto-diego-brazos\tomas\{antes,despues}-{1440,390}-{parada1,diego_lado,diego_centro}.png`.

## Numbers

```
in front of the torso, cm      before  after   (need elbow >= 2, wrist >= 8)
left/right elbow               -13.1 / -12.7    4.1 / 3.8
left/right wrist                -6.0 / -5.0    13.1 / 13.3
own-body clipping > 2 mm       forearms 72+450 verts, hands 641+1053   none after (closest hand vertex 1.8 mm inside = contact)
reparto.glb / ktx2 bytes       3,473,384 / 4,136,836 (unchanged size; 352 bytes differ)
cabina-horno-reparto-p.bin     103,644 -> 102,016
```

## Left (the advisor's review of the commits)

1. **The doc and the commit message say the twist bones are unchanged. That is wrong for their values.** The twist rig is untouched, but the 6 `ForeArmTw*`
   rotation channels changed in the clip because they follow the hand's roll relative to the forearm. Measured from the two dumps
   (`diego-brazos-scripts/giro.py <old dump> <new dump>`, old dump `E:\tmp\mto-npcdrone-04\volcado-sentados-m8.json`):
   ```
   left:  hand rotation relative to the forearm changed 44.4 deg; Tw1/2/3 total change 6.1 / 12.2 / 18.3 deg
   right: hand rotation relative to the forearm changed 70.5 deg; Tw1/2/3 total change 72.2 / 144.5 / 143.3 deg
   ```
   The right side is large (Tw2 and Tw3 turn about 144 deg): look for a candy-wrapper pinch in the right forearm skin (Diego's thin wrist is why these bones
   exist). Do one close-up of his right forearm (page or `blender/g63_still.py` on `v4.blend`), say what you see, and if it pinches fix the hand roll in
   `brazos_a_muslos` (`p1` palm direction) and redo steps 1-5. Then correct the first paragraph and the "Unchanged" bullet of `diego-brazos-resultado.md` in a
   new commit (no amend): twist values follow the new hand roll because the plan asked for palms toward the thighs.
2. **Ticket 31 dependency.** `/mnt/e/Cursor Projects/MTO-stonkdrone/public/vivo/parada-brazos.glb` (1.2 MB, it was 730 KB) now holds `diego_v5_cuerpo`
   and a `diego` clip: the opening cut there has Diego in his old pose. This branch's `parada-brazos.glb` has no Diego (animations hector, manager).
   After both merge, his arms would jump when `reparto.glb` streams in. Ticket 31 must rebuild its simplified Diego from this branch's `reparto.glb`. Read only; do
   not touch stonkdrone. The brief said Diego is not in the opening cut; that is out of date.
3. **`revisar.sh` on the 12 stills** (no `--ref`, as ticket 04 did): `~/projects/visual-lab/scripts/revisar.sh <png>` for every file in
   `E:\tmp\mto-diego-brazos\tomas\antes-*.png` and `despues-*.png`; add the pass/fail lines to `diego-brazos-resultado.md`. Pose correctness is covered by the
   numbers above; this covers only the images.
4. `scripts/g63/pose_en_glb.mjs`: guard the Diego block with `if (diego && an animation named diego)` (its usage line allows `escena.glb`, which has no cast, so it
   throws there) and change the header's "ticket 31 follow-up" to "Diego's arms (2026-12-18)".
5. Report to `/home/black/.cache/cc-deck/reports/all/babygirldrone-1797574318.md` (3 lines, `skipped:` line for the screenshot call cc-deck skipped, re-run in the
   background and finished 01:32; `gotchas:`; `paths:`; `model:`/`effort:`; `verdict:`), then SendMessage `thiccpc-quiet-storm` one line naming the deviations
   so they can be overruled: the clip transplant instead of a full rebake (the cap-polish crudo is gone), `HORNO_REF_NPZ` in the shared packer, the
   `GT_TABLERO=8` recovery, and item 2.

## Resume

Setup: `ln -s ../MTO/node_modules node_modules` (already there; ignored, never `git add` it). Servers with `run_in_background`; stop them with TaskStop. The helper
scripts are copied to `docs/wayfinder/escenas/assets/diego-brazos-scripts/`; they hard-code `E:\tmp\mto-diego-brazos` (`$D`) and the session scratchpad, so edit
those paths first. Work files in `E:\tmp\mto-diego-brazos\`: `v4.blend` (solved file), dumps, `crudo-reparto\`, `cand\pub\reparto.glb` (fresh bake, old cap),
`horno-t8\` (new bake npz), `horno-head-t8\` (old-pose bake npz), `empaq-nuevo\` (packed bins), `dist-*` (builds), `basisenc\` (basisu).

```sh
# redo the pose (only if item 1 needs it): edit BRAZOS_A_MUSLOS / the palm roll in blender/colocacion_g63_sentados.py, then
bash docs/wayfinder/escenas/assets/diego-brazos-scripts/brazos.sh v5          # arms-only run on E:\tmp\mto-npcdrone-04\paso5-m8.blend; prints FRENTE and BRAZOS_DENTRO
bash .../volcar.sh /mnt/e/tmp/mto-diego-brazos/v5.blend /mnt/e/tmp/mto-diego-brazos/volcado-diego-brazos.json
bash .../exportar.sh                                                          # exporter with VIVO_POSE = that dump (run_in_background)
export GT=/home/black/projects/scratch-blender-skills; D=/mnt/e/tmp/mto-diego-brazos; SRC=/mnt/e/tmp/mto-npcdrone-05-06/vivo
bun scripts/vivo-g63-unir.mjs $D/crudo-reparto $SRC/coche.glb $SRC/vivo-g63-datos.json $D/cand/crudo
bun scripts/vivo-optimizar.mjs $D/cand/crudo $D/cand/pub
git show HEAD~1:public/vivo/reparto.glb > $D/reparto-head.glb   # the shipped file before the fix, as the transplant base (or use 0754b11)
node scripts/g63/trasplantar_clip.mjs $D/reparto-head.glb $D/cand/pub/reparto.glb diego public/vivo/reparto.glb
bun scripts/vivo-caras-ktx2.mjs $D/basisenc/node_modules/.bin/basisu-linux-x64
node scripts/g63/pose_en_glb.mjs public/vivo/reparto-ktx2.glb $D/volcado-diego-brazos.json 0 0     # exit 0 = assertion passes
# cabin bake, only if the pose changed: new npz with GT_TABLERO=8, then pack against the old-pose npz
GT_TABLERO=8 bash .../hornear.sh horno-v5
HORNO_REF_NPZ=$D/horno-head-t8/cabina-horno.npz uv run -q --with numpy python -I scripts/vivo-horno-empaquetar.py $D/horno-v5/cabina-horno.npz $D/empaq-v5 0.2 4 0.22 0.3
cp $D/empaq-v5/cabina-horno-reparto-p.bin public/vivo/
bun test && bun run build
```

Page check and screenshots: copy `dist` to `$D/dist-x`, `node scripts/servir-dist.mjs $D/dist-x 4824` (run_in_background), then
`bash .../tomas.sh 4824 <tag>` (Windows Chrome, GPU) and `node.exe scripts/g63/pose_en_pagina.mjs http://127.0.0.1:4824/escena/ 'E:\tmp\mto-diego-brazos\volcado-diego-brazos.json' 0`
(env `PW`, `CHROME`, `WSLENV=PW:CHROME`; see the script headers). Phone weight: `node scripts/medir-peso.mjs <url>` (run_in_background, it takes minutes).
Hook notes: a Bash call whose text has `python3` beside the word numpy is denied (use `uv run -q --with numpy python -I`); no foreground `sleep`.
