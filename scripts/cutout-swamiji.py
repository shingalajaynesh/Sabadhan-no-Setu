"""Cuts Swamiji's portrait out of the official poster (removes the teal panel, light band and gold rule).

Background = pixels connected to the image border that look like poster background.
Output: public/brand/swamiji-cutout.png (2x upscaled, soft edge).
Run: python -I scripts/cutout-swamiji.py
"""
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

root = Path(__file__).resolve().parent.parent
poster = Image.open(root / "public" / "brand" / "poster.jpg").convert("RGB")
crop = poster.crop((860, 432, 1440, 1250))
a = np.asarray(crop).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]

teal = (r < 70) & (b - r > 35) & (g - r > 25)
light = (r > 185) & (b - r >= 12) & (g - r >= 6)
gold_rule = (abs(r - 200) < 45) & (abs(g - 154) < 45) & (b < 120) & (np.arange(a.shape[0])[:, None] < 60)
bgish = teal | light | gold_rule

h, w = bgish.shape
bg = np.zeros_like(bgish)
q = deque()
for x in range(w):
    for y in (0, h - 1):
        if bgish[y, x]:
            bg[y, x] = True
            q.append((y, x))
for y in range(h):
    for x in (0, w - 1):
        if bgish[y, x] and not bg[y, x]:
            bg[y, x] = True
            q.append((y, x))
while q:
    y, x = q.popleft()
    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        ny, nx = y + dy, x + dx
        if 0 <= ny < h and 0 <= nx < w and bgish[ny, nx] and not bg[ny, nx]:
            bg[ny, nx] = True
            q.append((ny, nx))

alpha_arr = np.where(bg, 0, 255).astype("uint8")

# Top band: the poster's gold rule, panel edge and leaf ornaments cross the turban here.
# Keep only the turban (orange) span per row, and paint over the stripes inside it with turban colour.
orange = (r > 190) & (g > 110) & (g < 215) & (b < 150) & (r - b > 90)
TOP = 100

# Trace the turban outline bottom-up: below TOP the background mask is reliable, and going up
# the turban only gets narrower, so each row is bounded by the row beneath it.
row_fg = np.where(alpha_arr[TOP] > 0)[0]
bx0, bx1 = int(row_fg.min()), int(row_fg.max())
fixed = a.copy()
ended = False
for y in range(TOP - 1, -1, -1):
    xs = np.where(orange[y])[0]
    rule_row = len(xs) > 0.8 * w
    inside = xs[(xs >= bx0 - 2) & (xs <= bx1 + 2)]
    if ended or (not rule_row and len(inside) < 4):
        ended = True
        alpha_arr[y, :] = 0
        continue
    if not rule_row:
        bx0, bx1 = int(inside.min()), int(inside.max())
    alpha_arr[y, :bx0] = 0
    alpha_arr[y, bx1 + 1 :] = 0
    last = a[y, bx0]
    for x in range(bx0, bx1 + 1):
        if orange[y, x]:
            last = a[y, x]
        else:
            fixed[y, x] = last
        alpha_arr[y, x] = 255
crop = Image.fromarray(fixed.astype("uint8"))
alpha = Image.fromarray(alpha_arr)
# close tiny holes, then feather the edge slightly
alpha = alpha.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(0.9))
rgba = crop.copy()
rgba.putalpha(alpha)
W, H = rgba.size
up = rgba.resize((W * 2, H * 2), Image.LANCZOS)
rgb = up.convert("RGB").filter(ImageFilter.UnsharpMask(radius=1.6, percent=60, threshold=3))
rgb.putalpha(up.getchannel("A"))
bbox = rgb.getchannel("A").getbbox()
rgb = rgb.crop(bbox)
out = root / "public" / "brand" / "swamiji-cutout.png"
rgb.save(out, optimize=True)
print("saved", out.name, rgb.size)
