---
title: Measure a baked stop in Mac WebKit and on iPhone
type: task
status: closed
assignee:
gate: owner
blocked_by: [22, 23]
closed_as: done
gist: Mac WebKit yes (entry 1,886,223 B, median 17 ms at 390); owner iPhone 2026-12-18: 'is good for now'; scroll hitches go to ticket 35
---

## Question

Measure the baked Stop 1 at iPhone dimensions in Mac WebKit, then on the owner's iPhone. Record frame rate and entry
bytes to validate the live 3D phone route and Life-OS decision #83. The iPhone run is an owner gate. See ticket 19,
step 3, and `docs/wayfinder/escenas/assets/19-estaciones-astra.md`.

Cost: no time estimate in the supplied drafts.

## Done-check

- Record Mac WebKit and iPhone frame rate and entry bytes; entry is ≤ 3,000,000 bytes per ticket 21.
- visual: owner confirms the baked stop's look on the iPhone.

## Resolution

Mac WebKit part only. The iPhone run and the owner's look check stay open (`gate: owner`), so this ticket stays open.

Verdict: from WebKit's side the live 3D phone route is OK. Entry is 1,886,223 B (limit 3,000,000) and the median frame at
390 is 17 ms (limit 33.3). This is macOS WebKit 26.6 on an Apple GPU, not iOS Safari.

Setup: Playwright WebKit 26.6, 390x844 at dpr 3 with `isMobile` and `hasTouch`, a new context per run (cold),
preview `https://thiccpc-wsl.tail82d42e.ts.net:4412/escena/` (dist of main `93b8fc8`). WebGL2 reports `Apple GPU`
(unmasked renderer). The page picked `__vivo.dpr` 1.25 and `telefono` true. Raw numbers, scripts and screenshots:
`docs/wayfinder/escenas/assets/28-webkit/` (`results.json` is the merged file).

```text
Entry at 390 (3 cold runs)         run 1       run 2       run 3
data-listo (ms)                    1,001       883         1,032
__vivo.ttff (ms)                   999         881         1,030
Entry bytes, transferSize          1,886,214   1,886,223   1,886,214
Entry bytes, encodedBodySize       1,879,314   1,879,323   1,879,314
Entry bytes, Playwright sizes()    2,005,442   2,005,451   2,005,419  (body + headers, 27 requests)
After-frame bytes, +20 s           8,341,037   8,341,046   8,341,046  (transferSize, 31 requests)

Rest, 20 s on stop 1 after cargado run 1   run 2   run 3
frames                             1,201       1,200   1,200
median / p95 (ms)                  17 / 18     17 / 18 17 / 18
max (ms)                           32          19      19
frames > 33.3 / 50 / 100 ms        0 / 0 / 0   0 / 0 / 0   0 / 0 / 0
__vivo.dpr / sondeo                1.25 / "mediana 17.0 ms" (probe did not downgrade)
calls / tris                       66 / 1,061,072

Stutter when the cast and KTX2 faces upload (page's own rAF recorder)
vivo:caras-upload call (ms)        1 / 0 / 0 (the call only queues the upload)
longest frame within 3 s after     70 / 73 / 72 ms
longest frame data-listo->cargado  100 / 85 / 85 ms

Scroll, 20 s, stops 1-2-3-4-3-2-1, first pass after a cold load (4 runs)
                                   run 1   run 2   run 3   run 4
median (ms)                        17      17      17      17
p95 (ms)                           18      19      18      18
longest frame (ms)                 348     41      84      41
frames > 50 ms / > 100 ms          4 / 3   0 / 0   1 / 0   0 / 0
Scroll, second pass (warm), runs 2-4: median 17, p95 18, longest 24 / 57 / 24 ms. Console errors during scroll: none.

Desktop reference, 1440x900 dpr 1, one cold run
data-listo / ttff (ms)             2,835 / 2,830
Entry transferSize                 1,889,943 B (after +20 s: 8,240,741 B)
Rest 20 s: median / p95 / max      17 / 22 / 393 ms; frames > 50 ms: 2 (the cast swap and exterior cut just after cargado)
```

Caveats:

- Frame times come from `requestAnimationFrame` timestamps, which WebKit reports in whole milliseconds, so the median 17 is
  vsync at about 59 Hz: WebKit ran at 60 Hz here. This says nothing about a 120 Hz ProMotion phone.
- `mouse.wheel` is not supported in Playwright's mobile WebKit. The scroll was `scrollTo` (instant) driven from `requestAnimationFrame`,
  20 s, one dwell per stop. It exercises the camera rail and the cut loads, not touch input handling.
- Scroll first-pass hitches are intermittent: run 1 had three frames over 100 ms (longest 348 ms), runs 2-4 had at most one over
  50 ms. The cause is not isolated. Run 1's file was overwritten; its numbers are copied from the console output (no frame list).
  Timing within runs 2-4 puts the one frame over 50 ms in run 3 at 134 ms into the pass (leg 1) and, warm, at 10.8 s (leg 4).
- Entry bytes: `transferSize` is non-zero for every resource here, so the page's own counter is a true wire size. The Playwright
  `sizes()` count is about 119 kB higher and lists 27 requests against 23 in resource timing; it also adds response headers (which of the two explains the gap: not verified).
- The phone fill rate is the open question. macOS GPUs are far faster than an iPhone's at dpr 3 x 1.25 (the page already
  renders at 1.25). Thermals after minutes of running, memory limits on iOS (8.3 MB transferred by +20 s, 1.06 M triangles at stop 1) can only be judged on the owner's iPhone.
- The one console error is a 404 on `/e` (the analytics beacon, which the static preview server does not serve). It
  is expected to answer on production (not verified).
- Images: `/escena/` has 9 `img`/`picture` elements (the `#respaldo` still and the per-stop stills). They were set to
  `visibility:hidden` before every screenshot, so the screenshots show only the live canvas and the page's own UI.

Mac WebKit yes (entry 1,886,223 B, median 17 ms at 390); owner iPhone 2026-12-18: 'is good for now'; scroll hitches go to ticket 35
