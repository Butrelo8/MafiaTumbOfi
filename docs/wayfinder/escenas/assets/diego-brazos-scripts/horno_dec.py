import gzip, json, struct, sys
import numpy as np
def dec(path):
    b = gzip.decompress(open(path, 'rb').read())
    lh = struct.unpack_from('<I', b, 0)[0]
    cab = json.loads(b[4:4+lh]); p = 4 + lh; out = {}
    for m in cab['mesh']:
        n = m['n']; idx = np.zeros(n, np.int64); acc = 0
        for i in range(n):
            x = 0; s = 0
            while True:
                c = b[p]; p += 1; x |= (c & 0x7f) << s; s += 7
                if not c & 0x80: break
            acc += x; idx[i] = acc
        g = np.frombuffer(b, np.uint8, n, p).astype(float); p += n; p += 2 * n
        out[m['k']] = (m['v'], n, idx, g.mean())
    return cab['gain'], out
a, A = dec(sys.argv[1]); b, B = dec(sys.argv[2])
print('gain', a, b)
for k in A:
    if k not in B: print(k, 'only in A'); continue
    va, na, ia, ga = A[k]; vb, nb, ib, gb = B[k]
    common = len(np.intersect1d(ia, ib))
    print(f'{k:40s} verts {va}/{vb}  baked {na}/{nb}  shared idx {common}  mean luma {ga:.1f}/{gb:.1f}')
