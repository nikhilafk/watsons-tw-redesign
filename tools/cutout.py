"""Product cutouts with ISNet (general-use) via onnxruntime only.
Usage: python -I tools/cutout.py <in.jpg> <out.png> [--pad 0.06] [--size 900]
Writes a tightly-cropped RGBA PNG (product on transparent background)."""
import sys, pathlib
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

MODEL = pathlib.Path(__file__).resolve().parent / 'models' / 'isnet-general-use.onnx'
_sess = None

def session():
    global _sess
    if _sess is None:
        _sess = ort.InferenceSession(str(MODEL), providers=['CPUExecutionProvider'])
    return _sess

def mask_for(img: Image.Image) -> Image.Image:
    s = session()
    x = img.convert('RGB').resize((1024, 1024), Image.LANCZOS)
    a = np.asarray(x).astype(np.float32) / 255.0
    a = (a - 0.5) / 1.0
    a = a.transpose(2, 0, 1)[None]
    out = s.run(None, {s.get_inputs()[0].name: a})[0][:, 0, :, :]
    m = out[0]
    m = (m - m.min()) / max(m.max() - m.min(), 1e-6)
    mk = Image.fromarray((m * 255).astype(np.uint8), 'L').resize(img.size, Image.LANCZOS)
    return mk

def cutout(src, dst, pad=0.06, size=900):
    img = Image.open(src).convert('RGB')
    mk = mask_for(img)
    # Tighten soft halos a little and smooth the edge.
    arr = np.asarray(mk).astype(np.float32)
    arr = np.clip((arr - 30) * (255 / 200), 0, 255).astype(np.uint8)
    mk = Image.fromarray(arr, 'L').filter(ImageFilter.GaussianBlur(0.6))
    rgba = img.copy(); rgba.putalpha(mk)
    bbox = Image.fromarray((np.asarray(mk) > 40).astype(np.uint8) * 255).getbbox()
    if not bbox:
        print('EMPTY', src); return False
    l, t, r, b = bbox
    w, h = r - l, b - t
    p = int(max(w, h) * pad)
    rgba = rgba.crop((max(l - p, 0), max(t - p, 0), min(r + p, img.width), min(b + p, img.height)))
    rgba.thumbnail((size, size), Image.LANCZOS)
    rgba.save(dst)
    cov = (np.asarray(mk) > 128).mean()
    print(f'ok {pathlib.Path(dst).name} {rgba.size[0]}x{rgba.size[1]} coverage={cov:.2f}')
    return True

if __name__ == '__main__':
    args = sys.argv[1:]
    pad = float(args[args.index('--pad') + 1]) if '--pad' in args else 0.06
    size = int(args[args.index('--size') + 1]) if '--size' in args else 900
    pairs = [a for a in args if not a.startswith('--') and not a.replace('.', '').isdigit()]
    for i in range(0, len(pairs), 2):
        cutout(pairs[i], pairs[i + 1], pad, size)
