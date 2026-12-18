The proposed rail has zero static truck or cargo collisions across all six visible legs, including a conservative allowance for truck sway. Use three instantaneous cuts and preserve the approved cameras exactly.
The build plan and measured clearances follow inline for the harness. No files changed.
Animated riders, rendered cut quality, browser framing and owner approval remain unverified.

## 1. Camera geometry

Use Blender world coordinates throughout the route definition. Convert through the existing `b2t` only when applying a pose.

```text
Approved stops — pos / mira / lens mm

A consola    (1.72,-0.45,1.72) (1.72, 1.20,1.20) 22
B techo      (1.30,-2.10,3.05) (1.75,-0.20,2.40) 30
C fechas     (1.72, 0.10,1.66) (1.72,10.00,1.00) 30
D trasera-b  (2.60,-3.90,1.50) (1.72,-2.00,1.00) 32

Cut poses — pos / mira / lens mm

AB out  (1.72,-0.82,1.735) (1.72, 0.10,1.99) 22
AB in   (1.30,-2.38,2.720) (1.32,-1.56,1.96) 30

BC out  (1.26,-1.08,2.720) (1.26,-0.31,2.44) 30
BC in   (1.72,-0.18,1.690) (1.72, 1.10,1.85) 30

CD out  (1.72,-1.34,1.620) (1.72, 0.20,1.81) 30
CD in   (1.80,-2.38,1.580) (1.80,-1.60,1.73) 32
```

Use straight position segments from each approved stop to its outgoing pose and from its incoming pose to the following stop. Interpolate look-at and lens componentwise on the same eased parameter. Never interpolate across the cut.

**Measured swept clearances**

```text
Visible leg     Static minimum m   Lower bound with sway m   Nearest mesh
A → AB out          0.149744             0.1198              g63_piel_blanca
AB in → B           1.080373             1.0390              k3_dona.004
B → BC out          0.449717             0.4083              k3_dona.004
BC in → C           0.164891             0.1363              g63_piel_blanca
C → CD out          0.165152             0.1340              g63_piel_blanca
CD in → D           0.448834             0.3989              g63_carpaint

Decoded triangles
parada-cabina.glb        120999
parada-carroceria.glb    197651
parada-carga.glb          69964
Total                    388614

Visible intersections         0
```

I decoded the shipped Draco primitives with the bundled WASM decoder, applied the complete node hierarchy, converted to Blender coordinates and minimized point-to-triangle distance continuously along each straight leg. The numerical search used convex distance minimization with endpoint checks and triangle bounding-box rejection.

The sway bound follows directly from `vivoSecciones.ts:247–249`. The truck roots have identity transforms at rest.

```text
R = max(norm(start), norm(end))
maximum displacement ≤ 0.008 + (0.006 + 0.0025) × R
safe lower bound = static distance − maximum displacement
```

This bounds every sway phase by transforming the camera back into the truck frame.

**Cut motivation**

- **Console to roof.** Pull back and pitch toward the headliner. Match-cut to the exterior roof lip, then rise into the selected roof shot.
- **Roof to windshield.** Push toward the guitar case. Cut from its edge to the interior headliner, then lower the gaze onto the highway.
- **Windshield to rear B.** Withdraw along the centreline, cut before the rear glass, then pull diagonally toward the passenger side. The audit found a glass intersection on the continuous path. Treat glass as solid even though the renderer makes it translucent.

I ray-tested the proposed cut directions against the decoded geometry.

```text
Cut side    First centre-ray hit     World hit position
AB out      g63_piel_blanca          (1.720,-0.347,1.866)
AB in       g63_plastico             (1.322,-1.495,1.900)
BC out      k3_guitarra_a            (1.260,-0.410,2.476)
BC in       g63_piel_blanca          (1.720, 0.747,1.806)
CD out      g63_piel_blanca          (1.720, 0.698,1.871)
CD in       g63_vidrio               (1.800,-1.511,1.747)
```

The geometric targets are verified. Their rendered darkness, visual continuity and rider occlusion remain unverified. Inspect both sides of each cut before accepting. Adjust look-at first if necessary, preserving the measured position segments.

## 2. Scroll mapping

Retain `avance()` and its actual section offsets. Apply the same mapping to every consecutive pair.

```text
p = clamp(avance(), 0, 3)
i = min(floor(p), 2)
u = p - i
S(t) = t² × (3 − 2t)

Section fraction    Pose
[0.00,0.25]         stop[i]
(0.25,0.50)         lerp(stop[i], out[i], S(4u−1))
 0.50               instantaneous cut to in[i]
(0.50,0.75)         lerp(in[i], stop[i+1], S(4u−2))
[0.75,1.00]         stop[i+1]

actual = i + Number(u >= 0.50)
settled = u <= 0.25 || u >= 0.75
```

Use a pure function of scroll position. Return exact key values during holds. Remove temporal damping, which currently flies through intermediate sections on direct navigation. No black overlay, timed crossfade, scroll interception or independent animation clock. Reverse scrolling evaluates the same function.

The final section holds rear B through `#fin`.

### Streaming

Keep the opening downloads and first-frame order. Model readiness separately from the requested scroll position.

```text
Initial opening       existing cabin + arms
Roof                  exterior ready
Windshield            exterior + road + full cast ready
Rear B                exterior + road ready

Transition readiness  both endpoint compositions available
```

Keep the last complete settled composition when the requested transition or stop is unavailable. Continue road motion, lighting and cast updates. Once ready, evaluate the latest scroll request directly. A jump to rear B must never display roof and windshield as intermediate destinations.

Start exterior preparation after the opening frame as today. Request road preparation when the requested position needs it, including jumps that skip roof. Keep full-cast streaming independent. Advance each readiness state only after successful attachment and compilation. On failure, clear the in-flight state, retain the preceding composition and suppress per-frame retries. Retry on a subsequent explicit navigation request or fresh entry into that destination.

## 3. Implementation map

| File and lines | Change |
|---|---|
| `src/lib/vivoRuta.ts:1–71` | Replace the legacy orbit, truck-box, windshield-exit and duration model with the approved key selection, cut-pose table and pure scroll evaluator. Keep `V3`, `Parada`, interpolation helpers and smoothstep. Remove obsolete exports after confirming callers. |
| `src/lib/vivoRuta.ts:73–74` | Centralize both landscape and portrait FOV calculations here, preserving the existing portrait formula exactly. |
| `src/scripts/vivoSecciones.ts:3–16` | Remove `CatmullRomCurve3` and move camera JSON selection into the pure route module. Import the evaluator and FOV helper. |
| `src/scripts/vivoSecciones.ts:36,143–175` | Preserve section measurement and `ir`. Remove spline construction and the renderer’s competing `aria-current` writes. Apply the evaluated position, gaze, lens, actual and settled state. |
| `src/scripts/vivoSecciones.ts:197–207` | Replace unconditional readiness advancement with success-only state transitions and guarded preparation. Preserve `filaRotulo`. |
| `src/scripts/vivoSecciones.ts:219–222` | Extend `__vivo.estado()` with requested and displayed progress, settled, lens, gaze, active leg, readiness and failure state for regression checks. Preserve existing diagnostic fields. |
| `src/scripts/vivoSecciones.ts:274–286` | Replace exponential damping and readiness clamping with the direct evaluator and complete-composition hold. Retain projection updates, gaze and lamp behavior. |
| `src/scripts/vivoSecciones.ts:311–325,332–365` | Drive preparation from demand independently of `actual === alcance`. Keep the first-frame boundary, cast swap and existing compile-before-attach behavior. |
| `src/scripts/placaWhatsApp.ts:4,29–52` and `vivoSecciones.ts:74` | Pass an eligibility callback. Require settled rear B and an attached plate before hover or activation. Clear stale hover/cursor and pointer state when leaving eligibility. |
| `src/pages/escena.astro:7–9,58–79,94–118` | Preserve the four sections, native skip links, persistent Contratar, history and keyboard handlers. Let the existing DOM navigation own `aria-current`, including before WebGL and during failed downloads. |
| `src/lib/vivoRuta.test.ts:1–67` | Replace the legacy suite entirely with the route checks below. |
| `scripts/probar-riel-scroll.mjs:9–101` | Replace obsolete network interception, six-section expectations, navigation indexes and damping assertions. Add failure, direct-jump, reverse-scroll and framing checks. |

The old route functions have no other consumers in `src` beyond the legacy test and existing renderer imports.

## 4. Regression and acceptance checks

### Pure route tests

Read the approved JSON directly in the test as the independent oracle. Never skip these tests based on the presence of `vivo.json`.

```text
Keys
19-stop1-consola-v
19-stop2-techo-v
19-stop3-fechas-v
19-stop4-trasera-b-v

For i = 0,1,2
u = 0,.125,.25                  exact source pose
u = .375                        midpoint of source and outgoing
u = .5−1e−8                     approaches outgoing
u = .5                          exact incoming
u = .625                        midpoint of incoming and destination
u = .75,.875,1                  exact destination

Also assert
p < 0 and p > 3                 clamped end poses
p = 3                           exact rear B
forward/reverse same p           identical pose and settled state
all samples                     finite, nonzero view direction
holds                           zero movement
cut                             no interpolated crossing
```

Retain the landscape FOV test. Add portrait and landscape cases for every approved lens.

```text
aspect = width / height
halfH = atan(18/lens) × (aspect < 1 ? 0.75 : 1)
verticalFovDeg = 2 × atan(tan(halfH)/aspect) × 180/π

Expected horizontal FOV, degrees
                 portrait    landscape
Console            58.93       78.58
Roof               46.45       61.93
Windshield         46.45       61.93
Rear B             44.04       58.72

Tolerance against rounded cameras.json values = 0.01°
```

### Geometry regression

Add a repeatable read-only geometry checker under `scripts/`, importing the production route data. Use the bundled decoder or the existing GLTF Transform setup from `scripts/vivo-cortar.mjs:1–16`.

```text
1. Decode all three GLBs, including transparent primitives.
2. Apply every node's world matrix.
3. Convert Three coordinates (x,y,z) to Blender (x,-z,y).
4. Assert triangle counts and nonempty primitives.
5. Extract exactly six continuous legs from production route data.
6. For each leg and triangle:
   - reject only when AABB separation exceeds current best distance
   - test double-sided segment/triangle intersection
   - calculate minimum endpoint/triangle and segment/triangle-edge distances
   - retain the closest mesh, distance and leg parameter
7. Subtract the conservative sway allowance.
8. Fail on any intersection or sway-adjusted clearance below 0.10 m.
9. Report all six minima and the total collision count.
10. Never connect an outgoing pose to its incoming pose.
```

Add a negative control using the original continuous path or a known roof-crossing segment. Require the checker to detect the collision. This guards against missing transforms, empty geometry and accidental exclusions.

The measured minimum exceeds the proposed clearance threshold. The current camera near plane is `0.03 m`. For stronger coverage, also sweep the near-plane corners at both target aspects and inspect animated skinned riders across their clip cycles. Those additional checks remain unverified.

### Browser regression

Replace the held `escena.glb` request with `parada-cabina.glb`. Keep the first-paint assertion and pre-load navigation. Use bounded waits for every intercepted request.

```text
Section IDs       cabina       caja       gira            placa
Headings          Música       Redes      Dónde andamos   Contratación
Skip targets      #caja        #gira      #placa          #fin
Indexes           0            1          2               3

Skip selector     main section > a[href^="#"]
Viewports         390×844      1440×900
```

Exercise all navigation before and after releasing the opening GLB. Test arrows, Home, End, Tab, skip focus, back, forward, reload at `#gira`, direct `#placa` and reversal across every cut. Confirm the persistent Contratar link remains usable without opening WhatsApp.

Hold each downstream download independently. Jump directly to its destination, assert that the previous complete pose stays fixed while road progress changes, then release and assert the requested pose appears directly. Repeat with an aborted exterior request and an aborted road request. Confirm readiness never advances, the request count stays bounded and native navigation remains usable.

For the plate, verify that the canvas cannot trigger booking during either movement or earlier holds. Intercept the link click locally and prevent external navigation during the test.

### Framing evidence

Capture the fully loaded fixed-frame scene using the existing `?f=0` diagnostic at each viewport and stop. Also smoke-test the plain URL.

```text
Expected captures = 4 stops × 2 viewports = 8

Wait for
dataset.listo === '1'
__vivo.cargado === true
destination ready
settled === true
actual === expected index
canvas opacity === 1

Assert
camera position = (pos.x,pos.z,-pos.y) within 1e−6 m
look-at target  = (mira.x,mira.z,-mira.y) within 1e−6 m
lens            = approved lens within 1e−6 mm
horizontal FOV  = approved orientation within 0.01°
```

Compare against the matching `19-stills` PNG, selecting `trasera-b` for the final stop. Normalize reference framing by matching image width and vertically centering the crop or extension for the different viewport ratios. The reference renders use Workbench lighting and hidden glass, so whole-image RGB equality would reject correct framing.

Check the console display between the riders, the roof sticker and pink ring, the highway between the front seats, and the passenger-side rear composition with spare cover, lights and plate. Save both sides of every cut at each width to catch full-frame occlusion or abrupt visual mismatches.

```sh
bun test && bun run build
bun scripts/comprobar-riel-glb.ts
PW=<playwright-core> node scripts/probar-riel-scroll.mjs http://127.0.0.1:4619/escena/ <chromium>
```

The geometry checker name is proposed. These implementation and browser commands were not run during this read-only advisory task. Owner scrolling remains the final visual gate.

gotchas: A continuous camera spline intersects the truck between approved stops → independently sweep each visible straight leg and cut across the solid boundaries.
gotchas: Holding the opening shot can prevent the next loader from starting → schedule preparation from the requested destination independently of the displayed camera.
gotchas: The booking link adds another section anchor → select hash-based skip links explicitly in the browser regression.
session: 01a287b6-26c5-79f0-8cb2-10f38315393b
model: gpt-6.3-astra
effort: medium
codex: codex-cli 0.175.0
quota: 5h 3% resets 04:53, 7d 20% resets Dec 22 15:30
verdict: fine
