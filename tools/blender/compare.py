# 비교 이미지: 게임 바닥 타일 위에 [지금 그림 | Blender 그림]을 게임 크기(1배)로 나란히 놓는다.
# blender --background --factory-startup --python tools/blender/compare.py -- <옛그림폴더> <새그림폴더> <출력.png> 이름1 이름2 ...
# 이름은 "옛파일:새파일" (예: tomb:tomb rock_0:rock). 새 그림은 2배 해상도라 절반으로 줄여 놓는다.

import os
import sys

import bpy
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
OLD, NEW, OUT = argv[0], argv[1], argv[2]
PAIRS = [a.split(':') for a in argv[3:]]


def load(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    return px[::-1]  # 위가 0행


def half(px):
    h, w = px.shape[0] // 2 * 2, px.shape[1] // 2 * 2
    p = px[:h, :w]
    # 알파 가중 평균
    a = p[..., 3:4]
    rgb = (p[..., :3] * a).reshape(h // 2, 2, w // 2, 2, 3).sum((1, 3))
    aa = a.reshape(h // 2, 2, w // 2, 2, 1).sum((1, 3))
    out = np.zeros((h // 2, w // 2, 4), np.float32)
    out[..., :3] = np.where(aa > 0, rgb / np.maximum(aa, 1e-6), 0)
    out[..., 3:4] = aa / 4
    return out


def paste(canvas, img, cx, bottom):
    h, w = img.shape[:2]
    x0, y0 = int(cx - w / 2), int(bottom - h)
    for y in range(h):
        yy = y0 + y
        if yy < 0 or yy >= canvas.shape[0]:
            continue
        x1, x2 = max(0, x0), min(canvas.shape[1], x0 + w)
        if x1 >= x2:
            continue
        src = img[y, x1 - x0:x2 - x0]
        a = src[:, 3:4]
        canvas[yy, x1:x2, :3] = src[:, :3] * a + canvas[yy, x1:x2, :3] * (1 - a)


tiles = load(os.path.join(OLD, 'tiles.png'))
tile = tiles[:, :tiles.shape[1] // 4]  # 첫 번째 바닥 타일 (마름모)
cell_w = 170
W = cell_w * len(PAIRS) * 2 + 40
H = 220
canvas = np.zeros((H, W, 4), np.float32)
canvas[..., :3] = 0.05
canvas[..., 3] = 1
# 바닥: 쿼터뷰 마름모 타일 깔기
th, tw = tile.shape[:2]
for gy in range(-2, H // 18 + 3):
    for gx in range(-2, W // 36 + 3):
        cx = gx * 72 + (36 if gy % 2 else 0)
        paste(canvas, tile, cx, gy * 18 + th)
# 왼쪽 묶음 = 지금 그림, 오른쪽 묶음 = Blender
n = len(PAIRS)
for i, (old, new) in enumerate(PAIRS):
    o = load(os.path.join(OLD, old + '.png'))
    nw = half(load(os.path.join(NEW, new + '.png')))
    paste(canvas, o, 20 + cell_w * i + cell_w / 2, H - 30)
    paste(canvas, nw, 20 + cell_w * (n + i) + cell_w / 2, H - 30)
# 가운데 구분선
mid = 20 + cell_w * n
canvas[:, mid - 1:mid + 1, :3] = (0.8, 0.6, 0.2)
# 보기 좋게 2배 확대 (최근접)
big = np.repeat(np.repeat(canvas, 2, 0), 2, 1)
out = bpy.data.images.new('cmp', big.shape[1], big.shape[0], alpha=True)
out.pixels = big[::-1].ravel()
out.filepath_raw = OUT
out.file_format = 'PNG'
out.save()
print('SAVED', OUT)
