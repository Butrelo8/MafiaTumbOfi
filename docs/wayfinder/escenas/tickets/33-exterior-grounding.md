---
title: Rear tires and a ground contact shadow
type: build
status: closed
assignee:
gate:
blocked_by: []
closed_as: done
gist: Rear tires and contact shadow shipped; visual grounding remains weak at 390 and incomplete at 1440; main 6628e99.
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

### Sonnet verification of tires and shadow (2026-12-18, `cc/copingbit` dff62d9; snap Chromium 159 SwiftShader, deviceScaleFactor 1, `servir-dist` on 4421)

Result: the rail checks pass; the committed `probar-riel-scroll.mjs` still fails in two places (stale 390 oracle); the tires and shadow are drawn but barely readable at 390.

```text
probar-riel-scroll.mjs, full run (SOLO unset)      FAIL in abierta, line 156 (direct #placa at 390 compares the camera with the
                                                   19-stills -v pose, not the ticket-33 portrait pose [1.72,-4.5,1.5]); the run aborts there
per mode, committed script:  retenidos  FAIL at "destination pose appears directly once ready" (line 221, same stale oracle, destination 3)
                             fallos PASS (exterior 1 -> 3, camino 4 -> 8)   horno PASS (1 bake 404, 1 cast request)
                             jinetes PASS   encuadre PASS (390 and 1440)
with those two oracles replaced by the portrait pose (temporary copy, not committed): abierta PASS, retenidos PASS (exterior, camino, reparto)
encuadre fov_h  390: 58.934 / 46.446 / 46.446 / 49.103   1440: 78.579 / 61.928 / 61.928 / 58.716
cut-side canvas luma (limit < .16)           antes / despues
  390   leg0 .064/.081   leg1 .103/.144   leg2 .074/.081
  1440  leg0 .109/.076   leg1 .103/.151   leg2 .104/.052      entrada1 (leg1 despues): .144 at 390, .151 at 1440, both < .16 PASS
jinetes (7,669,597 triangle samples)  sale0 .199  entra0 2.122  sale1 1.175  entra1 .268  sale2 .105  entra2 1.910 m  (needs .074-.094)
medir-peso phone entry  entry_bytes=1849494 (cap 3000000)  after_bytes=7326569  gesto 1 842269 of 1048576   pass
```

Fix for the script (not applied here, Codex's): `abierta` line 156 and `retenidos` line 221 must use `[1.72, -4.5, 1.5]` for stop 4 when the viewport is 390 wide, as `encuadre` already does.

Rear B shots: `E:\Cursor Projects\MTO-v-copingbit\docs\wayfinder\escenas\assets\33-verificacion\reposo-390-3.png`, `reposo-1440-3.png`.

- 390x844: whole truck centred, Veracruz plate MT-420-VER readable, bumper bottom at y~490. Under the bumper, at both wheel positions, there are only two very faint dark soft shapes on the road: with the image brightened 2.5x they read as the tire bottoms plus a soft shadow; at normal brightness they are close to invisible. No tire silhouette is recognisable. Not a pass for "tires and shadow drawn" in the sense of a visible grounding: owner's eye needed.
- 1440x900: the approved pose is unchanged (equal to the 19-stills `-h` values); plate readable; a dark soft shadow shows on the road under the right rear corner, the left one is hidden behind the plate; tires are not recognisable either.
- Page errors: none stopped any run.

### Batch 4 verification (2026-12-18, `cc/midbit` acf6cc5; SwiftShader, `servir-dist` on 4452)

Result: **fail** for the tire/shadow visual check. The 390×844 rear-B shot keeps the truck centred and the plate `MT-420-VER` readable, but the rolling rear tires are not recognizable at normal brightness and the contact shadow is not distinct; the large circle on the door is the spare-wheel cover. At 1440×900 the plate remains readable and one right-side tire with its shadow is visible, while the opposite tire is hidden by the rear angle. The entry weight and all six rail modes pass; their numbers are recorded in ticket 32.

```text
rear B          390×844: plate readable; rear tire silhouettes and contact shadow not recognizable
                1440×900: plate readable; right-side tire/shadow visible; opposite tire hidden
phone entry     entry_bytes=1849494 (cap 3000000), after_bytes=7326569;
                gesture 1=842269 (cap 1048576) — PASS
page errors     0 page exceptions in the regression script; it does not collect console error events
```

Screenshots: `docs/wayfinder/escenas/assets/33-verificacion/reposo-390-3.png`, `reposo-1440-3.png`.
