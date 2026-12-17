# Tail-light flash on screen. The tail-light mesh's projected box spans the whole bumper, so look at the two lamps only
# (boxes read off the 1440 stop 4 B shot). Truck sway moves the lamps a few px, so compare colour, not positions:
# mean RGB of the lamp's brightest 300 pixels. base-a and base-b share an intensity (noise floor); flash is 3x.
import numpy as np
from PIL import Image
LAMPAS = {'izq': (430, 465, 545, 540), 'der': (1080, 550, 1255, 630)}
for k, (x0, y0, x1, y1) in LAMPAS.items():
    for n in ('base-a', 'flash', 'base-b'):
        a = np.asarray(Image.open(f'1440-11-luces-{n}.png').convert('RGB')).astype(float)[y0:y1, x0:x1].reshape(-1, 3)
        top = a[np.argsort(a.mean(axis=1))[-300:]]
        print(f'{k} {n:7s} brightest-300 mean RGB {top.mean(axis=0).round(1)}  px with G>=200: {int((a[:, 1] >= 200).sum())}')
