import gzip, json, struct, sys
import numpy as np
exec(open(sys.argv[1]).read().split("cA, A = dec")[0])  # reuse dec()
cab, A = dec(sys.argv[2])
D = sys.argv[3]
comp = {n: np.load(f"{D}/c-{n}/cabina-horno.npz") for n in ("domo", "tablero", "pantalla")}
for rig in ("alejandro", "hector", "manager", "diego"):
    k = f"reparto/{rig}_v5"
    ia, va, _ = A[k]
    cols = []
    ok = None
    for n in ("domo", "tablero", "pantalla"):
        z = comp[n]; idx = z[k + "/idx"]; rgb = z[k + "/rgb"]
        o = np.argsort(idx); idx, rgb = idx[o], rgb[o]
        com, xa, xb = np.intersect1d(ia, idx, return_indices=True)
        cols.append((com, xa, xb, rgb))
    com = cols[0][0]; xa = cols[0][1]
    Y = va[xa]  # (n,3) committed linear
    X = np.stack([c[3][c[2]] for c in cols], 0)  # (3,n,3)
    out = []
    for ch in range(3):
        M = np.column_stack([X[0][:, ch], X[1][:, ch], X[2][:, ch], np.ones(len(com))])
        coef, *_ = np.linalg.lstsq(M, Y[:, ch], rcond=None)
        r = Y[:, ch] - M @ coef
        out.append((coef.round(3).tolist(), round(float(1 - r.var() / Y[:, ch].var()), 4)))
    print(rig, len(com), "shared;", "coef [domo, tablero, pantalla, const] and R2 per channel:", out)
