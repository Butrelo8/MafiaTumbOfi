# Make the ride feel occupied

Start with what the fifth passenger sees. In `vivoSecciones.ts`, the five baked world WebPs total 0.098 MB. Keep them. The older `escena.ts` HDR sky and live road shading would spend the budget outside the windshield.

Costs below are estimates for one pilot, in decimal MB. D = desktop, P = mid-range phone. Risk means frame-rate risk. Entry allocations overlap where noted. No device measurements yet.

## Lighting

**Light the hands and the dial together.** Extend `vivo_bake.py`’s road workflow to the cabin with a [Cycles Combined bake](https://docs.blender.org/manual/en/latest/render/cycles/baking.html). Paint warm roof spill across knuckles and a cool radio edge on the sleeve. Bake soft contact shadows into the console seams, keeping moving hands out of the static shadow pass. On phones use the road’s unlit `MeshBasicMaterial` approach in place of the dome, face lamps and RoomEnvironment. Desktop keeps moving highlights on trim. D 0.25 / P 0.15 MB within the cabin atlas, low risk both, 8–12 h.

**Let each pole pass through the cab.** Synchronize a narrow amber sweep across the dash with the existing 64 m lamp spacing. Desktop retunes the two moving point lights. Phone replaces them with a scrolling strip on one dash surface, fading to the base bake at low fps. This preserves motion when the current DPR fallback disables poles. D 0 / P 0.01 MB, low risk both, 3–5 h.

## Textures and materials

**Spend detail where a thumb lands.** Replace the blanket 512 px WebP resize in `vivo-optimizar.mjs` for one cabin atlas, following its sticker exception. Give the dial ticks, worn volume knob, seat piping and cassette label most of the UV area. Keep changing cover art separate. Protect dark leather from `aplanar`. D 2048 px, 0.45 MB / P 1024 px, 0.25 MB including the bake, low risk both, 5–8 h.

## Libraries and tools

**Cut by sightline.** Keep the existing glTF Transform `prune`, `dedup` and Draco pipeline. Replace the full 1.71 MB `escena.glb` and automatic `resto()` queue with cab, arms and road first. Stream faces from the 3.47 MB cast during stop one. Skip the 1.17 MB rack/wheels and 0.88 MB screen video on this rail. The band frames the first cover immediately. D ≤2.4 / P ≤1.5 MB opening assets including atlas and road. Low steady risk, medium decode risk, 8–12 h.

**Test Basis on streamed faces.** Compare cap stitching and skin against WebP at equal framing. Use [KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html) with `detectSupport(renderer)` and `GLTFLoader.setKTX2Loader` for lower GPU memory on supported devices. D/P 0.585 MB raw transcoder once, plus a trial atlas of 0.5/0.3 MB after entry. Medium upload hitch risk both, 4–6 h. Keep WebP if detail suffers.

## A fuller world

**Give the verge depth.** Break up the repeating 192 m tree cards with near reflector posts, a middle row of fence bays and a distant lit tire shop. Stagger gaps across repeats. The posts race past while the shop barely moves. Use [InstancedMesh.setMatrixAt](https://threejs.org/docs/pages/InstancedMesh.html) for opaque repeats and bake the shop into the distant strip. D 0.15 / P 0.06 MB streamed, low risk both, 5–8 h.

## Top 5 in order

1. Cut by sightline so the opening has room for people.
2. Bake the cabin so the radio visibly lights its surroundings.
3. Prioritize the dial atlas so the first interaction reads in portrait.
4. Add the pole sweep so the ride continues even while reading.
5. Layer the verge so speed registers without camera travel.

Checked three.js 0.181.0 installed source and current docs, Cycles bake types and the repo’s optimizer calls. Adapt `scripts/medir-peso.mjs` to split at the first live frame and check ≤3,000,000 bytes including page, engine and decoders. Its current threshold uses MiB. Check frame times during the first stream on a mid-range phone before adding Basis.
