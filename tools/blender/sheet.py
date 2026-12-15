# 확인용 모아보기: 폴더의 PNG들을 게임 바닥 타일 위에 격자로 놓는다 (게임 1배 크기 → 보기용 2배 확대).
# blender --background --factory-startup --python tools/blender/sheet.py -- <그림폴더> <바닥타일.png> <출력.png> [열 수]

import os
import sys

import bpy
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, TILES, OUT = argv[0], argv[1], argv[2]
COLS = int(argv[3]) if len(argv) > 3 else 8


def load(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    return np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1]


def paste(canvas, img, cx, bottom):
    h, w = img.shape[:2]
    x0, y0 = int(cx - w / 2), int(bottom - h)
    ys, xs = max(0, -y0), max(0, -x0)
    ye, xe = min(h, canvas.shape[0] - y0), min(w, canvas.shape[1] - x0)
    if ys >= ye or xs >= xe:
        return
    src = img[ys:ye, xs:xe]
    a = src[..., 3:4]
    dst = canvas[y0 + ys:y0 + ye, x0 + xs:x0 + xe, :3]
    canvas[y0 + ys:y0 + ye, x0 + xs:x0 + xe, :3] = src[..., :3] * a + dst * (1 - a)


files = sorted(f for f in os.listdir(SRC) if f.endswith('.png'))
cell_w, cell_h = int(os.environ.get("CW", 130)), int(os.environ.get("CH", 190))
rows = (len(files) + COLS - 1) // COLS
W, H = cell_w * COLS, cell_h * rows
canvas = np.zeros((H, W, 4), np.float32)
canvas[..., 3] = 1
tiles = load(TILES)
tile = tiles[:, :tiles.shape[1] // 4]
th = tile.shape[0]
for gy in range(-2, H // 18 + 3):
    for gx in range(-2, W // 72 + 3):
        paste(canvas, tile, gx * 72 + (36 if gy % 2 else 0), gy * 18 + th)
for i, f in enumerate(files):
    img = load(os.path.join(SRC, f))
    paste(canvas, img, (i % COLS) * cell_w + cell_w / 2, (i // COLS) * cell_h + cell_h - 14)
big = np.repeat(np.repeat(canvas, 2, 0), 2, 1)
out = bpy.data.images.new('sheet', big.shape[1], big.shape[0], alpha=True)
out.pixels = big[::-1].ravel()
out.filepath_raw = OUT
out.file_format = 'PNG'
out.save()
print('SAVED', OUT, files)
