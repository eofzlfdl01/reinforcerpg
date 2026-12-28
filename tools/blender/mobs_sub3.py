# 3장 준보스 (2026-12-28 새로): 고대 미라 왕, 거대 스카라브, 모래 마녀
# 원칙은 mobs_sub1.py 와 같다: 필드 보스보다 약해 보이게, 특징은 하나만.
#   미라 왕 = 금 간 황금 가면(팔은 가슴에 엇갈려 모음) / 스카라브 = 앞으로 뻗은 커다란 뿔 / 모래 마녀 = 허리 아래가 모래 회오리
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import mobs_act1 as A1
import mobs_act3 as A3
import necro_minions as NM
import style
from mob_parts import W2, biped, mul, solid
from mobs_sub1 import ANIMS, links, stain  # noqa: F401

V = Vector
D = dict


# ───────────── 고대 미라 왕 ─────────────
def mummy(P):
    """키 큰 마른 미라: 줄무늬 두건과 황금 가면, 가면 한쪽은 깨져 마른 얼굴이 드러남, 팔에서 풀려 끌리는 붕대"""
    B = K.Body(K.human_rest(sh=0.19, hip=0.09, arm=1.1, torso=1.04, leg=1.04, neck=0.09, spread=0.1))
    wrap = K.flesh_mat('wrap', noise=12, mix=0.5, bump=0.9, rough=0.95, spec=0.05)
    f, sk = P['wrap'], P['flesh']
    K.anatomy(B, f, bulk=1.12, gaunt=0.45, shin_col=mul(f, 0.82))
    J = B.rest
    pz, nz, hz, bz, cz = (J[k][0].z for k in ('pelvis', 'neck', 'head', 'belly', 'chest'))
    B.cone('neck', (0, 0, nz - 0.02), (0.02, 0, hz + 0.05), 0.06, 0.054, k=0.03)
    for bn, c, r in (('chest', (0.1, 0.09, cz + 0.06), (0.05, 0.06, 0.08)), ('belly', (0.09, -0.05, bz + 0.06), (0.05, 0.06, 0.05)), ('thighR', (0.05, -0.1, 0.52), (0.06, 0.05, 0.08)), ('shinL', (0.03, 0.1, 0.25), (0.05, 0.05, 0.07))):
        B.ell(bn, c, r, k=0.02, col=sk, op='paint')
    o = B.build('body', cell=0.0098, mat=wrap, ao=(0.027, 0.85), ridge=(0.027, 0.5), shade=A1.bandage(0.038, 0.34))
    stain(o, P['dirt'], lambda p: 0.5 * np.clip(1.25 - p[:, 2] / 0.55, 0, 1) + 0.08, seed=3, f=9)
    # 머리: 드러난 얼굴 위에 황금 가면
    q = 1.04
    h = lambda x, y, u: V((0.035 + x * q, y * q, hz + u * q))  # noqa: E731
    skin = K.flesh_mat('dry', noise=11, mix=0.5, bump=0.9, rough=0.7)
    B.col = sk
    B.ell('head', h(0.01, 0, 0.11), (0.105 * q, 0.085 * q, 0.105 * q), k=0.03)
    B.cone('head', h(0.05, 0, 0.07), h(0.085, 0, 0.0), 0.06 * q, 0.034 * q, k=0.03)
    B.ell('head', h(0.105, 0.04, 0.098), (0.036, 0.03, 0.024), k=0.01, op='-')
    B.ell('head', h(0.115, 0.02, 0.018), (0.04, 0.032, 0.012), k=0.008, op='-')
    B.build('face', cell=0.0072, mat=skin, ao=(0.018, 0.95), ridge=(0.02, 0.6))
    gold = K.flesh_mat('gold', noise=7, mix=0.45, bump=0.35, rough=0.3, spec=0.9)
    gold.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0.55
    g = P['gold']
    B.col = g
    B.ell('head', h(0.018, 0, 0.115), (0.118 * q, 0.098 * q, 0.112 * q), k=0.03)
    B.cone('head', h(0.06, 0, 0.07), h(0.1, 0, 0.0), 0.069 * q, 0.04 * q, k=0.03)
    B.path('head', [h(0.127, 0, 0.13), h(0.142, 0, 0.092), h(0.152, 0, 0.066)], [0.011 * q, 0.013 * q, 0.017 * q], k=0.012)
    B.ell('head', h(0.128, 0, 0.03), (0.018 * q, 0.036 * q, 0.012 * q), k=0.008, col=mul(g, 1.25))
    for y in (1, -1):
        B.path('head', [h(0.132, 0.014 * y, 0.142), h(0.118, 0.052 * y, 0.152), h(0.075, 0.086 * y, 0.14)], [0.009 * q, 0.01 * q, 0.006 * q], k=0.008, col=(0.03, 0.028, 0.035))
        B.ell('head', h(0.128, 0.042 * y, 0.108), (0.03 * q, 0.028 * q, 0.012 * q), k=0.006, op='-')
        B.ell('head', h(0.1, 0.075 * y, 0.105), (0.05, 0.022, 0.012), k=0.006, op='paint', col=(0.03, 0.028, 0.035))
    B.ell('head', h(-0.13, 0, 0.1), (0.14, 0.3, 0.3), k=0.004, op='-')
    # 깨져 나간 쪽 (왼뺨과 왼눈)
    rnd = random.Random(5)
    for x, yy, z, rr in ((0.1, 0.075, 0.115, 0.042), (0.1, 0.06, 0.075, 0.038), (0.115, 0.045, 0.04, 0.034), (0.09, 0.09, 0.05, 0.05), (0.1, 0.06, 0.0, 0.03)):
        B.ell('head', h(x, yy, z), (rr * q * 1.3, rr * q, rr * q * rnd.uniform(0.8, 1.1)), rot=(rnd.uniform(-40, 40), 0, 0), k=0.002, op='-')
    for pts in (((0.13, 0.03, 0.14), (0.12, 0.015, 0.172), (0.1, 0.028, 0.2)), ((0.142, 0.016, 0.062), (0.15, -0.012, 0.045), (0.128, -0.045, 0.05))):   # 금
        B.path('head', [h(*p) for p in pts], [0.004, 0.0035, 0.003], k=0.002, op='-')
    B.build('mask', cell=0.0058, mat=gold, ao=(0.014, 0.9), ridge=(0.016, 0.7))
    # 줄무늬 두건
    cl = P_.cloth_mat('nemes')
    B.col = P['nemes']
    B.ell('head', h(-0.012, 0, 0.13), (0.118 * q, 0.118 * q, 0.105 * q), k=0.03)
    for y in (1, -1):
        B.path('head', [h(0.02, 0.095 * y, 0.17), h(0.0, 0.135 * y, 0.08), h(0.012, 0.15 * y, -0.04)], [0.03 * q, 0.036 * q, 0.034 * q], k=0.03)
        B.path('head', [h(0.015, 0.118 * y, -0.03), h(0.05, 0.1 * y, -0.1), h(0.07, 0.092 * y, -0.17)], [0.032 * q, 0.03 * q, 0.026 * q], k=0.02)
        B.ell('head', h(0.0, 0.125 * y, 0.03), (0.04 * q, 0.032 * q, 0.13 * q), rot=(12 * y, 0, 0), k=0.03)
    B.path('head', [h(-0.09, 0, 0.09), h(-0.12, 0, -0.03), h(-0.11, 0, -0.14)], [0.07 * q, 0.07 * q, 0.045 * q], k=0.04)
    B.ell('head', h(0.12, 0, 0.08), (0.085 * q, 0.084 * q, 0.108 * q), k=0.012, op='-')
    lo, hi = np.array(P['nemes']), np.array(P['nemes2'])

    def stripes(v, n, c):
        a = np.arctan2(v[:, 2] - (hz + 0.05), np.abs(v[:, 1]) + 0.02)
        k = (np.sin(np.where(v[:, 2] > hz + 0.06, a * 24, v[:, 2] * 210)) > 0.1)[:, None]
        lum = c.sum(1, keepdims=True) / lo.sum()
        return lum * np.where(k, hi, lo)
    B.build('nemes', cell=0.0075, mat=cl, ao=(0.02, 0.85), ridge=(0.02, 0.4), shade=stripes)
    gm, blue = solid('goldm', g, rough=0.32), solid('inlay', P['inlay'], rough=0.35)
    with B.rigid('head'):
        C.chain([h(0.098, 0.055, 0.19), h(0.122, 0, 0.198), h(0.098, -0.055, 0.19)], [0.014, 0.017, 0.014], gm, joints=False)
        C.chain([h(0.125, 0, 0.19), h(0.15, 0, 0.23), h(0.165, 0, 0.225)], [0.017, 0.015, 0.006], gm, joints=False)
        C.limb(h(0.1, -0.006, -0.012), h(0.112, -0.01, -0.12), 0.019 * q, 0.026 * q, gm, sub=0, verts=8)
        e = C.eye(h(0.1, 0.042, 0.1), 0.0165 * q, P['eye'], 1.6)
        e.scale = (0.7, 1.1, 0.8)
        e = C.eye(h(0.11, -0.042, 0.108), 0.0125 * q, P['eye'], 0.8)
        e.scale = (0.6, 1.4, 0.6)
    A3.collar(B, gm, blue)
    # 허리 두르개와 앞자락
    P_.skirt(B, [(bz + 0.0, 0.12, 0.145, 0), (bz - 0.1, 0.135, 0.165, 0), (bz - 0.34, 0.15, 0.185, 0.0)], P['kilt'], P_.cloth_mat(), folds=11, depth=0.07, jag=0.09, seed=7, dirt=P['dirt'])
    with B.rigid('pelvis'):
        for z in (bz + 0.012, bz - 0.034):
            C.chain([(0.13 * math.cos(i / 16 * W2), 0.158 * math.sin(i / 16 * W2), z) for i in range(17)], [0.018] * 17, gm, joints=False)
        NM.rags([(bz - 0.03, 0.15, 0.17, 0.0), (bz - 0.4, 0.18, 0.21, 0.0)], blue, folds=3, depth=0.02, jag=0.05, seed=2, arc=(-0.3, 0.3), thick=0.012)
    # 풀려서 끌리는 붕대
    band = solid('band', mul(f, 0.9), noise_scale=16)
    rnd = random.Random(6)

    def strip(bone, a, L, sway, w=0.02):
        a, vs, n = V(a), [], 9
        for i in range(n + 1):
            t = i / n
            c = a + V((sway[0] * t + 0.025 * math.sin(t * 7), sway[1] * t + 0.025 * math.cos(t * 6), -L * t))
            s = V((math.cos(t * 2.4), math.sin(t * 2.4), 0)) * w * (1 - 0.3 * t)
            vs += [c - s, c + s]
        with B.rigid(bone):
            o = NM.mesh('strip', vs, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(n)], band, smooth=False)
            o.modifiers.new('S', 'SOLIDIFY').thickness = 0.006
    for i, (y, L) in enumerate(((0.12, 0.62), (-0.1, 0.54), (0.03, 0.44))):
        strip('chest', (-0.1, y, nz - 0.06 - 0.03 * i), L, (-0.15, y * 0.7), 0.024)
    nail, held = solid('nail', (0.14, 0.1, 0.06)), {}
    for s in 'LR':
        g = K.fist(B, s, f if s == 'L' else sk, wrap, size=FIST)
        held[s] = g
        K.toes(B, s, nail, claw=0.025)
        w = V(B.rest['hang' + s][0])
        strip('hang' + s, w, 0.52, (0.0, 0.02), 0.021)
        strip('hang' + s, w + V((-0.03, 0.02, 0.02)), 0.34, (-0.04, -0.03), 0.018)
    # 가슴에 엇갈려 쥔 왕의 물건: 갈고리 지팡이(왼손)와 도리깨(오른손)
    def rod(g, x0, x1, r=0.0165):
        n = 11
        for i in range(n):
            a, b = (g + V((x0 + (x1 - x0) * k / n, 0, 0)) for k in (i, i + 1))
            C.limb(a, b, r * (1.12 if i % 2 else 1), r * (1.12 if i % 2 else 1), gm if i % 2 == 0 else blue, sub=0, verts=10)
        C.ball(g + V((x0, 0, 0)), r * 1.5, gm, sub=1)
    with B.rigid('handL'):
        g = held['L']
        rod(g, -0.17, 0.27)
        hook = [(0.27, 0.0), (0.35, 0.005), (0.41, 0.045), (0.415, 0.1), (0.37, 0.135), (0.32, 0.115), (0.315, 0.085)]
        C.chain([g + V((x, 0, z)) for x, z in hook], [0.0185, 0.019, 0.019, 0.0185, 0.017, 0.015, 0.012], gm, joints=False)
    with B.rigid('handR'):
        rod(held['R'], -0.17, FLAIL)
        C.ball(held['R'] + V((FLAIL + 0.01, 0, 0)), 0.026, gm, sub=1)
    c = V(B.rest['flail'][0])
    with B.rigid('flail'):
        for k in range(3):
            y = (k - 1) * 0.036
            for i in range(9):
                p = c + V((0.012 * (k - 1), y * min(1, i / 2), -0.018 - i * 0.026))
                C.limb(p, p - V((0, 0, 0.021)), 0.0105 + 0.0006 * i, 0.0125 + 0.0006 * i, blue if i % 3 == 1 else gm, sub=0, verts=8)
            p = c + V((0.012 * (k - 1), y, -0.018 - 9 * 0.026))
            C.limb(p, p - V((0, 0, 0.045)), 0.012, 0.024, gm, sub=0, verts=8)
    # 팔 장식
    for s in 'LR':
        for bn, k, rr in (('uarm' + s, 0.55, 0.054), ('farm' + s, 0.78, 0.041)):
            a, b = (V(x) for x in J[bn])
            d = (b - a).normalized()
            with B.rigid(bn):
                for j, m, th in ((-0.016, gm, 0.0085), (0.0, blue, 0.01), (0.016, gm, 0.0085)):
                    bpy.ops.mesh.primitive_torus_add(major_radius=rr, minor_radius=th, major_segments=24, minor_segments=6, location=a.lerp(b, k) + d * j)
                    o = bpy.context.object
                    o.data.materials.append(m)
                    o.rotation_mode = 'QUATERNION'
                    o.rotation_quaternion = V((0, 0, 1)).rotation_difference(d)
    return B


FIST, FLAIL = 1.2, 0.27


def king_bones(r):
    w, t = V(r['handR'][0]), V(r['handR'][1])
    c = w + (t - w).normalized() * 0.06 * FIST + V((FLAIL + 0.012, 0, 0))
    return {**hang_bones(r), 'flail': (c, c - V((0, 0, 0.1)))}


def king_hang(B, M, act, t):
    """붕대와 함께 도리깨 끈도 늘 아래로, 휘두를 때는 앞으로"""
    M = hang(B, M, act, t)
    c = B.rest['flail'][0]
    sw = {'walk': 8 * math.sin(W2 * t + 1), 'a1': K.keys([(0, (0,)), (0.42, (50,)), (0.6, (30,)), (0.76, (-66,)), (0.88, (-30,)), (1, (0,))], t)[0], 'death': 40 * t}.get(act, 0)
    M['flail'] = Matrix.Translation(M['handR'] @ V(c)) @ K.rot('Y', sw) @ Matrix.Translation(-V(c))
    return M


def with_bones(fn, add):
    """사람 뼈대에 매다는 뼈를 더해 만든다"""
    def make(P):
        old = K.human_rest

        def rest(**kw):
            r = old(**kw)
            r.update(add(r))
            return r
        K.human_rest = rest
        try:
            return fn(P)
        finally:
            K.human_rest = old
    return make


def hang_bones(r):
    return {'hang' + s: (V(r['farm' + s][1]) + V((0, 0, 0.03)), V(r['farm' + s][1]) - V((0, 0, 0.1))) for s in 'LR'}


def hang(B, M, act, t):
    """손목의 붕대는 늘 아래로 늘어진다. 후려칠 때(a1)는 앞으로 날아간다"""
    for s, y in (('L', 1), ('R', -1)):
        c = B.rest['hang' + s][0]
        sw = 9 * math.sin(W2 * t + y) if act == 'walk' else 0
        k = 1.0
        if act == 'a1':
            sw, k = K.keys([(0, (0, 1.0)), (0.42, (40, 1.1)), (0.6, (10, 1.2)), (0.76, (-78, 1.9)), (0.88, (-60, 1.6)), (1, (0, 1.0))], t)
        elif act == 'death':
            sw, k = 60 * t, 1 - 0.3 * t
        M['hang' + s] = Matrix.Translation(M['farm' + s] @ c) @ K.rot('Y', sw) @ Matrix.Diagonal((1, 1, k, 1)) @ Matrix.Translation(-c)
    return M


MB = dict(root=(0, 0, -0.015), pelvis=(1, 0, 0), belly=(3, 0, 0), chest=(6, 0, 0), neck=(2, 0, 0), head=(-8, 6, 0),
          hands={'L': (0.165, -0.05, 1.03), 'R': (0.195, 0.045, 0.95)}, elbows={'L': (0.05, 0.35, -1), 'R': (0.05, -0.35, -1)}, wrist={'L': (0, 0, 0), 'R': (0, 0, 0)}, aim={'L': (0.1, -0.52, 0.86), 'R': (0.1, 0.52, 0.86)},
          feet={'L': (0.09, 0.105, 0.073), 'R': (-0.09, -0.105, 0.073)})
mummy_pose = biped(MB, [   # 붕대 후려치기
    (0.42, dict(root=(-0.08, 0, 0.0), pelvis=(-2, -14, 0), belly=(-4, -8, 0), chest=(-4, -20, 0), head=(2, 34, 0), hands={'L': (0.3, 0.2, 1.06), 'R': (-0.1, -0.42, 1.3)}, elbows={'L': (-0.4, 1, -0.4), 'R': (0, -1, 0)}, aim={'L': (0.3, 0.1, 1), 'R': (-0.5, -0.2, 0.85)})),
    (0.6, dict(root=(0.0, 0, -0.02), pelvis=(4, 0, 0), belly=(4, 0, 0), chest=(6, 0, 0), head=(-10, 4, 0), hands={'L': (0.26, 0.3, 0.96), 'R': (0.36, -0.36, 1.3)}, aim={'L': (0.3, 0.1, 1), 'R': (0.5, -0.15, 0.85)})),
    (0.76, dict(root=(0.08, 0, -0.07), pelvis=(10, 12, 0), belly=(10, 6, 0), chest=(14, 18, 0), head=(-24, -22, 0), hands={'L': (0.06, 0.36, 0.86), 'R': (0.6, -0.06, 0.98)}, elbows={'L': (-1, 0.7, 0), 'R': (0, -1, -0.1)}, aim={'L': (0.35, 0.2, 0.9), 'R': (0.95, 0.12, 0.1)}, feet={'L': (0.24, 0.105, 0.073), 'R': (-0.16, -0.105, 0.073)})),
    (0.88, dict(root=(0.08, 0, -0.07), pelvis=(10, 12, 0), belly=(10, 6, 0), chest=(14, 16, 0), head=(-24, -20, 0), hands={'L': (0.06, 0.36, 0.84), 'R': (0.58, -0.04, 0.9)}, elbows={'L': (-1, 0.7, 0), 'R': (0, -1, -0.1)}, aim={'L': (0.35, 0.2, 0.9), 'R': (0.95, 0.14, -0.05)}, feet={'L': (0.24, 0.105, 0.073), 'R': (-0.16, -0.105, 0.073)})),
], stride=0.14, lift=0.05, duty=0.66, width=0.105, arms=(0.0, 0.0), bob=0.012, twist=4, nod=4, extra=king_hang)


# ───────────── 거대 스카라브 ─────────────
def legs(B, mat, joint, r):
    """마디지고 가시 돋은 다리: 불룩한 넓적다리, 톱니 정강이, 갈고리 발톱"""
    for i in range(3):
        for s, y in (('L', 1), ('R', -1)):
            a, k = (V(x) for x in B.rest[f'l{i}{s}a'])
            f = V(B.rest[f'l{i}{s}b'][1])
            m = k.lerp(f, 0.62)
            with B.rigid(f'l{i}{s}a'):
                C.limb(a, a.lerp(k, 0.5), r * 0.95, r * 1.45, mat, sub=0, verts=9)
                C.limb(a.lerp(k, 0.5), k, r * 1.45, r * 0.85, mat, sub=0, verts=9)
                C.ball(k, r * 1.12, joint, sub=1)
                for j in range(3):
                    c = a.lerp(k, 0.5 + 0.17 * j) + V((0, 0, r * 0.9))
                    C.limb(c, c + V((0.012, 0.02 * y, 0.045 - 0.007 * j)), r * 0.36, 0.001, joint, sub=0, verts=4)
            with B.rigid(f'l{i}{s}b'):
                C.limb(k, k.lerp(m, 0.75), r * 0.8, r * 1.0, mat, sub=0, verts=9)
                C.limb(k.lerp(m, 0.75), m, r * 1.0, r * 0.62, mat, sub=0, verts=9)
                for j in range(4):   # 정강이 톱니
                    c = k.lerp(m, 0.3 + 0.2 * j)
                    d = V((0.4 * (1 if i < 2 else -1), y, 0.45)).normalized()
                    C.limb(c + d * r * 0.5, c + d * (r * 0.8 + 0.042) - V((0, 0, 0.02)), r * 0.4, 0.001, joint, sub=0, verts=5)
                p = m
                for j in range(3):   # 발목 마디
                    q = m.lerp(f, (j + 1) / 3)
                    C.limb(p, p.lerp(q, 0.9), r * (0.42 - 0.06 * j), r * (0.52 - 0.08 * j), mat, sub=0, verts=7)
                    p = q
                for u in (0.5, -0.5):   # 갈고리 발톱
                    d = V((f.x - k.x, (f.y - k.y), 0)).normalized()
                    n = V((-d.y, d.x, 0))
                    C.chain([f + V((0, 0, 0.012)), f + d * 0.032 + n * u * 0.03 + V((0, 0, 0.01)), f + d * 0.055 + n * u * 0.045 - V((0, 0, 0.008))], [r * 0.3, r * 0.22, 0.001], joint, joints=False)


def scarab(P):
    """늙은 장수풍뎅이: 모래에 닳고 이 빠진 등딱지, 앞으로 길게 뻗은 위아래 뿔"""
    B = K.Body(P_.bug_rest(z=0.23, L=0.38, wide=0.4, xs=(0.15, 0.0, -0.17)))
    sh = K.flesh_mat('shell', noise=11, mix=0.55, bump=0.8, rough=0.46, spec=0.4)
    f, g = P['shell'], P['edge']
    B.col = f
    B.ell('body', (-0.07, 0, 0.23), (0.27, 0.22, 0.1), k=0.03, col=P['belly'])
    B.ell('body', (0.13, 0, 0.3), (0.15, 0.2, 0.13), k=0.03)                      # 가슴판
    B.ell('body', (0.05, 0, 0.32), (0.035, 0.205, 0.125), k=0.015, col=mul(f, 0.6))
    B.ell('body', (0.22, 0, 0.32), (0.07, 0.11, 0.09), k=0.04)
    for y in (1, -1):
        B.cone('body', (0.17, 0.12 * y, 0.38), (0.25, 0.165 * y, 0.44), 0.036, 0.008, k=0.025, col=g)
    B.path('body', [(0.1, 0, 0.38), (0.17, 0, 0.47), (0.27, 0, 0.5)], [0.06, 0.036, 0.007], k=0.03, col=P['horn'])   # 등의 짧은 뿔
    B.path('body', [(0.1, 0.2, 0.27), (0.2, 0.165, 0.29), (0.26, 0.09, 0.31), (0.27, 0, 0.33), (0.26, -0.09, 0.31), (0.2, -0.165, 0.29), (0.1, -0.2, 0.27)], [0.018] * 7, k=0.008, col=g)   # 가슴판 테두리
    o = B.build('bug', cell=0.0092, mat=sh, ao=(0.024, 0.9), ridge=(0.024, 0.75))
    stain(o, P['sand'], lambda p: 0.28 * np.clip((p[:, 2] - 0.2) / 0.12, 0, 1) * (p[:, 0] < 0.3), seed=4, f=11)
    B.col = f
    B.ell('head', (0.27, 0, 0.24), (0.09, 0.115, 0.065), k=0.02)
    B.path('head', [(0.29, 0, 0.27), (0.4, 0, 0.33), (0.48, 0, 0.45), (0.52, 0, 0.59), (0.53, 0, 0.68)], [0.056, 0.042, 0.034, 0.03, 0.03], k=0.025, col=P['horn'])   # 머리 뿔
    for y in (1, -1):   # 사슴벌레처럼 갈라진 끝
        B.path('head', [(0.53, 0.0, 0.67), (0.54, 0.08 * y, 0.74), (0.55, 0.15 * y, 0.83)], [0.03, 0.024, 0.004], k=0.014, col=P['horn'])
        B.cone('head', (0.54, 0.075 * y, 0.735), (0.55, 0.045 * y, 0.84), 0.021, 0.003, k=0.01, col=P['horn'])
    for i in range(5):
        B.cone('head', (0.3, (i - 2) * 0.042, 0.215), (0.375 - 0.014 * abs(i - 2), (i - 2) * 0.056, 0.195), 0.024, 0.009, k=0.012, col=mul(f, 1.5))
    B.build('head', cell=0.0085, mat=sh, ao=(0.022, 0.85), ridge=(0.022, 0.7))
    lines = lambda v, n, c: c * (1 - 0.5 * np.clip(np.cos(np.arctan2(v[:, 1], v[:, 2] - 0.12) * 26) * 3 - 1.6, 0, 1) * (v[:, 2] > 0.26))[:, None]  # noqa: E731
    for s, y in (('L', 1), ('R', -1)):  # 등딱지 두 짝 (세로 골)
        n = 'shell' + s
        B.ell(n, (-0.14, 0.065 * y, 0.3), (0.255, 0.155, 0.155), k=0.02, col=f)
        for i in range(4):
            B.path(n, [(0.05, (0.028 + i * 0.04) * y, 0.43 - i * 0.02), (-0.14, (0.034 + i * 0.047) * y, 0.458 - i * 0.03), (-0.35, (0.022 + i * 0.028) * y, 0.35 - i * 0.02)], [0.012, 0.018, 0.009], k=0.005, col=mul(f, 1.5))
        B.ell(n, (-0.12, -0.1 * y, 0.31), (0.36, 0.1, 0.26), k=0.006, op='-')
        for x, yy, z, rr in ((-0.33, 0.14, 0.26, 0.045), (-0.14, 0.215, 0.24, 0.04), (-0.02, 0.2, 0.25, 0.026)) if y < 0 else ((-0.24, 0.19, 0.24, 0.045), (-0.39, 0.05, 0.27, 0.035)):   # 이 빠진 가장자리
            B.ell(n, (x, yy * y, z), (rr, rr, rr), k=0.008, op='-')
        B.path(n, [(-0.04, 0.05 * y, 0.452), (-0.1, 0.09 * y, 0.44), (-0.13, 0.08 * y, 0.452), (-0.2, 0.12 * y, 0.41)], [0.006, 0.007, 0.006, 0.003], k=0.004, op='-')   # 금
        o = B.build(n, cell=0.0088, mat=sh, ao=(0.02, 1.0), ridge=(0.02, 0.95), shade=lines)
        stain(o, P['sand'], lambda p: 0.3 * np.clip((p[:, 2] - 0.24) / 0.14, 0, 1), seed=6 + y, f=11)
    leg = solid('leg', P['leg'], noise_scale=18, noise_mix=0.7, dark=0.4, rough=0.5, bump=0.9)
    legs(B, leg, solid('legb', mul(P['leg'], 1.9), noise_scale=18, noise_mix=0.7, dark=0.4, rough=0.45, bump=0.9), 0.032)
    # 등딱지에 새긴 옛 해 무늬 (금이 군데군데 벗겨짐)
    inlay = solid('inlay', P['gold'], noise_scale=16, noise_mix=0.7, dark=0.3, rough=0.3)
    for s, y in (('L', 1), ('R', -1)):
        def on(x, w):   # 등딱지 겉면의 자리
            q = max(0.0, 1 - ((x + 0.14) / 0.255) ** 2 - ((w - 0.065) / 0.155) ** 2)
            return V((x, w * y, 0.3 + 0.155 * math.sqrt(q) + 0.0035))
        rnd = random.Random(5 + y)
        with B.rigid('shell' + s):
            for rr, th in ((0.052, 0.0088), (0.08, 0.006)):
                C.chain([on(-0.13 + rr * math.cos(a), 0.014 + rr * math.sin(a)) for a in [i / 24 * math.pi for i in range(25)]], [th] * 25, inlay, joints=False)
            for k in range(5):   # 햇살
                a = (k + 0.5) / 5 * math.pi
                C.chain([on(-0.13 + r_ * math.cos(a), 0.014 + r_ * math.sin(a)) for r_ in (0.095, 0.12, 0.135 + 0.02 * rnd.random())], [0.008, 0.006, 0.002], inlay, joints=False)
            for x0, w in ((-0.31, 0.03), (-0.29, 0.085)):   # 뒤쪽 글자 같은 획
                C.chain([on(x0, w), on(x0 + 0.035, w + 0.012), on(x0 + 0.02, w + 0.03)], [0.006, 0.006, 0.004], inlay, joints=False)
    with B.rigid('head'):
        for y in (1, -1):
            C.chain([(0.33, 0.055 * y, 0.205), (0.4, 0.09 * y, 0.185), (0.45, 0.05 * y, 0.175)], [0.02, 0.016, 0.002], leg, joints=False)
            C.eye((0.31, 0.083 * y, 0.262), 0.019, P['eye'], 1.4)
    return B


# ───────────── 모래 마녀 ─────────────
def cloak(P):
    return solid('cloak', mul(P['veil'], 1.5), noise_scale=9, noise_mix=0.5, rough=0.9)


def sandwitch(P):
    """얼굴을 가린 사막의 여자: 두건과 얼굴 가리개, 늘어진 넓은 소매, 허리 아래는 돌아가는 모래 회오리"""
    r = K.human_rest(sh=0.15, hip=0.08, arm=1.06, torso=1.0, leg=1.0, neck=0.1, spread=0.11)
    for i, (z0, z1) in enumerate(((0.66, 0.46), (0.46, 0.26), (0.26, 0.08), (0.08, 0.0))):
        r[f'w{i}'] = ((0, 0, z0), (0, 0, z1))
    B = K.Body(r)
    cl = P_.cloth_mat()
    skin = K.flesh_mat('skin', noise=9, mix=0.4, bump=0.4, rough=0.5)
    f, sk = P['cloth'], P['flesh']
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    P_.robe_top(B, f, cl, bulk=0.92, trim=P['trim'], sleeve=0.08)
    # 모래 회오리
    sand = K.flesh_mat('sand', noise=14, mix=0.5, bump=1.4, rough=1.0, spec=0.0)
    prof = [(0.74, 0.11), (0.62, 0.15), (0.54, 0.2), (0.44, 0.225), (0.33, 0.185), (0.2, 0.125), (0.09, 0.085), (0.04, 0.1), (0.012, 0.19)]

    def rad(z):
        for (z0, r0), (z1, r1) in zip(prof, prof[1:]):
            if z >= z1:
                k = (z0 - z) / (z0 - z1)
                return r0 * (1 - k) + r1 * k
        return prof[-1][1]
    off = lambda z: V((-0.035 * math.sin((0.72 - z) * 7), 0.03 * math.sin((0.72 - z) * 9), 0)) * min(1, (0.72 - z) * 4)  # noqa: E731
    bone = lambda z: 'w0' if z > 0.46 else 'w1' if z > 0.26 else 'w2' if z > 0.08 else 'w3'  # noqa: E731
    B.col = mul(P['sand'], 0.62)
    N = 15
    for i in range(N):
        z = 0.7 - i / (N - 1) * 0.68
        B.ell(bone(z), off(z) + V((0, 0, z)), (rad(z) * 0.8, rad(z) * 0.8, 0.045), k=0.03)
    for j in range(6):   # 나선으로 감기는 모래 줄기
        pts, rs = [], []
        for i in range(19):
            z = 0.585 - i / 18 * 0.57
            a = j / 6 * W2 + (0.7 - z) * 9.5
            pts.append((z, off(z) + V((math.cos(a) * rad(z) * 0.97, math.sin(a) * rad(z) * 0.97, z))))
            rs.append((0.03 if j % 2 else 0.021) * (0.55 + 0.45 * math.sin(i / 18 * math.pi)))
        for i in range(18):
            B.cone(bone(pts[i][0]), pts[i][1], pts[i + 1][1], rs[i], rs[i + 1], k=0.009, col=P['sand'] if j % 2 else mul(P['sand'], 1.25))
    B.build('swirl', cell=0.0108, mat=sand, ao=(0.03, 0.95), ridge=(0.028, 0.5))
    grain = solid('grain', P['sand'], noise_scale=30, rough=1.0)
    rnd = random.Random(3)
    for i in range(20):   # 튀는 모래알
        z = rnd.uniform(0.01, 0.62)
        a, k = rnd.uniform(0, W2), rnd.uniform(1.12, 1.34)
        with B.rigid(bone(z)):
            C.ball(off(z) + V((math.cos(a) * rad(z) * k, math.sin(a) * rad(z) * k, z)), rnd.uniform(0.006, 0.015), grain, sub=0)
    # 허리끈과 흩날리는 자락
    P_.skirt(B, [(bz + 0.02, 0.112, 0.13, 0), (pz - 0.03, 0.16, 0.185, 0), (0.56, 0.235, 0.255, -0.01)], f, cl, folds=7, depth=0.14, jag=0.12, seed=13, legs=0.15, dirt=P['sand'])
    sash, gm = solid('sash', P['trim'], noise_scale=14), solid('gold', P['gold'], rough=0.35)
    with B.rigid('pelvis'):
        C.chain([(0.116 * math.cos(i / 16 * W2), 0.134 * math.sin(i / 16 * W2), bz + 0.022) for i in range(17)], [0.0135] * 17, sash, joints=False)
        NM.rags([(bz + 0.01, 0.14, 0.15, 0.0), (bz - 0.2, 0.2, 0.215, 0.0)], sash, folds=3, depth=0.05, jag=0.1, seed=4, arc=(-0.75, -0.25), thick=0.01)
    # 머리: 터번과 얼굴 가리개
    q = 1.15
    h = lambda x, y, u: V((0.03 + x * q, y * q, hz + u * q))  # noqa: E731
    B.col = sk
    B.cone('neck', (0, 0, nz - 0.02), (0.02, 0, hz + 0.05), 0.044, 0.042, k=0.03)
    B.ell('head', h(0.01, 0, 0.105), (0.096 * q, 0.08 * q, 0.1 * q), k=0.03)
    B.ell('head', h(0.095, 0, 0.09), (0.014, 0.014, 0.022), k=0.014)
    for y in (1, -1):
        B.ell('head', h(0.098, 0.036 * y, 0.108), (0.028, 0.026, 0.014), k=0.01, op='-')
        B.ell('head', h(0.09, 0.045 * y, 0.105), (0.05, 0.036, 0.022), k=0.012, op='paint', col=(0.03, 0.02, 0.018))
    B.build('head', cell=0.007, mat=skin, ao=(0.018, 0.8), ridge=(0.02, 0.35))
    B.col = P['veil']
    B.ell('head', h(-0.015, 0, 0.165), (0.108 * q, 0.1 * q, 0.092 * q), k=0.03)
    for i, (rr, z, a, w) in enumerate(((0.114, 0.148, 0.25, 0.024), (0.112, 0.172, -0.3, 0.025), (0.1, 0.2, 0.22, 0.026), (0.075, 0.228, -0.2, 0.026), (0.036, 0.247, 0.1, 0.026))):   # 감아 올린 주름
        B.path('head', [h(-0.018 + rr * math.cos(u), rr * 0.95 * math.sin(u), z + 0.09 * a * math.sin(u + 0.6)) for u in [k / 12 * W2 for k in range(13)]], [w * q] * 13, k=0.007, col=mul(P['veil'], 1.0 + 0.3 * (i % 2)))
    B.path('head', [h(0.05, -0.085, 0.17), h(0.02, -0.13, 0.08), h(0.0, -0.14, -0.04), h(0.01, -0.12, -0.14)], [0.03, 0.032, 0.026, 0.006], k=0.012, col=mul(P['veil'], 1.3))
    B.path('head', [h(-0.07, 0, 0.12), h(-0.1, 0, 0.0), h(-0.12, 0, -0.14), h(-0.15, 0, -0.27)], [0.075 * q, 0.075 * q, 0.06 * q, 0.02], k=0.04)
    B.cone('neck', (-0.01, 0, hz + 0.02), (0.0, 0, nz - 0.02), 0.075, 0.105, k=0.05)
    B.ell('head', h(0.115, 0, 0.105), (0.06, 0.075, 0.026), k=0.008, op='-')
    B.build('turban', cell=0.0082, mat=cl, ao=(0.02, 0.9), ridge=(0.02, 0.5))
    with B.rigid('head'):
        vl = solid('faceveil', P['trim'], noise_scale=9, rough=0.9)
        NM.rags([(hz + 0.085 * q, 0.115, 0.1, 0.028), (hz + 0.0, 0.13, 0.112, 0.024), (hz - 0.12, 0.125, 0.12, 0.03)], vl, folds=5, depth=0.06, jag=0.06, seed=6, arc=(-1.25, 1.25), thick=0.008)
        for i in range(7):
            a = -0.9 + i * 0.3
            C.ball(h(0.0 + 0.115 * math.cos(a), 0.108 * math.sin(a), 0.142), 0.0125, gm, scale=(0.6, 1, 1), sub=0)
        for y in (1, -1):
            e = C.eye(h(0.088, 0.036 * y, 0.107), 0.0135 * q, P['eye'], 1.5)
            e.scale = (0.7, 1.35, 0.62)
    nail = solid('nail', P['gold'], rough=0.4)
    for s in 'LR':
        K.hand(B, s, sk, skin, nail, size=1.12, claw=0.06, curl=0.35, spread=0.4)
        a, b = (V(x) for x in J['farm' + s])
        d = (b - a).normalized()
        with B.rigid('farm' + s):   # 팔찌
            for k, rr in ((1.0, 0.033), (1.07, 0.031)):
                bpy.ops.mesh.primitive_torus_add(major_radius=rr, minor_radius=0.0075, major_segments=20, minor_segments=6, location=a.lerp(b, k))
                o = bpy.context.object
                o.data.materials.append(gm)
                o.rotation_mode = 'QUATERNION'
                o.rotation_quaternion = V((0, 0, 1)).rotation_difference(d)
    # 목걸이 두 줄과 허리의 금화 사슬
    turq = solid('turq', (0.04, 0.22, 0.22), rough=0.25)
    with B.rigid('chest'):
        for w, drop, m in ((0.1, 0.06, 7), (0.13, 0.13, 9)):
            pts = [V((0.105 + 0.022 * math.cos(a), w * math.sin(a), nz - 0.03 - drop * math.cos(a))) for a in [(i / 12 - 0.5) * 2.7 for i in range(13)]]
            C.chain(pts, [0.0065] * 13, gm, joints=False)
            for i in range(m):
                p = pts[1 + round(i * 10 / (m - 1))] - V((-0.006, 0, 0.018))
                C.ball(p, 0.0135, gm if i % 2 else turq, scale=(0.55, 1, 1.25), sub=1)
    with B.rigid('pelvis'):
        for i in range(15):
            a = -1.7 + i * 0.243
            p = V((0.142 * math.cos(a), 0.162 * math.sin(a), bz - 0.022 - 0.02 * abs(math.sin(i * 1.57))))
            C.ball(p, 0.0185, gm, scale=(0.45 + 0.4 * abs(math.sin(a)), 0.45 + 0.4 * abs(math.cos(a)), 1), sub=1)
    with B.rigid('head'):
        C.ball(h(0.118, 0, 0.158), 0.02, turq, scale=(0.6, 1, 1.35), sub=1)
        C.ball(h(0.112, 0, 0.158), 0.027, gm, scale=(0.4, 1, 1.3), sub=1)
    # 어깨에서 등 뒤로 늘어져 나부끼는 찢어진 천 (곧고 끝이 넓은 갈색 띠는 멀리서 총처럼 보였음 → 짙은 천, 아래로, 끝은 뾰족하게)
    for (x0, y0, z0), (dx, dy, dz), w, m, ph in (((-0.07, -0.1, nz - 0.03), (-0.24, -0.27, -0.66), 0.07, cloak(P), 0.4), ((-0.08, 0.1, nz - 0.03), (-0.24, 0.27, -0.62), 0.066, cloak(P), 1.4), ((-0.1, -0.05, nz - 0.03), (-0.36, -0.08, -0.72), 0.08, cloak(P), 2.4)):
        n, vs = 16, []
        side = V((-dy, dx, 0)).normalized()
        for i in range(n + 1):
            t = i / n
            c = V((x0 + dx * t, y0 + dy * t, z0 + dz * t - 0.16 * t * (1 - t) + 0.03 * math.sin(t * 7 + ph) * t)) + side * 0.075 * math.sin(t * 7 + ph) * t
            u = (side * math.cos(t * 2.2 + ph) + V((0, 0, 1)) * math.sin(t * 2.2 + ph)) * w * (0.75 + 0.9 * t - 1.62 * t ** 3 + (0.1 if i % 3 == 1 else 0) * t)
            vs += [c - u, c + u]
        with B.rigid('chest'):
            o = NM.mesh('ribbon', vs, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(n)], m)
            o.modifiers.new('S', 'SOLIDIFY').thickness = 0.008
    # 회오리에 휘말려 도는 뼈와 깨진 항아리
    bn, pot = solid('oldbone', (0.5, 0.42, 0.28), noise_scale=12, noise_mix=0.6), solid('pot', (0.3, 0.12, 0.05), noise_scale=12, noise_mix=0.5)
    for i, (z, a, k) in enumerate(((0.47, -0.55, 1.12), (0.3, -1.35, 1.2), (0.36, 0.35, 1.2), (0.17, -0.2, 1.4), (0.44, 2.6, 1.15), (0.22, 2.0, 1.3))):
        with B.rigid(bone(z)):
            p = off(z) + V((math.cos(a) * rad(z) * k, math.sin(a) * rad(z) * k, z))
            t = V((-math.sin(a), math.cos(a), 0.45 * (-1) ** i)).normalized()
            if i % 2 == 0:   # 뼈
                C.limb(p - t * 0.065, p + t * 0.065, 0.012, 0.012, bn, sub=0, verts=7)
                for e in (1, -1):
                    for u in (0.011, -0.011):
                        C.ball(p + t * 0.068 * e + V((0, 0, u)), 0.0165, bn, sub=0)
            else:            # 항아리 조각
                n = V((math.cos(a), math.sin(a), 0.1))
                w = n.cross(t).normalized()
                NM.mesh('sherd', [p - t * 0.06 - w * 0.03, p + t * 0.02 - w * 0.055, p + t * 0.065 + w * 0.01, p + t * 0.01 + w * 0.05 + n * 0.012, p - t * 0.05 + w * 0.035], [(0, 1, 2, 3, 4)], pot, smooth=False).modifiers.new('S', 'SOLIDIFY').thickness = 0.014
    return B


def swirl(B, M, act, t):
    """회오리: 마디마다 어긋나게 비틀리며 흔들린다 (굵고 가는 줄기 세 쌍이라 1/3 바퀴면 이어짐)"""
    P0 = M['pelvis']
    base = P0 @ V((0, 0, 0.66))
    ph = W2 * t if act in ('walk', 'idle') else W2 * t * 2
    down = K.keys([(0, (0.0,)), (1, (1.0,))], t)[0] if act == 'death' else 0
    for i, k in enumerate((0.85, 0.5, 0.2, 0.0)):
        c = B.rest[f'w{i}'][0]
        lean = V((base.x * k + 0.02 * math.sin(ph - i), base.y * k + 0.02 * math.cos(ph - i), (base.z - 0.66) * k * (1 if i < 3 else 0)))
        w = 1 + 0.05 * math.sin(ph - i * 1.3) + down * (0.8 if i > 1 else 0.3)
        M[f'w{i}'] = Matrix.Translation(lean) @ Matrix.Diagonal((w, w, 1 - 0.75 * down, 1)) @ Matrix.Rotation(-t * W2 / 3 * (1 if act in ('walk', 'idle') else 2), 4, 'Z')
    return M


SB = dict(root=(-0.01, 0, 0.0), pelvis=(6, 0, 0), belly=(4, 0, 0), chest=(6, 0, 0), neck=(2, 0, 0), head=(-12, 6, 0),
          hands={'L': (0.17, 0.27, 0.72), 'R': (0.23, -0.27, 0.74)}, elbows={'L': (-1, 0.4, 0), 'R': (-1, -0.4, 0)}, wrist={'L': (-24, 0, 0), 'R': (-24, 0, 0)},
          feet={'L': (0.0, 0.08, 0.07), 'R': (0.0, -0.08, 0.07)})
sand_atk = [
    (0.42, dict(root=(-0.07, 0, 0.05), pelvis=(-2, 0, 0), belly=(-6, 0, 0), chest=(-10, 0, 0), head=(4, 0, 0), hands={'L': (0.2, 0.42, 1.24), 'R': (0.16, -0.42, 1.22)}, elbows={'L': (-0.3, 1, -0.4), 'R': (-0.3, -1, -0.4)}, wrist={'L': (-50, 0, 0), 'R': (-50, 0, 0)})),
    (0.6, dict(root=(-0.06, 0, 0.06), pelvis=(-2, 0, 0), belly=(-6, 0, 0), chest=(-10, 0, 0), head=(4, 0, 0), hands={'L': (0.22, 0.4, 1.28), 'R': (0.18, -0.4, 1.26)}, elbows={'L': (-0.3, 1, -0.4), 'R': (-0.3, -1, -0.4)}, wrist={'L': (-50, 0, 0), 'R': (-50, 0, 0)})),
    (0.76, dict(root=(0.05, 0, -0.02), pelvis=(14, 0, 0), belly=(10, 0, 0), chest=(14, 0, 0), head=(-28, 0, 0), hands={'L': (0.5, 0.3, 1.02), 'R': (0.52, -0.28, 0.94)}, elbows={'L': (-0.4, 0.5, -1), 'R': (-0.4, -0.5, -1)}, wrist={'L': (-50, 0, 0), 'R': (-50, 0, 0)})),
    (0.88, dict(root=(0.05, 0, -0.02), pelvis=(14, 0, 0), belly=(10, 0, 0), chest=(14, 0, 0), head=(-28, 0, 0), hands={'L': (0.48, 0.32, 0.98), 'R': (0.5, -0.3, 0.9)}, elbows={'L': (-0.4, 0.5, -1), 'R': (-0.4, -0.5, -1)}, wrist={'L': (-50, 0, 0), 'R': (-50, 0, 0)})),
]
sand_pose = biped(SB, sand_atk, hover=0.05, extra=swirl)


E_YEL, E_ORG, E_RED = A1.E_YEL, A1.E_ORG, A1.E_RED
MOBS = {
    'mummy_sub': D(make=with_bones(mummy, king_bones), pose=mummy_pose, tall=126, frame=(300, 260, 80), anims=ANIMS,
                   pal=D(wrap=(0.4, 0.31, 0.185), flesh=(0.12, 0.07, 0.04), dirt=(0.13, 0.085, 0.045), gold=(0.62, 0.38, 0.08), nemes=(0.5, 0.31, 0.08), nemes2=(0.045, 0.075, 0.14), inlay=(0.05, 0.09, 0.17), kilt=(0.38, 0.31, 0.2), eye=E_ORG)),
    'scarab_sub': D(make=scarab, pose=P_.bug_pose(stride=0.12, lift=0.07), tall=78, face=math.radians(-14), frame=(320, 230, 80), anims=ANIMS,
                    pal=D(shell=(0.15, 0.085, 0.04), edge=(0.2, 0.13, 0.07), sand=(0.33, 0.24, 0.13), belly=(0.12, 0.07, 0.03), leg=(0.07, 0.045, 0.028), horn=(0.17, 0.1, 0.055), gold=(0.5, 0.31, 0.07), eye=E_RED)),
    'sandwitch_sub': D(make=sandwitch, pose=sand_pose, tall=118, frame=(300, 260, 80), anims=ANIMS,
                       pal=D(cloth=(0.045, 0.052, 0.085), trim=(0.24, 0.1, 0.045), veil=(0.05, 0.06, 0.105), flesh=(0.26, 0.15, 0.09), sand=(0.42, 0.29, 0.15), gold=(0.55, 0.34, 0.08), eye=E_YEL)),
}
