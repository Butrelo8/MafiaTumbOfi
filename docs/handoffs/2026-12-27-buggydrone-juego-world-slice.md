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

## State
Commits: `ff3203c` (two carriageways, pool, oncoming car), `354afa1`, `383a1f9` (terrain, sky, ridges), then the r2 commit
(this handoff goes in it): the owner's notes above are built, all by code. Stills: `~/cc-out/mto-juego/mundo/r2/`.
Untracked and not mine: `scripts/juego/pagina.ts`, `scripts/vivo-juego-tomas.mjs`.

Still boxes: the tyre shop (`llantera`) and its roadside board (`aviso`). The toll plaza is not there at all: tramo 3
(`PERIODO` 288-384 m) is field plus the overpass at z 48; a caseta has to move the overpass or sit clear of it.

Preview: `https://thiccpc-wsl.tail82d42e.ts.net:4586/juego/`, serving the copy `~/cc-out/mto-juego-preview-mundo`
(`/juego-gris/` is the flat grey view). 4585 stays on the version the owner played; leave it. My 4586 server dies with my
session. Restart: `node scripts/servir-dist.mjs ~/cc-out/mto-juego-preview-mundo 4586` (background). It caches in memory, so
restart it after refreshing the copy.

## Numbers
First load 2.86 MB (brotli). Stills: 90-96 draw calls, 640k-662k triangles, no page errors.
**Frame time not measured** (PC at load 12-30 with other drones); smolship will have it measured alone.
**`probar.mjs` not clean on this build:** it passed on the first slice build, then two later runs ended with "run N crashed
while steering clear" near 110 m under that load. No game-logic file changed since `d70b850`, so load is the likely cause:
not verified. Rerun `probar,cuadros` against 4586 and 4585 on an idle PC.

## Commands
    export PW='E:\tmp\pw-vivo\node_modules\playwright-core' CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe' WSLENV=PW:CHROME
    bun test && bun run build            # never at the same time
    node scripts/juego/variantes.mjs <copy dir>
    node scripts/juego/tomas.mjs <url>/juego/ <out> <name> 296 390,1440 2   # metres, widths, lane
    node scripts/juego/probar.mjs <url> <out> probar,cuadros
Metres that put a stretch ahead: pasture 296, cutting 370, shop 160, last stretch 220 (add 307.2 per lap).
r2 views: sign 311, chevrons 355, cut 388, overpass far 197 (lane 1), overpass 245, 262, 274 (no lane: a fixed lane can
put all the marks on one later lap).

## Not done
- Astra's second request (three frames passing the shop): the shop is a box. At 390 it cannot be seen alongside: at
  12-18 m beyond the white line it leaves the frame about 50 m ahead. Tell Astra before moving it.
- Mural still (waits for models). Comparative stills of the original brief were dropped by Astra's direction.
- Night road photos: 6 of the 8 asked.

## Gotchas
- gotchas: bytes through `python -m http.server` read 3.4 MB for a 2.86 MB load -> compare with `scripts/servir-dist.mjs` (brotli).
- gotchas: Playwright `waitForFunction` polls by rAF -> with `requestAnimationFrame` stubbed pass `{ polling: 200 }`.
- gotchas: a three.js chunk hidden at start uploads on first sight (218 ms frame at 4x throttle) -> render all once at start.
- gotchas: a broken edge between two ground strips must move in both, or the sky shows through as a sliver.
- gotchas: Openverse answers 429 after about ten searches.

## Suggested skills
- `preview-for-phone` to redo the preview route; `visuales`/`frameref` are not needed, the owner's photos are the reference.
