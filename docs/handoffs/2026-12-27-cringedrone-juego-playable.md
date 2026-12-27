# Handoff: MTO playable truck game (cringedrone, 2026-12-27)

Task (brief): `/home/black/projects/mothership/docs/queue/2026-12-27-mto-game-playable.md`. Worktree
`/mnt/e/Cursor Projects/MTO-frfrdrone`, branch `cc/frfrdrone`. No merge, push or deploy.
smolship waits on the report; nothing has been sent yet.

## State
The game is built and committed; only the last check run and the reports remain.

Commits on top of `d824766`:
- `424ca5a` rules module + test (`src/lib/juegoPatrones*.ts`)
- `5fe4431` slim truck GLBs (`scripts/juego/troca.mjs`, `public/juego/`)
- `03cd957` page `/juego/` (`src/pages/juego/`, `src/scripts/juego/`, `tailwind.config.mjs`)
- `dcab1fd` browser drive (`scripts/juego/probar.mjs`)

Untracked and left alone: `scripts/juego/pagina.ts`, `scripts/vivo-juego-tomas.mjs` (frfrdrone's still scripts).
This handoff is not committed.

Verified on the final code:
- `bun run build`: `dist/` equals a clean `d824766` build except the new `juego/`
  (clean build: `/tmp/claude-1001/s/159166825930/scratchpad/base/dist`), so `/escena/` and `/` are unchanged.
- `bun test`: 202 pass, 0 fail.

Link: `https://thiccpc-wsl.tail82d42e.ts.net:4585/juego/` (answered 200; added with `tailscale serve --bg --https=4585`,
routes 54 -> 55, none touched).

## Exact next step
1. **Done, no rerun needed:** the final drive (`probar,cuadros,grabar`) ended `all checks passed` at 01:03.
   Output in `~/cc-out/mto-juego/jugable/` (`390-partida.mp4`, `1440-partida.mp4`, `informe-probar-cuadros-grabar.json`).
   Its numbers: 2,973,535 bytes; frame median 6.1 ms, p95 6.2 (390) / 6.1 (1440); 4x CPU throttle 12.1 / 24.3, worst 48.5;
   geometries 85 / 87 and textures 37 over six runs; no console errors. The command below is only for after a change.
2. The server on 4585 was a background task of the old session. If `ss -ltn | grep :4585` is empty, start it with
   `run_in_background`: `node scripts/servir-dist.mjs dist 4585`. Restart it after any rebuild (it caches brotli).
   Leave it running for the owner.
3. Look at stills from the two new videos. **Not yet checked:** that the headlamp fix (`st_faro` 0.3 in `escena.ts`)
   removed the two white bars on cars just passed.
4. Write the brief's 8-line report (link first: link, numbers, what is rough, what you doubt) to
   `~/cc-out/mto-juego/jugable/informe.md`.
5. cc-deck report to `/home/black/.cache/cc-deck/reports/all/cringedrone-1798352671.md`: summary of at most 3 lines,
   a `paths: a; b` line, then `model: sonnet effort: high`, then last line `verdict: fine|redo|wrong-model`
   (my judgment: fine). Then SendMessage exactly `smolship` one line pointing at it; if the name is not there,
   send to no one else.

Drive command:

    PW='E:\tmp\pw-vivo\node_modules\playwright-core' CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe' \
    WSLENV=PW:CHROME node scripts/juego/probar.mjs http://127.0.0.1:4585 ~/cc-out/mto-juego/jugable probar,cuadros,grabar

## Numbers
From the full run just before the headlamp tweak; replace with `informe-probar-cuadros-grabar.json`.
- Bytes on a phone: 2,973,432 (limit 3,000,000; 26 KB to spare).
- Draw calls ~104, triangles ~540,000 at 390 and 1440.
- Frame time, Windows Chrome, RTX 4070 Ti: median 6.1 ms, p95 6.2. At 390 with 4x CPU throttle: 12.1 / 24.2, worst 42.4.
- Geometries 85 (390) / 87 (1440) and textures 37, the same over six runs; no console errors; swipes, taps, arrows,
  A/D, pause on hide, blocked localStorage and Reduce Motion all passed.
- A real iPhone: not verified.

## Decisions taken
- Script bundled apart by an esbuild endpoint (`juego.js.ts`), which exports private helpers of `vivoSecciones.ts`
  at build time; that file is not edited.
- Phone bakes and no bloom at both sizes (desktop has less glow than the `/escena/` page).
- Left out: gantries and arch (bytes, and they cross the lanes), engine sound (`engine-sound.sh` has no local clone,
  would need a download), page-view and click tracking (the preview has no `/e`; add it at launch).
- No time cap: a run ends only on a hit. Speed 16 -> 32 m/s over the first km (~45 s); a row every ~1.2-1.5 s.
- "Escuchar en Spotify" links the catalog's lead release (as `/escena/` does), artist page as fallback.

## Rough and doubtful (for the report)
- Headlight pool ends in a straight edge, bushes and chapel are flat cut-outs (brief: not now).
- A side hit shows the two vehicles overlapping a little.
- Fun and difficulty have had no human player; only an autopilot that always knows the free lane.
- Open for the owner: the stills brief had told them "45-60 s at most"; the playable brief asks for no cap.
- Unverified: whether a swipe near the screen edge triggers Safari's back gesture.

## Gotchas
Method ones go in the report as `gotchas:` lines (this repo's CLAUDE.md routes them to visual-lab).
- gotchas: a new Astro page importing three or font CSS changes other pages' files -> bundle it apart, import woff2 with `?url`, exclude it from Tailwind `content`, compare `dist/` with a clean HEAD build.
- gotchas: Playwright `recordVideo` fails on Windows without its own ffmpeg -> CDP `Page.startScreencast` frames + WSL ffmpeg concat.
- gotchas: `vivoRuedas.ts` builds the rear wheels as copies of `rueda2`/`rueda3` -> dropping the front nodes removes all four.
- gotchas: `parada-carroceria.glb` has sparse morph-target accessors -> a GLB filter must remap them.
- gotchas: Python text-mode editing turns CRLF files (`tailwind.config.mjs`) into LF -> open with `newline=''`.

## Suggested skills
- `preview-for-phone` if the server or route must be redone.
