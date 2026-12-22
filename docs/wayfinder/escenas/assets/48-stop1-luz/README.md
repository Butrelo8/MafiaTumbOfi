# Stop 1 phone lighting stills

The PNGs are Chrome GPU captures of the served `/escena/` build with the phone path active and the opening pose frozen at t=0. Each variant is 390×844 and 390×700. `hoy-*` is the current state before this fix. All captures keep the `PUTIFRESA` release surface. The final exposures were compared with `MTO-firebit/docs/wayfinder/escenas/assets/47-iphone-pass/390x700-stop1.png` as the material-readability reference, while retaining night contrast.

## Cause and fix

On phones, `levantarTablero` added a constant 0.18 linear RGB inside the dash area, where the bake averaged about 0.006. That erased the baked gradient and made the console flat grey. `blender/vivo_bake.py` also adds 0.006 to the desktop cabin keys; that remains on `cabina/*` to keep desktop output intact, while `cabina-telefono/*` now carries the unlifted per-vertex bake. The matching phone-side addition was removed from `src/lib/vivoHorno.ts`. Full phone vertex coverage from round 1 remains.

`medir-crop.py` counts exact RGB triplets in (140,380)-(325,510) of each 390×844 PNG. Today has 38.58% of pixels at (128,128,128); A, B and C have 8.92%, 7.11% and 10.28% of pixels at (0,0,0), respectively. Each is below the 12% limit.

## Variants

- **A — warm dome:** Blender `GT_DOMO=60`, `GT_TABLERO=20`, `GT_PANTALLA=0.1`; phone bake exposure 1.0; cast exposure 1.5. Warm roof spill, textured arms and a readable console. Entry: 2,477,343 B.
- **B — screen cool:** `GT_DOMO=2`, `GT_TABLERO=250`, `GT_PANTALLA=0.1`; phone bake exposure 0.7; cast exposure 1.5. Cool spill leads across the dash, with a small warm dome accent. Entry: 2,418,814 B.
- **C — low-key amber:** `GT_DOMO=25`, `GT_TABLERO=18`, `GT_PANTALLA=0.1`; phone bake exposure 1.2; cast exposure 1.2. Darker amber edges with the console and materials still legible. Entry: 2,496,494 B. **My pick:** C, for its night mood and readable console while keeping the release art brightest.

Entry totals are from `scripts/medir-peso.mjs` with zero gestures and the variant phone payloads in the served build. All pass the 3,000,000 B cap. Packed phone payloads, including `cuerpo/*`, were:

| Variant | `cabina-horno-p.bin` | `cabina-horno-reparto-p.bin` |
| --- | ---: | ---: |
| A | 204,314 B | 138,673 B |
| B | 145,785 B | 109,680 B |
| C | 223,465 B | 135,467 B |

## Apply the picked variant

Bake the chosen lights with `GT_PANTALLA=0.1`, then pack with its phone bake and cast exposures. Run the body bake and copy only the two phone payloads; keep `cabina-horno-d.bin` unchanged.

```sh
out=tmp/vivo/stop1-picked
mkdir -p "$out"
cp public/vivo/parada-brazos.glb public/vivo/reparto.glb "$out/"
GT_VIVO="$(wslpath -w "$PWD/public/vivo")" GT_CAMARAS="$(wslpath -w "$PWD/docs/wayfinder/escenas/assets/19-stills/cameras.json")" GT_DOMO=<variant> GT_TABLERO=<variant> GT_PANTALLA=0.1 WSLENV=GT_VIVO:GT_CAMARAS:GT_DOMO:GT_TABLERO:GT_PANTALLA /mnt/e/Blender/blender.exe -b --factory-startup --python-exit-code 1 --python "$(wslpath -w "$PWD/blender/vivo_bake.py")" -- "$(wslpath -w "$PWD/$out")" cabina 192
uv run -q --with numpy python -I scripts/vivo-horno-empaquetar.py "$out/cabina-horno.npz" "$out" <phone-exposure> <cast-exposure> 0.22 0.3
GT=/home/black/projects/scratch-blender-skills bun scripts/vivo-cuerpo-horno.mjs "$out"
cp "$out/cabina-horno-p.bin" "$out/cabina-horno-reparto-p.bin" public/vivo/
```
