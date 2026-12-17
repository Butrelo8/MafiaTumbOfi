---
title: Fit the Tripo consoles into the G63
type: task
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist:
---

## Question

Check the mounted G63 before editing: `blender/vivo_g63_montar.py` says the Tripo console and roof pod are not carried,
while Kimi's draft treats them as present. If either is missing, fit `tripo_consola` and `u_consola_techo` from
`2f0c202`, replacing overlapping trim, and save the updated mount. See `docs/wayfinder/escenas/assets/19-estaciones-astra.md`,
`docs/wayfinder/escenas/assets/19-estaciones-kimi.md`, and `blender/vivo_g63_montar.py`.

Cost: no time estimate in the supplied drafts.

## Done-check

- The mounted G63 `.blend` object list shows both consoles, or records the existing equivalent objects.
- visual: owner confirms the consoles clear the seats and read from the planned camera.
