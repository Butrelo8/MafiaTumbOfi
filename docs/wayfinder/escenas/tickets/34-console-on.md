---
title: Make the console look switched on
type: build
status: closed
assignee:
gate:
blocked_by: []
closed_as: done
gist: Local dash bake lift and visible screen-aligned release artwork verified
---

## Question

On phones the console controls fall to black while the display glows (ticket 23: console L* 13.7 → 10.3, display 41.7 → 59.4; 390-25-entre.png). Recover vent rims, knob and console edge through local bake adjustments, and put the current release cover and title (src/data/catalog.json) on a small display surface. Keep the amber sweep (ticket 25).

Cost: 6-10 h; +0.01 MB entry, +0.015-0.06 MB streamed, low risk (`docs/wayfinder/escenas/assets/auditoria-astra-2026-12-17.md`).

## Done-check

- Stop 1 screenshots at 390 and 1440 with console and display L* measured against ticket 23's numbers.
- visual: owner checks the console reads and the song shows.

```sh
bun test && bun run build
```

## Resolution

The phone bake now adds **0.006 scene-linear RGB** to visible vertices of `g63_aluminio` and `g63_plastico` inside a smooth ellipsoid around the display. The screen itself is excluded, so this lift is intended to recover detail around the vents, controls and console edge without raising the display bake. The bake reports how many vertices receive the lift.

After the first live frame, the page loads the first release in `src/data/catalog.json` (`PUTIFRESA`, `/music/putifresa.webp`) and draws its cover and title on a small unlit quad aligned to the camera-facing plane of `g63_pantalla`. The screen mesh is tilted, so the fit uses its principal local axes rather than assuming a world-aligned face. The existing cover is 28,088 bytes on disk; actual transfer is to be measured after-frame. The ticket 25 amber sweep setup is unchanged; the release surface is attached after that shader is set up.

**Checks run:** `bun test` passes (167 tests); `bun run build` passes with `vite.cacheDir` in the worktree's ignored `tmp/vite` directory. Python source syntax parses. The Python bake-helper unit test could not run here: `uv` could not write its default cache, and its worktree cache could not fetch NumPy because DNS/network access is blocked. Blender bake output, the browser render, L* readings, transfer bytes and the owner's visual check are **not verified here**.

### Sonnet verification commands

Run from the repository root. Bake and pack the updated phone/desktop payloads, preserving ticket 23's exposure values:

```sh
mkdir -p tmp/vivo/34-console docs/wayfinder/escenas/assets/34-consola
GT_VIVO="$(wslpath -w "$PWD/public/vivo")" \
GT_CAMARAS="$(wslpath -w "$PWD/docs/wayfinder/escenas/assets/19-stills/cameras.json")" \
/mnt/e/Blender/blender.exe -b --factory-startup --python-exit-code 1 \
  --python "$(wslpath -w "$PWD/blender/vivo_bake.py")" -- \
  "$(wslpath -w "$PWD/tmp/vivo/34-console")" cabina 192
UV_CACHE_DIR="$PWD/tmp/uv-cache" uv run -q --with numpy python -I \
  scripts/vivo-horno-empaquetar.py tmp/vivo/34-console/cabina-horno.npz \
  public/vivo 0.2 4 0.22 0.3
UV_CACHE_DIR="$PWD/tmp/uv-cache" uv run -q --with numpy python -I \
  tests/vivo_console_test.py
bun test
bun run build
```

In one WSL terminal, serve the build:

```sh
node scripts/servir-dist.mjs dist 4390
```

In another WSL terminal, capture the frozen opening at both sizes with Windows Chrome/GPU. The script writes `34-390.png` and `34-1440.png`:

```sh
PW='E:\tmp\pw-vivo\node_modules\playwright-core' \
CHROME='C:\Program Files\Google\Chrome\Application\chrome.exe' \
ANCHOS=390,1440 \
node.exe scripts/vivo-horno-tomas.mjs \
  http://127.0.0.1:4390/escena/ \
  "$(wslpath -w "$PWD/docs/wayfinder/escenas/assets/34-consola")" 34
```

Compare the console and display crops to ticket 23's screenshots. Boxes are `(x0,y0,x1,y1)` in screenshot pixels; the 390 capture is 1170 × 2532 because its device scale factor is 3:

```sh
UV_CACHE_DIR="$PWD/tmp/uv-cache" uv run -q --with numpy --with pillow python -I \
  scripts/comparar-luz.py \
  docs/wayfinder/escenas/assets/23-bake/parada1-390.png \
  docs/wayfinder/escenas/assets/34-consola/34-390.png \
  474,1242,690,1500 483,1152,660,1221
UV_CACHE_DIR="$PWD/tmp/uv-cache" uv run -q --with numpy --with pillow python -I \
  scripts/comparar-luz.py \
  docs/wayfinder/escenas/assets/23-bake/parada1-1440.png \
  docs/wayfinder/escenas/assets/34-consola/34-1440.png \
  630,455,810,574 650,360,790,425
node scripts/medir-peso.mjs http://127.0.0.1:4390/escena/
```

Ticket 23 did not record the original pixel boxes, so these fixed crops give repeatable before/after L* readings but cannot reproduce its historical means exactly.

**Pending visual verification:** The verifier must capture Stop 1 (`19-stop1-consola-v`) at both sizes and save these two shots in `docs/wayfinder/escenas/assets/34-consola/`:

- `34-390.png`: viewport 390×844, DPR 3 (1170×2532 image).
- `34-1440.png`: viewport 1440×900.

Confirm the quad stays inside the glass, the cover and full title show, and the vents, knob and console edge remain clear. Record the two L* comparisons and visual result below. The frozen capture cannot verify ticket 25's moving amber sweep; check it in a live capture. Chromium was unavailable for this worktree run, so these shots remain for the verifier.

### Sonnet verification (2026-12-18, `cc/tweakingbit` fb03c2a; Blender 5.2.2 OptiX bake, Windows Chrome GPU shots)

Result: the bake and the console lift work; the release surface on the display does **not** pass: it is not fitted to `g63_pantalla`.

```text
bake (blender/vivo_bake.py cabina 192)   "ajuste consola": g63_aluminio +0.006 rgb on 11,621 vertices, g63_plastico +0.006 on 7,783
vivo-horno-empaquetar.py 0.2 4 0.22 0.3  cabina-horno-d.bin 53,404 B (was 60,506)   cabina-horno-p.bin 50,198 B (was 56,777)
                                         cabina-horno-reparto-p.bin 94,640 B (was 103,644)   (committed in this change)
tests/vivo_console_test.py               2 tests OK;  bun test 167 pass, 0 fail;  bun run build ok
console crop / display crop L*, ticket-23 shot -> this build (scripts/comparar-luz.py, boxes as in the Resolution; first column = ticket-23 shot)
  390   console 3.4 -> 9.2 (+5.9)    display 65.6 -> 49.5 (-16.1)
  1440  console 20.3 -> 14.4 (-5.9)  display 51.8 -> 39.8 (-12.0)
```

Read the L* numbers with care: in the new shots a dark navy panel (the release surface) covers the crop boxes of the console and the display at both widths (`E:\Cursor Projects\MTO-v-tweakingbit\docs\wayfinder\escenas\assets\34-consola\34-390.png`, `34-1440.png`), so the "console" and "display" means above are mostly the panel, not the vents and knob. What the shots show:

- The panel is larger than the display and hangs below it: its top edge is at the display's lower third, and it covers the vent rims, the knob row and part of the console, which is the area this ticket is meant to recover.
- It sits left of the display and part of Héctor's shoulder is in front of it: the title reads "TIFRESA" (the "PUTI" is hidden), and the cover image is not visible at either width.
- Where the vents and console edge are still visible (1440, right half) they are readable; at 390 the console edge is lighter than in ticket 23's shot.
- The amber sweep was not checked (the capture script freezes the frame).
- A 404 is reported at both widths by the capture script (not identified; `/music/putifresa.webp` exists and is in `dist/`).

Codex refit the quad to `g63_pantalla`; the bake lift did not need rework. The follow-up screenshots remain pending.

Weight (`scripts/medir-peso.mjs`, 390 phone, `servir-dist`): `entry_bytes=1840644` (cap 3000000), `after_bytes=7347735`; `/music/putifresa.webp` arrives after the first frame, 28,313 B transferred. Pass on weight.

### Codex refit (2026-12-18, `cc/rektbit`)

`geometriaPantalla` now fits the release quad to the screen mesh's principal local axes, puts it 2 mm in front of the camera-facing surface, and keeps it inset within the `g63_pantalla` bounds. The bake lift and bake payloads were left unchanged. The bounds test uses a tilted mesh named `g63_pantalla`, asserts all three quad bounds stay inside its bounds, and checks that the quad follows the camera to either side.

```text
bun test              PASS; 167 tests, 0 fail; 2,629 expect() calls
bun run build         PASS; 3 static pages
Vite cache            tmp/vite (inside this worktree)
screenshots           pending; Chromium unavailable in this worktree
```

The verifier must capture `34-390.png` and `34-1440.png` as specified above, then record the crop L* values, cover/title visibility, recovered console details and amber sweep.

### Sonnet verification of the refit (2026-12-18, `cc/rektbit` 27dd9cc; Windows Chrome GPU shots, `servir-dist` on 4420)

Result: **fail**. The quad is still not on the display. Shots: `E:\Cursor Projects\MTO-rektbit\docs\wayfinder\escenas\assets\34-consola\34-390.png`, `34-1440.png` (replaced the previous pair).

- The dark navy panel is a rotated parallelogram, bigger than the display. It overhangs the display's left edge (behind Héctor's shoulder) and its lower-left corner crosses over the left vent as a dark triangle (visible at 1440). The display's real glass shows to the right of it.
- Title reads "UTIFRESA" (the "PUT" is hidden by the shoulder/overhang); the cover image is not visible at either width.
- Vent rims, the centre switch block, the knob and the console edge are visible and readable at 1440 except where the triangle crosses the left vent; at 390 the vents are small but separable.
- Amber sweep not checked (the capture script freezes the frame). The capture script reports one 404 at each width (not identified, same as before).

```text
console / display crop L*, ticket-23 shot -> this build (scripts/comparar-luz.py; ticket-23 shot first; boxes as in the Resolution)
  390   console 3.4 -> 5.8 (-2.4)    display 65.6 -> 16.8 (+48.8)
  1440  console 20.3 -> 20.8 (-0.5)  display 51.8 -> 19.7 (+32.1)
previous (27dd9cc's parent, fb03c2a) shots, same boxes
  390   console 3.4 -> 9.2   display 65.6 -> 49.5
  1440  console 20.3 -> 14.4  display 51.8 -> 39.8
medir-peso 390 phone: entry_bytes=1841297 (cap 3000000) after_bytes=7347456  pass
```

The display crop now reads L* 17-20 because the navy panel (not the glass) fills it, so the display number measures the panel; the console crop at 1440 recovered (20.8, ticket 23: 20.3) because the panel moved off it. The quad refit does not pass the "quad stays within the display" check: it needs the quad's corners inset inside the glass outline in screen space, not just inside the mesh's bounding box.

### Codex projected-glass refit (2026-12-18, `cc/ickbit`)

`geometriaPantalla` now projects the camera-facing vertices of `g63_pantalla`, finds their screen-space convex outline, and fits an inset 2:1 quad inside it. Rays from the four inset corners intersect the glass plane, so the image quad follows the view's perspective and the existing cover artwork fits on it. The bake and payloads were not touched. The Vite cache is `tmp/vite` in this worktree.

```text
projection test       PASS at Stop 1 camera, 390×844 and 1440×900; 4 quad corners inside projected glass at each size
bun test              PASS; 167 tests, 0 fail; 2,622 expect() calls
bun run build         PASS; 3 static pages
screenshots           pending; Chromium unavailable in this worktree
```

The verifier must take the two shots listed above, then record the crop L* values, cover/title visibility, console details and live amber sweep result.

### Sonnet verification of projected-glass refit (2026-12-18, `cc/ickbit` bb82cee; Windows Chrome, `servir-dist` on 4450)

Result: **fail**. The display is a plain pale rectangle at both widths; neither the release cover nor its title is visible, so the quad cannot be confirmed on the glass. Removing `sinpantalla` and waiting 15 seconds after the cast loaded produced identical screenshots. The vents, centre controls and knob remain visible at 1440; they are small but separable at 390. The display crop measures the blank glass, not release artwork. The frozen captures do not verify the live amber sweep.

```text
screenshots       390×844, DPR 3 (1170×2532); 1440×900; no layout shift after an extra 15 s
console L*        ticket 23 -> this build: 390  3.4 -> 6.2; 1440 20.3 -> 21.4
display L*        ticket 23 -> this build: 390 65.6 -> 65.8; 1440 51.8 -> 59.2 (blank glass)
medir-peso        entry_bytes=1841920 (cap 3000000), after_bytes=7347508; gesture 1=842269 (cap 1048576), pass
cover request     /music/putifresa.webp, 28313 B transferred after the first frame; still not visible
build             bun run build: PASS; 3 pages
```

Shots: `docs/wayfinder/escenas/assets/34-consola/34-390.png`, `34-1440.png`. The static server's `/e` analytics route returned 404 during capture; no page exception stopped the runs.

### Codex final verification (2026-12-18, `cc/bigbrainbit`)

The release surface was absent because the static-mesh merge consumed `g63_pantalla`; `cargarPantallaRelease` then returned without attaching the image. The glass is now marked `userData.solo` before the merge. The quad fit projects the complete glass outline, raycasts a subdivided surface onto the actual curved mesh, and checks the visible area against the scene before choosing its size. The cover texture loaded successfully. Bake code and baked payloads were not changed.

```text
screenshots       PASS; 34-390.png 1170×2532 (390×844, DPR 3), 34-1440.png 1440×900
visual            PASS; cover and title on g63_pantalla at both sizes; quad stays on glass; vents and knob remain clear
projected corners PASS; bun test: 168 tests, 0 fail, 2,624 expect() calls
bun run build     PASS; 3 static pages
console L*        ticket 23 -> this build: 390 3.4 -> 6.0; 1440 20.3 -> 21.4
display L*        ticket 23 -> this build: 390 65.6 -> 46.4; 1440 51.8 -> 38.6 (release artwork in crop)
medir-peso        entry_bytes=1841756 (cap 3000000), after_bytes=7347547; gesture 1=842269 (cap 1048576), pass
cover request     /music/putifresa.webp, 28313 B transferred after the first frame
```

The display crop now measures the release artwork rather than blank glass. The phone console crop rises by 2.6 L*. The frozen screenshots do not verify ticket 25's moving amber sweep. The capture script still reports one 404 per size for the static server's `/e` analytics route.

### Codex rebase verification (2026-12-18, `cc/incognitobit`; main `033b893`)

After rebasing onto the opening bodies, rail and tires, the phone and desktop cabin bakes were regenerated from main's GLBs with Blender 5.2.2, 192 samples, through `blender-run`. The console lift affected 11,621 `g63_aluminio` and 7,783 `g63_plastico` vertices. The payloads were packed with ticket 23's exposure settings, then `scripts/vivo-cuerpo-horno.mjs` restored all four `cuerpo/<rig>` entries.

The new frozen Chrome shots show the cover and title on the display at both sizes. At 1440, the vent rims and knob are clear; at 390, the cover/title are small and the vent rims and knob remain separable. The fixed crop L* comparisons against ticket 23 are:

```text
390    console 3.4 -> 4.8    display 65.6 -> 46.5
1440   console 20.3 -> 21.4  display 51.8 -> 38.6

cabina-horno-d.bin          53,404 B
cabina-horno-p.bin          47,271 B before cuerpo entries; 62,673 B after
cabina-horno-reparto-p.bin  93,418 B

tests/vivo_console_test.py  2 passed
bun test                    123 passed, 0 failed; 5,488 expectations
bun run build               passed; 3 static pages
medir-peso (Windows Chrome adapter, 0 gestures) entry_bytes=2,379,324; limit=3,000,000; pass
                            /music/putifresa.webp=28,313 B after the first frame
```

Ticket 31's `apertura.mjs` and `apertura-diff.py` were rerun at both widths. At 390 the first/full masks have 5 components each and IoU 0.9818. At 1440 IoU is 0.971; the full mask has one extra 251 px component inside the patterned torso, which changes the count from 4 to 5. Visual comparison shows no detached limb; this small torso patch keeps the 1440 component counts from matching exactly. The frozen shots do not independently show the moving amber sweep; its existing test passes in `bun test`.
