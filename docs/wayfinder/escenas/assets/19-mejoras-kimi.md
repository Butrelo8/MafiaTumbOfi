# Ticket 19: make the live scene fuller

Current: three **0.181.0**, 512 px WebP, Draco, live truck lights and generic `RoomEnvironment`; Cycles bakes only road, trees and headlight pool. GLBs: `escena` 1.71 MB, `camion_extras` 1.17 MB, `reparto` 3.47 MB. **D/P** = desktop/phone raw incremental MB; fps, hours and atlas sizes are estimates pending A/B tests.

## Lighting

| Idea and visible change | Cost and fps risk | Effort; replacement; checked API |
|---|---|---|
| **Per-stop Cycles lightmaps.** Bake GI/AO for cab, cast and cargo: soft, grounded faces/console detail instead of black patches and the manual cab ceiling. | D: +0.4–0.8/stop; P: +0.3–0.7/stop, streamed. Low sustained risk: unlit phone drops most live lights; one-time bake/transcode hitch. | **16–24 h.** Phone `MeshBasicMaterial`; desktop `lightMap` + restrained key. Replace `domo`, `lamparas`, `tablero`, `postes`, `HemisphereLight`, `ocluirCabina`; keep moving headlamps only as needed. **Blender 4.5 LTS Combined/Diffuse UV bake**, extending `vivo_bake.py`. |
| **Night-specific environment.** Small highway-night HDR gives navy paint/chrome road-matched reflections instead of studio white. | D: +0.10–0.25 HDR + one-time PMREM; P: +0 when baked. Low fps risk. | **2–4 h.** Replace `fromScene(new RoomEnvironment())` / `environmentIntensity=.12`. **r181 `HDRLoader` + `PMREMGenerator.fromEquirectangular`** checked locally. |

## Textures and materials

| Idea and visible change | Cost and fps risk | Effort; replacement; checked API |
|---|---|---|
| **Selective KTX2/Basis tier.** ETC1S/UASTC only for large repeat/lightmap atlases: better mip stability and ~4–8× less GPU memory than decoded RGBA—not necessarily smaller downloads. | D/P: A/B atlas bytes against WebP; **+0.585 MB once** raw JS/transcoder. Medium initial hitch; low sustained risk/possible bandwidth gain. | **4–6 h.** Replace selected `sharp` WebP outputs; retain tiny WebPs. **glTF Transform 4.5.0 `etc1s`/`uastc`; r181 `KTX2Loader.setTranscoderPath/detectSupport/setWorkerLimit` + `GLTFLoader.setKTX2Loader`** checked. |
| **Shared detail/bake atlas.** Restore leather grain, stitching, vinyl and edge wear on the close console without featureless black materials. | D: +0.10–0.30, low lookup cost; P: +0.05–0.15 folded into unlit bake, low risk/no extra draws. | **4–8 h.** Exempt `tripo_*` / `u_consola_*` from `aplanar()` and blanket 512 resize; merge one atlas, not per-prop shaders. **Blender 4.5 selected-to-active Normal/Diffuse bake** checked. |

## Libraries and tools

| Idea and visible change | Cost and fps risk | Effort; replacement; checked API |
|---|---|---|
| **Meshopt geometry/animation A/B.** Same pixels; shorter entry/rail decode stalls. | D/P: GLB size **not verified** until A/B. Raw decoder **0.251 → 0.0248 MB**, saving ~0.226; neutral fps, lower hitch risk. | **2–4 h.** Replace `draco()` and `DRACOLoader` only after byte/visual checks. **glTF Transform 4.5.0 `meshopt`; r181 `GLTFLoader.setMeshoptDecoder`; bundled meshoptimizer 0.22** checked. |
| **Desktop-only restrained bloom.** Thresholded lamp/LED glow, not a lighting substitute. | D: +0.05–0.10 JS + 10–50 MB targets, +2–5 ms GPU = medium/high DPR risk; P: **off, +0 MB**, no risk. | **4–6 h.** `composer.render()` replaces direct desktop `renderer.render()`; reduce `CHARCO` double glow. **r181 `EffectComposer`, half-resolution `UnrealBloomPass`, `OutputPass`** checked incl. AgX. |

## A fuller world

| Idea and visible change | Cost and fps risk | Effort; replacement; checked API |
|---|---|---|
| **Near-field roadside kit.** Instanced guardrail posts, reflectors, low shrubs and kilometre boards every 6–12 m create speed/parallax without large models. | D: +0.20–0.50, 3–5 calls, low risk; P: +0.10–0.25 streamed, ~150-instance cap, mostly opaque = low/medium fill-rate risk. | **6–10 h.** Extend `mundoHorneado` / `HORNO`; reuse r181 `InstancedMesh` already proven by `flota`. No extra road GLB; retain fog culling. |
| **Occupied horizon layers.** Two baked mid/far cards with town windows, utility silhouettes and occasional services break the empty repeating tree wall. | D: +0.20–0.40; P: +0.10–0.25 streamed. Two to four transparent draws; medium tall-phone overdraw risk, so keep cards narrow. | **6–12 h incl. art.** Extend `vivo_bake.py` transparent orthographic `arboles_*` and `mundoHorneado` cards; replace repetition, not another building simulation. No new library. |

## Top 5 in order
1. **Per-stop Cycles bakes:** biggest visible fix and the unlit-phone foundation; prove the opening cab first.
2. **Selective detail/bake atlas:** rewards the console close-up while preserving merged draws.
3. **Near-field roadside kit:** strongest fuller-world return per MB and draw call.
4. **Night-specific PMREM:** cheap, coherent paint/chrome improvement.
5. **Meshopt A/B:** buys ~0.226 MB raw decoder headroom and smoother loading.

Gate each addition with transfer bytes and median frame time at 390 via `__vivo`; reject anything breaking ≤3 MB entry or the phone frame budget. Basis transcode cost and scene hitches remain **not yet measured**.

Sources: [Blender 4.5 LTS baking](https://docs.blender.org/manual/en/4.5/render/cycles/baking.html); [glTF Transform 4.5.0 CLI](https://gltf-transform.dev/cli). Three APIs and decoder sizes: installed 0.181.0 files.
