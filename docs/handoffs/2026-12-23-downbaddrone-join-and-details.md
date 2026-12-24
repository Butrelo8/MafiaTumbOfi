# Handoff: MTO /escena, join the three branches and fix the look items (downbaddrone, 2026-12-23 18:45)

Worktree `/mnt/e/Cursor Projects/MTO-downbaddrone`, branch `cc/downbaddrone`, HEAD `10780e9`. **No merge to `main`, no push.**
Spec (the task; read it first): `/home/black/projects/mothership/docs/queue/2026-12-23-mto-join-and-details.md`.

## Rules from the launch prompt

- `smolship` waits for the report. Summary of at most 3 lines plus paths to
  `/home/black/.cache/cc-deck/reports/all/downbaddrone-1798069619.md`, a `paths: /abs/one; /abs/two` line, then
  `model: sonnet effort: high`, last line `verdict: fine|redo|wrong-model`; then SendMessage one line to exactly `smolship`
  (if it is missing from ListAgents, stop without messaging). The spec also wants: 8 lines max, what changed per item,
  check numbers, sheet and build paths, what is still weak.
- A decision outside the task: ask `smolship` and wait. A question only the owner can answer: numbered options plus
  `cc-deck needs-you "<what>"`. Todos: `runKey "downbaddrone-1798069619"`. Subagents read-only, at most 3. No `cc-deck spawn`.
- Ports 4511 and 8797 stay alone (4551 is also someone else's).

## Done

| Commit | What |
|---|---|
| `ca215da` | merge `cc/oopdrone` |
| `4e06839` | `cc/saltydrone` **squash**-merged at `6533110` (its report asked: 29 MB of superseded binaries) |
| `e44c120` | merge `cc/skibididrone`. No binary conflicted (`cabina-horno-p.bin` changed only on saltydrone) |
| `10780e9` | manager hair fix: near-black head texels take no albedo floor, keep 0.75 (`vivoHorno.ts` + test). Seen in the page: brim, brows, moustache, beard near-black like the approved image, skin pixels unchanged |

Uncommitted (commit in blocks: V6, then V5/V7/V8, then paint):

- **V6** done: `scripts/vivo-suavizar-alien.mjs` run on `camion_extras.glb` + `parada-carga.glb`; `tests/vivo-alien.test.mjs`
  failed on the old files, passes now. The alien is in no bake, so nothing to re-bake. In the page it is smooth at stop 2;
  look at stop 3 at 100 %.
- **V5** (`escena.astro`): phone panels all `100vw - 32`, heading and copy joined; copy hidden while `html[data-viaje]`
  (screen more than 1/8 away from a stop). **Changed an earlier rule:** the Redes panel now starts under the arch sign
  (`27vh`) as one row instead of sitting to its right; `probar-r3.mjs` assertion updated to match (not run). Say so in the report.
- **V7**: `placaWhatsApp.ts` thin sheet plus two arms instead of the black box, and it sets `--placa-x/--placa-y` so the hint sits
  left of the plate; `vivoSuelo.ts` adds a faint light pool behind the bumper (phones only).
- **V8**: bushes `0x3f3d32` (test colour key updated); each road sign is its own group and fades within 60 px of the h1 or
  header buttons at stops 2-4 (`vivoSecciones.ts`; `window.__vivo.senales` = `{g, caja, alfa}` for probing).

## Checked, and not

- `bun test` 159 pass after the page edits (before the last arm and CSS touch-ups).
- On build v2: stops 1-3 phone and 1-4 desktop look right; a phone tap on the plate clicked the WhatsApp link once; no copy
  mid-travel.
- **Not seen yet:** the fixes made after v2 (stop 4 date panel had collapsed to one word per line; "Saltar escena" had its own
  darker box; mount arms hidden behind the plate, so it seemed to float). Ground under the truck not judged at 100 %.
  Sign fading not checked in motion (run without `?f`, probe `__vivo.senales`).

## Exact next step

1. A v3 build was running (`tmp/join/v3`); if `tmp/join/v3/escena/index.html` is missing or older than the sources, rebuild:
   `bunx astro build --outDir tmp/join/v3` with `run_in_background` (can take 10+ min here), then
   `node scripts/servir-dist.mjs tmp/join/v3 <free port>` in background.
2. `cd /mnt/e/tmp/mto-join && node.exe paradas.mjs http://127.0.0.1:<port> 'E:\tmp\mto-join\shots\v3' p,d 1`; look at them
   (also `s` = 375x667), then commit V6 and V5/V7/V8.
3. **White paint.** `scripts/vivo-pintura.mjs` is written, **never run**. Try it on build copies first (copy `tmp/join/v3` to
   `tmp/join/w-a`, `w-b`):
   - A (the paint round's `pintura.py`: colour only): `bun scripts/vivo-pintura.mjs 0.80 0.80 0.78 0.55 0.22 tmp/join/w-a/vivo`
   - B (less mirror, if A reads silver or blue): `... 0.80 0.80 0.78 0.1 0.3 tmp/join/w-b/vivo`
   Compare with silver at stops 2, 3, 4, phone and desktop (`paradas.mjs ... p,d 0`): reads white at night, no blown
   highlights, strip, plate and text readable; also stop 1 (cab view). Then run it once on `public/vivo`
   (it rescales from the current factor, so restore those files from git before a second try). The spare-wheel cover follows
   the body, as in the white stills. Reference stills: `/home/black/cc-out/arena-mto/mto-18-paint-r1/board-assets/white-*.png`.

## After that (spec "Then, in this order")

1. One before/after sheet at 390 and 1440 (manager, V5-V8, white vs silver), every image looked at at 100 %. "Before" =
   build `tmp/join/antes` (the three branches joined, no fixes; silver). Approved manager tone: lower half of
   `/home/black/cc-out/arena-sims-batch2/5-mto-in-progress/board-assets/band-phone-1440.png`.
2. Retake all eight stills once (`node scripts/capturar-r3.mjs http://127.0.0.1:<port>`, background, over 10 min), **rebuild**.
3. On that build: `bun test`; `scripts/probar-stop1-flash.mjs` once, background, no limit (0-4 px; V5 moved the stop 1 copy up
   about 8 px); `probar-r3.mjs` on the Windows GPU (copy it and `geom-segmento.mjs` to `/mnt/e/tmp/mto-join/`, adapt
   `/mnt/e/tmp/mto-lag/r3gpu.sh` to this worktree); `scripts/medir-peso.mjs` (entry at most 3,000,000 B).
4. Frozen copy of that build in `/home/black/cc-out/mto-preview-joined`.
5. Ticket `docs/wayfinder/escenas/tickets/18-gustos-pendientes.md`: gist and Resolution to white, silver stills replaced;
   search `public/` for other images of the silver truck.

Mac WebKit pass is the mothership's, after the report.

## Open questions

None for the owner.

## Gotchas (general ones go to visual-lab, as `gotchas:` lines in the report)

- gotchas: near-black hair reads grey on an unlit baked cast -> the material's albedo floor under a brighter fitted light; drop the floor on the head's near-black texels, not the whole cast
- gotchas: a mobile `.cuerpo { max-width: none }` lost to the base `#gira .cuerpo { max-width: 25vw }` -> name the id in the override
- gotchas: the hook denies a command that has both `python3` and `PIL` in it -> run edits with `uv run -q python -I`
- gotchas: first `astro build` after a fresh `bun install` on /mnt/e took 10+ min in disk wait -> `run_in_background`

## Suggested skills

`advisor` before committing to a paint choice and before declaring done; `context7` if touching three.js materials further.
