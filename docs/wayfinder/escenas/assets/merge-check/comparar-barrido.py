# Ticket 25: crop the dashboard of the stepped sweep shots (390 x 844) into one strip, and measure how much the strip lifts the dash
# against the between-passes shot (strength 0).   uv run -q --with numpy --with pillow python -I comparar-barrido.py <dir>
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
d = Path(sys.argv[1])
caja = (110, 355, 270, 475)  # dash and screen, CSS px at DPR 1
orden = ['entre', 'izq', 'centro', 'der']
ims = {n: Image.open(d / f'390-25-{n}.png').convert('RGB').crop(caja) for n in orden}
base = np.asarray(ims['entre']).astype(np.float32)
res = {}
for n in orden:
    a = np.asarray(ims[n]).astype(np.float32)
    r, g, b = (a - base).reshape(-1, 3).mean(0)
    res[n] = {'dR': round(float(r), 2), 'dG': round(float(g), 2), 'dB': round(float(b), 2), 'dY': round(float((a - base).mean()), 2),
              'p99_abs': round(float(np.percentile(np.abs(a - base).mean(2), 99)), 1)}
(d / 'barrido-390-dash.json').write_text(json.dumps(res, indent=1))
print(json.dumps(res))
tira = Image.new('RGB', (len(orden) * (caja[2] - caja[0]) * 3, (caja[3] - caja[1]) * 3))
for i, n in enumerate(orden):
    tira.paste(ims[n].resize(((caja[2] - caja[0]) * 3, (caja[3] - caja[1]) * 3), Image.NEAREST), (i * (caja[2] - caja[0]) * 3, 0))
tira.save(d / '390-25-dash-tira.png')
