# Handoff: MTO /escena, band models quality (saltydrone, 2026-12-23 14:56)

Worktree `/mnt/e/Cursor Projects/MTO-saltydrone`, branch `cc/saltydrone`, HEAD `200bbf9`. **Nothing committed yet** (changes are in the worktree; `scripts/vivo-caras-ktx2.mjs` removal is staged). No merge, no push.

## Task and rules

- Spec (read it first): `/home/black/projects/mothership/docs/queue/2026-12-23-mto-band-models-quality.md`.
- Orchestrator: peer `smolship`. After the first sheet (manager), send it the sheet path and what is still weak; go on without waiting.
- When finished: summary of at most 3 lines plus paths to `/home/black/.cache/cc-deck/reports/all/saltydrone-1798052841.md`, then one SendMessage line to exactly `smolship`. A `paths:` line before the verdict; the last two lines are `model: sonnet effort: high` and `verdict: fine|redo|wrong-model`. Todos: create_task with runKey `saltydrone-1798052841`.
- A decision outside the task goes to smolship. A question only the user can answer: numbered options plus `cc-deck needs-you "<what>"`. Subagents read-only, at most 3. Never `cc-deck spawn`.
- List under "skipped" in the report: one compound command (python heredoc edit + cp + packer + tests) got no approval from cc-deck in time; it was not retried. The edits were then made with the file editor.
- Test commands and gotchas: `/mnt/e/Cursor Projects/MTO-laggingdrone/docs/handoffs/2026-12-23-laggingdrone-review-fixes.md` (read only).

## Running when this was written (they may die with the old session)

1. Repack: **finished** (exit 0 at 14:58), `reparto-ktx2.glb` = 8,914,316 B (this replaces "pending" below; per rider: normal 0.76-0.97 MB, occlusion-roughness 0.14-0.18 MB). Command, to rerun: `GT=/home/black/projects/scratch-blender-skills bun scripts/vivo-banda-empaquetar.mjs /mnt/e/tmp/mto-banda/enc/node_modules/.bin/basisu-linux-x64 /mnt/e/tmp/mto-banda/sal`.
2. "Before" captures of stops 1-4: **finished** (exit 0 at 14:56, images not looked at yet). Command, for the record: `node.exe shot.mjs http://127.0.0.1:4551 'E:\tmp\mto-banda\shots\antes\a' 0,1,2,3 alejandro,diego,hector,manager p,d` from `/mnt/e/tmp/mto-banda`.
3. Baseline server: `node scripts/servir-dist.mjs /mnt/e/tmp/mto-banda/dist-antes 4551` (dist-antes = build of `200bbf9`). Ports 4511 and 4541 belong to others.

## Done (none of it seen on the page yet)

- All four sculpts fitted to their live meshes (under 0.4 mm), normals and short-range AO baked; Héctor uses the rebuilt cap's positions.
- Material classes (skin, hair, cap, cloth, eyes, metal) checked on head renders: they land right.
- Cast GLBs get textures only; Draco geometry, weights and bake indices untouched.
  - `reparto.glb`: phones, colour 1024 WebP with relief and AO shaded in (they draw the cast unlit).
  - `reparto-escritorio.glb` (new): desktop WebP fallback, colour 2048, normal and occlusion-roughness 1024.
  - `reparto-ktx2.glb`: desktop, colour 2048 ETC1S, normal 1024 UASTC, occlusion-roughness 1024 ETC1S.
  - `parada-brazos.glb`: the phone colour at 512 (entry budget).
- Phone light: `scripts/vivo-caras-suavizar.mjs` rewritten (9-term spherical harmonics per head and per forearm-and-hand), then `vivo-cuerpo-horno.mjs`. To rerun it, first restore both inputs: `/mnt/e/tmp/mto-banda/orig/cabina-horno-reparto-p.crudo.bin` (raw bake, from `5e55cd6^`) over `cabina-horno-reparto-p.bin`, and `orig/cabina-horno-p.bin`.
- `vivoCaras.ts` / `vivoSecciones.ts` load the three files; tests updated in `tests/`.

## Numbers so far (bytes)

```
                              before      after
reparto.glb (phone)        3,473,384  3,667,400
reparto-ktx2.glb           4,136,836  pending (about 8 MB expected)
reparto-escritorio.glb             -  7,461,412
parada-brazos.glb            941,520    975,552
cabina-horno-p.bin           407,305    445,831
cabina-horno-reparto-p.bin   217,665    313,831
entry (phone)              2,899,868  ~2,972,426 computed, NOT measured (limit 3,000,000)

ETC1S colour 2048 303 KB err 0.98/255 | UASTC 1.9 MB err 0.36
UASTC normal 1024 760 KB err 0.73 (at 2048 about 3 MB each)
ETC1S orm 1024    138 KB err 2.6  | UASTC 433 KB err 0.6
```

Baseline on Windows Chrome, localhost: full cast attached at 5,427 ms (phone) and 6,481 ms (desktop); frame median 6.1 ms; textures 512 (about 5.6 MB GPU on phone, 1.4 MB desktop BC7). Estimated after: phone 22 MB; desktop KTX2 about 33 MB; desktop WebP fallback about 134 MB (uncompressed; consider colour 1024 there, but the spec asks 2048).

## Next steps, in order

1. Check the repack, then `bun test`.
2. Copy the pipeline from `/mnt/e/tmp/mto-banda/` into the repo: `volcar.mjs`, `comun.py`+`ajustar.py`+`hornear.py` (needs `montaje.blend`), `raster.py`+`texturas.py`. The packer's header already names `blender/vivo_banda_texturas.py`, which does not exist yet. Paths in them are hardcoded.
3. `npx astro build --outDir /mnt/e/tmp/mto-banda/dist-despues`, serve on 4552, capture with `shot.mjs` as above into `shots/despues/`.
4. Look at stops 1-4, faces and hands at 100 %. Still to judge or do:
   - phone face level against desktop: `NIVEL` in `vivo-caras-suavizar.mjs` is still 1 for all (calibrate from skin luminance in the crops);
   - desktop specular on skin (the cab occlusion darkens diffuse only) and seams in the normal maps;
   - no step at the swap from the opening's bodies to the full cast; no new long block;
   - phone 1024 confirmed from crops (spec: choose 1024 or 2048 with evidence);
   - KTX2 and WebP both load (`?caras=webp`; `shot.mjs` hardcodes `/escena/?f`).
5. Before/after sheet, manager first; commit; message smolship.
6. Gates: `bun test`, build, `scripts/probar-r3.mjs` (Windows GPU recipe in the laggingdrone handoff), `scripts/medir-peso.mjs` (entry), memory and cast load time before and after.
7. Report (10 lines): sheets for all four, sizes and memory, phone texture size and why, build folder, stills to retake (not retaken), what is weak. Flag `cabina-horno-p.bin` as a likely binary conflict with `oopdrone` (rerun the two phone-light scripts after the join).

## Gotchas (general ones go to visual-lab as `gotchas:` lines in the report)

- A sculpt looked like a different model (2-10 mm off) -> the ICP had stopped in a local minimum; 60 iterations gave 0.06 mm.
- Thin light and dark lines along UV islands -> the bake and the coverage raster disagree at the rim texel; erode coverage 2 px before filling outside.
- The Blender GPU lane queued up to 15 min behind other sessions -> `ver.py` (numpy rasteriser) for preview renders.
- `vivo-cortar.mjs` copies `reparto.glb`'s 1024 atlases into `parada-brazos.glb`: rerun the packer after it, or the entry budget breaks.

## Suggested skills

`advisor` before declaring done; `context7` if touching three.js material or KTX2 loading; `merge-drone-worktree` is not yours (no merge).
