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
