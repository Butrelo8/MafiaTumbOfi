---
title: Restrained bloom on desktop lamps
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

Desktop only: a thresholded half-resolution `UnrealBloomPass` (three r181 `EffectComposer` + `OutputPass`, AgX kept) so
headlamps, tail lights, the console screen and LEDs glow a little. It is not a substitute for lighting; reduce the double
glow of `CHARCO`. Phones: off, 0 bytes. The low-fps probe turns it off. File: `src/scripts/vivoSecciones.ts`.

Cost: Kimi's estimate D +0.05–0.10 MB JS, +2–5 ms GPU, medium/high DPR risk; P 0 (`assets/19-mejoras-kimi.md`,
"Desktop-only restrained bloom"), 4–6 h.

## Done-check

- Desktop median frame time at 1440 with and without bloom (`scripts/medir-frame-pacing.mjs`); phone bundle unchanged.
- Before/after stills of all four stops at 1440.
- visual: owner checks the glow reads as lamps at night, not haze.

## Resolution (2026-12-20, drone run; not closed: owner visual check pending)

Built: `src/lib/vivoBloom.ts` (`EffectComposer` on a 4x MSAA half-float target, `RenderPass`, `UnrealBloomPass` strength 0.35 /
radius 0.3 / threshold 1.0 in linear HDR, `OutputPass` with the renderer's AgX). It is a lazy chunk (`import()` after the first
frame, 18.9 KB raw) that a phone never requests (`TELEFONO` skips it). In `src/scripts/vivoSecciones.ts` the frame uses
`bloom.render()` when it exists. The low-fps probe (>20 ms) now turns bloom off first; a second slow stop then drops the DPR as
before. `?sinbloom` is a measuring switch only. `scripts/medir-bloom.mjs` makes the pairs below.

```
phone entry (medir-peso, 390): 2,330,056 B before -> 2,330,576 B after (+520 B, limit 3,000,000, pass); bloom chunk not requested
bun test: 129 pass; bun run build: ok
calls/tris per stop identical with and without bloom (72/1090190, 95/1168378, 86/1166726, 99/1173864)
390 pages report bloom=false at all four stops
```

Frame time at 1440, with / without bloom: **not measured**. The only GL here is SwiftShader on a machine at load average ~27, and
frames took 0.3–12 s with no relation between runs (e.g. stop 1: 2100 ms with, 3816 ms without), so `assets/41-desktop-bloom/medidas.json`
holds noise, not a result. Kimi's +2–5 ms GPU estimate stands unchecked. Re-run `node scripts/medir-bloom.mjs <url> <dir> 60` on a
machine with a real GPU before closing.

Stills: `assets/41-desktop-bloom/{1440-con,1440-sin}-parada1..4.jpg` and `390-con-parada1..4.jpg`.

Seen in the stills, for the owner to judge:
- Tail lights (stop 4) get a soft red halo; the oncoming headlamps at stop 3 glow lightly; the roof-rack chrome and the hood's spot reflections at stop 2 also bloom (threshold 1.0 catches bright specular, not only lamps). Raise `UMBRAL` if the hood reads as haze.
- The bloom frame is not pixel-identical to the plain one even apart from the glow: materials with `toneMapped: false` (baked world, `CHARCO` pool) now pass through AgX in `OutputPass`, and the clear colour does too. Stop 2's windshield shows the riders with bloom and black without it in the stills, and the overall image is a little lifted. Not investigated.
- `CHARCO` was **not** reduced (gain still 2.0): its glow was calibrated to a Cycles reference (L* 41.4 vs 43.7) and I did not re-calibrate it under the new output path. Console screen and LEDs: the screen at stop 1 shows no visible bloom (the release card is display-referred, below the threshold).
