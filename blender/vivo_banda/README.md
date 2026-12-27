# Band textures: colour, normal and occlusion-roughness from the sculpts

Work folder `E:\tmp\mto-banda` (hardcoded), with `sculpt/ atlas/ bake/ sal/`. Run from that folder, in this order:

```bash
bun <repo>/blender/vivo_banda/volcar.mjs <repo> sculpt        # live meshes as raw arrays
bun <repo>/blender/vivo_banda/atlas.mjs                        # the 2048 source atlases, into atlas/
blender -b montaje.blend --python <repo>/blender/vivo_banda/ajustar.py     # sculpt-to-live fit
blender -b montaje.blend --python <repo>/blender/vivo_banda/hornear.py -- alejandro diego hector manager
uv run -q --with numpy --with pillow python -I <repo>/blender/vivo_banda/raster.py alejandro diego hector manager
uv run -q --with numpy --with pillow --with scipy python -I <repo>/blender/vivo_banda/texturas.py alejandro diego hector manager
GT=<dir with sharp> bun <repo>/scripts/vivo-banda-empaquetar.mjs <basisu> sal <repo>/public/vivo
```

`montaje.blend`: `E:\tmp\mto-live-catchup\vivo\montaje.blend` (read only).

## Phone light

Both scripts start from the unfitted bakes, which are in git:

```bash
git show '5e55cd6^:public/vivo/cabina-horno-reparto-p.bin' > public/vivo/cabina-horno-reparto-p.bin
git show '200bbf9:public/vivo/cabina-horno-p.bin' > public/vivo/cabina-horno-p.bin
GT=<gltf-transform deps> bun scripts/vivo-caras-suavizar.mjs
GT=<gltf-transform deps> bun scripts/vivo-cuerpo-horno.mjs
```

If another branch changed `cabina-horno-p.bin`, take its version in the second line, then run both scripts.

## Detail repair: Héctor's jacket and lip ring, the manager's eyes (2026-12-27, stills only, not shipped)

Work folder `E:\tmp\mto-detalle`: a copy of these scripts with `D` in `comun.py` pointing there, `sculpt/` and `bake/` as above,
`atlas0/` the untouched atlases, `sal/` all four riders' maps. In order:

```bash
GPU=0 blender-run blender.exe -b montaje.blend --python detalle_malla.py    # vertices onto the sculpt, old ring flattened
uv run ... raster.py hector manager
uv run ... detalle_pintar.py                                                # atlas0/ -> atlas/, stud list, paint roughness
blender-run blender.exe -b montaje.blend --python hornear.py -- hector manager
uv run ... texturas.py hector manager
uv run ... detalle_rugosidad.py
# pack into a copy of public/vivo: vivo-banda-empaquetar.mjs, then vivo-caras-normales.mjs
node scripts/vivo-detalle-tomas.mjs <url> <config.json> <out>               # stills; vivo-detalle-extras.js adds domes, ring, weave
```

The studs, the ring, the weave and the mesh repair live in `scripts/vivo-detalle-extras.js`, applied to the running page. To ship:
bake the mesh repair into the GLBs (the phone's light is keyed to vertex order, so keep the order or carry the bake over), and
move the extras into the cast loader. `parada-brazos.glb` keeps the old paint.

The stills config's variant folder also needs `sculpt/{hector,manager}-parche.bin`, `sculpt/hector-botones.bin` and
`sculpt/anillo.json` copied into it.
