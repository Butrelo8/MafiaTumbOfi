from collections import Counter
from pathlib import Path

from PIL import Image

root = Path(__file__).parent
for label, tag in (("today", "hoy"), ("A", "a"), ("B", "b"), ("C", "c")):
    image = Image.open(root / f"{tag}-390.png").convert("RGB")
    crop = image.crop((140, 380, 325, 510))
    rgb, count = Counter(crop.get_flattened_data()).most_common(1)[0]
    print(f"{label}: {rgb} {100 * count / (crop.width * crop.height):.2f}%")
