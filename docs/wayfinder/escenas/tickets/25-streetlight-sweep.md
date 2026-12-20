---
title: Sweep streetlights across the cabin
type: build
status: open
assignee:
gate:
blocked_by: [19]
closed_as:
gist:
---

## Question

Synchronize a narrow amber sweep across the dash with the existing 64 m lamp spacing. Retune the two moving point
lights on desktop; on phones, scroll one dash strip and fade to the base bake at low fps. Files:
`src/scripts/vivoSecciones.ts`, `src/scripts/escena.ts`.

Cost: 3–5 h; D 0 / P 0.01 MB, low risk (`docs/wayfinder/escenas/assets/19-mejoras-astra.md`, “Let each pole pass
through the cab”).

## Done-check

- Record the sweep interval and phone strip byte size; low-fps mode returns to the base bake.
- visual: owner checks the sweep reads as passing streetlights.

## Resolution

The two desktop pole lights follow the existing pole positions, with a warmer, tighter 85 cd / 20 m falloff. On the phone baked cabin, a shader adds a narrow amber strip over the dashboard's baked vertex colours; no image asset, geometry, or extra draw call is added. It follows the nearest pole's world position. The existing post-load frame probe fades the strip to the untouched bake over 0.6 s when the median exceeds 20 ms; the probe also disables the desktop pole lights. The old `escena.ts` is a separate scene and is unchanged.

- Sweep interval: 64 / 19.2 = **3.33 s** at the configured speed. The 20 m pass spans about 1.04 s.
- Phone strip image bytes: **0** (procedural shader); total entry transfer impact has not been measured.
- `bun test`: 164 pass, 0 fail, including phase and low-fps fade tests. `bun run build` failed on the read-only shared Vite cache; `bun run build --config .astro-build-ticket25.mjs` passed with a temporary config pointing Astro and Vite caches to `/tmp`.

**Mothership checks required (not verified here: no browser or port):**

1. At `/escena/`, capture a phone-width video of stop 1 for at least two passes and matching screenshots at strip left, centre, right and between passes; confirm it appears on the dashboard over the unlit bake, moves with the roadside lights and does not spill onto unrelated surfaces. Repeat a desktop video at stop 1 to judge the two retuned lights.
2. On a mid-range phone, measure frame time and force or reproduce the post-load median above 20 ms; capture before/after showing the strip fading back to the base bake and check shader/console errors.
3. Run `node scripts/medir-peso.mjs <scene-url>` on the final integrated build and record phone entry bytes against the 3,000,000-byte cap.

The strip position, brightness, desktop tuning, shader compilation and real-device performance remain visually and operationally unverified.

### Merge-check measurements (2026-12-17, SwiftShader, DPR 1, build of 854f233 served with `scripts/servir-dist.mjs`)

Scripts and raw data: `assets/merge-check/barrido.mjs`, `comparar-barrido.py`, `barrido-*.json`, `390-25-*.png`, `1440-25-*.png`.

```text
Sweep interval        64 m / 19.2 m/s = 3.333 s (desktop stepped run: 0.96 m per 0.05 s step -> 3.333 s)
                      phone stepped run: strip hands over to the next pole after 64.32 m of travel
Phone strip bytes     0 (procedural shader)
Phone entry bytes     1,846,329  (medir-peso /escena/, 0 gestures; limit 3,000,000; last 1,883,189)
Dash lift vs between-passes shot (390, mean RGB change in the dash crop, strength 0 = base bake)
  left   dY +3.0   centre dR +23.7 dG +15.2 dB +8.2 (dY +15.7)   right dY +0.5   between 0.0
Low-fps fade, 390     probe: median 483 ms -> "dpr 1, sin postes"; uFuerza falls monotonically 1 -> 0 in 9.1 s
                      wall (about 19 frames of 0.48 s at the 0.05 s dt cap) and stays 0 for the next 402 samples
                      (64.6 m of travel); the shot after the fade equals the between-passes shot
Low-fps fade, 1440    probe: median 4033 ms -> both pole lights invisible and they stay off
Console               no shader or program errors; one 404 on every run (also in the WebP control and before
                      this ticket; not identified) and SwiftShader's KHR_parallel_shader_compile warning
```

Shots: `E:\Cursor Projects\MTO-speedrundrone\docs\wayfinder\escenas\assets\merge-check\` (`390-25-izq|centro|der|entre.png`, `390-25-dash-tira.png` crops the dash of all four, `390-25-lento-despues.png`, `1440-25-t000...t132.png` every 12 steps, `1440-25-lento-despues.png`). In the strip the amber stays inside the dashboard box and does not reach the riders.

Not verified: how the two retuned desktop lights read (frames exist; no brightness numbers), real-device frame time, and the owner check that it reads as passing streetlights. Ready for the owner's look; not closed.

### Re-check on the round 3 stops (2026-12-20)

At stop 1 / 390, captured left, centre, right and between-pass frames in `assets/merge-check/recheck-r3-25/`, plus the
four-frame dash strip and raw measurements. The strip remains a procedural shader (0 image bytes); phone entry measured
2,330,056 bytes under the 3,000,000-byte cap. The shader was active at the three sweep positions (`uPaso` 1.034 / 1.706 / 2.378;
`uFuerza` 0.709 / 1.000 / 0.776) and zero between passes. The dash crop's mean RGB lift against the between-pass frame was
left +3.21, centre +1.07 and right +1.43; the change is localized and subtle in the screenshots. The configured interval is
64 m / 19.2 m/s = 3.33 s; handoff positions were 63.36 m apart. The step harness reported 7.55 s, but 225 of 339 requested
steps had no movement, so its time estimate is **not verified**. SwiftShader's 83.4 ms probe tripped at the right capture and
started the expected fade; two 404 resource errors and a `KHR_parallel_shader_compile` warning were logged.
