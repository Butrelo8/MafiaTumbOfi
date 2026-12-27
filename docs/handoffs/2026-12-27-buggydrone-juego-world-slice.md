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

## Round 4 (smolship, 2026-12-27 04:19), word for word
> Darken it. My call: the owner's own note ("more desertic, green but less green") and the brief ("sides darker than lanes") both win over Astra's hex.
> Small round 4, colour and crowns only:
> (1) Field: display value about 30-40 of 255, clearly less saturated; roughly half straw, a third dusty olive, the rest bare earth in uneven patches. It must not read as a lawn on desktop.
> (2) Thorn scrub: the flat-topped crowns still look like small acacias. Make them round and ragged, wider at the bottom, some half bare.
> (3) Bushes and agave slightly lighter than the field so they still read on a phone.
> Leave the bridge, sign, guardrail, chevrons, rocks and sky alone. Same limits.
> Before/after of 296, 311, 388 and desktop 355 in ~/cc-out/mto-juego/mundo/r4/, look at them, commit, serve from a new folder on 4586, short report. You are past 30% context: if the handover starts, put this message in the handoff word for word.

## State
Commits: `ff3203c`, `354afa1`, `383a1f9` (land, sky, ridges), `524e7e4` + `c6802b9` (r2: the owner's notes), `536cb29` +
`2141f4d` (r3: Astra's three notes, `~/cc-out/director/mto-game-world/turn-2.json`; the chevrons stay), then the commit
that added this section (r4: darker dry field, round scrub) the agave fix after it, and the browner, darker cut (earth 51-53 of 255, ledges 59; stills in `~/cc-out/mto-juego/mundo/r5/`). Untracked and not mine: `scripts/juego/pagina.ts`,
`scripts/vivo-juego-tomas.mjs`.

Next is the owner's look. Still boxes: the tyre shop (`llantera`) and its roadside board (`aviso`). They, a taco trailer and the toll plaza wait for their models (smolship, 04:35). The toll plaza is not
there at all: tramo 3 (`PERIODO` 288-384 m) is field plus the overpass at z 48; a caseta has to move the overpass or sit
clear of it.

Stills: `~/cc-out/mto-juego/mundo/r4/` (`antes-*` = r3b, `par-*` = side by side); the full set of views is in `r3b/`.

Preview: `https://thiccpc-wsl.tail82d42e.ts.net:4586/juego/`, serving the copy `~/cc-out/mto-juego-preview-mundo-r4d`
(`/juego-gris/` is the flat grey view). 4585 stays on the version the owner played; leave it. My 4586 server dies with my
session. Restart: `node scripts/servir-dist.mjs ~/cc-out/mto-juego-preview-mundo-r4d 4586` (background). It caches in
memory: copy a new build to a new folder and restart.

## Numbers
First load 2,863,081 B (old: 2,973,535). Stills: 94-98 draw calls (old build: 101-107; the limit is 100, so little room),
about 637k triangles, no page errors. Field median 34-37 of 255, unlit asphalt 33.
**The `probar.mjs` crash is not from the new world.** It reported "run N crashed while steering clear" near 110 m, the third
row of a 6 s run. A/B with its own steering, 20 short runs a build in alternating blocks, 2026-12-27 04:11: old build (4585)
2 crashes (107, 117 m), new build 1 (111 m), run on `536cb29` (later changes are geometry and colour only). Frame interval
the same on both, p50 6.1, p95 6.2, p99 6.2 ms (RTX desktop emulating 390, PC loaded). **A phone and a throttled CPU were
not measured**; smolship will have that run alone.

## Commands
    export PW='E:\tmp\pw-vivo\node_modules\playwright-core' CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe' WSLENV=PW:CHROME
    bun test && bun run build            # never at the same time
    node scripts/juego/variantes.mjs <copy dir>
    node scripts/juego/tomas.mjs <url>/juego/ <out> <name> 296 390,1440 2   # metres, widths, lane
    node scripts/juego/probar.mjs <url> <out> probar,cuadros
Metres that put a stretch ahead: pasture 296, cutting 370, shop 160, last stretch 220 (add 307.2 per lap).
Views: sign 311, chevrons 355, cut 388, overpass far 197 (lane 1), near 262, under 269, trees 160 and 296. Shoot one mark
per run or give no lane: a fixed lane can put several marks on one later lap (identical pictures).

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
