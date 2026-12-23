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
