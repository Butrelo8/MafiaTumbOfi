# Pixel diff of the verge-only renders: phase 100 vs 868 (768 m apart, must match) and 100 vs 292 (192 m apart, must not).
import sys
import numpy as np
from PIL import Image
for w in ('390', '1440'):
    a, b, c = (np.asarray(Image.open(f'{w}-10-verge-fase{n}.png').convert('RGB')).astype(int) for n in (100, 868, 292))
    d = lambda x, y: int((np.abs(x - y).max(axis=2) > 8).sum())
    print(w, 'pixels', a.shape[0] * a.shape[1], '| 100 vs 868 (768 m):', d(a, b), 'differ | 100 vs 292 (192 m):', d(a, c), 'differ | non-background px in 100:', int((a.max(axis=2) > 12).sum()))
