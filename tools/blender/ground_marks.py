# 땅바닥 무늬: 지옥의 용암 틈, 균열의 보랏빛 틈, 늪 웅덩이, 마른 땅, 얼음판, 진흙.
# (예전에는 전부 핏자국 동그라미에 색만 입힌 것이라 지옥 들판이 피웅덩이투성이로 보였다.)
# blender -t 1 --background --factory-startup --python tools/blender/ground_marks.py -- <출력폴더> [이름 …]
#   들판: gm_<땅>.webp = 가로 256 세로 128, 4가지 (게임 크기의 2배) / 마을: hell_crack_0~2.png = 460×220
#   빛나는 것은 …_glow: 첫 줄 = 빛 가, 둘째 줄 = 빛 나 (게임에서 둘을 번갈아 밝혀 쇳물이 흐르는 것처럼 보이게)
# 틈은 갈라진 땅 조각(보로노이) 사이에 생긴다. 줄을 긋고 가지를 치면 나뭇가지처럼 보인다.
import os
import sys

import bpy
import numpy as np

A = sys.argv[sys.argv.index('--') + 1:]
OUT = os.path.abspath(A[0])
ONLY = A[1:]
SS = 2


def noise(X, Y, f, seed):
    """부드러운 값 노이즈 0~1"""
    r = np.random.default_rng(seed).random((64, 64)).astype(np.float32)
    x, y = X * f + 100.3, Y * f + 100.7
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    u, v = x - i, y - j
    u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    g = lambda a, b: r[(j + b) % 64, (i + a) % 64]
    return (g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v


def fbm(X, Y, f, seed, n=4):
    s, a, t = 0, 1, 0
    for k in range(n):
        s = s + noise(X, Y, f * 2 ** k, seed + k * 17) * a
        t += a
        a *= .5
    return s / t


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def ramp(t, keys):
    xs = [k[0] for k in keys]
    return np.stack([np.interp(t, xs, [k[1][c] for k in keys]) for c in range(3)], -1)


def blur(a, s):
    r = int(s * 2.5) + 1
    k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s))
    k /= k.sum()
    p = np.pad(a, r)
    p = np.apply_along_axis(lambda m: np.convolve(m, k, 'valid'), 0, p)
    return np.apply_along_axis(lambda m: np.convolve(m, k, 'valid'), 1, p)


def plane(w, h):
    """화면 픽셀 → 땅 좌표 (1 = 게임 크기로 한 칸쯤 = 51픽셀). 세로는 눕혀 보이니 두 배"""
    U = 51 * 2 * SS
    x = (np.arange(w * SS) + .5 - w * SS / 2) / U
    y = (np.arange(h * SS) + .5 - h * SS / 2) / U * 2
    return np.meshgrid(x.astype(np.float32), y.astype(np.float32))


def cells(X, Y, size, seed):
    """갈라진 땅 조각: 가장 가까운 틈까지의 거리 e, 그 틈의 난수 q (0~1), 조각 난수"""
    rng = np.random.default_rng(seed)
    wx = X + (fbm(X, Y, 3.2, seed + 5) - .5) * size * .75
    wy = Y + (fbm(X, Y, 3.2, seed + 9) - .5) * size * .75
    ex, ey = np.abs(X).max() + size, np.abs(Y).max() + size
    pts = np.array([(gx + rng.uniform(-.46, .46) * size, gy + rng.uniform(-.46, .46) * size) for gx in np.arange(-ex, ex + size, size) for gy in np.arange(-ey, ey + size, size)], np.float32)
    d = np.stack([(wx - p[0]) ** 2 + (wy - p[1]) ** 2 for p in pts], 0)
    a = d.argmin(0)
    e = np.full(X.shape, 9., np.float32)
    b = np.zeros(X.shape, int)
    for k, p in enumerate(pts):
        dx, dy = p[0] - pts[a, 0], p[1] - pts[a, 1]
        L = np.hypot(dx, dy)
        q = np.where(L > 1e-5, ((pts[a, 0] + p[0]) / 2 - wx) * dx / np.maximum(L, 1e-5) + ((pts[a, 1] + p[1]) / 2 - wy) * dy / np.maximum(L, 1e-5), 9)
        m = q < e
        e = np.where(m, q, e)
        b = np.where(m, k, b)
    lo, hi = np.minimum(a, b), np.maximum(a, b)
    H = np.random.default_rng(seed + 77).random((len(pts), len(pts)))
    return e, H[lo, hi], np.random.default_rng(seed + 78).random(len(pts))[a]


LAVA = [(0, (.16, .012, .004)), (.3, (.5, .05, .008)), (.6, (.93, .24, .03)), (.85, (1, .5, .1)), (1, (1, .72, .3))]
VOID = [(0, (.06, .01, .11)), (.3, (.2, .04, .38)), (.6, (.48, .15, .85)), (.85, (.68, .38, 1)), (1, (.86, .7, 1))]
CRUST = {'hell': (.052, .034, .03), 'rift': (.045, .032, .06)}


def crack(X, Y, seed, fall, size, width, tone, keep=.62):
    """틈 하나 → (바탕 rgba, 빛 가, 빛 나)"""
    e, q, plate = cells(X, Y, size, seed)
    rough = (fbm(X, Y, 16, seed + 3, 3) - .5)
    open_ = smooth(1 - keep, 1 - keep + .25, q)                 # 모든 금이 다 벌어지지는 않음 (벌집처럼 보이지 않게)
    W = width * fall * (.25 + .75 * open_) * (.65 + .7 * fbm(X, Y, 2.6, seed + 21, 2)) + rough * width * .5 * fall
    hair = .006 * smooth(.05, .3, fall)                         # 끝은 실금
    W = np.maximum(W, hair * open_)
    t = np.clip(1 - e / np.maximum(W, 1e-4), 0, 1) * (W > .0015)
    lava = smooth(0, .22, t)
    deep = np.clip(t * 1.25, 0, 1) * smooth(.004, .05, W)       # 넓은 틈일수록 속이 밝음
    # 굳은 껍데기: 틈 가까이는 검게 타고, 조각 모서리에 빛이 걸림
    near = np.exp(-np.maximum(e - W, 0) / .1)
    gy, gx = np.gradient(np.minimum(e, W + .035))
    lit = np.clip((-gx * .55 - gy * .85) * 260 / SS, -1, 1)
    c0 = np.array(CRUST[tone])
    grain = .65 + .7 * fbm(X, Y, 14, seed + 31, 3)
    crust = c0 * (grain * (.8 + .5 * plate))[..., None] * (1 + .9 * lit * near)[..., None]
    R = LAVA if tone == 'hell' else VOID
    hot = ramp(np.full((1, 1), .55), R)[0, 0]
    crust = crust + hot * (np.exp(-np.maximum(e - W, 0) / .028) * smooth(.01, .06, W) * .34)[..., None]
    flow = lambda s: .45 + .95 * fbm(X * .9 + s * .37, Y * .9 - s * .61, 3.4, seed + 41 + s * 13, 3)
    skin = smooth(.42, .7, fbm(X, Y, 11, seed + 61, 3))         # 틈 안에 뜬 식은 딱지
    base = np.clip(deep * (1 - .45 * skin), 0, 1)
    rgb = crust * (1 - lava[..., None]) + ramp(base * .66, R) * lava[..., None]
    alpha = np.maximum(lava, np.clip(near * smooth(.02, .5, fall) * .92 + smooth(.25, .8, fall) * .3, 0, 1))
    glow = []
    for s in (0, 1):
        b = np.clip(deep * flow(s) * (1 - .5 * skin), 0, 1)
        halo = blur(b * lava, 9 * SS) * .55 + blur(b * lava, 3 * SS) * .35
        col = ramp(b, R) * (lava * b)[..., None] * .8 + hot * halo[..., None] * .8
        glow.append(np.dstack([col, np.ones_like(e)]))
    return np.dstack([np.clip(rgb, 0, 1), alpha]), glow


def blob_fall(X, Y, seed, rx, ry, p=1.5):
    d = np.hypot(X / rx, Y / ry) + (fbm(X, Y, 2.4, seed + 11) - .5) * .7
    return np.clip(1 - np.maximum(d, 0) ** p, 0, 1)


def puddle(X, Y, seed, kind):
    """고인 것: 늪 물, 진흙, 얼음"""
    n = fbm(X, Y, 2.1, seed + 11, 5) - .5
    d = np.hypot(X / 1.02, Y / 1.0) + n * 1.05 + (np.minimum(np.hypot((X - .35) / .5, (Y + .3) / .45), 1.2) - 1.2) * .16
    in_ = smooth(.86, .8, d)
    dep = smooth(.86, .25, d)
    g = fbm(X, Y, 9, seed + 31, 4)
    sheen = smooth(.56, .74, fbm(X * .55 + Y * .5, Y * 1.9, 3.1, seed + 51, 3))
    rim = np.exp(-np.abs(d - .87) / .055)
    if kind == 'swamp':
        scum = smooth(.5, .8, fbm(X, Y, 8.5, seed + 61, 5) + smooth(.3, .8, d) * .2) * smooth(.9, .75, d) * .6
        water = ramp(dep, [(0, (.075, .095, .035)), (1, (.03, .062, .035))]) + np.array((.14, .24, .12)) * (sheen * .42)[..., None]
        col = water * (1 - scum[..., None]) + np.array((.105, .135, .05)) * (.55 + .8 * g)[..., None] * scum[..., None]
        edge, a = np.array((.055, .05, .028)), .92
    elif kind == 'forest':
        col = ramp(dep, [(0, (.075, .062, .045)), (1, (.045, .042, .036))]) + np.array((.17, .19, .22)) * (sheen * dep * .4)[..., None]
        edge, a = np.array((.05, .045, .035)), .72
    else:   # 얼음판
        e, q, _ = cells(X, Y, .62, seed + 4)
        vein = np.exp(-e / .007) * smooth(.35, .7, q) + np.exp(-e / .04) * .18 * smooth(.35, .7, q)
        col = ramp(dep, [(0, (.5, .58, .66)), (1, (.26, .36, .46))]) * (.86 + .28 * g)[..., None] + np.array((.5, .56, .6)) * (vein * .55 + sheen * .3)[..., None]
        edge, a = np.array((.62, .68, .74)), .66
    wet = np.clip(rim * (.6 if kind == 'snow' else .75) * (.5 + g), 0, 1) * (1 - in_ * .7)
    al = np.maximum(in_ * a, wet)
    m = (in_ / np.maximum(in_ + wet * .8, 1e-4))[..., None]
    return np.dstack([np.clip(col * m + edge * (1 - m), 0, 1), al])


def dry(X, Y, seed):
    """마른 땅: 조각조각 갈라진 흙"""
    fall = blob_fall(X, Y, seed, 1.12, 1.05)
    e, q, plate = cells(X, Y, .36, seed)
    W = .03 * smooth(.05, .8, fall) * (.4 + .6 * smooth(.2, .5, q)) * (.5 + fbm(X, Y, 4, seed + 21, 2))
    gap = smooth(W + .012, W - .004, e) * smooth(.03, .15, fall)
    gy, gx = np.gradient(np.minimum(e, W + .05))
    lit = np.clip((-gx * .55 - gy * .85) * 230 / SS, -1, 1) * smooth(.05, .3, fall)
    base = np.array((.29, .235, .155)) * ((.75 + .5 * fbm(X, Y, 12, seed + 31)) * (.82 + .3 * plate) * (1 + .5 * lit))[..., None]
    col = base * (1 - gap[..., None]) + np.array((.06, .044, .027)) * gap[..., None]
    return np.dstack([np.clip(col, 0, 1), np.maximum(gap * .92, smooth(.05, .5, fall) * .55 + np.abs(lit) * .3)])


def down(a):
    h, w = a.shape[0] // SS, a.shape[1] // SS
    p = a.copy()
    p[..., :3] *= p[..., 3:]
    p = p.reshape(h, SS, w, SS, 4).mean((1, 3))
    p[..., :3] /= np.maximum(p[..., 3:], 1e-4)
    return p


def fade_edge(a, m=10):
    """그림 가장자리가 잘려 보이지 않게"""
    h, w = a.shape[:2]
    f = np.minimum(smooth(0, m * SS, np.minimum(np.arange(w), np.arange(w)[::-1]))[None], smooth(0, m * SS, np.minimum(np.arange(h), np.arange(h)[::-1]))[:, None])
    return f


def save(name, a, ext='webp'):
    h, w = a.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=True)
    im.alpha_mode = 'STRAIGHT'
    im.pixels = np.clip(a, 0, 1)[::-1].astype(np.float32).ravel()
    p = os.path.join(OUT, name + '.' + ext)
    im.filepath_raw = p
    im.file_format = 'WEBP' if ext == 'webp' else 'PNG'
    im.save(quality=88)
    print('OUT', name, w, h, os.path.getsize(p) // 1024, 'KB', flush=True)


def glow_rgba(g, f):
    """더하기로 얹는 빛: 밝기를 투명도로 (검은 바탕이 남지 않게)"""
    c = g[..., :3] * f[..., None]
    m = c.max(-1)
    return np.dstack([c / np.maximum(m, 1e-4)[..., None], m])


def field(tone):
    base, ga, gb = [], [], []
    X, Y = plane(256, 128)
    f = fade_edge(X)
    for k in range(4):
        s = 300 + k * 37 + (0 if tone == 'hell' else 500)
        th = (k * .9 + .3)
        u, v = X * np.cos(th) + Y * np.sin(th), -X * np.sin(th) + Y * np.cos(th)
        fall = blob_fall(u, v, s, 1.15, (.62, .85, .55, .75)[k], 1.3)
        a, g = crack(X, Y, s, fall, .46, .1, tone)
        a[..., 3] *= f
        base.append(down(a))
        ga.append(down(glow_rgba(g[0], f)))
        gb.append(down(glow_rgba(g[1], f)))
    save('gm_' + tone, np.concatenate(base, 1))
    save('gm_' + tone + '_glow', np.concatenate([np.concatenate(ga, 1), np.concatenate(gb, 1)], 0))


def still(kind):
    X, Y = plane(256, 128)
    f = fade_edge(X)
    out = []
    for k in range(4):
        s = 40 + k * 29
        a = dry(X, Y, s) if kind == 'desert' else puddle(X * (1.08 + .12 * (k % 2)), Y * (1.08 + .1 * (k // 2)), s, kind)
        a[..., 3] *= f
        out.append(down(a))
    save('gm_' + kind, np.concatenate(out, 1))


def town():
    """마을 바닥의 큰 틈: 구불구불한 줄기를 따라 벌어짐"""
    X, Y = plane(460, 220)
    f = fade_edge(X)
    for k, (s, amp, tilt) in enumerate(((811, .3, .35), (842, .42, -.55), (873, .25, .9))):
        # 화면에서 가로로 길게, 살짝 기울게
        mid = np.sin(X * 1.5 + s) * amp + X * tilt * .55 + (fbm(X, Y * 0, 1.7, s + 3) - .5) * .9
        along = np.clip(1 - np.abs(X) / 2.05, 0, 1)
        d = np.abs(Y - mid) / (.3 + .75 * along ** .7)
        fall = np.clip(1 - d ** 1.1, 0, 1) * smooth(0, .35, along)
        a, g = crack(X, Y, s, fall, .5, .125, 'hell', .66)
        a[..., 3] *= f
        save(f'hell_crack_{k}', down(a), 'png')
        save(f'hell_crack_{k}_glow', np.concatenate([down(glow_rgba(q, f)) for q in g], 0))


JOBS = {'hell': lambda: field('hell'), 'rift': lambda: field('rift'), 'town': town, **{k: (lambda k=k: still(k)) for k in ('swamp', 'forest', 'snow', 'desert')}}
if __name__ == '__main__':     # ground_warn.py 가 무늬 함수만 빌려 쓴다
    os.makedirs(OUT, exist_ok=True)
    for k, go in JOBS.items():
        if not ONLY or k in ONLY:
            go()
print('DONE')
