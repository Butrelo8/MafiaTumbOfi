import sys
import numpy as np
from PIL import Image
a = np.asarray(Image.open(sys.argv[1]).convert("RGB")).astype(int); b = np.asarray(Image.open(sys.argv[2]).convert("RGB")).astype(int)
d = np.abs(a - b).max(2)
ys, xs = np.nonzero(d > 8)
print(f"pixels changed >8/255: {len(ys)} of {d.size} ({100*len(ys)/d.size:.3f}%), max {d.max()}", f"bbox x {xs.min()}-{xs.max()} y {ys.min()}-{ys.max()}" if len(ys) else "")
