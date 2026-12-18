---
title: Trial KTX2 on streamed faces
type: prototype
status: open
assignee:
gate:
blocked_by: [22]
closed_as:
gist:
---

## Question

Compare KTX2 with WebP on streamed cast faces at equal framing, focusing on cap stitching and skin. Use the existing
Three.js KTX2 loader path with renderer support detection. Keep WebP if detail drops.

Cost: 4–6 h; 0.585 MB raw transcoder once, plus a trial atlas of D 0.5 / P 0.3 MB after entry; medium upload-hitch
risk (`docs/wayfinder/escenas/assets/19-mejoras-astra.md`, “Test Basis on streamed faces”).

## Done-check

- Record WebP/KTX2 byte sizes and the upload hitch at the same frame and device profile.
- visual: owner compares cap stitching and skin at equal framing; keep WebP if detail drops.

## Resolution

The plain `/escena/` preview tries KTX2 on supported renderers when the full cast streams after the first live frame.
The WebP model remains the fallback for missing compression support and load or transcode failures. The
`?caras=webp` diagnostic supplies the A/B control. Both paths upload the four atlases before the cast swap and
record the upload call time as `vivo:caras-upload`. The renderer's frame trace is needed to measure the visible hitch.

The trial uses the same atlas resolution for both device profiles. Only the four opaque cast colour maps are encoded
as sRGB UASTC with Zstandard and mipmaps. The cap decals, geometry, animations, sampler settings, vertex order
and phone bake inputs match the WebP control. The Bun test checks the GLB metadata and compares every other
binary buffer view byte for byte.

```text
Raw bytes                         WebP          KTX2
Alejandro                        22,092       185,049
Diego                            19,230       172,392
Héctor (base_gorra)               40,536       249,950
Manager                          18,608       156,912
Four atlases                    100,466       764,303
Cast GLB                      3,473,384     4,136,836
Basis JS + WASM                       0       584,862
Cold cast GLB + transcoder delta           +1,248,314
Lazy loader JS, both controls                  60,374
Atlas size / mip levels                 512 × 512 / 10
Four atlas mip chains on GPU
  RGBA8 / ASTC 4×4, BC7 or ETC2 RGBA
                             5,592,400     1,398,208
```

The GPU figures count the texture payloads, excluding driver overhead. Node transcoded every mip of all four
atlases with the installed Three.js WASM to ASTC, BC7 and ETC2 RGBA. The raw post-entry atlas cost exceeds
the estimate in the ticket. The Vite build places the loader in a dynamic chunk and emits both transcoder files
as separate assets. Regeneration produced a byte-identical trial GLB. Browser transfer totals are pending.

The encoder is the Linux x64 binary distributed by `@gpu-tex-enc/basis@1.16.4`. It runs offline from the
asset script, with FFmpeg decoding the original WebP to RGB PNG. This install is only needed to regenerate assets.
[@gpu-tex-enc/basis package](https://www.npmjs.com/package/@gpu-tex-enc/basis/v/1.16.4)

```sh
enc=$(mktemp -d)
npm install --prefix "$enc" --ignore-scripts --no-audit --no-fund @gpu-tex-enc/basis@1.16.4
bun scripts/vivo-caras-ktx2.mjs "$enc/node_modules/.bin/basisu-linux-x64"
```

```text
bun test        163 pass, 0 fail
bun run build   pass with a temporary Astro config overriding vite.cacheDir
```

The default Vite cache points through the shared, read-only dependency symlink. The temporary build config
reused the project config and moved only that cache to `/tmp`.

### Mothership browser checks

Use one served build on a hardware-accelerated browser. Compare within each profile on the same browser,
GPU, DPR, network and CPU settings. Record the GPU and browser version alongside the traces.

```text
Desktop   1440 × 900 CSS px, DPR 1
Phone      390 × 844 CSS px, DPR 3, mobile + touch, CPU ×4 if emulated
KTX2      /escena/?f=0
WebP      /escena/?f=0&caras=webp
```

1. In DevTools, disable the network cache and use Performance **Record and reload** at the opening console stop.
   Keep scroll at the top and wait for `window.__vivo.cargado`. Repeat in alternating order, five cold loads per
   format and device. Read the `vivo:caras-upload` User Timing entry for the upload submission duration. In
   the Frames track record the length of the frame interval spanning that marker and of the immediately following
   frame. Report the median and max of each in milliseconds, the median of nearby steady frames, and the
   upload marker's `detail` (four maps and their GPU formats). Save the traces. The marker measures CPU wall
   time in the upload calls, while the frame intervals include any GPU stall. Confirm the KTX2 run fetched
   `reparto-ktx2.glb` and used compressed formats before including it in the comparison.
2. Run the entry byte counter against the plain preview. In the hardware trace also confirm the cast trial GLB,
   lazy chunk and both Basis files start after the first frame. Record Network transferred bytes for the two cast GLBs
   and both Basis files. In a separate cold run block `*reparto-ktx2.glb` and confirm the WebP cast swaps in.

   ```sh
   node scripts/medir-peso.mjs "$PREVIEW_URL/escena/" 0
   # entry_bytes <= 3000000
   ```

3. At each of the same frozen URLs, wait for `__vivo.cargado && __vivo.fases.exterior`, run the snippet below
   to hide page overlays, then capture the opening console. Use **Capture node screenshot** on `#lienzo`
   in Elements. Call `encuadrarCara(i)` for each of the four members, saving a canvas PNG after each call.
   Inspect Héctor's cap seam and brim,
   and each member's cheeks and forehead at native pixels. The close-ups hide non-cast geometry to expose
   the cap under the roofline and use the same pose, camera and lighting for each matched pair.

   ```js
   const v = window.__vivo
   const { banda } = await fetch('/vivo/vivo.json').then(r => r.json())
   document.querySelectorAll('main, nav, h1, #acciones, #creditos, .apertura')
     .forEach(e => { e.style.visibility = 'hidden' })
   const updateProjection = v.cam.updateProjectionMatrix.bind(v.cam)
   const miembros = ['manager', 'hector', 'alejandro', 'diego']
   function encuadrarCara(i) {
     const { pos: [x, y, z], mira: [a, b, c] } = banda[i]
     v.escena.traverse(o => {
       if (o.isMesh) o.visible = o.name.startsWith(miembros[i] + '_v5')
     })
     v.cam.position.copy = () => v.cam.position.set(x, z, -y)
     v.mira.copy = () => v.mira.set(a, c + (i === 1 ? 0.21 : 0.08), -b)
     v.cam.updateProjectionMatrix = () => {
       v.cam.fov = 48
       updateProjection()
     }
   }
   // encuadrarCara(0), then capture. Repeat for 1, 2 and 3.
   ```

Upload hitch, encoded transfer through the first frame, browser fallback and visual parity are unverified.
Keep the ticket open for the owner comparison. If texture detail drops, restore WebP as the default.

### Merge-check measurements (2026-12-17, SwiftShader, DPR 1, build of 854f233)

Scripts and raw data: `assets/merge-check/caras.mjs`, `comparar-caras.py`, `caras-*-{ktx2,webp,bc7}-r1..r5.json`, `caras-*-fijo.json`, `caras-comparacion.json`. Software GL: the frame numbers are CPU rasterising, not a GPU hitch.

```text
Transfer (CDP, 390)           WebP        KTX2
cast GLB                      3,473,570   4,137,022   (+663,452)
Basis wasm (brotli/raw)             -     229,701 / 527,565; Basis js 14,844 / 13,951 raw
lazy vivoCaras chunk             23,448      23,448   (both controls)
Cast GLB request start, run 1      +2.3 s       +3.9 s   (after the first frame in every run)
Phone entry bytes (medir-peso)           1,846,329 for the plain page (KTX2 path); limit 3,000,000

Upload call, vivo:caras-upload (CPU wall ms, 5 cold runs each)
                 median (min-max)
390   WebP     2.6 (2.3-8.3)      KTX2   0.6 (0.5-0.8)
1440  WebP     3.1 (2.3-3.7)      KTX2   1.0 (0.6-1.2)       BC7 target, 3 runs: 0.7 (0.4-0.8)
GPU format of the four maps: KTX2 ASTC 4x4 (37808) on SwiftShader, BC7 (36492) with ASTC/ETC/S3TC hidden; WebP RGBA8 (1023)

Longest frame in the 10 s after the marker, per run (ms)
390   WebP  2333 1583 1367 1000 933      KTX2  1050 1050 1600 933 1083     steady frame: 750 either format
1440  WebP  3850 2100 3667 3533 3933     KTX2  3933 7633 5967 4217 4233    steady frame: 1900-2900
Long tasks after the marker, longest per run
390   WebP  97 84 455 86 60              KTX2  100 444 86 432 102
1440  WebP  237 337 208 311 178          KTX2  469 7630 5967 172 104         BC7: 297 3929 838
```

The upload call is cheaper with KTX2 (about 1 ms against 2.6-3.1 ms), but the frame interval around it cannot tell the two apart here: steady frames take 0.75 s at 390 and 1.9-2.9 s at 1440 under SwiftShader, so a 1-8 s frame is one to three steady frames. The two 1440 KTX2 runs with 6-7.6 s long tasks (WebP never above 0.34 s) are the only signal; software ASTC/BC7 decoding is the likely cause but this was not isolated. The visible hitch on a real GPU is unmeasured.

Same-framing crops (`encuadrarCara`, `?f=0`, `#lienzo` at DPR 1, WebP against KTX2; top third of the figure = cap and hair, the rest = skin):

```text
              SSIM all   SSIM cap  SSIM skin   PSNR dB    p99 |diff|
1440 manager   0.9986    0.9988    0.9986      49.3       2.3
1440 hector    0.9989    0.9996    0.9987      51.3       1.7
1440 alejandro 0.9994    0.9995    0.9993      55.4       1.3
1440 diego     0.9986    0.9988    0.9985      53.0       1.3
390  manager   0.9982    0.9988    0.9979      45.8       4.0
390  hector    0.9987    0.9998    0.9982      47.5       3.0
390  alejandro 0.9993    0.9994    0.9993      49.4       2.0
390  diego     0.9990    0.9993    0.9988      47.9       2.0
BC7 at 1440 matches ASTC within 0.2 dB.
```

Side-by-side crops with a x4 difference panel: `assets/merge-check/{1440,390}-27-comparacion-ktx2-<member>.png`. The pixel difference is at most 4 levels at p99; whether the owner sees any loss in cap stitching or skin is the visual check and is still open.

Fallbacks (each 1 run per width): with every compressed-texture extension hidden the cast arrives as WebP (all four maps format 1023, upload 2.4 ms at 390, 4.1 ms at 1440, no `reparto-ktx2.glb` request); with `reparto-ktx2.glb` aborted the console logs `[vivo] caras: KTX2 failed, using WebP` and the WebP cast swaps in (upload 2.7 / 6.0 ms). No new errors in either.

Not verified: GPU hitch on real hardware, Safari/iOS (no ASTC or BC7 path tested on a real GPU), owner comparison. Ready for the owner's look; not closed.
