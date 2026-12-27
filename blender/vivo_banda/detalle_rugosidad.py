# uv run -q --with numpy --with pillow python -I detalle_rugosidad.py      (after texturas.py)
# The roughness detalle_pintar.py wants on what it repainted (the eyes, the old lip ring), over texturas.py's classes.
import numpy as np
from PIL import Image

for q in ('hector', 'manager'):
    a = np.array(Image.open(f'sal/{q}-orm.png').convert('RGB'))
    r = np.asarray(Image.open(f'sculpt/{q}-pintado.png'))
    a[..., 1] = np.where(r > 0, r, a[..., 1])
    Image.fromarray(a).save(f'sal/{q}-orm.png')
