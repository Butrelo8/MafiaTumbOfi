# laggingdrone: MTO glass, wheels, banner (2026-12-22, ~20:22 CST)

**Completed by frfrdrone (2026-12-22 ~21:50):** the open items below are done: `2d7c019` (still position), `c7bca91` (stills), `95df7df` (ticket + this file). R3 passed at 390 and full on the Windows GPU.

Spec (read first): `/home/black/projects/mothership/docs/queue/2026-12-22-mto-glass-wheels-banner.md`
Worktree `/mnt/e/Cursor Projects/MTO-laggingdrone`, branch `cc/laggingdrone`. Never merge to main, never push.

## Done and committed
- `7be26fd` glass + banner (spec points 1, 2), `4cca72c` wheels (point 3), `183766f` merge of `cc/saltybit` at `f260019`.
- At that point before the merge: `bun test` 142 pass, `bun run build` ok. Not rerun since the merge (the build was, ok).
- Point 4 (console): judged to hold up with look A, left unchanged. Desktop has gloss; phone bake has none. Compared against one Commons photo of a pre-2018 G-Class (materials only).

## Numbers (before → after)
- Phone entry: 2,483,027 → 2,484,142 B (limit 3,000,000).
- Frame time median, Windows GPU, vsync off (`E:\tmp\mto-lag\fps.mjs`, 3 rounds): 1440 stop2 3.10 → 3.30 ms, stop1 2.40 → 2.50; 390 CPU x4 stop2 18.0 → 12.1, stop1 9.2 → 4.5 (390 is noisy, p95 ~40 ms on both). Draw calls stop2 124 → 131 (desktop).
- Wheels measured live: each of the four turned −0.288 rad for 0.1152 m of road (= d/0.4), forward.

## Uncommitted now
- `docs/wayfinder/escenas/tickets/44-windshield-silhouettes.md`: "Superseded" note (done).
- `scripts/probar-stop1-flash.mjs`: added the placeholder position check (≤4 px at 390x700, 390x844, 1440x900, 1440x700). Syntax-checked only, never run.
- `public/prototipo/r3-*.webp`: **retake incomplete**. The job failed with exit 143: my own `timeout 590` killed it (SwiftShader is slow). 4 files differ (`r3-1-h`, `r3-1-v`, `r3-2-v`, `r3-4-v`); at least part of the desktop set was not retaken. Run it again with no `timeout` wrapper, `run_in_background: true`.
- This handoff.

## Next steps, in order
1. Stills: `bun run build`, serve `dist` on your own port (the old session's servers are stopped) and run `node scripts/capturar-r3.mjs http://127.0.0.1:<port>` once, all eight. Check them by eye.
   Watch `r3-1-*`: the script shoots stop 1 as soon as the canvas fades in, maybe before the release screen (`pantalla-release`) arrives and shifts the camera down. If so, make it wait for that object. (`?sinpantalla` is read nowhere in `src/`.)
2. Position fix (request from the `smolship` session, below): run the flash check first and see it fail (~72 px at 390x700), then add `object-position: top` to `#respaldo img` in `src/pages/escena.astro`, rebuild, run again. `#respaldo` only holds the stop 1 still; stops 2-4 have no placeholder, say so.
3. `bun test`, `bun run build`.
4. R3 once each on an otherwise idle machine: `R3_WIDTH=390 node scripts/probar-r3.mjs http://127.0.0.1:<port>/escena/`, then without `R3_WIDTH`. They timed out on `cc/saltybit` (240 s to first frame); report as it comes out.
5. Recapture finals and save old/new pairs of stops 1 and 2 at 390x844 and 1440x900 into `~/cc-out/mto-iphone-2026-12-22/` (not yet there). Old shots: `E:\tmp\mto-lag\shots\old-stop*.png`. New: `node.exe shot.mjs http://127.0.0.1:<port> 'E:\tmp\mto-lag\shots' new 0,1 390,1440` from `/mnt/e/tmp/mto-lag`. Clip is already there: `ruedas-parada2.mp4` (217 KB).
6. Commit (stills, test + CSS fix, ticket + handoff), then the report (10 lines max, as the spec says) and `/home/black/.cache/cc-deck/reports/all/laggingdrone-1797987595.md`: summary ≤3 lines + paths, `paths:` line, `model: sonnet effort: high`, last line `verdict: ...`.
7. Reply to `smolship` (SendMessage `uds:/run/user/1001/cc-socks/2715015.sock`) with the results; it was told the plan.

## The smolship request (20:05)
Merge `f260019` and retake the stills (done / in progress); fix the 390x700 offset where the placeholder sits ~72 px above the first 3D frame (`docs/wayfinder/escenas/assets/48-stop1-luz/final/still-to-scene.png`) and add it to the flash check; run R3 phone + full once. Owner's rule relayed there: "quality before speed on renders".

## Weakest things left (for the report)
Rim is dim at night, so turning reads softly; the rear-row middle rider is a bit hot; no gloss on the phone console. A real iPhone is unverified.
Also changed, not asked: removed the old truck's dash pennant (`vest_banderin`), which floated outside the windshield over the banner.

## gotchas:
- `scripts/servir-dist.mjs` caches brotli in memory: after a rebuild it serves old HTML that asks for deleted `_astro` files (page never loads, no error) -> restart it, or use a copy without the cache.
- Screenshots on the real GPU: `node.exe` + playwright-core at `E:\tmp\pw-vivo` reaches the WSL server on 127.0.0.1; seconds instead of minutes on SwiftShader.
- 7-spoke rim at 46°/frame (19.2 m/s, r 0.4) reads as slowly turning backwards with correct maths -> faint non-repeating blur arcs over the rim (`src/lib/vivoRuedas.ts`).
- Draco GLB geometry can be decoded in `bun test` with `public/vivo/draco/draco_decoder.js` via `new Function('module','exports','require','__dirname', src)`.

## Suggested skills
`cloudflare:web-perf` not needed. None required; `merge-drone-worktree` is the owner's side, not yours.
