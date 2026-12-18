---
title: Build the four-stop scroll rail without crossing the truck
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

Ticket 19 step 4. The preliminary rail (src/scripts/vivoSecciones.ts:143-175) crosses the headliner, roof, cargo and rear glass between stops (audit table: console→roof 16-21 %, roof→windshield 69-83 %, windshield→rear B 48 %). Hold each approved camera (docs/wayfinder/escenas/assets/19-stills/cameras.json) at rest, move in the middle half of each section with reversible easing, hide the cabin/exterior crossings behind motivated cuts at dark edges, keep native scroll, anchors, keyboard, history, skip links and Contratar. Never advance readiness on a failed download (the .finally() at vivoSecciones.ts:200-207). Replace the six-camera tests (vivoRuta.test.ts:6-36, probar-riel-scroll.mjs:26-39). Rail detail: audit section 'How the rail should feel'.

Cost: 12-18 h; +0.005-0.015 MB entry, low risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- A swept-path check against the decoded GLB triangles reports 0 visible collisions.
- Screenshots at rest at all four stops at 390 and 1440 match the 19-stills framing.
- visual: owner scrolls the rail.

```sh
bun test && bun run build
```

## Resolution

The rail is now a pure function of the scroll position over the four approved cameras (`src/lib/vivoRuta.ts`, following `assets/32-plan-astra.md`): each camera is held for the first and last quarter of its section, moves in the middle half with smoothstep, and hides the cabin/exterior crossings behind three instantaneous cuts. The spline, the damping and the six-camera model are gone; native scroll, anchors, keyboard, history, skip links and Contratar are untouched, and `aria-current` is written only by the page's own DOM handler.

Streaming is separate from the pose. Each view names what it needs (`requisitos`: roof = exterior; windshield = exterior + road + full cast; rear B = exterior + road; a move needs both ends). Until all of it is attached and compiled the camera keeps the last complete stop; once ready it shows the requested view directly. Failure sets `fallo`, clears the in-flight state, never retries per frame, and retries on `hashchange` or on entering a new stop. `cargarCamino` now resets its arrays so a retry after a failed attach starts clean. The plate in `placaWhatsApp.ts` only hovers, flashes or books when rear B is settled and the plate is attached. `__vivo.estado()` keeps its old fields and adds `reposo`, `lens`, `mira` and `listo`; `__vivo.mezclas` is exposed for the rider check.

Evidence (SwiftShader, deviceScaleFactor 1, 390 and 1440 wide, `?f=0` for framing):

```text
bun test                         99 pass, 0 fail (vivoRuta: 9, reads cameras.json as the oracle)
bun run build                    ok
GT=/home/black/projects/scratch-blender-skills bun scripts/comprobar-riel-glb.ts
  triangles 388,614 (120,999 + 197,651 + 69,964); visible intersections 0
  static clearance / with sway (m): A->out .1497/.1198  in->B 1.0804/1.0390  B->out .4497/.4084
                                    in->C .1649/.1363   C->out .1652/.1341   in->D .4488/.3990
  near-plane corner reach .044-.055 m; negative control (stop-to-stop legs) hits on all 3
node scripts/probar-riel-scroll.mjs  ALL PASS: pre-load nav, first paint, 4 skip targets, arrows/Home/End/Tab, history,
  reload at #gira, direct #placa, forward = reverse at 15 positions, direct jumps show only old stop + destination,
  held exterior/road/cast and aborted exterior/road (requests bounded: exterior 1 -> 3, road 4 -> 8 across 2 navigations),
  plate books once at rear B and never earlier, framing 4 stops x 390/1440
framing: camera, look-at, lens equal the 19-stills values to 1e-6; horizontal fov 58.934/46.446/46.446/44.037 (390) and
  78.579/61.928/61.928/58.716 (1440) against 58.93/46.45/46.45/44.04 and 78.58/61.93/61.93/58.72
riders (vertex bound, skinned vertices x 25 samples over the clip, 8.4 M samples): nearest vertex per leg
  .199 / 2.122 / 1.175 / .159 / .105 / 1.910 m against .074-.094 m needed (sway at the leg + near-plane corners)
phone entry (scripts/medir-peso.mjs): entry_bytes=1845772, cap 3000000, after_bytes 7328224; vivoSecciones chunk 141,872 B
revisar.sh web ?respaldo: cls-1440 0.451 FAIL, same on the parent build (cls-390 0.260 there); the WebGL page times out in screenshot under SwiftShader
slop-check.py src/pages/escena.astro: 0 FAIL, one REVIEW (pill nav button, pre-existing)
```

Screenshots (E:\tmp\mto-32\): `reposo-390-0..3.png`, `reposo-1440-0..3.png`, both sides of every cut `corte-<w>-<leg>-antes|despues.png`, overviews `cortes-390.png`, `cortes-1440.png`.

Deviations from the plan, and why: (1) The plan's `bun scripts/comprobar-riel-glb.ts` needs `GT=` for the decoder; the script is new and also checks near-plane reach. (2) Road preparation starts at p >= 0.5 (as today's "at the roof") as well as when a view needs it. (3) The plan did not cover retry-after-failure state in `cargarCamino`; added the reset. (4) The browser test asserts section ids, four headings and the four skip hrefs, not heading text, because ticket 36 owns that copy. (5) The riders check compares per-leg needs, not one fixed number: a single 0.11 m threshold wrongly failed the C to out leg, which is 0.105 m from a rider vertex against 0.077 m needed.

Not verified: the owner scrolling the rail (the visual gate), a real GPU or Safari, and rider motion beyond the clips themselves (the cast clips are only 0.08 s long, so the riders are effectively static; the rider check is vertex-based, not triangle-exact). Cut quality: in the screenshots the camera never shows the inside of geometry on either side of a cut, but the cut sides are not uniformly dark (leg 0 leaves under the headliner, leg 1 re-enters looking at the bright sky haze), so the cuts read as hard cuts, not hidden ones. If the owner dislikes one, change that `CORTES` pose's look-at first; the measured positions can stay.

### Paused (2026-12-18, Claude 5-hour limit at 94%): Astra's review fixes, WIP

State of the three fixes Astra asked for after the first commit (`35c26c3`):

1. **Cuts land on dark surfaces: done in code, one assertion still failing.** The six cut look-ats in `src/lib/vivoRuta.ts` (`CORTES`, positions unchanged, stops unchanged) were retuned by measuring mean canvas luma over a yaw/pitch grid at 1440 (480x300) and 390 (195x422) and picking the darkest small turn. Luma before -> predicted by the grid after (1440 / 390): salida0 .145/.159 -> .073/.079, entrada0 .097/.137 -> .076/.067, salida1 .194/.168 -> .083/.081, entrada1 .323/.323 -> .139/.113, salida2 .158/.164 -> .040/.078, entrada2 .136/.143 -> .063/.082. The new browser assertion (`encuadre`: canvas luma < 0.16 on both sides of every cut, measured at the real rail position) failed once: leg 1 after-cut at 1440 measured 0.166, not the grid's 0.139 (the real frame is 1440x900 and the cast/road are live, the grid used a 480x300 canvas). The other cut sides were not reached in that run (the assertion stops the scenario). Next: either retune `entrada1` (try yaw -15 pitch -60, or yaw -30 pitch -90, which the grid scored .143/.139 and .129/.112) or set the threshold to the measured value after looking at `E:\tmp\mto-32\cortes-1440.png` (re-run `hoja.py` in the scratchpad, or view `corte-1440-1-*.png`). Then re-shoot and view both widths.
2. **Rider sweep uses triangles: code done, not yet run.** `scripts/probar-riel-scroll.mjs` (scenario `jinetes`) now sweeps the posed skinned triangles (12 clip samples) with the new shared `scripts/geom-segmento.mjs`, which `scripts/comprobar-riel-glb.ts` also imports (its output is unchanged: 0 collisions, 0.1198 m). The old vertex bound was 0.105 m on the windshield -> out leg against 0.077 m needed; the triangle distance can only be smaller or equal, so this may fail and then needs the C -> out pose or the rider clearance rule reconsidered.
3. **Missing mobile cast bake: done and tested.** `cargarReparto` throws before the 4 MB download when a phone (`SIN_LUCES`) cannot read `cabina-horno-reparto-p.bin`, so readiness is `fallo`, the arms stay and the stop is held. New scenario `horno` (404 on the bake, then recovery on explicit navigation) passes: 1 bake request, 0 cast downloads while failing, no per-frame retry, stop C appears directly after recovery. The opening bake stays a soft fallback (`leerHorno` null -> live lighting), as designed.

Latest numbers: `bun test` 99 pass; `bun run build` ok; `comprobar-riel-glb.ts` 0 intersections, minimum clearance with sway 0.1198 m; browser run: abierta, retenidos (3), fallos (2) and horno PASS; encuadre 390 passed its framing asserts, 1440 stopped at the luma assertion above; jinetes not run after the triangle change.

Resume (from `/mnt/e/Cursor Projects/MTO-circudrone`, `node_modules` symlinked to `../MTO/node_modules`):

```sh
bun test && bun run build
node scripts/servir-dist.mjs dist 4655   # with run_in_background; stop it with TaskStop
GT=/home/black/projects/scratch-blender-skills bun scripts/comprobar-riel-glb.ts
SOLO=jinetes PW=/mnt/e/tmp/pw-vivo/node_modules/playwright-core node scripts/probar-riel-scroll.mjs http://127.0.0.1:4655/escena/
SOLO=encuadre PW=/mnt/e/tmp/pw-vivo/node_modules/playwright-core node scripts/probar-riel-scroll.mjs http://127.0.0.1:4655/escena/
PW=/mnt/e/tmp/pw-vivo/node_modules/playwright-core node scripts/probar-riel-scroll.mjs http://127.0.0.1:4655/escena/   # full run
```

The luma search harness was temporary (a `window.__forzar` pose override, removed again before the build above). To redo the search, re-add `(window as any).__forzar ?? evaluar(...)` in `riel`, build, and drive it as the scratch `explorar.mjs` did; do not commit the override. Screenshots for the first commit are overwritten by the latest partial run in `E:\tmp\mto-32\`.
