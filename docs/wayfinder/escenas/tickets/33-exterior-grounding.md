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
