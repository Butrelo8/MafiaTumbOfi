import sys
import numpy as np
exec(open(sys.argv[1]).read().split("cA, A = dec")[0])
cA, A = dec(sys.argv[2]); cB, B = dec(sys.argv[3])
for k in A:
    ia, va, _ = A[k]; ib, vb, _ = B[k]
    com, xa, xb = np.intersect1d(ia, ib, return_indices=True)
    d = np.abs(va[xa] - vb[xb]).max(1)
    rel = d / np.maximum(va[xa].max(1), 1e-6)
    print(f"{k:24s} shared {len(com)}/{len(ia)}  vertices changed {int((d > 0).sum())} ({100*(d>0).mean():.2f}%)  max abs {d.max():.4f} (gain {cA['gain']})  p99.9 {np.percentile(d,99.9):.4f}")
