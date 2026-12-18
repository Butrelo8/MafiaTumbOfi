import json, math, sys
import numpy as np
a = json.load(open(sys.argv[1])); b = json.load(open(sys.argv[2]))
ha, hb = a['rigs']['diego']['huesos'], b['rigs']['diego']['huesos']
M = lambda m: np.array(m)
mv = sorted(k for k in ha if abs(M(ha[k]) - M(hb[k])).max() > 1e-4)
print("moved", len(mv), [k.replace('mixamorig:', '') for k in mv])
print("moved set inside the arm chain (Arm, ForeArm, ForeArmTw*, Hand, fingers), no Shoulder:", all(("Arm" in k or "Hand" in k) and "Shoulder" not in k for k in mv))
print("unmoved:", len(ha) - len(mv), "of", len(ha), "-> includes", sorted(k.replace('mixamorig:', '') for k in ha if k not in mv)[:6], "...")
def parent(k):
    n = k.replace('mixamorig:', '')
    for H in ("Left", "Right"):
        if n.startswith(H + "Hand") and n != H + "Hand":
            f = n[len(H + "Hand"):]
            return 'mixamorig:' + H + "Hand" if f[-1] == '1' else 'mixamorig:' + H + "Hand" + f[:-1] + str(int(f[-1]) - 1)
d = 0
for k in ha:
    p = parent(k)
    if p:
        d = max(d, abs(np.linalg.inv(M(ha[p])) @ M(ha[k]) - np.linalg.inv(M(hb[p])) @ M(hb[k])).max())
print("max finger-vs-parent difference", round(d, 7))
for l in ('izq', 'der'):
    for key in ('muneca', 'codo'):
        print(l, key, [round(x, 3) for x in a['manos']['diego'][l][key]], '->', [round(x, 3) for x in b['manos']['diego'][l][key]])
