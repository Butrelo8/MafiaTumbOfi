# Handoff: MTO /escena roof straps (skibididrone, 2026-12-23 14:46)

Worktree `/mnt/e/Cursor Projects/MTO-skibididrone`, branch `cc/skibididrone`, HEAD `200bbf9`. **Nothing committed yet. No merge, no push, port 4511 stays alone.**
Spec (read first): `/home/black/projects/mothership/docs/queue/2026-12-23-mto-roof-straps.md`. Orchestrator: peer session `smolship`.

## Rules from the launch prompt

- Report to `/home/black/.cache/cc-deck/reports/all/skibididrone-1798052889.md`: at most 3 lines plus paths (`paths: /abs/one; /abs/two` line),
  then `model: sonnet effort: high`, last line `verdict: fine|redo|wrong-model`. The spec also asks for: before/after sheet, what changed in shape and
  material, bytes, build folder, stills to retake, what is still weak (8 lines max), and `gotchas:` lines. Then SendMessage `smolship` one line
  pointing at it (exact name only; if it is missing from ListAgents, stop without messaging).
- Todos: `runKey "skibididrone-1798052889"`. No `cc-deck spawn`. Subagents read-only only. A decision the brief does not settle: ask smolship and wait.
- Only `camion_extras.glb`, `parada-carga.glb` and what bakes them may change. Do not move load or rack. Do not touch `oopdrone`'s stop 1 camera/stills
  or `reparto*.glb` / `parada-brazos.glb`. Do not retake fallback stills; list the affected ones.
- smolship: never overwrite a file outside the worktree (it stops the run for approval). Every Blender run, sheet and bake goes to a **new** folder.

## Next task: smolship's review of the first sheet (14:32)

First sheet sent: `/home/black/cc-out/mto-roof-straps-2026-12-23/hoja-blender-antes-despues.png`. Reply: posts and square corners gone, close view reads as
real webbing, softer net better. Change before the page build:
1. Too much twist (read as gift ribbon): at most one half twist on a long free span, none where it touches something.
2. Not tight enough: free spans nearly straight between contacts, bend only at the contact, pressing on the alien and case edges.
3. Colour turned brown: back toward the old orange, keep the weave, back face the same orange slightly darker.
Fine as they are: steep side runs, small ratchet, rope crossing at the rail hooks. The faceted alien is another drone's job.
**Then judge it in the page at stops 2, 3, 4 on the phone framing and stop 3 at 1440, and send smolship that sheet.**

## State

- All three changes are **edited** in `blender/g63_carga.py` (twist removed entirely; 6 cm wide; `DOBLEZ` 0.012, clearance t/2+4 mm, 3 rounding passes;
  `CORREA_COLOR` (0.62, 0.135, 0.022), weave less dark, back at 0.82). Build `/mnt/e/tmp/mto-correas/run-143312` **finished (14:48) and passes
  `medir`** (net and straps 0 inside any piece or alien; strap/rope crossings 203, at the hooks). **Not yet looked at** and not spliced.
  Command 1 below is done: start at 2 with `D=/mnt/e/tmp/mto-correas/run-143312`. A sheet for it: `hoja_render.py` (args in its header).
- `public/vivo/camion_extras.glb` and `parada-carga.glb` hold the **previous** (twisted, brown) version from `run-135250`: splice again.
  Splicing over it is fine. Exterior bake bins are untouched, so straps and net are not baked yet.
- New files: `blender/g63_correas.py` (builds from the shipped `parada-carga.glb`, runs `medir` on old and new), `scripts/vivo-correas.mjs`
  (binary splice), `scripts/vivo-horno-injertar.mjs` (grafts chosen meshes into a shipped horno bin; written, never run).
  `blender/__pycache__/` is junk, do not commit it.
- `tender()` / `tender_fisica()` in `g63_carga.py` now call the same builder, and `g63_rack.py` lost its `M_CORREA` line: full chain **not run**.
- `bun install` done here. `bun test`, build, `probar-r3.mjs` not run.

## Decisions and why

- Never run `scripts/vivo-g63.sh` (rewrites every GLB; its E: `.blend` is older than what ships). Work from the shipped GLB.
- `run-135250` `medir` (stricter than before, tube edge middles included): shipped net had 4-124 samples per case inside/touching, new one 0; straps
  0 inside any piece or alien, no face crossing one; only rope/strap crossings at the 4 rail hooks. Re-check after any shape change.
- Straps are baked (`vivo_bake.py`'s `carga_red` regex prefix-matches `carga_red_alien`), so colour and weave live in vertex colours, no texture or UVs.
- Stop 2/3/4 page cameras are the **portrait** poses `19-r3-front-b-v`, `19-stop2-techo-v`, `19-r3-rear-b-v` at every width. Stop 4 leaves the load out of
  frame at 1440; stop 2 shows only its lower part there.

## Commands

Helpers (copied out of my scratchpad): `/mnt/e/tmp/mto-correas/tools-144534/` = `cmp.mjs a.glb b.glb` (per-mesh diff), `ins.mjs`, `hoja_render.py`, `hoja.py`.
`export GT=/home/black/projects/scratch-blender-skills` for every gltf script. Long ones: `run_in_background`.

```bash
# 1 build (no render: these two flags are what the hook asks for)
D=/mnt/e/tmp/mto-correas/run-$(date +%H%M%S); mkdir -p $D
ANIM_SIN_RENDER=1 GPU=0 ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b --factory-startup --python-exit-code 1 \
  --python "$(wslpath -w blender/g63_correas.py)" -- "$(wslpath -w /mnt/e/tmp/mto-correas/antes.glb)" "$(wslpath -w $D)" > $D/correas.log 2>&1
# 2 splice + recut; cmp against HEAD must show differences only in carga_red and carga_red_alien
bun scripts/vivo-correas.mjs $D/correas.glb public/vivo && bun scripts/vivo-cortar.mjs public/vivo --cargo-only
# 3 bake (renders: GPU lane), ticket 40 parameters
H=/mnt/e/tmp/mto-correas/horno-$(date +%H%M%S); mkdir -p $H
export GT_VIVO="$(wslpath -w public/vivo)" GT_CAMARAS="$(wslpath -w docs/wayfinder/escenas/assets/19-stills/cameras.json)" GT_EXTERIOR=2,3,4 GT_LARGO=0.12 GT_SUAVE=4
WSLENV=GT_VIVO:GT_CAMARAS:GT_EXTERIOR:GT_LARGO:GT_SUAVE ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b --factory-startup \
  --python-exit-code 1 --python "$(wslpath -w blender/vivo_bake.py)" -- "$(wslpath -w $H)" cabina 128 > $H/bake.log 2>&1
HORNO_CALIDO=0.1 uv run -q --with numpy python -I scripts/vivo-horno-empaquetar.py $H/exterior-horno.npz $H 0.8 1 0 0.5
for t in d p; do bun scripts/vivo-horno-injertar.mjs public/vivo/exterior-horno-$t.bin $H/exterior-horno-$t.bin ext/carga_red ext/carga_red_alien; done
```

- The graft prints each mesh's level shipped vs fresh: wheels and plastics must agree, or the parameters are wrong (commit `104b996` did not record them).
  Do not copy `exterior-calido` / `exterior-oclu` (body meshes only).
- 4: `bun test`; `bunx astro build --outDir tmp/<new>` (same disk as the repo); `node scripts/servir-dist.mjs tmp/<new> <free port>` in background;
  `node scripts/probar-r3.mjs http://127.0.0.1:<port>/escena/`. Full suite on the Windows GPU and other tools:
  `/mnt/e/Cursor Projects/MTO-laggingdrone/docs/handoffs/2026-12-23-laggingdrone-review-fixes.md` (read only).
- 5: page shots with `scripts/vivo-horno-tomas.mjs` (usage in its header; `PARADA=2..4`, `ANCHOS=390` or `1440`, Windows GPU). For the "before" side, copy the
  build folder and put HEAD's `parada-carga.glb` and `exterior-horno-*.bin` into the copy's `vivo/`. Look at every shot at 100 %, then send smolship.
- 6: `scripts/medir-peso.mjs`; added download = `parada-carga.glb` plus one tier's horno bin (limit about 60 KB; previous version was +26 KB of GLB).
- 7: stills likely affected: `public/prototipo/r3-2-*`, `r3-3-*`, `r3-4-v` (check which show the load). Commit on the branch
  (read `~/.claude/guides/commits.md` first), then report.

## Gotchas (for the report's `gotchas:` lines; general ones belong to visual-lab, through its own session)

- Rewriting a GLB with gltf-transform re-encodes every Draco mesh and reorders vertices, so vertex-keyed bakes scramble while counts still match -> swap only the compressed bufferViews.
- Straps built on grown bounding boxes turn into posts -> taut upper hull over discs, from raycasts plus obstacle vertices on the real meshes.
- A flat strap seen edge-on reads as a cord, but twisting it to show the face reads as gift ribbon -> keep it flat and widen it.
- Where two ropes lie on each other an edge has 4 faces and two tubes join -> join faces only across 2-face edges.

## Open questions

None for the owner.

## Suggested skills

`blender` (only if the builder needs rework), `context7` before any three.js change, `advisor` before declaring done.
