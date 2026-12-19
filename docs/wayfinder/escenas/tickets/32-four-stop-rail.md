---
title: Build the four-stop scroll rail without crossing the truck
type: build
status: closed
assignee:
gate:
blocked_by: []
closed_as: done
gist: Four-stop rail shipped; superseded by ticket 19 round 3’s new stop set, now being built; main 6628e99.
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

Follow-up (2026-12-18): after Sonnet measured only `entrada1` over the luma limit at 1440 (.166 against < .16), moved its camera position from `[1.72, -0.18, 1.69]` to `[1.72, 0.1, 1.66]`, the approved windshield stop position. Its look-at and lens, all other cut poses, and all four rest cameras stay unchanged. The unit test locks this placement and still reads each rest camera from the ticket-19 oracle. `astro.config.mjs` puts Vite's cache in `tmp/vite-cache` so builds work with the shared read-only `node_modules` symlink.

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

After the camera position change: `bun test` passed (115 tests); `bun run build` passed with the worktree Vite cache; `scripts/comprobar-riel-glb.ts` reported 0 visible intersections, `in -> C` clearance 0.2077 m static / 0.1793 m with sway, and minimum route clearance 0.1198 m with sway. Browser luma and framing were not verified here; exact Sonnet checks are listed below.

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

### Verification run (2026-12-18, Sonnet, worktree of this branch at 494e61c; SwiftShader, deviceScaleFactor 1)

Result: `encuadre` FAIL (one cut side), `jinetes` PASS. No code changed; `bun test` 99 pass, `bun run build` ok, `comprobar-riel-glb.ts` 0 intersections, minimum clearance with sway 0.1198 m.

```text
encuadre: framing asserts pass at 390 and 1440 (camera, look-at, lens, horizontal fov, all 4 stops)
canvas luma of every cut side (limit < 0.16), leg-side:   390 antes/despues      1440 antes/despues
  leg 0 (salida0 / entrada0)                               .079 / .067            .109 / .076
  leg 1 (salida1 / entrada1)                               .080 / .113            .103 / .166  FAIL
  leg 2 (salida2 / entrada2)                               .077 / .082            .104 / .052
only entrada1 at 1440 fails. The two listed angles, applied to the ORIGINAL entrada1 look-at [1.72,1.1,1.85] as a yaw/pitch delta
(same convention as the search harness), neither passes at 1440:
  yaw -15 pitch -60 (mira 1.922,0.572,0.661): 1440 .160 (not < .16), 390 .138
  yaw -30 pitch -90 (mira 1.800,-0.041,0.410): 1440 .164, 390 .112
kept the committed pose (mira 1.72,0.2,0.457: 1440 .166, 390 .113); nothing else tried.
In corte-1440-1-despues.png the brightness is the cast itself (cream sneakers, skin, a pink/white item at the left edge) at the frame's
lower half; at 1440 the 62 degree horizontal lens sees them whatever the look-at. Next move for Codex: lower the threshold for this
side or move the entrada1 position, not only its look-at.

jinetes (triangles of the posed skinned riders, 12 clip samples, 7,669,597 triangle samples, 7 meshes): PASS
  leg      needs    nearest rider triangle
  sale 0   .085 m   .199 m
  entra 0  .087 m   2.122 m
  sale 1   .087 m   1.175 m
  entra 1  .074 m   .159 m
  sale 2   .077 m   .105 m
  entra 2  .094 m   1.910 m
(the triangle minima equal the old vertex bounds, so the pose does not need rework)
```

Screenshots: `E:\tmp\mto-32\reposo-390-0..3.png`, `reposo-1440-0..3.png`, `corte-<w>-<leg>-antes|despues.png` (this run, committed pose).

### Sonnet verification required for the moved entrada1 pose (2026-12-18)

Run from this worktree with `node_modules` symlinked to `../MTO/node_modules`. Start the static server in the background, then run the complete browser regression; it covers framing and cut luma at both widths, rider triangles, and navigation/readiness scenarios.

```sh
bun test
bun run build
GT=/home/black/projects/scratch-blender-skills bun scripts/comprobar-riel-glb.ts
node scripts/servir-dist.mjs dist 4655   # background
PW=/mnt/e/tmp/pw-vivo/node_modules/playwright-core node scripts/probar-riel-scroll.mjs http://127.0.0.1:4655/escena/
```

Required results: `encuadre` passes at 390 and 1440 with all four rest cameras matching `cameras.json` and every cut-side canvas luma < 0.16, especially `1440-1-despues`; `jinetes` passes; the GLB sweep reports 0 visible intersections and prints the clearance values. Stop the static server afterward. The visual gate of the owner scrolling the rail remains pending.

### Sonnet verification of the moved entrada1 pose (2026-12-18, `cc/skibidibit` 1c9c2bb + this commit)

Result: the moved position alone made `entrada1` worse (1440 despues .191, was .166). Applied the first angle ticket 32 lists, as the same yaw -15 / pitch -60 vector from the new position: `entrada1.mira` `[1.72, 0.2, 0.457]` -> `[1.922, 0.852, 0.631]` (`src/lib/vivoRuta.ts`, one line; position, lens and every other pose unchanged). The second angle was not needed. SwiftShader, deviceScaleFactor 1.

```text
bun test                      116 pass, 0 fail;  bun run build ok
comprobar-riel-glb.ts         0 visible intersections, min clearance with sway .1198 m (unchanged: look-at does not enter the sweep)
encuadre 1440: all 4 rest cameras equal cameras.json; 390: stops 0-2 equal it, stop 3 differs on purpose (ticket 33 portrait pose, see there)
cut-side canvas luma (limit < .16)      antes / despues
  390  leg 0  .064 / .081     leg 1  .103 / .144     leg 2  .074 / .081
  1440 leg 0  .109 / .076     leg 1  .103 / .151     leg 2  .104 / .052
jinetes (triangles, 7,669,597 samples)  sale0 .199  entra0 2.122  sale1 1.175  entra1 .268  sale2 .105  entra2 1.910 m  (needs .074-.094)  PASS
medir-peso phone entry        entry_bytes=1847968 (cap 3000000), after_bytes 7326560, gesto 1 842269 of 1048576
```

Not passing in the committed test script (no code changed by me): `node scripts/probar-riel-scroll.mjs` stops (a) in `abierta` at line 94, `locator('#caja a')` now matches 5 links (Instagram, TikTok, YouTube, Facebook and "Saltar escena" in `nav[aria-label=Redes]`), a strict-mode violation; (b) in `encuadre` at 390, `stop 3 position`, because ticket 33's portrait rear B no longer equals the 19-stills camera. The numbers above come from an uncommitted copy that logs the stop-3 mismatch at 390 instead of asserting it. Not run: `retenidos`, `fallos`, `horno`, because of (a).

Screenshots: `E:\tmp\mto-v32\reposo-{390,1440}-{0..3}.png`, `corte-{390,1440}-{0..2}-{antes,despues}.png`.

### Batch 4 verification (2026-12-18, `cc/midbit` acf6cc5; SwiftShader, `servir-dist` on 4452)

All six committed browser modes pass against the served `/escena/`: `abierta`, `encuadre`, `jinetes`, `retenidos`, `fallos` and `horno`. The test script captured no page exceptions. Its error collector listens to `pageerror`, not console errors.

```text
encuadre horizontal fov, stops 0..3
  390x844:  58.934 / 46.446 / 46.446 / 49.103
  1440x900: 78.579 / 61.928 / 61.928 / 58.716
cut-side canvas luma, antes / despues (limit < .16)
  390:  leg0 .064/.081  leg1 .103/.144  leg2 .074/.081
  1440: leg0 .109/.076  leg1 .103/.151  leg2 .104/.052
  entrada1: 390 .144, 1440 .151 — PASS
jinetes nearest triangle clearance / required (m)
  sale0 .199/.085  entra0 2.122/.087  sale1 1.175/.087
  entra1 .268/.074  sale2 .105/.077  entra2 1.910/.094 — PASS
retenidos   exterior, camino and reparto held and recovered — PASS
fallos      exterior requests 1 -> 3; camino 4 -> 8 — PASS
horno       bake 404s 2; cast requests before recovery 1 — PASS
abierta     first-paint navigation; plate books once at rear B — PASS
medir-peso  entry_bytes=1849494 (cap 3000000), after_bytes=7326569;
            gesture 1=842269 (cap 1048576) — PASS
build       bun run build: PASS; 3 pages
```

The rear-B screenshots show the plate at both sizes but do not satisfy ticket 33's tire/shadow visual check; see its verification below.
