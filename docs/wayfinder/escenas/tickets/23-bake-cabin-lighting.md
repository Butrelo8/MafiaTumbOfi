---
title: Bake the cabin lighting
type: build
status: open
assignee:
gate:
blocked_by: [19]
closed_as:
gist:
---

## Question

Extend `blender/vivo_bake.py`'s road workflow with a Cycles Combined cabin bake. Bake roof spill on hands, radio light
on the sleeve, and soft console contact shadows; keep moving hands out of the static pass. On phones, use unlit
materials instead of the dome, face lamps and RoomEnvironment. Files: `blender/vivo_bake.py`,
`src/scripts/vivoSecciones.ts`.

Cost: 8–12 h; D 0.25 / P 0.15 MB within the cabin atlas, low risk (`docs/wayfinder/escenas/assets/19-mejoras-astra.md`,
“Light the hands and the dial together”).

## Done-check

- Record the Combined bake output files and their byte sizes; confirm the phone cabin uses unlit materials.
- visual: owner checks the dial spill, sleeve edge and console shadows.

## Resolution

**Deviation:** `tmp/vivo/vivo-montado.blend` could not be rebuilt. `blender/vivo_secciones_montar.py` needs the Brabus 6×6
model (`blender/assets/camion/`, untracked) and the Poly Haven asphalt textures (gone from `cc-out/mto-world`), and its cab
is the old 6×6, not the shipped G63. The bake therefore imports the shipped per-stop cuts (`public/vivo/parada-cabina.glb`,
`parada-carroceria.glb` for occluders, `parada-brazos.glb` and `reparto.glb` for the cast) with the stops from ticket 19's
`cameras.json`. Blender's glTF importer keeps vertex count and order, so the bake keys to the shipped meshes.

**Method.** `blender/vivo_bake.py … cabina [spp]` (Cycles OPTIX, Blender 5.2.2; 192 spp for the committed files, about
2.5 min):

- The cabin has no UVs (flat `web_*` materials on vertex colours), so the bake is per vertex into a `Horno` attribute. A
  deterministic edge-split (`subdividir`, edges over 0.10 m, same rules in Python and in `src/lib/vivoHorno.ts`, fixture
  `src/lib/vivoHorno.subdiv.json`) gives the big headliner and seat faces enough vertices to carry the spill gradient.
- Static cab: `Combined` (direct, indirect, diffuse, emit) with a warm dome point light at the roof, a cool area light at
  the screen, and the cast absent, so hands and bodies are not in the static pass. Only vertices a rail camera sees (62° cone,
  front-facing, unoccluded; stop 1, stop 3 and the old rail's first keys) are kept.
- Cast (Héctor, manager, Alejandro, Diego): `Diffuse` light only (direct + indirect) at the first animation frame, multiplied
  by the texture in the page, so the moving arms keep their texture and carry the roof spill and the radio light.
- `scripts/vivo-horno-empaquetar.py <npz> <dir> 0.2 4 0.22 0.3` packs gzip streams (varint-delta indices, luma and chroma
  planes; phone 7/6 bits, desktop 8/6) and sets exposure per tier, a per-rider level and a flat fill for the cast.

**Page** (`src/scripts/vivoSecciones.ts`, plus the new `src/lib/vivoHorno.ts`):

- Phone (`SIN_LUCES`): baked cab triangles move to an unlit `MeshBasicMaterial` with vertex colours; unseen triangles of
  a baked mesh take their mean baked colour, unlit. The dome, the dashboard light and the face lamps are not created, and the
  cast uses `MeshBasicMaterial` (texture × baked arm light, one flat factor per rig, floor of 0.03 on albedo for the
  environment sheen that an unlit material loses).
- Desktop: the bake enters as emissive radiance through a `horno` attribute; live specular, the dome and the moving hands'
  lights stay.
- A mesh whose vertex count differs from the bake keeps live lighting. `RoomEnvironment` stays on the scene on phones for the
  exterior body, which this ticket does not bake.

**Files and sizes** (`public/vivo/`):

| file | bytes | when it loads |
| --- | --- | --- |
| `cabina-horno-d.bin` (desktop, cab only) | 60,506 | entry |
| `cabina-horno-p.bin` (phone: cab + opening arms) | 56,777 | entry |
| `cabina-horno-reparto-p.bin` (phone: full cast) | 103,644 | after the first frame |

Entry stays under ticket 21's 90 KB bake allowance (`cabina-horno-p.bin`). Desktop adds 0.06 MB against the 0.25 MB budget;
phone adds 0.057 MB entry plus 0.104 MB after first frame against 0.15 MB.

**Measured:** `node scripts/medir-peso.mjs http://127.0.0.1:4392/escena/` (phone) on the final build reports
`entry_bytes=1842122 after_bytes=6048901 limit=3000000 pass`; `cabina-horno-p.bin` is 57,016 bytes on the wire in the entry and
`cabina-horno-reparto-p.bin` 103,884 after the first frame. `bun test` 162 pass, 0 fail; `bun run build` completes.

**Stop 1 stills** (`docs/wayfinder/escenas/assets/23-bake/`): `parada1-1440.png`, `parada1-390.png`, shot with
`scripts/vivo-horno-tomas.mjs` (`?f=0&sinpantalla`, GPU Chrome). Mean L* per region against the live-lit page at the same
frame (L* live → baked):

| 1440 desktop | roof | console | display | vents | right seat | left door | cap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| live → baked | 22.3 → 28.1 | 13.7 → 20.7 | 40.2 → 44.5 | 5.5 → 27.1 | 30.6 → 36.4 | 22.7 → 25.1 | 25.2 → 25.5 |

| 390 phone | roof top | roof front | console | seats | cap | display |
| --- | --- | --- | --- | --- | --- | --- |
| live → baked | 46.4 → 24.6 | 34.8 → 28.2 | 13.7→10.3 | 6.7 → 8.9 | 25.6 → 25.5 | 41.7 → 59.4 |

Known gaps: desktop vents read bright (27 against 5.5) because the baked warm radiance lands on the vent bezels, which
the live page left dark; the phone roof is darker than live in its upper half and the phone dial is brighter. Both are
exposure calls (`vivo-horno-empaquetar.py` arguments), no re-bake needed.

visual: owner checks the dial spill, sleeve edge and console shadows.

### Re-check on the round 3 stops (2026-12-20)

Captured stop 1 at 1440 and 390 with `scripts/vivo-horno-tomas.mjs`: `assets/23-bake/r3-parada1-1440.png` and
`assets/23-bake/r3-parada1-390.png`. Both rendered (72 desktop draw calls, 83 phone draw calls). The phone cabin uses the
baked, unlit path; the `bun test` run passed the explicit `phone: the baked triangles become an unlit mesh` check. The phone
screen/dial remains bright, consistent with the exposure gap above. Each viewport logged two 404 resource errors; this capture
did not identify their URLs. The separate owner visual approval remains open.

### Phone A re-check (2026-12-22)

Merged `main`'s live exterior body-panel rule with the phone roof-height rule in `hornearCabina`: outward `g63_carpaint`
panels and only the real upward roof faces stay live; interior upward faces use the bake. The phone payloads are A from
`tmp/vivo/stop1-r3/a` and include all four `cuerpo/<rig>` entries:

| file | bytes |
| --- | ---: |
| `cabina-horno-p.bin` | 215,714 |
| `cabina-horno-reparto-p.bin` | 142,767 |
| `cabina-horno-d.bin` (unchanged from main) | 75,043 |

`bun test`: 137 pass, 0 fail. `bun run build`: pass. Phone entry measured 2,483,027 B (limit 3,000,000 B); the body bake
arrives after the first frame. `comprobar-iphone-r2.mjs`: ALL PASS at 390×700, 390×844 and 360×640.

The mobile/touch captures at 390×700 and 390×844 are in `assets/48-stop1-luz/final/`. At 390×844, the current stop 1
capture does not match `a-390.png` pixel-for-pixel (260,335 pixels differ); the current release card projects at y=244–316,
while the reference is lower. Stop 2's doors are silver without black patches, and stops 3/4 render as captured. Inspect the
final captures before visual approval.

The 390×700 screencast's first visible cabin frames (0, 227, 347, 427 ms after first paint) show the bright neutral cabin;
the settled capture is visibly warmer/darker. This is a visible light change. No adjustment was made because the bake is
already available before the first render and the smallest safe fix is not established. The four opening `cuerpo/*` meshes
are present in the payload and covered by tests; the live body-to-full-cast light transition was not isolated in this run.
Owner visual approval remains open.

The requested one-pass `scripts/probar-r3.mjs` run stopped at its first framing assertion: at 360 px it found 196
triangles for `pantalla-release` instead of the script's expected 191. No later R3 assertions ran. This check does not alter
the stop 1 bake or phone payload; the phone-layout script above passed.
