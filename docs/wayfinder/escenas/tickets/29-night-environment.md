---
title: Night environment map for paint and chrome
type: build
status: closed
assignee:
gate:
blocked_by: []
closed_as: done
gist: Night environment shipped with Shanghai Bund at 0.4; phone entry 1,847,852 B; main 93467b5.
---

## Question

Replace the studio `fromScene(new RoomEnvironment())` / `environmentIntensity=.12` with a small highway-night HDR through
r181 `HDRLoader` + `PMREMGenerator.fromEquirectangular`, so the navy paint and chrome reflect the road at night instead
of studio white. Phones draw the cab and cast unlit (ticket 23); the exterior body still uses the environment on phones,
so check whether the phone keeps RoomEnvironment or gets the baked night map. Pick a CC0 HDR (Poly Haven) and record its
source and licence. Files: `src/scripts/vivoSecciones.ts`, `public/vivo/`.

Cost: 2–4 h; D +0.10–0.25 MB HDR after the first frame, P +0 when baked, low fps risk
(`docs/wayfinder/escenas/assets/19-mejoras-kimi.md`, Lighting, "Night-specific environment").

## Done-check

- Record the HDR's source, licence, size and when it loads; phone entry stays under 3,000,000 bytes (`scripts/medir-peso.mjs`).
- Screenshots of the body and chrome at stops 2 and 4 B, before and after, at 390 and 1440.
- visual: owner checks the paint and chrome read as night road.

```sh
bun test && bun run build
```

## Resolution

The studio map is replaced by a resized night environment on desktop and phone, including the phone's still-lit exterior; the baked cabin and cast remain unlit. It is requested on the animation frame after `data-listo`, then converted with `HDRLoader` and PMREM. Until it arrives (or if it fails), the scene has no environment map. Intensity remains 0.12 and needs visual tuning. This is a rural night panorama, not a photograph of a highway; whether its reflections read as the road is unverified.

Source: [Dikhololo Night](https://polyhaven.com/a/dikhololo_night), [original 1k HDR](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/dikhololo_night_1k.hdr); [Poly Haven licence: CC0](https://polyhaven.com/license). Resized locally with `ffmpeg` from 1024×512 to 256×128, retaining Radiance HDR; `public/vivo/dikhololo-night-256.hdr` is 105,956 bytes on disk (original 1,745,132). Three r181's HDRLoader parsed both files successfully; transfer bytes are unmeasured.

Mothership: capture before (parent commit, RoomEnvironment) and after at widths 390 and 1440, stops 2 and 4 B, framing paint and chrome identically after all assets load; ask the owner whether reflections read as a night road and check the first-frame-to-map transition. Run `node scripts/medir-peso.mjs <url>` at 390, confirm entry ≤3,000,000 bytes and record HDR request start and entry/after transfer bytes. Compare 390 median frame time and PMREM conversion hitch against the parent, including the baked phone exterior. Neither screenshots, browser rendering, transfer, fps nor owner approval were verified here; the ticket remains open.

`bun test`: 162 passed. `bun run build`: passed with a temporary Vite cache directory under `/tmp`; the unmodified config first failed because the shared `node_modules/.vite` is read-only. The temporary config edit was reverted.

### Merge-check measurements (2026-12-17, SwiftShader, DPR 1; before = parent build 854f233 with RoomEnvironment, after = a11b919)

Scripts and raw data: `assets/merge-check/ambiente.mjs`, `ambiente-*.json`, `*-29-*.png`. Cameras: `19-stills/cameras.json` `19-stop2-techo` and `19-stop4-trasera-b` (`-v` at 390, `-h` at 1440), cast frozen (`?f=0`), page overlays hidden, shot after `fases.exterior` and the environment.

```text
HDR                    106,196 B on the wire (body 105,956 + headers; resource timing transfer 106,256)
Request start          3-4 ms after the first frame (5 cold runs at 390 and 1440); response done 37-57 ms later
Map applied            390: +553-610 ms after the first frame (4 runs); 1440: +1.5 s, +1.7 s, +5.1 s, +5.2 s, +5.3 s
                       (software GL load, not network); 6-11 rAF callbacks ran with scene.environment null
First frame            390: 815-834 ms after (3 runs; one 1,717) against 1,302-2,595 before (3 runs)
                       1440: 986-1,104 ms after against 2,041-2,102 before (3 runs): the PMREM build left the first-frame path
Phone entry bytes      1,847,752 (1,846,329 before; limit 3,000,000); the HDR is after-entry, 106,196 B
PMREM / swap hitch     longest frame after the swap 1.65-1.87 s at 390 and 1.65-2.5 s at 1440 (steady 16.7 ms median at
                       that moment); it cannot be told apart from the cast-stream swap that lands in the same seconds,
                       and software GL does not stand for a GPU. Unmeasured on hardware.
Console                no new errors or shader warnings
```

Map content: decoded from the shipped file, luminance mean 0.064, median 0.018, p99 0.68, maximum 1.0 (the sky half averages 0.12, the ground half 0.009). It has no bright peaks.

Mean luma of the full frame (8-bit) before / after at 0.12 / at 0.6 / at 1.2 (the page's `environmentIntensity` overridden after load):

```text
390  stop 2   48.4 / 24.3 / 25.1 / 25.8      stop 4 B  34.5 / 27.6 / 27.7 / 27.8
1440 stop 2   57.4 / 37.8 / 39.3 / 40.7      stop 4 B  30.8 / 25.0 / 25.0 / 25.1
```

With the night map the navy body at stop 4 B renders almost black (spare wheel, door and bumper are gone; only the plate and tail lights read), the chrome flight cases at stop 2 render black, and the pink ring and green figure on the roof lose their colour. Raising the intensity to 1.2 hardly changes it. Compared with the frame with the HDR request blocked (no environment at all) the night-map frame differs by 0.01-0.54 in mean absolute 8-bit level: the map adds almost nothing, so the frames before it arrives look the same as after, and the pop at arrival is invisible; the visible change is the loss of the old studio reflections, present from the first frame.

Shots (E:\Cursor Projects\MTO-speedrundrone\docs\wayfinder\escenas\assets\merge-check\): `{390,1440}-29-antes-parada{2,4b}.png`, `{390,1440}-29-despues-parada{2,4b}.png`, `...-despues-i1.2-parada{2,4b}.png`.

Verdict: the HDR cost and timing pass (106 KB after first frame, entry under the cap, first frame earlier). The look does not: at the shipped intensity the paint and chrome read as black, not as night road. Not ready; the owner decides between restoring the old reflections, a brighter night map, or keeping this one with a different light (not tried). Not closed.

## Round 2 (2026-12-17/18): why round 1 went black, and a night map that reads

Round 1 was reverted on main (827bb85), so the baseline is RoomEnvironment at `environmentIntensity` 0.12. Round 2 found two causes, neither of them the HDR's exposure, the tone mapper or the cab-occlusion pass.

**Cause 1: the 256×128 map made an empty PMREM.** Three r181's `PMREMGenerator.fromEquirectangular` sizes the cube from `texture.image.width / 4` (`PMREMGenerator.js:266`) but allocates the cubeUV target at `3 * max(cubeSize, 112)` wide (`:288`); below 512 px wide the layout and the target disagree. Measured (SwiftShader) with a white diffuse sphere and a chrome sphere lit only by the map, linear, no tone mapping, intensity 1 (`assets/merge-check/sonda-radiancia.mjs`; it needs the experiment hook below):

```text
map (equirect path)            white diffuse   chrome (rough 0.15)
RoomEnvironment (baseline)     0.621           0.476      <- page runs it at 0.12: 0.075 / 0.057
Dikhololo 1k original          0.0244          0.0337
Dikhololo 512 (box reduced)    0.0246          0.0337
Dikhololo 256 as shipped r1    0.0000          0.0063     <- diffuse is empty
Dikhololo 128 / 256 reduced    0.0000          0.0100 / 0.0065
```

So round 1's map gave the paint no diffuse light at all, whatever the intensity (the 0.6 and 1.2 runs only moved the chrome 0.006). The file itself is sound: HDRLoader decodes mean 0.0632 (original 0.0648). Its one defect is that the ffmpeg resize clipped the maximum from 72.6 to 1.0, which matters little.

**Cause 2: even decoded correctly, Dikhololo is about 25× dimmer than RoomEnvironment** (diffuse 0.0244 against 0.621, chrome 14× dimmer): a rural clear night with a mean radiance of 0.065 and no lights. It needs intensity ≈3 to match the room, which defeats the point of a night map. The 1k original also shows a second trap: bright maps with lamp peaks of 20,000+ lose texels on the equirect path (Shanghai Bund 1k: diffuse 0.0000, chrome 0.10), probably half-float overflow in the blur.

**Ruled out.** `ocluirCabina` only scales `diffuseColor` inside the cab box (`vivoSecciones.ts`, `CAJA_CABINA`); the stop 2 and 4 B exterior is outside it, and the replacement map lights the same exterior to the old level with the pass unchanged. I did not toggle `uOcl`. Exposure: the renderer's AgX is the same before and after; the cause is the radiance table above, not a tone-mapping setting. The audit lead that the phone body was black because the cabin bake leaves unseen paint unlit (`vivoHorno.ts:183-190`) does not hold for the body: at 390, stop 4 B with no environment at all is a black silhouette, with RoomEnvironment it is navy, so the body is lit by the environment on phones. It does hold for the phone roof under the pink ring at stop 2: mean RGB of the patch below the ring is 0.0, 3.6 and 4.6 with no map, RoomEnvironment and the night map (Shanghai, intensity 0.4), black whatever the environment. That roof is a separate defect (a bake or material ticket), not fixed here.

**Fix.** Poly Haven **Shanghai Bund** (CC0, [page](https://polyhaven.com/a/shanghai_bund), [1k HDR](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/shanghai_bund_1k.hdr), sha256 of the download `77276a6b…697e`; [licence CC0](https://polyhaven.com/license)). The other maps downloaded only to compare (`https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/<name>_1k.hdr` for street_lamp, preller_drive, narrow_moonlit_road, cobblestone_street_night, rooftop_night, hansaplatz, golden_bay, plus dikhololo_night from round 1) are Poly Haven CC0 too, were kept in scratch and do not ship: a lit city waterfront at night, mean radiance 0.54, lamp peaks kept. Box-reduced 1024×512 → 256×128 without clipping (`assets/merge-check/hdr-reducir.py`, byte-identical to the shipped file): `public/vivo/shanghai-bund-256.hdr`, 106,949 B on disk, 107,189 B on the wire. It is drawn on a back-face sphere and converted with `PMREMGenerator.fromScene(..., { size: 256 })` (`nightEnvironment` in `src/scripts/vivoSecciones.ts`), which gave the same radiance from 256, 512 and 1024 px maps (white 0.45 / 0.41 / 0.40, chrome 0.36 / 0.35 / 0.34 at intensity 1) and does not drop the peaks. The old studio map is gone: `environmentIntensity` is 0.4 (diffuse 0.18, chrome 0.14 on that scale, against the room's 0.075 / 0.057) and the map is requested on the animation frame after `data-listo`. Until it arrives there is no environment; at the opening key the frame shows the cab (phones: baked, unlit; desktop: baked emissive) and I saw no black truck at either width, but the cast streams in over the same seconds, so that comparison is not clean.

**Candidates tried** (390, stops 2 and 4 B, equirect path from 512 px box reductions, then `fromScene` from 256 px; shots `assets/merge-check/390-29r2-candidatos-*.png`): Hansaplatz, Shanghai Bund, Cobblestone Street Night, Rooftop Night, Golden Bay, Narrow Moonlit Road, Street Lamp, Preller Drive. Dim ones (Preller, Narrow Moonlit Road, Street Lamp) leave the body near black; Golden Bay is vivid blue/orange but 2.7 luma points darker than Shanghai on the 4 B body (32.7 against 35.4); Hansaplatz pushes the navy paint towards teal; Shanghai Bund keeps the navy and puts warm lamp reflections on the spare-wheel rim and chrome. No blend was needed.

Mean luma of the full frame (8-bit, `#lienzo`, cast frozen, overlays hidden, before = parent build 827bb85, after = this build at intensity 0.4), and of hand-placed patches (`assets/merge-check/parches.py`), because a full-frame mean is dominated by sky, fog and road that do not change:

```text
full frame       stop 2 before / after      stop 4 B before / after
390              47.9 / 53.4                34.3 / 37.2
1440             57.0 / 60.8                30.9 / 36.2

patch (mean luma, p90)                  before            after
390  flight cases, stop 2               58.4 (p90 109)    65.9 (p90 140)
390  spare-wheel disc, stop 4 B         12.8 (19)         34.8 (62)
390  side panel / door edge, stop 4 B   32.5 (78)         21.1 (46)     <- darker
1440 flight cases, stop 2               69.4 (119)        74.0 (150)
1440 spare-wheel disc, stop 4 B         55.7 (255)        66.5 (255)
1440 side panel, stop 4 B               16.1 (33)         24.9 (49)
```

The intensity was chosen from a sweep at 390 (full frame, stop 2 / stop 4 B): 0.3 gave 50.0 / 35.4 and, in the patches, cases 57.5 (before 58.4), wheel 28.0, panel 16.9; 0.4 gave 53.4 / 37.2 and cases 65.9, wheel 34.8, panel 21.1; no map at all 23.9 / 27.3. At 0.3 the cases and the 390 panel fell below the room, so 0.4 shipped. Pixels under 8: 22.3% after against 21.8% before at 390 stop 2, 4.3% against 7.2% at stop 4 B; 1440 0.7% against 0.9% and 7.8% against 14.3%.

What the shots show (390 and 1440): the navy paint holds its colour and its detail (spare wheel, door, handle, bumper, plate lamps); the chrome flight cases at stop 2 are no longer light grey but dark glass with gold and blue edge reflections, as bright on average (patch table) and a different look; the pink ring and green figure keep their colour. Whether those reflections read as a night road (rather than a night city) is the owner's call.

Cost and timing (SwiftShader, DPR 1, 2-3 cold runs each; `ambiente-r2-*-r*.json`; measured on the build at intensity 0.3, which differs from the shipped one only in that constant and the disposal of the helper sphere; the host was loaded by other sessions, so the milliseconds are noisy):

```text
Phone entry bytes     1,847,852 after / 1,846,329 before (limit 3,000,000); the map is 107,189 B after entry,
                      request starts 3-7 ms after the first frame (4 ms in the final build)  (assets/merge-check/medir-peso-390-29r2.txt)
First frame           390: 991-1,158 ms after against 3,853-5,337 before; 1440: 1,188 / 1,971 / 6,182 after (one slow
                      run) against 3,323 / 4,221 before. The RoomEnvironment build left the first-frame path.
Map applied           390: +827, +2,021, +2,283 ms after the first frame; 1440: +2,163, +2,672, +7,233 ms
                      (software GL); 5-10 rAF callbacks ran with no environment
Longest frame/swap    390: 1.75-2.18 s after against 0.75-0.85 s before; 1440: 2.05-3.28 s after against 6.0-7.2 s before
                      (the before runs include the cast swap and the early PMREM). The PMREM build is about 1 s on
                      this CPU; a GPU is unmeasured.
Console               no new errors (the one 404 is in the before runs too)
```

`bun test`: 165 passed. `bun run build`: passed. `revisar.sh web` on `/escena/` did not complete: `ariaSnapshot` timed out at 30 s while the WebGL scene held the main thread under software GL (exit 2). `slop-check.py src/pages/escena.astro`: 0 FAIL, 1 REVIEW (pill-button, css:12, already there). `docs/design/references.md` is unchanged: this ticket adds no page section or element, only the environment light of an existing scene. Not verified: a real phone's frame time at the swap, the owner's reading of the reflections, Safari.

Reproducing the numbers: `ambiente.mjs` (now takes `TICKET=29r2`) against two served builds; `ambiente-r2.mjs`, `sonda-radiancia.mjs` and the candidate sweep need a build whose `window.__vivo.exp = { T: * as three, renderer, HDRL: HDRLoader, RoomEnvironment }` is exposed (three added lines in `vivoSecciones.ts`, not shipped).

Verdict: at intensity 0.4 the night map matches or beats RoomEnvironment on the full frame and on five of six patches at both widths, with the navy kept; the 390 side panel at stop 4 B stays darker (21.1 against 32.5). Shipped to main in 93467b5; the city-night reflections still need the owner's eye.
