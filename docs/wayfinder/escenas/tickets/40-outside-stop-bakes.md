---
title: Bake the light on the three outside stops
type: build
status: open
assignee:
gate:
blocked_by: [19]
closed_as:
gist:
---

## Question

Ticket 23 bakes only the inside stop (stop 1, console). Stops 2 (front three-quarter B behind tinted glass), 3 (roof
cargo 2A) and 4 (rear 4B with the plate) still use live lights plus the night environment from ticket 29. Extend
`blender/vivo_bake.py`'s per-vertex `Horno` bake to the exterior cuts each of those cameras sees (`parada-carroceria.glb`,
`parada-carga.glb`): soft AO and GI under the rack and cargo, warm headlight bounce on the bumper and spare wheel, grounding
against the road. Phones go unlit on baked faces, as in ticket 23; desktop takes it as emissive radiance and keeps live
specular. Keep ticket 29's environment on paint and chrome (the audit's warning: the cabin bake once made exterior paint
near-black). Files: `blender/vivo_bake.py`, `scripts/vivo-horno-empaquetar.py`, `src/lib/vivoHorno.ts`, `src/scripts/vivoSecciones.ts`.

Cost: Kimi's estimate D +0.4–0.8 / P +0.3–0.7 MB per stop streamed, 16–24 h for all stops (`assets/19-mejoras-kimi.md`,
"Per-stop Cycles lightmaps"); stop 1 is already done, so expect less. Streamed after the first frame.

## Done-check

- Record the bake files and byte sizes per stop; phone entry stays under 3,000,000 bytes (`scripts/medir-peso.mjs`).
- Before/after stills of stops 2, 3 and 4 at 390 and 1440; paint and chrome still reflect.
- visual: owner checks the outside stops read grounded and lit by the road, not flat.

## Resolution (away run, 2026-12-20, Sonnet; owner visual check still open)

**Method.** `GT_EXTERIOR=2,3,4 GT_LARGO=0.12 GT_SUAVE=4 blender/vivo_bake.py … cabina 128` (Cycles OPTIX, 128 spp, about 2 min) imports the shipped
`parada-carroceria.glb` and `parada-carga.glb`, adds an asphalt plane under the tyres, a moon, the pole lamp and a low warm area light behind the truck
(the headlights of a following car), and keeps only vertices the stop cameras see (stop 2 front, stop 3 roof, stop 4 rear and the swept leg to it).
`scripts/vivo-horno-empaquetar.py <npz> <dir> 0.8 1 0 0.5` (with `HORNO_CALIDO=0.1`) packs three streams per tier:

- matte parts (`g63_goma|plastico|rin_negro|pinza`, `carga_red*`, wheels): Combined radiance, `exterior-horno-{d,p}.bin`. Phone: unlit `MeshBasicMaterial` on the
  baked triangles. Desktop: emissive `horno` plus live specular (`materialHorno`, now chaining the sweep patch).
- glossy parts (`carpaint|cromo|aluminio|carbono`): they keep the lights and ticket 29's environment. `exterior-calido-*.bin` adds a warm bounce (emissive, tinted by
  the paint) and `exterior-oclu-*.bin` scales the indirect light (hemisphere and environment) by the ambient occlusion (strength 0.8).
- the textured `k3_*` props stay live (`subdividir` carries no uv); they occlude the roof paint under the cargo in the AO bake.

Page: `hornearExterior` runs in `cargarExterior` after the sweep patches, so the bake streams with the cuts after the first frame; missing files leave the live light.

**Files and sizes** (`public/vivo/`, bytes, desktop / phone): `exterior-horno` 28,523 / 25,953, `exterior-calido` 12,958 / 11,825, `exterior-oclu` 12,614 / 11,091.
Total 54,095 desktop, 48,869 phone, against Kimi's 0.3-0.7 MB per stop. Not per stop: one set serves the three stops (the union of what they see).

**Measured** (`node scripts/medir-peso.mjs http://127.0.0.1:4496/escena/`, phone profile): `entry_bytes=2331747 after_bytes=6210863 limit=3000000 pass`; the three phone
bake files load after the first frame (26,192 + 12,064 + 11,330 B on the wire), none in the entry. `bun test` 133 pass, 0 fail; `bun run build` completes.

**Stills** (`assets/40-bake/parada{2,3,4}-{1440,390}-antes-despues.jpg`, left before, right after, `PARADA=n scripts/vivo-horno-tomas.mjs`).

**Initial known gaps / not verified (rechecked below)**
- Stop 4 tail lamps and stop 2 brake calipers read redder than before (the matte bake lights the red lens and the calipers); cause for the lamps not isolated. Exposure call (`0.8`) or exclude `pinza`.
- The warm "headlight bounce" is a car behind the truck (stop 4 reading); stop 2 and 3 have no light of their own in the bake. The amber sweep (`barrerExterior`) is lost on baked matte triangles (bumper, wheel).
- Phone paint and chrome were not made unlit (audit warning): they only gain occlusion and the warm bounce. Mid-day variant, real phone GPU, Safari: not checked.
- Textured cargo props are not baked. Wheel nodes with several primitives share one name in the bake, only the vertex-count check keeps them apart.
- Round 1-3 tuning of the exposure was by eye on stop 4 only; stops 2 and 3 use the same numbers.

visual: owner checks the outside stops read grounded and lit by the road, not flat.

## Recheck (2026-12-20)

**Calipers.** Removed `g63_pinza` from the matte bake selector. The regenerated desktop and phone headers each list 7 meshes and no `pinza`; the live material now keeps its original red hue. Packed files in bytes: `exterior-horno-d/p` 26,201 / 23,891; `exterior-calido-d/p` 12,961 / 11,824; `exterior-oclu-d/p` 12,613 / 11,087.

**Tail lamps.** The `web_luz_calavera` material remains marked `solo` before fusion and is absent from the bake header. The packer's `0.8` scales baked radiance; it is not renderer exposure. A same-build SwiftShader capture with exterior bins bypassed and enabled gave the lamp crop the same red-pixel median in both cases: 11.4° hue, 179.4 luma (1,362 red pixels each). The lamp core therefore does not shift with the matte bake or its exposure. The older JPEG composite measured 10.9° / 53.1 before and 6.9° / 32.9 after; it is a different capture pipeline, so only the controlled PNG A/B is used to isolate the bake.

**Caliper crop.** The same-build 390 px crop was pixel-identical with bake bypassed or enabled (2,016 pixels; 0 RGB differences). Both had median 27.0° hue / 26.3 luma over 209 red pixels. The older JPEG composite measured 26.7° / 22.2 before and 21.4° / 19.4 after baking, so the restored live caliper is back at the pre-bake hue.

Controlled crops and the rerunnable comparison are in `assets/40-bake/crops/` and `assets/40-bake/medir-colores.mjs`. Crop masks: lamp `R>24, R>1.45G, R>1.45B`; caliper `R>18, R>1.25G, R>1.25B`. Current bake on/off crops are visually matched at the same stop and viewport. The owner still needs to check the outside stops on a phone.
