# 2장 필드 보스: 늪의 여왕. 치마가 곧 늪이다 — 물풀과 진흙 자락에 빠져 죽은 자들의 손이 뻗어 나오고, 덩굴이 뒤에서 일렁인다
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import mobs_act1 as A1
import necro_minions as NM
import style
from mob_parts import W2, lerp, mul, solid

V = Vector
D = dict
QUEEN = [('idle', 24), ('walk', 16), ('a1', 16), ('a2', 20), ('s1', 20), ('tired', 12), ('death', 20)]
SECT = 8      # 자락을 나눈 수 (문어 다리처럼 차례로 물결친다)
VINES = [1.15, 1.95, 2.75, -2.6, -1.8, -1.05]                                           # 뒤에서 솟은 덩굴의 방향 (라디안, 0 = 앞)
DEAD = [(0.12, 0.33, 0.3), (-0.62, 0.36, 0.42), (0.8, 0.35, 0.46), (-1.35, 0.38, 0.26), (1.5, 0.38, 0.24), (-0.25, 0.27, 0.6)]  # 자락에서 뻗어 나온 팔 (방향, 반지름, 높이)


def polar(a, r, z):
    return V((math.cos(a) * r, math.sin(a) * r, z))


def vine_pts(k):
    a = VINES[k]
    q = 0.86 + 0.16 * math.sin(k * 2.3)
    s = 1 if a > 0 else -1
    return [polar(a, 0.34, 0.06), polar(a, 0.58, 0.36 * q), polar(a + 0.12 * s, 0.66, 0.8 * q), polar(a + 0.24 * s, 0.6, 1.2 * q), polar(a + 0.1 * s, 0.8, 1.52 * q)]


def queen_rest():
    r = {'mud': ((0, 0, 0), (0, 0, 0.1)), 'base': ((0, 0, 0), (0, 0, 0.36)), 'g1': ((0, 0, 0.36), (0, 0, 0.8)), 'waist': ((0, 0, 0.8), (0, 0, 1.02)), 'chest': ((0, 0, 1.02), (0, 0, 1.36)),
         'neck': ((0, 0, 1.36), (0.05, 0, 1.5)), 'head': ((0.05, 0, 1.5), (0.06, 0, 1.7)), 'jaw': ((0.06, 0, 1.54), (0.15, 0, 1.47)),
         'crown': ((0.05, 0, 1.68), (0.05, 0, 2.0)), 'h0': ((0.02, 0, 1.62), (0, 0, 1.3)), 'h1': ((0, 0, 1.3), (0, 0, 0.9))}
    for k in range(SECT):
        a = k / SECT * W2
        r[f's{k}'] = (polar(a, 0.27, 0.36), polar(a, 0.5, 0.02))
    for s, y in (('L', 1), ('R', -1)):
        a, b, c = V((-0.01, 0.19 * y, 1.3)), V((-0.04, 0.4 * y, 0.98)), V((0.08, 0.5 * y, 0.6))
        r['uarm' + s], r['farm' + s], r['hand' + s] = (a, b), (b, c), (c, c + V((0.03, 0.02 * y, -0.17)))
    for k in range(len(VINES)):
        p = vine_pts(k)
        for i in range(4):
            r[f'v{k}_{i}'] = (p[i], p[i + 1])
    for i, (a, q, z) in enumerate(DEAD):
        p0, p1 = polar(a, q, z), polar(a, q + 0.13, z + 0.1)
        r[f'd{i}a'], r[f'd{i}b'] = (p0, p1), (p1, polar(a, q + 0.27, z + 0.02))
    return r


def queen(P):
    B = K.Body(queen_rest())
    rnd = random.Random(9)
    weed = K.flesh_mat('weed', noise=11, mix=0.6, bump=1.0, rough=0.42, spec=0.4)
    skin = K.flesh_mat('skin', noise=9, mix=0.5, bump=0.7, rough=0.5, spec=0.3)
    wet = K.flesh_mat('wethair', noise=22, mix=0.4, bump=0.5, rough=0.3, spec=0.5)
    f, mud, moss, sk = P['weed'], P['mud'], P['moss'], P['flesh']
    # ── 발밑의 진흙 (움직이는 동안은 자락 밑에 숨고, 죽으면 넓게 퍼진다)
    bog = lerp(mud, f, 0.55)
    B.col = mul(bog, 0.5)
    B.ell('mud', (0, 0, -0.012), (0.33, 0.33, 0.03), k=0.04)
    for i in range(17):      # 밖으로 흘러 번진 줄기
        a = i / 17 * W2 + rnd.uniform(-0.12, 0.12)
        q = rnd.uniform(0.34, 0.56)
        B.path('mud', [polar(a, 0.22, -0.012), polar(a + rnd.uniform(-0.15, 0.15), q * 0.8, -0.012), polar(a + rnd.uniform(-0.2, 0.2), q, -0.016)], [0.05, 0.04, 0.024], k=0.035)
    for i in range(9):       # 물결과 거품
        a, q = rnd.uniform(0, W2), rnd.uniform(0.08, 0.4)
        B.path('mud', [polar(a + j * 0.22, q, 0.012) for j in range(5)], [0.004, 0.011, 0.013, 0.011, 0.004], k=0.02, col=mul(bog, 1.1))
        B.ell('mud', polar(a + 2, q * 0.9, 0.012), (0.02, 0.02, 0.018), k=0.012, col=mul(moss, 0.8))
    B.build('mud', cell=0.0115, mat=K.flesh_mat('bog', noise=12, mix=0.6, bump=0.8, rough=0.22, spec=0.6), ao=(0.02, 0.6), ridge=(0.02, 0.8))
    # ── 자락: 안쪽 덩어리 위에 물풀 가닥
    B.col = mul(mud, 0.7)
    B.ell('base', (0, 0, 0.1), (0.3, 0.3, 0.09), k=0.05)
    B.cone('base', (0, 0, 0.27), (0, 0, 0.36), 0.235, 0.215, k=0.05)
    B.cone('g1', (0, 0, 0.36), (0, 0, 0.8), 0.215, 0.085, k=0.05)
    B.cone('waist', (0, 0, 0.78), (0, 0, 1.0), 0.078, 0.07, k=0.04)
    n = 38
    for i in range(n):
        a0 = i / n * W2 + rnd.uniform(-0.06, 0.06)
        far = rnd.uniform(0.46, 0.68)
        late = 2 if i % 3 == 2 else 0     # 아래로 갈수록 가닥이 갈라져 는다
        ph = rnd.uniform(0, 6)
        col = (f, mud, mul(f, 1.35), moss, mul(f, 0.7))[i % 5]
        pts = []
        for z, q, w in ((0.9, 0.092, 0.024), (0.74, 0.145, 0.026), (0.56, 0.215, 0.031), (0.37, 0.295, 0.036), (0.2, 0.375, 0.038), (0.08, 0.46, 0.034), (0.022, far, 0.012)):
            pts.append((polar(a0 + 0.13 * math.sin(z * 6 + ph) * (1 - z), q, z), w))
        k = int(round((a0 % W2) / W2 * SECT)) % SECT
        for j, bn in enumerate(('waist', 'g1', 'g1', f's{k}', f's{k}', f's{k}')):
            if j < late:
                continue
            B.cone(bn, pts[j][0], pts[j + 1][0], pts[j][1], pts[j + 1][1], k=0.01, col=col, fur=0.2 if i % 5 in (0, 3) and j in (1, 2, 3) else 0.13 if j == 4 else 0.0)
    B.build('gown', cell=0.0135, mat=weed, ao=(0.03, 0.98), ridge=(0.03, 1.1))
    B.tufts(1050, lambda p: V((p[0] * 0.6, p[1] * 0.6, -1.7)), weed, width=0.013, col=moss, dark=0.45, tip=1.7, jitter=0.16, lift=0.22, seed=3)
    # ── 몸: 갈비뼈가 드러난 마른 몸을 물풀과 뿌리가 감쌌다
    B.col = sk
    B.cone('waist', (0, 0, 0.95), (0, 0, 1.06), 0.068, 0.074, k=0.05)
    B.ell('chest', (-0.005, 0, 1.2), (0.092, 0.135, 0.165), k=0.05)
    B.cone('chest', (-0.015, -0.16, 1.315), (-0.015, 0.16, 1.315), 0.05, 0.05, k=0.05)
    B.cone('neck', (-0.01, 0, 1.34), (0.045, 0, 1.54), 0.04, 0.034, k=0.03)
    for y in (1, -1):
        B.cone('neck', (0.05, 0.03 * y, 1.35), (0.03, 0.045 * y, 1.53), 0.011, 0.012, k=0.012)
        B.cone('chest', (0.075, 0.02 * y, 1.335), (0.02, 0.17 * y, 1.355), 0.015, 0.015, k=0.012, col=mul(sk, 1.3))
        for i in range(3):
            z = 1.3 - i * 0.035
            B.path('chest', [(0.085, 0.03 * y, z), (0.06, 0.1 * y, z + 0.008), (0.0, 0.135 * y, z + 0.02)], [0.009, 0.01, 0.009], k=0.01, col=mul(sk, 1.25))
        s = 'L' if y > 0 else 'R'
        a, b = B.rest['uarm' + s]
        c = B.rest['farm' + s][1]
        B.ell('uarm' + s, a, (0.05, 0.05, 0.05), k=0.03)
        B.path('uarm' + s, [a, a.lerp(b, 0.45), b], [0.04, 0.034, 0.026], k=0.025)
        B.path('farm' + s, [b, b.lerp(c, 0.35), c], [0.03, 0.033, 0.02], k=0.02)
        B.ell('farm' + s, b + V((-0.02, 0, 0)), (0.026, 0.024, 0.03), k=0.015, col=mul(sk, 1.25))
        B.path('farm' + s, [b.lerp(c, 0.2) + V((0.02, 0, 0)), c + V((0.008, 0, 0))], [0.009, 0.008], k=0.01, col=mul(sk, 0.7))
    B.build('body', cell=0.0095, mat=skin, ao=(0.025, 0.95), ridge=(0.022, 0.6))
    for i in range(11):   # 물풀로 짠 몸옷: 어깨에서 허리로 비스듬히
        a = i / 11 * W2
        B.path('chest', [polar(a, 0.112, 1.255 - 0.03 * math.cos(a)) + V((0, math.sin(a) * 0.035, 0)), polar(a + 0.35, 0.112, 1.14) + V((0, math.sin(a + 0.35) * 0.025, 0)), polar(a + 0.7, 0.088, 1.02)], [0.024, 0.027, 0.025], k=0.02, col=(f, moss, mul(f, 0.7))[i % 3], fur=0.12)
        B.cone('waist', polar(a + 0.7, 0.088, 1.02), polar(a + 1.0, 0.1, 0.9), 0.025, 0.026, k=0.02, col=(f, moss, mul(f, 0.7))[i % 3], fur=0.12)
    B.build('bodice', cell=0.0105, mat=weed, ao=(0.025, 0.95), ridge=(0.022, 0.7))
    B.tufts(260, lambda p: V((p[0] * 0.8, p[1] * 0.8, -1.7)), weed, width=0.012, dark=0.45, tip=1.6, jitter=0.14, lift=0.2, seed=6)
    for s, y in (('L', 1), ('R', -1)):   # 어깨 이끼 망토와 팔에 늘어진 물풀
        a, b = B.rest['uarm' + s]
        c = B.rest['farm' + s][1]
        B.ell('chest', a + V((-0.02, -0.03 * y, 0.035)), (0.075, 0.075, 0.045), k=0.03, col=moss, fur=0.24)
        B.ell('uarm' + s, a + V((0, 0.03 * y, 0.0)), (0.062, 0.05, 0.055), k=0.03, col=mul(moss, 0.8), fur=0.24)
        B.path('uarm' + s, [a.lerp(b, 0.3), b], [0.036, 0.03], k=0.02, col=f, fur=0.18)
        B.path('farm' + s, [b, b.lerp(c, 0.55)], [0.034, 0.03], k=0.02, col=f, fur=0.2)
        B.build('moss' + s, cell=0.011, mat=weed, ao=(0.02, 0.8))
        B.tufts(300, lambda p: V((p[0] * 0.3, 0, -1.7)), weed, width=0.012, dark=0.45, tip=1.7, jitter=0.15, lift=0.22, seed=11 + y)
        K.hand(B, s, mul(sk, 0.8), skin, solid('nail', P['nail'], rough=0.35), size=1.75, claw=0.15, curl=0.4, spread=0.5)
    # ── 얼굴
    h = lambda x, y, z: V((0.055 + x, y, 1.6 + z))  # noqa: E731
    B.col = sk
    B.ell('head', h(-0.01, 0, 0.03), (0.1, 0.082, 0.1), k=0.03)
    B.cone('head', h(0.03, 0, -0.02), h(0.055, 0, -0.075), 0.062, 0.036, k=0.03)
    B.path('head', [h(0.085, 0, 0.05), h(0.1, 0, 0.0), h(0.098, 0, -0.018)], [0.013, 0.014, 0.01], k=0.012, col=mul(sk, 1.2))
    for y in (1, -1):
        B.cone('head', h(0.09, 0.012 * y, 0.036), h(0.06, 0.07 * y, 0.072), 0.015, 0.012, k=0.012, col=mul(sk, 1.15))
        B.ell('head', h(0.062, 0.052 * y, -0.022), (0.026, 0.02, 0.016), k=0.012, col=mul(sk, 1.3))
        B.ell('head', h(0.085, 0.038 * y, 0.02), (0.03, 0.026, 0.021), rot=(18 * y, 0, 0), k=0.01, op='-')
        B.ell('head', h(0.05, 0.068 * y, -0.055), (0.035, 0.018, 0.034), k=0.012, op='-')
    B.ell('head', h(0.09, 0, -0.07), (0.05, 0.046, 0.026), k=0.008, op='-')
    B.build('head', cell=0.0058, mat=skin, ao=(0.016, 0.8), ridge=(0.02, 0.9))
    B.path('jaw', [h(0.01, 0.055, -0.075), h(0.07, 0.036, -0.125), h(0.09, 0, -0.135), h(0.07, -0.036, -0.125), h(0.01, -0.055, -0.075)], [0.018, 0.019, 0.021, 0.019, 0.018], k=0.012)
    B.build('jaw', cell=0.0058, mat=skin, ao=(0.016, 0.9), ridge=(0.02, 0.5))
    tooth, dark = solid('tooth', P['tooth']), style.material('mouth', (0.03, 0.012, 0.008), noise_mix=0.1)
    with B.rigid('head'):
        C.ball(h(0.045, 0, -0.075), 0.042, dark, scale=(1, 0.95, 0.9), sub=1)
        for y in (1, -1):
            e = C.eye(h(0.078, 0.038 * y, 0.02), 0.0185, P['eye'], 1.7)
            e.scale = (0.7, 1.2, 0.8)
        for i in range(9):
            y = (i - 4) * 0.0095
            C.limb(h(0.1 - abs(y) * 0.6, y, -0.045), h(0.105 - abs(y) * 0.6, y, -0.045 - (0.032 if i % 2 else 0.046)), 0.0052, 0.0006, tooth, sub=0, verts=5)
    with B.rigid('jaw'):
        for i in range(8):
            y = (i - 3.5) * 0.0098
            C.limb(h(0.095 - abs(y) * 0.7, y, -0.12), h(0.1 - abs(y) * 0.7, y, -0.12 + (0.028 if i % 2 else 0.04)), 0.005, 0.0006, tooth, sub=0, verts=5)
    # ── 젖은 머리칼: 얼굴 옆을 가리며 허리까지
    hair = P['hair']
    for i in range(38):
        a = rnd.uniform(0.95, W2 - 0.95) if i > 3 else (0.72, -0.72, 0.85, -0.85)[i]
        fr = max(0, math.cos(a))
        w = rnd.uniform(0.009, 0.0155)
        c0, c1 = math.cos(a), math.sin(a)
        end = rnd.uniform(0.92, 1.12) if fr < 0.6 else rnd.uniform(1.15, 1.35)
        pts = [h(-0.01 + c0 * 0.03, c1 * 0.03, 0.128), h(-0.01 + c0 * 0.095, c1 * 0.082, 0.07), h(-0.015 + c0 * 0.112, c1 * 0.098, -0.05), V((0.03 + c0 * 0.14, c1 * 0.135, 1.36)), V((0.0 + c0 * 0.15, c1 * 0.165, 1.2)), V((c0 * 0.155, c1 * 0.17, end))]
        for j, bn in enumerate(('head', 'head', 'h0', 'h1', 'h1')):
            B.cone(bn, pts[j], pts[j + 1], w * (1.1 - j * 0.12), w * (1.0 - j * 0.12) if j < 4 else 0.002, k=0.009, col=mul(hair, rnd.uniform(0.7, 1.5)))
    B.build('hair', cell=0.0078, mat=wet, ao=(0.014, 0.8), ridge=(0.014, 0.9))
    # ── 관: 늪에서 건진 썩은 가지가 사슴뿔처럼 넓게, 이끼가 늘어짐
    drift = K.flesh_mat('drift', noise=13, mix=0.6, bump=1.3, rough=0.75, spec=0.15)
    dw = P['wood']
    tips = []

    def antler(p, d, L, r, y, depth):
        pts, q = [V(p)], V(d).normalized()
        for i in range(4):
            q = (q + V((rnd.uniform(-0.12, 0.1), 0.1 * y * (1 if i < 2 else -1.6), 0.28))).normalized()
            pts.append(pts[-1] + q * L / 4)
        B.path('crown', pts, [r, r * 0.86, r * 0.7, r * 0.48, r * 0.1], k=0.012, col=mul(dw, rnd.uniform(0.8, 1.2)))
        tips.extend(pts[1:4])
        if depth:
            for i in (1, 2, 3):
                e = (q * 0.4 + V((rnd.uniform(0.1, 0.7), y * rnd.uniform(-0.1, 0.8), 1))).normalized()
                antler(pts[i], e, L * rnd.uniform(0.32, 0.46), r * 0.6, y, depth - 1)
    for y in (1, -1):
        antler(h(-0.02, 0.055 * y, 0.1), (-0.2, 1.05 * y, 0.45), 0.62, 0.03, y, 1)
        antler(h(0.03, 0.04 * y, 0.115), (0.1, 0.5 * y, 1.0), 0.3, 0.02, y, 0)
        antler(h(-0.06, 0.03 * y, 0.115), (-0.5, 0.35 * y, 1.0), 0.36, 0.021, y, 0)
    ring = [h(-0.005 + 0.106 * math.cos(a), 0.092 * math.sin(a), 0.085 + 0.012 * math.sin(a * 4)) for a in [i / 14 * W2 for i in range(15)]]
    B.path('crown', ring, [0.017] * 15, k=0.012, col=dw)
    B.build('crown', cell=0.0088, mat=drift, ao=(0.018, 0.9), ridge=(0.02, 0.8))
    for i, p in enumerate(tips[::2]):
        L = rnd.uniform(0.1, 0.24)
        B.path('crown', [p, p + V((0.005, 0.01, -L * 0.5)), p + V((0, 0, -L))], [0.013, 0.012, 0.002], k=0.008, col=mul(moss, rnd.uniform(0.7, 1.2)))
    B.build('drape', cell=0.0088, mat=weed, ao=(0.012, 0.5))
    # ── 뒤의 덩굴: 가시 돋친 굵은 뿌리
    thorn = solid('thorn', P['nail'], rough=0.4)
    for k in range(len(VINES)):
        p = vine_pts(k)
        R = [0.062, 0.05, 0.038, 0.026, 0.006]
        ext = [p[0] * 2 - p[1], *p, p[4] * 2 - p[3]]
        curve = []
        for i in range(4):       # 부드럽게 휜 줄기
            a, b, c, d = ext[i:i + 4]
            for j in range(3):
                u = j / 3
                curve.append(((b * 2 + (c - a) * u + (a * 2 - b * 5 + c * 4 - d) * u * u + (b * 3 - a - c * 3 + d) * u ** 3) * 0.5, R[i] + (R[i + 1] - R[i]) * u))
        curve.append((p[4], R[4]))
        for j in range(12):
            (c0, r0), (c1, r1) = curve[j], curve[j + 1]
            bn = f'v{k}_{j // 3}'
            B.cone(bn, c0, c1, r0 * 0.86, r1 * 0.86, k=0.02, col=lerp(mud, f, j / 12))
            for q in (0, 1, 2):  # 꼬인 두 줄기와 결
                g = [polar(VINES[k], 1, 0) * math.cos(j * 0.8 + e * 0.8 + q * 2.1) + polar(VINES[k] + 1.57, 1, 0) * math.sin(j * 0.8 + e * 0.8 + q * 2.1) for e in (0, 1)]
                B.cone(bn, c0 + g[0] * r0 * 0.62, c1 + g[1] * r1 * 0.62, r0 * 0.46, r1 * 0.46, k=0.008, col=mul(f, (1.35, 0.7, 1.0)[q]))
        B.build(f'vine{k}', cell=0.0115, mat=weed, ao=(0.02, 0.9), ridge=(0.02, 0.7))
        for i in range(4):
            with B.rigid(f'v{k}_{i}'):
                for j in range(3):
                    c = p[i].lerp(p[i + 1], j / 3 + 0.15)
                    d = (polar(VINES[k], 1, 0) * rnd.uniform(-0.2, 1) + polar(VINES[k] + 1.57, rnd.choice((1, -1)), 0) + V((0, 0, 0.4))).normalized()
                    r = R[i] + (R[i + 1] - R[i]) * j / 3
                    C.limb(c + d * r * 0.6, c + d * (r + 0.05 + r * 0.4), 0.012, 0.001, thorn, sub=0, verts=5)
    # ── 자락에서 뻗어 나온 죽은 자들의 팔
    dead = P['dead']
    for i, (a, q, z) in enumerate(DEAD):
        p0, p1 = B.rest[f'd{i}a']
        p2 = B.rest[f'd{i}b'][1]
        out = polar(a, 1, 0)
        sd = polar(a + 1.57, 1, 0)
        B.col = mul(dead, rnd.uniform(0.8, 1.15))
        B.path(f'd{i}a', [p0 - out * 0.08 - V((0, 0, 0.05)), p0, p1], [0.034, 0.029, 0.021], k=0.015)
        B.path(f'd{i}b', [p1, p1.lerp(p2, 0.4), p2], [0.023, 0.024, 0.014], k=0.012)
        d = (p2 - p1).normalized()
        B.ell(f'd{i}b', p2 + d * 0.025, (0.024, 0.024, 0.02), k=0.012)
        for j in range(5):
            u = (j - 2) / 2
            k0 = p2 + d * 0.035 + sd * u * 0.022
            k1 = k0 + (d + sd * u * 0.6 + V((0, 0, 0.25))).normalized() * 0.04
            k2 = k1 + (d + sd * u * 0.3 - V((0, 0, 0.7))).normalized() * 0.036
            B.path(f'd{i}b', [k0, k1, k2], [0.0095, 0.0085, 0.005], k=0.006)
    B.build('dead', cell=0.0076, mat=skin, ao=(0.016, 0.95), ridge=(0.016, 0.7))
    bone = solid('bone', P['bone'], noise_scale=9, noise_mix=0.7, bump=0.6)
    m = P_.M_(bone, P['eye'])
    for k, a, q, z, r, t in ((7, -0.42, 0.42, 0.17, 0.068, 0.3), (1, 0.52, 0.45, 0.12, 0.062, -0.4), (0, 0.06, 0.5, 0.06, 0.055, 0.1)):   # 자락에 휩쓸린 해골
        with B.rigid(f's{k}'):
            NM.skull(m, bone, polar(a, q, z), r, polar(a, 1, 0.12), jaw=0.25, horn=0, lit=False, tilt=t)
    return B


Q0 = dict(lift=0.0, base=(0, 0, 0), g1=(0, 0, 0), waist=(2, 0, 0), chest=(6, 0, 0), neck=(6, 0, 0), head=(-6, 0, 4), jaw=8, L=(0.34, 0.46, 0.86), R=(0.34, -0.46, 0.86), eL=(-0.5, 1, 0.1), eR=(-0.5, -1, 0.1),
          wL=(-30, 0, 0), wR=(-30, 0, 0), hem=0.0, wave=7.0, vine=(0, 0), sway=9.0, dead=0.0, hair=0.0)
# vine = (안팎, 옆으로) 기울임, hem = 자락이 들리는 각도, wave = 물결 크기, dead = 팔들이 뻗는 정도
Q_A1 = [(0, Q0),
        (0.34, {**Q0, 'g1': (-3, -8, 0), 'waist': (-4, -12, 0), 'chest': (-6, -22, 0), 'head': (4, 24, -6), 'jaw': 22, 'R': (-0.18, -0.74, 1.5), 'eR': (-0.5, -1, 0.2), 'wR': (-60, 0, 0), 'L': (0.46, 0.36, 1.0), 'hem': 4, 'vine': (-14, 0), 'dead': 0.3}),
        (0.45, {**Q0, 'g1': (-4, -10, 0), 'waist': (-5, -14, 0), 'chest': (-8, -26, 0), 'head': (4, 28, -8), 'jaw': 28, 'R': (-0.24, -0.72, 1.56), 'eR': (-0.5, -1, 0.2), 'wR': (-66, 0, 0), 'L': (0.48, 0.34, 1.02), 'hem': 5, 'vine': (-18, 0), 'dead': 0.4}),
        (0.58, {**Q0, 'g1': (9, 8, 0), 'waist': (12, 12, 0), 'chest': (16, 24, 0), 'head': (-22, -22, 8), 'jaw': 40, 'R': (0.78, 0.02, 0.88), 'eR': (0, -1, 0.5), 'wR': (0, 0, 0), 'L': (-0.1, 0.62, 0.9), 'hem': -2, 'vine': (20, 0), 'dead': 1.0, 'hair': 14}),
        (0.7, {**Q0, 'g1': (9, 11, 0), 'waist': (12, 15, 0), 'chest': (16, 30, 0), 'head': (-20, -26, 8), 'jaw': 32, 'R': (0.6, 0.34, 0.76), 'eR': (0, -1, 0.5), 'wR': (10, 0, 0), 'L': (-0.14, 0.6, 0.88), 'hem': 0, 'vine': (14, 0), 'dead': 0.8, 'hair': 8}), (1, Q0)]
Q_A2 = [(0, Q0),
        (0.34, {**Q0, 'lift': 0.04, 'g1': (-6, 0, 0), 'waist': (-8, 0, 0), 'chest': (-12, 0, 0), 'neck': (0, 0, 0), 'head': (-8, 0, 0), 'jaw': 34, 'L': (0.12, 0.5, 1.72), 'R': (0.12, -0.5, 1.72), 'eL': (-0.2, 1, 0.2), 'eR': (-0.2, -1, 0.2), 'wL': (-50, 0, 0), 'wR': (-50, 0, 0), 'hem': 9, 'vine': (-20, 0), 'dead': 0.4}),
        (0.47, {**Q0, 'lift': 0.05, 'g1': (-8, 0, 0), 'waist': (-10, 0, 0), 'chest': (-15, 0, 0), 'neck': (0, 0, 0), 'head': (-8, 0, 0), 'jaw': 40, 'L': (0.08, 0.48, 1.78), 'R': (0.08, -0.48, 1.78), 'eL': (-0.2, 1, 0.2), 'eR': (-0.2, -1, 0.2), 'wL': (-58, 0, 0), 'wR': (-58, 0, 0), 'hem': 12, 'vine': (-24, 0), 'dead': 0.5}),
        (0.6, {**Q0, 'lift': -0.03, 'g1': (17, 0, 0), 'waist': (24, 0, 0), 'chest': (30, 0, 0), 'neck': (0, 0, 0), 'head': (-46, 0, 0), 'jaw': 44, 'L': (0.72, 0.26, 0.2), 'R': (0.72, -0.26, 0.2), 'eL': (-0.1, 1, 0.8), 'eR': (-0.1, -1, 0.8), 'wL': (-20, 0, 0), 'wR': (-20, 0, 0), 'hem': -4, 'vine': (30, 0), 'dead': 1.2, 'hair': 24}),
        (0.78, {**Q0, 'lift': -0.03, 'g1': (16, 0, 0), 'waist': (22, 0, 0), 'chest': (28, 0, 0), 'neck': (0, 0, 0), 'head': (-44, 0, 0), 'jaw': 34, 'L': (0.72, 0.26, 0.18), 'R': (0.72, -0.26, 0.18), 'eL': (-0.1, 1, 0.8), 'eR': (-0.1, -1, 0.8), 'wL': (-14, 0, 0), 'wR': (-14, 0, 0), 'hem': 0, 'vine': (22, 0), 'dead': 1.0, 'hair': 14}), (1, Q0)]
Q_S1 = [(0, Q0),
        (0.3, {**Q0, 'lift': -0.02, 'g1': (8, 0, 0), 'waist': (12, 0, 0), 'chest': (16, 0, 0), 'head': (-10, 0, 0), 'jaw': 6, 'L': (0.4, 0.2, 0.72), 'R': (0.4, -0.2, 0.72), 'wL': (-60, 0, 0), 'wR': (-60, 0, 0), 'hem': -5, 'vine': (24, 0), 'dead': 0.0, 'hair': 10}),
        (0.7, {**Q0, 'lift': 0.07, 'g1': (-5, 0, 0), 'waist': (-9, 0, 0), 'chest': (-15, 0, 0), 'neck': (-8, 0, 0), 'head': (-18, 0, 0), 'jaw': 46, 'L': (0.1, 0.62, 1.86), 'R': (0.1, -0.62, 1.86), 'eL': (-0.2, 1, -0.4), 'eR': (-0.2, -1, -0.4), 'wL': (-34, 0, 0), 'wR': (-34, 0, 0), 'hem': 13, 'wave': 12, 'vine': (-26, 0), 'sway': 15, 'dead': 1.3}),
        (0.86, {**Q0, 'lift': 0.06, 'g1': (-4, 0, 0), 'waist': (-8, 0, 0), 'chest': (-13, 0, 0), 'neck': (-6, 0, 0), 'head': (-16, 0, 0), 'jaw': 40, 'L': (0.12, 0.64, 1.8), 'R': (0.12, -0.64, 1.8), 'eL': (-0.2, 1, -0.4), 'eR': (-0.2, -1, -0.4), 'wL': (-28, 0, 0), 'wR': (-28, 0, 0), 'hem': 10, 'wave': 12, 'vine': (-22, 0), 'sway': 15, 'dead': 1.2}), (1, Q0)]


def queen_mats(B, p, w):
    """p = 자세, w = 일렁임의 때 (0~2π, 끝과 처음이 이어짐)"""
    r, sn = B.rest, math.sin
    M = {'mud': Matrix.Diagonal((0.9, 0.9, 1, 1))}
    M['base'] = Matrix.Translation((0, 0, p['lift'])) @ K.around(V((0, 0, 0.0)), K.euler(*p['base']))
    M['g1'] = M['base'] @ K.around(r['g1'][0], K.euler(*p['g1']))
    M['waist'] = M['g1'] @ K.around(r['waist'][0], K.euler(*p['waist']))
    M['chest'] = M['waist'] @ K.around(r['chest'][0], K.euler(*p['chest']))
    M['neck'] = M['chest'] @ K.around(r['neck'][0], K.euler(*p['neck']))
    M['head'] = M['neck'] @ K.around(r['head'][0], K.euler(*p['head']))
    M['jaw'] = M['head'] @ K.around(r['jaw'][0], K.euler(p['jaw']))
    M['crown'] = M['head'].copy()
    # 머리칼: 고개가 숙여져도 아래로 늘어진다
    down = -(p['g1'][0] + p['waist'][0] + p['chest'][0])
    M['h0'] = M['neck'] @ K.around(r['h0'][0], K.euler(p['head'][0] * 0.4 + down * 0.2 + p['hair'] + 2 * sn(w - 0.8), p['head'][1] * 0.5, 2.5 * math.cos(w - 0.8)))
    M['h1'] = M['h0'] @ K.around(r['h1'][0], K.euler(down * 0.25 + p['hair'] + 4 * sn(w - 1.6), 0, 4 * math.cos(w - 1.6)))
    for k in range(SECT):
        a = k / SECT * W2
        ax = polar(a + math.pi / 2, 1, 0)
        ang = -p['hem'] - p['wave'] * sn(w - a * 2 - 0.4)     # 앞에서 뒤로 도는 물결
        M[f's{k}'] = M['base'] @ K.around(r[f's{k}'][0], K.rot('Z', p['wave'] * 0.6 * sn(w - a * 2 - 1.4)) @ Matrix.Rotation(math.radians(max(-20, min(2.5, ang))), 4, ax))
    for s in 'LR':
        a, b = r['uarm' + s]
        c = r['farm' + s][1]
        sh = M['chest'] @ a
        el, wr = K.ik(sh, V(p[s]), (b - a).length, (c - b).length, V(p['e' + s]))
        M['uarm' + s] = K.swing(M['chest'], a, b, sh, el)
        M['farm' + s] = K.swing(M['uarm' + s], b, c, el, wr)
        M['hand' + s] = M['farm' + s] @ K.around(c, K.euler(*p['w' + s]))
    for k, a in enumerate(VINES):
        par = M['base']
        side, out = polar(a, 1, 0), polar(a + math.pi / 2, 1, 0)
        for i in range(4):
            q = (0.35, 0.7, 1.0, 1.4)[i]
            # 앞(+X)으로 휘두르기 + 저마다 다른 박자로 일렁임
            R = Matrix.Rotation(math.radians(p['vine'][0] * q * 0.55), 4, 'Y') @ Matrix.Rotation(math.radians(p['sway'] * q * 0.8 * sn(w - i * 0.9 + k * 2.1)), 4, side) @ Matrix.Rotation(math.radians(p['sway'] * q * 0.6 * sn(w - i * 0.9 + k * 1.3 + 1)), 4, out)
            M[f'v{k}_{i}'] = par = par @ K.around(r[f'v{k}_{i}'][0], R)
    for i, (a, q, z) in enumerate(DEAD):
        ax = polar(a + math.pi / 2, 1, 0)
        e = p['dead']
        M[f'd{i}a'] = M['g1' if z > 0.36 else 'base'] @ K.around(r[f'd{i}a'][0], K.rot('Z', 13 * sn(w + i * 2.2)) @ Matrix.Rotation(math.radians(-20 * e + 11 * sn(w * (1 + i % 2) + i * 1.7)), 4, ax))
        M[f'd{i}b'] = M[f'd{i}a'] @ K.around(r[f'd{i}b'][0], K.rot('Z', 10 * sn(w + i * 2.2 - 0.7)) @ Matrix.Rotation(math.radians(12 - 26 * e + 17 * sn(w * (1 + i % 2) + i * 1.7 - 0.9)), 4, ax))
    return M


def queen_pose(B, act, t):
    w = W2 * t
    sn, cs = math.sin, math.cos
    if act == 'idle':
        p = {**Q0, 'g1': (1.5 * sn(w), 0, 1.6 * cs(w)), 'waist': (2 + 2 * sn(w - 0.5), 2 * cs(w), 1.6 * cs(w - 0.5)), 'chest': (6 + 2.5 * sn(w - 0.9), 3 * cs(w - 0.4), 0),
             'head': (-6 + 3 * sn(w - 1.4), 5 * cs(w - 1.0), 4 + 5 * sn(w - 0.6)), 'jaw': 9 + 6 * sn(w - 0.3),
             'L': (0.34 + 0.05 * sn(w - 1), 0.46 + 0.03 * cs(w), 0.88 + 0.06 * sn(w - 0.5)), 'R': (0.34 + 0.05 * sn(w + 1.9), -0.46 + 0.03 * cs(w), 0.88 + 0.06 * sn(w + 2.4)),
             'wL': (-34 + 12 * sn(w - 1.7), 0, 0), 'wR': (-34 + 12 * sn(w + 1.2), 0, 0)}
    elif act == 'tired':  # 지침: 앞으로 축 늘어져 헐떡인다
        b = sn(w)
        p = {**Q0, 'lift': -0.03, 'g1': (8 + 1.5 * b, 0, 5), 'waist': (10 + 2 * b, 0, 6), 'chest': (13 + 3.5 * sn(w - 0.4), 0, 6), 'neck': (2, 0, 6), 'head': (-10 + 5 * sn(w - 0.9), 0, 16), 'jaw': 26 + 10 * sn(w - 0.5),
             'L': (0.44, 0.3, 0.3 + 0.03 * b), 'R': (0.4, -0.36, 0.26 + 0.03 * b), 'eL': (-0.3, 1, 0.3), 'eR': (-0.3, -1, 0.3), 'wL': (10 + 5 * cs(w), 0, 0), 'wR': (14 + 5 * cs(w), 0, 0),
             'hem': -2, 'wave': 4, 'vine': (26, 0), 'sway': 5, 'dead': -0.2, 'hair': 4}
    elif act == 'walk':  # 늪째로 미끄러져 온다: 자락이 물결치고, 두 팔을 번갈아 뻗는다
        a = sn(w)
        p = {**Q0, 'lift': 0.015 + 0.015 * sn(2 * w), 'base': (3, 0, 0), 'g1': (8 + 2 * sn(2 * w), 4 * a, 2 * cs(w)), 'waist': (9, 6 * a, 2 * cs(w - 0.4)), 'chest': (12 + 2 * sn(2 * w - 0.8), 11 * a, -2 * cs(w - 0.7)),
             'head': (-26, -16 * a, 5 * sn(w - 0.8)), 'jaw': 18 + 8 * sn(2 * w),
             'L': (0.5 - 0.26 * a, 0.4, 0.98 - 0.1 * cs(w)), 'R': (0.5 + 0.26 * a, -0.4, 0.98 + 0.1 * cs(w)), 'wL': (-36 + 22 * cs(w), 0, 0), 'wR': (-36 - 22 * cs(w), 0, 0),
             'hem': 3, 'wave': 13, 'vine': (-16, 0), 'sway': 13, 'dead': 0.5 + 0.2 * sn(w), 'hair': -8}
    else:
        ks = {'a1': Q_A1, 'a2': Q_A2, 's1': Q_S1}[act]
        p = K.keys(ks, t)
        b = K.keys(ks, max(0, t - 0.06))   # 덩굴·머리칼·자락은 조금 늦게
        q = 1 - max(0, (t - 0.9) / 0.1)
        p = {**p, 'vine': K.mix(p['vine'], b['vine'], q), 'hem': K.mix(p['hem'], b['hem'], q), 'hair': K.mix(p['hair'], b['hair'], q), 'wL': K.mix(p['wL'], b['wL'], q), 'wR': K.mix(p['wR'], b['wR'], q)}
    return queen_mats(B, p, w)


# 죽음: 몸부림치다가 자기 늪 속으로 가라앉는다. 관과 뻗은 손만 남는다
Q_FALL = [(0, Q0),
          (0.14, {**Q0, 'g1': (-8, 6, 5), 'waist': (-10, 8, 5), 'chest': (-16, 10, 6), 'head': (-20, 0, 10), 'jaw': 48, 'L': (0.14, 0.6, 1.8), 'R': (0.0, -0.72, 1.6), 'eL': (-0.2, 1, 0), 'eR': (-0.2, -1, 0), 'wL': (-36, 0, 0), 'wR': (-40, 0, 0), 'hem': 14, 'wave': 14, 'vine': (-26, 0), 'sway': 24, 'dead': 1.3}),
          (0.3, {**Q0, 'g1': (8, -10, -6), 'waist': (10, -10, -6), 'chest': (14, -12, -8), 'head': (-30, 10, -14), 'jaw': 40, 'L': (0.5, 0.5, 1.2), 'R': (0.44, -0.6, 1.1), 'wL': (-30, 0, 0), 'wR': (-30, 0, 0), 'hem': 6, 'wave': 18, 'vine': (14, 0), 'sway': 26, 'dead': 1.2, 'hair': 8}),
          (0.6, {**Q0, 'g1': (2, 6, 5), 'waist': (4, 6, 5), 'chest': (4, 10, 8), 'head': (-34, 0, 12), 'jaw': 46, 'L': (0.26, 0.5, 1.5), 'R': (0.4, -0.52, 1.36), 'eL': (-0.2, 1, 0), 'eR': (-0.2, -1, 0), 'wL': (-50, 0, 0), 'wR': (-50, 0, 0), 'hem': 0, 'wave': 12, 'vine': (24, 0), 'sway': 20, 'dead': 1.0}),
          (1, {**Q0, 'g1': (6, 10, 8), 'waist': (8, 6, 7), 'chest': (10, 8, 8), 'head': (-12, 0, 16), 'jaw': 30, 'L': (0.16, 0.44, 1.98), 'R': (0.52, -0.5, 1.2), 'eL': (-0.2, 1, 0), 'eR': (-0.2, -1, 0), 'wL': (-24, 0, 0), 'wR': (-10, 0, 0), 'hem': 0, 'wave': 4, 'vine': (60, 0), 'sway': 10, 'dead': 0.7})]
SINK = [(0, 0.0), (0.22, 0.0), (0.36, 0.2), (0.52, 0.55), (0.68, 1.0), (0.86, 1.5), (1, 1.6)]


def queen_fall(B, act, t):
    p = K.keys(Q_FALL, t)
    M = queen_mats(B, p, W2 * (t * 1.6))
    z = K.keys(SINK, t)
    wide = 1 + 0.75 * min(1, max(0, (t - 0.2) / 0.55))
    down = Matrix.Translation((0, 0, -z))
    # 관은 끝까지 가라앉지 않고 비스듬히 떠 있다
    tilt = min(1, max(0, (t - 0.62) / 0.3))
    top = Matrix.Translation((0, 0, -z + 0.12 * tilt)) @ K.around(M['head'] @ V((0.05, 0, 1.68)), K.euler(-16 * tilt, 0, 30 * tilt))
    hem = Matrix.Translation((0, 0, -z * 0.42))
    for n in M:
        if n == 'mud':
            M[n] = Matrix.Diagonal((0.9 * wide, 0.9 * wide, 1 + 1.2 * (wide - 1), 1))
        elif n[0] == 's' and n[1:].isdigit():   # 자락은 넓게 퍼지며 잠긴다
            M[n] = hem @ Matrix.Diagonal((1 + (wide - 1) * 0.5, 1 + (wide - 1) * 0.5, 1, 1)) @ M[n]
        elif n[0] in 'vd' and n[1].isdigit():
            M[n] = Matrix.Translation((0, 0, -z * (0.62 if n[0] == 'v' else 0.3))) @ M[n]
        else:
            M[n] = (top if n == 'crown' else down) @ M[n]
    return M


def drowned(P):
    """가라앉는 몸: 땅 아래는 보이지 않게 가린다"""
    B = queen(P)
    m = bpy.data.materials.new('ground')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    nt.links.new(nt.nodes.new('ShaderNodeHoldout').outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0.004))
    bpy.context.object.data.materials.append(m)
    return B


MOBS = {
    'queen_boss': D(make=queen, pose=queen_pose, fall=(drowned, queen_fall), off=0.8, boss='swampQueen', tall=222, frame=(460, 400, 110), anims=QUEEN, out=1.5,
                    pal=D(weed=(0.12, 0.145, 0.065), mud=(0.12, 0.095, 0.062), moss=(0.25, 0.26, 0.075), flesh=(0.46, 0.47, 0.33), dead=(0.26, 0.25, 0.17), hair=(0.04, 0.042, 0.032), wood=(0.27, 0.21, 0.135), nail=(0.06, 0.05, 0.035), tooth=(0.5, 0.43, 0.26), bone=(0.47, 0.4, 0.27), eye=A1.E_YEL)),
}
