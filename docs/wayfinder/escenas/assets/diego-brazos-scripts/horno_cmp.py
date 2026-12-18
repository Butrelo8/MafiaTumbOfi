import sys
import numpy as np
exec(open(sys.argv[1]).read().split("cA, A = dec")[0])
cA, A = dec(sys.argv[2]); cB, B = dec(sys.argv[3])
print("gain", cA["gain"], cB["gain"], "| mesh order same:", [m["k"] for m in cA["mesh"]] == [m["k"] for m in cB["mesh"]])
for k in A:
    ia, va, ra = A[k]; ib, vb, rb = B[k]
    same = len(ia) == len(ib) and (ia == ib).all() and np.array_equal(va, vb)
    print(f"{k:24s} baked {len(ia)}/{len(ib)}  identical {same}  resto {ra} -> {rb}  mean linear {va.mean():.3f} -> {vb.mean():.3f}")
