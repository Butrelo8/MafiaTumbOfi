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
