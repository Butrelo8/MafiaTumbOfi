import sys
import numpy as np
from PIL import Image
a = Image.open(sys.argv[1]).convert("RGB"); b = Image.open(sys.argv[2]).convert("RGB")
w, h = a.size
box = (0, 1100, w, h)
ca, cb = a.crop(box), b.crop(box)
out = Image.new("RGB", (w * 2 + 10, ca.size[1]), (255, 0, 255))
out.paste(ca, (0, 0)); out.paste(cb, (w + 10, 0))
out = out.resize((out.size[0] // 2, out.size[1] // 2))
out.save(sys.argv[3])
