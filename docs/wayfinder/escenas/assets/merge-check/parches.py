"""parches.py: mean luma of hand-placed boxes (flight cases at stop 2, spare-wheel disc and side panel at stop 4 B), before and after.
Run from this folder: uv run -q --with numpy --with pillow python -I parches.py   (reads {390,1440}-29r2-{antes,despues}-parada{2,4b}.png)
Boxes are x0,y0,x1,y1 in the 390x844 and 1440x900 shots; the 390 'panel' box catches the door edge, so read it as the door's lit side."""
import numpy as np
from PIL import Image
R = {
    '390': {'2': {'cajas': (20, 370, 340, 540)}, '4b': {'rueda': (105, 300, 260, 455), 'panel': (300, 250, 388, 400)}},
    '1440': {'2': {'cajas': (280, 320, 1050, 745)}, '4b': {'rueda': (480, 280, 830, 650), 'panel': (1010, 210, 1280, 655)}},
}
W = np.array([0.2126, 0.7152, 0.0722])
for w in ('390', '1440'):
    for stop, regs in R[w].items():
        for nm, (x0, y0, x1, y1) in regs.items():
            row = []
            for k in ('antes', 'despues'):
                L = np.asarray(Image.open(f'{w}-29r2-{k}-parada{stop}.png').convert('RGB')).astype(float)[y0:y1, x0:x1] @ W
                row.append('%s mean %.1f p90 %.0f <8 %.0f%%' % (k, L.mean(), np.percentile(L, 90), 100 * (L < 8).mean()))
            print(w, 'stop', stop, nm, ' | '.join(row))
