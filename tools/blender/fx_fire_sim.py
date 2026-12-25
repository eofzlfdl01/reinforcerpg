# 불길 폭발을 진짜로 퍼지고 식는 기체로 계산해서 장면 묶음으로 굽는다 (노이즈로 그린 예전 폭발은 노란 덩어리로 보였음).
# blender -t 1 --background --factory-startup --python tools/blender/fx_fire_sim.py -- <출력폴더> [이름=fx_blast] [가로칸=64] [씨앗=3]
# 두 개를 색 다듬어 한 장으로: … fx_fire_sim.py -- join <나갈파일.webp> <a.png> <b.png>
# (지금 게임 그림: 폭발 = 가로칸 104, 씨앗 21 과 8 / 화약 = 104, 4 와 12 / 타는 불 = 64, "5 .23" "9 .25" "14 .29" / 날아가는 불 fx_firecomet = 42 12 .13 / 모닥불 fx_hearth = 48, "8 .2 42 3" "21 .2 42 3" "5 .19 44 2.8" / 흰 기운 fx_wisp = 36 9 .1 1.4 20)
# 이름이 fx_burn… 이면 제자리에서 타는 불 (24장 이어짐): … -- <출력폴더> fx_burn_1 64 <씨앗> <불자리 반지름=.2>
# 이름이 fx_hearth… 이면 모닥불·횃불 (24장 이어짐, 위로 길게): … -- <출력폴더> fx_hearth_1 48 <씨앗> <불자리 반지름> [솟는 힘=44] [식는 빠르기=4.2]
# 이름이 fx_fly… 이면 날아가는 불덩이 (24장 이어짐, 머리가 오른쪽): 앞에서 바람을 맞아 불길이 뒤로 뜯겨 나감. … -- <출력폴더> fx_fly_1 48 <씨앗> <머리 반지름=.13>
#   나갈파일 이름에 wisp 가 있으면 색을 뺀 흰 기운 (게임에서 물들여 씀: 마력탄·적의 마법)
# 나갈파일 이름에 holy 가 있으면 금빛 (신성 화염 오라)
# 이름이 fx_powder… 이면 화약 폭발: 번쩍하고 금방 꺼지며 잿빛 연기가 남음 (폭발 화살·덫)
# 한 단위 = 피해 범위 반지름 (타는 불은 한 칸). 게임과 같은 각도(위에서 30도)로 본다. 장면 크기는 src/data/skillFx.ts 의 표와 같아야 한다.
import os
import struct
import sys
import time
import zlib

import numpy as np

A = sys.argv[sys.argv.index('--') + 1:]


def join(out, files):
    """여러 폭발을 아래로 이어 붙이고 불빛을 짙게 (크림색 → 주황)"""
    import bpy
    rows = []
    # 타는 불은 작아서 너무 누르면 붉은 풀처럼 보임
    pg, pb = (1.12, 1.5) if 'burn' in os.path.basename(out) else (.98, 1.4) if 'hearth' in os.path.basename(out) else (1.35, 1.9) if 'comet' in os.path.basename(out) else (1.6, 2.2)
    for f in files:
        i = bpy.data.images.load(os.path.abspath(f))
        w, h = i.size
        a = np.array(i.pixels[:], np.float32).reshape(h, w, 4)[::-1].copy()
        R, G, B, al = (a[..., k] for k in range(4))
        fire = np.clip((R - G) * 5 + (R - .55) * 2.2, 0, 1)
        lum = np.clip(R * .5 + G * .5, 0, 1)
        g2 = G ** pg * .95
        b2 = B ** pb * .85
        r2 = np.clip(R * (.88 + .16 * lum), 0, 1)
        if 'holy' in os.path.basename(out):   # 신성한 불: 호박빛 가장자리, 속은 옅은 금빛
            q = np.clip(lum / .72, 0, 1)
            r2 = np.interp(q, (0, .35, .7, 1), (.34, .92, 1, 1))
            g2 = np.interp(q, (0, .35, .7, 1), (.06, .27, .5, .8))
            b2 = np.interp(q, (0, .35, .7, 1), (0, .015, .06, .32))
        a[..., 0], a[..., 1], a[..., 2] = R + (r2 - R) * fire, G + (g2 - G) * fire, B + (b2 - B) * fire
        a[..., 3] = al * (1 - .22 * np.clip(1 - fire * 2, 0, 1))   # 연기는 조금 옅게 (몹이 보이게)
        if 'hearth' in os.path.basename(out):   # 식어 가는 위쪽이 붉은 안개로 보이지 않게: 어두운 곳은 옅게, 그을음 빛으로
            q = np.clip((lum - .16) / .3, 0, 1)
            a[..., 1] = np.minimum(a[..., 1], a[..., 0] * (.2 + .62 * lum))   # 이음새를 섞은 장의 풀빛 없앰
            a[..., 2] = np.minimum(a[..., 2], a[..., 1] * .45)
            q = q * q * (3 - 2 * q)
            a[..., 3] = al * (.1 + .9 * q)
            a[..., :3] = a[..., :3] * (.45 + .55 * q)[..., None] + np.array((.07, .05, .04)) * (1 - q)[..., None]
        if 'wisp' in os.path.basename(out):
            a[..., :3] = (.62 + .38 * lum)[..., None]
            a[..., 3] = al * np.clip(lum * 2.1, 0, 1)
        a[al < .015] = 0
        rows.append(a)
    o = np.concatenate(rows, 0)
    h, w = o.shape[:2]
    im = bpy.data.images.new('join', w, h, alpha=True)
    im.alpha_mode = 'STRAIGHT'
    im.pixels = o[::-1].ravel()
    im.filepath_raw = os.path.abspath(out)
    im.file_format = 'WEBP' if out.endswith('.webp') else 'PNG'
    im.save(quality=88)
    print('OUT', out, w, h, os.path.getsize(out) // 1024, 'KB', flush=True)


if A[0] == 'join':
    join(A[1], A[2:])
    sys.exit()
OUT = A[0]
NAME = A[1] if len(A) > 1 else 'fx_blast'
N = int(A[2]) if len(A) > 2 else 64
SEED = int(A[3]) if len(A) > 3 else 3
F = np.float32

SIZE = 2.5            # 가로 세로 너비
M = int(N * 0.56)     # 높이 칸
DX = SIZE / N
DT = 1 / 120
CURL = .85           # 소용돌이 되살리는 세기
HEARTH = NAME.startswith('fx_hearth')   # 모닥불·횃불: 자리는 좁고 위로 길게 타오름
BURN = NAME.startswith('fx_burn') or HEARTH
POWDER = NAME.startswith('fx_powder')
FLY = NAME.startswith('fx_fly')
HOT, THICK = (float(A[5]), float(A[6])) if len(A) > 6 else (1.6, 20)   # 날아가는 불: 속 결의 세기, 짙기
WIND = 3.6 if FLY else 0   # 날아가는 불: 머리에서 꼬리 쪽(z)으로 부는 바람
R0 = float(A[4]) if len(A) > 4 else .13 if FLY else .2
# 장면으로 남길 때 (초). 앞은 촘촘하게, 연기는 성기게
SHOTS = [.012, .03, .05, .075, .105, .14, .18, .225, .275, .33, .39, .455, .53, .61, .70, .80]
W, H, FOOT = 320, 244, 164   # 장면 크기, 바닥 가운데의 세로 자리
LOOP, MIX = 24, 8            # 타는 불: 이어지는 장 수, 이음새를 섞는 장 수
if BURN:
    SIZE = 1.3
    M = int(N * 1.1)
    DX = SIZE / N
    SHOTS = [.75 + k / 24 for k in range(LOOP + MIX)]
    W, H, FOOT = 104, 112, 92
if HEARTH:
    SIZE = .85
    M = int(N * 1.62)
    DX = SIZE / N
    SHOTS = [.9 + k / 22 for k in range(LOOP + MIX)]
    W, H, FOOT = 84, 132, 116
RISE, FADE = (HOT, THICK) if HEARTH and len(A) > 6 else (44, 4.2)   # 모닥불: 솟는 힘, 식는 빠르기
if FLY:
    SIZE = .9
    M = N * 2
    DX = SIZE / N
    SHOTS = [.7 + k / 24 for k in range(LOOP + MIX)]
    W, H = 128, 64
PX = (H if FLY else W) / SIZE


def save(path, px):
    a = (np.clip(px, 0, 1) * 255 + .5).astype(np.uint8)
    h, w = a.shape[:2]
    raw = b''.join(b'\0' + a[y].tobytes() for y in range(h))

    def ch(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))
    print('OUT', path, w, h, os.path.getsize(path) // 1024, 'KB', flush=True)


rng = np.random.default_rng(SEED)


def noise3(freq):
    """부드러운 덩어리 노이즈 (평균 0)"""
    g = rng.random((freq + 3, freq + 3, max(freq, int(freq * M / N)) + 3)).astype(F) - .5
    X = (np.arange(N) + .5) / N * freq
    Z = (np.arange(M) + .5) / N * freq

    def ax(c):
        i = np.floor(c).astype(int)
        f = (c - i).astype(F)
        return i, f * f * (3 - 2 * f)
    ix, fx = ax(X)
    iz, fz = ax(Z)
    g = g[:, :, iz] * (1 - fz) + g[:, :, iz + 1] * fz
    g = g[:, ix] * (1 - fx)[None, :, None] + g[:, ix + 1] * fx[None, :, None]
    return g[ix] * (1 - fx)[:, None, None] + g[ix + 1] * fx[:, None, None]


# 칸 자리 (x, y 는 가운데가 0, z 는 바닥이 0)
c = ((np.arange(N) + .5) * DX - SIZE / 2).astype(F)
zc = ((np.arange(M) + .5) * DX).astype(F)
X, Y, Z = np.meshgrid(c, c, zc, indexing='ij')
I, J, K = np.meshgrid(np.arange(N, dtype=F), np.arange(N, dtype=F), np.arange(M, dtype=F), indexing='ij')


def gather(fs, px, py, pz):
    """여러 값을 같은 자리에서 부드럽게 읽기"""
    px = np.clip(px, 0, N - 1.001)
    py = np.clip(py, 0, N - 1.001)
    pz = np.clip(pz, 0, M - 1.001)
    i, j, k = px.astype(np.int32), py.astype(np.int32), pz.astype(np.int32)
    a, b, d = px - i, py - j, pz - k
    base = (i * N + j) * M + k
    ws = [((1 - a) if di == 0 else a) * ((1 - b) if dj == 0 else b) * ((1 - d) if dk == 0 else d) for di in (0, 1) for dj in (0, 1) for dk in (0, 1)]
    off = [(di * N + dj) * M + dk for di in (0, 1) for dj in (0, 1) for dk in (0, 1)]
    out = []
    for f in fs:
        r = f.ravel()
        s = np.zeros(px.shape, F)
        for w_, o in zip(ws, off):
            s += w_ * r[base + o]
        out.append(s)
    return out


def sharp(f, u, v, w, back):
    """덜 뭉개지게 옮기기 (앞뒤로 옮겨 본 차이만큼 바로잡음)"""
    k = DT / DX
    a = gather([f], *back)[0]
    b = gather([a], I + u * k, J + v * k, K + (w + WIND) * k)[0]
    r = a + .5 * gather([f - b], *back)[0]
    return np.clip(r, a * .85, a * 1.03 + .004)   # 많이 풀어주면 안 꺼지는 불줄이 생김


kx = np.fft.fftfreq(N) * 2 * np.pi
ky = np.fft.rfftfreq(N) * 2 * np.pi
LAM = (2 - 2 * np.cos(kx))[:, None] + (2 - 2 * np.cos(ky))[None, :]


def grad(p):
    return np.gradient(p, axis=0), np.gradient(p, axis=1), np.gradient(p, axis=2)


def project(u, v, w, src):
    """바닥(z=0)을 못 뚫게, 부푸는 만큼(src)만 퍼지게"""
    dv = np.gradient(u, axis=0) + np.gradient(v, axis=1)
    ww = np.concatenate([-w[:, :, :1], w, w[:, :, -1:]], 2)
    dv = (dv + (ww[:, :, 2:] - ww[:, :, :-2]) * .5) - src * DX
    h = np.fft.rfft2(dv, axes=(0, 1))
    # z 방향은 칸마다 이어 풀기
    diag = -(LAM + 2)[..., None] * np.ones(M)
    diag[..., 0] += 1
    cp = np.zeros_like(diag)
    dp = np.zeros_like(h)
    cp[..., 0] = 1 / diag[..., 0]
    dp[..., 0] = h[..., 0] / diag[..., 0]
    for k in range(1, M):
        m = 1 / (diag[..., k] - cp[..., k - 1])
        cp[..., k] = m
        dp[..., k] = (h[..., k] - dp[..., k - 1]) * m
    p = dp
    for k in range(M - 2, -1, -1):
        p[..., k] -= cp[..., k] * p[..., k + 1]
    p = np.fft.irfft2(p, s=(N, N), axes=(0, 1)).astype(F)
    gx, gy = np.gradient(p, axis=0), np.gradient(p, axis=1)
    pp = np.concatenate([p[:, :, :1], p, np.zeros_like(p[:, :, :1])], 2)
    return u - gx, v - gy, w - (pp[:, :, 2:] - pp[:, :, :-2]) * .5


# ── 처음: 가운데 불덩이 + 사방으로 튀어 나가는 불줄기 (낮게 깔리는 것이 많고, 몇 개는 위로)
lump = noise3(7) + noise3(14) * .7 + noise3(28) * .45
rough = noise3(11) * .7 + noise3(24) * .6
fuel = np.zeros((N, N, M), F)
heat = np.zeros((N, N, M), F)
u, v, w = noise3(9) * 2.5, noise3(9) * 2.5, noise3(9) * 2


def blob(px, py, pz, rad, vel, hot):
    global fuel, heat, u, v, w
    d = np.sqrt((X - px) ** 2 + (Y - py) ** 2 + (Z - pz) ** 2)
    m = np.clip((rad * (1 + rough * 1.5) - d) / (rad * .45), 0, 1).astype(F)
    fuel = np.maximum(fuel, m)
    heat = np.maximum(heat, m * hot * (1 + rough * 1.1))
    g = np.clip(1.4 - d / rad * .8, 0, 1)
    u, v, w = u * (1 - g) + vel[0] * g, v * (1 - g) + vel[1] * g, w * (1 - g) + vel[2] * g


if not BURN and not FLY:
    blob(0, 0, .07, .19, (0, 0, .2), .9)
JETS = 0 if BURN or FLY else 23 if POWDER else 17
jets = []
for j in range(JETS):
    a = (j + rng.uniform(-.4, .4)) / JETS * 2 * np.pi
    low = j % 3 != 2
    el = np.radians(rng.uniform(3, 16) if low else rng.uniform(40, 74))
    reach = rng.uniform(.6, .98) if low else rng.uniform(.35, .62)
    jets.append(dict(d=np.array([np.cos(a) * np.cos(el), np.sin(a) * np.cos(el), np.sin(el)]), reach=reach, rad=rng.uniform(.075, .125), hot=rng.uniform(.8, 1.1), life=rng.uniform(.1, .18)))
KJ = 13   # 불줄기가 느려지는 빠르기


def push_jets(t):
    """불줄기 머리가 날아가며 불을 흘린다"""
    global heat, u, v, w
    for q in jets:
        if t > q['life']:
            continue
        d_ = .1 + q['reach'] * (1 - np.exp(-KJ * t))
        sp = q['reach'] * KJ * np.exp(-KJ * t)
        px, py, pz = q['d'] * d_ + np.array([0, 0, .06])
        fade = 1 - (t / q['life']) ** 2
        rad = q['rad'] * (.55 + .45 * fade)
        d = np.sqrt((X - px) ** 2 + (Y - py) ** 2 + (Z - pz) ** 2)
        m = np.clip((rad * (1 + rough * 1.8) - d) / (rad * .6), 0, 1).astype(F)
        heat = np.maximum(heat, m * q['hot'] * (.45 + .55 * fade) * (1 + rough * .9))
        g = np.clip(1.5 - d / rad * .8, 0, 1) * .8
        u, v, w = u * (1 - g) + q['d'][0] * sp * g, v * (1 - g) + q['d'][1] * sp * g, w * (1 - g) + q['d'][2] * sp * g


# 타는 불: 혀 몇 개가 자리를 옮겨 가며 세졌다 약해졌다
LICK = [dict(a=rng.uniform(0, 6.28), d=rng.uniform(.25, .8), f=rng.uniform(1.0, 2.3), p=rng.uniform(0, 6.28), r=rng.uniform(.4, .75)) for _ in range(5)]
R2 = [noise3(9), noise3(9), noise3(18)]


def burner(t):
    """바닥에서 계속 피는 불"""
    global heat, fuel
    m = np.zeros_like(heat)
    for q in LICK:
        a = q['a'] + np.sin(t * q['f'] * 2 + q['p']) * .5
        px, py = np.cos(a) * q['d'] * R0, np.sin(a) * q['d'] * R0
        pw = .7 + .3 * np.sin(t * q['f'] * 6.28 + q['p'])
        rad = R0 * q['r'] * (.75 + .35 * pw)
        d = np.sqrt((X - px) ** 2 + (Y - py) ** 2 + (Z * 1.4) ** 2)
        n = R2[0] * np.sin(t * 9 + q['p']) + R2[1] * np.cos(t * 7) + R2[2] * .6
        m = np.maximum(m, np.clip((rad * (1 + n * 1.3) - d) / (rad * .5), 0, 1) * (.62 + .4 * pw))
    heat = np.maximum(heat, m.astype(F))
    if HEARTH:   # 타는 기운이 함께 올라가며 계속 탐 → 혀가 길어짐
        fuel = np.maximum(fuel, (np.clip(m * 1.5 - .3, 0, 1)).astype(F))


def flyer(t):
    """바람 속에 멈춰 있는 불덩이 (게임에서는 이것이 날아감)"""
    global heat, fuel, u, v, w
    d = np.sqrt(X ** 2 + Y ** 2 + (Z - .32) ** 2)
    n = R2[0] * np.sin(t * 11) + R2[1] * np.cos(t * 8.3) + R2[2] * np.sin(t * 17 + 1) * 1.6
    m = np.clip((R0 * (1 + n * .5) - d) / (R0 * .6), 0, 1).astype(F)
    heat = np.maximum(heat * (1 - .5 * m), m * np.clip(.62 + HOT * n, .2, 1.25))   # 덩어리 속에 밝고 어두운 결
    # 가운데 기름만 뒤로 흘러가며 계속 탐 → 꼬리가 가늘어짐
    d2 = np.sqrt((X - .01 * np.sin(t * 23)) ** 2 + (Y - .01 * np.cos(t * 19)) ** 2 + (Z - .32) ** 2)
    fuel = np.maximum(fuel, np.clip((R0 * .62 * (1 + n * 1.3) - d2) / (R0 * .4), 0, 1).astype(F))
    g = np.clip(1.5 - d / R0, 0, 1)
    u, v, w = u * (1 - g), v * (1 - g), w * (1 - g) - WIND * .55 * g


soot = fuel * .1

RAMP = np.array([  # 온도 → 빛깔: 검붉음 → 붉은 주황 → 주황 → 노랑 (흰색은 처음 한순간만)
    (0, 0, 0, 0), (.12, .10, .008, .0), (.28, .42, .045, .004), (.45, .95, .16, .012), (.65, 1.4, .36, .03), (.85, 1.8, .68, .09), (1.05, 2.1, 1.15, .3), (1.3, 2.4, 1.9, 1.0)])


def shade(heat, soot):
    """위에서 30도로 내려다본 한 장. 낮은 층부터 위로 겹친다"""
    img = np.zeros((H, W, 3))
    tr = np.ones((H, W))
    # 불빛이 연기를 물들임
    kz = np.fft.fftfreq(M) * 2 * np.pi
    q = np.fft.rfftn(np.clip(heat - .2, 0, None))
    kr = (np.fft.rfftfreq(M) * 2 * np.pi)
    g = np.exp(-((kx ** 2)[:, None, None] + (kx ** 2)[None, :, None] + (kr ** 2)[None, None, :]) * (N * .045) ** 2 / 2)
    glow = np.clip(np.fft.irfftn(q * g, s=heat.shape, axes=(0, 1, 2)), 0, None)
    # 위쪽에서 드는 약한 빛: 위에 쌓인 연기만큼 어두워짐
    above = np.cumsum(soot[:, :, ::-1], 2)[:, :, ::-1] * DX
    top = np.exp(-above * 9)
    sx = np.clip(((np.arange(W) + .5) / PX) / DX - .5, 0, N - 1.001)
    x0 = sx.astype(int)
    xf = sx - x0
    for kk in range(M * 2 - 1):
        k = kk // 2
        up = k + kk % 2
        ez = (heat[:, :, k] + heat[:, :, up]) * .5
        es = (soot[:, :, k] + soot[:, :, up]) * .5
        if ez.max() < .03 and es.max() < .01:
            continue
        # 화면 세로 → y 자리 (y 가 클수록 화면 아래)
        yy = (((np.arange(H) + .5) - FOOT) + (zc[k] + zc[up]) * .5 * .866 * PX) / (.5 * PX)
        sy = (yy + SIZE / 2) / DX - .5
        ok = (sy >= 0) & (sy <= N - 1.001)
        sy = np.clip(sy, 0, N - 1.001)
        y0 = sy.astype(int)
        yf = (sy - y0)[:, None]

        def smp(f):
            a = f[:, y0].T
            b = f[:, y0 + 1].T
            m = a * (1 - yf) + b * yf
            return (m[:, x0] * (1 - xf) + m[:, x0 + 1] * xf) * ok[:, None]
        t = smp(ez)
        s = smp(es)
        gl = smp(glow[:, :, k])
        tp = smp(top[:, :, k])
        ln = DX
        em = np.stack([np.interp(t, RAMP[:, 0], RAMP[:, i + 1]) for i in range(3)], -1)
        ke = np.clip(t - .1, 0, None) * 11      # 불길의 짙기
        ks = s * 13                             # 연기의 짙기
        al = 1 - np.exp(-(ke + ks) * ln)
        if POWDER:   # 화약 연기: 밝은 잿빛, 아래쪽은 어둡게
            tp = tp * 1.9 + .25
        lit = np.stack([.07 + .15 * tp + gl * 2.0, .06 + .135 * tp + gl * .5, .055 + .125 * tp + gl * .08], -1)
        col = (em * ke[..., None] + lit * ks[..., None]) / np.maximum(ke + ks, 1e-5)[..., None]
        img = img * (1 - al)[..., None] + col * al[..., None]
        tr *= 1 - al
    a = 1 - tr
    # 가장자리가 잘리지 않게
    ex = np.clip(np.minimum(np.arange(W), W - 1 - np.arange(W)) / 10, 0, 1)
    ey = np.clip(np.minimum(np.arange(H), H - 1 - np.arange(H)) / 8, 0, 1)
    e = ex[None, :] * ey[:, None]
    img = 1 - np.exp(-img * 1.25)
    img = img * e[..., None]
    a = np.maximum(a * e, img.max(-1))
    return np.dstack([img / np.maximum(a, 1e-4)[..., None], a])


def shade_side(heat, soot):
    """날아가는 불: 옆에서 본 한 장 (머리 오른쪽, 꼬리 왼쪽)"""
    img, tr = np.zeros((H, W, 3)), np.ones((H, W))
    sz = np.clip(((W - 1 - np.arange(W) + .5) / PX) / DX - .5, 0, M - 1.001)
    sx = np.clip(((np.arange(H) + .5) / PX) / DX - .5, 0, N - 1.001)
    z0, x0 = sz.astype(int), sx.astype(int)
    zf, xf = sz - z0, (sx - x0)[:, None]

    def smp(f):
        a, b = f[x0], f[x0 + 1]
        m = a * (1 - xf) + b * xf
        return m[:, z0] * (1 - zf) + m[:, z0 + 1] * zf
    for j in range(N):
        t, s = smp(heat[:, j]), smp(soot[:, j])
        em = np.stack([np.interp(t, RAMP[:, 0], RAMP[:, i + 1]) for i in range(3)], -1)
        ke, ks = np.clip(t - .1, 0, None) * THICK, s * 16
        al = 1 - np.exp(-(ke + ks) * DX)
        col = (em * ke[..., None] + np.array([.13, .07, .045]) * ks[..., None]) / np.maximum(ke + ks, 1e-5)[..., None]
        img = img * (1 - al)[..., None] + col * al[..., None]
        tr *= 1 - al
    a = 1 - tr
    e = np.clip(np.arange(W) / 26, 0, 1)[None, :] * np.clip((W - 1 - np.arange(W)) / 5, 0, 1)[None, :] * np.clip(np.minimum(np.arange(H), H - 1 - np.arange(H)) / 6, 0, 1)[:, None]
    img = (1 - np.exp(-img * 1.25)) * e[..., None]
    a = np.maximum(a * e, img.max(-1))
    return np.dstack([img / np.maximum(a, 1e-4)[..., None], a])


def calm(f, k=.1):
    """칸칸이 튀는 값만 지움 (바둑판 자국)"""
    for ax in (0, 1, 2):
        a = np.moveaxis(f, ax, 0)
        b = a.copy()
        b[1:-1] += k * (a[2:] - 2 * a[1:-1] + a[:-2])
        f = np.moveaxis(b, 0, ax)
    return f


frames = []
t = 0
step = 0
t0 = time.time()
for shot in SHOTS:
    while t < shot - 1e-6:
        # 타면서 부풀고 뜨거워짐
        push_jets(t)
        if BURN:
            burner(t)
        if FLY:
            flyer(t)
        burn = fuel * min(1, DT / (.2 if FLY else .16 if HEARTH else .035))
        fuel -= burn
        heat = heat + burn * (np.clip(.98 - heat, 0, 1) * 2.0 if FLY or HEARTH else .55)
        src = burn / DT * (.35 if FLY else .12 if HEARTH else 2.6 + lump * 3.6)
        u, v, w = project(u, v, w, src)
        k = DT / DX
        mid = gather([u, v, w], I - u * k * .5, J - v * k * .5, K - (w + WIND) * k * .5)
        back = (I - mid[0] * k, J - mid[1] * k, K - (mid[2] + WIND) * k)
        nu, nv, nw = gather([u, v, w], *back)
        heat = sharp(heat, u, v, w, back)
        soot = sharp(soot, u, v, w, back)
        fuel = gather([fuel], *back)[0]
        u, v, w = nu, nv, nw
        # 말려 올라가는 소용돌이를 되살림
        gu, gv, gw = grad(u), grad(v), grad(w)
        ox, oy, oz = gw[1] - gv[2], gu[2] - gw[0], gv[0] - gu[1]
        om = np.sqrt(ox * ox + oy * oy + oz * oz) + 1e-5
        gx, gy, gz = grad(om)
        gl = np.sqrt(gx * gx + gy * gy + gz * gz) + 1e-5
        gx, gy, gz = gx / gl, gy / gl, gz / gl
        e = .5 if BURN or FLY else CURL * float(np.exp(-t * 2.2))
        u = u + e * (gy * oz - gz * oy)
        v = v + e * (gz * ox - gx * oz)
        w = w + e * (gx * oy - gy * ox)
        # 뜨거우면 뜨고, 공기에 막혀 느려짐
        w = w + (heat * (RISE if HEARTH else 62 if BURN else 0 if FLY else 3.6) - soot * .5) * DT
        # 뜨거운 곳은 계속 들끓음
        if step % 6 == 0:
            boil = [noise3(13) * 26 * DT, noise3(13) * 26 * DT, noise3(13) * 20 * DT]
        bh = np.clip(heat, 0, 1) * (4 if BURN else 5 if FLY else 6)
        u, v, w = u + boil[0] * bh, v + boil[1] * bh, w + boil[2] * bh
        step += 1
        drag = np.exp(-DT * (1.6 if BURN else 7 if FLY else 5.8))
        u, v, w = calm(u * drag), calm(v * drag), calm(w * drag)
        # 식으면서 그을음이 됨 (얇은 곳부터 빨리 식음)
        cool = DT * (1.6 + 8.5 * (1 - np.clip(heat, 0, 1)) ** 1.5) * (1 + 1.6 * np.clip(t / .3, 0, 1))
        if BURN:
            cool = DT * (1.7 + 7.5 * (1 - np.clip(heat, 0, 1)) ** 1.3)
        if HEARTH:
            cool = DT * (.9 + FADE * (1 - np.clip(heat, 0, 1)) ** 1.2)
        if FLY:
            cool = DT * (1.5 + 5.5 * (1 - np.clip(heat, 0, 1)) ** 1.4)
        if POWDER:
            cool = cool * (1.5 + 3 * np.clip((t - .03) / .08, 0, 1))
        lost = heat * np.clip(cool, 0, 1)
        heat = np.clip(heat - lost - DT * .25, 0, 1.6)
        soot = (soot + lost * (.1 if BURN or FLY else .62 if POWDER else .5)) * np.exp(-DT * (1.4 + 4.5 * np.clip((t - .2) / .5, 0, 1)))
        soot = np.clip(soot - DT * .22 * np.clip((t - .2) / .3, 0, 1), 0, None)   # 얇은 곳부터 뚫리며 흩어짐
        t += DT
    frames.append((shade_side if FLY else shade)(heat, soot))
    print('shot', round(t, 3), 'heat', round(float(heat.max()), 2), 'soot', round(float(soot.max()), 2), 'sec', round(time.time() - t0, 1), flush=True)

if BURN or FLY:
    # 끝과 처음을 섞어 끊김 없이 (색에 투명도를 곱해서 섞음)
    pm = [np.dstack([f[..., :3] * f[..., 3:4], f[..., 3:4]]) for f in frames]
    for k in range(MIX):
        q = k / MIX
        pm[k] = pm[k + LOOP] * (1 - q) + pm[k] * q
    frames = [np.dstack([f[..., :3] / np.maximum(f[..., 3:4], 1e-4), f[..., 3:4]]) for f in pm[:LOOP]]
COLS = 8 if BURN or FLY else 4
rows = [np.concatenate(frames[i:i + COLS], 1) for i in range(0, len(frames), COLS)]
save(os.path.join(OUT, NAME + '.png'), np.concatenate(rows, 0))
# 확인용: 게임 바닥 같은 어두운 색 위에
sheet = np.concatenate(rows, 0)
bg = np.array([.11, .105, .095])
prev = sheet[..., :3] * sheet[..., 3:4] + bg * (1 - sheet[..., 3:4])
save(os.path.join(OUT, NAME + '_view.png'), np.dstack([prev, np.ones(prev.shape[:2])]))
