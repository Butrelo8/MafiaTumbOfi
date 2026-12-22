# Stop 1 phone lighting stills

The stop 1 PNGs are Chrome GPU captures of `/escena/`, with mobile and touch emulation, the phone path active, and the opening pose frozen at t=0. A, B and C are 390×844 and 390×700. `hoy-*` keeps the pre-round-3 state. `stop2-390.png`, `stop3-390.png` and `stop4-390.png` are the one-pass roof check at the other stops (390×844).

## Cause and fix

`hornearCabina` used to keep every upward-facing phone triangle on the live exterior material. That caught upward faces inside the cabin where phones have no lights. The live path is now limited to faces with mean normal Y > 0.5 and mean world Y > 1.5 (GLTF Y-up), leaving lower interior faces on their bake. The white-leather phone bake is multiplied by 0.25 so its highlights keep detail and stay below the PUTIFRESA card. Desktop cabin materials are unchanged.

The console crop check is `medir-crop.py`, using pixels (140,380)–(325,510) on the 390×844 PNG. Exact black-pixel shares are: today 38.58%, A 3.56%, B 9.14%, C 9.67% (the earlier 12% ceiling passes for all three variants).

Mean sRGB luma (0–255) was measured on the whole frame and armrest/control crop (105,515)–(285,640):

| Still | Whole frame | Armrest/control crop |
| --- | ---: | ---: |
| Today | 36.37 | 10.64 |
| A | 66.10 | 37.75 |
| B | 59.15 | 44.77 |
| C | 36.95 | 7.79 |

## Variants

- **A — warm, brightest:** Blender `GT_DOMO=60`, `GT_TABLERO=20`, `GT_PANTALLA=0.1`; phone bake exposure 0.9; cast exposure 1.0. Warm dome spill keeps the leather and controls readable without washing out the release card.
- **B — cool screen spill:** `GT_DOMO=2`, `GT_TABLERO=250`, `GT_PANTALLA=0.1`; phone bake exposure 0.3; cast exposure 1.0. Cool light reaches the armrest; its crop is brighter than A while the whole frame stays darker.
- **C — low-key amber:** `GT_DOMO=20`, `GT_TABLERO=6`, `GT_PANTALLA=0.1`; phone bake exposure 0.65; cast exposure 0.8. Whole-frame luma is 56% of A, with amber on the edges and trim.

Entry bytes are measured with `scripts/medir-peso.mjs` at 390×844, zero gestures. All are below the 3,000,000 B limit. The phone payloads include the opening body bake:

| Variant | Entry bytes | `cabina-horno-p.bin` | `cabina-horno-reparto-p.bin` |
| --- | ---: | ---: | ---: |
| A | 2,525,272 | 215,714 | 142,767 |
| B | 2,449,933 | 140,375 | 117,342 |
| C | 2,529,038 | 219,480 | 143,400 |

The stop 2, 3 and 4 captures retain the live exterior roof material at each stop. See `stop2-390.png`, `stop3-390.png` and `stop4-390.png`.
