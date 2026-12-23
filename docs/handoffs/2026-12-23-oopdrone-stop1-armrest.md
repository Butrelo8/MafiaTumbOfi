# Handoff: MTO /escena, stop 1 armrest on phones (2026-12-23 13:30)

**Closed 2026-12-23: done-check passes, nothing below is pending.** Report: `/home/black/cc-out/mto-stop1-armrest-2026-12-23/report.md`.
Left for after the three MTO branches are joined: retake the phone stills once.

Worktree `/mnt/e/Cursor Projects/MTO-oopdrone`, branch `cc/oopdrone`. **No merge, no push.**
Spec: `/home/black/projects/mothership/docs/queue/2026-12-23-mto-stop1-armrest.md` (read it: constraints, done-check, 8-line report).
Orchestrator: peer `smolship`. It accepted framing J at the gate, and the owner has **not** seen the sheet (smolship shows it).

## State

All the code is written and in the WIP commit under this handoff. `bun test`: 151 pass (run after the last source edit).
**The done-check has not run.** The last build (`tmp/arm/v2`) predates the last change to `ajustarEncuadre` (card pinned where
the still has it), so build again first.

## Decisions (diff in the WIP commit)

- **Pose:** J = `APERTURA_ANGOSTA` in `vivoRuta.ts` (pos 1.75,0.47,1.40, mira 1.67,1.3,0.79, lens 29), only at width <= 600
  (same rule as the `<picture>`). Framing sheet: `/home/black/cc-out/mto-stop1-armrest-2026-12-23/framings.png`.
- **Slivers** (`vivoHorno.ts`, phone path only): (1) `quitarForro` drops the `g63_plastico` triangles lying vertex on vertex on
  the leather, plus two bare rails over the armrest; (2) `levantarNegros` floors baked leather at 0.25 of the lit mean.
  GLB untouched. Cost of `quitarForro`: 50-58 ms on this PC, about 370 ms with the CPU slowed 4x.
- **Card position, narrow:** `max(copy panel bottom + 7, width * 240/390)`. Fixes two faults: at 375x548 the card landed under
  the Spotify panel; still and scene were 9 px apart at 375x667 and 25 px at 430x932 (old build too, measured).
- **"MÚSICA" title** hidden at narrow stop 1 (smolship asked). It read as broken text behind Sonido/Contratar. The old camera
  did it too (8-10 of 192 road steps, 14 with J).
- Tests added: `vivoRuta.test.ts`, `vivoHorno.test.ts`, a 375x548 check in `probar-r3.mjs` (not run), and 375x667 + 430x932
  in `probar-stop1-flash.mjs` (not run).

## Stills

- `public/prototipo/r3-1-v.webp`: **new and final** (56,356 B, was 56,014; card at 240 px at 390, which the last change does
  not move). Looked at: good.
- The other seven: unchanged from HEAD. The capture was stopped after it had the only still needed; `r3-2/3/4-v` were restored.
- To retake: serve a build, `node scripts/capturar-r3.mjs http://127.0.0.1:4541` (background, over 10 min, SwiftShader,
  rewrites all eight), then `git checkout --` the seven that must not change.

## Exact next step

All my background servers and jobs are stopped.

```
npx astro build --outDir tmp/arm/v3
node scripts/servir-dist.mjs tmp/arm/v3 4541                      # run_in_background
node scripts/probar-stop1-flash.mjs http://127.0.0.1:4541         # background, no limit; 0-4 px at all sizes
node scripts/medir-peso.mjs http://127.0.0.1:4541/escena/         # entry <= 3,000,000 (2,899,868 before)
```
Then `probar-r3.mjs` on the Windows GPU: adapt `/mnt/e/tmp/mto-lag/r3gpu.sh` to copy from **this** worktree into
`/mnt/e/tmp/mto-arm/` (it also needs `geom-segmento.mjs` beside it), then
`cd /mnt/e/tmp/mto-arm && timeout 590 node.exe r3gpu.mjs http://127.0.0.1:4541/escena/ 'E:\tmp\mto-arm\r3'` (about 8 min).

Captures, run from `/mnt/e/tmp/mto-arm` (WSL load makes `goto` slow while a SwiftShader job runs):
- `SIZES=390,375,430,1440 node.exe cand.mjs http://127.0.0.1:4541 'E:\tmp\mto-arm\v3' v3`, and look at them at 100 %.
- `node.exe short.mjs <base> 'E:\tmp\mto-arm\short'` (short phones, 600x900, rotation). 600x900 was not looked at.
- `node.exe offs.mjs <base> 'E:\tmp\mto-arm\offs' new`, then
  `uv run -q --with numpy --with pillow python -I desfase.py /mnt/e/tmp/mto-arm/offs new`.
- Desktop against the old build: `igual.mjs <base> 'E:\tmp\mto-arm\igual' new`, then `dif.py`. Already done on v2:
  desktop 0.00 % at all four stops, same view offsets; phone stops 3-4 identical, stop 2 0.05 % (seat seams behind glass).
- "Before" build for the sheet: `tmp/arm/probe` (old sources; old camera without `?pose`). Sheet tool: `sheet.py out.png width label=png ...`.
  Put the before/after sheet in `/home/black/cc-out/mto-stop1-armrest-2026-12-23/`.

## Still weak (for the report)

- One black triangle left: a missing leather face on the armrest shows the plastic floor. Behind the menu at 390 and 430, out of
  frame at 375x667.
- At 375x667 the lower tray and touchpad are behind the menu (one pose for all phones); vents and knob are above it.
- At 360 wide the card sits about 9 px below the still (the copy panel limits it).
- Rotated phone (844x390): the card is partly under the copy panel, with the desktop pose. Not compared with the old build.

## Report, when done

Spec report (8 lines max). Also `/home/black/.cache/cc-deck/reports/all/oopdrone-1798051861.md`: at most 3 summary lines plus
paths, then `paths: ...`, `model: sonnet effort: high`, `verdict: fine|redo|wrong-model` last; then SendMessage `smolship` one
line pointing at it. Todos (`create_task`) take runKey `oopdrone-1798051861`.

## gotchas

- gotchas: black slivers on light seats in this G63 GLB -> a dark plastic shell duplicates the leather vertex on vertex; drop
  the coincident triangles and floor the leather's baked black (a camera move alone does not remove them).
- gotchas: to find what draws a sliver -> magenta background (holes) and one flat colour per mesh, read back the pixels
  (`diag.mjs`); `pick.mjs` ignores face culling, so trust the colour render.

## Suggested skills

None needed beyond `advisor` before declaring done.
