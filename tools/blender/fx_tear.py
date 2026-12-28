# 공간이 갈라진 틈 (균열의 군주 등장): 칼로 그은 가는 금 → 양쪽으로 벌어져 어두운 속이 보임. 계산으로 그린 장면 묶음.
# blender --background --factory-startup --python tools/blender/fx_tear.py -- <출력폴더>
# → public/art/bossfx/bfx_tear (4×3칸). 불투명한 속 + 바깥 빛이라 보통 섞기로 그린다.
import json
import math
import os
import sys

import bpy
import numpy as np

OUT = sys.argv[sys.argv.index('--') + 1]
W, H, N = 200, 380, 12
SS = 2


def noise(w, h, cx, cy, seed):
    """부드러운 결 (격자 값 사이를 매끈하게 이음)"""
    r = np.random.RandomState(seed).rand(cy + 2, cx + 2)
    x = np.linspace(0, cx, w, endpoint=False)
    y = np.linspace(0, cy, h, endpoint=False)
    xi, yi = x.astype(int), y.astype(int)
    fx, fy = x - xi, y - yi
    fx, fy = fx * fx * (3 - 2 * fx), (fy * fy * (3 - 2 * fy))[:, None]
    a = r[yi][:, xi] * (1 - fx) + r[yi][:, xi + 1] * fx
    b = r[yi + 1][:, xi] * (1 - fx) + r[yi + 1][:, xi + 1] * fx
    return a * (1 - fy) + b * fy


def ridge(h, seed, pts):
    """들쭉날쭉한 가장자리: 꺾인 선 + 잔 톱니"""
    r = np.random.RandomState(seed)
    ys = np.sort(np.concatenate([[0, 1], r.rand(pts)]))
    big = np.interp(np.linspace(0, 1, h), ys, r.rand(pts + 2))
    ys2 = np.sort(np.concatenate([[0, 1], r.rand(pts * 4)]))
    return big * 0.75 + np.interp(np.linspace(0, 1, h), ys2, r.rand(pts * 4 + 2)) * 0.25


def field(left, right, on):
    """틈 가장자리까지의 진짜 거리 (+ 안쪽, - 바깥쪽). 이웃 줄까지 봐서 꺾인 곳도 매끈하게"""
    lo, hi = np.where(on, left, 1e4), np.where(on, right, -1e4)
    o = np.full((h, w), 1e9)
    i = np.full((h, w), 1e9)
    for k in range(-REACH, REACH + 1):
        j = np.clip(np.arange(h) + k, 0, h - 1)
        dy = abs(k) / SS
        a = np.maximum(np.maximum(lo[j][:, None] - X[None, :], X[None, :] - hi[j][:, None]), 0)
        o = np.minimum(o, np.hypot(np.where(on[j][:, None], a, 1e6), dy))
        b = np.maximum(np.minimum(X[None, :] - lo[j][:, None], hi[j][:, None] - X[None, :]), 0)
        i = np.minimum(i, np.hypot(b, dy))
    return np.where(o > 0, -o, i)


w, h = W * SS, H * SS
REACH = 44 * SS
X = (np.arange(w) + 0.5) / SS - W / 2
v = (np.arange(h) + 0.5) / h
mid = (ridge(h, 3, 7) - 0.5) * 26                    # 틈의 가운데 선이 조금씩 꺾임
mid = mid * np.sin(v * math.pi) ** 0.5
L, R = 0.55 + 0.9 * ridge(h, 11, 9), 0.55 + 0.9 * ridge(h, 23, 9)
prof = np.clip(1 - np.abs(2 * (v - 0.06) / 0.88 - 1) ** 2.2, 0, 1) ** 0.9
prof[(v < 0.06) | (v > 0.94)] = 0
frames = []
for f in range(N):
    q = f / (N - 1)
    o = 0.02 + 0.98 * (q * q * (3 - 2 * q))
    hw = 40 * o
    left, right = mid - prof * hw * L - 0.6 * (prof > 0), mid + prof * hw * R + 0.6 * (prof > 0)
    d = field(left, right, prof > 0)
    inside = np.clip(d * 1.6 + 0.5, 0, 1)
    # 속: 거의 검은 보라, 안쪽으로 빨려드는 옅은 결
    nx = noise(w, h, 5, 7, 5)
    sw = noise(w, h, 9, 12, 7 + f // 4)
    sw = np.roll(sw, int(f * 5), 0)
    neb = np.clip(nx * 0.7 + sw * 0.6 - 0.62, 0, 1) * 1.5
    deep = np.clip(d / 26, 0, 1)
    col = np.stack([0.035 + neb * 0.34, 0.008 + neb * 0.08, 0.075 + neb * 0.62], -1) * (0.55 + 0.45 * deep)[..., None]
    # 가장자리: 얇고 흰 선 → 보라 빛
    rim = np.exp(-np.abs(d) / 1.3)
    halo_in = np.exp(-np.clip(d, 0, None) / 7) * inside
    col = col + halo_in[..., None] * np.array([0.42, 0.12, 0.72]) * 0.8 + rim[..., None] * np.array([0.8, 0.62, 0.95])
    out = np.clip(-d, 0, None)
    glow = np.exp(-out / 5) * 0.6 + np.exp(-out / 17) * 0.34
    fade = np.clip((W / 2 - np.abs(X)) / 14, 0, 1)[None, :] * np.clip(np.minimum(v, 1 - v) * H / 12, 0, 1)[:, None]
    a = np.maximum(inside * 0.98, np.clip(glow * (0.75 + 0.25 * nx), 0, 1) * fade)
    a = np.maximum(a, np.clip(rim, 0, 1))
    gcol = np.array([0.62, 0.2, 1.0]) + np.exp(-out / 3)[..., None] * np.array([0.35, 0.5, 0.0])
    rgb = np.where((inside > 0.5)[..., None], col, gcol * (1 - rim[..., None]) + rim[..., None])
    im = np.concatenate([np.clip(rgb, 0, 1), a[..., None]], -1)
    pm = im[..., :3] * im[..., 3:]
    pm = pm.reshape(H, SS, W, SS, 3).mean((1, 3))
    al = im[..., 3].reshape(H, SS, W, SS).mean((1, 3))
    frames.append(np.concatenate([pm / np.maximum(al, 1e-4)[..., None], al[..., None]], -1))
COLS = 4
sheet = np.concatenate([np.concatenate(frames[r:r + COLS], 1) for r in range(0, N, COLS)], 0).astype(np.float32)
im = bpy.data.images.new('t', sheet.shape[1], sheet.shape[0], alpha=True)
im.pixels.foreach_set(np.flipud(sheet).ravel())
im.filepath_raw = os.path.join(OUT, 'bfx_tear.webp')
im.file_format = 'WEBP'
im.save(quality=88)
fr = {f'tear_{i}': {'frame': {'x': i % COLS * W, 'y': i // COLS * H, 'w': W, 'h': H}, 'rotated': False, 'trimmed': False, 'spriteSourceSize': {'x': 0, 'y': 0, 'w': W, 'h': H}, 'sourceSize': {'w': W, 'h': H}} for i in range(N)}
json.dump({'frames': fr, 'meta': {'image': 'bfx_tear.webp', 'size': {'w': sheet.shape[1], 'h': sheet.shape[0]}, 'scale': '1', 'seq': {'tear': {'n': N, 'foot': 0.06, 's': 1}}}}, open(os.path.join(OUT, 'bfx_tear.json'), 'w'))
print('OUT', sheet.shape)
