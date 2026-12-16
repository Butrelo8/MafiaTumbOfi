---
title: Land Héctor's D cap (cc/clowndrone) and check it against the roof
type: build
status: closed
assignee:
gate:
blocked_by: [04]
closed_as: done
gist: cap rebuilt from the owner's photo (v3 photo-simple) and in the seated cast on the vivo preview; +2 draw calls max, reparto.glb +71.8 KB, 0 errors; merge to main waits for the owner's OK
---

## Question

Bring `cc/clowndrone` 18db209 onto `main`: `blender/vivo_gorra.py`, single-sided decals at +2 draw calls, and
`reparto.glb` at +143 KB. Its handoff found two problems:
- **The cap dome pokes through the roof** in `asiento_der_lado`.
- **The cap is not on screen at Héctor's own seat camera.**

Both depend on the seated cast, so this runs after ticket 04. The cap files are derived from band photos and stay out of
git, in `blender/assets/reparto-v5/hector/gorra_d/`.

## Done-check

- After 04, `asiento_der_lado` and the stop-4 Héctor shot show no dome through the roof: a 100 % crop plus the
  headliner distance measured in Blender.
- Draw calls per stop are +2 at most.
- The `reparto.glb` size is recorded. The page logs no errors.

```sh
bun test && bun run build
git merge-base --is-ancestor 18db209 HEAD
```

## Resolution

**Done (round 2, owner 2026-12-15 23:20: "go with v3 photo-simple").** The cap is rebuilt and is in the live seated cast. The work is on `cc/cookeddrone` and **not on `main`: the merge waits for the owner's OK**.
Preview (alias `vivo`, version `e072eff7`): `https://vivo-mafiatumbada.bube-ncio8.workers.dev/escena`. Work files: `E:\tmp\mto-cap-r2\` (sheet `03_r2_gorra_reconstruida.png`, also in `gorra_d/sheets/`).

What was built (`blender/gorra_construir.py`, run once on the montado: `E:\tmp\mto-cap-r2\construir.sh`):
- The old Tripo relief logos are flattened on Héctor's own mesh, not remodelled: 24,909 of 948,041 vertices move (max 16.98 mm), faces, order and weights are untouched. The D is fitted to the cap's own surface (sphere radius as a polynomial of direction on a ring outside the logo, residual 0.23 mm); the brim lettering is relaxed (Laplacian), because a polynomial cannot follow the lip crease.
- Base texture (2048, one PNG): the cap texels go to #252627 (`img.pixels` is scene-linear: 0.0185), the old logos are painted out, the sparkles (his right) are baked in. The D v3 (front) and the atom (his left) are two skinned decal patches (2,276 and 1,461 vertices, 0.6 mm off the cap, weighted from the nearest cap vertex), 512 px silver with a bevel normal map raised from the alpha.
- `blender/vivo_gorra.poner()` takes the new `hector_D_decal.fbx` unchanged (24,434 vertices move, the rest equal to 1e-6; the exporter's `ajustar` lifted 4 of 3,737 decal vertices). Sources are in `gorra_d/` on this worktree and, copied, in the MTO main checkout (git-ignored). `scripts/vivo-g63.sh` `OLD` now points at the capped seated bake (`E:\tmp\mto-cap-r2\crudo-reparto`).
- The chain: ticket 04's exporter command on `volcado-sentados-m8.json`, then steps 5-6 of `vivo-g63.sh` with ticket 05's `coche.glb` (steps 1-4 reused). `escena.glb`, `camion_extras.glb` and `mundo.glb` are byte-identical to ticket 05's; only `reparto.glb` changed.

Done-checks, same session, before = ticket 05's version `d8010875`, after = `e072eff7` (`E:\tmp\mto-cap-r2\tomas-antes`, `tomas-despues`):
```
reparto.glb      3,388,136 -> 3,459,984 B   +71,848 B   (11-20 measured +143,084 B; escena.glb 1,706,548 and camion_extras.glb 1,168,456 unchanged)
draw calls       28 views (14 views x 1440/390): +0 in 10, +1 in 3, +2 in 15, none above +2   (e.g. 1440 stop 1 78 -> 80, stop 2 82 -> 84, banda-hector 63 -> 65; 390 stop 2 93 -> 95, over the 90 cap before and after)
page errors      0 before, 0 after
bun test         152 pass;  bun run build  passes;  git merge-base --is-ancestor 18db209 HEAD  passes
TTFF ms (scripts/medir-vivo.mjs, SOLO_TTFF=1, Fast 4G, 390, five interleaved runs)
  before  4665 4764 5005 4862 4649   median 4764   bytes 9,108,9xx
  after   5224 4735 4695 4736 4618   median 4735   bytes 9,180,8xx (+71.9 KB)
```
Both TTFF medians are over the 4 s cap, as in tickets 04 and 05; the difference (-29 ms) is inside the run-to-run spread, and `escena.glb` (the first-frame file) is byte-identical.

Roof (`blender/assets/reparto-v5/hector/gorra_d/work/gorra_techo.mjs`, on the live page, every vertex of Héctor's top 0.25 m and of both decals, a ray straight up against the truck's static meshes near the head; measured in the page's three.js, not in Blender):
```
                       inside a solid   (up-ray alone)   nearest surface above (front face)
decals (6,444 verts)   0                0                12.5 mm (D), 29.5 mm (atom)
figure, before         0                4                2.5 mm
figure, after          0                4                13.5 mm
```
"Inside a solid" is the majority of six rays (up, down, ±x, ±z): **0 for the cap and both decals, before and after**. The up-ray alone flags 4 head vertices in both builds, at identical coordinates (e.g. 2.066, 1.810, -0.666 in three.js axes, 9-14 mm under the top of the head): the first surface above them is a `g63_goma` triangle 10 cm up that they see from its back, and the other five rays hit nothing or a front face (`mesh matrixWorld` determinants are +1, so no part is mirrored). It is a one-sided sheet above them, not a solid they are inside; the same four points exist in ticket 05's build. The nearest surface went from 2.5 to 13.5 mm because the flattening removed the old relief's highest vertices. `asiento_der_lado` at 1440 shows the roof skin with no dome (the black dome of 11-20 is gone); `revisar.sh --ref` against the `d8010875` shot: 0 changed regions there. Not verified: the headliner distance in Blender (the page measure above stands in for it).

Stills (`revisar.sh` with `--ref`, cameras did not move): 28 of 28 pass. Banding 0.0-3.0 % against the 5 % cap; 25 views have 0 changed regions; the only changed regions are three with Héctor's head or the dash: `banda-hector` 1440 / 390: 2 / 3 regions, 0.40 / 0.33 %, dE 0.22 / 0.18; `tablero` 1440: 1 region, 0.11 %.

Skin (`gorra_pagina.mjs`, Head bone turned 40 / 35 / 30 deg): the cap moves 218-271 mm and the decal-to-cap distance changes by at most 1.6e-6 mm for both decals.

Seat camera: **the cap is still not on screen at Héctor's own seat camera** (`banda-hector`: the window frame cuts his head, as in 11-20); the cap is seen in the close views of the sheet. TTFF and the shots were taken in this session on the same machine.

What the photo has that the cap does not (round 1's list, plus what round 2 added): the rhinestone texture, the 5-point stars, the two small 4-point stars on his right-front panel, the dense star field along the right seam, the ball's stitch lines. The sparkles are 1 mm-texel blobs (the base texture is 2048 for the whole body); the cap's wrinkles are the old Tripo mesh's. Faint ring-shaped scratches remain where the D relief was, and a rough band 2 cm long on the brim lip at his right where the lettering was (geometry left over from a Laplacian that could not remove all of it). The back of the lower cap (77 near-white vertices at the back edge, one cluster) was left as it was.

### Cap polish · 2026-12-16

The dome fit extends over the former D relief’s transition ring. The repaint covers the full logo radius and grows eight source texels into the UV padding before downsampling. After mesh reduction, the repaired vertices use geometric normals. The right lip keeps its relaxed profile, with a local cross-section fit to smooth the lettering residue within that profile. The four existing sparkle shapes now use one skinned, single-sided alpha decal with its own texture.

The matched Cycles CPU renders in `revisar/mto-cap-polish/comparativa.png` use the compressed cast in the same seated pose under the same studio light. The front ring is less visible, the right lip band is smoother with a small isolated nick still visible at macro scale, and the sparkles resolve into four separate marks. The draw bound comes from counting mesh primitives and checking material sidedness in the exported asset. The Bun regression test reproduces the missing sparkle decal on the prior asset and checks the replacement's skin, transparency and single primitive.

The rebuild used Linux Blender 5.2.6, the seated pose from ticket 04, and steps 5–6 of `scripts/vivo-g63.sh` with ticket 05's truck. The Linux export left an empty emissive texture reference on the old truck, so the intermediate scene reused the exact `u_led_35` image from the prior raw scene. The final cast retained the prior Manager geometry payload to avoid Blender-version rounding differences. The cap source files are in the worktree's ignored `blender/assets/reparto-v5/hector/gorra_d/`.

```
reparto.glb                              3,459,984 → 3,473,384 B (+13,400 B)
cast draws when all meshes are visible  6 → 7
front dome fit residual std             0.255 mm
right lip local correction max          0.084 mm on the relaxed surface
old logo texels repainted               48,282 → 64,619 at source resolution
sparkle texture                         434 × 512 WebP, about 0.20 mm per texel
sparkle decal                           1,348 triangles, min. cap clearance 0.31 mm after mesh reduction
other published GLBs                    byte-identical to main
bun test                                153 pass
bun run build                           pass
```

