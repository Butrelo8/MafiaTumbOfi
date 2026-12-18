#!/usr/bin/env bash
# dump a placement .blend: volcar.sh <in.blend (WSL)> <out.json (WSL)>
cd "/mnt/e/Cursor Projects/MTO-babygirldrone"
GPU=0 ~/.claude/scripts/blender-run /mnt/e/Blender/blender.exe -b "$(wslpath -w "$1")" --python-expr "import bpy; bpy.context.preferences.filepaths.use_auto_save_temporary_files=False" --python-exit-code 1 --python "$(wslpath -w blender/vivo_reparto_volcar.py)" -- "$(wslpath -w "$2")"
