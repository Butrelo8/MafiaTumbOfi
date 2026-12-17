# Ticket 19 draft: four close holds

Four console-first holds, no exterior orbit; distances below are relative to the truck. Existing GLBs measure **1.71 MB** (`escena`), **1.17 MB** (`camion_extras`) and **3.47 MB** (`reparto`). Phone sizes are repack targets, not the unsplit downloads.

## Stop 1: Consola encendida

- **In frame:** centre console leading to dash and moving road, front heads framing it and rear riders only at the edges. `escena.glb`: `tripo_consola`, flattened `u_consola_techo`, `g63_pantalla` (`pantalla_consola`), `tripo_asiento_izq/der`, `pp_fresa`, `pp_banderin`; riders: `reparto.glb`.
- **Camera:** centre-line, 0.30 m ahead of and 0.12 m above today's opening, aimed down the console. 22 mm feel; portrait keeps the console/road centre crop.
- **Move:** opening view; no apertura clip or introductory camera travel.
- **Copy:** **Cabina / Música + Costado / La banda + Pantalla / Videos.** Member cards stay in the DOM, without camera buttons. The dash selects 14 video thumbnails and opens their links; drop the side-screen ride and video texture because that oblique screen was awkward to watch and use.
- **Phone:** cab-only `escena.glb` + rear-view four-person LOD of `reparto.glb`, road WebPs (~0.10 MB): geometry **≤1.95 MB**, plus 0.95 MB for JS/decoders/poster = **≤2.90 MB entry**. Bake dome/dash/face light, cab occlusion and rider shadows into unlit KTX2; stream Stop 2.
- **Why it looks good:** both new consoles read immediately, framed by people and a live road.

## Stop 2: Carga en el techo

- **In frame:** close rear-roof cargo from `camion_extras.glb`: `rack_barra0-2`, `k3_maleta_a/b`, `k3_guitarra_a/b`, `k3_bolsa`, `k3_mochila`, `k3_dona`, `k3_alien`, `carga_red`, `carga_red_alien`; rear glass/tailgate social calcas below.
- **Camera:** just above the rear roof, looking down/back along the load, 28–32 mm—not today's 6.8 m tail chase. Phone crop favours alien/net and one readable sticker.
- **Move from 1:** reverse ~1.5 m through the rear glass, rise 0.7 m beside the roofline: **~1.8 m**, replacing the windshield-to-tail flight.
- **Copy:** **Caja / Redes.** Four social stickers retain footer DOM twins; roof stickers and toys remain decorative.
- **Phone:** stream `camion_extras.glb` during Stop 1, target **≤1.0 MB**, social atlas ≤0.10 MB. Bake rack/load/net contact shadows and tyre environment light; share the truck atlas.
- **Why it looks good:** the detailed load, bright alien and physical net make a playful exterior reveal without a dark side orbit.

## Stop 3: El convoy

- **In frame:** windshield/roof edge below and `pantalla_camion` 4–5 m ahead in our lane. Its rear `u_led_*` / `p3_txt` panels show five dates; a close `arco_c.glb` arch completes the road composition.
- **Camera:** just above the windshield, 30–35 mm; rear screen readable with road around it. All dates remain in the DOM list.
- **Move from 2:** **~1.5 m forward along the roof**, panning from rear cargo to road; no passenger-side or rear-screen orbit.
- **Copy:** **Gira / Dónde andamos**, including ticket 13's links and empty state. No video downloads here.
- **Phone:** extract `pantalla_camion` from `escena.glb`; stream it with `arco_c.glb` during Stop 2: **~0.45 MB target**, including `fechas.json` ≤5 kB. Bake truck/arch lighting; dates use an unlit canvas/DOM texture.
- **Why it looks good:** a close convoy gives forward motion and readable dates while the camera stays stable.

## Stop 4: La placa

- **In frame:** grille, one headlight and readable `placa` / `vest_placa` from `escena.glb`; `g63_luz_drl`, `g63_cromo`, `g63_carpaint` and baked light pool carry the night look. Crop out most of the roof.
- **Camera:** 1.2 m ahead of the bumper, 0.35 m toward passenger side, 0.85 m high, looking back/down; 35 mm detail-lens feel.
- **Move from 3:** **~2 m forward** past the hood, drop ~0.9 m and turn back at the front corner: **~2.5 m**, not the current flight 9.44 m ahead.
- **Copy:** **Placa / Contratación.** Plate hotspot and DOM Tecla open `/wa`; keep headlight pulses, opt-in horn and the always-fixed Contratar action.
- **Phone:** **no new GLB**. Optional horn ≤0.04 MB and flash overlay ≤0.10 MB load on demand. Bake front body/light pool; animate a small unlit emissive overlay.
- **Why it looks good:** a crisp, deliberately exposed plate replaces the distant silhouette and blown-out headlights.

## Bolder alternative
Open on a front-right three-quarter of the complete G63, roof cargo visible and **Placa / Contratación** as the opening frame.
Push 2 m through the windshield into the console, combining Música, La banda and Videos.
Reverse through the rear glass to the same close cargo hold for Redes.
Finish panning toward a Gira arch, omitting `pantalla_camion`; booking stays first and fixed in the header.
Stronger automotive opening and one fewer asset, but booking precedes the fan content.

## Open questions for the owner
1. Console-first opening or complete-G63 alternative?
2. Is the entry-only rear-view cast LOD acceptable for 3 MB instead of the current 3.47 MB `reparto.glb`?
3. May Videos become a console thumbnail selector plus DOM links, with no autoplay video texture in the new rail?
