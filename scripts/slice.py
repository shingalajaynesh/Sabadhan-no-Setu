"""Cut a tall full-page screenshot into viewable slices. Usage: python -I scripts/slice.py <png> <width> <slice_height_css>"""
import sys
from pathlib import Path

from PIL import Image

src = Path(sys.argv[1])
target_w = int(sys.argv[2]) if len(sys.argv) > 2 else 390
slice_h = int(sys.argv[3]) if len(sys.argv) > 3 else 850
im = Image.open(src).convert("RGB")
scale = target_w / im.width
im = im.resize((target_w, int(im.height * scale)))
n = 0
for top in range(0, im.height, slice_h):
    im.crop((0, top, target_w, min(im.height, top + slice_h))).save(src.with_name(f"{src.stem}_s{n}.jpg"), quality=82)
    n += 1
print(src.stem, n, "slices", im.size)
