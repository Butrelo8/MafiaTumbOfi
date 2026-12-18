import json, math, sys
import numpy as np
a = json.load(open(sys.argv[1]))['rigs']['diego']['huesos']; b = json.load(open(sys.argv[2]))['rigs']['diego']['huesos']
R = lambda m: np.array(m)[:3, :3] / np.linalg.norm(np.array(m)[:3, :3], axis=0)
def ang(r): return math.degrees(math.acos(max(-1, min(1, (np.trace(r) - 1) / 2))))
def rel(h, p, c): return R(h['mixamorig:' + p]).T @ R(h['mixamorig:' + c])
def roll(r):  # twist about the bone's own Y axis (swing-twist, quaternion about Y)
    return math.degrees(2 * math.atan2(r[0][2] - r[2][0], r[0][0] + r[2][2]) / 2) if False else math.degrees(math.atan2(r[0][2] - r[2][0], r[0][0] + r[2][2]))
for H in ('Left', 'Right'):
    ra, rb = rel(a, H + 'ForeArm', H + 'Hand'), rel(b, H + 'ForeArm', H + 'Hand')
    print(H, 'hand roll about its Y, relative to the forearm: %.1f -> %.1f deg (delta %.1f); hand rel-forearm rotation changed by %.1f deg' % (roll(ra), roll(rb), roll(rb) - roll(ra), ang(rb @ ra.T)))
    for k in (1, 2, 3):
        t = f'{H}ForeArmTw{k}'
        qa, qb = rel(a, H + 'ForeArm', t), rel(b, H + 'ForeArm', t)
        print('  ', t, 'local rotation about Y %.1f -> %.1f deg; total rotation change %.1f deg' % (roll(qa), roll(qb), ang(qb @ qa.T)))
