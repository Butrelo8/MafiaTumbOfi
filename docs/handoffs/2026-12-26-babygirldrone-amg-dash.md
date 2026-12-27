# Handoff: AMG instrument glass at stop 1 (babygirldrone, 2026-12-26)

**Brief (read it first, it holds the limits, the proof and the report format):**
`/home/black/projects/mothership/docs/queue/2026-12-26-mto-dash-screen-amg-build.md`. Worktree
`/mnt/e/Cursor Projects/MTO-uncdrone`, branch `cc/uncdrone`. No merge, push, paid call or upload.

## Done and committed (worktree clean)
- `339e12c` look C wired in place of the card; A and B deleted; speed logic `src/lib/vivoMarcha.ts` + test (speed
  shown, redraw limit, Reduce Motion); desktop camera in `cameras.json` (`19-r3-inside-b-v` and `-h`; phone unchanged).
- `4c3ba95` glow: `derramarTablero` in `src/lib/vivoTablero.ts` (shader patch on the dash materials, no light or draw call).
- `bbc0b0e` `scripts/vivo-tablero-tomas.mjs` now shoots and measures the built page and records stop 1 by screencast.

Brief items 1-4 (wire, glow, life, camera) are done and looked at. Item 5 (stills) and most of the proof are not.

## Exact next step
1. `bun run build`, then `node scripts/servir-dist.mjs dist 4741` with `run_in_background` (restart it after every
   build: it keeps old HTML in memory). My server and capture are stopped.
2. `node scripts/capturar-r3.mjs http://127.0.0.1:4741` (origin only; `run_in_background`, SwiftShader, slow). My run was
   stopped before it wrote anything. It rewrites all four stops: keep `public/prototipo/r3-1-{h,v}.webp`, restore
   `r3-{2,3,4}-*` with `git checkout -- <those files>`. Look at both new stills.
3. Rebuild, restart the server, then `node scripts/probar-stop1-flash.mjs http://127.0.0.1:4741` and
   `node scripts/probar-r3.mjs http://127.0.0.1:4741/escena/`. Neither has run on this code.
4. Entry bytes: `node /home/black/.claude/jobs/9644e8a3/tmp/entry.mjs http://127.0.0.1:4741/escena/` (limit 3,000,000;
   main is 2,768,484). Not measured yet.
5. `bun test && bun run build` once at the end (`bun test src` was 133 pass before the glow).
6. Ticket `docs/wayfinder/escenas/tickets/47-dash-instrument-screen.md`: update the resolution; commit with the stills.
7. Report and message as the dispatch says (below).

## Numbers already measured (Windows GPU)
| | 360 | 390 | 768 | 1440 |
|---|---|---|---|---|
| draw calls, stop 1 | 99 | 99 | 108 | 113 (C's still: 99 phone, 113 desktop) |

Redraw: canvas draw 0.5 ms max, upload 0.4 ms max, only the dial (208x207 phone, 277x276 desktop); at least 254 ms
apart; speed 66-72 km/h, needle 1.24-1.34; zero redraws at stop 2 or while the page is between stops.

## Decisions taken (not in the brief)
- The old card mesh stays as an unseen framing anchor, still named `pantalla-release`, so framing and `probar-r3` hold.
- Clock fixed at 23:47 (still and scene must match). Band name is a literal: `catalog.json` has no band field.
- Glow strength set by eye; the first pass looked like neon paint. Per-fragment cost on a real phone not measured.
- Vertex painting for the glow rejected: trim triangles up to 8 cm.

## For the report (seen in the shots)
- Desktop, one sway end: the "Sport+" header leaves the top edge; dial and title stay whole.
- 768 (desktop pose, phone bake): driver's head covers part of the gauge side; no holes seen.
- Less real than the photos: cabin still brighter and warmer than at night, glow is subtle, no leather brow or metal
  speaker, flat chrome. Needs Mac/iPhone: Safari look and frame time on a real phone.
- The black sliver beside the console on desktop was already in C's still.

## Paths
- Shots, sheets, recording: `/home/black/cc-out/mto-dash-screen/built/` (`stop1-390.mp4`, `{360,390,768,1440}-*.png`,
  `hoja-*.jpg`). Before: `/home/black/cc-out/mto-dash-screen/stills/hoy-{390,1440}.png`; after: `built/{390,1440}-reposo.png`.
- Capture env: `PW='E:\tmp\pw-vivo\node_modules\playwright-core' CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe' WSLENV=PW:CHROME`.
- `tmp/dash/` holds uncdrone's leftovers (`tmp/dash/base` is an old build); mine are in `tmp/amg/`.

## Gotchas (go in the report as `gotchas:` lines)
- Playwright `recordVideo` in `E:\tmp\pw-vivo` wants ffmpeg-1010, Windows has 1011 -> CDP `Page.startScreencast` + WSL ffmpeg.
- Python text-mode rewrite of `cameras.json` turns CRLF into LF (whole-file diff) -> open with `newline=''`.
- `tail -20` on a failing node script hides the error -> redirect to a log file.
- `laggingbit` has uncommitted edits in `vivoSecciones.ts` and `vivoRuta.ts`; mine there are imports, `vivirTablero`,
  one call after `placa.revisar()`, one after `reflejarLunas`, and an argument to `cargarPantallaRelease`.

## Report rules from the dispatch
Summary of at most 3 lines plus paths to `/home/black/.cache/cc-deck/reports/all/babygirldrone-1798344133.md`, then
SendMessage `smolship` (exactly that name) one line pointing at it. Before the verdict a `paths:` line; then
`model: sonnet effort: high`; last line `verdict: fine|redo|wrong-model`. Brief asks for a report of 12 lines max.
Todos via create_task take runKey `babygirldrone-1798344133`. No `cc-deck spawn`.

## Suggested skills
`handoff` (if needed again). Read `~/.claude/guides/commits.md` before committing.
