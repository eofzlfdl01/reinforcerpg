# 4장 준보스 (2026-12-28 새로): 설인 왕, 빙결 늑대, 얼음 심장
# 원칙은 mobs_sub1.py 와 같다: 필드 보스보다 약해 보이게, 특징은 하나만.
#   설인 왕 = 검은 털에 은빛 등과 고드름 수염(한쪽 뿔은 부러짐) / 빙결 늑대 = 얼어붙은 갈기 / 얼음 심장 = 얼음 결정에 갇혀 뛰는 심장
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import mobs_act1 as A1
import mobs_boss1 as B1
import necro_minions as NM  # noqa: F401
import style
from mob_parts import W2, biped, mul, solid
from mobs_sub1 import ANIMS, stain
from mobs_sub2 import glow

V = Vector
D = dict


def icemat(name, col, k=0.05):
    return glow(style.material(name, col, noise_scale=6, noise_mix=0.45, rough=0.16, bump=0.35), col, k)


def shard(a, b, w, mat, n=6, mid=0.35, base=0.002):
    """각진 얼음 조각 (base = 밑동 굵기)"""
    a, b = V(a), V(b)
    m = a.lerp(b, mid)
    for p, q, r1, r2 in ((a, m, base, w), (m, b, w, 0.002)):
        o = C.limb(p, q, r1, r2, mat, sub=0, verts=n)
        for f in o.data.polygons:
            f.use_smooth = False


# ───────────── 설인 왕 ─────────────
def yeti(P):
    """무리의 늙은 수컷: 검푸른 털, 은빛으로 센 등과 어깨, 고드름이 맺힌 긴 수염, 말린 뿔(하나는 부러짐)"""
    B = K.Body(K.human_rest(sh=0.32, hip=0.155, arm=1.28, torso=1.16, leg=0.76, neck=0.02, spread=0.09))
    B.lie = 0.22
    fur = K.flesh_mat('fur', noise=9, mix=0.4, bump=0.7, rough=0.95, spec=0.05)
    skin = K.flesh_mat('skin', noise=8, mix=0.5, bump=0.9, rough=0.55)
    bone = solid('bone', P['bone'])
    f, dk, sk = P['fur'], P['back'], P['flesh']
    K.anatomy(B, f, bulk=1.8, belly=0.75)
    J = B.rest
    bz, cz, nz = (J[k][0].z for k in ('belly', 'chest', 'neck'))
    B.ell('chest', (-0.12, 0, nz - 0.04), (0.2, 0.3, 0.2), k=0.07, col=dk)
    B.cone('chest', (-0.05, -0.27, nz - 0.01), (-0.05, 0.27, nz - 0.01), 0.12, 0.12, k=0.06, col=dk)
    B.ell('belly', (-0.13, 0, bz + 0.1), (0.12, 0.22, 0.2), k=0.06, col=dk)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['farm' + s]
        B.ell('farm' + s, a.lerp(b, 0.55), (0.105, 0.1, 0.16), k=0.04)
        a, b = J['uarm' + s]
        B.ell('uarm' + s, a.lerp(b, 0.2), (0.125, 0.12, 0.14), k=0.05, col=dk)
        a, b = J['shin' + s]
        B.cone('shin' + s, a, b, 0.09, 0.095, k=0.04)
        a, b = J['thigh' + s]
        B.cone('thigh' + s, a, b, 0.14, 0.105, k=0.05)
    B.ell('chest', (0.18, 0, cz + 0.12), (0.07, 0.18, 0.13), k=0.04, col=sk)
    B.build('body', cell=0.0145, mat=fur, ao=(0.045, 0.8), ridge=(0.04, 0.35))
    L = B.last
    v = L['verts']
    bare = (v[:, 0] > 0.14) & (np.abs(v[:, 1]) < 0.18) & (v[:, 2] > cz + 0.0) & (v[:, 2] < nz - 0.02)
    L['fur'] = np.where(bare | (v[:, 2] < 0.08), 0, np.where(np.abs(v[:, 1]) > 0.38, 0.15, 0.125)).astype(np.float32)
    B.tufts(3500, lambda p: V((p[0] * 0.6 - (0.9 if p[2] > nz - 0.12 else 0.0), p[1] * 0.6, -1.2)), fur, width=0.017, dark=0.5, tip=1.5, jitter=0.2, lift=0.32, seed=6)
    # 얼굴
    hz = J['head'][0].z
    q = 1.45
    h = lambda x, y, z: V((0.14 + x * q, y * q, hz + z * q))  # noqa: E731
    B.col = sk
    B.ell('head', h(0.0, 0, 0.09), (0.12 * q, 0.1 * q, 0.1 * q), k=0.04)
    B.ell('head', h(0.07, 0, 0.03), (0.07 * q, 0.075 * q, 0.055 * q), k=0.03)
    B.ell('head', h(0.122, 0, 0.055), (0.027 * q, 0.038 * q, 0.021 * q), k=0.015)
    for y in (1, -1):
        B.cone('head', h(0.12, 0.01 * y, 0.108), h(0.07, 0.085 * y, 0.128), 0.029 * q, 0.022 * q, k=0.015)
        B.ell('head', h(0.12, 0.042 * y, 0.08), (0.024 * q, 0.022 * q, 0.014 * q), k=0.01, op='-')
        B.ell('head', h(0.145, 0.012 * y, 0.052), (0.01, 0.009, 0.008), k=0.005, op='-')
        B.path('head', [h(0.1, 0.03 * y, 0.128), h(0.06, 0.04 * y, 0.165)], [0.01, 0.008], k=0.012)
    B.ell('head', h(0.12, 0, 0.0), (0.05 * q, 0.056 * q, 0.02 * q), k=0.012, op='-')
    B.build('head', cell=0.0095, mat=skin, ao=(0.025, 0.9), ridge=(0.028, 0.5))
    B.path('jaw', [h(0.0, 0.08, 0.0), h(0.08, 0.055, -0.045), h(0.12, 0, -0.045), h(0.08, -0.055, -0.045), h(0.0, -0.08, 0.0)], [0.03 * q] * 5, k=0.03, col=sk)
    B.build('jaw', cell=0.0095, mat=skin, ao=(0.02, 0.6))
    # 수염과 갈기
    B.path('jaw', [h(-0.01, 0.095, 0.02), h(0.07, 0.07, -0.05), h(0.115, 0, -0.06), h(0.07, -0.07, -0.05), h(-0.01, -0.095, 0.02)], [0.036 * q] * 5, k=0.03, col=P['beard'], fur=0.27)
    B.build('beard', cell=0.0135, mat=fur)
    B.tufts(620, lambda p: V((0.25, p[1] * 1.6, -1.6)), fur, width=0.016, dark=0.5, tip=1.35, jitter=0.14, lift=0.3, seed=5)
    B.ell('head', h(-0.04, 0, 0.11), (0.13 * q, 0.118 * q, 0.108 * q), k=0.03, col=P['beard'], fur=0.17)
    B.build('mane', cell=0.015, mat=fur)
    B.tufts(520, lambda p: V((-0.9, p[1] * 5, -0.7)), fur, width=0.017, dark=0.5, tip=1.35, jitter=0.2, lift=0.35, seed=3)
    ice = icemat('ice', P['ice'])
    dark = style.material('mouth', (0.05, 0.015, 0.02), noise_mix=0.1)
    with B.rigid('jaw'):
        for i in range(9):   # 수염 끝의 고드름
            a = -1.2 + i * 0.3
            p = h(0.085 + 0.07 * math.cos(a), 0.1 * math.sin(a), -0.09 - 0.04 * math.cos(a * 1.2))
            C.limb(p, p + V((0.045, 0.02 * math.sin(a), -0.21 - 0.1 * math.cos(a * 1.3) - 0.05 * (i % 2))), 0.028, 0.002, ice, sub=0, verts=6)
        for y in (1, -1):
            C.limb(h(0.135, 0.046 * y, -0.035), h(0.147, 0.052 * y, 0.042), 0.0135 * q, 0.001, bone, sub=0, verts=6)
    with B.rigid('head'):
        C.ball(h(0.075, 0, -0.002), 0.05 * q, dark, scale=(1, 1.05, 0.5), sub=0)
        for y in (1, -1):
            e = C.eye(h(0.114, 0.042 * y, 0.08), 0.0125 * q, P['eye'], 1.5)
            e.scale = (0.8, 1.15, 0.75)
        for i in range(4):
            C.limb(h(0.135, (i - 1.5) * 0.015, 0.01), h(0.138, (i - 1.5) * 0.015, -0.01), 0.009, 0.003, bone, sub=0, verts=5)
    # 가까운 뿔은 양처럼 말리고, 먼 쪽 뿔은 부러졌다
    hc = P['horn']
    pts, rs = [h(0.0, -0.05, 0.165)], [0.047 * q]
    for i in range(38):
        k = i / 37
        a = math.radians(95 + 395 * k)
        rr = 0.112 * (1 - 0.42 * k)
        pts.append(h(-0.03 + rr * math.cos(a) * 1.05, -0.09 - 0.1 * k - 0.03 * math.sin(k * 3.14), 0.09 + rr * math.sin(a)))
        rs.append((0.046 * (1 - k) ** 0.75 + 0.005) * q * (1.0 if i % 2 else 0.88))
    B.path('head', pts, rs, k=0.008, col=hc)
    B.path('head', [h(0.0, 0.05, 0.165), h(-0.012, 0.1, 0.195), h(-0.035, 0.145, 0.205), h(-0.06, 0.18, 0.195)], [0.046 * q, 0.043 * q, 0.04 * q, 0.037 * q], k=0.012, col=hc)
    for dx, dy, dz, rr in ((-0.075, 0.195, 0.215, 0.034), (-0.055, 0.2, 0.18, 0.026), (-0.09, 0.185, 0.185, 0.028)):
        B.ell('head', h(dx, dy, dz), (rr * q, rr * q, rr * q), k=0.004, op='-')
    B.build('horns', cell=0.0082, mat=K.flesh_mat('horn', noise=14, mix=0.5, bump=0.8, rough=0.6, spec=0.25), ao=(0.016, 1.0), ridge=(0.016, 0.9))
    claw = solid('claw', (0.07, 0.07, 0.085), rough=0.4)
    for s in 'LR':
        K.hand(B, s, sk, skin, claw, size=2.05, claw=0.1, curl=0.6, thick=1.28, cell=0.0115, fingers=4)
        K.toes(B, s, claw, n=3, size=2.4, claw=0.07)
    A1.icicles(B, P['ice'], [('farm' + s, V(J['farm' + s][0]).lerp(V(J['farm' + s][1]), 0.35 + 0.2 * i) + V((-0.06, 0.06 * y, 0)), (-0.6, 0.35 * y, -0.7), 0.11) for s, y in (('L', 1), ('R', -1)) for i in range(3)], r=0.024)
    # 어깨에 얼어붙은 얼음, 등에 박힌 채 부러진 창 (찢긴 깃발이 남음)
    ice2, rnd = icemat('iceb', mul(P['ice'], 0.6), 0.04), random.Random(12)
    for s, y in (('L', 1), ('R', -1)):
        a = V(J['uarm' + s][0])
        with B.rigid('uarm' + s):
            for i in range(9):
                t, u = rnd.uniform(-1.2, 1.2), rnd.uniform(0.35, 1.25)
                d = V((math.sin(t) * math.cos(u), y * math.cos(t) * math.cos(u), math.sin(u)))
                p = a + V((-0.02, 0.0, 0.02)) + V((d.x * 0.13, d.y * 0.12, d.z * 0.15))
                shard(p - d * 0.03, p + (d + V((-0.35, 0.1 * y, 0.05))).normalized() * rnd.uniform(0.13, 0.25), rnd.uniform(0.03, 0.05), ice if i % 2 else ice2, n=5, mid=0.35, base=0.03)
    wood, iron, flag = solid('shaft', (0.17, 0.11, 0.065), noise_scale=26, bump=0.8), solid('spear', (0.16, 0.15, 0.15), noise_scale=12, noise_mix=0.6, rough=0.4), solid('flag', P['flag'], noise_scale=9, noise_mix=0.6, rough=0.95)
    with B.rigid('chest'):
        for p, d, L, cloth in (((-0.27, -0.24, nz + 0.0), (-0.42, -0.5, 1.0), 0.46, True), ((-0.17, 0.2, nz + 0.04), (-0.5, 0.75, 0.75), 0.24, False)):
            p, d = V(p), V(d).normalized()
            C.limb(p - d * 0.08, p + d * L, 0.0155, 0.014, wood, sub=0, verts=7)
            C.limb(p + d * 0.0, p + d * 0.1, 0.028, 0.017, iron, sub=0, verts=7)
            for k in (0.3, -0.5, 1.2):   # 부러진 끝
                n = d.orthogonal().normalized()
                C.limb(p + d * L + n * 0.007 * k, p + d * (L + 0.05 + 0.02 * k) + n * 0.02 * k, 0.0075, 0.0008, wood, sub=0, verts=4)
            if cloth:
                n, m, vs = 14, 4, []   # 창대에 묶인 채 축 늘어진 찢긴 깃발
                for i in range(n + 1):
                    t = i / n
                    c = p + d * (L * 0.95 - 0.02 * t) + V((-0.03 * t + 0.03 * math.sin(t * 9), -0.27 * t, -0.16 * t * t))
                    dn = (0.24 + 0.05 * math.sin(i * 2.1)) * (1 if i % 4 else 0.72)
                    vs += [c + V((0.018 * math.sin(t * 9 + j), 0.04 * j / m, -dn * j / m)) for j in range(m + 1)]
                w = m + 1
                NM.mesh('flag', vs, [(i * w + j, i * w + j + 1, (i + 1) * w + j + 1, (i + 1) * w + j) for i in range(n) for j in range(m)], flag).modifiers.new('S', 'SOLIDIFY').thickness = 0.008
    # 목에 건 엄니 목걸이
    with B.rigid('jaw'):
        for y in (1, -1):   # 수염을 묶은 뼈 고리
            p = h(0.13, 0.05 * y, -0.155)
            C.limb(p + V((0, 0, 0.022)), p - V((0, 0, 0.022)), 0.036, 0.034, bone, sub=0, verts=10)
    return B


YK = dict(root=(-0.05, 0, -0.05), pelvis=(14, 0, 0), belly=(12, 0, 0), chest=(20, 0, 0), neck=(0, 0, 0), head=(-34, 0, 0), jaw=4,
          hands={'L': (0.36, 0.4, 0.2), 'R': (0.3, -0.42, 0.2)}, elbows={'L': (-0.7, 0.7, 0.1), 'R': (-0.7, -0.7, 0.1)}, wrist={'L': (-10, 0, 0), 'R': (-10, 0, 0)}, feet={'L': (0.12, 0.2, 0.056), 'R': (-0.12, -0.2, 0.056)})
yeti_pose = biped(YK, [   # 두 주먹 내려치기
    (0.42, dict(root=(-0.14, 0, 0.02), pelvis=(-8, 0, 0), belly=(-8, 0, 0), chest=(-10, 0, 0), head=(4, 0, 0), jaw=32, hands={'L': (0.06, 0.32, 1.72), 'R': (0.06, -0.32, 1.72)}, elbows={'L': (0.3, 1, 0.1), 'R': (0.3, -1, 0.1)}, wrist={'L': (-30, 0, 0), 'R': (-30, 0, 0)})),
    (0.6, dict(root=(-0.02, 0, -0.02), pelvis=(6, 0, 0), belly=(6, 0, 0), chest=(8, 0, 0), head=(-14, 0, 0), jaw=30, hands={'L': (0.6, 0.32, 1.2), 'R': (0.6, -0.32, 1.2)}, elbows={'L': (0, 1, 0.3), 'R': (0, -1, 0.3)})),
    (0.76, dict(root=(0.1, 0, -0.14), pelvis=(24, 0, 0), belly=(18, 0, 0), chest=(22, 0, 0), head=(-46, 0, 0), jaw=26, hands={'L': (0.68, 0.2, 0.14), 'R': (0.68, -0.2, 0.14)}, elbows={'L': (-0.2, 1, 0.3), 'R': (-0.2, -1, 0.3)}, feet={'L': (0.2, 0.22, 0.056), 'R': (-0.18, -0.22, 0.056)})),
    (0.88, dict(root=(0.1, 0, -0.14), pelvis=(24, 0, 0), belly=(18, 0, 0), chest=(22, 0, 0), head=(-46, 0, 0), jaw=20, hands={'L': (0.68, 0.2, 0.13), 'R': (0.68, -0.2, 0.13)}, elbows={'L': (-0.2, 1, 0.3), 'R': (-0.2, -1, 0.3)}, feet={'L': (0.2, 0.22, 0.056), 'R': (-0.18, -0.22, 0.056)})),
], stride=0.2, lift=0.1, duty=0.6, width=0.19, arms=(0.16, 0.16), twist=9, nod=4, bob=0.026)


# ───────────── 빙결 늑대 ─────────────
def wolf(P):
    """희끄무레한 큰 늑대: 목덜미 갈기가 통째로 얼어 뒤로 누운 얼음 결이 되고, 턱과 발목에 고드름"""
    B, S, T, q = B1.dire(P)
    ice, ice2 = icemat('ice', P['ice'], 0.07), icemat('iceb', P['ice2'], 0.05)
    rnd = random.Random(7)
    n0, n1 = V(B.rest['neck'][0]), V(B.rest['neck'][1])
    for i in range(34):   # 언 갈기
        k = rnd.random()
        a = rnd.uniform(-1.25, 1.25)
        if k < 0.68:
            bn, c, r = 'neck', n0.lerp(n1, k / 0.68 * 0.9) + V((0, 0, 0.0)), 0.13 - 0.03 * k
        else:
            bn, c, r = 'chest', S(0.16 - (k - 0.68) * 0.75, 0, 0.62), 0.155
        d = V((0, math.sin(a), math.cos(a)))
        p = c + V((0, d.y * r, d.z * r * 1.2))
        L = rnd.uniform(0.3, 0.46) * (1 - 0.3 * abs(a))
        e = p + (V((-0.85, d.y * 0.75, d.z * 0.75 + 0.1)).normalized()) * L
        with B.rigid(bn):
            shard(p - d * 0.03, e, rnd.uniform(0.032, 0.05), ice2 if i % 3 else ice, n=5, mid=0.45, base=0.018)
    with B.rigid('jaw'):
        for x, y, L in ((0.6, 0.0, 0.085), (0.57, 0.02, 0.06), (0.57, -0.022, 0.07), (0.53, 0.03, 0.045), (0.525, -0.032, 0.055), (0.49, 0.0, 0.05)):
            C.limb(T(x, y, 0.672), T(x - 0.012, y * 1.1, 0.672 - L), 0.011 * q, 0.001, ice, sub=0, verts=5)
    for g, u in (('ff', 'fu'), ('hs', 'hu')):   # 발목의 얼음
        for s, y in (('L', 1), ('R', -1)):
            a, b = B.rest[g + s]
            with B.rigid(g + s):
                for i in range(3):
                    p = V(a).lerp(V(b), 0.45 + 0.2 * i)
                    shard(p, p + V((-0.085 + 0.015 * i, 0.03 * y, -0.05)), 0.014, ice, n=5, mid=0.3, base=0.008)
    with B.rigid('tail2'):   # 얼어붙은 꼬리 끝
        t0, t1 = V(B.rest['tail2'][0]), V(B.rest['tail2'][1])
        d = (t1 - t0).normalized()
        for i in range(8):
            a = i / 8 * W2
            n = V((0, math.cos(a), math.sin(a)))
            p = t0.lerp(t1, 0.7 + 0.12 * (i % 3)) + n * 0.02
            shard(p, p + (d + n * 0.38).normalized() * (0.15 + 0.03 * (i % 2)), 0.018, ice if i % 2 else ice2, n=5, mid=0.35, base=0.006)
    # 등줄기를 따라 엉덩이까지 돋은 얼음, 앞다리와 옆구리를 덮은 얼음 조각, 벌어진 턱에서 새는 찬 빛
    for i in range(15):
        k = i / 14
        x = 0.02 - 0.44 * k
        bn = 'belly' if x > -0.18 else 'pelvis'
        p = S(x, rnd.uniform(-0.022, 0.022), 0.705 - 0.045 * k)
        L = (0.2 - 0.1 * k) * rnd.uniform(0.75, 1.25)
        with B.rigid(bn):
            shard(p, p + V((-0.8, rnd.uniform(-0.45, 0.45), 0.75)).normalized() * L, 0.03 - 0.012 * k, ice if i % 3 else ice2, n=5, mid=0.35, base=0.02)
    for s, y in (('L', 1), ('R', -1)):
        with B.rigid('fu' + s):
            for i in range(6):
                p = S(0.2 - 0.05 * (i % 3), 0.115 * y, 0.6 - 0.055 * (i // 2))
                shard(p, p + V((-0.55, 0.42 * y, -0.35 + 0.2 * (i % 2))).normalized() * (0.13 - 0.012 * i), 0.024, ice if i % 2 else ice2, n=5, mid=0.3, base=0.018)
        with B.rigid('ff' + s):
            a, b = (V(v) for v in B.rest['ff' + s])
            for i in range(4):
                p = a.lerp(b, 0.1 + 0.24 * i) + V((0.035, 0.02 * y, 0))
                shard(p, p + V((-0.03, 0.05 * y, -0.12)), 0.022, ice, n=5, mid=0.3, base=0.015)
    with B.rigid('head'):
        C.ball(T(0.57, 0, 0.7), 0.036 * q, C.emission('eyecold', P['eye'], 0.7), scale=(1.7, 0.62, 0.3), sub=1)
        for y in (1, -1):   # 뺨에 언 털
            for i in range(3):
                p = T(0.42 - 0.02 * i, 0.09 * y, 0.735 - 0.025 * i)
                shard(p, p + V((-0.13, 0.05 * y, -0.05 - 0.02 * i)), 0.017, ice2, n=5, mid=0.3, base=0.012)
    return B


# ───────────── 얼음 심장 ─────────────
HC = V((0.02, 0, 0.72))


def heart(P):
    """땅에서 솟은 얼음 결정에 붙잡힌 커다란 심장: 끊긴 핏줄은 얼어 땅으로 뻗고, 금 사이로 푸른 빛이 샌다"""
    r = {'base': ((0, 0, 0), (0, 0, 0.2)), 'heart': (HC, HC + V((0, 0, 0.2))), 'top': (HC + V((0, 0, 0.2)), HC + V((0, 0, 0.45)))}
    B = K.Body(r)
    meat = P_.cracks(K.flesh_mat('meat', noise=6, mix=0.55, bump=0.9, rough=0.28, spec=0.6), P['core'], 1.1, scale=4.6, width=0.036)
    f, vn = P['meat'], P['vein']
    B.col = f
    B.cone('heart', (0.0, 0.05, 0.84), (0.08, -0.05, 0.42), 0.235, 0.085, k=0.05)
    B.ell('heart', (0.08, -0.11, 0.73), (0.175, 0.165, 0.23), rot=(-14, 0, 0), k=0.035)
    B.ell('heart', (0.02, 0.14, 0.76), (0.19, 0.15, 0.24), rot=(14, 0, 0), k=0.035)
    B.ell('heart', (0.02, 0.2, 0.98), (0.12, 0.115, 0.1), k=0.03, col=mul(f, 0.8))
    B.ell('heart', (0.05, -0.2, 0.96), (0.115, 0.12, 0.1), k=0.03, col=mul(f, 0.8))
    tube = P['tube']
    B.path('top', [(0.02, 0.0, 0.95), (0.02, 0.0, 1.14), (-0.0, 0.09, 1.25), (-0.03, 0.2, 1.23), (-0.05, 0.27, 1.12)], [0.085, 0.077, 0.072, 0.066, 0.06], k=0.03, col=tube)
    B.path('top', [(0.1, 0.02, 0.96), (0.12, -0.05, 1.1), (0.08, -0.16, 1.18), (0.04, -0.27, 1.17)], [0.07, 0.062, 0.056, 0.05], k=0.025, col=mul(tube, 1.25))
    B.path('top', [(-0.06, -0.12, 0.96), (-0.07, -0.13, 1.15), (-0.08, -0.12, 1.31)], [0.06, 0.055, 0.052], k=0.025, col=mul(tube, 0.8))
    for i, (y, z, dd) in enumerate(((0.05, 1.3, 0), (0.1, 1.31, 1))):
        B.cone('top', (0.0, y, 1.24), (0.0, y + 0.01, 1.24 + 0.13), 0.035, 0.03, k=0.02, col=tube)
    for c, r_ in (((-0.055, 0.29, 1.06), 0.044), ((0.025, -0.32, 1.17), 0.036), ((-0.08, -0.12, 1.36), 0.038), ((0.0, 0.06, 1.39), 0.02), ((0.0, 0.11, 1.39), 0.02)):   # 잘린 핏줄 구멍
        B.ell('top', c, (r_, r_, r_ * 1.4), k=0.008, op='-')
    for pts in (((0.24, 0.03, 0.9), (0.27, 0.01, 0.78), (0.245, -0.02, 0.64), (0.17, -0.05, 0.5)), ((0.255, -0.03, 0.8), (0.24, -0.12, 0.76), (0.19, -0.2, 0.7)), ((0.26, 0.0, 0.72), (0.2, -0.11, 0.63), (0.15, -0.14, 0.55)),
                ((0.23, 0.06, 0.84), (0.19, 0.17, 0.82), (0.12, 0.25, 0.78)), ((0.255, 0.03, 0.72), (0.18, 0.13, 0.65), (0.1, 0.18, 0.6)), ((0.1, -0.27, 0.84), (0.12, -0.26, 0.72), (0.12, -0.2, 0.6)), ((-0.02, -0.24, 0.8), (0.02, -0.26, 0.68), (0.07, -0.18, 0.56))):
        B.path('heart', [V(p) for p in pts], [0.02, 0.017, 0.013, 0.008][:len(pts)], k=0.012, col=vn)
    o = B.build('heart', cell=0.0108, mat=meat, ao=(0.03, 0.95), ridge=(0.03, 0.6))
    stain(o, P['rime'], lambda p: 0.52 * np.clip((p[:, 2] - 0.75) / 0.35, 0, 1) + 0.05, seed=4, f=10)   # 서리
    # 땅으로 뻗어 언 핏줄
    rnd = random.Random(9)
    root = K.flesh_mat('root', noise=10, mix=0.5, bump=0.8, rough=0.3, spec=0.5)
    B.col = mul(tube, 0.75)
    for i in range(9):
        a = i / 9 * W2 + 0.35
        d = V((math.cos(a), math.sin(a), 0))
        n = V((-d.y, d.x, 0))
        L = rnd.uniform(0.44, 0.62)
        k = rnd.uniform(-0.1, 0.1)
        B.path('base', [V((0.06, -0.03, 0.44)), d * 0.13 + V((0.03, 0, 0.26)), d * 0.24 + n * k + V((0, 0, 0.08)), d * L * 0.75 - n * k * 0.4 + V((0, 0, 0.03)), d * L + n * k + V((0, 0, 0.012))], [0.05, 0.042, 0.034, 0.022, 0.006], k=0.025)
        B.path('base', [d * 0.26 + n * k + V((0, 0, 0.07)), d * 0.4 + n * (k + 0.12) + V((0, 0, 0.025)), d * 0.5 + n * (k + 0.17) + V((0, 0, 0.01))], [0.024, 0.017, 0.005], k=0.018)
    B.build('roots', cell=0.0115, mat=root, ao=(0.026, 0.9), ridge=(0.026, 0.5))
    # 붙잡은 얼음 결정: 뒤는 높고 앞은 낮게 (심장이 보이도록)
    ice, ice2, ice3 = icemat('ice', P['ice'], 0.1), icemat('iceb', P['ice2'], 0.06), icemat('icec', mul(P['ice'], 0.5), 0.05)
    with B.rigid('base'):
        for i in range(30):
            a = i / 30 * W2 + rnd.uniform(-0.09, 0.09)
            back = 0.5 - 0.5 * math.cos(a - 0.62)     # 0 = 카메라 쪽(오른쪽 앞), 1 = 뒤
            d = V((math.cos(a), math.sin(a), 0))
            ro = rnd.uniform(0.2, 0.36)
            H = (0.2 + 0.95 * back ** 1.5) * rnd.uniform(0.65, 1.1)
            lean = rnd.uniform(0.02, 0.2) * (1 if back < 0.5 else 0.7)
            shard(d * ro - V((0, 0, 0.03)), d * (ro + lean) + V((rnd.uniform(-0.05, 0.05), rnd.uniform(-0.05, 0.05), H)), rnd.uniform(0.042, 0.075) * (0.75 + 0.5 * back), (ice, ice2, ice3)[i % 3], n=6, mid=0.42, base=0.05)
        for i in range(22):
            a = rnd.uniform(0, W2)
            d = V((math.cos(a), math.sin(a), 0))
            ro = rnd.uniform(0.34, 0.52)
            shard(d * ro, d * (ro + 0.09) + V((0, 0, rnd.uniform(0.07, 0.2))), rnd.uniform(0.02, 0.036), (ice, ice2)[i % 2], n=5, mid=0.35, base=0.02)
    # 심장을 꿰뚫은 얼음 창, 핏줄 끝에 맺힌 고드름
    with B.rigid('heart'):
        for a, b, w in (((-0.36, 0.34, 1.14), (0.5, -0.32, 0.5), 0.062), ((-0.2, -0.5, 1.02), (0.34, 0.42, 0.56), 0.05)):
            a, b = V(a), V(b)
            for p, q_, r1, r2 in ((a, a.lerp(b, 0.25), 0.004, w), (a.lerp(b, 0.25), a.lerp(b, 0.7), w, w * 0.85), (a.lerp(b, 0.7), b, w * 0.85, 0.001)):
                o = C.limb(p, q_, r1, r2, ice, sub=0, verts=6)
                for f_ in o.data.polygons:
                    f_.use_smooth = False
    with B.rigid('top'):
        for x, y, z, L in ((-0.055, 0.29, 1.1, 0.22), (-0.03, 0.25, 1.12, 0.14), (0.0, 0.31, 1.13, 0.1), (0.03, -0.31, 1.13, 0.2), (0.06, -0.27, 1.12, 0.13), (0.07, -0.18, 1.14, 0.11), (-0.03, 0.17, 1.19, 0.12), (0.1, -0.06, 1.05, 0.09)):
            C.limb((x, y, z), (x + 0.008, y, z - L), 0.019, 0.001, ice2, sub=0, verts=6)
    # 심장에서 얼음 기둥으로 팽팽히 매인 힘줄
    B.col = mul(tube, 1.1)
    for y0, z0, a, z1 in ((0.24, 0.8, 1.9, 0.5), (0.22, 0.95, 2.5, 0.85), (-0.24, 0.85, 4.4, 0.55), (-0.22, 0.7, -1.0, 0.3), (0.2, 0.62, 1.0, 0.25), (-0.2, 0.98, 3.9, 0.9)):
        p, e = V((0.0, y0, z0)), V((0.4 * math.cos(a), 0.4 * math.sin(a), z1))
        m = p.lerp(e, 0.5) - V((0, 0, 0.03))
        B.path('heart', [p.lerp(V((0.03, 0, z0)), 0.25), p.lerp(e, 0.18), m, e], [0.036, 0.021, 0.011, 0.015], k=0.02)
    B.build('sinew', cell=0.0085, mat=meat, ao=(0.02, 0.9), ridge=(0.02, 0.6))
    return B


def heart_pose(B, act, t):
    """쿵-쿵 두 번 뛰고 쉰다"""
    I, up = Matrix.Identity(4), 0.0
    if act in ('walk', 'idle'):
        k = 0.075 * math.exp(-((t - 0.18) / 0.075) ** 2) + 0.05 * math.exp(-((t - 0.42) / 0.08) ** 2)
    elif act == 'a2':   # 깊이 오그라들었다가 터지듯 부풀며 얼음을 밀어 올린다
        k, up = K.keys([(0, (0.0, 0.0)), (0.3, (-0.12, -0.05)), (0.6, (-0.2, -0.09)), (0.74, (0.2, 0.2)), (0.84, (0.13, 0.17)), (1, (0.0, 0.0))], t)
    elif act == 'a1':
        k = K.keys([(0, (0.0,)), (0.45, (-0.13,)), (0.6, (-0.14,)), (0.76, (0.17,)), (0.88, (0.1,)), (1, (0.0,))], t)[0]
    else:
        k = 0.12 * math.sin(min(1, t * 3) * math.pi)
    S = lambda c, x, z: Matrix.Translation(c) @ Matrix.Diagonal((x, x, z, 1)) @ Matrix.Translation(-V(c))  # noqa: E731
    M = {'base': I.copy(), 'heart': S(HC, 1 + k, 1 + k * 0.6)}
    if up:
        M['base'] = S(V((0, 0, 0)), 1 + 0.3 * up, 1 + up)
    if act == 'death':
        q = t * t * (3 - 2 * t)
        M['heart'] = Matrix.Translation((0.14 * q, -0.06 * q, -0.3 * q)) @ S(HC, 1 + k - 0.12 * q, 1 + k - 0.3 * q) @ K.around(HC, K.euler(34 * q, 0, 16 * q))
        M['base'] = S(V((0, 0, 0)), 1 + 0.16 * q, 1 - 0.55 * q)
    M['top'] = M['heart'] @ S(B.rest['top'][0], 1 + k * 0.5, 1 + k * 0.3)
    return M


E_YEL, E_ORG = A1.E_YEL, A1.E_ORG
MOBS = {
    'yeti_sub': D(make=yeti, pose=yeti_pose, tall=124, frame=(320, 290, 85), anims=ANIMS,
                  pal=D(fur=(0.1, 0.112, 0.145), back=(0.42, 0.45, 0.51), beard=(0.4, 0.42, 0.46), flesh=(0.1, 0.105, 0.135), bone=(0.55, 0.5, 0.4), horn=(0.27, 0.21, 0.15), ice=(0.36, 0.52, 0.82), flag=(0.27, 0.035, 0.03), eye=E_ORG)),
    'icewolf_sub': D(make=wolf, pose=B1.breath_pose, tall=84, face=math.radians(14), frame=(300, 220, 70), anims=ANIMS,
                     pal=D(kind='frost', fur=(0.42, 0.45, 0.52), back=(0.25, 0.29, 0.38), belly=(0.46, 0.49, 0.55), bone=(0.5, 0.5, 0.5), ice=(0.2, 0.38, 0.72), ice2=(0.4, 0.56, 0.82), tip=1.5, eye=(0.3, 0.75, 1.0))),
    'heart_sub': D(make=heart, pose=heart_pose, tall=118, frame=(300, 240, 80), anims=ANIMS,
                   pal=D(meat=(0.13, 0.045, 0.085), vein=(0.1, 0.16, 0.36), tube=(0.14, 0.1, 0.19), rime=(0.42, 0.5, 0.64), core=(0.12, 0.45, 1.0), ice=(0.16, 0.32, 0.66), ice2=(0.38, 0.53, 0.78))),
}
