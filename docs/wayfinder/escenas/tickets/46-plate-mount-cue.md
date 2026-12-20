---
title: Mount the plate and put the WhatsApp cue beside it
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

At stop 4 the plate hangs like a bright white sheet. Fit a shallow dark backing to the bumper shoulders, set the face just proud and tint the white slightly (4A). Put "WhatsApp · Toca la placa" next to the plate on phones and a short "Escribir por WhatsApp" label on desktop (4B). Keep ticket 15's tap, `/wa`, `wa_click` and sound rules. Full finding, costs, files and API checks: `assets/40-mejoras-astra-r2.md` §4 (4A, 4B); screenshots `assets/40-astra-r2-shots/`.

## Done-check

- `bun test && bun run build`; phone entry under 3,000,000 bytes (`scripts/medir-peso.mjs`).
- Before/after screenshots of the stop at 390 and 1440 in `assets/46-plate/`.
- visual: owner checks it live.
