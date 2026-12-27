# Handoff: MTO game world, first slice (buggydrone, 2026-12-27)

Worktree `/mnt/e/Cursor Projects/MTO-frfrdrone`, branch `cc/frfrdrone`. No merge, push or deploy. The mothership is `smolship`.

## Read first
- Brief: `/home/black/projects/mothership/docs/queue/2026-12-27-mto-game-world.md` (limits still hold).
- Astra: `…/queue/2026-12-27-mto-game-world-astra.md` and `~/cc-out/director/mto-game-world/turn-1.json`.
- Code map and photo list: `docs/juego-mundo.md`.

## Owner's concept review (via smolship, after Astra; it wins where they differ)
Their reference photos: `~/cc-out/mto-juego/conceptos/refs/` (`carretera-letreros.png`, `carretera-curva.png`,
`caseta.png`, `llantera-real.png`). **Look at them before changing anything.** Concept art is in `…/conceptos/{lugares,objetos,r2}/`.
- "This looks like africa": **no wide umbrella trees and no palms anywhere**. Small crooked scrub trees, leafless ones, low
  bushes, agave.
- Drier: "green but less green". Olive and straw grass, bare earth streaks on the bank.
- Real federal highway furniture, built by code: corrugated metal guardrail with orange reflectors, yellow chevron signs, a
  green sign on one white post (VERACRUZ and an arrow), a concrete overpass far away.
- Hill cut: many embedded rocks of different sizes, loose stones at the foot, varied plants on top.
- Cane fields are out (the cane code was never committed). The last stretch becomes a lit toll plaza (caseta), not the port.
- Terrain section, ditch, sky and ridges stay as Astra described.
- Models come from Tripo after the concepts; generation is another drone's job. Spend no credits.

## Taco trailer and toll plaza (done, 08:55)
Brief `mothership/docs/queue/2026-12-27-mto-game-tacos-toll.md`. How it works: `docs/juego-mundo.md`. Preview on 4586:
`~/cc-out/mto-juego-preview-mundo-r7b`. Stills `~/cc-out/mto-juego/mundo/r7/`. 227 tests; `probar.mjs <server> <out> probar,plaza`
passes; sound 15/15; first load 2,925,180 B; draw calls 108 at worst (everything forced on screen over three laps), limit 110.
- Open for smolship: a landscape screen never shows the canopy (nothing above the 9.6 m camera is in view); the coming
  llantera and trailer models have 2 draw calls left.
- Not measured on a real phone.

## Tyre shop and trailer truck (done, 14:45)
Brief `mothership/docs/queue/2026-12-27-mto-game-shop-truck.md`; rules in `docs/juego-mundo.md`. Preview on 4586:
`~/cc-out/mto-juego-preview-mundo-r8`. Stills `~/cc-out/mto-juego/mundo/r8/`. 232 tests; `probar.mjs <server> <out>
probar,plaza,camion` passes (`camion`: 5 km at each width, 7 and 8 trucks passed); sound 15/15; first load 2,926,694 B;
draw calls 102 at worst with everything forced on screen (was 108), limit 110. Not measured on a real phone.
- Grey shed, blank sign and the bridge's end banks are gone (the deck now runs out of view). Next brief
  `mothership/docs/queue/2026-12-27-mto-game-houses.md` puts `aviso.glb` and `terraplen.glb` in those spots and adds the
  houses; smolship also asks there for a concrete overpass and far hills that are not flat grey.
- gotchas: `Color.multiplyScalar` on an additive glow scales in linear light, 1.6 times brighter than the same alpha on screen -> scale the sRGB components before converting.
- gotchas: any new three.js object shifts a `Math.random`-seeded run (UUIDs draw from it) -> old and new stills differ in traffic; compare still areas only.
- gotchas: an autopilot that needs a free lane got `undefined` beside the truck -> wait in the lane until it is passed.

## Houses, plants, two sides (done, 15:40)
Briefs `mothership/docs/queue/2026-12-27-mto-game-houses.md` (its 14:50 correction: no palm or wide-tree models) and
smolship's 15:02 message (the owner wants more variety between the sides and among the houses). Rules in
`docs/juego-mundo.md`. Stills `~/cc-out/mto-juego/mundo/r9/`, preview on 4586 `~/cc-out/mto-juego-preview-mundo-r9b`.
First load 2,931,070 B; draw calls 102 at worst; longest task after Jugar with the CPU 4x slower 57-85 ms (the previous
build: 58-81). The next brief is `mothership/docs/queue/2026-12-27-mto-game-variety.md`.
- Next slice (not started): four more buildings (two-storey, long house, corner shop, chapel) and props (wall, water tower,
  power poles, billboard, corn, cows, old pickup), made by another drone, same single material. Buildings: a line each in
  `EDIFICIOS` (and in the blocked-models pattern of `probar.mjs`). A two-storey or long one may need a larger `ALCANCE_CASA`
  and wider plot spacing; the tests say so.
- A stray preview server I started by mistake listens on 4590 (kill is denied to me).
- gotchas: a feature that waits "until it has gone round" on a road that restarts at 0 hid it in every later run -> reset the limit on a new game, and still a second run, not only the first.
- gotchas: a model merge done at once after the start stalled a 4x-throttled page 200-300 ms, which no stepped check shows -> yield with `setTimeout` between stretches and measure with a `longtask` observer.
- gotchas: a test on the placement table passed while a later filter deleted the placed trees -> assert on the filter's output.

## Second set of models, phone visibility (done, 16:40)
Briefs `mothership/docs/queue/2026-12-27-mto-game-variety.md` and smolship's 15:50 message (the phone is the main screen:
our side's buildings right behind the verge). It replaces the village layout above; rules in `docs/juego-mundo.md`. Preview on
4586 `~/cc-out/mto-juego-preview-mundo-r10e`, stills `~/cc-out/mto-juego/mundo/r10/`. The direction board moved to road 84
(the old sign view at 311 no longer shows it).
The billboard now shows the single "Una noche más" (owner's change, via smolship): its game copy is
`public/juego/portada.webp`, from `~/cc-out/mto-portada/una-noche-mas-512.webp`.
- gotchas: on a portrait screen a building beyond about 8 m past the white line leaves the frame before it is big enough to read -> pick slots from the 390 camera, and check 1440 after.
- gotchas: a small thing placed just past a building along the road is hidden by it from a following camera -> put low things before the tall one.

## State
Rebased on `main` (`9fc7efc`) on 2026-12-27 05:00; the old head is kept on the local branch `cc/frfrdrone-antes-rebase`
(`572ee65`), delete it once the merge is in. Latest rounds: world up to `cbaf7ab` (dark dry field, round scrub, brown cut),
`0206cab` (traffic wheels), `4ddb1e6` (sound A), `8eacbd2` (toll plaza plan, in `docs/juego-mundo.md`), `70091e9`
(`carga.glb` rebuilt from main's roof load), then the engine wind-up and desktop button fix and the dark rear pane. Untracked and not mine: `scripts/juego/pagina.ts`, `scripts/vivo-juego-tomas.mjs`.

The owner picked in Studio (smolship, 04:43): all four places, all six objects, game sound A. Waiting for their models:
tyre shop (`llantera`, since put in) and its roadside board (`aviso`), a taco trailer (since put in), the toll plaza (since built;
the owner says "This will be tricky to put in the game"). The engine loops and `sounds.json` in `public/juego/sonido/` are now the G63 set (`~/cc-out/mto-juego/sonido/a-g63/`, the
owner's pick B of round 70, 05:51); the other sounds are A's. The shop and taco trailer GLBs are in
`~/cc-out/mto-juego/modelos/`, the toll booth and truck are being made: wait for smolship's brief before wiring any.

Rear pane (smolship 05:24): dark in the game only (`lunetaOscura` in `src/scripts/juego/escena.ts`); `/escena/` keeps the
lighter glass the owner approved.

Stills: `~/cc-out/mto-juego/mundo/r6/` (388 both widths, desktop 355, phone 311); the full set of views is in `r3b/`.

Preview: `https://thiccpc-wsl.tail82d42e.ts.net:4586/juego/`, serving the copy `~/cc-out/mto-juego-preview-mundo-r6`
(`/juego-gris/` is the flat grey view). 4585 stays on the version the owner played; leave it. My 4586 server dies with my
session. Restart: `node scripts/servir-dist.mjs ~/cc-out/mto-juego-preview-mundo-r6 4586` (background). It caches in
memory: copy a new build to a new folder and restart.

## Numbers
First load 2,922,169 B (limit 3,000,000: 78 KB left, so the new models will have to load after the start). Stills:
92-95 draw calls (limit 100), about 650k triangles, no page errors. 220 tests; `probar.mjs probar` passes on the rebased
build; `oir.mjs` 15 of 15. `dist/escena` and `dist/_astro` are identical to a build of `9fc7efc`.
**A phone and a throttled CPU were not measured**; smolship will have that run alone. Sound was checked by level and
requests, not by ear.

## Commands
    export PW='E:\tmp\pw-vivo\node_modules\playwright-core' CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe' WSLENV=PW:CHROME
    bun test && bun run build            # never at the same time
    node scripts/juego/variantes.mjs <copy dir>
    node scripts/juego/tomas.mjs <url>/juego/ <out> <name> 296 390,1440 2   # metres, widths, lane
    node scripts/juego/probar.mjs <server root, no /juego/> <out> probar,cuadros
    node scripts/juego/oir.mjs <url>/juego/            # sound: fetches, mute, pause, hidden tab
Metres that put a stretch ahead: pasture 296, cutting 370, shop 160, last stretch 220 (add 307.2 per lap).
Views: sign 311, chevrons 355, cut 388, overpass far 197 (lane 1), near 262, under 269, trees 160 and 296. Shoot one mark
per run or give no lane: a fixed lane can put several marks on one later lap (identical pictures).

## Not done
- Astra's second request (three frames passing the shop): not shot. The shop is in, 10 m beyond the white line; at 390 it
  still cannot be seen alongside (it leaves the frame's right side as it comes near). Tell Astra before moving it.
- Mural still (waits for models). Comparative stills of the original brief were dropped by Astra's direction.
- Night road photos: 6 of the 8 asked.

## Gotchas
- gotchas: bytes through `python -m http.server` read 3.4 MB for a 2.86 MB load -> compare with `scripts/servir-dist.mjs` (brotli).
- gotchas: Playwright `waitForFunction` polls by rAF -> with `requestAnimationFrame` stubbed pass `{ polling: 200 }`.
- gotchas: a three.js chunk hidden at start uploads on first sight (218 ms frame at 4x throttle) -> render all once at start.
- gotchas: a broken edge between two ground strips must move in both, or the sky shows through as a sliver.
- gotchas: Openverse answers 429 after about ten searches.
- gotchas: the traffic cars' wheels are one flat palette colour, so turning them shows nothing -> paint tyre and rim in the shader.
- gotchas: DynamicsCompressorNode adds makeup gain on its own -> trim it back after the limiter.
- gotchas: `coche_high` and `coche_short` carry their lamp boxes down by the rear wheel, so they are hidden; not touched.

## Suggested skills
- `preview-for-phone` to redo the preview route; `visuales`/`frameref` are not needed, the owner's photos are the reference.
