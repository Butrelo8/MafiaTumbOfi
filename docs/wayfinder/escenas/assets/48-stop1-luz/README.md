# Stop 1 phone lighting stills

These are Chrome GPU captures of the served `/escena/` build, phone path active, with the opening pose frozen at t=0, at 390×844 and 390×700. `hoy` is the current state before the bake edits. The card is the `PUTIFRESA` release surface in every capture.

## Cause and fix

The current phone cabin payload only bakes a portion of each static mesh. Coverage in the packed `cabina-horno-p.bin` is: aluminium 49.3%, carbon 64.2%, paint 0.8%, rubber 15.2%, screen 99.3%, white leather 28.3%, brown leather 68.8%, plastic 19.3%. `hornearCabina` fills any remaining phone triangles with one mesh-wide mean colour, which makes the boundary flat and hard-edged. The phone luma quantization is 7 bits (2/255 code steps); it is much smaller than the uncovered-triangle issue.

The bake now writes full refined cabin coverage as `cabina-telefono/*`, while `cabina/*` keeps the existing desktop visibility mask and live-lit remainder. The packer maps the full phone set to the usual `cabina/*` payload keys and checks that each phone mesh covers every refined vertex. All three variants bake 100% of those vertices. The phone cast exposure is 1.5 for A/B and 1.2 for C (the previous setting was 4), preserving texture while reducing the light factor. Only the phone payloads are candidates; no candidate desktop bake is applied.

## Variants

- **A — warm dome:** `GT_DOMO=12`, `GT_TABLERO=8`, `GT_PANTALLA=3`, cast exposure 1.5. Warm roof spill with a restrained cool screen light. Entry: 2,430,802 B.
- **B — screen cool:** `GT_DOMO=2`, `GT_TABLERO=60`, `GT_PANTALLA=3`, cast exposure 1.5. Cool screen spill leads, with a dim warm cabin. Entry: 2,396,436 B.
- **C — low-key amber:** `GT_DOMO=4`, `GT_TABLERO=4`, `GT_PANTALLA=1.5`, cast exposure 1.2. Amber dome edges and a darker cabin. Entry: 2,414,556 B. **My pick:** C; the cover stays the brightest focal point and the seats, trim and console separate cleanly at both heights.

Entry totals were measured from the served build at the first frame, using `scripts/medir-peso.mjs` with zero gestures. All pass the 3,000,000 B cap. Packed phone files including `cuerpo/*` are:

| Variant | `cabina-horno-p.bin` | `cabina-horno-reparto-p.bin` |
| --- | ---: | ---: |
| A | 157,753 B | 131,414 B |
| B | 123,387 B | 106,344 B |
| C | 151,037 B | 116,435 B |

## Still paths

Each pair is 390×844 and 390×700, respectively:

- `hoy-390.png`, `hoy-390-700.png`
- `a-390.png`, `a-390-700.png`
- `b-390.png`, `b-390-700.png`
- `c-390.png`, `c-390-700.png`

## Apply the picked variant

Use the matching light values above. Bake to a temporary output directory, pack with the variant's cast exposure, then run the body bake. Copy only the two phone payloads into `public/vivo/`; leave `cabina-horno-d.bin` untouched so desktop stays as it is.

```sh
out=tmp/vivo/stop1-picked
mkdir -p "$out"
cp public/vivo/parada-brazos.glb public/vivo/reparto.glb "$out/"
GT_VIVO="$(wslpath -w "$PWD/public/vivo")" GT_CAMARAS="$(wslpath -w "$PWD/docs/wayfinder/escenas/assets/19-stills/cameras.json")" GT_DOMO=<variant> GT_TABLERO=<variant> GT_PANTALLA=<variant> WSLENV=GT_VIVO:GT_CAMARAS:GT_DOMO:GT_TABLERO:GT_PANTALLA /mnt/e/Blender/blender.exe -b --factory-startup --python-exit-code 1 --python "$(wslpath -w "$PWD/blender/vivo_bake.py")" -- "$(wslpath -w "$PWD/$out")" cabina 192
uv run -q --with numpy python -I scripts/vivo-horno-empaquetar.py "$out/cabina-horno.npz" "$out" 0.2 <cast-exposure> 0.22 0.3
GT=/home/black/projects/scratch-blender-skills bun scripts/vivo-cuerpo-horno.mjs "$out"
cp "$out/cabina-horno-p.bin" "$out/cabina-horno-reparto-p.bin" public/vivo/
```
