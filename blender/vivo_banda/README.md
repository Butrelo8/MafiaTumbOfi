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
Those unfitted bakes predate the detail repair below, which reorders Héctor's and the manager's vertices: run them through its
`meter` step again, or `src/lib/vivoHorno.test.ts` fails on the vertex counts.

## Detail repair: band eyes, Héctor's jacket and lip ring (2026-12-27)

Work folder (now `E:\tmp\mto-detalle-2\run7`): a copy of these scripts' `sculpt/ atlas0/ bake/` (with `D` in `comun.py` pointing at
the sculpts), an empty `atlas/`, `sal/` with all four riders' maps, and `hoy/` with the **unrepaired** `reparto*.glb`,
`parada-brazos.glb` and both `cabina-horno*.bin` (`git show fa80236^:public/vivo/<file>`). `R` is the repo. In order:

```bash
blender-run blender.exe -b montaje.blend --python detalle_malla.py          # vertices onto the sculpt (once per work folder)
GT=<deps> bun R/scripts/vivo-detalle-hornear.mjs volcar hoy .               # mallas/: the shipped meshes as raw arrays (once)
uv run ... detalle_pintar.py diego                                         # atlas0/ -> atlas/, stud list, manager + Diego eye fits
uv run ... texturas.py hector manager diego
uv run ... detalle_rugosidad.py
uv run ... detalle_piezas.py diego                                         # manager and Diego eyes, studs and ring; paints into sal/
mkdir -p out && cp hoy/* out/
GT=<deps> bun R/scripts/vivo-detalle-hornear.mjs meter hoy . out            # into the GLBs; phone light moved to the new order
GT=<deps> bun R/scripts/vivo-banda-empaquetar.mjs <basisu> sal out
GT=<deps> bun R/scripts/vivo-detalle-hornear.mjs intactos hoy . out alejandro # Alejandro keeps his shipped pictures
GT=<deps> bun R/scripts/vivo-caras-normales.mjs out mallas    # without `mallas`, skin pushed back under an eye shades as a dent
GT=<deps> bun R/scripts/vivo-cuerpo-horno.mjs out
cp out/{reparto*.glb,parada-brazos.glb,cabina-horno-p.bin,cabina-horno-reparto-p.bin} R/public/vivo/
node R/scripts/vivo-detalle-tomas.mjs <url> <config.json> <out>              # stills, variant files swapped in by URL
```

`detalle_piezas.py` paints over `sal/`, so a second run needs a fresh `sal/` (or `texturas.py` again). It writes
`scripts/lib/atlas-detalle.json`, which tells `vivo-caras-normales.mjs` which vertices keep their own normals. Diego and Alejandro's
sphere, pupil, highlight and lid use their own fits from `detalle_pintar.py`; both pass the fold and old-skin pose assertions.
The cumulative run (work folder `E:\tmp\mto-ojos-hector`, its `todo.sh`) uses `detalle_pintar.py diego alejandro`,
`texturas.py hector manager diego alejandro`, `detalle_piezas.py diego alejandro`, and `intactos hoy . out ninguno`. Héctor's eyes
are always built, after his ring and studs, on the same mesh.

**Héctor is the wide-open rider** (`ojos()` with an outline, `abrir_ojo()`): no upper lid. `ojos_abiertos()` fits the ball as a
sphere on the surface inside each lens (R 69 mm, 0.45 mm rms; a fit on all white texels takes the frame for eyeball and lands
the ball 24 mm in front of the glasses), takes the old eye's outline and pupil, turns the grey on the cheek to skin, and
repaints the old pupil left on the frame's top bar. The outline is 4.5 mm wider on the outer side, where the old white wraps
round the flank. The pupil sits 3.5 mm lower than the old paint so the whole circle is inside the eye. The rim lies down on the
skin (the nose left out of that skin) and stays behind the frame. In place of the lid's two checks: the ball and rim stay
behind every point of the glasses, and nothing of the old face shows in front of it from the directions stop 2's camera sees him
(`VISTAS`, read from the page: the manager's view is the wrong one for him); ball, skin and glasses are all on the head bone.
His ball is matter than the others (roughness 0.42), or it doubles the highlight with the sky.

**Do not copy the chain's `parada-brazos.glb` or `cabina-horno-p.bin`** over the shipped ones: only the full cast has Héctor's
eyes. The chain's opening file differs in his picture alone and is 990,352 B, over the 990,000 cap. Copy `reparto*.glb` and
`cabina-horno-reparto-p.bin`.
`sculpt/` and `bake/` are used already processed: if `detalle_malla.py` runs again, rerun `raster.py` and `hornear.py -- hector manager`.
`parada-brazos.glb` has a size budget (`tests/vivo-caras.test.mjs`): its studs are a single ring, and it is encoded as
`vivo-cortar.mjs` cuts it. The simplified body uses reduced tessellation to stay below that cap. The fabric weave was dropped: it
read as a grid.
