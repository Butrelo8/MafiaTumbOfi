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
radius 0.3 / threshold 2.0 in linear HDR, `OutputPass` with the renderer's AgX). It is a lazy chunk (`import()` after the first
frame, 18.9 KB raw) that a phone never requests (`TELEFONO` skips it). In `src/scripts/vivoSecciones.ts` the frame uses
`bloom.render()` when it exists. The low-fps probe (>20 ms) now turns bloom off first; a second slow stop then drops the DPR as
before. `?sinbloom` is a measuring switch only. `scripts/medir-bloom.mjs` makes the pairs below.

```
phone entry (final combined check): 2,334,121 B / 3,000,000 B, pass; bloom chunk not requested
bun test: 136 pass; bun run build: ok
calls/tris per stop identical with and without bloom (72/1090190, 95/1168378, 86/1166726, 99/1173864)
390 pages report bloom=false at all four stops
```

Direct bloom-pass readback at 1440 on SwiftShader (half-resolution 720×450 target; linear Rec. 709 luma, mean / p95 / p99):
the stop 2 hood crop (viewport x=0, y=520, 350×240) fell from 0.01868 / 0.06683 / 0.30567 at threshold 1.0 to
0.00184 / 0.00513 / 0.01916 at 2.0 (mean -90.1%). The stop 4 far-road headlamp crop (x=1310, y=145, 110×105) went from
0.12028 / 0.45608 / 1.53478 to 0.11271 / 0.41437 / 1.48152 (mean -6.3%). These are pixels from the bloom pass target itself,
not final-image luminance. Full values and crop coordinates: `assets/41-desktop-bloom/pass-luma.json`.

Frame time at 1440, with / without bloom: **not measured on a real GPU**. SwiftShader timings are not useful for cost. Kimi's
+2–5 ms GPU estimate stands unchecked; run `node scripts/medir-bloom.mjs <url> <dir> 60` on the Mac WebKit pass before closing.

Before stills (threshold 1.0): `assets/41-desktop-bloom/{1440-con,1440-sin}-parada1..4.jpg` and
`assets/41-desktop-bloom/390-con-parada1..4.jpg`. After stills (threshold 2.0):
`assets/41-desktop-bloom/after-2/{1440-con,1440-sin}-parada1..4.jpg` and `assets/41-desktop-bloom/after-2/390-con-parada1..4.jpg`.

Seen in the stills, for the owner to judge: threshold 2.0 sharply reduces the hood bloom while retaining nearly all of the selected
stop 4 headlamp bloom. The owner still needs to check the glow on device and whether the remaining hood/rack sheen reads as haze.
- The bloom frame is not pixel-identical to the plain one even apart from the glow: materials with `toneMapped: false` (baked world, `CHARCO` pool) now pass through AgX in `OutputPass`, and the clear colour does too. Stop 2's windshield shows the riders with bloom and black without it in the stills, and the overall image is a little lifted. Not investigated.
- `CHARCO` was **not** reduced (gain still 2.0): its glow was calibrated to a Cycles reference (L* 41.4 vs 43.7) and I did not re-calibrate it under the new output path. Console screen and LEDs: the screen at stop 1 shows no visible bloom (the release card is display-referred, below the threshold).
