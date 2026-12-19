# Ticket 19: round 3 layout stills

1. Interior opening: console and dash; Cabina / Música and Pantalla / Videos. A/B: `19-r3-inside-{a,b}-{v,h}.png`.
2. Front three-quarter: the band behind tinted glass; Costado / La banda. A/B: `19-r3-front-{a,b}-{v,h}.png`.
3. Roof cargo: Caja / Redes. Reuse `../19-stop2-techo-{v,h}.png` (owner's 2A).
4. Passenger-side rear three-quarter: Gira / fechas and Placa / Contratación. `19-r3-rear-b-{v,h}.png` keeps the owner's 4B camera and adds the tinted-glass render. Dates are DOM copy beside the truck, or below it on a narrow screen, leaving the plate hotspot clear.

`contact-v.png` and `contact-h.png` show the candidates in order. Cameras, resolution and lens are in `../cameras.json`; the identical camera is used for each portrait/landscape pair. New images use Cycles, frame 0 and the project's night lighting; `tint=0.9` is a still-only material override, not a page change. The reused roof images are Workbench and have no night lighting.

Straight-line A-camera distances: 1→2 4.33 m, 2→3 6.91 m, 3→4 2.71 m. These are not a collision-free path. The driver’s eyes and hand remain discernible through the tint, so the silhouettes-only check is not met. The long 2→3 move is not short; a cut or different route needs review. Opening-to-front must cross the cab boundary too. Portrait strip remains open; the date overlay is only a proposed placement, not drawn in the stills.

Render command (from repo root; Windows Blender):

```sh
~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b --factory-startup --python-exit-code 1 --python "$(wslpath -w "$PWD/blender/estaciones_stills.py")" -- "$(wslpath -w "$PWD/docs/wayfinder/escenas/assets/19-stills/r3")" "$(wslpath -w "$PWD/docs/wayfinder/escenas/assets/19-stills/cameras.json")" only=19-r3-front-a-v,19-r3-front-a-h,19-r3-front-b-v,19-r3-front-b-h,19-r3-rear-b-v,19-r3-rear-b-h samples=16 tint=0.9
```

For the inside images use the same command with `only=19-r3-inside-a-v,19-r3-inside-a-h,19-r3-inside-b-v,19-r3-inside-b-h` and `tint=0.7`.

Gotcha: windshield tint initially had no effect because the imported `web_vidrio` shader's colour and alpha were linked to vertex colour; unlinking those inputs in the still-only override made the tint visible.
