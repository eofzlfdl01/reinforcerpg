# 손에 든 무기 다시 그리기 (유저: 도끼가 지점토 같다, 활이 얇아서 안 보인다)
# 가방 아이템 그림(art_src/items)을 두께 있는 물건으로 만들어, 이미 찍어 둔 캐릭터 장면의 손 자리에 맞춰 그린다.
# 캐릭터 원본 3D 파일 없이 무기 층(hero_<직업>_w<단계>)만 새로 만들 수 있다. 손 자리 = weapon_poses.json
#
# 직업 = berserker archer paladin(철퇴) paladin_off(방패) mage(지팡이) necromancer(단검)
# blender --background --factory-startup --python tools/blender/weapon_skin.py -- <직업> <단계,단계> <game|portrait> <출력폴더> [장면,장면 = 시험]
import json
import os
import struct
import sys
import zlib

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.dirname(os.path.dirname(HERE))
HEROES = os.path.join(REPO, 'public', 'art', 'heroes')
ITEMS = os.path.join(REPO, 'art_src', 'items')
S45 = 2 ** -0.5

# 그림 속 자리 (시트 픽셀): box = 잘라낼 칸, a → b = 자루 아래 → 위 (활은 시위 아래 → 위), grip = 손 자리(자루 위 비율 / 활은 점)
#   len = a→b 의 게임 속 길이(미터), haft = 자루 굵기 비율, head = 날이 시작되는 높이(a→b 비율)
ART = {
    'berserker': ('25_items_axe_mace.webp', {
        1: dict(box=(0, 0, 340, 425), a=(42, 385), b=(182, 40), len=1.24, grip=0.29, haft=0.5, head=0.6),
        2: dict(box=(305, 0, 712, 430), a=(350, 388), b=(538, 25), len=1.34, grip=0.29, haft=0.5, head=0.56),
        3: dict(box=(700, 0, 1058, 432), a=(742, 402), b=(960, 12), len=1.5, grip=0.27, haft=0.52, head=0.5),
        4: dict(box=(1060, 0, 1402, 440), a=(1112, 405), b=(1336, 48), len=1.52, grip=0.29, haft=0.55, head=0.5),
        5: dict(box=(1385, 0, 1774, 442), a=(1428, 405), b=(1612, 60), len=1.5, grip=0.29, haft=0.55, head=0.5),
    }),
    'archer': ('26_items_staff_bow.webp', {
        1: dict(box=(60, 438, 335, 887), a=(135, 830), b=(305, 505), len=1.08, at=(142, 662), bend=0.6),
        2: dict(box=(395, 432, 690, 887), a=(470, 840), b=(640, 505), len=1.16, at=(472, 628), bend=0.6),
        3: dict(box=(725, 415, 1030, 887), a=(800, 850), b=(985, 475), len=1.34, at=(828, 632), bend=0.6),
        4: dict(box=(1065, 415, 1392, 887), a=(1175, 838), b=(1350, 485), len=1.3, at=(1198, 636), bend=0.6),
        5: dict(box=(1430, 412, 1760, 887), a=(1545, 845), b=(1718, 485), len=1.36, at=(1560, 632), bend=0.6),
    }),
    # 막대 종류: a → b = 손잡이 끝 → 머리 끝, neck = 머리가 시작되는 곳(비율), px = 머리 크기(픽셀/미터),
    #   zb·zn = 손잡이 끝·목의 게임 속 높이(손 = 0), haft = 자루 굵기 비율, R·T = 머리의 둥근 폭·두께
    'paladin': ('25_items_axe_mace.webp', {
        1: dict(box=(0, 450, 300, 887), a=(48, 848), b=(232, 474), px=590, neck=0.42, zb=-0.13, zn=0.17, haft=0.82, R=0.08, T=0.08),
        2: dict(box=(310, 440, 655, 887), a=(367, 845), b=(590, 462), px=560, neck=0.56, zb=-0.14, zn=0.33, haft=0.75, R=0.1, T=0.1, iron=0.65),
        3: dict(box=(655, 436, 1030, 887), a=(712, 842), b=(925, 462), px=540, neck=0.62, zb=-0.15, zn=0.4, haft=0.72, R=0.12, T=0.12, iron=0.65),
        4: dict(box=(1032, 440, 1398, 887), a=(1078, 846), b=(1268, 470), px=590, neck=0.6, zb=-0.16, zn=0.43, haft=0.74, R=0.05, T=0.09, cap=3, iron=0.6),
        5: dict(box=(1398, 436, 1774, 887), a=(1452, 836), b=(1628, 462), px=590, neck=0.62, zb=-0.17, zn=0.45, haft=0.76, R=0.07, T=0.1, cap=1.6),
    }),
    'mage': ('26_items_staff_bow.webp', {
        1: dict(box=(40, 0, 345, 440), a=(74, 426), b=(290, 14), px=480, neck=0.76, zb=-0.76, zn=0.56, haft=0.74, R=0.035, T=0.032),
        2: dict(box=(395, 0, 680, 440), a=(424, 428), b=(622, 14), px=440, neck=0.66, zb=-0.78, zn=0.56, haft=0.68, R=0.12, T=0.12),
        3: dict(box=(735, 0, 1035, 440), a=(764, 430), b=(964, 14), px=470, neck=0.63, zb=-0.8, zn=0.56, haft=0.68, R=0.05, T=0.045),
        4: dict(box=(1090, 0, 1395, 440), a=(1120, 432), b=(1312, 14), px=480, neck=0.58, zb=-0.82, zn=0.52, haft=0.7, R=0.05, T=0.045),
        5: dict(box=(1435, 0, 1774, 440), a=(1468, 432), b=(1692, 14), px=500, neck=0.52, zb=-0.84, zn=0.48, haft=0.66, R=0.06, T=0.055),
    }),
    'necromancer': ('27_items_dagger_shield.webp', {
        1: dict(box=(0, 0, 320, 430), a=(280, 32), b=(22, 420), px=940, zb=-0.12, R=0.03, T=0.018),
        2: dict(box=(350, 0, 690, 430), a=(642, 38), b=(372, 421), px=920, zb=-0.1, R=0.03, T=0.018),
        3: dict(box=(690, 0, 1035, 430), a=(1002, 28), b=(706, 423), px=880, zb=-0.1, R=0.03, T=0.02, clean=0.215),
        4: dict(box=(1050, 0, 1395, 430), a=(1340, 24), b=(1065, 423), px=820, zb=-0.09, R=0.03, T=0.02, clean=0.225),
        5: dict(box=(1410, 0, 1774, 440), a=(1734, 14), b=(1422, 438), px=820, zb=-0.1, R=0.03, T=0.022),
    }),
    # 방패: c = 가운데, tall = 게임 속 키(미터), back = 뒷면 색
    'paladin_off': ('27_items_dagger_shield.webp', {
        1: dict(box=(0, 500, 325, 845), c=(157, 672), h=326, tall=0.4, back=(0.2, 0.13, 0.08)),
        2: dict(box=(340, 485, 690, 850), c=(512, 667), h=342, tall=0.54, back=(0.19, 0.125, 0.08)),
        3: dict(box=(705, 435, 1025, 887), c=(862, 655), h=428, tall=0.76, back=(0.17, 0.12, 0.085)),
        4: dict(box=(1070, 420, 1370, 887), c=(1220, 652), h=455, tall=0.92, back=(0.16, 0.125, 0.1)),
        5: dict(box=(1395, 420, 1774, 887), c=(1590, 650), h=460, tall=1.0, back=(0.085, 0.065, 0.065)),
    }),
}


def load(p):
    im = bpy.data.images.load(p)
    im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    a = np.zeros(w * h * 4, np.float32)
    im.pixels.foreach_get(a)
    bpy.data.images.remove(im)
    return a.reshape(h, w, 4)[::-1].copy()


def save(p, a):
    """PNG 저장 (줄마다 가장 잘 줄어드는 방식을 골라 작게)"""
    q = np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    q[..., :3] = np.where(q[..., 3:] > 0, np.minimum((q[..., :3].astype(int) + 2) // 4 * 4, 255), 0)  # 눈에 안 띄게 색 단계만 줄임
    h, w = q.shape[:2]
    r = q.reshape(h, w * 4).astype(np.int16)
    up = np.vstack([np.zeros((1, w * 4), np.int16), r[:-1]])
    lf = np.hstack([np.zeros((h, 4), np.int16), r[:, :-4]])
    ul = np.hstack([np.zeros((h, 4), np.int16), up[:, :-4]])
    pa, pb, pc = np.abs(up - ul), np.abs(lf - ul), np.abs(lf + up - 2 * ul)
    pt = np.where((pa <= pb) & (pa <= pc), lf, np.where(pb <= pc, up, ul))
    F = np.stack([r, r - lf, r - up, r - (lf + up) // 2, r - pt]).astype(np.uint8)
    best = np.abs(F.astype(np.int8).astype(int)).sum(2).argmin(0)
    raw = np.hstack([best[:, None].astype(np.uint8), F[best, np.arange(h)]]).tobytes()
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    with open(p, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))


def atlas(name):
    return load(os.path.join(HEROES, name + '.png')), json.load(open(os.path.join(HEROES, name + '.json')))['frames']


def frame(at, f):
    px, fr = at
    r = fr[f]
    o = np.zeros((r['sourceSize']['h'], r['sourceSize']['w'], 4), np.float32)
    b, s = r['frame'], r['spriteSourceSize']
    o[s['y']:s['y'] + b['h'], s['x']:s['x'] + b['w']] = px[b['y']:b['y'] + b['h'], b['x']:b['x'] + b['w']]
    return o


def grow(m, n):
    """둥글게 n칸 넓히기"""
    for i in range(n):
        q = m.copy()
        q[1:] |= m[:-1]
        q[:-1] |= m[1:]
        q[:, 1:] |= m[:, :-1]
        q[:, :-1] |= m[:, 1:]
        if i % 2:
            q[1:, 1:] |= m[:-1, :-1]
            q[1:, :-1] |= m[:-1, 1:]
            q[:-1, 1:] |= m[1:, :-1]
            q[:-1, :-1] |= m[1:, 1:]
        m = q
    return m


def inside(m, n):
    """가장자리에서 몇 칸 안쪽인지 (n칸까지)"""
    d = np.zeros(m.shape, np.float32)
    k = m.copy()
    for _ in range(n):
        d += k
        k = ~grow(~k, 1)
    return d


def pick(img, x, y):
    x = np.clip(x, 0, img.shape[1] - 1.001)
    y = np.clip(y, 0, img.shape[0] - 1.001)
    x0, y0 = x.astype(int), y.astype(int)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    return (img[y0, x0] * (1 - fx) + img[y0, x0 + 1] * fx) * (1 - fy) + (img[y0 + 1, x0] * (1 - fx) + img[y0 + 1, x0 + 1] * fx) * fy


def biggest(m, c=4, part=0.05):
    """가장 큰 덩어리만 (잘라낼 때 묻어온 옆 그림·얼룩 제거). 빠르게 c칸씩 묶어서"""
    h, w = m.shape
    q = np.pad(m, ((0, -h % c), (0, -w % c)))
    q = q.reshape(q.shape[0] // c, c, -1, c).any((1, 3))
    lab = (np.arange(q.size).reshape(q.shape) + 1) * q
    while True:
        n = lab.copy()
        n[1:] = np.maximum(n[1:], n[:-1])
        n[:-1] = np.maximum(n[:-1], n[1:])
        n[:, 1:] = np.maximum(n[:, 1:], n[:, :-1])
        n[:, :-1] = np.maximum(n[:, :-1], n[:, 1:])
        n *= q
        if (n == lab).all():
            break
        lab = n
    v, k = np.unique(lab[q], return_counts=True)
    big = np.isin(lab, v[k > k.max() * part])
    return big.repeat(c, 0).repeat(c, 1)[:h, :w] & m


def soft(a, n, m=1):
    for _ in range(n):
        a = (a + np.roll(a, 1, 0) + np.roll(a, -1, 0) + np.roll(a, 1, 1) + np.roll(a, -1, 1)) / 5 * m
    return a


def shell(X, Y, Z, th, m, rgb, st, backs=None):
    """높이가 있는 그림 → 앞뒤 겉면 + 가파른 곳을 메운 점들. Y = 두께 가운데가 놓인 자리"""
    lum = soft(rgb.max(-1), 3)
    bump = th + (lum - lum.mean()) * 0.006
    hot = np.clip((rgb.max(-1) - rgb.min(-1) - 0.33) / 0.2, 0, 1)  # 진한 빛깔(보석·마법 빛)은 스스로 빛남
    pts, col, nor = [], [], []
    low = np.min([np.roll(th, 1, 0), np.roll(th, -1, 0), np.roll(th, 1, 1), np.roll(th, -1, 1)], 0)
    for s in (1, -1):
        c = rgb if s == 1 or backs is None else backs
        hh = hot if s == 1 or backs is None else hot * 0
        gz, gx = np.gradient(Y + s * (bump if c is rgb else th), st)
        N = np.stack([-gx * s, np.full(gx.shape, float(s)), -gz * s], -1)
        N /= np.linalg.norm(N, axis=-1, keepdims=True)
        k = 0
        while True:
            q = m & (th - low > k * st) if k else m
            if not q.any() or k > 90:
                break
            pts.append(np.stack([X[q], Y[q] + s * np.maximum(th[q] - k * st, 0), Z[q]], 1))
            nor.append(N[q])
            col.append(np.concatenate([c[q], hh[q][:, None]], 1))
            k += 1
    return np.concatenate(pts), np.concatenate(col), np.concatenate(nor), {'glow': True}


def build_rod(A, cell, dens):
    """철퇴·지팡이·단검: 자루는 가늘고 길게, 머리는 그림 비율 그대로 (그림이 늘 카메라를 보게 돌려 그림)"""
    a, b = np.array(A['a'], float) - A['box'][:2], np.array(A['b'], float) - A['box'][:2]
    L = np.linalg.norm(b - a)
    up = (b - a) / L
    right = np.array([-up[1], up[0]])
    st, px, nk = 1.0 / dens, A['px'], A.get('neck', 0)
    zb, hf = A['zb'], A.get('haft', 1)
    zn = A.get('zn', zb)
    X, Z = np.meshgrid(np.arange(-0.42, 0.42, st), np.arange(zb - 0.07, zn + (1 - nk) * L / px + 0.07, st))
    al = np.where(Z > zn, nk * L + (Z - zn) * px, (Z - zb) * (nk * L / (zn - zb) if nk else px))
    al = np.where(Z < zb, (Z - zb) * px, al)
    k = np.clip((Z - zn + 0.09) / 0.12, 0, 1)
    k = k * k * (3 - 2 * k)
    P = a + ((X * px / (hf + (1 - hf) * k))[..., None] * right + al[..., None] * up)
    ok = (P[..., 0] >= 0) & (P[..., 1] >= 0) & (P[..., 0] < cell.shape[1] - 1) & (P[..., 1] < cell.shape[0] - 1)
    t = pick(cell, P[..., 0], P[..., 1]) * ok[..., None]
    m = t[..., 3] > 0.5
    if 'clean' in A:  # 옆으로 피어오르는 연기는 빼고 칼만 (반대쪽 폭에 맞춤)
        w = np.where(m & (X < 0), -X, 0).max(1)
        w = np.convolve(w, np.ones(9) / 9, 'same')
        run = np.cumprod(np.where(X > 0.012, m, True), 1) > 0  # 칼 가운데에서 끊기지 않고 이어진 곳만
        m &= (X <= 0) | (run & (X < w[:, None])) | (Z < zb + A['clean'])
        m = biggest(m)
    rgb = t[..., :3] / np.maximum(t[..., 3:], 0.05)
    hd = k if nk else np.ones(X.shape)
    if A.get('iron'):  # 머리는 흙빛을 빼고 차가운 쇳빛으로
        q = (hd * A['iron'])[..., None]
        rgb = rgb * (1 - q) + rgb.mean(-1, keepdims=True) * np.array([0.95, 1.0, 1.07]) * q
    R, T = 0.026 + (A['R'] - 0.026) * hd, 0.026 + (A['T'] - 0.026) * hd
    d = inside(m, int(R.max() * dens) + 2) / dens
    th = soft(np.minimum(T * np.sqrt(1 - (1 - np.clip(d / R, 0, 1)) ** 2), d * A.get('cap', 1.15) + 0.004), 3, m)  # 가시는 가늘게
    return shell(X, X * 0, Z, th, m, rgb, st)


def build_shield(A, cell, dens):
    """방패: 앞면(+Y) = 가방 그림, 살짝 볼록하게. 뒷면 = 나무판·쇠 테·가죽끈"""
    c = np.array(A['c'], float) - A['box'][:2]
    st, px = 1.0 / dens, A['h'] / A['tall']
    g = np.arange(-0.6, 0.6, st)
    X, Z = np.meshgrid(g, g)
    P = c + np.stack([-X, -Z], -1) * px
    ok = (P[..., 0] >= 0) & (P[..., 1] >= 0) & (P[..., 0] < cell.shape[1] - 1) & (P[..., 1] < cell.shape[0] - 1)
    t = pick(cell, P[..., 0], P[..., 1]) * ok[..., None]
    m = t[..., 3] > 0.5
    rgb = t[..., :3] / np.maximum(t[..., 3:], 0.05)
    ins = inside(m, int(0.04 * dens) + 1) / dens
    th = soft(0.016 * np.sqrt(1 - (1 - np.clip(ins / 0.03, 0, 1)) ** 2), 2, m)
    wid = np.abs(X[m]).max()
    Y = -0.05 * (X / wid) ** 2
    back = np.ones(rgb.shape) * A['back']
    back *= (0.85 + 0.3 * soft(np.random.default_rng(3).random(X.shape[1])[None].repeat(3, 0), 2)[1][None])[..., None]
    back *= np.where(np.abs((X + 0.035) % 0.07 - 0.035) < 0.004, 0.45, 1)[..., None]
    for z in (-0.09, 0.09):  # 가죽끈
        back = np.where((np.abs(Z - z) < 0.02)[..., None], (0.13, 0.065, 0.035), back)
    back = np.where((ins < 0.022)[..., None], np.mean(rgb[m & (ins < 0.03)], 0) * 0.7, back)
    return shell(X, Y, Z, th, m, rgb, st, back)


def face(R, C, lim=0.7):
    """자루 방향은 그대로 두고, 그림 면이 카메라를 보게 축 둘레로 돌림. 카메라를 똑바로 향하면 뭉툭해 보여서 lim 까지만 눕힘"""
    d = C @ R[:, 2]
    s = np.hypot(d[0], d[1])
    if abs(d[2]) > lim and s > 1e-6:
        d = np.array([d[0] / s, d[1] / s, 0]) * (1 - lim * lim) ** 0.5 + (0, 0, lim * np.sign(d[2]))
    y = np.array([0, 0, 1.0]) - d[2] * d
    if np.linalg.norm(y) < 0.08:
        y = np.array([0, 1.0, 0]) - d[1] * d
    y = -y / np.linalg.norm(y)
    return C.T @ np.stack([np.cross(y, d), y, d], 1)


def build(cls, tier, dens):
    """그림 → 점 구름 (자리·색·면 방향). 무기 로컬: 자루 = +Z, 날·시위 쪽 = +X, 원점 = 손"""
    sheet, table = ART[cls]
    A = table[tier]
    if 'px' in A or 'tall' in A:
        cell = load(os.path.join(ITEMS, sheet))[A['box'][1]:A['box'][3], A['box'][0]:A['box'][2]].copy()
        cell[..., 3] *= biggest(cell[..., 3] > 0.5)
        g = cell[..., :3].mean(-1, keepdims=True)
        cell[..., :3] = np.clip(g + (cell[..., :3] - g) * SAT.get(cls, {}).get(tier, 1), 0, 1) * cell[..., 3:]  # 작게 보여도 빛깔이 남게 진하게
        return (build_rod if 'px' in A else build_shield)(A, cell, dens)
    img = load(os.path.join(ITEMS, sheet))
    x0, y0, x1, y1 = A['box']
    cell = img[y0:y1, x0:x1].copy()
    cell[..., 3] *= biggest(cell[..., 3] > 0.5)
    cell[..., :3] *= cell[..., 3:]
    a, b = np.array(A['a'], float) - (x0, y0), np.array(A['b'], float) - (x0, y0)
    up = (b - a) / np.linalg.norm(b - a)
    right = np.array([-up[1], up[0]])
    pxu = np.linalg.norm(b - a) / A['len']  # 그림 픽셀 / 미터
    o = a + (b - a) * A['grip'] if cls == 'berserker' else np.array(A['at'], float) - (x0, y0)
    st = 1.0 / dens
    X, Z = np.meshgrid(np.arange(-0.95, 0.95, st), np.arange(-1.05, 1.35, st))
    sx = X.copy()
    if cls == 'berserker':
        # 자루는 손에 맞게 가늘게, 날 쪽으로 가며 원래 굵기로
        zh = A['len'] * (A['head'] - A['grip'])
        k = np.clip((Z - zh + 0.16) / 0.2, 0, 1)
        k = k * k * (3 - 2 * k)
        sx = X / (A['haft'] + (1 - A['haft']) * k)
    else:
        # 활은 휨만 줄이고 (손과 시위 사이가 너무 멀지 않게) 굵기는 그대로
        sd = float((a - o) @ right / pxu)
        sx = X + (1 - A['bend']) * sd * (np.abs(Z) / (A['len'] / 2)) ** 1.8
    P = o + (sx[..., None] * right + Z[..., None] * up) * pxu
    ok = (P[..., 0] >= 0) & (P[..., 1] >= 0) & (P[..., 0] < cell.shape[1] - 1) & (P[..., 1] < cell.shape[0] - 1)
    t = pick(cell, P[..., 0], P[..., 1]) * ok[..., None]
    m = t[..., 3] > 0.5
    info = {}
    if cls == 'archer':
        # 그림 속 시위(가는 세로줄)를 지움: 가로로 이어진 폭이 좁은 곳
        lim = int(0.045 * dens)
        run = np.zeros(m.shape, int)
        for i in range(m.shape[1]):
            run[:, i] = (run[:, i - 1] + 1) * m[:, i] if i else m[:, i]
        for i in range(m.shape[1] - 2, -1, -1):
            run[:, i] = np.where(m[:, i] & m[:, i + 1], run[:, i + 1], run[:, i])
        sx0 = A['bend'] * sd
        m &= ~((run <= lim) & (np.abs(X - sx0) < 0.1) & (np.abs(Z) < A['len'] * 0.62))
        m = biggest(m)
        info['tips'] = [np.array([sx0, 0, float((q - o) @ up / pxu)]) for q in (b, a)]
    rgb = t[..., :3] / np.maximum(t[..., 3:], 0.05)
    if cls == 'berserker' and tier < 4:  # 날은 흙빛을 빼고 차가운 쇳빛으로
        g = rgb.mean(-1, keepdims=True)
        k = (np.clip((np.abs(X) - 0.04) / 0.03, 0, 1) * (Z > zh))[..., None] * 0.75
        rgb = rgb * (1 - k) + g * np.array([0.96, 1.0, 1.06]) * k
    # 두께: 자루·활대는 둥글게, 날은 얇고 끝으로 갈수록 날카롭게
    if cls == 'berserker':
        haft = np.abs(X) < 0.05
        R = np.where(haft, 0.045, 0.075)
        T = np.where(Z > zh - 0.05, np.where(haft, 0.05, 0.02), 0.032)
    else:
        R, T = np.full(X.shape, 0.045), np.full(X.shape, 0.036)
    n = int(R.max() * dens) + 2
    e = np.clip(inside(m, n) / (R * dens), 0, 1)
    th = T * np.sqrt(1 - (1 - e) ** 2)
    for _ in range(3):  # 매끈하게
        th = (th + np.roll(th, 1, 0) + np.roll(th, -1, 0) + np.roll(th, 1, 1) + np.roll(th, -1, 1)) / 5 * m
    lum = rgb.max(-1)
    for _ in range(3):
        lum = (lum + np.roll(lum, 1, 0) + np.roll(lum, -1, 0) + np.roll(lum, 1, 1) + np.roll(lum, -1, 1)) / 5
    bump = th + (lum - lum.mean()) * 0.006  # 그림의 명암도 살짝 울퉁불퉁하게
    gz, gx = np.gradient(bump, st)
    N = np.stack([-gx, np.ones_like(gx), -gz], -1)
    N /= np.linalg.norm(N, axis=-1, keepdims=True)
    rim = np.clip(1 - inside(m, 6) / 5, 0, 1)
    pts, col, nor = [], [], []
    for s in (1, -1):
        pts.append(np.stack([X[m], s * th[m], Z[m]], 1))
        nor.append(N[m] * (1, s, 1))
        col.append(np.concatenate([rgb[m], rim[m][:, None]], 1))
    w = m & (inside(m, 3) < 3)  # 옆면
    for f in (-0.7, -0.35, 0, 0.35, 0.7):
        pts.append(np.stack([X[w], f * np.maximum(th[w], 0.008), Z[w]], 1))
        nn = N[w] * (1, 0.2, 1)
        nor.append(nn / np.linalg.norm(nn, axis=1, keepdims=True))
        col.append(np.concatenate([rgb[w] * 0.8, rim[w][:, None]], 1))
    return np.concatenate(pts), np.concatenate(col), np.concatenate(nor), info


def cam(tilt, yaw):
    t, c, s = np.radians(tilt), np.cos(np.radians(yaw)), np.sin(np.radians(yaw))
    C = np.array([[S45, S45, 0], [-S45 * np.cos(t), S45 * np.cos(t), np.sin(t)], [S45 * np.sin(t), -S45 * np.sin(t), np.cos(t)]])  # 오른쪽·위·카메라 쪽
    return C @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.0]])


KEY = np.array([-0.45, 0.62, 0.64])  # 빛: 화면 왼쪽 위 앞
HALF = (KEY / np.linalg.norm(KEY) + (0, 0, 1)) / np.linalg.norm(KEY / np.linalg.norm(KEY) + (0, 0, 1))


def draw(W, pose, C, o, sc, size, ss, gain, nock=None):
    """점 구름을 한 장면에 그림 → (색, 투명도) 게임 크기"""
    P, col, N, info = W
    R, T = pose
    V = C @ R
    q, n = P @ V.T + C @ T, N @ V.T
    rgb = col[:, :3]
    dif = np.clip(n @ (KEY / np.linalg.norm(KEY)), 0, 1)
    spec = np.clip(n @ HALF, 0, 1) ** 14
    shade = 0.62 + 0.62 * dif + 0.18 * np.clip(n[:, 1], 0, 1)
    c = rgb * gain * shade[:, None]
    c = c + (0.22 * spec * (0.3 + 1.6 * rgb.max(1)))[:, None]
    if 'glow' in info:
        c = c * (1 - col[:, 3:]) + np.maximum(c, rgb * 1.55) * col[:, 3:]
    H, Wd = size[1] * ss, size[0] * ss
    if nock is not None:
        # 시위: 위 끝 → 당기는 점 → 아래 끝
        tt = np.linspace(0, 1, 500)[:, None]
        L = np.concatenate([tip * (1 - tt) + nock * tt for tip in info['tips']]) @ V.T + C @ T
        off = 0.5 / sc
        L = np.concatenate([L + (dx, dy, 0) for dx in (-off, 0, off) for dy in (-off, 0, off)])
        q = np.concatenate([q, L])
        c = np.concatenate([c, np.tile([[0.72, 0.66, 0.54]], (len(L), 1))])
    x = ((o[0] + sc * q[:, 0]) * ss).astype(int)
    y = ((o[1] - sc * q[:, 1]) * ss).astype(int)
    ok = (x >= 0) & (x < Wd) & (y >= 0) & (y < H)
    clip = 1 - ok.mean()
    idx = (y * Wd + x)[ok]
    dz = q[ok, 2]
    od = np.argsort(dz)  # 먼 것부터 → 가까운 깊이가 남음
    zb = np.zeros(H * Wd)
    zb[idx[od]] = dz[od]
    near = dz > zb[idx] - 0.012  # 맨 앞 면의 점들만 섞음 (자글거리지 않게)
    idx, cc = idx[near], np.clip(c[ok][near], 0, 1)
    cnt = np.bincount(idx, minlength=H * Wd)
    buf = np.stack([np.bincount(idx, cc[:, k], H * Wd) for k in range(3)], -1) / np.maximum(cnt, 1)[:, None]
    buf, hit = buf.reshape(H, Wd, 3), (cnt > 0).reshape(H, Wd)
    line = grow(hit, max(1, int(round(1.5 * ss))))
    rgbo = np.where(hit[..., None], buf, 0.02)
    al = line.astype(np.float32)
    al4 = al.reshape(size[1], ss, size[0], ss).mean((1, 3))
    pm = (rgbo * al[..., None]).reshape(size[1], ss, size[0], ss, 3).mean((1, 3))
    return np.concatenate([pm / np.maximum(al4, 1e-4)[..., None], al4[..., None]], -1), clip


def fist(body, mask, at, s, r):
    """무기를 쥔 주먹 (무기 앞에 남길 손 그림): at 둘레 r 안의 손 부위"""
    al = body[..., 3]
    if mask.shape[0] < body.shape[0]:
        mask = mask.repeat(2, 0).repeat(2, 1)
    g = mask[..., 1] * (mask[..., 3] > 0.3) > 0.5
    g = grow(g, s) & (al > 0.02) & ~((mask[..., 1] < 0.5) & (mask[..., 3] > 0.3))  # 손의 검은 테두리까지
    Y, X = np.mgrid[:al.shape[0], :al.shape[1]]
    d = np.hypot(X - at[0], Y - at[1])
    return np.clip((r * s - d) / s + 0.5, 0, 1) * g * al


def views(name, portrait):
    """장면 이름 → [(그림 속 이름, 몸을 돌린 각도)]"""
    if portrait:
        nm, i = name[2:].rsplit('_', 1)
        return [(f'{nm}_p_{i}', -45)]
    if name == 'spin':
        return [(f'spin_f_{i}', 45 * i) for i in range(8)]
    nm, i = name.rsplit('_', 1)
    return [(f'{nm}_f_{i}', 0), (f'{nm}_b_{i}', 90)]


def pack(base, items, out):
    """빈 곳을 잘라낸 장면들을 한 장에 (hero.py 의 sheet 와 같은 모양)"""
    MAXW = 2048
    items = sorted(items, key=lambda it: -it[1].shape[0])
    x = y = shelf = 0
    place = []
    for it in items:
        h, w = it[1].shape[:2]
        if x + w > MAXW:
            y += shelf
            x = shelf = 0
        place.append((it, x, y))
        x += w
        shelf = max(shelf, h)
    W, H = MAXW, y + shelf
    cv = np.zeros((H, W, 4), np.float32)
    meta = {}
    for (name, crop, ox, oy, fw, fh), px, py in place:
        h, w = crop.shape[:2]
        cv[py:py + h, px:px + w] = crop
        meta[name] = {'frame': {'x': px, 'y': py, 'w': w, 'h': h}, 'rotated': False, 'trimmed': True,
                      'spriteSourceSize': {'x': int(ox), 'y': int(oy), 'w': w, 'h': h}, 'sourceSize': {'w': fw, 'h': fh}}
    save(os.path.join(out, base + '.png'), cv)
    with open(os.path.join(out, base + '.json'), 'w') as f:
        json.dump({'frames': meta, 'meta': {'image': base + '.png', 'size': {'w': W, 'h': H}, 'scale': '1'}}, f)
    print('ATLAS', base, W, H, len(meta))


def crop(name, im, pad=0):
    """빈 곳 잘라내기. pad = 칸 밖으로 더 그린 폭 (쓰러질 때 큰 도끼가 잘리지 않게, 자리는 음수·칸 밖도 됨)"""
    a = im[..., 3]
    fh, fw = a.shape[0] - 2 * pad, a.shape[1] - 2 * pad
    ys, xs = np.where(a > 0.01)
    if not len(ys):
        return (name, im[:1, :1] * 0, 0, 0, fw, fh)
    y0, y1, x0, x1 = max(0, ys.min() - 1), min(a.shape[0], ys.max() + 2), max(0, xs.min() - 1), min(a.shape[1], xs.max() + 2)
    if max(a[0].max(), a[-1].max(), a[:, 0].max(), a[:, -1].max()) > 0.2:
        print('CLIP', name)
    return (name, im[y0:y1, x0:x1], x0 - pad, y0 - pad, fw, fh)


GAIN = {'berserker': {1: 1.5, 2: 1.5, 3: 1.6, 4: 1.35, 5: 1.6}, 'archer': {1: 1.25, 2: 1.25, 3: 1.15, 4: 1.05, 5: 1.3},
        'paladin': {1: 1.35, 2: 1.35, 3: 1.35, 4: 1.35, 5: 1.25}, 'paladin_off': {1: 1.2, 2: 1.15, 3: 1.1, 4: 1.1, 5: 1.15},
        'mage': {1: 1.3, 2: 1.25, 3: 1.25, 4: 1.2, 5: 1.25}, 'necromancer': {1: 1.0, 2: 1.0, 3: 1.05, 4: 1.0, 5: 1.0}}
SAT = {'paladin': {5: 1.3}, 'paladin_off': {3: 1.5, 5: 1.35}, 'mage': {3: 1.2, 4: 1.2, 5: 1.25}, 'necromancer': {3: 1.3, 4: 1.45, 5: 1.45}}
PAD = 40

if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--') + 1:]
    CLS, TIERS, PORTRAIT, OUT = A[0], [int(v) for v in A[1].split(',')], A[2] == 'portrait', A[3]
    POSES = json.load(open(os.path.join(HERE, 'weapon_poses.json')))[CLS]
    names = [n for n in POSES if n.startswith('p:') == PORTRAIT]
    if len(A) > 4:
        names = [n for n in names if n in A[4].split(',')]
    HOLD = load(os.path.join(REPO, 'art_src', 'heroes', f"hold_{CLS}{'_p' if PORTRAIT else ''}.png")), json.load(open(os.path.join(REPO, 'art_src', 'heroes', f"hold_{CLS}{'_p' if PORTRAIT else ''}.json")))['frames']
    # 손 자리 (grip.py): 주먹 그림을 무기 앞에 남김. 방패는 팔에 묶는 것이라 해당 없음
    GRIPS = json.load(open(os.path.join(HERE, 'weapon_grips.json'))).get(CLS, {})
    LAY = [(load(os.path.join(HEROES, f"hero_{CLS}_{'p_' if PORTRAIT else ''}{l}.png")), json.load(open(os.path.join(HEROES, f"hero_{CLS}_{'p_' if PORTRAIT else ''}{l}.json")))['frames']) for l in ('body0', 'mask0')] if GRIPS else None
    S, FR = (2 if PORTRAIT else 1), (6.4 if CLS in ('berserker', 'paladin') else 5.6)
    size, o, sc, tilt, ss = ((400, 480), (200, 432), 164, 78, 2) if PORTRAIT else ((320, 340), (160, 248), 82, 60, 3)
    os.makedirs(OUT, exist_ok=True)
    for t in TIERS:
        W = build(CLS, t, 460 if PORTRAIT else 330)
        items = []
        for nm in names:
            p = POSES[nm]
            pose = np.array(p['R']), np.array(p['P'])
            nock = None
            if CLS == 'archer':
                tips = W[3]['tips']
                nock = (tips[0] + tips[1]) / 2  # 시위 가운데. 당길 때는 볼(nock)까지 pull 만큼
                if 'nock' in p:
                    nock = nock + (pose[0].T @ (np.array(p['nock']) - pose[1]) - nock) * p['pull']
            for fr, yaw in views(nm, PORTRAIT):
                C = cam(tilt, yaw)
                if 'px' in ART[CLS][1][t]:
                    pose = face(np.array(p['R']), C, 0.5 if PORTRAIT else 0.7), pose[1]
                im, _ = draw(W, pose, C, (o[0] + PAD, o[1] + PAD), sc, (size[0] + 2 * PAD, size[1] + 2 * PAD), ss, GAIN[CLS][t], nock)
                if not (CLS == 'berserker' and nm.startswith('idle')):  # (서 있는 광전사는 도끼 자리가 바뀌어 옛 자료가 안 맞음, 도끼는 늘 몸 앞)
                    im[..., 3] *= 1 - np.pad(frame(HOLD, fr)[..., 3], PAD)
                if GRIPS.get(fr):
                    k = np.pad(np.max([fist(frame(LAY[0], fr), frame(LAY[1], fr), GRIPS[fr][i:i + 2], S, FR) for i in range(0, len(GRIPS[fr]), 2)], 0), PAD)
                    q = k.copy()  # 손가락이 닿는 둘레는 어둡게
                    for _ in range(2 * S):
                        q = np.maximum(q, (q + np.roll(q, 1, 0) + np.roll(q, -1, 0) + np.roll(q, 1, 1) + np.roll(q, -1, 1)) / 5 * 1.25)
                    im[..., :3] *= 1 - 0.6 * np.clip(q, 0, 1)[..., None]
                    im[..., 3] *= 1 - k
                im[..., 3] *= im[..., 3] > 0.02
                items.append(crop(fr, im, PAD))
        pack(f"hero_{CLS.split('_')[0]}_{'p_' if PORTRAIT else ''}{'off' if '_off' in CLS else 'w'}{t}", items, OUT)
    print('DONE')
