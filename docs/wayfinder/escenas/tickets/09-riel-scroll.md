---
title: Scroll drives the ride, the camera rail between the six stops
type: build
status: closed
assignee:
gate:
blocked_by: [01]
closed_as: dropped
gist: superseded by ticket 19's four-stop redesign
---

## Question

Today, section buttons move the camera between the six stops, and scroll does nothing (`src/scripts/vivoSecciones.ts`,
header).

Plan v2 §1 asks for one camera rail driven by native scroll: section anchors, then progress, then damping, then the
position and look-at curves, with a field of view per segment. The world keeps streaming whether or not the visitor
scrolls.
- The scene-to-scene moves are the "Move to the next scene" column of plan v2 §1.
- The v3 move (`blender/transicion.py` `CAMINO`) is the first segment.
- The highway-sign gantries carry the section titles, and each one is also the section's DOM `h2`.

Page-first rule: the rail starts after first paint, and the page scrolls normally before it starts. Under
`prefers-reduced-motion` there is no rail: each scene shows its still over normal sections.

## Done-check

- A screen recording at 1440 of a scroll from scene 1 to scene 6, plus stills at each anchor.
- Keyboard (Tab and the arrow keys), a "saltar escena" link at each section start, and history and anchors all work.
- Reduced motion is checked.
- LCP and TTFF are no worse than ticket 01's "after" numbers, with the same script.

```sh
bun test && bun run build
```

## Resolution (work in progress)

The preview now has six native section anchors, skip links and reduced-motion stills. Scroll drives a damped camera rail; the first
segment uses the v3 control points. The later positions and gantry timing still need visual review against plan v2, and the former
member-shot controls are not yet restored. Status remains open.

Owner 2026-12-17: the band-member camera buttons are dropped, not restored.

The ticket 01 snap Chromium could not run in this sandbox (snap cannot track the application process). An exploratory run of the
same script against `/escena/` in Playwright Chromium, on the preceding build and while a capture was running, gave these medians;
they are not comparable to ticket 01 and do not establish the performance requirement:

| | LCP | TTFF |
|---|---:|---:|
| Ticket 01 after (snap Chromium, `/`) | 232 ms | 7705 ms |
| Exploratory (Playwright Chromium, `/escena/`) | 344 ms | 11414 ms |

Evidence: `revisar/mto-09-rail/lcp.json` and `revisar/mto-09-rail/reducido.png`. The attempted 1440 recording stalled during
capture; there are no six anchor stills or usable recording. Camera compositions and gantry timing remain unverified. Reduced motion was checked for six sections, the visible still and hidden canvas. Tests and build pass; tracked
`public/vivo/` matches main.


### DOM and rail check

The document scrolls on the window, and the fourth section no longer shares an ID with the old band navigation. The six DOM
headings match the existing sign atlas, including “Dónde andamos”; each section has a skip link. The last skip reaches `#fin`.
Navigation buttons retain focus on arrow keys, while section links focus their destinations.

```sh
bun run build
node scripts/servir-dist.mjs dist 4619
PW=/mnt/e/tmp/pw-vivo/node_modules/playwright-core node scripts/probar-riel-scroll.mjs http://127.0.0.1:4619/escena/ /home/black/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome
bun test
git diff --quiet main -- public/vivo/
```

The Playwright check holds `escena.glb` and verifies first paint, scroll, skip links, focus and history before releasing it; after
loading, it checks Tab, arrows, direct anchors, back/forward and the rail's scroll target and damped progress. It uses software
rendering and does not judge pixels. Reduced motion was checked as above.

**For the mothership's GPU capture:** record a 1440 scroll from scene 1 through 6 and take a still at each anchor; check the
camera compositions, the v3 move, and sign visibility/timing against plan v2. The ticket 01 snap-Chromium LCP/TTFF comparison
also remains outstanding: the exploratory figures above are not comparable. The former member-shot controls remain hidden;
the owner needs to decide their treatment alongside the scene-4 rail. Keep status open for review.

superseded by ticket 19's four-stop redesign
