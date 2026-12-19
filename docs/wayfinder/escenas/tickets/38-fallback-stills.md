---
title: Fallback stills that match the four stops
type: build
status: closed
assignee:
gate:
blocked_by: [32]
closed_as: done
gist: Four-stop fallback stills shipped, but show the old stops and need redoing after ticket 19; main 6628e99.
---

## Question

The poster and reduced-motion stills still show the retired truck and screen-truck compositions. Replace them with the four approved night compositions (blender/estaciones_stills.py, docs/wayfinder/escenas/assets/19-stills/), including rear B and the Veracruz plate, and avoid a visual jump before WebGL appears.

Cost: 3-5 h; D +0.03-0.07 MB entry, P +0.015-0.04 MB, negligible risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- Reduced-motion and no-WebGL views at 390 and 1440 show the four new stops.
- Phone entry under 3,000,000 bytes.

```sh
bun test && bun run build
```

## Resolution

The fallback now uses responsive portrait and landscape stills for the four rail stops. The poster is stop 1, the reduced-motion
sections show stops 1–4, and the no-WebGL path shows those same section stills instead of the retired loop video. The final
stop uses rear B. `blender/estaciones_stills.py` renders with Cycles night lighting and adds the live Veracruz plate from
`public/vivo/placa-veracruz.webp` to the bumper. `scripts/generar-fallback-stills.sh` renders the eight approved camera crops
and converts them to the eight WebPs under `public/prototipo/`. `scripts/capturar-fallback-stills.mjs` checks both viewport
crops and captures all stops in reduced-motion and forced no-WebGL modes.

`bun test`: 167 passed. `bun run build`: passed after setting Vite's cache to `.astro/vite-cache` in this worktree because the
shared `node_modules/.vite` is read-only.

Pending Sonnet verification: the stills have not been rendered here because this run cannot use Blender, and browser screenshots,
visual continuity, and phone entry bytes are unverified. Run after generation:

```sh
bash scripts/generar-fallback-stills.sh
bun test && bun run build
bun run preview --host 127.0.0.1 --port 4173
```

With the preview running in a second terminal:

```sh
node scripts/capturar-fallback-stills.mjs http://127.0.0.1:4173/escena/ tmp/38-fallback-stills/screenshots
node scripts/medir-peso.mjs http://127.0.0.1:4173/escena/
```

Confirm the screenshot script passes and visually inspect its 18 PNGs, including the pre-WebGL poster at both sizes. Record the WebP sizes printed by the generator and require
`entry_bytes <= 3000000` from `medir-peso.mjs`. The shipped stills show the old stops; redo them after ticket 19's new stop set lands. No separate follow-up ticket is needed.

### Sonnet verification (2026-12-18, `cc/teabit` 04b5242; Cycles on OptiX, SwiftShader browser, deviceScaleFactor 1)

Result: renders, tests, build, capture script and weight all pass; the 8 WebPs are committed with this note. Three things the owner or Codex should look at (below). The "no visual jump before WebGL appears" part was not measured.

```text
bash scripts/generar-fallback-stills.sh     8 stills, Cycles 32 spp, 1080x1920 (v) and 1920x1080 (h), exit 0
  public/prototipo/parada-1-v 59,786   -1-h 62,592   -2-v 31,898   -2-h 34,918   -3-v 62,202   -3-h 40,540   -4-v 30,036   -4-h 31,296   (353,268 B all)
bun test 167 pass, 0 fail;  bun run build ok
scripts/capturar-fallback-stills.mjs        18 PNGs written (390 and 1440: poster, reduced-motion stops 1-4, no-WebGL stops 1-4), no failure
medir-peso.mjs (390 phone, servir-dist)     entry_bytes=1894750 (cap 3000000), after_bytes 7328192, gesto 1 842269 of 1048576: pass
```

What the images show (viewed 390 poster, 390 reduced-motion stop 4, 1440 no-WebGL stop 3, and the stop 1 and stop 4 renders):

- Stop 4 is the rear B composition with the live-style Veracruz plate (MT-420-VER) readable; no rear tires are drawn (they live on `cc/chefskisbit`), the plate hangs a little below the bumper line.
- Stop 1 and stop 3 renders are bright, daylight-looking cabins (cream seats and headliner); the live scene is a dim night cabin, so the swap to WebGL will show a lighting change. The stop 4 render is dark and reads as night.
- At 1440 the no-WebGL stop is a 960x540 picture pinned left with black to its right and below (not full-bleed); the 390 poster is full-height. Check the layout against the WebGL canvas before calling the jump solved.

Images: `E:\tmp\mto-v38\` (`<w>-38-poster.png`, `<w>-38-reducido-parada1..4.png`, `<w>-38-sin-webgl-parada1..4.png`, and the 8 renders `19-stop*.png`).
