The biggest gains are a complete opening cast, a collision-free scroll rail and fixing the phone’s black roof. The current camera actually crosses solid geometry, and the cabin bake accidentally removes reflections from exterior paint.
The entry budget has room for these improvements. Real-phone smoothness remains unverified.
I audited the shipped assets, source, reference stills and recorded browser captures. Fresh browser playback was unavailable. The full report follows inline for the harness.

## 1. The five weakest things on screen

| Rank | Weakness | Evidence |
|---|---|---|
| 1 | **The opening shows disembodied arms.** The first impression is an unfinished scene. The riders appear later, changing the composition dramatically. | Compare `merge-check/390-1-parada1-antes.jpg` and `390-2-parada1-despues.jpg`. `scripts/vivo-cortar.mjs:72–89` deliberately removes everything except the front riders’ arms. |
| 2 | **The camera passes through the truck.** A preliminary four-camera rail already exists, but its interpolation crosses the headliner, roof and luggage. | `src/scripts/vivoSecciones.ts:143–175`. I decoded the shipped Draco meshes and intersected the actual camera curves against their triangles. Results below. |
| 3 | **The console is visually empty.** The glowing rectangle attracts attention, but the controls beneath it disappear into black on phones. Nothing identifies a song. | `23-bake-cabin-lighting.md:79–89`. Phone console L* dropped from 13.7 to 10.3 while display L* rose from 41.7 to 59.4. `390-25-entre.png` shows the imbalance. |
| 4 | **The exterior loses its material and weight.** The phone roof is literally black beneath the pink ring. The rear appears to float without tires or convincing ground contact. | `src/lib/vivoHorno.ts:183–190`, `scripts/vivo-cortar.mjs:68–70`. I verified the roof material and missing wheel coverage against the approved cameras. |
| 5 | **The stops feel like a technical preview.** Música and Redes have headings without usable content, tour dates are hardcoded empty, and the Veracruz plate gives touch users no booking cue. | `src/pages/escena.astro:58–79`, `15-placa-whatsapp.md:110–118`. The reduced-motion images also depict the retired truck and screen-truck compositions. |

### Additional measurements from this audit

I sampled each existing camera segment against the actual cabin, body and cargo cuts, then repeated the check with truck sway.

```text
Camera movement        Intersections along segment
Console → roof         Headliner 16.25%, roof 21.27–21.38%
Roof → windshield      Case 68.98–70.92%, roof 77.02–77.16%,
                       headliner 83.41%
Windshield → rear B    Rear glass 47.68–47.84%

Phone roof paint       34,513 triangles assigned flat mean colour
                       167 triangles assigned detailed bake
                       12 sampled exposed roof pixels RGB (0,0,0)

Rear B, 1440×900       Estimated visible pixels from omitted rear wheels
                       Passenger side 12,775; opposite side 3,424
```

The roof result is particularly important for ticket 29. The phone converts those exterior triangles into an unlit material. **An improved environment map cannot fix that surface until its material assignment changes.**

The collision check covers static truck and cargo geometry. Animated rider collisions and the visible duration of clipping during actual scrolling remain unverified. Wheel coverage is a geometric projection estimate.

## 2. Ranked improvements

Costs are estimated incremental decimal MB over the current build. **E** means entry, **S** means streamed afterward. FPS risks are engineering judgments, unverified on physical devices.

| Rank | Improvement and visible result | Desktop | Phone | Hours | Files |
|---|---|---|---|---:|---|
| 1 | **Complete the opening silhouettes.** Include simplified heads, caps, shoulders, torsos and visible rear-rider fragments from the first frame. Preserve the animated arms. Swap to the detailed cast at the same pose. | +0.45–0.70 E, low risk | +0.30–0.55 E, medium decode risk | 8–14 | `scripts/vivo-cortar.mjs`, `blender/vivo_bake.py`, `scripts/vivo-horno-empaquetar.py`, `vivoSecciones.ts`, opening GLB and bake |
| 2 | **Finish the four-stop rail.** Hold each approved composition long enough to read and interact. Conceal the unavoidable cabin-to-exterior crossings with motivated cuts. | +0.005–0.015 E, low | +0.005–0.015 E, low | 12–18 | `vivoSecciones.ts`, `vivoRuta.ts`, `vivoRuta.test.ts`, `escena.astro`, `scripts/probar-riel-scroll.mjs` |
| 3 | **Restore exterior paint and grounding.** Keep outward-facing roof paint reflective on phones. Add simplified rear tires and a soft baked contact shadow beneath the truck. | +0.06–0.14 S, low | +0.025–0.065 S, low | 6–10 | `vivoHorno.ts`, `vivo-cortar.mjs`, `vivoSecciones.ts`, `blender/vivo_g63_montar.py`, `public/vivo/` |
| 4 | **Make the console feel switched on.** Recover the vent rims, knob and console edge through local bake adjustments. Put the current release cover and title on a small dedicated display surface. Preserve the amber sweep. | +0.01 E, +0.03–0.06 S, low | +0.01 E, +0.015–0.035 S, low | 6–10 | `vivo_bake.py`, `vivo-horno-empaquetar.py`, `vivoHorno.ts`, `vivoSecciones.ts`, `src/data/catalog.json`, `public/music/` |
| 5 | **Protect frame pacing.** Prioritize the next visible cut, suppress hidden geometry and unnecessary animation work, and reassess performance at each stop. Use WebP faces provisionally on phones pending hardware comparison. | ≈0 E, low | ≈0 E, −0.91 to −1.21 S, low steady risk, medium upload risk | 7–12 | `vivoSecciones.ts`, `vivoCaras.ts`, `scripts/medir-peso.mjs` |
| 6 | **Give each stop a purpose.** Add Escuchar, working social links alongside the cases, windshield dates with a useful empty state, and a discreet “Toca la placa para escribirnos” cue at rear B. | +0.005–0.015 E, low | +0.005–0.015 E, low | 7–11 | `escena.astro`, `placaWhatsApp.ts`, `src/data/socials.ts`, `src/data/catalog.json`, `public/data/fechas.json` when available |
| 7 | **Finish the night lighting and roadside rhythm.** Coordinate with ticket 29’s retry. Paint narrow warm road reflections across the cases, spare-wheel rim and bumper. Give reflector posts a brief headlight response and bring occasional distant landmarks into the portrait sightline. | +0.10–0.20 S, low–medium | +0.05–0.12 S, low–medium | 5–9 | `vivoSecciones.ts`, `vivoRoadside.ts`, `vivoBarrido.ts`, `blender/vivo_bake.py`, `public/vivo/` |
| 8 | **Match the fallback imagery.** Replace the old poster and reduced-motion stills with the approved four night compositions, including rear B and Veracruz plate. Avoid the visual jump before WebGL appears. | +0.03–0.07 E, negligible | +0.015–0.04 E, negligible | 3–5 | `escena.astro`, `blender/estaciones_stills.py`, `public/prototipo/` |

### How the rail should feel

Keep the selected cameras and their calibrated portrait crops exactly at rest.

- **Console → roof.** Ease backward and slightly upward toward the dark headliner. Cut under its occlusion to the outside roof edge, then settle on the rooster sticker and pink ring.
- **Roof → windshield.** Push gently toward the cargo, use the dark case edge to conceal the cut, then reveal the moving highway between the riders.
- **Windshield → rear B.** Pull backward along the cabin centreline, pass through the rear glass only where clearance is verified, then ease diagonally into the selected passenger-side composition.
- **Scrolling.** Reserve approximately the first and last quarter of each section interval for stable holds. Use the middle half for movement, with reversible easing. Never leave a visitor stopped inside geometry or on a black transition.
- **Navigation.** Keep native scrolling, anchors, keyboard controls, history, skip links and the persistent Contratar action. A direct jump should settle on its requested shot without flying through intervening shots.
- **Streaming.** Keep the current complete composition until the destination is ready. Continue road motion. Never advance readiness on a failed download. The current `.finally()` advances even on failure at `vivoSecciones.ts:200–207`.
- **Accessibility.** Maintain readable DOM equivalents, touch targets and static reduced-motion sections. Activate scene hotspots only when their objects are visible and the corresponding stop has settled.

The existing rail tests need replacing. `vivoRuta.test.ts:6–36` still consumes six legacy cameras, and `probar-riel-scroll.mjs:26–39` waits for a GLB the current route never requests.

### Phone budget and performance

```text
Measured entry                         1,846,329 B
Entry ceiling                          3,000,000 B
Available headroom                     1,153,671 B
Measured after-frame traffic,
without scrolling                      6,485,877 B

Estimated entry after recommended work 2.18–2.48 MB
Estimated total effort                 54–89 hours
```

Source for transfer baseline is `merge-check/medir-peso-390-25-27.txt:1–18`.

The bigger remaining performance concern is sustained rendering. The recorded phone-profile opening reaches **1,061,076 triangles** after streaming (`ambiente-390-antes-fotos.json:21`). The cast GLB alone contains 589,969 triangles. The existing probe runs once after the cast arrives, so subsequent expensive stops can escape detection.

I would measure cold entry, immediate scrolling, reverse scrolling and sustained driving separately. My proposed acceptance targets are:

```text
Phone entry                    ≤ 3,000,000 B
Mid-range phone sustained      ≥ 30 fps
Preferred frame time           16.7 ms
Minimum sustained frame budget 33.3 ms
Visible transition collisions  0
Opening with detached limbs    0 frames
```

Mac WebKit, physical iPhone, mid-range Android, thermal behavior and visible GPU upload stalls remain **not verified**. SwiftShader measurements cannot establish those results.

## 3. What I would leave out

- **Meshopt migration.** Ticket 30 already measured larger cuts, and changing vertex order risks the existing bake.
- **A cabin texture atlas or replacement Tripo console.** The approved G63 has no suitable interior UVs. Local vertex lighting and an independent display surface address the visible problem.
- **A blanket KTX2 rollout.** Ticket 27 measured almost identical face detail and lower CPU upload time, alongside substantial extra transfer. The real-device hitch benefit remains unknown.
- **More global HDR intensity.** Ticket 29 already demonstrated that increasing intensity tenfold barely recovered the dark exterior. Preserve the current studio fallback until the retry improves both paint and chrome.
- **Real-time shadows, screen-space reflections, heavy bloom or depth of field on phones.** They consume frame time while the composition, missing geometry and material issues remain.
- **Long exterior orbits, additional stops, automatic audio or a video-first opening.** These conflict with the approved direction and weaken interaction.

All recommendations use existing assets, procedural geometry, Blender, three.js and local tooling. No paid services are needed.

gotchas: Camera endpoints can match the approved stills while interpolation crosses the roof and cargo → check the actual swept path against decoded GLB triangles.
gotchas: Exterior roof stays black despite environment lighting → the cabin bake assigns unseen exterior paint an almost-black unlit mean colour.
gotchas: Entry transfer passes while the first visible cast is incomplete → compare the first presented frame with the fully streamed composition.
session: 01a28768-9af7-73d1-896f-061333c88553
model: gpt-6.3-astra
effort: high
codex: codex-cli 0.175.0
quota: 5h 20% resets 22:55, 7d 19% resets Dec 22 15:30
verdict: fine
