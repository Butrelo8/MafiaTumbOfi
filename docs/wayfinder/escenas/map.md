---
title: MTO scene site, the truck that never parks
kind: site
status: open
project: mto
---

# MTO scene site, the truck that never parks

## Destination

The six-scene site (1 Cabina, 2 Caja, 3 Pantalla, 4 Costado, 5 Gira, 6 Placa) is live on `main`, which is production.
Production auto-deploys on push. The site has to meet plan v2 (`docs/design/escenas-plan.md`):
- The truck drives the whole time, and scroll is the ride.
- Every in-scene control has a DOM twin.
- Desktop and phone each get the delivery the owner picked.
- The site keeps the **page-first rule** below.

The map is reached when every scene's props work on desktop and on a phone, the licences are clear, and LCP on a
phone-like run passes ticket 01's measurement.

## Notes

**Sources.** Read these first:
- Vision and owner picks: `~/projects/mothership/docs/queue/2026-11-12-mto-scene-site-vision.md`.
- Plan v2, with the scene table, props, phone and weight budgets: `docs/design/escenas-plan.md`.
- The older brief: `docs/brief-camion.md`.
- The lane rules for Blender work: `docs/lanes.md`.
- Handoffs: `docs/handoffs/`.

- Upgrade route (owner 2026-12-17): phones live 3D, baked, ≤ 3 MB; ideas from Astra/Kimi drafts in assets/19-*

**Owner rule, page first (owner, 2026-11-23 06:16).** This rule applies to every ticket in this map.

The problem today: the live apertura intro covers the page for about 13 s, a 10 s video plus the 2.4 s minimum. The
field LCP p75 on phones is 22 s.

From now on:
- **Content shows first.** The h1, the nav and the section text are readable and scrollable at first paint.
- **The intro is a header or background.** It plays there and never blocks reading or scrolling. No overlay, and no
  `inert` nav while it plays.
- **Heavy assets load after first paint.** three.js, the GLBs and every video load only after it.
- **Keep the look.** The rule changes the order things load in, not how they look.
- **Measure LCP before and after** with the same run, as ticket 01 describes.

**Done so far.** Each item below is on `main`; each hash was checked with `git merge-base --is-ancestor <hash> main`.
- Plan v2 and the storyboard: `docs/design/escenas-plan.md`, `docs/design/escenas/storyboard/`.
- The Tripo v5 cast in the scenes, with the prototype route and loop re-rendered (`public/prototipo/ruta.mp4`,
  `bucle.mp4`): da918f3. Results are in `docs/tripo-v5-escenas.md`.
- The home `/` is now the live three.js scene, with six stop cameras that the section buttons move between, the screen
  truck playing a video, and the cast idling. The opening is the "MTO" writing plus the apertura clip (12 s, d92fb8a),
  which is still the grey Workbench previz. The old video home is at `/anterior-home/`. Handoff:
  `docs/handoffs/2026-11-19-home-live.md`.
- Cab cleanup and lights as objects (d913030); the Tripo console and roof console (2f0c202).
- The new G63 replaces the 6×6, with its roof rack, load and net: b4331ab, a43f397, ca217c9.
- Wheels and rack load after the first frame, and Draco is applied (e9b4dd0).
- Hand IK controls (232e8c1).
- The new roof load is rebuilt (baa51ac, 9715ea7).
- Site events `/e`: visits, clicks and source go to Analytics Engine `mto_events` (77a9248, c8a0062, 5ddebf6).
- The MTO gotchas were copied from visual-lab (9a8ce11). `cc/goblindrone` 4a7b5e9 is the same patch (`git cherry`
  marks it `-`), so it is not separate work.

**Not merged.** Three drone tips sit on `cc/` branches, all based on 9715ea7. Each one is a ticket below:

| Branch | Tip | Includes | Ticket | Handoff |
|---|---|---|---|---|
| `cc/deaddrone` (seated cast, seats lowered) | 27afeee | `cc/atedrone` 4457d2d, `cc/laggingdrone` 58dc35d | 04 | `docs/handoffs/2026-11-20-sentados-3.md` |
| `cc/youdrone` (roof net settled by physics) | ce1510d | `cc/copingdrone` 7b0db15 | 05 | `docs/handoffs/2026-11-20-red-fisica-youdrone.md` |
| `cc/clowndrone` (Héctor's D cap decals) | 18db209 | — | 06 | `docs/handoffs/2026-11-20-gorra-d.md` |

Read a branch's handoff with `git show <branch>:<path>`. Merge is the close (wayfinder standard §3.3).

**Stale doc, not fixed here.** The repo `CLAUDE.md` still says `src/` is a placeholder on `fresh-start`. The live home on
`main` is the scene.

## Decisions so far

- [Page first on the live site, the intro never blocks reading](tickets/01-pagina-primero.md): The h1 and the nav are readable and usable from the first paint (h1 readable 17.5 s → 0.2 s on a throttled phone); the intro is a background layer and the heavy files load after first paint.
- [The manager's head and the steering wheel after the seats were lowered](tickets/02-volante-manager.md): owner #69: raise the front seats less (0.15 m instead of 0.20)
- [The owner saves the seated placement file](tickets/03-colocacion-sentados.md): owner #70: the owner places the cast and saves the file
- [Land the seated cast (cc/deaddrone) and rebuild the live files](tickets/04-reparto-sentado.md): seated cast built and on the vivo preview (heads 0 against the roof, front seats 0.15, headliner raised, belts follow); merge to main waits for the owner's OK
- [Land the roof net settled by physics (cc/youdrone) and rebuild](tickets/05-red-fisica.md): roof net by physics built end to end and on the vivo preview (medir all zero, 0.070 mm per 10 steps, camion_extras +13.8 KB, draw calls unchanged); merge to main waits for the owner's OK
- [Land Héctor's D cap (cc/clowndrone) and check it against the roof](tickets/06-gorra-hector.md): cap rebuilt from the owner's photo (v3 photo-simple) and in the seated cast on the vivo preview; +2 draw calls max, reparto.glb +71.8 KB, 0 errors; merge to main waits for the owner's OK
- [Licences for the manager's figure and the Tripo terms](tickets/07-licencias.md): owner #71: keep the risk until go-live; owner accepts it for production
- [Open look picks, G63 paint and the rear-screen copy](tickets/18-gustos-pendientes.md): >-
- [Use the G63's own interior as modelled; no Tripo consoles](tickets/20-tripo-consoles-g63.md): "Owner 2026-12-17: the G63's own interior stays as modelled; the Tripo consoles are out. Shipped escena.glb has none; the interior is 127,448 tris, no textures, about 0.4 MB of the 1.71 MB."
- [Measure entry weight in exact bytes](tickets/21-byte-accurate-weight.md): medir-peso splits at first frame; /escena/ entry 2.90 MB, pass (53f03e6)
- [Measure a baked stop in Mac WebKit and on iPhone](tickets/28-measure-baked-stop.md): Mac WebKit yes (entry 1,886,223 B, median 17 ms at 390); owner iPhone 2026-12-18: 'is good for now'; scroll hitches go to ticket 35
- [Night environment map for paint and chrome](tickets/29-night-environment.md): Night environment shipped with Shanghai Bund at 0.4; phone entry 1,847,852 B; main 93467b5.
- [A/B meshopt against Draco on the stop cuts](tickets/30-meshopt-ab.md): Draco kept: meshopt larger on every cut, raw 11.8 vs 6.4 MB, gzip -9 9.0 vs 5.6 MB; bake keyed to vertex order (cc/maincharacterbit c7ea7f4)
- [Complete the band in the opening frame](tickets/31-opening-silhouettes.md): Simplified four-rider bodies now appear in the opening frame and swap to detail; main 6628e99.
- [Build the four-stop scroll rail without crossing the truck](tickets/32-four-stop-rail.md): Four-stop rail shipped; superseded by ticket 19 round 3’s new stop set, now being built; main 6628e99.
- [Rear tires and a ground contact shadow](tickets/33-exterior-grounding.md): Rear tires and contact shadow shipped; visual grounding remains weak at 390 and incomplete at 1440; main 6628e99.
- [Make the console look switched on](tickets/34-console-on.md): Local dash bake lift and visible screen-aligned release artwork verified
- [Give each stop its content](tickets/36-stop-content.md): Stop links, dates empty state and phone plate cue shipped; main 6628e99.
- [Fallback stills that match the four stops](tickets/38-fallback-stills.md): Four-stop fallback stills shipped, but show the old stops and need redoing after ticket 19; main 6628e99.
- [Phone roof under the pink ring renders black](tickets/39-phone-roof-black.md): Phone roof under the ring now renders navy; entry is 1,846,571 B; main 6628e99.
- [Put the release cover back on the console screen and frame it](tickets/43-console-cover.md): Console cover back on the 191-triangle patch, stop 1 view offset holds through the stop; main 470e993, efa930b.
- [Restore the roof rack bars and round the pink ring](tickets/45-rack-and-ring.md): Roof rack crossbars and feet back in the cargo cut, pink ring smoothed; main 8defd41, 9b5cfd3.

## Not yet specified

- [Redesign the stations around the console and the band, close to the truck](tickets/19-estaciones-rediseno.md): open, owner gate; stop set decided (the mix, 2026-12-17); step 2 picks made (1A, 2A, 3 no dash plate, 4 rear); stop 4 is rear B (12-17); round 3 (12-19, one inside stop) drafted, stop 1 and stop 2 framing A/B in Design Studio (`~/cc-out/arena-mto/`, 12-22); the portrait strip is open.
- [Use the G63's own interior; no Tripo consoles](tickets/20-tripo-consoles-g63.md): closed; the shipped scene has none, the interior is 127,448 tris with no textures, about 0.4 MB of `escena.glb`.
- [Load the first stop by sightline](tickets/22-load-by-sightline.md): open, blocked by 19 (21 is closed).
- [Bake the cabin lighting](tickets/23-bake-cabin-lighting.md): open, blocked by 19.
- [Sweep streetlights across the cabin](tickets/25-streetlight-sweep.md): open, blocked by 19.
- [Add layered roadside depth](tickets/26-layer-roadside.md): open, blocked by 19.
- [Trial KTX2 on streamed faces](tickets/27-ktx2-streamed-faces.md): open, blocked by 22.
- [Night road reflections and roadside rhythm](tickets/37-night-road-reflections.md): built and merged (main 36137f7, 2026-12-22), owner checks live.
- [Bake the light on the three outside stops](tickets/40-outside-stop-bakes.md): built and merged (main c8b731d, 2026-12-21); Mac WebKit could not see it (wheels mostly out of frame), owner checks live.
- [Restrained bloom on desktop lamps](tickets/41-desktop-bloom.md): built and merged (main c8b731d); Mac WebKit 33 ms median, owner checks live.
- [Finish the near roadside kit](tickets/42-roadside-kit.md): built and merged, km boards v2 (main 5b7a1bd, 2026-12-21: 16-18 px digits at 390), owner checks live.
- [Show the band as silhouettes through the windshield](tickets/44-windshield-silhouettes.md): built and merged (main c8b731d), owner checks live.
- [Mount the plate and put the WhatsApp cue beside it](tickets/46-plate-mount-cue.md): built and merged (main c8b731d), owner checks live.
- The sticker art itself (our own illustration plus each platform's unaltered glyph, plan v2 §2). It is graduated when
  ticket 12 starts.
- The bed props' final list. Plan v2 keeps them as stand-ins the owner may swap.
- The v3 transition re-render with all four in the cab (plan v2 §0 item 4, "later, not now").
- [A real G63 instrument glass at stop 1](tickets/47-dash-instrument-screen.md): open, built on cc/uncdrone (look C), owner OKs the merge.

## Out of scope

- The tour-dates watcher that reads Instagram and writes `public/data/fechas.json`. It is a separate job (plan v2 §5).
  This map only reads the file.
- The fan list (`docs/lista-de-fans.md`), parked by the owner.
- The press kit and the glovebox PRENSA scene, cut in plan v2 §1. The glovebox survives as an easter egg in ticket 11.
