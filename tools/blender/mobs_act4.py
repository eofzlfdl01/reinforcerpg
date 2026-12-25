# 4장 얼어붙은 봉우리: 서리 마녀(망령), 설인, 얼음 정령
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
from mob_parts import W2, biped, mul, solid

V = Vector


# ───────────── 서리 마녀 ─────────────
def wraith(P):
    """발 없이 떠다니는 서리 귀신: 찢긴 긴 옷자락, 앙상한 긴 손, 얼음 관"""
    r = K.human_rest(sh=0.15, hip=0.06, arm=1.2, torso=1.05, leg=1.0, neck=0.12, spread=0.12)
    B = K.Body(r)
    cl = P_.cloth_mat()
    skin = K.flesh_mat('skin', noise=9, mix=0.4, rough=0.4)
    nail = style.material('ice', P['ice'], noise_scale=8, noise_mix=0.3, rough=0.2)
    f = P['cloth']
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    P_.robe_top(B, f, cl, bulk=0.84, trim=P['trim'], sleeve=0.084)
    P_.skirt(B, [(bz + 0.02, 0.1, 0.12, 0), (pz - 0.1, 0.125, 0.155, 0), (0.36, 0.14, 0.18, -0.03), (0.2, 0.12, 0.16, -0.08)], f, cl, folds=6, jag=0.34, seed=5, depth=0.2, dirt=P['trim'], legs=1.0)
    P_.skirt(B, [(bz + 0.0, 0.11, 0.13, 0), (pz - 0.06, 0.15, 0.18, 0), (0.46, 0.17, 0.21, -0.02)], P['trim'], cl, folds=5, jag=0.34, seed=12, depth=0.2, legs=0.7)
    # 창백한 얼굴과 긴 흰 머리
    q = 1.05
    h = lambda x, y, z: (0.03 + x * q, y * q, hz + z * q)  # noqa: E731
    sk = P['flesh']
    B.col = sk
    B.cone('neck', (0, 0, nz - 0.02), (0.02, 0, hz + 0.05), 0.04, 0.036, k=0.03)
    B.ell('head', h(0.0, 0, 0.11), (0.095, 0.074, 0.095), k=0.03)
    B.cone('head', h(0.045, 0, 0.07), h(0.075, 0, 0.01), 0.05, 0.028, k=0.03)
    for y in (1, -1):
        B.cone('head', h(0.088, 0.012 * y, 0.12), h(0.055, 0.062 * y, 0.142), 0.014, 0.012, k=0.01)
        B.ell('head', h(0.093, 0.034 * y, 0.092), (0.03, 0.024, 0.02), k=0.01, op='-')
        B.ell('head', h(0.06, 0.062 * y, 0.03), (0.04, 0.02, 0.034), k=0.012, op='-')
    B.ell('head', h(0.1, 0, 0.022), (0.03, 0.022, 0.024), k=0.008, op='-')
    B.build('head', cell=0.0068, mat=skin, ao=(0.018, 0.9), ridge=(0.02, 0.4))
    B.ell('head', h(-0.025, 0, 0.125), (0.095, 0.085, 0.085), k=0.03, col=P['hair'], fur=0.36)
    B.build('scalp', cell=0.012, mat=cl)
    B.tufts(420, lambda p: V((-0.7 if p[0] < 0.03 else -0.1, p[1] * 7, -1.5)), cl, width=0.013, col=P['hair'], tip=1.2, jitter=0.15, lift=0.3, seed=4)
    dark = style.material('void', (0.01, 0.01, 0.02), noise_mix=0.1)
    with B.rigid('head'):
        C.ball(h(0.066, 0, 0.022), 0.026, dark, sub=0)
        for y in (1, -1):
            e = C.eye(h(0.082, 0.034 * y, 0.092), 0.0125, P['eye'], 1.7)
            e.scale = (0.7, 1.2, 0.75)
        top = V(h(-0.01, 0, 0.17))
        for i in range(9):  # 얼음 관
            a = -1.9 + i * 0.475
            d = V((math.cos(a) * 0.45, math.sin(a) * 0.5, 1)).normalized()
            p = top + V((math.cos(a) * 0.082, math.sin(a) * 0.075, -0.02))
            C.limb(p - d * 0.03, p + d * (0.2 if i % 2 == 0 else 0.11), 0.018, 0.001, nail, sub=0, verts=5)
    for s in 'LR':
        K.hand(B, s, sk, skin, nail, size=1.35, claw=0.11, curl=0.4, spread=0.4)
    A1.icicles(B, P['ice'], [('chest', (-0.02, 0.15 * y, nz - 0.02), (-0.2, 0.6 * y, 0.9), 0.13) for y in (1, -1)])
    return B


wraith_pose = biped(dict(root=(-0.02, 0, 0.12), pelvis=(10, 0, 0), belly=(4, 0, 0), chest=(8, 0, 0), head=(-18, 0, 0),
                         hands={'L': (0.42, 0.3, 0.98), 'R': (0.36, -0.32, 0.9)}, elbows={'L': (-0.4, 1, -0.4), 'R': (-0.4, -1, -0.4)}, wrist={'L': (-20, 0, 0), 'R': (-10, 0, 0)},
                         feet={'L': (-0.2, 0.06, 0.2), 'R': (-0.26, -0.06, 0.2)}, toes={'L': 50, 'R': 50}), [
    (0.42, dict(root=(-0.1, 0, 0.2), pelvis=(-2, 0, 0), belly=(-6, 0, 0), chest=(-10, 0, 0), head=(4, 0, 0), hands={'L': (0.16, 0.52, 1.36), 'R': (0.12, -0.52, 1.34)}, elbows={'L': (-0.3, 1, -0.3), 'R': (-0.3, -1, -0.3)}, wrist={'L': (-40, 0, 0), 'R': (-40, 0, 0)}, feet={'L': (-0.06, 0.06, 0.24), 'R': (-0.12, -0.06, 0.24)})),
    (0.6, dict(root=(-0.08, 0, 0.2), pelvis=(-2, 0, 0), belly=(-6, 0, 0), chest=(-10, 0, 0), head=(4, 0, 0), hands={'L': (0.18, 0.5, 1.4), 'R': (0.14, -0.5, 1.38)}, elbows={'L': (-0.3, 1, -0.3), 'R': (-0.3, -1, -0.3)}, wrist={'L': (-40, 0, 0), 'R': (-40, 0, 0)}, feet={'L': (-0.06, 0.06, 0.24), 'R': (-0.12, -0.06, 0.24)})),
    (0.74, dict(root=(0.08, 0, 0.08), pelvis=(18, 0, 0), belly=(10, 0, 0), chest=(14, 0, 0), head=(-32, 0, 0), hands={'L': (0.66, 0.14, 0.98), 'R': (0.64, -0.14, 0.94)}, elbows={'L': (0, 1, -0.3), 'R': (0, -1, -0.3)}, wrist={'L': (-30, 0, 0), 'R': (-30, 0, 0)}, feet={'L': (-0.4, 0.06, 0.24), 'R': (-0.44, -0.06, 0.24)})),
    (0.86, dict(root=(0.08, 0, 0.08), pelvis=(18, 0, 0), belly=(10, 0, 0), chest=(14, 0, 0), head=(-32, 0, 0), hands={'L': (0.64, 0.16, 0.94), 'R': (0.62, -0.16, 0.9)}, elbows={'L': (0, 1, -0.3), 'R': (0, -1, -0.3)}, wrist={'L': (-30, 0, 0), 'R': (-30, 0, 0)}, feet={'L': (-0.4, 0.06, 0.24), 'R': (-0.44, -0.06, 0.24)})),
], hover=0.1)


# ───────────── 설인 ─────────────
def yeti(P):
    """눈 덮인 유인원: 커다란 어깨와 팔, 푸른 맨 얼굴, 굽은 뿔과 엄니"""
    B = K.Body(K.human_rest(sh=0.3, hip=0.15, arm=1.26, torso=1.12, leg=0.76, neck=0.03, spread=0.13))
    B.lie = 0.2
    fur = K.flesh_mat('fur', noise=9, mix=0.35, bump=0.7, rough=0.95, spec=0.05)
    skin = K.flesh_mat('skin', noise=8, mix=0.45, bump=0.8, rough=0.5)
    bone = solid('bone', P['bone'])
    f, dk, sk = P['fur'], P['back'], P['flesh']
    K.anatomy(B, f, bulk=1.7, belly=0.7)
    J = B.rest
    pz, bz, cz, nz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck'))
    B.ell('chest', (-0.1, 0, nz - 0.05), (0.18, 0.27, 0.18), k=0.07, col=dk)
    B.cone('chest', (-0.05, -0.25, nz - 0.02), (-0.05, 0.25, nz - 0.02), 0.11, 0.11, k=0.06, col=f)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['farm' + s]
        B.ell('farm' + s, a.lerp(b, 0.55), (0.1, 0.095, 0.15), k=0.04)
        a, b = J['uarm' + s]
        B.ell('uarm' + s, a.lerp(b, 0.25), (0.115, 0.11, 0.14), k=0.05)
        a, b = J['shin' + s]
        B.cone('shin' + s, a, b, 0.085, 0.09, k=0.04)
        a, b = J['thigh' + s]
        B.cone('thigh' + s, a, b, 0.13, 0.1, k=0.05)
    B.ell('chest', (0.17, 0, cz + 0.13), (0.07, 0.17, 0.12), k=0.04, col=sk)  # 맨 가슴
    B.build('body', cell=0.0145, mat=fur, ao=(0.045, 0.8), ridge=(0.04, 0.35))
    L = B.last
    v, n = L['verts'], L['nor']
    bare = (v[:, 0] > 0.13) & (np.abs(v[:, 1]) < 0.17) & (v[:, 2] > cz + 0.02) & (v[:, 2] < nz - 0.02)
    low = (v[:, 2] < 0.08)
    L['fur'] = np.where(bare | low, 0, np.where(np.abs(v[:, 1]) > 0.38, 0.14, 0.12)).astype(np.float32)
    B.tufts(2600, lambda p: V((p[0] * 0.6, p[1] * 0.6, -1.4)), fur, width=0.017, dark=0.55, tip=1.35, jitter=0.2, lift=0.32, seed=6)
    # 얼굴
    hz = J['head'][0].z
    q = 1.4
    h = lambda x, y, z: (0.12 + x * q, y * q, hz + z * q)  # noqa: E731
    B.col = sk
    B.ell('head', h(0.0, 0, 0.09), (0.12 * q, 0.1 * q, 0.1 * q), k=0.04)
    B.ell('head', h(0.07, 0, 0.03), (0.07 * q, 0.075 * q, 0.055 * q), k=0.03)
    B.ell('head', h(0.12, 0, 0.055), (0.025 * q, 0.035 * q, 0.02 * q), k=0.015)
    for y in (1, -1):
        B.cone('head', h(0.115, 0.01 * y, 0.112), h(0.07, 0.08 * y, 0.128), 0.026 * q, 0.02 * q, k=0.015)
        B.ell('head', h(0.118, 0.042 * y, 0.082), (0.024 * q, 0.022 * q, 0.016 * q), k=0.01, op='-')
        B.ell('head', h(0.142, 0.012 * y, 0.052), (0.01, 0.009, 0.008), k=0.005, op='-')
    B.ell('head', h(0.12, 0, 0.002), (0.05 * q, 0.056 * q, 0.02 * q), k=0.012, op='-')
    B.build('head', cell=0.0095, mat=skin, ao=(0.025, 0.85), ridge=(0.028, 0.5))
    B.path('jaw', [h(0.0, 0.08, 0.0), h(0.08, 0.055, -0.045), h(0.12, 0, -0.045), h(0.08, -0.055, -0.045), h(0.0, -0.08, 0.0)], [0.03 * q] * 5, k=0.03, col=sk)
    B.build('jaw', cell=0.0095, mat=skin, ao=(0.02, 0.6))
    B.ell('head', h(-0.04, 0, 0.11), (0.13 * q, 0.115 * q, 0.105 * q), k=0.03, col=f, fur=0.16)
    B.build('mane', cell=0.015, mat=fur)
    B.tufts(480, lambda p: V((-0.9, p[1] * 5, -0.7)), fur, width=0.017, dark=0.55, tip=1.35, jitter=0.2, lift=0.35, seed=3)
    dark = style.material('mouth', (0.05, 0.015, 0.02), noise_mix=0.1)
    with B.rigid('head'):
        C.ball(h(0.075, 0, 0.0), 0.05 * q, dark, scale=(1, 1.05, 0.5), sub=0)
        for y in (1, -1):
            e = C.eye(h(0.112, 0.042 * y, 0.082), 0.0125 * q, P['eye'], 1.6)
            e.scale = (0.8, 1.15, 0.8)
            C.limb(h(0.13, 0.034 * y, 0.012), h(0.138, 0.036 * y, -0.045), 0.0105 * q, 0.001, bone, sub=0, verts=6)
            C.chain([h(-0.01, 0.085 * y, 0.14), h(-0.03, 0.16 * y, 0.16), h(0.0, 0.2 * y, 0.22), h(0.06, 0.19 * y, 0.28)], [0.034 * q, 0.027 * q, 0.017 * q, 0.002], solid('horn', P['horn'], noise_scale=14, bump=0.9), joints=False)
        for i in range(4):
            C.limb(h(0.135, (i - 1.5) * 0.015, 0.012), h(0.138, (i - 1.5) * 0.015, -0.008), 0.009, 0.003, bone, sub=0, verts=5)
    with B.rigid('jaw'):
        for y in (1, -1):
            C.limb(h(0.135, 0.046 * y, -0.035), h(0.145, 0.05 * y, 0.035), 0.0125 * q, 0.001, bone, sub=0, verts=6)
    for s in 'LR':
        K.hand(B, s, sk, skin, solid('claw', (0.09, 0.09, 0.11), rough=0.4), size=2.0, claw=0.11, curl=0.55, thick=1.25, cell=0.0115, fingers=4)
        K.toes(B, s, solid('claw2', (0.09, 0.09, 0.11)), n=3, size=2.4, claw=0.07)
    A1.icicles(B, P['ice'], [('farm' + s, V(J['farm' + s][0]).lerp(V(J['farm' + s][1]), 0.3 + 0.2 * i) + V((-0.06, 0.05 * y, 0)), (-0.7, 0.4 * y, -0.5), 0.12) for s, y in (('L', 1), ('R', -1)) for i in range(3)] +
               [('chest', (-0.2, 0.09 * i, nz + 0.04 - 0.03 * abs(i)), (-0.7, 0.3 * i, 0.8), 0.17) for i in (-2, -1, 0, 1, 2)], r=0.028)
    return B


YE = dict(root=(-0.05, 0, -0.05), pelvis=(14, 0, 0), belly=(12, 0, 0), chest=(20, 0, 0), neck=(0, 0, 0), head=(-32, 0, 0), jaw=8,
          hands={'L': (0.46, 0.46, 0.26), 'R': (0.4, -0.48, 0.24)}, elbows={'L': (-0.5, 1, 0.2), 'R': (-0.5, -1, 0.2)}, wrist={'L': (-10, 0, 0), 'R': (-10, 0, 0)}, feet={'L': (0.1, 0.2, 0.056), 'R': (-0.12, -0.2, 0.056)})
yeti_pose = biped(YE, [
    (0.42, dict(root=(-0.12, 0, 0.0), pelvis=(-6, -10, 0), belly=(-6, -6, 0), chest=(-8, -14, 0), head=(6, 20, 0), jaw=30, hands={'L': (0.3, 0.56, 1.2), 'R': (-0.08, -0.52, 1.56)}, elbows={'L': (-0.2, 1, 0), 'R': (0.1, -1, 0)}, wrist={'L': (-20, 0, 0), 'R': (-40, 0, 0)})),
    (0.6, dict(root=(0.0, 0, -0.03), pelvis=(8, 2, 0), belly=(8, 0, 0), chest=(10, 4, 0), head=(-18, 0, 0), jaw=30, hands={'L': (0.34, 0.52, 0.9), 'R': (0.52, -0.44, 1.2)}, elbows={'L': (-0.4, 1, 0), 'R': (0, -1, 0.2)})),
    (0.74, dict(root=(0.14, 0, -0.12), pelvis=(20, 14, 0), belly=(16, 6, 0), chest=(22, 16, 0), head=(-44, -20, 0), jaw=26, hands={'L': (0.1, 0.62, 0.5), 'R': (0.76, 0.02, 0.34)}, elbows={'L': (-1, 0.8, 0.2), 'R': (0, -1, 0.4)}, wrist={'L': (0, 0, 0), 'R': (20, 0, 0)}, feet={'L': (0.24, 0.2, 0.056), 'R': (-0.18, -0.2, 0.056)})),
    (0.86, dict(root=(0.14, 0, -0.12), pelvis=(20, 14, 0), belly=(16, 6, 0), chest=(22, 16, 0), head=(-44, -20, 0), jaw=20, hands={'L': (0.1, 0.62, 0.5), 'R': (0.7, 0.1, 0.3)}, elbows={'L': (-1, 0.8, 0.2), 'R': (0, -1, 0.4)}, wrist={'L': (0, 0, 0), 'R': (20, 0, 0)}, feet={'L': (0.24, 0.2, 0.056), 'R': (-0.18, -0.2, 0.056)})),
], stride=0.2, lift=0.1, duty=0.6, width=0.19, arms=(0.18, 0.18), twist=9, nod=4, bob=0.026)


# ───────────── 얼음 정령 ─────────────
def spirit(P):
    """갈라진 얼음 몸 안에 푸른 심장, 조각들이 떠서 사람 꼴을 이룬다"""
    r = {'core': ((0, 0, 0.62), (0, 0, 0.8)), 'head': ((0, 0, 0.98), (0.02, 0, 1.12)), 'tail': ((0, 0, 0.5), (-0.06, 0, 0.18)),
         'armL': ((0, 0.2, 0.86), (0.08, 0.34, 0.6)), 'armR': ((0, -0.2, 0.86), (0.08, -0.34, 0.6)), 'handL': ((0.1, 0.36, 0.54), (0.18, 0.4, 0.36)), 'handR': ((0.1, -0.36, 0.54), (0.18, -0.4, 0.36))}
    for i in range(5):
        a = i / 5 * W2
        r[f'o{i}'] = ((math.cos(a) * 0.36, math.sin(a) * 0.36, 0.4), (math.cos(a) * 0.36, math.sin(a) * 0.36, 0.52))
    B = K.Body(r)
    ice = style.material('ice', P['ice'], noise_scale=5, noise_mix=0.45, rough=0.16, bump=0.3)
    ice2 = style.material('iceb', P['ice2'], noise_scale=5, noise_mix=0.4, rough=0.16, bump=0.3)
    core = C.emission('eyecore', P['core'], 0.75)

    def shard(a, b, w, mat, n=6, mid=0.35):
        """양 끝이 뾰족한 얼음 조각"""
        a, b = V(a), V(b)
        m = a.lerp(b, mid)
        for p, q, r1, r2 in ((a, m, 0.002, w), (m, b, w, 0.002)):
            o = C.limb(p, q, r1, r2, mat, sub=0, verts=n)
            for f in o.data.polygons:
                f.use_smooth = False
    with B.rigid('core'):
        C.ball((0.03, 0, 0.74), 0.095, core, scale=(0.9, 0.9, 1.3), sub=2)
        rnd = random.Random(3)
        for i in range(12):
            a = i / 12 * W2 + 0.2
            if abs(math.atan2(math.sin(a), math.cos(a))) < 0.45:
                continue
            n = V((math.cos(a), math.sin(a), 0))
            shard(n * 0.1 + V((0, 0, 0.52)), n * rnd.uniform(0.19, 0.25) + V((0, 0, rnd.uniform(0.92, 1.05))), 0.062, ice if i % 2 else ice2, mid=0.55)
        for y in (1, -1):
            shard((0.02, 0.06 * y, 0.9), (-0.04, 0.34 * y, 1.06), 0.07, ice, mid=0.45)
    with B.rigid('head'):
        shard((0.03, 0, 0.94), (-0.02, 0, 1.3), 0.092, ice, mid=0.4)
        for y in (1, -1):
            shard((-0.02, 0.05 * y, 1.05), (-0.09, 0.16 * y, 1.3), 0.035, ice2)
            e = C.eye((0.088, 0.034 * y, 1.075), 0.017, P['eye'], 1.7)
            e.scale = (0.6, 1.3, 0.7)
    with B.rigid('tail'):
        shard((0, 0, 0.6), (-0.05, 0, 0.16), 0.11, ice, mid=0.3)
        for i, a in enumerate((0.9, 2.4, 3.9, 5.4)):
            shard((0.06 * math.cos(a), 0.06 * math.sin(a), 0.56), (0.11 * math.cos(a) - 0.03, 0.11 * math.sin(a), 0.26 + 0.05 * (i % 2)), 0.05, ice2, mid=0.3)
    for s, y in (('L', 1), ('R', -1)):
        with B.rigid('arm' + s):
            shard((-0.02, 0.2 * y, 0.94), (0.09, 0.35 * y, 0.58), 0.06, ice, mid=0.35)
        with B.rigid('hand' + s):
            for k in range(4):
                shard((0.09, 0.35 * y, 0.55), (0.12 + 0.05 * k, (0.44 - 0.035 * k) * y, 0.33 + 0.03 * k), 0.028, ice2)
    for i in range(5):
        with B.rigid(f'o{i}'):
            a = i / 5 * W2
            c = V((math.cos(a) * 0.36, math.sin(a) * 0.36, 0.46))
            shard(c - V((0, 0, 0.08 + 0.02 * (i % 2))), c + V((0, 0, 0.1)), 0.032, ice if i % 2 else ice2)
    return B


def spirit_pose(B, act, t):
    w = W2 * t
    k = dict(up=0.0, fwd=0.0, arm=(0, 0), orb=1.0, lean=6)
    if act == 'a1':
        k = K.keys([(0, k), (0.42, dict(up=0.1, fwd=-0.08, arm=(-70, 30), orb=1.35, lean=-12)), (0.6, dict(up=0.12, fwd=-0.06, arm=(-80, 34), orb=1.4, lean=-12)), (0.74, dict(up=0.0, fwd=0.14, arm=(-60, -26), orb=0.5, lean=22)), (0.86, dict(up=0.0, fwd=0.13, arm=(-50, -20), orb=0.7, lean=18)), (1, k)], t)
    ph = w if act in ('walk', 'idle') else 0
    T = Matrix.Translation((k['fwd'], 0, 0.04 + k['up'] + 0.035 * math.sin(ph)))
    M = {'core': T @ K.around((0, 0, 0.6), K.euler(k['lean'], 0, 0))}
    M['head'] = Matrix.Translation((0, 0, 0.012 * math.sin(ph + 1))) @ M['core'] @ K.around(B.rest['head'][0], K.euler(-k['lean'] * 0.7, 5 * math.sin(ph), 0))
    M['tail'] = T @ K.around(B.rest['tail'][0], K.euler(14 + 9 * math.sin(ph - 1), 8 * math.cos(ph), 0))
    for s, y in (('L', 1), ('R', -1)):
        a = B.rest['arm' + s][0]
        M['arm' + s] = M['core'] @ Matrix.Translation((0, 0, 0.015 * math.sin(ph + y))) @ K.around(a, K.euler(k['arm'][0] - 12 + 7 * math.sin(ph + 1.5 * y), 0, k['arm'][1] * y))
        M['hand' + s] = M['arm' + s] @ Matrix.Translation((0, 0, -0.02 + 0.015 * math.sin(ph + 2 + y))) @ K.around(B.rest['hand' + s][0], K.euler(-10, 0, 0))
    for i in range(5):
        a = ph / 5 + (t * 3 if act == 'a1' else 0)  # 다섯 조각이라 1/5 바퀴면 이어짐
        M[f'o{i}'] = T @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation(V((math.cos(i / 5 * W2), math.sin(i / 5 * W2), 0)) * 0.36 * (k['orb'] - 1)) @ K.around(B.rest[f'o{i}'][0], K.euler(0, 0, 16 * math.sin(ph + i * W2 / 5)))
    if act == 'death' and t > 0:
        return P_.scatter(B, M, t, seed=5, flat={'core': 0.12, 'head': 0.08}, spread=1.5)
    return M


E_YEL = A1.E_YEL
D = dict
MOBS = {
    'wraith_snow': D(make=wraith, pose=wraith_pose, tall=78, pal=D(cloth=(0.17, 0.21, 0.34), trim=(0.36, 0.42, 0.56), flesh=(0.42, 0.47, 0.57), hair=(0.55, 0.58, 0.64), ice=(0.36, 0.52, 0.82), eye=E_YEL)),
    'yeti_snow': D(make=yeti, pose=yeti_pose, tall=80, frame=(230, 200, 60), pal=D(fur=(0.52, 0.53, 0.56), back=(0.36, 0.38, 0.43), flesh=(0.17, 0.19, 0.25), bone=(0.6, 0.55, 0.44), horn=(0.12, 0.1, 0.1), ice=(0.36, 0.52, 0.82), eye=A1.E_ORG)),
    'spirit_snow': D(make=spirit, pose=spirit_pose, tall=60, pal=D(ice=(0.2, 0.32, 0.58), ice2=(0.37, 0.47, 0.7), core=(0.1, 0.24, 1.0), eye=E_YEL)),
}
