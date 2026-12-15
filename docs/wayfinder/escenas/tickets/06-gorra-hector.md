---
title: Land Héctor's D cap (cc/clowndrone) and check it against the roof
type: build
status: open
assignee:
gate:
blocked_by: [04]
closed_as:
gist: cap sources lost (hector_D_decal.fbx and the decals exist nowhere); branch merged but the cap is not in the live cast; owner picks rebuild or drop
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

**Not done: the cap sources are lost.** `cc/clowndrone` 18db209 is merged into `cc/npcdrone` (`git merge-base --is-ancestor 18db209 HEAD` passes: `blender/vivo_gorra.py`, the +2 single-sided decals, the `vivo_secciones_exportar.py` calls), but the band-photo files it needs (`hector_D_decal.fbx`, `decals/{tex,nrm}/{dmark,atom}*.png`, made in `~/cc-out/mto-cast-gorras` by saltydrone) no longer exist: not in `blender/assets/reparto-v5/hector/gorra_d/` (that folder is not in any worktree), not in `~/cc-out`, not in `E:\tmp`, not found by a whole-disk search, and not on the Mac (mothership checked). Without them `vivo_gorra.poner()` prints "Héctor keeps the old cap" and the seated-cast bake is what ticket 04 shipped. The only cap-baked cast left is `E:\tmp\mto-hector-d\crudo2` (old 07:15 pose, before the seats were lowered), which is no use over ticket 04's cast.
Because of that, the live preview carries ticket 05's net and ticket 04's seated cast **without the D cap**, and the three done-checks are open:
- the dome in `asiento_der_lado` and the stop-4 Héctor shot, 100 % crop and headliner distance: not measured (ticket 04 measured Héctor's head against the roof at 0 vertices with the headliner raised, but with the old cap geometry);
- draw calls +2 at most and the `reparto.glb` size with the cap: not measured; `reparto.glb` is 3,388,136 B (no cap) as in ticket 04, clowndrone measured +143,084 B and +2 draw calls on the old pose;
- the page logs 0 errors without the cap (16 views, ticket 05).

**Owner to pick: rebuild the cap (new art from the band photos, then `vivo_gorra.py` on the seated cast) or drop the D.** `scripts/vivo-g63.sh` `OLD` default now points at the seated, cap-less bake (`E:\tmp\mto-npcdrone-04\crudo-reparto2`) instead of `mto-hector-d/crudo2`, which would put the old pose back. The cap's other finding stands: at Héctor's own seat camera the cap is not on screen (the window frame cuts his head).
