---
title: Give each stop its content
type: build
status: closed
assignee:
gate:
blocked_by: []
closed_as: done
gist: Stop links, dates empty state and phone plate cue shipped; main 6628e99.
---

## Question

Música and Redes have headings without content, tour dates are hardcoded empty, and touch users get no booking cue at the plate (src/pages/escena.astro:58-79; ticket 15 Resolution). Add Escuchar, working social links beside the cases, windshield dates with a useful empty state, and a discreet 'Toca la placa para escribirnos' cue at rear B. Copy in Spanish; client facts from research/contenido/.

Cost: 7-11 h; +0.005-0.015 MB entry, low risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- Every link works (Escuchar, socials, /wa); dates show or an empty state.
- Screenshots of each stop at 390 and 1440.
- visual: owner reads the copy.

```sh
bun test && bun run build
```

## Resolution

### Paused (2026-12-18, Claude usage limit; a Codex drone finishes it; the ticket stays open)

**Built, committed on `cc/cookeddrone`:**
- `src/lib/fechas.ts` + `fechas.test.ts` (12 tests): the dates reader, plan §5 rules (version 1, Mexico City "today" as a string, past rows dropped, today kept at 23:30 CST, `ciudad` and `post` required, https-only links, ascending, 404/bad JSON/rejected fetch = empty state).
- `src/scripts/fechasGira.ts`: after first paint, fetches `/data/fechas.json` and swaps the empty state for one row per date. `public/data/fechas.json` is deliberately not created (the watcher writes it); the 404 in the console is that.
- `src/scripts/placaCue.ts`: "Toca la placa para escribirnos", touch only, not under reduced motion, after `data-listo` and 400 ms on the Contratación stop, gone at the first click on `#placa-whatsapp`. It reacts only to a real `aria-current` change (mark() rewrites it on every scroll event).
- `src/pages/escena.astro`: Música (filled Tecla "Escuchar PUTIFRESA en Spotify" from `loadCatalog()` first release + "Escúchanos en Apple Music"), Redes (Instagram, TikTok, YouTube, Facebook, 44 px rows), Gira (empty-state sentence as the Instagram link + Contratar Tecla, `#fechas-lista` for runtime rows), plate cue. Not touched: `vivoSecciones.ts`, `placaWhatsApp.ts`, `paradas`, nav, `mark()`. Runtime rows need `:global()` in the page CSS (Astro scopes `<style>`).
- `docs/design/references.md` (new table "Stop content", 4 sections) and `DESIGN.md` (Overview "no tour dates" amended to "no invented dates", 3 Components rows).

```
bun test: 177 pass, 0 fail; bun run build: ok (after the last code change, the cue de-flicker)
refs-check --sections escuchar,redes,fechas,placa-cue: section-has-row, path-exists, row-complete, ficha-measured PASS;
  row-cites-library FAIL 16, identical to the baseline before my rows (the older Scene props rows; baseline saved at scratchpad/refs-baseline.txt, not committed)
slop-check src/pages/escena.astro: no FAIL, one REVIEW pill-button css:12 (the existing nav, not mine)
links (curl -L, browser UA): Spotify album, Apple Music, Instagram, TikTok, YouTube, Facebook all 200 (Instagram/TikTok/Facebook may serve a login wall to bots; 200 is not proof of the profile page)
/wa href through wa.js in node: 302 -> https://wa.me/5212283538827?text=Hola%20Mafia%20Tumbada%2C... (3 /wa hrefs on the page)
390 capture (contenido-390.json): link heights Escuchar 52, Apple Music 44, Instagram/TikTok/YouTube/Facebook 44 each, Gira sentence 48, Contratar 52;
  cue at stop 4: hidden on stops 1-3, visible at stop 4 (rect y 172-201, plate centre y 485, no overlap), hidden after the first plate click;
  fake fechas.json (3 rows, 1 past): list shows 2 rows with Publicación and Boletos links, empty sentence hidden
console: 404 /data/fechas.json (expected, file absent); 404 /e (the static server has no Worker)
```
Screenshots at 390: `E:\Cursor Projects\MTO-cookeddrone\docs\wayfinder\escenas\assets\merge-check\390-36-{cabina,caja,gira,placa}.jpg` and `390-36-gira-fechas-FAKE.jpg` (FAKE rows, only to show the list state). 1440: only `1440-36-cabina.jpg` exists (the run was stopped).

**Left:**
1. Capture the other three stops at 1440, and the cue at 1440 (it must stay hidden there: `(pointer: coarse)` is false) plus `1440-36-gira-fechas-FAKE.jpg`. Re-take the 390 shots only if the page changes.
2. `revisar.sh web` at 390 and 1440 (died on a 30 s screenshot timeout in ticket 15 under SwiftShader; if it dies again record it as not verified) and `scripts/medir-peso.mjs` for `entry_bytes` (budget +0.005-0.015 MB over the ticket 15 value 1,883,189).
3. Check the gira "Contratar" Tecla and the Redes rows against ticket 32's final layout once it merges (content blocks sit top-left under each h2; stop 2 at 390 shows the rows over the roof cases' upper edge, readable on `--panel`).
4. Owner reads the copy (done-check, visual). Copy to read: "Escuchar PUTIFRESA en Spotify", "Escúchanos en Apple Music", Redes rows, "Las próximas fechas salen primero en nuestro Instagram", "Contratar", "Toca la placa para escribirnos".
5. Report `gotchas:` lines (below) and the DESIGN.md change (Overview "no tour dates" amended, with a pointer to plan §5).

**Exact commands (from `/mnt/e/Cursor Projects/MTO-cookeddrone`, `node_modules` symlinked to `../MTO/node_modules`, never `git add` it):**
```sh
bun test && bun run build
node scripts/servir-dist.mjs dist 8839        # run_in_background; stop with TaskStop; a fresh server after each build
node docs/wayfinder/escenas/assets/merge-check/contenido.mjs http://127.0.0.1:8839/escena/ 1440   # run_in_background; ~10 min under SwiftShader
~/projects/visual-lab/scripts/revisar.sh http://127.0.0.1:8839/escena/ && node scripts/medir-peso.mjs   # see each script's header for args
python3 -I ~/projects/visual-lab/web/scripts/slop-check.py src/pages/escena.astro
python3 -I ~/projects/visual-lab/web/scripts/refs-check.py docs/design/references.md --sections escuchar,redes,fechas,placa-cue
```

gotchas:
- Astro `<style>` is scoped, so rows created at runtime (`document.createElement`) get no rule -> wrap those selectors in `:global()`.
- A script that polls a camera `progreso` with `waitForFunction(fn, null)` never passes the target argument (NaN comparison) and waits the full timeout -> pass the value as the second argument.
- `mark()` rewrites `aria-current` on every scroll event, and a MutationObserver fires on same-value writes -> compare against the last value before acting.

### Verification run (2026-12-18, Sonnet, worktree of this branch at 12c50c8; SwiftShader, deviceScaleFactor 1)

Result: the 1440 captures and the phone weight are done and pass. Still open: `revisar.sh web` (not run, not asked in this batch) and the owner reading the copy.

```text
node docs/wayfinder/escenas/assets/merge-check/contenido.mjs http://127.0.0.1:8839/escena/ 1440
  links (alto px): Escuchar PUTIFRESA en Spotify 52, Escúchanos en Apple Music 44 | Instagram, TikTok, YouTube, Facebook 44 each |
                   Gira sentence (Instagram link) 44, Contratar 52 | Escribir por WhatsApp 52; every Saltar escena 44
  plate cue at 1440: hidden on all four stops (cueOculto true), as required for (pointer: coarse) false
  empty state "Las próximas fechas..." visible with no fechas.json; with the FAKE json: 2 rows (past row dropped)
    "sáb 9 de ene | FAKE Xalapa, Veracruz · Foro de prueba · 21:30 h | Publicación | Boletos", "sáb 23 de ene | FAKE Veracruz, Veracruz | Publicación", empty state hidden
  console: 404 /data/fechas.json (expected, file absent) and 404 /e (static server has no Worker); no page errors
medir-peso (phone, 4G emulation): entry_bytes=1,848,429 (cap 3,000,000) pass; after_bytes=7,328,146; gesture 1 842,269 of 1,048,576 pass, gestures 2-5 0
  (the Paused note's baseline 1,883,189 is from ticket 15 on another base; this branch's parent was not measured, so the +0.005-0.015 MB delta is not verified)
```

Images (committed in `docs/wayfinder/escenas/assets/merge-check/`): `1440-36-cabina.jpg`, `1440-36-caja.jpg`, `1440-36-gira.jpg`, `1440-36-placa.jpg`, `1440-36-gira-fechas-FAKE.jpg` (FAKE rows, only to show the list state), data in `contenido-1440.json`. In E: form: `E:\Cursor Projects\MTO-v-cookeddrone\docs\wayfinder\escenas\assets\merge-check\` while the worktree exists, otherwise from the branch.
Layout notes from the shots: at 1440 stop 2 the Redes panel (top-left) overlaps the upper-left roof case edge and the stop 3 panel sits over the left headrest; both stay readable on the dark panel.
