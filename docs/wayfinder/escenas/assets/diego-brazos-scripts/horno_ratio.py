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
        g = np.frombuffer(b, np.uint8, n, p).astype(float); p += n
        dr = np.frombuffer(b, np.uint8, n, p).astype(float) - 128; p += n
        db = np.frombuffer(b, np.uint8, n, p).astype(float) - 128; p += n
        lin = lambda x: cab['gain'] * np.clip(x / 255, 0, 1) ** 2.2
        out[m['k']] = (idx, np.stack([lin(g + dr), lin(g), lin(g + db)], 1), m.get('r'))
    return cab, out
cA, A = dec(sys.argv[1]); cB, B = dec(sys.argv[2])
print('resto A', {k: v[2] for k, v in A.items()}); print('resto B', {k: v[2] for k, v in B.items()})
for k in A:
    ia, va, _ = A[k]; ib, vb, _ = B[k]
    com, xa, xb = np.intersect1d(ia, ib, return_indices=True)
    la, lb = va[xa, 1], vb[xb, 1]
    ok = (la > 0.01 * la.max()) & (lb > 0.01 * lb.max())
    r = lb[ok] / la[ok]
    print(f'{k:24s} shared {len(com)}  ratio B/A median {np.median(r):.3f}  p10 {np.percentile(r,10):.3f} p90 {np.percentile(r,90):.3f}')
