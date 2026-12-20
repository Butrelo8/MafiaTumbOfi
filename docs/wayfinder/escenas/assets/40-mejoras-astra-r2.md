# Four stops after the camera change

Fix the opening display and windshield first. The release cover downloads but never appears. At the next stop, hiding the band changes fewer than 1% of the pixels in either windshield crop by more than eight levels. Both fixes can reuse the shipped art.

## What I checked

I built main at `afaa53a` on `cc/spaghettibit` and served `dist/` with `scripts/servir-dist.mjs`. I used the catalog snapshot and the plain `/escena/` route. These are the round-three cameras in `src/lib/vivoRuta.ts`. The first two transitions cut. The roof-to-rear move still interpolates, so check changes in both directions.

The local review set is `tmp/vivo/astra-r2/chrome-{390,1440}-{1,2,3,4}.png`. All evidence paths below are under that temporary directory. `gpu/390.json` and `gpu/1440.json` record DOM bounds, camera state and renderer counters. Windows Chrome 159 used an RTX 4070 Ti for both profiles. The 390 × 844 touch viewport used device scale 3 (canvas DPR 1.25) and 1440 × 900 used a mouse and DPR 1. PNGs are at CSS size. I kept the page controls visible and waited for the environment, all three streams, the requested camera at rest and two animation frames. The captures show different road phases. The separate cast comparison uses the frozen diagnostic at device scale 1. The static server returned 404 for analytics and the absent dates feed. I reviewed the real empty state.

```text
medir-peso.mjs   Chromium 153, SwiftShader, 390 × 844, cold, 9 Mbps, 40 ms
entry            2,330,056 B of 3,000,000 B     spare 669,944 B
after            6,161,251 B                    five gestures passed
cover               28,313 B after first frame
cast             3,473,618 B after first frame  WebP
```

The five cold `scripts/medir-lcp.mjs` runs used bundled Chromium 153, 390 × 844 at 2×, 4× CPU throttle and Fast 4G (`lcp.json`). Median LCP was 668 ms (a span), FCP 668 ms, h1 visibility check 498 ms and first live frame 13,772 ms. The h1 check measures DOM visibility before presentation. Software rendering and concurrent load make that last timing unsuitable for predicting phone speed. The ticket 01 snap run stopped early, so this is a local baseline only.

A separate Chrome GPU run collected 180 requestAnimationFrame intervals per settled stop after 30 warm-up frames. All eight samples had a 6.1 ms median and 6.2 ms p95, with zero intervals over 33.33 ms (`gpu/frames-*.json`). These short samples measure desktop display cadence at two widths. They cannot predict mobile GPU time or first-scroll hitches.

Costs below are **estimated additional decimal MB transferred**, desktop / phone. E means through the first live frame, including page code. S means streamed later. Unlisted phases add zero. Hours include implementation and checks. Risk is frame-rate risk on both tiers unless split. Paths are relative to the repo, with `vivoSecciones.ts` in `src/scripts/`, other `vivo*.ts` modules in `src/lib/` and `escena.astro` in `src/pages/`. The rankings are visual judgment. The numbers below distinguish measurements from proposed targets.

## 1 · Música y videos — inside B

**1A. Put the release back on the glass.** The pale phone display is blank. Both widths logged `No se pudo proyectar la portada sobre g63_pantalla`. The frozen runs had no `pantalla-release` child. Ticket 34 protected the name from merging, but `hornearCabina` now leaves two surfaces with that name. At both widths the first name match had **5 triangles** and the other had **191** (`gpu/cast.log`). The existing corner tests pass on an isolated four-vertex rectangle. The targeted screen, rail and tire suites passed all 10 tests.

Keep an explicit reference to the usable front patch when the bake splits the glass. Fit against that patch with a copy of the settled inside camera, even if the cover resolves after a scroll. Reuse the existing cover and canvas. At phone size give the title and cover the whole card and omit the tiny secondary lines. Check for an attached, visible card on the real GLB after cold load, delayed cover, return and rotation. **E 0.003 / 0.003 · low steady, medium one-time raycast risk · 5–8 h.** `vivoHorno.ts`, `vivoPantalla.ts`, `vivoSecciones.ts`, `src/lib/vivoPantalla.test.ts`, `scripts/probar-r3.mjs`.

**1B. Give that patch room in the crop.** Even a successful fit would put the title behind the phone links or above the desktop frame. I decoded the shipped static G63 cabin and ran the current fitter against the larger patch after the real bake split. These are projected CSS bounds at rest, without riders or sway. The last column gives the projected card position with a trial crop (`probe.txt`, `crop.txt`).

| View | Current candidate x / y | Obstruction | Trial y with vertical offset |
|---|---|---|---|
| P | 130–268 / 178–247 | Links end at 220, skip occupies x 16–145 and y 228–272 | 288–357 |
| D | 554–909 / −179 to −1 | Entirely above the frame | 26–204 |

Try an upward shift of the viewing window at this stop alone, preserving the chosen position, target and lens. The trial uses `setViewOffset(w,h,0,-shift,w,h)` with shifts of 110 / 205 CSS px for P / D. The in-memory previews (`gpu/diag/*-slate1.png`) show the blank glass in reach. At 250 px the desktop nav covered the lower controller. At 205 px it still touches the base, but the control face is clear. Derive the final shift from the card and panel bounds on resize. Clear it on exit. Keep the shoulder edges and knob in view and check the corresponding poster crop. **E 0.002 / 0.002 · negligible · 3–5 h.** `vivoSecciones.ts`, `vivoRuta.ts`, `scripts/probar-r3.mjs`. Ship 1A and 1B together.

**1C. Separate the vent metal, switch bank and lower tunnel.** On the phone the switches flatten into a single grey plate while the controller disappears. In the switch crop (150,330)–(286,376), median and p90 luma are 128 and 129. On the controller (123,425)–(245,509), 88% of pixels fall below 8. These are 8-bit weighted RGB values, using 0.2126/0.7152/0.0722. In `levantarTablero`, replace the same additive lift on aluminium and plastic with separate gains, taper the rim lift and carry a faint cool edge down to the controller. Preserve the amber sweep and the upward-facing roof exception. Compare the same surfaces between passes after reframing. **E 0.001 / 0.001 · low, vertex setup only · 3–5 h.** `vivoHorno.ts`, `src/lib/vivoHorno.test.ts`. No new UVs or atlas.

## 2 · La banda — front B

**2A. Recover silhouettes through the tint.** The windshield looks empty at both sizes, apart from a small pale spot. Side windows glow yellow. In the live windshield crops, 98.6% P and 98.5% D of pixels have luma below 8. The cabin and body GLBs both contain `web_vidrio`. In the cabin cut alone, a ray at phone (170,405) meets opposed glass faces at 3.089 and 3.104 m. With opacity 0.9, two blended layers can leave only 1% of the background.

I compared frozen canvas pairs with the seven skinned meshes visible and hidden, then repeated with only `web_vidrio.side = FrontSide` changed in browser memory. Each count is pixels where hiding the cast changed any RGB channel by more than 8/255. See `gpu/diag/` and `gpu/measure.py`.

| Windshield crop, CSS px | Pixels | Shipped | Single-sided trial |
|---|---:|---:|---:|
| P (84,373)–(263,432) | 10,561 | 77 | 4,205 |
| D (418,310)–(890,450) | 66,080 | 575 | 24,504 |

The trial brings back heads **and facial detail**, including the driver's eyes. That overshoots the owner's silhouette brief. A dark uniform fill lost the riders again. The better starting point was a single face at opacity 0.84 with unlit slate front and rear silhouettes (`#788999` and `#444b59`, `gpu/diag/*-slate2.png`). Caps and heads separate, though the fill still looks flat and the bottle stands out. Try a subtle edge gradient and mute the bottle in this shot. The diagnostic changed all `web_vidrio` in memory. For production isolate the windshield before merging and swap the rider materials only at front B. Restore the originals before returning inside. Keep side glass and lamp covers separate. Check both travel directions, including a cold direct jump. **E 0.003 / 0.003 · low steady, medium first shader compile · 4–7 h.** `vivoSecciones.ts` (`vidrios`, `fusionar`, `montarReparto`), `scripts/probar-r3.mjs`.

**2B. Seat the name strip on the windshield.** On desktop the left end of the dark strip sticks out into the trees, and the right end stops short of the pillar. The same overhang is a dark tab on the phone. The old dressing has a fixed vertical offset. Refit only `pp_franja` and `pp_franja_letra` to the G63's upper glass before merging, centring the lettering between the actual pillars. Sample the glass along both edges and inset the ends. Leave the fringe and the glass cut intact. **E 0.002 / 0.002 · low, one setup transform · 3–5 h.** `vivoSecciones.ts` (the `flecos` group), `scripts/probar-r3.mjs`. Verify neither end projects outside the glass throughout sway.

**2C. Let the visible wheels roll.** The phone foreground tire has a sharply defined tread and spokes while the road moves. Desktop also exposes the simple rear disc. The source loop rocks the truck but has no wheel rotation, and the front wheels arrive in `parada-carga.glb` before the static merge. Keep `rueda2` and `rueda3` as separate pivot groups, merge within each and turn the rolling parts about their axle by travelled distance divided by measured tire radius. Keep the brake hardware fixed. Check a short sequence for backward-looking spokes at low frame rates. **E 0.003 / 0.003 · medium, extra material draws per wheel · 4–7 h.** `vivoSecciones.ts`, `vivoSuelo.ts`, `src/lib/vivoSuelo.test.ts`. Verify draw calls and smoothness before keeping the extra groups.

## 3 · Redes — roof 2A

**3A. Give the straps and cases their supports back.** Orange webbing outlines empty rectangles beside the load. In the front view the bags appear suspended, and from the rear the pink ring sits above a visible gap. `scripts/vivo-cortar.mjs` removes every `rack_*` node even though the net was pinned to those bars. The source `public/vivo/camion_extras.glb` has 15 rack pieces, 876 triangles and 5,552 bytes in their Draco views. Downward rays from the shipped ring vertices found a minimum of 95 mm to roof paint. This is a vertex sample. Continuous contact remains unverified.

Retain the three crossbars and their feet in the streamed cargo cut. Seat strap ends on the restored bars and add a thin saddle only where the ring still bridges a gap. The rear bar top and ring minimum both round to 2.054 m, which alone cannot establish contact. Check the support under both sides of the ring and all anchors from front, roof and rear, including the moving leg. **S 0.008–0.015 / 0.008–0.015 · low, existing static merge · 3–5 h.** `scripts/vivo-cortar.mjs`, `tests/vivo-cortes.test.mjs`, `public/vivo/parada-carga.glb`. Allow rack nodes only in the cargo test, which currently bans them everywhere. Recut cargo alone, preserving the vertex order of every baked cut.

**3B. Round the foreground ring.** It fills most of the lower phone width and its outer edge and hole have flat sides. The same corners cut across the desktop foreground. The shipped `k3_dona.004` has only 162 triangles. Replace that primitive with a smooth tube matching its measured 0.844 m outer diameter and 0.244 m height. At cut time, use `new TorusGeometry(0.30, 0.122, 12, 48).rotateX(-Math.PI / 2)`. The installed version produced 1,152 triangles and those bounds in memory. Keep the node translation, pink material and support clearance. Inspect the outside contour at CSS size and the ring-to-roof gap from 4B. **S 0.004–0.010 / 0.004–0.010 · low, same material · 2–4 h.** `scripts/vivo-cortar.mjs`, `public/vivo/parada-carga.glb`.

**3C. Give the rooster and MT decals clear space.** A vertical cord bisects each case graphic at both widths. At 390 the rooster is only about 50 px wide. The existing 1024 atlas already has a dedicated optimizer exception. Move the two decals into the widest neighbouring gaps, clear of both the vertical cord and the latch. Keep the settled net and the owner's art. Check the projected decal masks against the rope throughout sway and leave the right-hand phone links clear of the road sign. **S ≤0.003 / ≤0.003 · negligible, same atlas and draw · 2–4 h.** `blender/props/carga_calcas.json` (`maleta_a` and `maleta_b`, −X), `blender/g63_carga.py`, `public/vivo/parada-carga.glb`.

## 4 · Fechas y contratación — rear 4B

**4A. Mount the plate in the bumper.** The number reads well, but the brilliant white sheet appears to hang across the spare and below the bumper, especially at desktop size. Its central desktop crop (585,568)–(846,664) has median luma 255. The live plate is a single unlit plane. A ray straight into the static G63 from its centre travels 0.370 m to the first body hit. Use the shoulders to size the mount because the centre ray crosses a recess. Fit a shallow dark backing to the two solid bumper shoulders, set the face just proud of it and tint the white substrate slightly. Reuse the Veracruz art, preserve the lettering and keep raycasting the face alone. **E 0.002 / 0.002 · low, one extra opaque draw · 3–5 h.** `src/scripts/placaWhatsApp.ts`, `scripts/probar-r3.mjs`. Check the oblique edge on approach and that a settled tap activates the DOM link once, with navigation intercepted in the test.

**4B. Put the WhatsApp cue beside the object.** On touch the plate ends at y 525. The cue starts at 688, below the Instagram link and a second “Contratar”. Desktop has no explanation until a visitor explores the truck. Put “WhatsApp · Toca la placa” in the 43 px gap before the phone dates at y 568. If the gap closes, fold the cue into the existing booking action. Use a short “Escribir por WhatsApp” label for the existing section action on desktop. Leave the persistent header action in place. Gate the cue with the same attached-and-settled check as the raycast, because the active nav can change mid-move. Keep it non-interactive, preserve the 44 px minimum for actual controls, and leave the link usable with reduced motion, failed GL and a long dates list. **E 0.002 / 0.002 · negligible, DOM only · 2–4 h.** `escena.astro`, `src/scripts/placaCue.ts`, `src/scripts/placaWhatsApp.ts`, `scripts/probar-r3.mjs`.

**4C. Keep one rolling tire inside the portrait frame.** Ticket 33's centred phone shot has been replaced by 4B. The near tire projects to x 371–428 on a 390 px screen, before body occlusion. The far one projects behind the plate and bumper. Desktop has room for the near tire but the dark smooth disc disappears against the asphalt. Keep 4B. A 52 px leftward composition shift brought the near tire bounds to 319–376 and kept the plate in frame (`gpu/diag/390-trial4.png`). The tire is still faint. Ease this shift in with the rear leg. Use a slim sidewall shoulder and recessed hub on the existing rear profile for both tiers. Check the moving leg, phone cue and tap bounds again. **E 0.003 / 0.003 · low, same tire draws · 4–6 h.** `vivoSecciones.ts`, `vivoSuelo.ts`, `src/lib/vivoRuta.test.ts`, `scripts/probar-r3.mjs`. This fixes framing and geometry independently of outside lighting.

## Implementation checks

I checked the installed `three/package.json` (0.181.0) and these files under `node_modules/three/src/`. Context7 had current documentation only. The installed source and the projection and material trials are the revision-specific checks.

| Work | Confirmed API and constraint |
|---|---|
| 1A, 2B, 4A–B | `core/Object3D.js` returns the first recursive name match. `core/Raycaster.js` has `setFromCamera` and distance-sorted `intersectObject(object, recursive)`. Use the precise target for placement and a separate occlusion check. `textures/CanvasTexture.js` marks the initial upload dirty. `geometries/BoxGeometry.js` provides the backing. The cue can reuse the plate's settled state. |
| 1B, 4C | `math/Vector3.js` has `fromBufferAttribute` and `project(camera)`. `cameras/PerspectiveCamera.js` implements `setViewOffset` and `clearViewOffset`. Both update the projection. Use CSS bounds for DOM alignment. |
| 1C, 2A, 3C | `materials/Material.js` exposes `vertexColors`, `side`, `transparent`, `opacity`, `depthWrite` and `alphaTest`. `renderers/WebGLRenderer.js` draws transparent double-sided materials back then front by default. Changing `forceSinglePass` alone still leaves two physical surfaces. Keep the decal MASK cutoff. |
| 2C, 3A–B, 4C | `core/Object3D.js` supports local `rotateX`. `core/BufferGeometry.js` has `setAttribute`, `setIndex` and `computeVertexNormals`. `geometries/TorusGeometry.js` takes radius, tube, radial segments, then tubular segments. The rack and decal edits reuse the GLB loader and need no new runtime API. |

Use only existing project art and geometry or procedural replacements. Keep Draco, the current phone WebP path, the night environment and the G63 interior. Preserve first-paint text, nav, native scroll and DOM equivalents. Leave heavy requests after paint. Tickets 37, 40, 41 and 42 already cover road reflections, exterior bakes, desktop bloom and roadside additions. Their costs are excluded. No paid services or new third-party assets are needed.

Before shipping, repeat the same cold entry and LCP runs on both builds, then test immediate and reverse scrolling, sustained driving and shader uploads on actual phones. Include populated dates and reduced motion. Match the opening fallback to the accepted crop within its existing byte allowance. Verify cold phone entry ≤3,000,000 B and median frame interval ≤33.3 ms. Actual upgrade deltas, device thermals, iOS and Android pacing, and owner approval remain unverified.

At the measured baseline, the five priorities would put phone entry near **2.34 MB**, leaving roughly **658 kB** for variability and other work. This assumes a byte-neutral poster recrop. Recheck the total with the other tickets integrated.

## Top five in order

| Rank | Work and reason | D / P MB | Risk | Hours |
|---:|---|---|---|---:|
| 1 | 1A + 1B together. Show the actual release in both opening crops. | E 0.005 / 0.005 | Low steady, medium setup | 8–13 |
| 2 | 2A. Make the band visible as silhouettes. | E 0.003 / 0.003 | Low steady, medium compile | 4–7 |
| 3 | 3A. Restore the missing rack across all three exterior shots. | S 0.008–0.015 / 0.008–0.015 | Low | 3–5 |
| 4 | 4A + 4B. Give the booking target a mount and a nearby WhatsApp cue. | E 0.004 / 0.004 | Low | 5–9 |
| 5 | 3B. Remove the largest polygonal contour in the roof close-up. | S 0.004–0.010 / 0.004–0.010 | Low | 2–4 |
| | **Combined estimate** | **Each tier E 0.012, S 0.012–0.025** | | **22–38** |
