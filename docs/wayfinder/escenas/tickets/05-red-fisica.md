---
title: Land the roof net settled by physics (cc/youdrone) and rebuild
type: build
status: closed
assignee:
gate:
blocked_by: []
closed_as: done
gist: roof net by physics built end to end and on the vivo preview (medir all zero, 0.070 mm per 10 steps, camion_extras +13.8 KB, draw calls unchanged); merge to main waits for the owner's OK
---

## Question

Bring `cc/youdrone` ce1510d onto `main`. It already holds `cc/copingdrone` 7b0db15. Its position-based rope solver
`_relajar` in `blender/g63_carga.py` replaces Blender cloth and becomes the default net; `analitica` stays as the
fallback.

The handoff (`docs/handoffs/2026-11-20-red-fisica-youdrone.md` on that branch) left two things not verified:
- the net was never run end to end through `blender/g63_rack.py`, because the prepared pieces in
  `blender/assets/carga-nueva/*.glb` were missing from that checkout;
- nothing was rebuilt into `public/vivo/`.

If ticket 04 runs first, rebuild once with both changes. `scripts/vivo-g63.sh` is touched by 04, 05 and 06.

## Done-check

- Run `g63_rack.py` end to end and record its `medir` table: mean move 0.1 mm per 10 steps or less, 0 pieces inside,
  `alien_red_encima` 0, `correa_dentro_alien` 0.
- The net's triangle count (`G63 RACK red tris`) and the `camion_extras.glb` size, before and after.
- TTFF at 390 on Fast 4G, no slower than the baseline. Stills of the stops that show the roof at 1440 and 390.

```sh
bun test && bun run build
git merge-base --is-ancestor ce1510d HEAD
```

## Resolution

`cc/youdrone` ce1510d (with `cc/copingdrone` 7b0db15) is merged into `cc/npcdrone` (`git merge-base --is-ancestor ce1510d HEAD` passes); the roof net is now settled by the position-based rope solver `_relajar`, `analitica` stays the fallback (`ANALITICA=1 scripts/vivo-g63.sh`). The work is on that branch and **not on `main`: the merge waits for the owner's OK**. Preview (alias `vivo`, built with ticket 04's seated cast and ticket 06 not included, see its Resolution): `https://vivo-mafiatumbada.bube-ncio8.workers.dev/escena` (version d8010875). Work files: `E:\tmp\mto-npcdrone-05-06\`.

`g63_rack.py` ran end to end inside the whole `scripts/vivo-g63.sh` chain (step 1 reused ticket 04's `g63-listo.blend`; the git-ignored `blender/assets/carga-nueva/*.glb` were regenerated with `carga_texturas.py`, `carga_atlas.py`, `carga_preparar.py`). Its `medir` table and solver log (`E:\tmp\mto-npcdrone-05-06\vivo\2-rack.log`):
```
SIM red 29x45 vertices, 6 hooks, 1031 steps, mean move in the last 10 0.070 mm (cap 0.1 mm), largest 4.101 mm
SIM correa y -0.300: 114 steps, 0.015 mm      SIM correa y 0.475: 157 steps, 0.023 mm
cuerda_dentro 0 for all seven pieces   alien_red_encima 0   correa_dentro_alien 0   cruces {}
alien_hueco_min 60.5 mm (was 16.7)     correa_a_alien_tocan 18 (was 45)      correa_a_alien_min 7.2 mm (was 5.9)
```
Triangles and sizes, before (the analytic net, ticket 04's build) -> after:
```
G63 RACK red tris        9,912 -> 9,852      correas tris 2,344 -> 872
camion_extras.glb    1,154,640 -> 1,168,456 B  (+13,816)    escena.glb and reparto.glb byte-identical (1,706,548 / 3,388,136)
```
TTFF is `scripts/medir-vivo.mjs` (`SOLO_TTFF=1`, Fast 4G, 390), five interleaved runs, the same session, before = version a69df6e1 (ticket 04's preview), after = d8010875, two rounds (the second with the order swapped):
```
round 1  before 4558 4646 4647 4659 4639  median 4646   after 4900 4748 4658 4744 4678  median 4744   (+98 ms)
round 2  before 4611 4834 4630 4519 4606  median 4611   after 4656 4749 4668 4573 4625  median 4656   (+45 ms)
bytes before 9,095,1xx, after 9,108,97x (+13.8 KB)
```
Not "no slower than the baseline" to the letter: the median is 45-98 ms higher in both rounds, inside the run-to-run spread (about 300 ms) but in the same direction twice. The first-frame file `escena.glb` is byte-identical, only `camion_extras.glb` (which arrives after the first frame) changed, so I could not tie the difference to the net. Both builds are over the 4 s cap, as in ticket 04.

Stills at 1440 and 390 (`E:\tmp\mto-npcdrone-05-06\tomas-antes\` and `tomas-despues\`), `revisar.sh --ref` (cameras did not move), 0 page errors, draw calls identical in all 16 views (e.g. `techo_carga` 82 / 86, `tras34` 87 / 86, `390-parada2` 93 as before):
```
view                    changed regions   color dE  sharpness  banding  result
1440 techo_carga        1, 3.88 %         0.00      0.85 x     0.3 %    pass
390  techo_carga        2, 2.15 %         0.01      0.86 x     0.0 %    pass
1440 techo_carga_frente 3, 2.92 %         0.03      1.01 x     1.7 %    pass
390  techo_carga_frente 3, 1.56 %         0.02      1.03 x     0.0 %    pass
1440 tras34             2, 0.60 %         0.00      0.91 x     1.2 %    pass
390  tras34             1, 0.31 %         0.01      0.87 x     0.1 %    pass
parada1 (1440 / 390)    0 regions         0.00      1.00 x     0.2 / 0.1 %  pass   (the roof is not in frame)
```
What changed is the net itself: the old one stood off the load as a stiff lattice; the new one lies on the pieces, with its edge ropes hanging on the bars (looked at in `1440-techo_carga.png`, before and after). The straps do not show orange in Workbench; here they do.

Not verified: the net and the straps from the owner's own placement file (`colocar-g63-carga.blend`), the mochila raised 20 cm case (youdrone's table: `alien_red_encima` 2, a layout conflict), and the net on a phone.
