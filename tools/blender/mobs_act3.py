# 3장 저주받은 사막: 미라, 스카라브, 자칼 사제, 자칼 전사, 사막 골렘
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


# ───────────── 미라 ─────────────
def mummy(P):
    """마른 몸에 감긴 누런 붕대, 풀려 늘어진 끈, 반쯤 드러난 얼굴"""
    B = K.Body(K.human_rest(sh=0.165, arm=1.08, torso=0.98, neck=0.09, spread=0.1))
    wrap = K.flesh_mat('wrap', noise=12, mix=0.45, bump=0.8, rough=0.95, spec=0.05)
    f, sk = P['wrap'], P['flesh']
    K.anatomy(B, f, bulk=0.95, gaunt=0.5, shin_col=mul(f, 0.85))
    J = B.rest
    nz, hz, bz, cz = (J[k][0].z for k in ('neck', 'head', 'belly', 'chest'))
    B.cone('neck', (0, 0, nz - 0.02), (0.02, 0, hz + 0.05), 0.052, 0.048, k=0.03, col=f)
    B.ell('head', (0.045, 0, hz + 0.115), (0.112, 0.09, 0.105), k=0.03, col=f)
    B.cone('head', (0.07, 0, hz + 0.09), (0.105, 0, hz + 0.03), 0.066, 0.047, k=0.03, col=f)
    for y in (1, -1):
        B.cone('head', (0.14, 0.012 * y, hz + 0.128), (0.105, 0.07 * y, hz + 0.15), 0.017, 0.016, k=0.012, col=f)
        B.ell('head', (0.145, 0.038 * y, hz + 0.1), (0.036, 0.028, 0.02), k=0.01, op='-')
    B.ell('head', (0.155, 0, hz + 0.024), (0.05, 0.034, 0.02), k=0.01, op='-')
    # 붕대가 벗겨진 자리: 말라붙은 살
    for bn, c, r in (('chest', (0.09, 0.07, cz + 0.1), (0.05, 0.06, 0.09)), ('head', (0.12, -0.04, hz + 0.06), (0.06, 0.05, 0.06)), ('thighL', (0.05, 0.1, 0.5), (0.06, 0.05, 0.08)), ('farmR', tuple(J['farmR'][0].lerp(J['farmR'][1], 0.55)), (0.05, 0.05, 0.05))):
        B.ell(bn, c, r, k=0.02, col=sk, op='paint')
    B.build('body', cell=0.0092, mat=wrap, ao=(0.025, 0.8), ridge=(0.025, 0.5), shade=A1.bandage(0.034, 0.36))
    dark = style.material('mouth', (0.03, 0.015, 0.008), noise_mix=0.1)
    with B.rigid('head'):
        C.ball((0.115, 0, hz + 0.024), 0.036, dark, sub=0)
        for i in range(5):
            C.limb((0.148, (i - 2) * 0.012, hz + 0.044), (0.15, (i - 2) * 0.012, hz + 0.022), 0.006, 0.002, solid('tooth', (0.45, 0.37, 0.2)), sub=0, verts=4)
        for y in (1, -1):
            e = C.eye((0.137, 0.038 * y, hz + 0.1), 0.0145, P['eye'], 1.6)
            e.scale = (0.7, 1.15, 0.75)
    # 풀린 끈
    band = P_.cloth_mat('bandskin')
    rnd = random.Random(6)

    def strip(bone, a, L, sway, w=0.017):
        a = V(a)
        vs, fs, n = [], [], 7
        for i in range(n + 1):
            t = i / n
            c = a + V((sway[0] * t + 0.02 * math.sin(t * 7), sway[1] * t + 0.02 * math.cos(t * 6), -L * t))
            s = V((math.cos(t * 2.4), math.sin(t * 2.4), 0)) * w * (1 - 0.3 * t)
            vs += [c - s, c + s]
        fs = [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(n)]
        with B.rigid(bone):
            o = NM.mesh('strip', vs, fs, solid('band', f, noise_scale=16), smooth=False)
            o.modifiers.new('S', 'SOLIDIFY').thickness = 0.006
    for s, y in (('L', 1), ('R', -1)):
        w = J['farm' + s][1]
        strip('farm' + s, w + V((0, 0.02 * y, 0.05)), 0.34, (-0.05, 0.03 * y))
        strip('farm' + s, w.lerp(J['farm' + s][0], 0.6) + V((-0.02, 0.02 * y, 0)), 0.24, (-0.07, 0.05 * y))
    strip('chest', (-0.09, 0.08, nz - 0.03), 0.42, (-0.12, 0.05), 0.02)
    strip('chest', (-0.09, -0.06, nz - 0.08), 0.3, (-0.14, -0.05), 0.02)
    strip('head', (-0.05, 0.03, hz + 0.1), 0.3, (-0.09, 0.05), 0.016)
    P_.skirt(B, [(bz + 0.0, 0.1, 0.13, 0), (bz - 0.06, 0.115, 0.145, 0), (bz - 0.2, 0.125, 0.155, 0.01)], mul(f, 0.7), P_.cloth_mat(), folds=6, jag=0.24, seed=8)
    with B.rigid('chest'):  # 빛바랜 금 목걸이
        gold = solid('gold', (0.42, 0.26, 0.06), rough=0.4)
        for i in range(11):
            a = -1.25 + i / 10 * 2.5
            C.ball((0.03 + 0.085 * math.cos(a), 0.125 * math.sin(a), nz - 0.055 - 0.03 * math.cos(a)), 0.018, gold, scale=(0.8, 1, 1.4), sub=0)
    nail = solid('nail', (0.14, 0.1, 0.06))
    for s in 'LR':
        K.hand(B, s, f if s == 'L' else sk, wrap, nail, size=1.15, claw=0.05, curl=0.5)
        K.toes(B, s, nail, claw=0.025)
    return B


mummy_pose = biped(dict(root=(-0.02, 0, -0.04), pelvis=(4, 0, 0), belly=(6, 0, 0), chest=(8, 0, 0), head=(-8, 6, 10), jaw=0,
                        hands={'L': (0.46, 0.18, 0.92), 'R': (0.36, -0.2, 0.76)}, elbows={'L': (-0.2, 1, -0.5), 'R': (-0.3, -1, -0.4)}, wrist={'L': (-24, 0, 0), 'R': (-16, 0, 0)}), [
    (0.42, dict(root=(-0.07, 0, 0.0), pelvis=(-4, -8, 0), belly=(-6, 0, 0), chest=(-8, -8, 0), head=(6, 10, 6), hands={'L': (0.26, 0.34, 1.3), 'R': (0.2, -0.36, 1.34)}, elbows={'L': (0, 1, 0), 'R': (0, -1, 0)}, wrist={'L': (-40, 0, 0), 'R': (-40, 0, 0)})),
    (0.74, dict(root=(0.1, 0, -0.08), pelvis=(12, 8, 0), belly=(14, 0, 0), chest=(16, 8, 0), head=(-28, -8, 4), hands={'L': (0.6, 0.12, 0.72), 'R': (0.62, -0.12, 0.66)}, feet={'L': (0.24, 0.11, 0.07), 'R': (-0.2, -0.11, 0.07)})),
    (0.86, dict(root=(0.1, 0, -0.08), pelvis=(12, 8, 0), belly=(14, 0, 0), chest=(16, 8, 0), head=(-28, -8, 4), hands={'L': (0.58, 0.12, 0.62), 'R': (0.6, -0.12, 0.56)}, feet={'L': (0.24, 0.11, 0.07), 'R': (-0.2, -0.11, 0.07)})),
], stride=0.15, lift=0.05, duty=0.66, arms=(0.03, 0.04), twist=9, nod=12)


# ───────────── 스카라브 ─────────────
def scarab(P):
    """딱정벌레: 금빛이 도는 검은 등딱지, 갈고리 뿔, 톱니 다리"""
    B = K.Body(P_.bug_rest(z=0.2, L=0.36, wide=0.34, xs=(0.13, 0.0, -0.15)))
    sh = K.flesh_mat('shell', noise=8, mix=0.4, bump=0.35, rough=0.22, spec=0.8)
    f, g = P['shell'], P['gold']
    B.col = f
    B.ell('body', (-0.06, 0, 0.2), (0.24, 0.19, 0.085), k=0.03, col=P['belly'])
    B.ell('body', (0.13, 0, 0.245), (0.11, 0.165, 0.09), k=0.02)  # 가슴판
    B.ell('body', (0.19, 0, 0.25), (0.04, 0.14, 0.06), k=0.02, col=g)
    B.ell('head', (0.245, 0, 0.22), (0.075, 0.1, 0.05), k=0.02)
    for i in range(5):
        B.cone('head', (0.27, (i - 2) * 0.036, 0.205), (0.345 - 0.012 * abs(i - 2), (i - 2) * 0.048, 0.19), 0.02, 0.007, k=0.012, col=mul(f, 1.6))
    B.build('bug', cell=0.0088, mat=sh, ao=(0.022, 0.8), ridge=(0.022, 0.7))
    for s, y in (('L', 1), ('R', -1)):  # 등딱지 두 짝
        n = 'shell' + s
        B.ell(n, (-0.11, 0.055 * y, 0.255), (0.215, 0.13, 0.115), k=0.02, col=f)
        for i in range(3):
            B.path(n, [(0.06, (0.03 + i * 0.045) * y, 0.35 - i * 0.022), (-0.12, (0.035 + i * 0.05) * y, 0.368 - i * 0.03), (-0.29, (0.025 + i * 0.03) * y, 0.3 - i * 0.02)], [0.009, 0.012, 0.006], k=0.01, col=g)
        B.ell(n, (-0.1, -0.1 * y, 0.26), (0.3, 0.1, 0.2), k=0.006, op='-')
        B.build(n, cell=0.0088, mat=sh, ao=(0.02, 0.8), ridge=(0.022, 0.7))
    leg = solid('leg', P['leg'], rough=0.35)
    P_.bug_legs(B, leg, r=0.024, hook=leg)
    with B.rigid('head'):
        hm = solid('horn', P['horn'], rough=0.35)
        C.chain([(0.24, 0, 0.255), (0.3, 0, 0.36), (0.37, 0, 0.43), (0.46, 0, 0.44)], [0.03, 0.025, 0.017, 0.003], hm, joints=False)
        for y in (1, -1):
            C.chain([(0.3, 0.05 * y, 0.195), (0.38, 0.085 * y, 0.18), (0.43, 0.05 * y, 0.17)], [0.018, 0.015, 0.002], hm, joints=False)
            C.eye((0.275, 0.07 * y, 0.243), 0.017, P['eye'], 1.6)
    with B.rigid('body'):
        C.ball((0.13, 0, 0.335), 0.036, style.material('eyegem', (0.5, 0.06, 0.03), rough=0.2), scale=(1, 1, 0.5), sub=1)
    return B


# ───────────── 자칼 머리 ─────────────
def jackal_head(B, f, skin, P, gold=True):
    J = B.rest
    nz, hz = J['neck'][0].z, J['head'][0].z
    q = 1.1
    h = lambda x, y, z: (0.03 + x * q, y * q, hz + z * q)  # noqa: E731
    lt = mul(f, 1.6)
    B.col = f
    B.cone('neck', (-0.01, 0, nz - 0.03), (0.02, 0, hz + 0.06), 0.066, 0.056, k=0.03)
    B.ell('head', h(0.0, 0, 0.105), (0.1, 0.078, 0.078), k=0.03)
    B.cone('head', h(0.06, 0, 0.095), h(0.235, 0, 0.055), 0.052, 0.025, k=0.03)
    B.cone('head', h(0.06, 0, 0.125), h(0.21, 0, 0.082), 0.024, 0.016, k=0.02, col=lt)
    for y in (1, -1):
        B.cone('head', h(0.09, 0.022 * y, 0.128), h(0.03, 0.058 * y, 0.15), 0.017, 0.016, k=0.012)
        B.path('head', [h(-0.02, 0.05 * y, 0.15), h(-0.035, 0.078 * y, 0.26), h(-0.03, 0.085 * y, 0.36)], [0.037, 0.032, 0.004], k=0.015)
        B.ell('head', h(0.0, 0.082 * y, 0.255), (0.018, 0.018, 0.07), rot=(-8 * y, 0, 0), k=0.008, op='-')
        B.ell('head', h(0.088, 0.045 * y, 0.112), (0.03, 0.015, 0.012), rot=(0, 14, 0), k=0.007, op='-')
    B.ell('head', h(0.18, 0, 0.032), (0.09, 0.03, 0.008), rot=(0, 12, 0), k=0.005, op='-')
    B.build('head', cell=0.0068, mat=skin, ao=(0.018, 0.85), ridge=(0.02, 0.6))
    B.path('jaw', [h(0.05, 0, 0.03), h(0.13, 0, 0.018), h(0.21, 0, 0.018)], [0.036, 0.024, 0.014], k=0.02, col=f)
    B.build('jaw', cell=0.0068, mat=skin, ao=(0.014, 0.6))
    tooth = solid('tooth', (0.6, 0.52, 0.36))
    with B.rigid('head'):
        C.ball(h(0.258, 0, 0.062), 0.017, style.material('nose', (0.01, 0.008, 0.008), rough=0.3), sub=0)
        for y in (1, -1):
            e = C.eye(h(0.086, 0.044 * y, 0.112), 0.0125 * q, P['eye'], 1.6)
            e.scale = (1.2, 0.8, 0.7)
            for x, L in ((0.225, 0.034), (0.19, 0.018), (0.16, 0.018)):
                C.limb(h(x, 0.017 * y, 0.042), h(x, 0.017 * y, 0.042 - L), 0.0065, 0.001, tooth, sub=0, verts=4)
        if gold:
            gm = solid('gold', P['gold'], rough=0.35)
            for y in (1, -1):
                C.limb(h(-0.04, 0.085 * y, 0.2), h(-0.02, 0.092 * y, 0.2), 0.036, 0.036, gm, sub=0, verts=10)


def collar(B, gm, blue, r=(0.1, 0.165), z=None):
    """넓은 목걸이판"""
    nz = B.rest['neck'][0].z if z is None else z
    with B.rigid('chest'):
        for k, (rx, ry, dz, m) in enumerate(((0.085, 0.12, 0.0, gm), (0.112, 0.155, -0.03, blue), (0.136, 0.187, -0.065, gm))):
            NM.rags([(nz + dz + 0.018, rx, ry, -0.005), (nz + dz - 0.022, rx + 0.02, ry + 0.024, 0.0)], m, folds=14, depth=0.02, jag=0.012, seed=k, thick=0.012)


# ───────────── 자칼 사제 ─────────────
def jackal_priest(P):
    B = K.Body(K.human_rest(sh=0.155, hip=0.08, arm=0.98, torso=1.0, neck=0.11, spread=0.1))
    cl, skin = P_.cloth_mat(), K.flesh_mat('skin', noise=11, mix=0.4, bump=0.4, rough=0.5)
    gm, blue = solid('gold', P['gold'], rough=0.35), solid('inlay', P['inlay'], rough=0.4)
    f = P['cloth']
    J = B.rest
    pz, bz, cz, nz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck'))
    P_.robe_top(B, f, cl, bulk=0.94, trim=P['trim'], sleeve=0.074)
    P_.skirt(B, [(bz + 0.0, 0.115, 0.135, 0), (pz - 0.08, 0.125, 0.155, 0), (0.3, 0.15, 0.18, 0.0), (0.1, 0.175, 0.205, -0.005)], f, cl, folds=10, jag=0.05, seed=5, depth=0.09, dirt=P['trim'])
    jackal_head(B, P['fur'], skin, P)
    collar(B, gm, blue)
    with B.rigid('head'):  # 머리 뒤로 늘어진 두건
        hz = J['head'][0].z
        NM.rags([(hz + 0.17, 0.07, 0.085, -0.03), (hz + 0.06, 0.1, 0.125, -0.03), (hz - 0.12, 0.11, 0.15, -0.03)], blue, folds=9, depth=0.05, jag=0.03, seed=3, arc=(1.3, 4.98), thick=0.012)
    with B.rigid('pelvis'):
        for z, r in ((bz + 0.015, 1.0), (bz - 0.03, 1.03)):
            C.chain([(0.118 * r * math.cos(i / 16 * W2), 0.14 * r * math.sin(i / 16 * W2), z) for i in range(17)], [0.015] * 17, gm, joints=False)
        NM.rags([(bz - 0.02, 0.135, 0.15, 0.0), (bz - 0.3, 0.165, 0.19, 0.0)], blue, folds=3, depth=0.02, jag=0.05, seed=2, arc=(-0.34, 0.34), thick=0.012)
    K.hand(B, 'L', P['fur'], skin, gm, size=1.08, claw=0.035, curl=0.4)
    g = K.fist(B, 'R', P['fur'], skin, size=1.05)
    with B.rigid('handR'):  # 태양 지팡이
        e = P_.staff(gm, g, up=0.6, down=0.62, r=0.014, knots=False)
        C.eye(e + V((0.1, 0, 0)), 0.06, P['sun'], 0.9)
        for y in (1, -1):
            C.chain([e, e + V((0.03, 0.08 * y, 0)), e + V((0.12, 0.105 * y, 0)), e + V((0.21, 0.075 * y, 0))], [0.02, 0.019, 0.015, 0.003], gm, joints=False)
        C.ball(e, 0.026, gm, sub=1)
        for k in (-0.1, -0.2):
            C.limb(e + V((k, 0, 0)), e + V((k + 0.02, 0, 0)), 0.021, 0.021, blue, sub=0)
    return B


# ───────────── 자칼 전사 ─────────────
def khopesh(iron, gm, g, L=0.5):
    """낫처럼 굽은 칼"""
    C.limb(g + V((-0.07, 0, 0)), g + V((0.06, 0, 0)), 0.015, 0.015, gm, sub=0)
    C.ball(g + V((-0.08, 0, 0)), 0.021, gm, sub=1)
    pts = [(0.06, 0.0), (0.16, 0.0), (0.24, 0.03), (0.32, 0.06), (0.4, 0.05), (0.47, 0.0), (0.51, -0.07)]
    vs, fs = [], []
    for i, (x, z) in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(len(pts) - 1, i + 1)]
        d = V((b[0] - a[0], 0, b[1] - a[1])).normalized()
        n = V((-d.z, 0, d.x))
        w = (0.016, 0.018, 0.03, 0.042, 0.044, 0.034, 0.004)[i]
        c = g + V((x, 0, -z)) * (L / 0.5)
        n = V((n.x, 0, -n.z))
        vs += [c + n * w * 0.7, c + V((0, 0.008, 0)), c - n * w * 1.2, c - V((0, 0.008, 0))]
    for i in range(len(pts) - 1):
        for k in range(4):
            a, b = i * 4 + k, i * 4 + (k + 1) % 4
            fs.append((a, b, b + 4, a + 4))
    NM.mesh('blade', vs, fs, iron, smooth=False)


def jackal_warrior(P):
    B = K.Body(K.human_rest(sh=0.175, hip=0.085, arm=1.02, torso=1.0, neck=0.09, spread=0.11))
    skin = K.flesh_mat('skin', noise=11, mix=0.4, bump=0.45, rough=0.5)
    cl = P_.cloth_mat()
    gm, iron, lea = solid('gold', P['gold'], rough=0.35), NM.rusty('bronze', P['blade']), solid('leather', P['leather'], noise_scale=9, bump=0.7)
    f = P['fur']
    J = B.rest
    pz, bz, cz, nz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck'))
    K.anatomy(B, f, bulk=1.12)
    B.build('body', cell=0.0105, mat=skin, ao=(0.03, 0.85), ridge=(0.03, 0.75))
    jackal_head(B, f, skin, P)
    collar(B, gm, solid('inlay', P['inlay'], rough=0.4))
    P_.skirt(B, [(bz + 0.0, 0.11, 0.14, 0), (bz - 0.08, 0.125, 0.155, 0), (bz - 0.26, 0.135, 0.17, 0.0)], P['cloth'], cl, folds=10, jag=0.05, seed=7, depth=0.08, dirt=P['trim'])
    with B.rigid('pelvis'):
        for z in (bz + 0.01, bz - 0.03):
            C.chain([(0.118 * math.cos(i / 16 * W2), 0.148 * math.sin(i / 16 * W2), z) for i in range(17)], [0.017] * 17, gm, joints=False)
        NM.rags([(bz - 0.03, 0.14, 0.16, 0.0), (bz - 0.32, 0.155, 0.17, 0.01)], solid('inlay2', P['inlay'], rough=0.5), folds=3, depth=0.02, jag=0.06, seed=2, arc=(-0.4, 0.4), thick=0.012)
    for s, y in (('L', 1), ('R', -1)):
        a = J['uarm' + s][0]
        with B.rigid('uarm' + s):  # 어깨판
            for i, (rr, dz) in enumerate(((0.088, 0.02), (0.08, -0.035))):
                bpy.ops.mesh.primitive_uv_sphere_add(radius=rr, location=a + V((0, 0.014 * y, dz)), segments=18, ring_count=9)
                o = bpy.context.object
                o.scale = (1, 0.95, 0.6)
                o.data.materials.append(gm)
        for n, k0, k1, rr in (('farm', 0.35, 0.9, 0.042), ('shin', 0.2, 0.85, 0.05)):
            p, q = J[n + s]
            with B.rigid(n + s):
                C.limb(p.lerp(q, k0), p.lerp(q, k1), rr * 1.08, rr * 0.86, lea if n == 'farm' else gm, sub=0, verts=12)
        g = K.fist(B, s, f, skin, size=1.12)
        with B.rigid('hand' + s):
            khopesh(iron, gm, g, 0.56)
        K.toes(B, s, solid('nail', (0.03, 0.025, 0.02)), claw=0.03)
    P_.skirt(B, [(nz - 0.03, 0.1, 0.17, -0.03), (cz, 0.17, 0.19, -0.04), (pz - 0.1, 0.21, 0.2, -0.06)], P['cloth'], cl, folds=6, jag=0.2, seed=11, arc=(2.1, 4.2), legs=0.3, dirt=P['trim'])
    return B


JW = dict(root=(-0.02, 0, -0.07), pelvis=(8, -10, 0), belly=(6, 0, 0), chest=(10, -6, 0), head=(-22, 14, 0),
          hands={'L': (0.36, 0.26, 0.78), 'R': (0.14, -0.38, 0.76)}, elbows={'L': (-0.6, 1, -0.3), 'R': (-0.7, -1, 0)}, wrist={'L': (-14, 20, 0), 'R': (-20, -10, 0)}, feet={'L': (0.16, 0.13, 0.07), 'R': (-0.18, -0.13, 0.07)})
jw_pose = biped(JW, [
    (0.42, dict(root=(-0.08, 0, -0.04), pelvis=(-2, -20, 0), belly=(-2, -8, 0), chest=(-4, -22, 0), head=(-4, 44, 0), hands={'L': (0.4, 0.2, 1.02), 'R': (-0.12, -0.44, 1.32)}, elbows={'L': (-0.4, 1, -0.2), 'R': (-0.2, -1, -0.2)}, wrist={'L': (-20, 0, 0), 'R': (-60, 0, 0)})),
    (0.6, dict(root=(0.02, 0, -0.06), pelvis=(6, 4, 0), belly=(6, 4, 0), chest=(8, 6, 0), head=(-20, -4, 0), hands={'L': (0.16, 0.44, 0.96), 'R': (0.5, -0.3, 1.16)}, elbows={'L': (-0.8, 0.8, 0), 'R': (-0.2, -1, -0.1)}, wrist={'L': (-20, 0, 0), 'R': (10, 0, 0)})),
    (0.74, dict(root=(0.12, 0, -0.12), pelvis=(14, 16, 0), belly=(12, 8, 0), chest=(16, 20, 0), head=(-30, -30, 0), hands={'L': (-0.02, 0.46, 1.0), 'R': (0.6, 0.0, 0.62)}, elbows={'L': (-1, 0.6, 0.1), 'R': (0, -1, 0.3)}, wrist={'L': (-50, 0, 0), 'R': (60, 0, 0)}, feet={'L': (0.3, 0.13, 0.07), 'R': (-0.26, -0.13, 0.07)})),
    (0.88, dict(root=(0.12, 0, -0.12), pelvis=(14, 0, 0), belly=(12, 0, 0), chest=(14, -10, 0), head=(-28, 10, 0), hands={'L': (0.56, 0.08, 0.7), 'R': (0.24, -0.36, 0.6)}, elbows={'L': (0, 1, 0.3), 'R': (-0.6, -1, 0.2)}, wrist={'L': (50, 0, 0), 'R': (30, 0, 0)}, feet={'L': (0.3, 0.13, 0.07), 'R': (-0.26, -0.13, 0.07)})),
], stride=0.21, lift=0.1, duty=0.56, arms=(0.14, 0.14), twist=10)


# ───────────── 사막 골렘 ─────────────
def rock(B, bone, c, r, mat, seed, squash=(1, 1, 1), cuts=9, rot=0.0):
    """깎아낸 바위: 공을 아무 평면으로 잘라 각지게"""
    rnd = random.Random(seed)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=1, location=(0, 0, 0))
    o = bpy.context.object
    me = o.data
    vs = np.empty(len(me.vertices) * 3, np.float32)
    me.vertices.foreach_get('co', vs)
    vs = vs.reshape(-1, 3)
    for i in range(cuts):
        n = V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        d = rnd.uniform(0.62, 0.86)
        s = vs @ np.array(n)
        vs -= np.maximum(s - d, 0)[:, None] * np.array(n)
    # 거친 돌결 + 깊은 금 몇 줄
    p = vs * r * 26 + np.array([seed * 3.1, seed * 1.7, seed * 2.3])
    g = sum(np.sin(p @ np.array([rnd.uniform(-1, 1) * f for _ in range(3)]) + rnd.uniform(0, 6)) * a for f, a in ((0.7, 1), (1.3, 0.8), (1.6, 0.8), (2.9, 0.5), (3.7, 0.45), (6.1, 0.3), (7.3, 0.3)))
    vs *= (1 + 0.013 * g)[:, None]
    for i in range(2):
        n = V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        s = np.abs(vs @ np.array(n) - rnd.uniform(-0.35, 0.35) + 0.035 * g)
        vs *= (1 - 0.07 * np.clip(1 - s / 0.05, 0, 1))[:, None]
    me.vertices.foreach_set('co', vs.ravel())
    o.scale = (r * squash[0], r * squash[1], r * squash[2])
    o.rotation_euler = (0, rot, rnd.uniform(-0.2, 0.2))
    o.location = c
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = False
    return o


def golem(P):
    """무너진 신전 돌로 된 거인: 돌덩이 사이로 불빛, 왕의 얼굴이 새겨진 머리"""
    B = K.Body(K.human_rest(sh=0.34, hip=0.16, arm=1.2, torso=1.18, leg=0.76, neck=0.02, spread=0.14))
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    st = solid('stone', P['stone'], noise_scale=3.5, noise_mix=0.85, bump=1.3, dark=0.35)
    st2 = solid('stone2', P['stone2'], noise_scale=4, noise_mix=0.85, bump=1.3, dark=0.35)
    gold = solid('gold', P['gold'], rough=0.4)
    glow = C.emission('eyecore', P['core'], 0.85)
    with B.rigid('chest'):
        C.ball((0.02, 0, cz + 0.1), 0.14, glow, sub=1)
        rock(B, 'chest', (0.06, 0.15, cz + 0.16), 0.21, st, 1, (0.95, 0.95, 1.0))
        rock(B, 'chest', (0.06, -0.15, cz + 0.16), 0.21, st, 2, (0.95, 0.95, 1.0))
        rock(B, 'chest', (-0.12, 0, nz - 0.02), 0.25, st2, 3, (0.9, 1.35, 0.8))
        rock(B, 'chest', (0.13, 0, cz - 0.02), 0.12, st2, 4, (0.8, 1.4, 0.7))
        for y in (1, -1):
            C.limb((0.15, 0.06 * y, cz + 0.33), (0.245, 0.1 * y, cz + 0.1), 0.017, 0.017, gold, sub=0, verts=4)
    with B.rigid('belly'):
        C.ball((0, 0, bz + 0.05), 0.13, glow, sub=1)
        rock(B, 'belly', (0.04, 0, bz + 0.02), 0.17, st, 5, (1.0, 1.15, 0.6))
        rock(B, 'belly', (0.0, 0, bz + 0.15), 0.16, st2, 6, (1.0, 1.2, 0.5))
    with B.rigid('pelvis'):
        rock(B, 'pelvis', (0, 0, pz + 0.02), 0.19, st, 7, (0.95, 1.3, 0.75))
        NM.rags([(pz + 0.05, 0.2, 0.26, 0.0), (pz - 0.22, 0.2, 0.26, 0.0)], solid('cloth', P['cloth']), folds=3, depth=0.03, jag=0.14, seed=5, arc=(-0.45, 0.45), thick=0.014)
    with B.rigid('head'):  # 파라오 얼굴 조각
        c = V((0.13, 0, hz + 0.09))
        rock(B, 'head', c, 0.15, st, 8, (0.85, 0.85, 1.05), cuts=7)
        NM.rags([(c.z + 0.12, 0.09, 0.1, c.x - 0.03), (c.z + 0.02, 0.14, 0.17, c.x - 0.05), (c.z - 0.16, 0.15, 0.2, c.x - 0.05)], st2, folds=10, depth=0.05, jag=0.03, seed=3, arc=(0.95, 5.33), thick=0.03)
        C.limb(c + V((0.1, -0.09, 0.085)), c + V((0.1, 0.09, 0.085)), 0.024, 0.024, gold, sub=0, verts=6)
        C.chain([c + V((0.125, 0, 0.1)), c + V((0.16, 0, 0.16)), c + V((0.2, 0, 0.15))], [0.022, 0.018, 0.006], gold, joints=False)
        C.limb(c + V((0.12, 0, 0.05)), c + V((0.145, 0, -0.02)), 0.014, 0.022, st, sub=0, verts=5)
        C.limb(c + V((0.11, 0, -0.1)), c + V((0.14, 0, -0.22)), 0.028, 0.02, gold, sub=0, verts=6)
        C.limb(c + V((0.123, -0.04, -0.055)), c + V((0.123, 0.04, -0.055)), 0.009, 0.009, style.material('cut', (0.03, 0.02, 0.01)), sub=0, verts=4)
        for y in (1, -1):
            e = C.eye(c + V((0.114, 0.05 * y, 0.028)), 0.022, P['eye'], 1.7)
            e.scale = (0.6, 1.25, 0.65)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        c = J['farm' + s][1]
        with B.rigid('uarm' + s):
            rock(B, '', a + V((0, 0.03 * y, 0.03)), 0.17, st2, 10 + y, (1, 1, 0.95))
            rock(B, '', a.lerp(b, 0.75), 0.11, st, 14 + y, (0.95, 0.95, 1.35))
        with B.rigid('farm' + s):
            C.ball(b, 0.07, glow, sub=1)
            rock(B, '', b.lerp(c, 0.5), 0.145, st, 18 + y, (1, 1, 1.3))
            for k in (0.25, 0.8):
                C.limb(b.lerp(c, k), b.lerp(c, k + 0.07), 0.147, 0.147, gold, sub=0, verts=9)
        w, t = J['hand' + s]
        with B.rigid('hand' + s):
            rock(B, '', w.lerp(t, 0.5) + V((0.01, 0, -0.03)), 0.14, st2, 22 + y, (1.05, 0.85, 0.95))
            for i in range(3):
                rock(B, '', w.lerp(t, 1.2) + V(((i - 1) * 0.085, 0, -0.06)), 0.058, st, 30 + i, (0.8, 1.0, 1.3))
        a, b = J['thigh' + s]
        with B.rigid('thigh' + s):
            rock(B, '', a.lerp(b, 0.55), 0.125, st, 40 + y, (1, 1, 1.25))
        a, b = J['shin' + s]
        with B.rigid('shin' + s):
            C.ball(a, 0.058, glow, sub=1)
            rock(B, '', a.lerp(b, 0.6), 0.13, st2, 44 + y, (1.05, 1.05, 1.15))
        a, b = J['foot' + s]
        with B.rigid('foot' + s):
            rock(B, '', V((b.x - 0.04, b.y, 0.055)), 0.14, st, 48 + y, (1.2, 0.95, 0.45))
    return B


GO = dict(root=(-0.04, 0, -0.03), pelvis=(6, 0, 0), belly=(6, 0, 0), chest=(12, 0, 0), neck=(0, 0, 0), head=(-14, 0, 0),
          hands={'L': (0.34, 0.54, 0.4), 'R': (0.3, -0.56, 0.4)}, elbows={'L': (-0.6, 1, 0.2), 'R': (-0.6, -1, 0.2)}, wrist={'L': (0, 0, 0), 'R': (0, 0, 0)}, feet={'L': (0.1, 0.2, 0.053), 'R': (-0.1, -0.2, 0.053)})
golem_pose = biped(GO, [
    (0.42, dict(root=(-0.12, 0, 0.0), pelvis=(-4, -14, 0), belly=(-4, -8, 0), chest=(-6, -18, 0), head=(0, 28, 0), hands={'L': (0.44, 0.4, 0.8), 'R': (-0.16, -0.56, 1.36)}, elbows={'L': (-0.4, 1, 0), 'R': (-0.1, -1, 0)})),
    (0.6, dict(root=(0.0, 0, -0.03), pelvis=(6, 0, 0), belly=(6, 0, 0), chest=(8, 4, 0), head=(-10, 0, 0), hands={'L': (0.3, 0.5, 0.7), 'R': (0.5, -0.44, 1.12)}, elbows={'L': (-0.6, 1, 0), 'R': (0, -1, 0.2)})),
    (0.74, dict(root=(0.12, 0, -0.1), pelvis=(18, 12, 0), belly=(14, 6, 0), chest=(20, 16, 0), head=(-30, -18, 0), hands={'L': (0.06, 0.6, 0.6), 'R': (0.7, -0.14, 0.28)}, elbows={'L': (-1, 0.8, 0.2), 'R': (0, -1, 0.4)}, feet={'L': (0.2, 0.2, 0.053), 'R': (-0.16, -0.2, 0.053)})),
    (0.86, dict(root=(0.12, 0, -0.1), pelvis=(18, 12, 0), belly=(14, 6, 0), chest=(20, 16, 0), head=(-30, -18, 0), hands={'L': (0.06, 0.6, 0.6), 'R': (0.7, -0.14, 0.28)}, elbows={'L': (-1, 0.8, 0.2), 'R': (0, -1, 0.4)}, feet={'L': (0.2, 0.2, 0.053), 'R': (-0.16, -0.2, 0.053)})),
], stride=0.16, lift=0.09, duty=0.64, width=0.19, arms=(0.13, 0.13), twist=8, nod=2, bob=0.02, fall='scatter')


E_YEL, E_ORG, E_RED = A1.E_YEL, A1.E_ORG, A1.E_RED
D = dict
MOBS = {
    'mummy_desert': D(make=mummy, pose=mummy_pose, tall=63, pal=D(wrap=(0.46, 0.35, 0.2), flesh=(0.13, 0.075, 0.04), eye=E_ORG)),
    'scarab_desert': D(make=scarab, pose=P_.bug_pose(stride=0.1, lift=0.06), tall=36, face=math.radians(16), pal=D(shell=(0.05, 0.045, 0.05), gold=(0.55, 0.32, 0.06), belly=(0.12, 0.07, 0.03), leg=(0.09, 0.06, 0.035), horn=(0.16, 0.1, 0.05), eye=E_RED)),
    'jackal_desert': D(make=jackal_priest, pose=A1.flame_pose, tall=70, pal=D(cloth=(0.5, 0.4, 0.26), trim=(0.36, 0.09, 0.05), fur=(0.055, 0.045, 0.045), gold=(0.58, 0.36, 0.08), inlay=(0.36, 0.07, 0.04), sun=(1.0, 0.5, 0.08), eye=E_YEL)),
    'jackalw_desert': D(make=jackal_warrior, pose=jw_pose, tall=68, pal=D(cloth=(0.34, 0.08, 0.045), trim=(0.5, 0.33, 0.1), fur=(0.085, 0.065, 0.055), gold=(0.58, 0.36, 0.08), inlay=(0.4, 0.09, 0.045), blade=(0.48, 0.34, 0.16), leather=(0.16, 0.09, 0.05), eye=E_ORG)),
    'golem_desert': D(make=golem, pose=golem_pose, tall=84, frame=(230, 200, 60), pal=D(stone=(0.36, 0.255, 0.15), stone2=(0.22, 0.155, 0.095), gold=(0.55, 0.34, 0.08), cloth=(0.3, 0.07, 0.04), core=(1.0, 0.32, 0.04), eye=E_YEL)),
}
