# AI 로 한 장에 여러 개 그린 동그란 아이콘 자르기 (유저: 스킬 아이콘을 직업마다 한 장에 그려서 줌).
# 흰 바탕에서 동그라미들을 찾아(가로·세로 빈 줄로 나눔) 하나씩 잘라 동그랗게 가장자리를 다듬고 같은 크기로 줄인다.
#
# blender --background --factory-startup --python tools/blender/icon_grid.py -- <원본> <출력폴더> <크기px> <이름1,이름2,...>
#   이름 순서 = 왼쪽 위부터 오른쪽으로, 그다음 줄. 출력: <출력폴더>/<이름>.png

import math
import os
import sys

import bpy
import numpy as np

_a = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, SIZE, NAMES = _a[:4]
# item = 동그랗게 자르지 않고 흰 바탕만 지움 (아이템 그림)
ITEM = 'item' in _a[4:]
SIZE = int(SIZE)
NAMES = NAMES.split(',')
os.makedirs(OUT, exist_ok=True)

im = bpy.data.images.load(SRC)
W, H = im.size
px = np.array(im.pixels[:], dtype=np.float32).reshape(H, W, 4)[::-1].copy()  # 위가 0번 줄
bpy.data.images.remove(im)
ink = (px[..., :3].min(axis=2) < 0.82) & (px[..., 3] > 0.5)  # 흰 바탕이 아닌 곳


def runs(v, min_len):
    """1차원 참/거짓에서 참이 이어지는 구간들 (짧은 잡티는 버림)"""
    out, start = [], None
    for i, x in enumerate(list(v) + [False]):
        if x and start is None:
            start = i
        elif not x and start is not None:
            if i - start >= min_len:
                out.append((start, i))
            start = None
    return out


rows = runs(ink.sum(axis=1) > W * 0.01, H * 0.05)
cells = []
for y0, y1 in rows:
    band = ink[y0:y1]
    for x0, x1 in runs(band.sum(axis=0) > (y1 - y0) * 0.02, W * 0.03):
        # 동그라미 칸 안에서 다시 위아래 범위
        sub = ink[y0:y1, x0:x1]
        ys = np.where(sub.sum(axis=1) > (x1 - x0) * 0.02)[0]
        cells.append((x0, y0 + ys.min(), x1, y0 + ys.max() + 1))
# grid=5x2: 비스듬한 그림이 서로 겹쳐 빈 줄로 안 나뉠 때 — 똑같은 칸으로 나눈 뒤 칸 안에서 그림 범위만
GRID = next((x[5:] for x in _a[4:] if x.startswith('grid=')), None)
if GRID:
    gc, gr = (int(v) for v in GRID.split('x'))
    cells = []
    for r_ in range(gr):
        for c_ in range(gc):
            X0, X1, Y0, Y1 = W * c_ // gc, W * (c_ + 1) // gc, H * r_ // gr, H * (r_ + 1) // gr
            sub = ink[Y0:Y1, X0:X1]
            ys, xs = np.where(sub)
            if len(ys): cells.append((X0 + xs.min(), Y0 + ys.min(), X0 + xs.max() + 1, Y0 + ys.max() + 1))
print('FOUND', len(cells), 'NAMES', len(NAMES))

for (x0, y0, x1, y1), name in zip(cells, NAMES):
    crop = px[y0:y1, x0:x1].copy()
    h, w = crop.shape[:2]
    cx, cy, r = w / 2, h / 2, min(w, h) / 2 - 1.5  # 가장자리 흰 테두리가 남지 않게 살짝 안쪽
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt((xx + 0.5 - cx) ** 2 + (yy + 0.5 - cy) ** 2)
    if ITEM:
        # 흰 바탕 지우기 (이미 투명하면 그대로): 밝고 색이 없는 곳일수록 투명하게
        mn = crop[..., :3].min(axis=2)
        crop[..., 3] = np.minimum(crop[..., 3], np.clip((0.93 - mn) / 0.08, 0, 1))
    else:
        crop[..., 3] = np.clip(r - d, 0, 1)  # 부드러운 동그란 가장자리
    # 정사각형으로 맞춘 뒤 줄이기 (Blender 크기 바꾸기)
    side = max(w, h)
    sq = np.zeros((side, side, 4), np.float32)
    sq[(side - h) // 2:(side - h) // 2 + h, (side - w) // 2:(side - w) // 2 + w] = crop
    o = bpy.data.images.new(name, side, side, alpha=True)
    o.pixels[:] = sq[::-1].ravel()
    o.scale(SIZE, SIZE)
    o.filepath_raw = os.path.join(OUT, name + '.png')
    o.file_format = 'PNG'
    o.save()
print('DONE')
