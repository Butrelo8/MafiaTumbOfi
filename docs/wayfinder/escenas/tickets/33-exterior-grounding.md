---
title: Rear tires and a ground contact shadow
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

The rear reads as floating: the rear wheels are cut out (scripts/vivo-cortar.mjs:68-70; estimated 12,775 missing pixels at rear B, 1440x900). Add simplified rear tires and a soft baked contact shadow under the truck. The phone roof paint going black is handled in ticket 29 round 2 (src/lib/vivoHorno.ts:183-190).

Cost: 6-10 h; D +0.06-0.14 MB streamed, P +0.025-0.065 MB, low risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- Rear B screenshots at 390 and 1440 show tires and ground contact.
- Phone entry under 3,000,000 bytes.
- visual: owner checks the truck sits on the road.

```sh
bun test && bun run build
```

### Follow-up (owner, 2026-12-18)

The previous `cc/chefskisbit` attempt was blocked after rebasing on `main`: `src/lib/vivoRuta.ts` still held the six-stop route, while ticket 32's four-stop rail lived on `cc/circudrone`. No camera code changed in that attempt. Its Sonnet check found the existing rear B pose passes at 1440 but crops the right tire and hides the left behind the plate at 390. The blocker is resolved on this branch, which includes ticket 32's rail.

Sonnet checks after the camera fix:

- Open `/escena/?f=0#placa` at 390×844 and 1440×900. Wait for `dataset.listo === '1'`, `__vivo.cargado === true`, destination resources ready, `settled === true`, and `actual === 3`.
- At 390×844, confirm both rear tires and the ground contact shadow are in frame and the Veracruz plate is readable. Save a capture.
- At 1440×900, confirm the stop 4 camera position, look-at and lens match the pre-fix values; compare with the existing 1440 verification to confirm desktop framing is unchanged.
- Confirm no page or console errors at either viewport.

## Resolution (2026-12-18)

For portrait viewports, stop 4 B now eases to a centered, farther-back pose: position `[1.72, -4.5, 1.5]`, look-at `[1.72, -2.0, 1.0]`, lens 28 mm. The renderer passes its aspect ratio into `evaluar`; landscape still uses the approved camera unchanged.

`bun test`: 116 passed. `bun run build`: passed. The phone entry weight remains unmeasured: `scripts/medir-peso.mjs` stopped at `execSync('npm root -g')` with `spawnSync /bin/sh EPERM` in this worktree. No Chromium captures were available.

Sonnet verifier must shoot `/escena/?f=0#placa` at **390×844** and **1440×900**, waiting for `dataset.listo === '1'`, `__vivo.cargado === true`, destination resources ready, `settled === true`, and `actual === 3`. Confirm both rear tires, ground contact shadow and readable Veracruz plate at 390; confirm the approved stop 4 pose remains unchanged at 1440; check for page/console errors. Run the phone entry weight measurement and confirm it stays below 3,000,000 bytes.

### Sonnet verification (2026-12-18, `cc/skibidibit`, SwiftShader, `?f=0#placa`)

Camera only: this branch has ticket 32's rail and the portrait stop-4 pose, not the tire and shadow geometry (that is `8a0cbdc` on `cc/chefskisbit`). No page error stopped either run.

```text
390x844   rear B camera [1.72,-4.5,1.5] (blender) look-at [1.72,-2,1.0] lens 28, horizontal fov 49.103: the rear is centred, the whole
          truck and the Veracruz plate (MT-420-VER) are readable; the bottom of the bumper is at y~490 of 844, so the road below
          is free for tires and a contact shadow. No tire and no shadow are drawn (cut out in vivo-cortar.mjs, not rebuilt here).
1440x900  camera, look-at, lens and horizontal fov 58.716 equal the 19-stills values (unchanged); plate readable, no tires drawn.
medir-peso phone entry  entry_bytes=1847968 (cap 3000000), pass
```

The geometry is now included on this branch; the remaining rear B visual check is listed in the resolution below.

### Resolution (rear B grounding, 2026-12-18)

Added procedural rear tires at the `rueda0` and `rueda1` transforms from `camion_extras.glb`, with simple rims and a radial-gradient contact shadow. They attach after the exterior cut; their `userData.solo` markers keep them out of static merging. The ticket 33 portrait pose remains `[1.72, -4.5, 1.5]`, look-at `[1.72, -2.0, 1.0]`, lens 28 mm; the landscape camera is unchanged. Vite's cache is under this worktree at `tmp/vite-cache`.

The verifier must run `scripts/probar-riel-scroll.mjs` against the built scene with `SOLO` unset, covering all six modes: `abierta`, `retenidos`, `fallos`, `horno`, `encuadre` and `jinetes`. Then inspect the `encuadre` captures `reposo-390-3.png` and `reposo-1440-3.png`: at **390×844** and **1440×900**, confirm both rear tires and the contact shadow are in frame, the Veracruz plate is readable, and the page and console have no errors. Chromium is unavailable in this worktree, so those browser and visual checks remain pending.
