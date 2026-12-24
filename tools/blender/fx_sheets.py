# 흐르는 이펙트 장면 묶음 (불꽃·폭발·불덩이·서리 덩이·눈보라 소용돌이·빛기둥·연기). 계산(노이즈)으로 그린다.
# blender --background --factory-startup --python tools/blender/fx_sheets.py -- <출력폴더> [이름,...]
# 가로로 이어 붙인 장면 (폭발만 5칸씩 여러 줄). 장면 크기는 src/data/skillFx.ts 의 표와 같아야 한다.
import os
import struct
import sys
import zlib

import numpy as np

A = sys.argv[sys.argv.index('--') + 1:]
OUT = A[0]
ONLY = A[1].split(',') if len(A) > 1 else None


def save(name, px):
    """px: h×w×4 (0~1, 위에서 아래로)"""
    a = (np.clip(px, 0, 1) * 255 + 0.5).astype(np.uint8)
    h, w = a.shape[:2]
    raw = b''.join(b'\0' + a[y].tobytes() for y in range(h))

    def ch(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    p = os.path.join(OUT, name + '.png')
    with open(p, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))
    print('OUT', name, w, h, os.path.getsize(p) // 1024, 'KB')


def lattice(seed, n):
    return np.random.default_rng(seed).random((n, n))


def noise(x, y, g):
    """격자 g (n×n) 값을 부드럽게 이은 노이즈. x·y 는 격자 칸 단위, 끝이 이어진다"""
    n = g.shape[0]
    xi, yi = np.floor(x).astype(int), np.floor(y).astype(int)
    fx, fy = x - xi, y - yi
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    a, b = g[yi % n, xi % n], g[yi % n, (xi + 1) % n]
    c, d = g[(yi + 1) % n, xi % n], g[(yi + 1) % n, (xi + 1) % n]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def ramp(t, stops):
    t = np.clip(t, 0, 1)
    out = np.zeros(t.shape + (4,))
    ps = [s[0] for s in stops]
    for i in range(4):
        out[..., i] = np.interp(t, ps, [s[1][i] for s in stops])
    return out


FIRE = [(0, (0.25, 0.02, 0, 0)), (0.16, (0.55, 0.07, 0.01, 0.45)), (0.38, (0.95, 0.27, 0.03, 0.9)), (0.62, (1, 0.58, 0.12, 1)), (0.84, (1, 0.86, 0.42, 1)), (1, (1, 0.98, 0.84, 1))]
FROST = [(0, (0.03, 0.12, 0.3, 0)), (0.18, (0.08, 0.27, 0.6, 0.45)), (0.42, (0.22, 0.55, 0.92, 0.85)), (0.7, (0.6, 0.86, 1, 1)), (1, (1, 1, 1, 1))]


def flame():
    """제자리에서 타오르는 불꽃 12장 (이어짐) × 2가지 모양"""
    W, H, N, SS = 72, 112, 12, 2
    g1, g2 = lattice(1, 8), lattice(2, 8)
    rows = []
    for v in range(2):
        fr = []
        for k in range(N):
            t = k / N
            y, x = np.mgrid[0:H * SS, 0:W * SS]
            u = (x + 0.5) / (W * SS) * 2 - 1
            h = 1 - (y + 0.5) / (H * SS)  # 0 = 바닥, 1 = 꼭대기
            # 위로 흐르는 노이즈 (격자 8칸을 한 바퀴 = 이어짐)
            n1 = noise(u * 1.6 + 3 + v * 3.3, -h * 3.2 + 8 - t * 8 * -1, g1)
            n2 = noise(u * 3.4 + v * 5.1, -h * 6.5 + 8 + t * 16, g2) * 0.65 + noise(u * 6.8 + 2, -h * 11 + t * 24, g1) * 0.35
            sway = (n1 - 0.5) * 0.9 * h ** 0.8
            uu = u + sway
            wid = 0.86 * (1 - h) ** 0.75 * np.clip(h * 7 + 0.3, 0, 1) ** 0.6
            body = 1 - np.abs(uu) / np.maximum(wid, 1e-3)
            f = body * 1.15 - h * 0.42 + (n2 - 0.5) * (0.7 + 1.5 * h)
            f = np.clip(f, 0, 1.15) * np.clip((1 - h) * 6, 0, 1) * np.clip(h * 9 - (1 - np.abs(u)) * 0.0, 0, 1)
            fr.append(f.reshape(H, SS, W, SS).mean((1, 3)))
        rows.append(np.concatenate(fr, 1))
    save('fx_flame', ramp(np.concatenate(rows, 0) / 1.0, FIRE))


def boom():
    """불길 폭발 15장 (5칸 × 3줄): 번쩍 → 부풀며 뜯기는 불덩이 → 연기"""
    S, N, SS = 200, 15, 2
    gs = [lattice(11 + i, 16) for i in range(3)]
    fr = []
    y, x = np.mgrid[0:S * SS, 0:S * SS]
    u = (x + 0.5) / (S * SS) * 2 - 1
    w = (y + 0.5) / (S * SS) * 2 - 1
    for k in range(N):
        t = (k + 0.5) / N * 0.86
        R = 1.12 * (1 - (1 - t) ** 3.4)
        lift = 0.16 * t
        yy = w + lift
        r = np.hypot(u, yy * 1.08)
        # 바깥으로 흐르는 덩어리 노이즈
        q = 1 / (0.35 + R)
        a1 = noise(u * q * 2.4 + 5, yy * q * 2.4 + 5 + t * 0.8, gs[0])
        a2 = noise(u * q * 5.2 + 9, yy * q * 5.2 + 2 + t * 1.6, gs[1])
        a3 = noise(u * q * 11 + 1, yy * q * 11 + 7 + t * 2.4, gs[2])
        fb = a1 * 0.42 + a2 * 0.34 + a3 * 0.24
        edge = np.minimum(R * (0.5 + 0.95 * fb), 0.97)
        d = np.clip((edge - r) / (0.1 + 0.16 * t), 0, 1)
        # 뒤로 갈수록 구멍이 뚫리며 흩어짐
        tear = np.clip((fb - (t * 1.25 - 0.45)) * 5, 0, 1)
        dens = d * tear
        heat = np.clip(1.25 - t * 1.45 + (fb - 0.5) * 2.1 - r / np.maximum(R, 0.05) * 0.42, 0, 1)
        fire = ramp(np.clip(heat * dens, 0, 1), FIRE)
        smoke_a = dens * np.clip(t * 2.2 - 0.45, 0, 1) * (1 - t) * 1.5 * (1 - np.clip(heat * 2, 0, 1))
        sh = 0.1 + 0.12 * fb
        px = np.zeros(u.shape + (4,))
        fa = fire[..., 3] * np.clip((1 - t) * 3, 0, 1)
        A_ = fa + smoke_a * (1 - fa)
        for i, c in enumerate((sh, sh * 0.82, sh * 0.72)):
            px[..., i] = (fire[..., i] * fa + c * smoke_a * (1 - fa)) / np.maximum(A_, 1e-4)
        px[..., 3] = A_
        if k == 0:
            fl = np.clip(1 - np.hypot(u, w) / 0.55, 0, 1) ** 1.5
            px[..., :3] = px[..., :3] * (1 - fl[..., None]) + np.array([1, 0.95, 0.8]) * fl[..., None]
            px[..., 3] = np.maximum(px[..., 3], fl)
        # 줄이기 (투명도 곱해서)
        pm = px.copy()
        pm[..., :3] *= px[..., 3:4]
        pm = pm.reshape(S, SS, S, SS, 4).mean((1, 3))
        pm[..., :3] /= np.maximum(pm[..., 3:4], 1e-4)
        fr.append(pm)
    rows = [np.concatenate(fr[i:i + 5], 1) for i in range(0, N, 5)]
    save('fx_boom', np.concatenate(rows, 0))


def comet(name, pal, seed, tail=1.0):
    """오른쪽으로 날아가는 덩어리 8장 (이어짐): 둥근 머리 + 뜯기며 흐르는 꼬리"""
    W, H, N, SS = 128, 60, 8, 2
    g1, g2 = lattice(seed, 8), lattice(seed + 1, 8)
    fr = []
    y, x = np.mgrid[0:H * SS, 0:W * SS]
    X = (x + 0.5) / (H * SS) * 2  # 높이 = 2 단위
    Y = (y + 0.5) / (H * SS) * 2 - 1
    L = W / H * 2
    hx = L - 0.78  # 머리 가운데
    for k in range(N):
        t = k / N
        s = np.clip((hx - X) / hx, 0, 1)  # 0 = 머리, 1 = 꼬리 끝
        n1 = noise(X * 1.6 + t * 8, Y * 1.7 + 4, g1)
        n2 = noise(X * 3.6 + t * 16, Y * 3.4 + 4, g2)
        yy = Y + (n1 - 0.5) * 0.75 * s
        wid = 0.5 * (1 - s) ** 0.7
        head = 1 - np.hypot(X - hx, Y) / 0.56
        tl = (1 - np.abs(yy) / np.maximum(wid, 1e-3)) * (X < hx)
        f = np.maximum(head * 1.5, tl * 1.15 - s * 0.55 * tail + (n2 - 0.5) * (0.25 + 1.1 * s))
        f = np.clip(f, 0, 1.1) * np.clip(X * 3, 0, 1) * np.clip((1 - np.abs(Y)) * 5, 0, 1)
        fr.append(f.reshape(H, SS, W, SS).mean((1, 3)))
    save(name, ramp(np.concatenate(fr, 1), pal))


def swirl():
    """눈보라 소용돌이 (위에서 본 원, 게임에서 돌리며 세로로 납작하게). 흰색 바탕"""
    S, SS = 320, 2
    g = [lattice(41 + i, 16) for i in range(3)]
    y, x = np.mgrid[0:S * SS, 0:S * SS]
    u = (x + 0.5) / (S * SS) * 2 - 1
    w = (y + 0.5) / (S * SS) * 2 - 1
    r = np.hypot(u, w)
    a = np.arctan2(w, u) / (2 * np.pi)
    tw = a + r * 0.55
    # 각도 방향은 정수 배수여야 이어짐
    n = noise(tw * 16, r * 5 + 3, g[0]) * 0.5 + noise(tw * 32, r * 11 + 1, g[1]) * 0.3 + noise(tw * 64, r * 22, g[2]) * 0.2
    arms = 0.5 + 0.5 * np.cos((tw * 3) * 2 * np.pi)
    v = np.clip((n - 0.42) * 2.6, 0, 1) * (0.35 + 0.65 * arms)
    m = np.clip((1 - r) * 3.2, 0, 1) * np.clip(r * 3.5 + 0.1, 0, 1)
    al = np.clip(v * m, 0, 1)
    px = np.ones(u.shape + (4,))
    px[..., 3] = al
    save('fx_swirl', px.reshape(S, SS, S, SS, 4).mean((1, 3)))


def pillar():
    """하늘에서 내려오는 빛기둥 (흰색 바탕, 아래가 바닥)"""
    W, H = 112, 384
    y, x = np.mgrid[0:H, 0:W]
    u = (x + 0.5) / W * 2 - 1
    h = 1 - (y + 0.5) / H
    g = lattice(61, 16)
    rays = noise(u * 7 + 8, h * 0.7 + 2, g) * 0.6 + noise(u * 15 + 8, h * 0.9 + 5, g) * 0.4
    wid = 0.42 + 0.16 * h
    core = np.exp(-(u / (wid * 0.32)) ** 2)
    soft = np.exp(-(u / (wid * 0.85)) ** 2)
    f = core * 0.95 + soft * (0.2 + 0.75 * np.clip((rays - 0.3) * 1.8, 0, 1))
    # 바닥 둥근 끝, 위로 갈수록 옅게
    foot = np.clip((h - 0.028 + 0.028 * np.sqrt(np.clip(1 - u ** 2, 0, 1))) * 40, 0, 1)
    f *= foot * (0.25 + 0.75 * (1 - h) ** 0.8) * np.clip((1 - h) * 5, 0, 1) * np.clip((1 - np.abs(u)) * 4, 0, 1)
    px = np.ones((H, W, 4))
    px[..., 3] = np.clip(f, 0, 1)
    save('fx_pillar', px)


def puff():
    """연기·냉기 뭉치 4가지 (흰색 바탕)"""
    S = 96
    y, x = np.mgrid[0:S, 0:S]
    u = (x + 0.5) / S * 2 - 1
    w = (y + 0.5) / S * 2 - 1
    fr = []
    for v in range(4):
        g1, g2 = lattice(71 + v, 8), lattice(81 + v, 16)
        n = noise(u * 2 + 4, w * 2 + 4, g1) * 0.65 + noise(u * 5 + 8, w * 5 + 8, g2) * 0.35
        r = np.hypot(u, w)
        al = np.clip((0.5 + 0.75 * n - r) * 1.7, 0, 1) * np.clip((1 - r) * 4, 0, 1) * (0.55 + 0.6 * n)
        px = np.ones((S, S, 4))
        px[..., 3] = np.clip(al, 0, 1) * 0.8
        fr.append(px)
    save('fx_puff', np.concatenate(fr, 1))


def cut():
    """칼자국: 가운데가 굵고 양끝이 뾰족한 살짝 휜 베인 자국 (흰색 바탕, 가로)"""
    W, H = 256, 64
    y, x = np.mgrid[0:H, 0:W]
    u = (x + 0.5) / W * 2 - 1
    w = (y + 0.5) / H * 2 - 1
    c = 0.42 * (u ** 2) - 0.12
    th = 0.36 * np.clip(1 - np.abs(u) ** 1.7, 0, 1) ** 0.9
    d = w - c
    up = np.clip(1 - np.clip(-d, 0, None) / np.maximum(th * 0.35, 1e-3), 0, 1)
    dn = np.clip(1 - np.clip(d, 0, None) / np.maximum(th * 1.5, 1e-3), 0, 1) ** 1.6
    al = np.where(d < 0, up, dn) * np.clip((1 - np.abs(u)) * 8, 0, 1)
    px = np.ones((H, W, 4))
    px[..., 3] = al
    save('fx_cut', px)


def trail():
    """무기가 지나간 바람 자국: 가로 = 꼬리(0) → 날(1), 세로 = 바깥(날 끝) → 안쪽. 색은 게임에서 입힘"""
    W, H, SS = 256, 64, 3
    y, x = np.mgrid[0:H * SS, 0:W * SS]
    t = (x + 0.5) / (W * SS)
    v = (y + 0.5) / (H * SS)
    g1, g2 = lattice(51, 32), lattice(52, 32)
    # 길게 끌리는 바람결 (가로로 길고 세로로 촘촘), 꼬리로 갈수록 갈라짐
    n = noise(t * 2.2 + 3, v * 15 + t * 1.5, g1) * 0.6 + noise(t * 5 + 9, v * 30 + t * 3, g2) * 0.4
    strand = np.clip((n - (0.58 - 0.36 * t)) * 4.2, 0, 1)
    body = strand * np.clip(1 - v, 0, 1) ** 1.25 * np.clip(v * 14, 0, 1)
    solid = np.exp(-((v - 0.16) / 0.13) ** 2) * t ** 1.3 * 0.34
    # 날 끝이 그은 가는 선
    edge = np.exp(-((v - 0.1) / (0.02 + 0.035 * t)) ** 2) * t ** 0.8
    fade = np.clip(t * 2.2, 0, 1) * np.clip((1 - t) * 6 - v * 0.35, 0, 1)
    al = np.clip(body * 0.75 + solid + edge, 0, 1) * fade
    c = np.clip(0.72 + edge * 0.5 + solid * 0.25, 0, 1)
    px = np.stack([c, c, c, al], -1)
    px = px.reshape(H, SS, W, SS, 4).mean((1, 3))
    save('fx_trail', px)


JOBS = {
    'fx_flame': flame, 'fx_boom': boom, 'fx_firecomet': lambda: comet('fx_firecomet', FIRE, 21), 'fx_icecomet': lambda: comet('fx_icecomet', FROST, 31, 1.2),
    'fx_swirl': swirl, 'fx_pillar': pillar, 'fx_puff': puff, 'fx_cut': cut, 'fx_trail': trail,
}
for k, f in JOBS.items():
    if not ONLY or k in ONLY:
        f()
print('DONE')
