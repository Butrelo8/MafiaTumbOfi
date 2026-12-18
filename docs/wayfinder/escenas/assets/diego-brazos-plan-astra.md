gotchas: Diego’s baked seated pose is wrong. Both `reparto.glb` and `reparto-ktx2.glb` hold identical STEP poses at 0 and 0.08333 s (joint drift <0.001 mm). Relative to the reclined torso, left/right elbows sit 13.1/12.7 cm behind and wrists 6.0/5.0 cm behind. The opening cut contains only Héctor and manager. The seat and ping-pong playback need no change. The original seated dump was unavailable for direct comparison.
Fix `blender/colocacion_g63_sentados.py` after Diego’s solve, before saving. Move `mano_{izq,der}_diego` toward his thighs (Blender world XYZ targets L 2.00,0.04,1.07 / R 2.22,0.04,1.07), set corresponding `codo_*` poles down and slightly outward, palms toward thighs. Bake both keys via `vivo_reparto_volcar.py` → `vivo_secciones_exportar.py` → ticket 04/06 pipeline → `scripts/vivo-caras-ktx2.mjs`. Preserve shoulders, fingers, `ForeArmTw1–3`, hips and seat. Targets are proposed, unverified.
Extend `scripts/g63/pose_en_{glb,pagina}.mjs` to assert bilateral `mixamorig:{Left,Right}ForeArm` and `Hand` origins ahead of the Hips–Spine2 torso plane, normal toward knees, throughout both playback directions including turnarounds. Require elbows ≥2 cm and wrists ≥8 cm ahead. Capture stop 1 before/after streaming at 390 and 1440 plus Diego’s close-up, checking thigh contact and clipping. Coordinate with ticket 31 `cc/stonkdrone` to regenerate its opening cut and baked lighting from the corrected cast and verify no swap jump.
session: 01a287c4-cc2c-7b11-8213-00fd91de76cb
model: gpt-6.3-astra
effort: medium
codex: codex-cli 0.175.0
quota: 5h 7% resets 04:53, 7d 20% resets Dec 22 15:30
verdict: fine
