---
title: Fallback stills that match the four stops
type: build
status: open
assignee:
gate:
blocked_by: [32]
closed_as:
gist:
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
`entry_bytes <= 3000000` from `medir-peso.mjs`. Keep this ticket open until those checks pass.
