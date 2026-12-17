---
title: Use the G63's own interior as modelled; no Tripo consoles
type: task
status: closed
assignee:
gate:
blocked_by: []
closed_as: done
gist: "Owner 2026-12-17: the G63's own interior stays as modelled; the Tripo consoles are out. Shipped escena.glb has none; the interior is 127,448 tris, no textures, about 0.4 MB of the 1.71 MB."
---

## Question

Owner 2026-12-17: "The own G-wagon model has its own interior designed in high polygons, so the Tripo consoles are
useless, use it as it is." Do not fit `tripo_consola` and `u_consola_techo` (2f0c202) into the G63. Take them out of the
scene build if they are in it, keep the G63 interior, and measure what that interior costs so ticket 19's phone budget
(entry ≤ 3,000,000 bytes) can be planned.

Replaces the earlier question "Fit the Tripo consoles into the G63", which came from Kimi's draft assuming the consoles were
in `escena.glb`.

## Done-check

- The shipped `escena.glb` has no Tripo console, seat or roof pod, and the build fails if one comes back.
- The interior's triangles, materials, textures and byte share are written below, with the method.

## Resolution

**Where the consoles enter, and why the build is already clean.** They never entered the G63 build; the drafts were wrong.
- They come from the old 6×6 chain: `blender/cabina_tripo.py` (run with `CABINA_TRIPO=1`) places `tripo_consola` and the
  Tripo seats, and `caja5.py` / `kiln_cabina.py` add `u_consola_techo`. `vivo_secciones_exportar.py` writes them into the
  old exporter's `escena.glb` (`/mnt/e/tmp/mto-cap-r2/crudo-reparto/escena.glb` still has `tripo_consola`,
  `tripo_asiento_izq/der` and `u_consola_techo.005`).
- `scripts/vivo-g63.sh` step 5 (`scripts/vivo-g63-unir.mjs`) drops everything under the old `camion` except the cast and
  swaps in the G63's `camion`. `docs/g63-nuevo-dueno.md` already says the Tripo console and roof pod were not carried.
- Checked 2026-12-17: `public/vivo/escena.glb`, `camion_extras.glb` and `reparto.glb` have no node or mesh named
  `tripo_consola`, `tripo_asiento*`, `u_consola_techo` or `consola`. The only `tripo_material_1f145cae…` in `escena.glb` is
  the strawberry (`vest_fresa`).
- Change made: `vivo-g63-unir.mjs` now throws if any `tripo_asiento*`, `tripo_consola*` or `u_consola_techo*` node is still in
  the merged scene. It passes on the real inputs (old crudo + `coche.glb`, written to a scratch dir) and throws when the
  pattern is pointed at a node that is there (`asiento_diego`).
- Not touched: `cabina_tripo.py`, `cabina_choques*.py`, the Tripo lines of `vivo_secciones_exportar.py` and
  `vivo_reparto_volcar.py`, and `caja5`'s roof pod. They are dead for the G63 chain (6×6 only); delete them when the 6×6
  chain is retired.
- Re-export: not run. `scripts/vivo-g63.sh` is one command but reads `/mnt/e/tmp/...` inputs (old crudo, placement dump,
  props file) and a git-ignored source `.blend`; with nothing to remove it would only churn the committed production GLBs.

**The G63 interior, measured.**

```
source model (g63-nuevo.blend)   1,655,966 tris; interior materials 127,448 tris (7.7 %), 21 materials
shipped escena.glb               1,706,548 B, 357,218 tris, 44 materials, 9 images (137 KB), geometry 1,206,111 B
  interior tris                  127,448 (35.7 % of escena's tris): every interior triangle kept (g63_nuevo.py)
    web_piel_blanca  61,546 (whole)   web_piel_cafe 6,390 (whole)   web_pantalla 93 (whole)
    web_plastico     25,089 of 108,499   web_aluminio 33,803 of 67,303   web_carbono 527 of 1,282
  interior textures              0. Flat web_* materials with vertex colours (COLOR_0), no UVs.
                                 The source's Display 1024x512, Clock 512x512, Belt normal 256x256 were dropped.
  interior bytes after Draco     0.37 MB re-encoded alone (edgebreaker, 12/8 bits, same as escena)
                                 0.42 MB by proportion of each material's shipped bytes → 22-25 % of escena.glb
```

Method: material split from the source `.blend` (names containing Interior, Leather, Alcantara, Stitch, Belt, Speakers,
Romb, Display, Clock, Symbols, Button) matched to the shipped `web_*` materials; plastic and aluminium are shared with the
exterior in one primitive each, so their bytes are the proportion above and the re-encode used a cabin box
(`vivo.json` `cabina`) for those two. Byte figures are an estimate with that spread, not a measurement of bytes inside the file.

**What phones need to fit ≤ 3 MB.** The interior is not what breaks the budget: at ~0.4 MB it fits as it is. The entry is
over because `reparto.glb` is 3.47 MB and `escena.glb` is 1.71 MB. Options on the interior, none done:
- Split: put the cab (interior, glass, dash) in its own file or primitives so stop 1 loads about 0.4 MB of it and the rest of
  the car streams; the shared plastic and aluminium primitives would first be separated by region.
- Decimate: about 3.4 B per triangle, so cutting the 127k to ~60k (rear footwell, underside, door backs, seat undersides, never
  seen from the stop cameras) saves about 0.2 MB. Estimate.
- Bake: the unlit phone look needs the cab's light and occlusion baked. The interior has no UVs, so it needs an unwrap
  and one 1024² atlas (KTX2 or WebP; roughly 0.3-0.5 MB, estimate) before any bake. Ticket 23 and ticket 24 own that.
- Atlas for draw calls is not needed: the interior is already 6 primitives.

**Stop 1 has no lit screen today.** `web_pantalla` is 93 flat dark triangles; the texture that would light the display was
dropped when the materials were flattened. "Consola encendida" needs that screen rebuilt (ticket 24).
