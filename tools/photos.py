"""Optimise the album photos into sized AVIF/WebP/JPG sets.

usage: python3 tools/photos.py <source-folder>
Reads tools/photo-map.json (source filename -> slug, album, alt) and writes
src/assets/img/<slug>-<w>.{avif,webp} + <slug>-1200.jpg, then
src/data/photos.json with real sizes for the build.
"""
import json, os, sys
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src/assets/img')
STEPS = [640, 1200, 1800]

def one(args):
    src, slug = args
    im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
    W, H = im.size
    widths = sorted({min(s, W) for s in STEPS})
    made = []
    for w in widths:
        r = im if w == W else im.resize((w, round(H * w / W)), Image.LANCZOS)
        r.save(f'{OUT}/{slug}-{w}.webp', 'WEBP', quality=82, method=5)
        r.save(f'{OUT}/{slug}-{w}.avif', 'AVIF', quality=62, speed=6)
        made.append(w)
    jw = min(1200, W)
    j = im if jw == W else im.resize((jw, round(H * jw / W)), Image.LANCZOS)
    j.save(f'{OUT}/{slug}-1200.jpg', 'JPEG', quality=82, optimize=True, progressive=True)
    return slug, W, H, made

if __name__ == '__main__':
    srcdir = sys.argv[1]
    m = json.load(open(os.path.join(ROOT, 'tools/photo-map.json')))
    jobs = [(os.path.join(srcdir, f), v['slug']) for f, v in m.items()]
    meta = {}
    with ProcessPoolExecutor() as ex:
        for slug, W, H, made in ex.map(one, jobs):
            meta[slug] = (W, H, made)
    photos = []
    for f, v in m.items():
        W, H, made = meta[v['slug']]
        tw = made[-1]
        photos.append({'image': 'img:' + v['slug'], 'album': v['album'], 'alt': v['alt'],
                       'w': tw, 'h': round(H * tw / W), 'widths': made})
    json.dump(photos, open(os.path.join(ROOT, 'src/data/photos.json'), 'w'), indent=1, ensure_ascii=False)
    print(len(photos), 'photos')
