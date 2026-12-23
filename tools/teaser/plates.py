# Makes the room behind the glass: empty, Mary at the window, Mary close. Needs pillow.
#   python3 tools/teaser/plates.py <empty.webp> <her.webp> <her elsewhere.webp>
import os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
here = os.path.dirname(os.path.abspath(__file__)); size = (959, 571)
load = lambda p: Image.open(p).convert('RGB').resize(size, Image.LANCZOS)
lin = lambda i: (np.asarray(i, float) / 255) ** 2.2
empty, her, other = map(load, sys.argv[1:4])
# The empty room was shot from further back. Fit its window over the one she stands in, and keep the rest of her room.
def window(i):
    p = np.asarray(i, float)[100:395, 380:580]; w = p[..., 1] > 90
    x, y = np.flatnonzero(w.sum(0) > 12), np.flatnonzero(w.sum(1) > 12); return 380 + x[0], 100 + y[0], 381 + x[-1], 101 + y[-1]
ow, nw = window(other), window(empty); print('windows', ow, nw)
sx, sy = (nw[2] - nw[0]) / (ow[2] - ow[0]), (nw[3] - nw[1]) / (ow[3] - ow[1])
fit = empty.transform(size, Image.AFFINE, (sx, 0, nw[0] - ow[0] * sx, 0, sy, nw[1] - ow[1] * sy), Image.BICUBIC)
room = her.copy(); room.paste(fit.crop((410, 160, 565, 414)), (410, 160)); room.paste(other.crop((410, 414, 580, 571)), (410, 414)); empty = room
a, b = lin(empty), lin(her)
# Her outline, traced by hand.
X0, X1, TOP, BAR = 462, 566, 205, 416
edge = [(517,212),(511,213),(505,219),(502,228),(499,243),(495,255),(494,270),(487,273),(481,279),(477,292),(475,312),(472,335),(467,370),(474,373),(472,385),(475,395),(475,416),(554,416),(552,396),(559,391),(561,372),(557,335),(555,305),(553,290),(549,278),(544,270),(538,269),(538,255),(534,240),(531,224),(525,215)]
mask = Image.new('L', size); ImageDraw.Draw(mask).polygon(edge, fill=255); mask = mask.filter(ImageFilter.GaussianBlur(1))
# Moonlight only: her dress goes cold and dim, and no window shows through her.
l = np.minimum(b @ [.4, .5, .1], .045)[..., None]
def stand(scale, cx, top, dim):
    w, h = round((X1 - X0) * scale), round((BAR - TOP) * scale); box = (X0, TOP, X1, BAR)
    f = np.stack([np.asarray(Image.fromarray((l[..., 0] * c * dim).astype('float32')).crop(box).resize((w, h), Image.BICUBIC)) for c in (.72, .98, .98)], 2)
    m = np.asarray(mask.crop(box).resize((w, h), Image.BICUBIC), float)[..., None] / 255
    x = round(cx - w * (515 - X0) / (X1 - X0)); n = min(h, BAR - 2 - top); r = a.copy()
    r[top:top + n, x:x + w] = r[top:top + n, x:x + w] * (1 - m[:n]) + np.maximum(f[:n], 0) * m[:n]
    # The bar mirrors her instead of the window.
    d = r[BAR - 2:BAR + 34, x:x + w]; d *= 1 - .8 * m[n - 1:n]
    return r
def blur(im, radius):
    y, x = np.mgrid[-radius:radius + 1, -radius:radius + 1]; k = (x * x + y * y <= radius * radius + radius).astype(float); k /= k.sum()
    H, W = im.shape[:2]; p = np.pad(im, ((radius, radius), (radius, radius), (0, 0)), 'edge'); s = p.shape[:2]; o = np.zeros(s); o[:k.shape[0], :k.shape[1]] = k
    return np.stack([np.fft.irfft2(np.fft.rfft2(p[..., c]) * np.fft.rfft2(o), s)[2 * radius:2 * radius + H, 2 * radius:2 * radius + W] for c in range(3)], 2)
for name, im in (('none', a), ('far', stand(1.0, 508, 212, .8)), ('near', stand(1.75, 480, 186, 1.0))):
    for kind, radius in (('wide', 14), ('close', 5)):
        Image.fromarray((np.clip(blur(im, radius), 0, 1) ** (1 / 2.2) * 255 + .5).astype('uint8')).save(f'{here}/{name}-{kind}.jpg', quality=93)
