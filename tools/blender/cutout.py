# AI로 만든 UI 그림 다듬기 (유저 결정 A: UI는 AI 그림 + 다듬어서 넣기).
# 흰(또는 분홍) 배경을 지우고, 고리·액자는 가운데 구멍도 비우고, 내용에 맞게 잘라 원하는 크기로 줄인다.
# 원본은 art_src/ui/ 에 둔다. Blender 는 그림 읽기·쓰기·크기 바꾸기에만 쓴다 (창 없이).
#
# blender --background --factory-startup --python tools/blender/cutout.py -- <원본> <출력.png> <모드> <긴 변 px>
#   모드: ring  = 바깥 + 가운데 둥근 구멍 비움 (구슬·스킬 고리)
#         frame = 바깥 + 가운데 네모 구멍 비움 (칸·창 테두리). 구멍 안 얼룩도 통째로 지움
#         solid = 바깥만 비움 (아래 띠)
#   옵션: crop=0.5,1   = 가로로 이 비율 구간만 (한 장에 두 그림이 나온 경우)
#         cropy=0,0.5 = 세로로 이 비율 구간만 (한 장에 2x2 로 나온 경우 crop 과 같이)
#         checker=1  = 투명 표시 바둑판 무늬가 그림에 그려져 있을 때 (막힌 구멍 안의 무늬도 지움)
#         faint=0.3  = 이보다 옅은 투명 얼룩은 지움 (투명 배경에 희미한 점이 남은 그림)
#         bright=1.3 = 밝게 (작게 쓰는 아이콘이 어둠에 묻히지 않게)
#         mul=1.6,1.25,0.6 = 색 곱하기 (갈색 동전 → 금색)
#         tint=0.6,0.12,0.1 = 색을 곱해 물들임 (예: 보통 버튼 → 피가 밴 강조 버튼)
# 끝에 구멍 크기를 출력한다 (data/art.ts UI_ART 에 맞춤).

import sys

import bpy
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
SRC, OUT, MODE, SIZE = argv[0], argv[1], argv[2], int(argv[3])
OPT = dict(a.split('=', 1) for a in argv[4:] if '=' in a)

img = bpy.data.images.load(SRC)
w, h = img.size
px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)[::-1].copy()  # 위가 0번 줄
if 'crop' in OPT:
    c0, c1 = (float(v) for v in OPT['crop'].split(','))
    px = px[:, int(w * c0):int(w * c1)].copy()
    h, w = px.shape[:2]
if 'cropy' in OPT:
    c0, c1 = (float(v) for v in OPT['cropy'].split(','))
    px = px[int(h * c0):int(h * c1)].copy()
    h, w = px.shape[:2]
if 'faint' in OPT:
    px[px[..., 3] < float(OPT['faint']), 3] = 0.0
print('CORNER_ALPHA', px[0, 0, 3], px[-1, -1, 3])
rgb = px[..., :3]
lum = rgb.mean(axis=2)
sat = rgb.max(axis=2) - rgb.min(axis=2)
magenta = (rgb[..., 0] > 0.8) & (rgb[..., 2] > 0.8) & (rgb[..., 1] < 0.3)
bgish = ((lum > 0.86) & (sat < 0.12)) | magenta  # 배경 후보: 거의 흰색(또는 분홍)


def flood(seed_mask, allowed):
    """seed 에서 allowed 를 따라 번지는 영역 (넘파이 팽창 반복)"""
    m = seed_mask & allowed
    while True:
        g = m.copy()
        g[1:] |= m[:-1]
        g[:-1] |= m[1:]
        g[:, 1:] |= m[:, :-1]
        g[:, :-1] |= m[:, 1:]
        g &= allowed
        if (g == m).all():
            return m
        m = g


# 이미 투명 배경이면 (AI 도구가 투명으로 준 경우) 그 투명을 그대로 쓴다
has_alpha = px[0, 0, 3] < 0.05 and px[-1, -1, 3] < 0.05
edge = np.zeros((h, w), bool)
edge[0, :] = edge[-1, :] = edge[:, 0] = edge[:, -1] = True
bg = px[..., 3] < 0.05 if has_alpha else flood(edge, bgish)

if 'checker' in OPT:
    light = (lum > 0.8) & (sat < 0.05)
    core = light.copy()  # 둘레 4px 까지 모두 무늬인 곳에서 시작 → 그림 속 작은 밝은 점은 안 지움
    for _ in range(4):
        core[1:-1, 1:-1] &= core[:-2, 1:-1] & core[2:, 1:-1] & core[1:-1, :-2] & core[1:-1, 2:]
    bg = flood(core | (edge & light), light)

cy, cx = h // 2, w // 2
hole = None
if MODE == 'ring' and not has_alpha:
    seed = np.zeros((h, w), bool)
    seed[cy - 2:cy + 3, cx - 2:cx + 3] = True
    bg |= flood(seed, bgish)
elif MODE == 'frame':
    # 가운데에서 바깥으로: 테두리(불투명하고 어둡지 않은 돌·뼈)를 처음 만나는 곳 = 구멍 가장자리. 구멍 안 얼룩은 통째로 지움
    solid = (px[..., 3] > 0.9) & (lum > 0.06)

    def reach(line):
        i = 0
        while i < len(line) and not line[i]:
            i += 1
        return i
    l = cx - reach(solid[cy, cx::-1]) + 1
    r = cx + reach(solid[cy, cx:]) - 1
    t = cy - reach(solid[cy::-1, cx]) + 1
    b = cy + reach(solid[cy:, cx]) - 1
    bg[t:b + 1, l:r + 1] = True
    hole = (l, t, r, b)

# 가장자리 부드럽게: 배경 바로 옆 1~2px 은 밝을수록 투명하게
alpha = np.where(bg, 0.0, 1.0).astype(np.float32)
near = np.zeros_like(bg)
for dy in (-2, -1, 0, 1, 2):
    for dx in (-2, -1, 0, 1, 2):
        near |= np.roll(np.roll(bg, dy, 0), dx, 1)
soft = near & ~bg
if has_alpha:
    # 원래 투명도를 살리고, 지운 구멍만 0
    alpha = np.where(bg, 0.0, px[..., 3]).astype(np.float32)
else:
    alpha[soft] = np.clip((1.0 - lum[soft]) / 0.75, 0.0, 1.0)
    # 반투명 가장자리 색은 어둡게 (흰 테두리 번짐 방지)
    px[soft, :3] = np.minimum(px[soft, :3], 0.25)
px[..., 3] = alpha

# 내용에 맞게 자르기 (고리·액자는 정사각형 유지)
ys, xs = np.where(alpha > 0.02)
y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
if MODE in ('ring', 'frame'):
    s = max(y1 - y0, x1 - x0)
    mx, my = (x0 + x1) // 2, (y0 + y1) // 2
    x0, y0 = mx - s // 2, my - s // 2
    x1, y1 = x0 + s, y0 + s
    pad = np.zeros((s, s, 4), np.float32)
    sy0, sx0 = max(0, y0), max(0, x0)
    sy1, sx1 = min(h, y1), min(w, x1)
    pad[sy0 - y0:sy1 - y0, sx0 - x0:sx1 - x0] = px[sy0:sy1, sx0:sx1]
    crop = pad
else:
    crop = px[y0:y1, x0:x1]
ch, cw = crop.shape[:2]
if 'tint' in OPT:
    # 어두운 돌만 물들이고 밝은 뼈는 그대로 (뼈까지 빨개지면 촌스러움)
    tc = np.array([float(v) for v in OPT['tint'].split(',')], np.float32)
    tc = tc / max(tc)
    lm = crop[..., :3].mean(axis=2, keepdims=True)
    wt = np.clip((0.5 - lm) / 0.35, 0.0, 1.0)
    crop[..., :3] = crop[..., :3] * (1 - wt) + np.clip(crop[..., :3].mean(axis=2, keepdims=True) * tc * 1.3, 0, 1) * wt

if 'bright' in OPT:
    crop[..., :3] = np.clip(crop[..., :3], 0, 1) ** 0.85 * float(OPT['bright'])
    crop[..., :3] = np.clip(crop[..., :3], 0, 1)

if 'mul' in OPT:
    crop[..., :3] = np.clip(crop[..., :3] * np.array([float(v) for v in OPT['mul'].split(',')], np.float32), 0, 1)

# 구멍 크기 (잘라낸 그림 기준 비율)
if MODE == 'ring':
    a = crop[..., 3]
    mid = ch // 2
    r = 0
    while r < cw // 2 and a[mid, cw // 2 + r] < 0.5:
        r += 1
    print(f'HOLE_RADIUS_FRAC {r / cw:.4f}  (그림 폭 ÷ 구멍 반지름 = {cw / max(1, r):.3f})')
elif MODE == 'frame':
    l, t, r_, b = hole
    print(f'HOLE_FRAC left {(l - x0) / cw:.4f} top {(t - y0) / ch:.4f} right {(x1 - 1 - r_) / cw:.4f} bottom {(y1 - 1 - b) / ch:.4f}  (그림 폭 ÷ 구멍 폭 = {cw / max(1, r_ - l):.3f})')

out = bpy.data.images.new('out', cw, ch, alpha=True)
out.pixels = crop[::-1].ravel()
k = SIZE / max(cw, ch)
if k < 1:
    out.scale(max(1, round(cw * k)), max(1, round(ch * k)))
print('SIZE', out.size[0], out.size[1])
out.filepath_raw = OUT
out.file_format = 'PNG'
out.save()
print('SAVED', OUT)
