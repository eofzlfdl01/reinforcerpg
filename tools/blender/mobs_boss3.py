# 3장 필드 보스: 무덤의 군주. 말라붙은 거인 왕이 자기 석관을 등에 지고 걷는다 — 석관에서 뻗은 붕대가 그를 아직 놓아주지 않았다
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
LORD = [('idle', 20), ('walk', 16), ('a1', 14), ('a2', 18), ('s1', 24), ('s2', 14), ('tired', 10), ('death', 20)]     # s1: 앞 8장 = 팔을 쳐들기, 뒤 16장 = 폭풍이 몰아치는 동안 되풀이
Z = 1.18
# 석관에서 뻗은 붕대: (옆, 높이, 뻗는 옆 방향, 위 방향, 길이)
BANDS = [(1, 1.94, 0.8, 0.7, 0.95), (-1, 1.9, 0.75, 0.75, 0.85), (1, 1.5, 1.0, 0.3, 0.95), (-1, 1.42, 1.0, 0.35, 1.0), (1, 1.0, 1.0, -0.15, 0.8), (-1, 0.9, 0.9, -0.1, 0.78)]
COFFIN = [(0.4, 0.17), (0.6, 0.21), (0.95, 0.27), (1.3, 0.335), (1.54, 0.36), (1.66, 0.315), (1.76, 0.235), (1.9, 0.225), (2.03, 0.19), (2.12, 0.12)]   # (높이, 반너비)
CX = -0.27     # 석관 가운데 (앞뒤)


def half(z):
    for (a, p), (b, q) in zip(COFFIN, COFFIN[1:]):
        if a <= z <= b:
            return p + (q - p) * (z - a) / (b - a)
    return COFFIN[0][1] if z < COFFIN[0][0] else COFFIN[-1][1]


def band_pts(k):
    s, z, out, up, L = BANDS[k]
    p = V((CX + 0.03, s * (half(z) - 0.01), z))
    d = V((-0.35, s * out, up)).normalized()
    pts = [p]
    for i in range(4):
        d = (d + V((-0.12 + 0.1 * i, -s * 0.12 * i, 0.16 if i < 2 else -0.3))).normalized()
        pts.append(pts[-1] + d * L * (0.24, 0.26, 0.26, 0.24)[i])
    return pts


def lord_rest():
    r = K.human_rest(z=Z, sh=0.225, hip=0.105, arm=1.16, torso=1.06, neck=0.1, spread=0.13)
    hz = r['head'][0][2]
    r['cof'] = ((CX, 0, 0.44), (CX, 0, 2.0))
    r['axe'] = r['handR']
    r['crown'] = ((0.05, 0, hz + 0.2), (0.04, 0, hz + 0.5))
    bz = r['belly'][0][2]
    r['ap0'], r['ap1'] = ((0.13, 0, bz), (0.17, 0, bz - 0.24)), ((0.17, 0, bz - 0.24), (0.19, 0, bz - 0.5))
    for k in range(len(BANDS)):
        p = band_pts(k)
        for i in range(4):
            r[f't{k}_{i}'] = (p[i], p[i + 1])
    return r


def stripes(gold, blue, f=95, tilt=0.0):
    """두건 줄무늬"""
    g, b = np.array(K.rgb(gold)), np.array(K.rgb(blue))

    def fn(v, n, c):
        s = 1 / (1 + np.exp(-np.sin(v[:, 2] * f + np.abs(v[:, 1]) * tilt) * 6))[:, None]
        k = c.mean(1, keepdims=True) / 0.3
        return (g * s + b * (1 - s)) * k
    return fn


def ribbon(B, k, P):
    """붕대 한 가닥: 얇고 해진 천, 네 마디를 따라 부드럽게 휜다"""
    p = band_pts(k)
    ext = [p[0] * 2 - p[1], *p, p[4] * 2 - p[3]]
    n, m = 40, 6
    rnd = np.random.default_rng(k + 3)
    vs, fs, col, W = [], [], [], np.zeros(((n + 1) * (m + 1), len(B.names)), np.float32)
    f, d = np.array(K.rgb(P['wrap'])), np.array(K.rgb(P['dirt']))
    ids = [B.names.index(f't{k}_{i}') for i in range(4)]
    tear = rnd.uniform(0, 1, m + 1)
    for j in range(n + 1):
        t = j / n
        i, u = min(3, int(t * 4)), t * 4 - min(3, int(t * 4))
        a, b, c, e = ext[i:i + 4]
        q = (b * 2 + (c - a) * u + (a * 2 - b * 5 + c * 4 - e) * u * u + (b * 3 - a - c * 3 + e) * u ** 3) * 0.5
        tan = (c - b).normalized()
        g = tan.cross(V((1, 0.2, 0))).normalized()
        tw = 0.5 + t * 2.4 + k
        side = g * math.cos(tw) + tan.cross(g) * math.sin(tw)
        up = tan.cross(side)
        wd = 0.062 * (1 - 0.45 * t) * (1 + 0.12 * math.sin(t * 17 + k)) * min(1, 0.45 + t * 5)
        for o in range(m + 1):
            x = o / m * 2 - 1
            z = q + side * (x * wd) + up * (0.012 * math.cos(x * 2.6) + 0.006 * math.sin(t * 40 + x * 2))
            if j == n:
                z = z + tan * (0.12 * tear[o] - 0.05)     # 해진 끝
            vs.append(z)
            edge = 0.62 if abs(x) > 0.9 else 1.0
            weave = 0.8 + 0.28 * math.sin(t * 95 + x * 1.5) * math.sin(x * 9 + k)
            dark = 0.35 + 0.75 * min(1, t * 3)
            stain = 0.5 + 0.5 * math.sin(t * 9 + k * 2 + x)
            col.append((f * (1 - 0.35 * stain) + d * 0.35 * stain) * edge * weave * dark * 1.15)
            r = j * (m + 1) + o
            h = t * 4 - 0.5       # 마디 사이를 부드럽게 섞는다
            i0 = max(0, min(3, int(math.floor(h))))
            i1 = min(3, i0 + 1)
            v = max(0.0, min(1.0, h - i0))
            v = v * v * (3 - 2 * v)
            W[r, ids[i0]] += 1 - v
            W[r, ids[i1]] += v
    for j in range(n):
        for o in range(m):
            if j > n * 0.55 and rnd.random() < 0.035:     # 구멍
                continue
            a = j * (m + 1) + o
            fs.append((a, a + 1, a + m + 2, a + m + 1))
    o = NM.mesh('ribbon', vs, fs, P_.cloth_mat('ribboncloth'))
    va = np.array([tuple(v) for v in vs], np.float32)
    c4 = np.concatenate([np.clip(np.array(col, np.float32), 0, 1), np.ones((len(vs), 1), np.float32)], 1)
    for nm, typ, data in (('Col', 'FLOAT_COLOR', c4), ('rest', 'FLOAT_VECTOR', va)):
        at = o.data.attributes.new(nm, typ, 'POINT')
        at.data.foreach_set('color' if typ == 'FLOAT_COLOR' else 'vector', data.astype(np.float32).ravel())
    B.skins.append([o, va, W])


def lord(P):
    B = K.Body(lord_rest())
    J = B.rest
    rnd = random.Random(5)
    wrap = K.flesh_mat('wrap', noise=12, mix=0.5, bump=0.9, rough=0.95, spec=0.05)
    skin = K.flesh_mat('skin', noise=9, mix=0.55, bump=0.9, rough=0.7, spec=0.15)
    gmat = K.flesh_mat('goldskin', noise=10, mix=0.55, bump=0.5, rough=0.42, spec=0.6)
    stone = K.flesh_mat('basalt', noise=8, mix=0.4, bump=0.45, rough=0.6, spec=0.35)
    dark = style.material('mouth', (0.02, 0.01, 0.006), noise_mix=0.1)
    f, sk, gold, blue, bone = P['wrap'], P['flesh'], P['gold'], P['blue'], P['bone']
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    # ── 몸: 썩은 붕대가 감긴 말라붙은 거인
    K.anatomy(B, f, bulk=1.2, gaunt=0.95, rib=0.016, bone_col=mul(sk, 1.5), shin_col=mul(f, 0.8))
    B.cone('neck', (0, 0, nz - 0.02), (0.02, 0, hz + 0.05), 0.05, 0.044, k=0.03, col=sk)
    for y in (1, -1):
        B.cone('neck', (0.045, 0.03 * y, nz - 0.02), (0.02, 0.05 * y, hz + 0.05), 0.012, 0.013, k=0.012, col=sk)
    B.ell('belly', (0.13, 0, (bz + cz) / 2 + 0.03), (0.12, 0.1, 0.1), k=0.02, op='-')          # 텅 빈 배
    for bn, c, r in (('chest', (0.1, 0, cz + 0.12), (0.1, 0.17, 0.2)), ('belly', (0.06, 0, (bz + cz) / 2), (0.12, 0.14, 0.13)), ('uarmL', tuple(J['uarmL'][0].lerp(J['uarmL'][1], 0.75)), (0.06, 0.06, 0.08)),
                     ('thighR', (0.05, -0.12, pz - 0.2), (0.07, 0.06, 0.1)), ('shinL', tuple(J['shinL'][0].lerp(J['shinL'][1], 0.4)), (0.06, 0.06, 0.08))):
        B.ell(bn, c, r, k=0.03, col=sk, op='paint')
    B.build('body', cell=0.0118, mat=wrap, ao=(0.03, 0.95), ridge=(0.028, 0.7), shade=A1.bandage(0.042, 0.42))
    with B.rigid('belly'):   # 드러난 등뼈
        for i in range(5):
            C.ball((-0.005, 0, bz + 0.02 + i * 0.036), 0.03, solid('bone', bone), scale=(1, 1.25, 0.62), sub=1)
    with B.rigid('chest'):   # 갈비뼈 안쪽의 잉걸불
        C.ball((0.0, 0, cz + 0.11), 0.05, C.emission('glowcore', P['ember'], 0.8), scale=(0.8, 1.2, 1.1), sub=1)
    # ── 넓은 목걸이판: 금·감청·녹슨 붉은 고리
    for j, (rx, ry, dz, w, c) in enumerate(((0.085, 0.105, 0.0, 0.022, gold), (0.108, 0.142, -0.022, 0.02, blue), (0.128, 0.178, -0.05, 0.022, gold), (0.143, 0.21, -0.086, 0.02, P['rust']), (0.155, 0.236, -0.126, 0.024, gold))):
        n = 26
        for i in range(n):
            a0, a1 = i / n * W2, (i + 1) / n * W2
            if j == 4 and i in (4, 5, 19):     # 떨어져 나간 자리
                continue
            q = lambda a: V((rx * math.cos(a) - 0.008, ry * math.sin(a), nz + dz + 0.01 - 0.03 * max(0, math.cos(a)) * j * 0.6 - 0.03 * abs(math.sin(a)) * (j > 2)))  # noqa: E731
            B.cone('chest', q(a0), q(a1), w, w, k=0.006, col=mul(c, rnd.uniform(0.75, 1.15)))
    B.build('collar', cell=0.0095, mat=gmat, ao=(0.02, 1.0), ridge=(0.018, 0.9))
    # ── 어깨: 금 어깨판과 늘어진 붕대, 손목·발목 금띠
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        for i in range(3):
            B.ell('uarm' + s, a + V((0.0, (0.022 + 0.022 * i) * y, 0.042 - 0.056 * i)), (0.112 - 0.008 * i, 0.09 - 0.004 * i, 0.042), rot=(-(12 + 15 * i) * y, 0, 0), k=0.005, col=mul((gold, blue, gold)[i], 1 - 0.1 * i))
        B.build('pauldron' + s, cell=0.0095, mat=gmat, ao=(0.018, 1.0), ridge=(0.018, 0.9))
        a, b = J['farm' + s]
        d = (b - a).normalized()
        with B.rigid('farm' + s):
            gm = solid('gold', gold, rough=0.4)
            for q, r in ((0.62, 0.041), (0.72, 0.038), (0.82, 0.036)):
                p = a.lerp(b, q)
                C.limb(p - d * 0.014, p + d * 0.014, r, r, gm, sub=0, verts=12)
        a, b = J['shin' + s]
        with B.rigid('shin' + s):
            d = (b - a).normalized()
            for q in (0.72, 0.84):
                p = a.lerp(b, q)
                C.limb(p - d * 0.016, p + d * 0.016, 0.044, 0.042, gm, sub=0, verts=12)
        K.toes(B, s, solid('nail', P['nail']), size=1.25, claw=0.05)
    # ── 허리: 찢어진 긴 치마와 금 앞가리개
    cloth = P_.cloth_mat()
    P_.skirt(B, [(bz + 0.03, 0.12, 0.15, 0), (bz - 0.06, 0.135, 0.17, 0), (bz - 0.3, 0.16, 0.2, 0.0), (bz - 0.56, 0.18, 0.225, -0.01)], mul(f, 0.72), cloth, folds=9, jag=0.32, seed=8, depth=0.12, dirt=P['dirt'])
    P_.skirt(B, [(bz + 0.035, 0.135, 0.165, 0), (bz - 0.05, 0.15, 0.185, 0), (bz - 0.24, 0.17, 0.21, 0.0)], lerp(blue, P['dirt'], 0.45), cloth, folds=7, jag=0.26, seed=3, depth=0.1, dirt=mul(P['dirt'], 0.7))
    for i in range(24):
        a0, a1 = i / 24 * W2, (i + 1) / 24 * W2
        for z, w in ((bz + 0.035, 0.022), (bz - 0.005, 0.017)):
            B.cone('pelvis', (0.133 * math.cos(a0), 0.163 * math.sin(a0), z), (0.133 * math.cos(a1), 0.163 * math.sin(a1), z), w, w, k=0.006, col=mul(gold, rnd.uniform(0.8, 1.15)))
    for i in range(15):       # 앞가리개: 금판을 이어 붙임
        z = bz - 0.02 - i * 0.033
        x = 0.15 + i * 0.0035
        w = 0.052 + i * 0.0025
        bn = 'pelvis' if i == 0 else 'ap0' if i < 8 else 'ap1'
        B.cone(bn, (x, -w, z), (x, w, z), 0.0205, 0.0205, k=0.003, col=mul((gold, gold, blue)[i % 3], 1 if i % 3 else 1.15))
    B.ell('pelvis', (0.155, 0, bz + 0.015), (0.03, 0.05, 0.045), k=0.01, col=gold)
    B.build('belt', cell=0.0095, mat=gmat, ao=(0.018, 1.0), ridge=(0.018, 0.9))
    # ── 석관: 어깨가 넓은 사람꼴, 앞이 열려 있다
    st = P['stone']
    B.col = st
    zs = [0.4 + i * 0.0717 for i in range(25)]
    for z in zs:
        w = half(z)
        B.cone('cof', (CX, -w + 0.07, z), (CX, w - 0.07, z), 0.125, 0.125, k=0.05)
    for z in zs[1:-1]:
        w = half(z) - 0.035
        B.cone('cof', (CX + 0.09, -w + 0.06, z), (CX + 0.09, w - 0.06, z), 0.105, 0.105, k=0.02, op='-')
    for c, r in (((CX + 0.07, 0.33, 1.6), (0.09, 0.06, 0.05)), ((CX + 0.1, -0.31, 1.12), (0.08, 0.045, 0.07)), ((CX + 0.08, 0.1, 2.04), (0.1, 0.07, 0.05)), ((CX + 0.06, -0.2, 0.5), (0.1, 0.06, 0.06))):   # 깨져 나간 귀퉁이
        B.ell('cof', c, r, rot=(25, 10, 30), k=0.008, op='-')
    gl, bl = np.array(K.rgb(gold)), np.array(K.rgb(blue))

    def inlay(v, n, c):   # 겉면의 금·감청 띠, 닳아서 군데군데 남음
        z = v[:, 2]
        t = np.abs(((z - 0.5) / 0.19) % 1 - 0.5)
        wear = 0.5 + 0.5 * np.sin(v[:, 1] * 37 + z * 23) * np.sin(v[:, 0] * 51 - z * 41)
        rim = np.exp(-((v[:, 0] - (CX + 0.085)) / 0.022) ** 2) * (n[:, 0] > 0.35)
        out = (n[:, 0] < 0.6) & (v[:, 0] < CX + 0.09)
        k1 = np.clip(np.maximum((t < 0.07) * out * 0.9, rim) * (0.35 + 0.65 * wear), 0, 1)[:, None]
        k2 = ((t > 0.1) & (t < 0.17) & out)[:, None] * 0.7 * wear[:, None]
        lum = np.clip(c.mean(1, keepdims=True) / max(1e-3, float(np.mean(K.rgb(st)))), 0.15, 2)
        c = c * (1 - k2) + bl * lum * k2
        return c * (1 - k1) + gl * lum * k1
    B.build('coffin', cell=0.0135, mat=P_.cracks(stone, P['ember'], strength=0.5, scale=3.2, width=0.028), ao=(0.035, 1.05), ridge=(0.022, 1.3), shade=inlay)
    zz = [0.4 + i * 1.72 / 34 for i in range(35)]     # 열린 앞면을 두른 금테
    for y in (1, -1):
        for i in range(34):
            if (y > 0 and i in (22, 23, 24)) or (y < 0 and i in (13, 14, 30)):
                continue
            B.cone('cof', (CX + 0.088, y * (half(zz[i]) - 0.012), zz[i]), (CX + 0.088, y * (half(zz[i + 1]) - 0.012), zz[i + 1]), 0.021, 0.021, k=0.003, col=mul((gold, gold, blue)[i % 3], rnd.uniform(0.8, 1.15)))
    B.cone('cof', (CX + 0.088, -half(0.4), 0.41), (CX + 0.088, half(0.4), 0.41), 0.021, 0.021, k=0.003, col=gold)
    B.cone('cof', (CX + 0.088, -half(2.11), 2.115), (CX + 0.088, half(2.11), 2.115), 0.021, 0.021, k=0.003, col=gold)
    B.build('rim', cell=0.0098, mat=gmat, ao=(0.018, 0.9), ridge=(0.018, 0.9))
    # 석관에 그를 묶은 붕대: 가슴을 엇갈려 가로지른다
    for y in (1, -1):
        pts = [V((-0.17, 0.2 * y, nz + 0.0)), V((-0.03, 0.17 * y, nz + 0.03)), V((0.1, 0.1 * y, nz - 0.1)), V((0.142, 0.0, cz + 0.15)), V((0.12, -0.1 * y, cz + 0.02)), V((0.0, -0.17 * y, cz - 0.06)), V((-0.16, -0.2 * y, cz - 0.08))]
        for o in (-0.02, 0.0, 0.02):
            for i in range(6):
                bn = 'cof' if i in (0, 5) and False else 'chest'
                B.cone(bn, pts[i] + V((0, 0, o)), pts[i + 1] + V((0, 0, o)), 0.014, 0.014, k=0.006, col=mul(f, 1.1 if o else 0.8))
    B.build('straps', cell=0.0095, mat=wrap, ao=(0.016, 1.0), ridge=(0.016, 0.7))
    # ── 살아 있는 붕대
    for k in range(len(BANDS)):
        ribbon(B, k, P)
    head(B, P, hz, skin, gmat, dark)
    # ── 손과 도끼창
    nail = solid('nail', P['nail'])
    K.hand(B, 'L', mul(sk, 1.1), skin, nail, size=1.75, claw=0.09, curl=0.6, spread=0.4)
    g = K.fist(B, 'R', mul(sk, 1.1), skin, size=1.5)
    with B.rigid('axe'):
        crescent(g, P)
    B.grip = g
    return B


def head(B, P, hz, skin, gmat, dark):
    """한쪽은 깨진 황금 가면, 한쪽은 말라붙은 해골"""
    f, sk, gold, blue, bone = P['wrap'], P['flesh'], P['gold'], P['blue'], P['bone']
    q = 1.38
    h = lambda x, y, z: V((0.045 + x * q, y * q, hz + 0.075 + z * q))  # noqa: E731
    e = lambda *r: tuple(x * q for x in r)  # noqa: E731
    B.col = lerp(sk, bone, 0.55)
    pale = lerp(sk, bone, 0.95)
    B.ell('head', h(-0.01, 0, 0.04), e(0.098, 0.08, 0.09), k=0.03)
    B.cone('head', h(0.035, 0, -0.01), h(0.062, 0, -0.06), 0.06 * q, 0.036 * q, k=0.03)
    for y in (1, -1):
        B.cone('head', h(0.092, 0.01 * y, 0.045), h(0.06, 0.07 * y, 0.066), 0.015 * q, 0.014 * q, k=0.012, col=pale)
        B.cone('head', h(0.085, 0.03 * y, -0.022), h(0.02, 0.078 * y, -0.005), 0.016 * q, 0.013 * q, k=0.012, col=pale)
        B.ell('head', h(0.092, 0.036 * y, 0.018), e(0.034, 0.026, 0.023), rot=(14 * y, 0, 0), k=0.01, op='-')
        B.ell('head', h(0.055, 0.068 * y, -0.05), e(0.045, 0.017, 0.03), k=0.012, op='-')
    B.ell('head', h(0.112, 0, -0.012), e(0.022, 0.011, 0.02), k=0.006, op='-')
    B.ell('head', h(0.1, 0, -0.074), e(0.06, 0.044, 0.024), k=0.008, op='-')
    B.build('head', cell=0.0064, mat=skin, ao=(0.018, 0.95), ridge=(0.02, 0.8))
    B.path('jaw', [h(0.0, 0.066, -0.03), h(0.02, 0.06, -0.085), h(0.085, 0.03, -0.12), h(0.1, 0, -0.124), h(0.085, -0.03, -0.12), h(0.02, -0.06, -0.085), h(0.0, -0.066, -0.03)], [0.016 * q, 0.018 * q, 0.017 * q, 0.02 * q, 0.017 * q, 0.018 * q, 0.016 * q], k=0.012, col=lerp(sk, bone, 0.7))
    B.build('jaw', cell=0.0064, mat=skin, ao=(0.016, 0.9), ridge=(0.02, 0.6))
    tooth = solid('tooth', P['tooth'])
    with B.rigid('head'):
        C.ball(h(0.05, 0, -0.06), 0.04 * q, dark, scale=(1, 0.95, 0.9), sub=1)
        for y in (1, -1):
            o = C.eye(h(0.083, 0.036 * y, 0.018), 0.0165 * q, P['eye'], 1.7)
            o.scale = (0.7, 1.15, 0.8)
        for i in range(9):
            y = (i - 4) * 0.0088
            C.limb(h(0.104 - abs(y) * 0.6, y, -0.052), h(0.107 - abs(y) * 0.6, y, -0.078), 0.0062 * q, 0.0042 * q, tooth, sub=0, verts=5)
    with B.rigid('jaw'):
        for i in range(8):
            y = (i - 3.5) * 0.009
            C.limb(h(0.1 - abs(y) * 0.6, y, -0.112), h(0.104 - abs(y) * 0.6, y, -0.086), 0.006 * q, 0.004 * q, tooth, sub=0, verts=5)
    # 황금 가면 (깨진 반쪽)
    B.col = gold
    u = -1      # 화면에 보이는 쪽
    B.ell('head', h(0.0, 0, 0.035), e(0.108, 0.09, 0.1), k=0.02)
    B.cone('head', h(0.045, 0, -0.03), h(0.066, 0, -0.095), 0.062 * q, 0.044 * q, k=0.03)
    B.path('head', [h(0.105, 0.004 * u, 0.05), h(0.127, 0.004 * u, -0.005), h(0.122, 0.004 * u, -0.024)], [0.012 * q, 0.015 * q, 0.014 * q], k=0.012)
    B.cone('head', h(0.118, 0.012 * u, 0.052), h(0.075, 0.072 * u, 0.056), 0.009 * q, 0.007 * q, k=0.006, col=blue)
    B.cone('head', h(0.116, 0.0, -0.057), h(0.104, 0.03 * u, -0.055), 0.0085 * q, 0.005 * q, k=0.006)
    B.cone('head', h(0.114, 0.0, -0.07), h(0.104, 0.026 * u, -0.069), 0.009 * q, 0.005 * q, k=0.006)
    B.ell('head', h(0.118, 0.036 * u, 0.018), e(0.05, 0.027, 0.0125), rot=(8 * u, 0, 0), k=0.006, op='-')     # 눈구멍
    B.ell('head', h(0.07, -0.106 * u, 0.0), e(0.16, 0.1, 0.2), k=0.004, op='-')                              # 떨어져 나간 반쪽
    for z, d in ((0.09, 0.03), (0.045, 0.012), (0.0, 0.024), (-0.04, 0.01), (-0.085, 0.03)):               # 들쭉날쭉한 깨진 선
        B.ell('head', h(0.09, (d * 0.45 - 0.006) * u, z), e(0.07, 0.014 + d * 0.3, 0.018), rot=((35 if d > 0.02 else -30) * u, 0, 0), k=0.003, op='-')
    B.ell('head', h(-0.02, 0, 0.03), e(0.1, 0.082, 0.09), k=0.004, op='-')
    B.build('mask', cell=0.0062, mat=gmat, ao=(0.014, 0.9), ridge=(0.016, 1.0))
    # 줄무늬 두건: 어깨까지 펼쳐지고, 끝은 찢겼다
    B.col = (0.3, 0.3, 0.3)
    B.ell('head', h(-0.03, 0, 0.055), e(0.115, 0.104, 0.1), k=0.03)
    for y in (1, -1):
        B.path('head', [h(0.0, 0.085 * y, 0.075), h(-0.02, 0.13 * y, 0.0), h(-0.03, 0.15 * y, -0.09)], [0.036 * q, 0.042 * q, 0.04 * q], k=0.03)
        B.path('neck', [h(-0.03, 0.15 * y, -0.09), h(-0.02, 0.14 * y, -0.16)], [0.04 * q, 0.034 * q], k=0.03)
        p0, p1 = h(0.0, 0.125 * y, -0.12), V((0.125, 0.115 * y, hz - 0.29))
        B.path('chest', [p0, p0.lerp(p1, 0.45) + V((0.045, 0, 0)), p1], [0.034 * q, 0.034, 0.028], k=0.02)
    B.path('neck', [h(-0.09, 0, 0.0), h(-0.1, 0, -0.1), h(-0.09, 0, -0.18)], [0.07 * q, 0.06 * q, 0.03 * q], k=0.03)
    B.ell('head', h(0.085, 0, -0.03), e(0.1, 0.088, 0.105), k=0.008, op='-')
    B.build('nemes', cell=0.0085, mat=K.flesh_mat('nemes', noise=13, mix=0.5, bump=0.5, rough=0.8, spec=0.2), ao=(0.022, 1.0), ridge=(0.02, 0.7), shade=stripes(mul(gold, 0.8), mul(blue, 0.9), f=150, tilt=40))
    # 관: 흰 관은 금이 갔고, 양옆으로 비틀린 숫양 뿔이 뻗는다
    n = 20
    for i in range(n):
        a0, a1 = i / n * W2, (i + 1) / n * W2
        o = lambda a: h(-0.02 + 0.112 * math.cos(a), 0.1 * math.sin(a), 0.082 + 0.012 * math.cos(a))  # noqa: E731
        B.cone('crown', o(a0), o(a1), 0.0165 * q, 0.0165 * q, k=0.006, col=mul(gold, rnd_(i)))
    ivory = mul(bone, 1.05)
    B.path('crown', [h(-0.02, 0, 0.12), h(-0.03, 0, 0.2), h(-0.045, 0, 0.3), h(-0.06, 0, 0.37)], [0.078 * q, 0.07 * q, 0.045 * q, 0.024 * q], k=0.03, col=ivory)
    B.ell('crown', h(-0.066, 0, 0.4), e(0.032, 0.032, 0.036), k=0.012, col=gold)
    for c, r, rt in ((h(0.05, -0.05, 0.25), e(0.05, 0.03, 0.05), (30, 20, 0)), (h(-0.02, 0.07, 0.19), e(0.04, 0.02, 0.012), (40, 0, 0)), (h(0.05, 0.02, 0.16), e(0.03, 0.05, 0.008), (30, 0, 0))):
        B.ell('crown', c, r, rot=rt, k=0.004, op='-')
    for y in (1, -1):   # 옆에 붙은 금 깃털
        B.path('crown', [h(-0.025, 0.075 * y, 0.12), h(-0.04, 0.098 * y, 0.23), h(-0.055, 0.09 * y, 0.33), h(-0.05, 0.12 * y, 0.38)], [0.022 * q, 0.028 * q, 0.022 * q, 0.004 * q], k=0.01, col=mul(gold, 0.9))
        horn = [h(-0.01, 0.06 * y, 0.115), h(-0.01, 0.15 * y, 0.135), h(0.0, 0.25 * y, 0.105), h(0.005, 0.335 * y, 0.12), h(0.0, 0.395 * y, 0.19), h(-0.01, 0.4 * y, 0.27)]
        rr = [0.03, 0.034, 0.03, 0.024, 0.016, 0.003]
        for i in range(5):
            for j in range(4):    # 마디가 진 뿔
                u0, u1 = j / 4, (j + 1) / 4
                r0 = (rr[i] + (rr[i + 1] - rr[i]) * u0) * q
                r1 = (rr[i] + (rr[i + 1] - rr[i]) * u1) * q
                B.cone('crown', horn[i].lerp(horn[i + 1], u0), horn[i].lerp(horn[i + 1], u1), r0 * 1.12, r1 * 0.86, k=0.004, col=mul(lerp(gold, P['rust'], 0.35), 1.1 if j % 2 else 0.8))
    B.path('crown', [h(0.09, 0, 0.085), h(0.115, 0, 0.12), h(0.095, 0, 0.155), h(0.115, 0, 0.19), h(0.15, 0, 0.185)], [0.012 * q, 0.0135 * q, 0.014 * q, 0.017 * q, 0.007 * q], k=0.008, col=gold)   # 고개를 든 코브라
    B.ell('crown', h(0.106, 0, 0.16), e(0.01, 0.034, 0.032), k=0.008, col=mul(gold, 0.85))
    B.build('crownpiece', cell=0.0078, mat=gmat, ao=(0.018, 1.0), ridge=(0.018, 0.9))


def rnd_(i):
    return 0.8 + 0.35 * ((i * 7919) % 13) / 13


def crescent(g, P):
    """커다란 초승달 도끼창. 자루는 +X, 날은 -Z (자루를 세우면 앞)"""
    wood, gm, iron = solid('shaft', P['wood'], noise_scale=18, noise_mix=0.6, bump=0.9), solid('gold', P['gold'], rough=0.4), solid('bronze', P['bronze'], rough=0.4, noise_scale=9, noise_mix=0.7, bump=0.7)
    edge = solid('edge', mul(P['bronze'], 2.0), rough=0.3, noise_scale=14, noise_mix=0.5)
    C.chain([g + V((-0.86, 0, 0)), g + V((-0.3, 0, 0.004)), g + V((0.3, 0, -0.004)), g + V((1.02, 0, 0))], [0.019, 0.021, 0.021, 0.019], wood, joints=False)
    for x, r in ((-0.86, 0.03), (-0.8, 0.026), (-0.18, 0.026), (0.2, 0.027), (0.42, 0.028), (0.48, 0.032), (0.98, 0.032), (1.04, 0.028)):
        C.limb(g + V((x - 0.014, 0, 0)), g + V((x + 0.014, 0, 0)), r, r, gm, sub=0, verts=10)
    C.limb(g + V((-0.88, 0, 0)), g + V((-1.0, 0, 0)), 0.024, 0.003, iron, sub=0, verts=6)
    C.limb(g + V((1.04, 0, 0)), g + V((1.3, 0, 0.0)), 0.026, 0.002, iron, sub=0, verts=4)
    cx, n, rows = 0.73, 30, []
    rnd = random.Random(3)
    vs, fs, vs2, fs2 = [], [], [], []
    for i in range(n + 1):
        t = i / n * 2 - 1
        a = t * 1.42
        R1 = 0.4 - 0.018 * (rnd.random() if i % 4 == 1 else 0) - (0.045 if i in (9, 21) else 0)     # 이 빠진 날
        o = V((math.sin(a) * R1, 0, -0.03 - math.cos(a) * R1 * 0.86))
        R0 = 0.285 + 0.115 * abs(t) ** 2.2
        m = V((math.sin(a) * R0, 0, 0.055 - math.cos(a) * R0 * 0.86))
        e = m.lerp(o, 0.74)
        c = g + V((cx, 0, 0))
        th = 0.017 * (1 - abs(t) ** 3) + 0.003
        vs += [c + m + V((0, th * 0.7, 0)), c + e + V((0, th, 0)), c + e - V((0, th, 0)), c + m - V((0, th * 0.7, 0))]
        vs2 += [c + e + V((0, th, 0)), c + o, c + e - V((0, th, 0))]
    for i in range(n):
        for j in range(4):
            a, b = i * 4 + j, i * 4 + (j + 1) % 4
            fs.append((a, b, b + 4, a + 4))
        for j in range(2):
            a, b = i * 3 + j, i * 3 + j + 1
            fs2.append((a, b, b + 3, a + 3))
    fs += [(0, 1, 2, 3), tuple(n * 4 + j for j in (3, 2, 1, 0))]
    NM.mesh('blade', vs, fs, iron, smooth=False)
    NM.mesh('edge', vs2, fs2, edge, smooth=False)
    for a in (-0.95, -0.35, 0.35, 0.95):      # 날을 자루에 잇는 살
        p = g + V((cx + math.sin(a) * 0.3, 0, 0.055 - math.cos(a) * 0.3 * 0.86 - 0.02))
        C.limb(g + V((cx + math.sin(a) * 0.17, 0, 0)), p, 0.017, 0.014, gm, sub=0, verts=6)
    for i, a in enumerate((-0.6, 0.0, 0.6)):       # 날에 박힌 금 무늬
        C.ball(g + V((cx + math.sin(a) * 0.34, 0, 0.03 - math.cos(a) * 0.34 * 0.86)), 0.021, gm, scale=(1, 1.1, 1), sub=1)
    for y in (1, -1):    # 자루에 묶인 붕대
        vs = []
        for i in range(8):
            t = i / 7
            p = g + V((0.44 - 0.3 * t + 0.02 * math.sin(t * 9), y * (0.02 + 0.03 * t), 0.02 + 0.1 * t * (1 if y > 0 else 0.6)))
            s = V((0.4, 0, 1)).normalized() * 0.02 * (1 - 0.4 * t)
            vs += [p - s, p + s]
        o = NM.mesh('tie', vs, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(7)], solid('band', P['wrap'], noise_scale=16), smooth=False)
        o.modifiers.new('S', 'SOLIDIFY').thickness = 0.007


# ───────────── 자세 ─────────────
FT = {'L': (0.1, 0.17, 0.085), 'R': (-0.12, -0.17, 0.085)}
Q0 = dict(root=(-0.02, 0, -0.05), pelvis=(4, 0, 0), belly=(6, 0, 0), chest=(9, 0, 0), neck=(6, 0, 0), head=(-10, 4, 0), jaw=8, L=(0.36, 0.42, 0.8), R=(0.12, -0.6, 0.94), eL=(-0.5, 1, 0.0), eR=(-0.5, -1, -0.2),
          wL=(-24, 0, 0), aim=(-0.02, -0.16, 1), edge=(0.25, -1, 0), two=0.0, slide=-0.42, feet=FT, toes=(0, 0), cof=(-4, 0, 0), band=(0, 0), sway=8.0)
# aim = 도끼 자루가 가리키는 쪽, edge = 날이 향하는 쪽, two = 왼손도 자루를 쥠, slide = 왼손이 쥐는 자리, cof = 석관이 등에서 흔들리는 각도, band = 붕대 (앞으로, 위로)
F1 = {'L': (0.26, 0.17, 0.085), 'R': (-0.2, -0.19, 0.085)}
F2 = {'L': (0.3, 0.18, 0.085), 'R': (-0.22, -0.2, 0.085)}
A1_ = [(0, Q0),
       (0.34, {**Q0, 'root': (-0.08, -0.03, -0.09), 'pelvis': (3, -18, 0), 'belly': (4, -14, 0), 'chest': (4, -30, 4), 'head': (-6, 44, 0), 'jaw': 14, 'R': (-0.3, -0.52, 1.02), 'eR': (-0.6, -1, 0.1), 'aim': (-0.75, -0.75, 0.35), 'edge': (0.75, -0.75, 0), 'two': 1.0, 'slide': 0.36, 'cof': (-4, 8, 4), 'band': (14, 0), 'feet': F1}),
       (0.46, {**Q0, 'root': (-0.1, -0.04, -0.1), 'pelvis': (3, -22, 0), 'belly': (4, -16, 0), 'chest': (4, -34, 5), 'head': (-6, 50, 0), 'jaw': 20, 'R': (-0.36, -0.48, 1.04), 'eR': (-0.6, -1, 0.1), 'aim': (-0.85, -0.6, 0.4), 'edge': (0.6, -0.85, 0), 'two': 1.0, 'slide': 0.36, 'cof': (-4, 10, 5), 'band': (18, 0), 'feet': F1}),
       (0.58, {**Q0, 'root': (0.08, 0, -0.13), 'pelvis': (8, 2, 0), 'belly': (9, 2, 0), 'chest': (11, 3, -4), 'head': (-22, -4, 0), 'jaw': 34, 'R': (0.5, -0.24, 0.9), 'eR': (-0.2, -1, 0.3), 'aim': (0.95, 0.1, -0.12), 'edge': (-0.1, 0.95, 0), 'two': 1.0, 'slide': 0.36, 'cof': (-12, -10, -4), 'band': (-16, 0), 'feet': F2}),
       (0.72, {**Q0, 'root': (0.08, 0.02, -0.12), 'pelvis': (8, 8, 0), 'belly': (8, 6, 0), 'chest': (10, 11, -4), 'head': (-20, -14, 0), 'jaw': 26, 'R': (0.42, 0.1, 0.94), 'eR': (0.1, -1, 0.2), 'aim': (0.2, 1, 0.12), 'edge': (-1, 0.2, 0), 'two': 1.0, 'slide': 0.36, 'cof': (-9, 4, 2), 'band': (-10, 0), 'feet': F2}), (1, Q0)]
A2_ = [(0, Q0),
       (0.32, {**Q0, 'root': (-0.08, 0, -0.06), 'pelvis': (-4, -6, 0), 'belly': (-7, -4, 0), 'chest': (-12, -8, 0), 'neck': (0, 0, 0), 'head': (-2, 8, 0), 'jaw': 18, 'R': (0.0, -0.2, 1.7), 'eR': (0.1, -1, 0.0), 'aim': (-0.55, 0.05, 1), 'edge': (1, 0, 0.55), 'two': 1.0, 'slide': -0.36, 'cof': (3, 0, 0), 'band': (12, 14), 'feet': F1}),
       (0.46, {**Q0, 'root': (-0.1, 0, -0.03), 'pelvis': (-6, -6, 0), 'belly': (-9, -4, 0), 'chest': (-15, -8, 0), 'neck': (0, 0, 0), 'head': (-2, 8, 0), 'jaw': 30, 'R': (-0.06, -0.2, 1.76), 'eR': (0.1, -1, 0.0), 'aim': (-1, 0.05, 0.55), 'edge': (0.55, 0, 1), 'two': 1.0, 'slide': -0.36, 'cof': (4, 0, 0), 'band': (16, 18), 'feet': F1}),
       (0.6, {**Q0, 'root': (0.12, 0, -0.27), 'pelvis': (13, -6, 0), 'belly': (14, -6, 0), 'chest': (16, -8, 0), 'neck': (0, 0, 0), 'head': (-34, 10, 0), 'jaw': 38, 'R': (0.6, -0.16, 0.5), 'eR': (0, -1, 0.5), 'aim': (0.95, 0.02, -0.3), 'edge': (-0.3, 0, -0.95), 'two': 1.0, 'slide': -0.36, 'cof': (-22, 0, 0), 'band': (-22, 10), 'feet': F2}),
       (0.78, {**Q0, 'root': (0.12, 0, -0.27), 'pelvis': (12, -6, 0), 'belly': (13, -6, 0), 'chest': (15, -8, 0), 'neck': (0, 0, 0), 'head': (-32, 10, 0), 'jaw': 28, 'R': (0.6, -0.16, 0.49), 'eR': (0, -1, 0.5), 'aim': (0.95, 0.02, -0.29), 'edge': (-0.29, 0, -0.95), 'two': 1.0, 'slide': -0.36, 'cof': (-14, 0, 0), 'band': (-10, 0), 'feet': F2}), (1, Q0)]
# 모래폭풍: 두 팔을 벌리고 가슴을 젖히면 붕대가 사방으로 뻗는다
S1_ = [(0, Q0),
       (0.45, {**Q0, 'root': (-0.02, 0, -0.12), 'pelvis': (9, 0, 0), 'belly': (11, 0, 0), 'chest': (14, 0, 0), 'head': (-8, 0, 0), 'jaw': 6, 'L': (0.4, 0.2, 0.92), 'wL': (-60, 0, 0), 'R': (0.26, -0.44, 1.0), 'aim': (0.2, 0.1, 1), 'cof': (-10, 0, 0), 'band': (-20, -10), 'sway': 8}),
       (1, {**Q0, 'root': (-0.04, 0, -0.01), 'pelvis': (-4, 0, 0), 'belly': (-8, 0, 0), 'chest': (-15, 0, 0), 'neck': (-8, 0, 0), 'head': (-16, 0, 0), 'jaw': 44, 'L': (0.06, 0.74, 1.52), 'eL': (-0.2, 1, -0.5), 'wL': (-30, 0, 0), 'R': (0.0, -0.7, 1.42), 'eR': (-0.2, -1, -0.5), 'aim': (0.05, -0.3, 1), 'cof': (3, 0, 0), 'band': (16, 26), 'sway': 24})]
# 석관 깨우기: 도끼창 자루 끝으로 땅을 찍는다
S2_ = [(0, Q0),
       (0.4, {**Q0, 'root': (-0.05, 0, 0.0), 'pelvis': (-2, 0, 0), 'belly': (-4, 0, 0), 'chest': (-8, 6, 0), 'head': (-6, -4, 0), 'jaw': 16, 'R': (0.26, -0.48, 1.5), 'eR': (-0.3, -1, 0.2), 'aim': (0.04, 0, 1), 'L': (0.4, 0.4, 1.3), 'wL': (-50, 0, 0), 'cof': (3, 0, 0), 'band': (8, 14)}),
       (0.6, {**Q0, 'root': (0.02, 0, -0.18), 'pelvis': (10, 0, 0), 'belly': (12, 0, 0), 'chest': (15, 6, 0), 'head': (-24, -4, 0), 'jaw': 36, 'R': (0.38, -0.44, 0.97), 'eR': (-0.5, -1, 0.1), 'aim': (0.05, 0, 1), 'L': (0.56, 0.42, 0.5), 'wL': (-10, 0, 0), 'cof': (-15, 0, 0), 'band': (-14, 12), 'sway': 14}),
       (0.78, {**Q0, 'root': (0.02, 0, -0.17), 'pelvis': (9, 0, 0), 'belly': (11, 0, 0), 'chest': (14, 6, 0), 'head': (-22, -4, 0), 'jaw': 30, 'R': (0.38, -0.44, 0.97), 'eR': (-0.5, -1, 0.1), 'aim': (0.05, 0, 1), 'L': (0.52, 0.42, 0.78), 'wL': (-44, 0, 0), 'cof': (-3, 0, 0), 'band': (-6, 16), 'sway': 14}), (1, Q0)]


def lord_mats(B, p, w):
    r, sn = B.rest, math.sin
    feet = p['feet']
    kw = dict(root=p['root'], pelvis=p['pelvis'], belly=p['belly'], chest=p['chest'], neck=p['neck'], head=p['head'], jaw=p['jaw'], elbows={'L': p['eL'], 'R': p['eR']}, wrist={'L': p['wL']},
              feet=feet, toes=p['toes'], knees={'L': (1, 0.35, 0), 'R': (1, -0.35, 0)})
    M = K.human_pose(B, hands={'L': p['L'], 'R': p['R']}, aim={'R': p['aim']}, **kw)
    if p['two'] > 0.01:      # 왼손도 자루를 쥔다
        at = M['handR'] @ (B.grip + V((p['slide'], 0, 0)))
        sh = M['chest'] @ r['uarmL'][0]
        at = at + (sh - at).normalized() * 0.075
        L = V(p['L']).lerp(at, p['two'])
        M = K.human_pose(B, hands={'L': tuple(L), 'R': p['R']}, aim={'R': p['aim']}, **kw)
    x = V(p['aim']).normalized()     # 날의 방향을 따로 정한다 (자루를 축으로 돌아간다)
    z = -V(p['edge'])
    z = (z - x * z.dot(x)).normalized()
    y = z.cross(x)
    M['axe'] = Matrix.Translation(M['handR'] @ B.grip) @ Matrix((x, y, z)).transposed().to_4x4() @ Matrix.Translation(-B.grip)
    M['crown'] = M['head'].copy()
    M['cof'] = M['chest'] @ K.around(V((CX + 0.1, 0, r['chest'][1].z)), K.euler(*p['cof']))
    # 앞가리개: 앞으로 나온 허벅지에 밀린다
    fw = max((M['thigh' + s].to_3x3() @ V((0, 0, -1))).x for s in 'LR')
    a = -math.degrees(math.asin(max(-0.2, min(0.8, fw)))) * 0.75 - p['pelvis'][0]
    M['ap0'] = M['pelvis'] @ K.around(r['ap0'][0], K.euler(min(2, a) + 2 * sn(w)))
    M['ap1'] = M['ap0'] @ K.around(r['ap1'][0], K.euler(max(0, -a) * 0.6 + 5 * sn(w - 0.8)))
    bands(B, M, p, w)
    return M


def bands(B, M, p, w):
    r, sn = B.rest, math.sin
    for k, (s, z, out, up, L) in enumerate(BANDS):
        par = M['cof']
        for i in range(4):
            q = (0.3, 0.7, 1.0, 1.35)[i]
            R = Matrix.Rotation(math.radians(p['band'][0] * q * 0.7 + p['sway'] * q * 0.6 * sn(w - i * 0.85 + k * 1.9)), 4, 'Y') @ Matrix.Rotation(math.radians(s * (p['band'][1] * q * 0.7 + p['sway'] * q * sn(w - i * 0.95 + k * 2.6 + 0.7))), 4, 'X')
            M[f't{k}_{i}'] = par = par @ K.around(r[f't{k}_{i}'][0], R)


def lord_pose(B, act, t):
    w = W2 * t
    sn, cs = math.sin, math.cos
    if act == 'idle':
        p = {**Q0, 'root': (-0.02, 0.008 * sn(w), -0.05 + 0.008 * sn(w)), 'pelvis': (4, 1.5 * cs(w), 0), 'belly': (6 + 1.5 * sn(w - 0.4), 0, 0), 'chest': (9 + 3 * sn(w - 0.7), 2 * cs(w - 0.3), 1.5 * cs(w)), 'head': (-10 + 3 * sn(w - 1.3), 4 + 6 * cs(w - 0.8), 3 * sn(w - 0.5)),
             'jaw': 9 + 6 * sn(w - 0.6), 'L': (0.36 + 0.03 * sn(w - 1), 0.42, 0.82 + 0.04 * sn(w - 0.6)), 'wL': (-26 + 12 * sn(w - 1.6), 0, 0), 'cof': (-4 + 2 * sn(w - 1.2), 0, 1.5 * sn(w - 0.8)), 'band': (3 * sn(w), 4 * cs(w)), 'sway': 11}
    elif act == 'tired':   # 도끼창에 기대어 무릎이 꺾인 채 헐떡인다
        b = sn(w)
        p = {**Q0, 'root': (-0.04, 0, -0.27 + 0.012 * b), 'pelvis': (9, -4, 0), 'belly': (10 + 2 * b, -4, 0), 'chest': (13 + 4 * sn(w - 0.4), -6, -3), 'neck': (6, 0, 0), 'head': (-14 + 6 * sn(w - 0.9), 6, 10), 'jaw': 26 + 9 * sn(w - 0.5), 'L': (0.34, 0.34, 0.42 + 0.02 * b), 'wL': (6 + 6 * cs(w), 0, 0),
             'R': (0.38, -0.44, 0.98), 'eR': (-0.4, -1, -0.4), 'aim': (-0.12, 0.02, 1), 'cof': (-14 + 2 * b, 0, 4), 'band': (-6, -34), 'sway': 4, 'feet': {'L': (0.2, 0.18, 0.085), 'R': (-0.16, -0.19, 0.085)}}
    elif act == 'walk':    # 무겁게: 한 걸음마다 석관이 등에서 쿵 하고 따라온다
        feet, toes = {}, {}
        for s, o, y in (('L', 0, 1), ('R', 0.5, -1)):
            x, z, a = K.step(t + o, 0.25, 0.13, duty=0.62)
            feet[s], toes[s] = (x - 0.02, 0.145 * y, 0.085 + z), a
        c = cs(w)
        p = {**Q0, 'root': (0.02, 0.035 * sn(w + 0.9), -0.075 + 0.03 * cs(2 * w + 2.4)), 'pelvis': (8, -9 * c, 4 * sn(w)), 'belly': (9, 6 * c, 0), 'chest': (13 + 2 * sn(2 * w), 13 * c, -5 * sn(w)), 'head': (-24, -10 * c, 4 * sn(w + 0.5)), 'jaw': 12 + 6 * sn(2 * w),
             'L': (0.3 - 0.2 * c, 0.42, 0.78 + 0.04 * sn(w)), 'wL': (-24 + 14 * sn(w), 0, 0), 'R': (0.2 + 0.1 * c, -0.58, 1.0 + 0.04 * sn(w)), 'aim': (0.12 + 0.1 * c, -0.14, 1), 'cof': (-5 + 4 * sn(2 * w + 0.6), 3 * cs(w - 0.9), 5 * sn(w - 0.9)), 'band': (12 + 4 * sn(2 * w), 0), 'sway': 14, 'feet': feet, 'toes': toes}
    elif act == 's1':
        i = t * 24
        w = (i - 8) / 16 * W2
        p = K.keys(S1_, min(1, i / 8))
        if i > 8:       # 폭풍: 몸이 부르르 떨리고 붕대가 휘몰아친다
            p = {**p, 'chest': (-15 + 3 * sn(w), 3 * sn(w), 2 * sn(2 * w)), 'head': (-16 + 5 * sn(w), 8 * sn(w), 4 * sn(2 * w)), 'jaw': 44 - 8 * abs(sn(w)), 'L': (0.06 + 0.03 * sn(w), 0.74, 1.52 + 0.05 * sn(2 * w)), 'R': (0.03 * sn(w), -0.7, 1.42 + 0.04 * sn(2 * w)), 'wL': (-30 + 14 * sn(2 * w), 0, 0), 'cof': (3 + 2 * sn(w), 2 * sn(w), 0)}
    else:
        ks = {'a1': A1_, 'a2': A2_, 's2': S2_}[act]
        p = K.keys(ks, t)
        b = K.keys(ks, max(0, t - 0.07))     # 석관과 붕대는 조금 늦게 따라온다
        q = 1 - max(0, (t - 0.9) / 0.1)
        p = {**p, 'band': K.mix(p['band'], b['band'], q), 'cof': K.mix(p['cof'], b['cof'], q), 'wL': K.mix(p['wL'], b['wL'], q)}
    return lord_mats(B, p, w)


# 죽음: 석관이 등에서 떨어져 땅에 박히고, 붕대가 그를 안으로 끌어들인 뒤 석관째 뒤로 넘어간다. 밖으로 늘어진 손과 도끼만 남는다
IN = {**Q0, 'pelvis': (0, 0, 0), 'belly': (4, 0, 0), 'chest': (8, 0, 4), 'neck': (8, 0, 0), 'head': (2, 0, 16), 'jaw': 34, 'feet': {'L': (-0.2, 0.07, 0.17), 'R': (-0.2, -0.08, 0.2)}, 'cof': (0, 0, 0), 'band': (30, -20), 'sway': 5}
FALL = [(0, Q0),
        (0.12, {**Q0, 'root': (-0.07, 0, -0.04), 'pelvis': (-6, 0, 3), 'belly': (-8, 0, 0), 'chest': (-15, 8, 4), 'head': (-16, 0, 12), 'jaw': 44, 'L': (0.3, 0.62, 1.4), 'wL': (-40, 0, 0), 'R': (0.1, -0.66, 1.12), 'aim': (0.1, -0.5, 1), 'cof': (-6, 0, 0), 'band': (10, 24), 'sway': 24, 'feet': F1}),
        (0.27, {**Q0, 'root': (0.02, 0, -0.3), 'pelvis': (12, 0, 0), 'belly': (14, 0, 0), 'chest': (17, 0, 0), 'head': (-34, 0, -8), 'jaw': 36, 'L': (0.5, 0.4, 0.62), 'R': (0.34, -0.5, 1.0), 'cof': (0, 0, 0), 'band': (40, -10), 'sway': 16, 'feet': {'L': (0.2, 0.17, 0.085), 'R': (-0.2, -0.19, 0.085)}}),
        (0.4, {**Q0, 'root': (-0.04, 0, -0.26), 'pelvis': (2, 0, -4), 'belly': (4, 0, -3), 'chest': (0, 0, -5), 'head': (-30, 0, 10), 'jaw': 46, 'L': (0.62, 0.34, 1.16), 'eL': (-0.2, 1, -0.3), 'wL': (-30, 0, 0), 'R': (0.6, -0.36, 1.0), 'eR': (-0.2, -1, -0.3), 'cof': (0, 0, 0), 'band': (55, -20), 'sway': 12, 'feet': {'L': (0.12, 0.15, 0.085), 'R': (-0.06, -0.17, 0.085)}}),
        (0.6, {**IN, 'root': (-0.2, 0, -0.1), 'head': (-22, 0, 12), 'jaw': 48, 'L': (0.44, 0.36, 1.42), 'eL': (-0.2, 1, -0.3), 'wL': (-40, 0, 0), 'R': (0.4, -0.36, 1.3), 'eR': (-0.2, -1, -0.3)}),
        (0.82, {**IN, 'root': (-0.25, 0, -0.07), 'head': (-6, 0, 18), 'L': (0.12, 0.52, 1.24), 'eL': (-0.1, 1, 0.2), 'R': (0.0, -0.26, 1.0)}),
        (1, {**IN, 'root': (-0.25, 0, -0.07), 'L': (-0.04, 0.56, 1.02), 'eL': (0.1, 1, 0.3), 'wL': (20, 0, 0), 'R': (-0.02, -0.2, 0.86), 'sway': 2})]


def blend(A, B_, k):
    qa, qb = A.to_quaternion(), B_.to_quaternion()
    return Matrix.Translation(A.translation.lerp(B_.translation, k)) @ qa.slerp(qb, k).to_matrix().to_4x4()


def ease(t, a, b):
    k = max(0.0, min(1.0, (t - a) / (b - a)))
    return k * k * (3 - 2 * k)


def lord_fall(B, act, t):
    p = K.keys(FALL, t)
    w = W2 * t * 1.5
    M = lord_mats(B, p, w)
    # 석관: 등에서 미끄러져 땅에 쿵, 그 뒤로는 서 있다
    k = ease(t, 0.16, 0.27) ** 1.5
    stand = Matrix.Translation((0.02, 0, -0.29))
    M['cof'] = blend(M['cof'], stand, k)
    q = ease(t, 0.7, 0.92)
    bands(B, M, {**p, 'band': (p['band'][0] + 40 * q, p['band'][1] - 30 * q)}, w)
    # 도끼창은 손에서 빠져 앞으로 쓰러진다
    d = ease(t, 0.3, 0.52)
    if d > 0:
        lie = Matrix.Translation((0.62, -0.5, 0.045)) @ K.rot('Z', 14) @ K.rot('X', 82) @ Matrix.Translation(-B.grip)
        hold = lord_mats(B, K.keys(FALL, 0.3), W2 * 0.45)['axe']
        M['axe'] = blend(hold, lie, d ** 1.6)
        M['axe'].translation.z += 0.0
    # 석관째 뒤로 넘어간다
    a = max(0.0, min(1.0, (t - 0.62) / 0.22)) ** 2.2 * 86
    if t > 0.84:
        a = 86 - 4 * math.sin(min(1, (t - 0.84) / 0.1) * math.pi)
    T = Matrix.Translation((-0.1 * a / 86, 0, 0.0)) @ K.around(V((CX - 0.1, 0, 0.11)), K.euler(-a))
    for n in M:
        if n != 'axe':
            M[n] = T @ M[n]
    return M


MOBS = {
    'tomb_boss': D(make=lord, pose=lord_pose, fall=(lord, lord_fall), off=0.8, boss='tombLord', tall=268, frame=(480, 420, 115), anims=LORD, out=1.5,
                   pal=D(wrap=(0.42, 0.33, 0.2), flesh=(0.17, 0.1, 0.055), dirt=(0.1, 0.07, 0.04), gold=(0.62, 0.37, 0.08), blue=(0.035, 0.05, 0.1), rust=(0.24, 0.07, 0.03), stone=(0.13, 0.115, 0.1), bone=(0.55, 0.45, 0.28), nail=(0.1, 0.07, 0.04), tooth=(0.45, 0.36, 0.2),
                         wood=(0.12, 0.07, 0.04), bronze=(0.26, 0.2, 0.12), ember=(1.0, 0.3, 0.05), eye=(1.0, 0.42, 0.05))),
}
