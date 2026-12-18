# Ticket 27: KTX2 vs WebP renders of the same face framing. Numbers per member and region, plus side-by-side crops with a x4 difference panel.
#   uv run -q --with numpy --with pillow --with scikit-image python -I comparar-caras.py <dir with the PNGs from caras.mjs fijo>
import sys, json
from pathlib import Path
import numpy as np
from PIL import Image
from skimage.metrics import structural_similarity as ssim

d = Path(sys.argv[1])
miembros = ['manager', 'hector', 'alejandro', 'diego']


def cargar(p):
    return np.asarray(Image.open(p).convert('RGB')).astype(np.float32)


def gris(a):
    return a @ np.array([0.299, 0.587, 0.114], dtype=np.float32)


out = {}
for ancho in ('1440', '390'):
    for fmt in ('ktx2', 'bc7'):
        for m in miembros:
            a, b = d / f'{ancho}-27-webp-{m}.png', d / f'{ancho}-27-{fmt}-{m}.png'
            if not (a.exists() and b.exists()):
                continue
            w, k = cargar(a), cargar(b)
            bg = np.median(np.concatenate([w[:8, :8].reshape(-1, 3), w[-8:, -8:].reshape(-1, 3)]), axis=0)
            masc = (np.abs(w - bg).sum(2) > 12) | (np.abs(k - bg).sum(2) > 12)
            ys, xs = np.where(masc)
            y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
            _, mapa = ssim(gris(w), gris(k), data_range=255, win_size=7, full=True)
            dif = np.abs(w - k).mean(2)
            h = masc.shape[0]
            ymid = y0 + (y1 - y0) // 3  # upper third of the figure's box: cap / hair; the rest: skin
            fila_idx = np.arange(h)[:, None]
            reg = {'todo': masc, 'parte_alta': masc & (fila_idx < ymid), 'parte_baja': masc & (fila_idx >= ymid)}
            fila = {}
            for n, r in reg.items():
                mse = float(((w - k) ** 2).mean(2)[r].mean())
                fila[n] = {'ssim': round(float(mapa[r].mean()), 4), 'psnr_db': round(float(10 * np.log10(255 ** 2 / max(mse, 1e-9))), 2),
                           'dif_media': round(float(dif[r].mean()), 2), 'dif_p99': round(float(np.percentile(dif[r], 99)), 1)}
            out[f'{ancho} {fmt} {m}'] = fila
            cw, ck = w[y0:y1, x0:x1], k[y0:y1, x0:x1]
            cd = np.clip(np.abs(cw - ck) * 4, 0, 255)
            Image.fromarray(np.concatenate([cw, ck, cd], axis=1).astype(np.uint8)).save(d / f'{ancho}-27-comparacion-{fmt}-{m}.png')
(d / 'caras-comparacion.json').write_text(json.dumps(out, indent=1))
print(len(out), 'pairs')
