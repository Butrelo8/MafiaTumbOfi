---
title: Make the console look switched on
type: build
status: open
assignee:
gate:
blocked_by: []
closed_as:
gist: Local dash bake lift and streamed release artwork; screenshots pending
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

After the first live frame, the page loads the first release in `src/data/catalog.json` (`PUTIFRESA`, `/music/putifresa.webp`) and draws its cover and title on a small unlit quad fitted to `g63_pantalla`. The existing cover is 28,088 bytes on disk; actual transfer is to be measured after-frame. The ticket 25 amber sweep setup is unchanged; the release surface is attached after that shader is set up.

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
  'E:\Cursor Projects\MTO-tweakingbit\docs\wayfinder\escenas\assets\34-consola' 34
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

Ticket 23 did not record the original pixel boxes, so these fixed crops give repeatable before/after L* readings but cannot reproduce its historical means exactly. Sonnet should record the two crop means, confirm the cover/title is legible at both widths and that the amber sweep still crosses the dash, then leave the ticket open for the owner's visual check.
