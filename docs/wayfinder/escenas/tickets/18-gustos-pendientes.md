---
title: Open look picks, G63 paint and the rear-screen copy
type: grilling
status: closed
assignee:
gate:
blocked_by: []
closed_as: done
gist: >-
  G63 paint silver; stop-5 rear-screen copy dropped (four stops); spare-wheel cover silver. Owner 2026-12-22.
---

## Question

Two look picks are still unanswered:
- **G63 paint.** It is the model's own dark navy metallic with a white leather interior; "Ask if the owner wants black"
  (`docs/handoffs/2026-11-20-g63-nuevo-rack.md`).
- **The stop-5 rear-screen copy,** v1, v2 or v3. It is "not answered yet" in
  `~/projects/mothership/docs/queue/2026-11-18-mto-p1-owner-answers.md`, and the options are in
  `docs/handoffs/2026-11-18-p1-fase1.md`.

## Options

- Paint: keep the navy.
- Paint: black.
- Rear-screen copy: v1, v2 or v3, picked from the P1 stills.

## Done-check

The paint pick and the spare-wheel cover pick are recorded in the Resolution. The stop-5 rear-screen copy is dropped, because the rail has four stops. No open question remains.

## Resolution (paint only; 2026-12-22)

- The owner picked silver for the G63 body. Source paint is linear `(0.33, 0.34, 0.35)`, metallic `0.55`, roughness `0.22`.
- Rebuilt the shipped `escena.glb` and the affected `parada-cabina.glb` / `parada-carroceria.glb` cuts, plus all nine dependent cabin and exterior bake payloads. The full `vivo-g63.sh` rebuild could not run because its `blender/assets/carga-nueva/*.glb` source files are absent. To preserve the current shipped geometry, only the paint material in the existing GLB was changed, then the repo's `scripts/vivo-cortar.mjs` and bake/pack pipeline were run. Five baked mesh vertex orders match the previous data; unrelated material factors are unchanged.
- GLB sizes: `escena.glb` 1,706,548 → 1,706,504 B; `parada-cabina.glb` 805,012 → 804,964 B; `parada-carroceria.glb` 665,696 → 665,652 B.
- Bake payload sizes: `cabina-horno-d/p/reparto-p` 75,043 / 59,521 / 119,214 B; `exterior-horno-d/p` 26,585 / 24,049 B; `exterior-calido-d/p` 12,837 / 11,679 B; `exterior-oclu-d/p` 12,620 / 11,091 B.
- The live truck reads silver across its four camera stops; screenshots cover stops 2 and 4 at 390 px and 1440 px in `docs/wayfinder/escenas/assets/18-silver/`. The ticket-38 rear fallback stills remain navy; they were not redone because ticket 38 already schedules that work after ticket 19.
- Entry weight: 2,333,913 → 2,369,111 B, under the 3,000,000 B limit.
- Done-check: `bun test` 136/136 passed; `npm run build` passed; `node scripts/probar-r3.mjs http://127.0.0.1:4173/escena/` printed `ALL PASS`.
- The stop-5 rear-screen copy (v1/v2/v3) remains unanswered and open.
- Owner confirmed on 2026-12-22 that silver stays. The white (E) paint from Design Studio round `mto-18-paint-r1` does not change the pick.
- 2026-12-22: the stop-5 rear-screen copy (v1/v2/v3) is dropped. The rail now has four stops, so there is no stop 5.
- 2026-12-22: the spare-wheel cover stays silver, like the body.
