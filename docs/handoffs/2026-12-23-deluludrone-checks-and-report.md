# Handoff: MTO /escena, final checks and report (deluludrone, 2026-12-23 21:27)

Worktree `/mnt/e/Cursor Projects/MTO-downbaddrone`, branch `cc/downbaddrone`, HEAD `1bfe8d7`. **No merge to `main`, no push.**
Spec: `/home/black/projects/mothership/docs/queue/2026-12-23-mto-join-and-details.md`.
Earlier handoff (branch joins, manager fix): `2026-12-23-downbaddrone-join-and-details.md`. Its report path and runKey are replaced by the ones below.

## Reporting (from the launch prompt)

- `smolship` waits. Write `/home/black/.cache/cc-deck/reports/all/deluludrone-1798078670.md`: summary of at most 3 lines
  plus paths to longer output, a `paths: /abs/one; /abs/two` line, then `model: sonnet effort: high`, last line
  `verdict: fine|redo|wrong-model`. Then SendMessage one line to exactly `smolship` (if it is not in ListAgents, stop without messaging).
- The spec also wants 8 lines max: what changed per item, check numbers, sheet and build paths, what is still weak
  (put that in a second file listed under `paths:`).
- Decision outside the task: ask `smolship` and wait. Owner-only question: numbered options plus `cc-deck needs-you "<what>"`.
  Todos: `runKey "deluludrone-1798078670"`. Subagents read-only, at most 3. No `cc-deck spawn`. Ports 4511, 8797, 4551 stay alone.

## Done

- Commits `d30edfa` (V6), `b6b919b` (V5, V7, V8), `1bfe8d7` (white paint: linear 0.80/0.80/0.78, metallic 0.1, roughness 0.3).
- Sheet, every section looked at: `/home/black/cc-out/mto-joined-sheet-2026-12-23/before-after.png`.
- Ticket 18, its line in `map.md`, and `assets/18-white/` replacing `18-silver/`: written, **uncommitted** (the removals are staged).

## Exact next step

1. **Fallback stills: retaken** from the v6 build (capture exited 0 at about 21:45, all eight `public/prototipo/r3-*.webp`
   rewritten, uncommitted). Not looked at yet: check the eight (white truck, nothing broken).
2. Rebuild: `bunx astro build --outDir tmp/join/v7` with `run_in_background` (10+ min).
3. On v7: `bun test`; `scripts/probar-stop1-flash.mjs` once, background, no limit (want 0-4 px; read its argv first, V5 moved the
   stop 1 copy up about 8 px); `bash /mnt/e/tmp/mto-join/r3gpu.sh && node.exe r3gpu.mjs http://127.0.0.1:<port>/escena/ 'E:\tmp\mto-join\r3-out'`
   from `/mnt/e/tmp/mto-join`; `node scripts/medir-peso.mjs <url>` (entry at most 3,000,000 B; silver was 2,369,111).
4. Copy that exact build to `/home/black/cc-out/mto-preview-joined` (did not exist at 21:26).
5. Add the check numbers and entry weight to ticket 18's 2026-12-23 section; commit stills + ticket + map + assets
   (read `~/.claude/guides/commits.md`; attribution lines as in earlier commits). Call `advisor`, then report.

## Numbers so far (build v6, same code as HEAD)

```
bun test               161 pass, 0 fail
probar-r3 (GPU)        ALL PASS
draw calls, stops 1-4  unfixed: phone 88 123 115 126, desktop 97 123 110 131
                       now:     phone 99 122 130 131, desktop 109 127 120 137
sign fade              worst one-frame alpha change on an on-screen sign: 0.04 (stops 2-4, phone and desktop)
V5                     copy opacity 0 mid-travel, also after a tapped link; 1 with keyboard focus
V7                     tap on the plate reached the WhatsApp link once (390x844 and 375x667)
paint                  no blown highlights (at most 0.05 % of a frame); body patch at stop 4 phone, luma 96 silver -> 139 white
```

## For the report: changes and weak points

- Rule changed: on phones the Redes panel now starts under the arch sign as one row (was to its right); `probar-r3.mjs` updated.
- The spare-wheel cover is white with the body.
- V8: new `src/lib/vivoSenales.ts` (+ test). The sign models export some lettering at their origin, lying flat on the road;
  it is kept out of the fading groups and left as it was.
- Weak: manager's brim still a shade lighter than the approved image; ground under the truck is a soft light pool with no road
  texture; bushes darker but still flat shapes on the black road; inflatable smooth-shaded but its mesh is lumpy; bounce light
  from the old silver not re-baked; Mac WebKit not run (mothership's).
- A server started with `&` by mistake may still listen on 4561 (serves `tmp/join/v3`); `kill` is denied here. Mention it.
- `tsc` is no check here: no types for `three`, 157 errors across the project.

## gotchas (copy into the report)

- gotchas: a white repaint with the silver's metallic 0.55 read as brighter silver at night -> metallic 0.1, roughness 0.3
- gotchas: `section a` with Astro scoping (0,2,2) beat `.salto` (0,2,0) -> override as `section .salto`
- gotchas: a screen bounding box of a box straddling the camera covers everything -> distance from the convex hull after a near-plane cut
- gotchas: GLB text objects without a node translation sit at the model origin and blow up its Box3 -> keep flat meshes out of the group
- gotchas: `bunx astro check` without @astrojs/check hangs on a prompt

## Tools

`/mnt/e/tmp/mto-join/`: `paradas.mjs <base> <prefix> p,d,s 1` (stops + plate tap + mid-travel), `foco.mjs <base>` (V5 focus, draw
calls), `senales.mjs <base>` (sign fade), `v8.mjs` (same road position), `r3gpu.sh`. Run with `node.exe`.
Sheet script: `/tmp/claude-1001/s/572637256190/scratchpad/hoja.py` (only if the sheet needs a redo).

## Open questions

None for the owner.

## Suggested skills

`advisor` before declaring done.
