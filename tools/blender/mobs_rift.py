# 균열 전용 몹: 찢는 자, 틈새 사냥개, 수정 거수 (뒤틀린 살덩이·눈알 기둥은 mobs_act5.py)
# 셋 다 몸 한가운데에 보랏빛 틈이 벌어져 있다
import math
import random

import bpy
import numpy as np
from mathutils import Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import mobs_act1 as A1
import necro_minions as NM
import style
from mob_parts import biped, mul, solid

V = Vector
VIOLET = (0.36, 0.09, 0.95)


def crystal_mat(name='crystal', col=(0.085, 0.04, 0.15), glow=0.045):
    m = style.material(name, col, noise_scale=5, noise_mix=0.7, rough=0.34, dark=0.25, bump=0.5)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = (*VIOLET, 1)
    b.inputs['Emission Strength'].default_value = glow
    return m


def shard(p, d, L, r, mat, seed=0):
    """각진 수정: 육각 기둥 + 비뚤어진 끝"""
    rnd = random.Random(seed)
    p, d = V(p), V(d).normalized()
    a = d.cross(V((0.3, 0.2, 1)) if abs(d.z) < 0.9 else V((1, 0, 0))).normalized()
    b = d.cross(a)
    vs, fs = [], []
    n = 5
    tw = rnd.uniform(0, 6)
    for t, q in ((-0.08, 0.8), (0.12, 1.0), (0.62, 0.82)):
        for i in range(n):
            w = i / n * P_.W2 + tw
            k = q * r * (0.82 + 0.3 * ((i * 7 + seed) % 3) / 2)
            vs.append(p + d * L * (t + (0.07 * math.cos(w) if t > 0.5 else 0)) + a * math.cos(w) * k + b * math.sin(w) * k)
    vs.append(p + d * L + a * r * rnd.uniform(-0.25, 0.25))
    for j in range(2):
        for i in range(n):
            k = (i + 1) % n
            fs.append((j * n + i, j * n + k, j * n + n + k, j * n + n + i))
    for i in range(n):
        fs.append((2 * n + i, 2 * n + (i + 1) % n, 3 * n))
    return NM.mesh('shard', vs, fs, mat, smooth=False)


def cluster(p, d, L, r, mat, n=4, spread=0.5, seed=1):
    rnd = random.Random(seed)
    p, d = V(p), V(d).normalized()
    shard(p, d, L, r, mat, seed)
    for i in range(n):
        e = V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.6, 1))) * spread
        shard(p + e * r * 1.6, d + e, L * rnd.uniform(0.4, 0.72), r * rnd.uniform(0.5, 0.75), mat, seed + i + 1)


def rent(B, bone, c, h, w, glow=0.8, depth=0.05, lean=0.0):
    """몸에 벌어진 틈: 안은 보랏빛, 가운데는 새까맣다 (살은 이미 파여 있어야 함)"""
    c = V(c)
    m = C.emission('eyerent', VIOLET, glow)
    k = style.material('void', (0.004, 0.0, 0.01), noise_mix=0.1, rough=0.6)
    with B.rigid(bone):
        o = C.ball(c - V((depth, 0, 0)), h, m, scale=(0.3, w / h, 1), sub=1)
        o.rotation_euler = (lean, 0, 0)
        o = C.ball(c - V((depth * 0.62, 0, 0)), h * 0.74, k, scale=(0.3, w / h * 0.5, 1), sub=1)
        o.rotation_euler = (lean, 0, 0)


# ───────────── 찢는 자 ─────────────
def ripper(P):
    """마르고 큰 몸, 손 대신 낫날. 매끈한 머리에 작은 눈이 줄지어 있다"""
    r = K.human_rest(sh=0.19, hip=0.085, arm=1.12, torso=1.04, leg=1.12, neck=0.12, spread=0.12)
    B = K.Body(r)
    skin = K.flesh_mat('skin', noise=8, mix=0.55, bump=0.8, rough=0.45, spec=0.35)
    f, dk = P['flesh'], P['dark']
    K.anatomy(B, f, bulk=1.0, gaunt=0.7, rib=0.0125, bone_col=mul(f, 1.5), shin_col=dk)
    J = B.rest
    bz, cz, nz, hz = (J[k][0].z for k in ('belly', 'chest', 'neck', 'head'))
    mid = V((0.11, 0, cz + 0.05))
    B.cone('neck', (-0.01, 0, nz - 0.03), (0.02, 0, hz + 0.05), 0.05, 0.043, k=0.03)
    for s, y in (('L', 1), ('R', -1)):  # 팔뚝은 껍질로 굵어지며 날이 된다
        a, b = J['farm' + s]
        B.cone('farm' + s, a, b, 0.034, 0.052, k=0.025, col=dk)
        B.ell('hand' + s, b, (0.05, 0.045, 0.06), k=0.03, col=dk)
    B.ell('chest', mid + V((0.035, 0, 0)), (0.075, 0.036, 0.15), k=0.018, op='-')
    B.build('body', cell=0.0105, mat=skin, ao=(0.03, 0.85), ridge=(0.03, 0.65))
    rent(B, 'chest', mid + V((0.03, 0, 0)), 0.135, 0.04, depth=0.05)
    # 머리: 뒤로 길게 뻗은 매끈한 투구 같은 두개골
    q = 1.12
    h = lambda x, y, z: (0.03 + x * q, y * q, hz + z * q)  # noqa: E731
    lt = mul(f, 1.35)
    B.col = f
    B.ell('head', h(0.0, 0, 0.12), (0.115, 0.076, 0.08), rot=(0, 14, 0), k=0.03)
    B.cone('head', h(-0.05, 0, 0.14), h(-0.24, 0, 0.21), 0.07, 0.022, k=0.03, col=dk)
    B.cone('head', h(0.05, 0, 0.09), h(0.125, 0, 0.02), 0.056, 0.026, k=0.03)
    B.path('head', [h(0.125, 0, 0.09), h(0.04, 0, 0.196), h(-0.09, 0, 0.215)], [0.012, 0.018, 0.012], k=0.02, col=lt)
    for y in (1, -1):
        B.path('head', [h(0.13, 0.02 * y, 0.05), h(0.06, 0.072 * y, 0.085), h(-0.05, 0.08 * y, 0.13)], [0.012, 0.017, 0.012], k=0.014, col=lt)
        B.cone('head', h(-0.03, 0.066 * y, 0.12), h(-0.2, 0.12 * y, 0.17), 0.03, 0.004, k=0.02, col=dk)
    B.ell('head', h(0.12, 0, -0.005), (0.07, 0.02, 0.035), k=0.01, op='-')
    B.build('head', cell=0.0062, mat=skin, ao=(0.018, 0.85), ridge=(0.022, 0.6))
    for y in (1, -1):
        B.path('jaw', [h(0.02, 0.05 * y, 0.05), h(0.06, 0.042 * y, -0.02), h(0.13, 0.012 * y, -0.055)], [0.018, 0.018, 0.01], k=0.012, col=dk)
    B.build('jaw', cell=0.0062, mat=skin, ao=(0.015, 0.7))
    tooth = solid('tooth', (0.5, 0.42, 0.34))
    with B.rigid('head'):
        for y in (1, -1):
            for i, (x, yy, z, e) in enumerate(((0.118, 0.032, 0.075, 0.0125), (0.078, 0.062, 0.094, 0.0115), (0.03, 0.079, 0.112, 0.0095))):
                o = C.eye(h(x, yy * y, z), e * q, P['eye'], 1.7)
                o.scale = (0.9, 0.9, 0.7)
            for i in range(3):
                C.limb(h(0.13 - i * 0.022, (0.012 + i * 0.01) * y, 0.018), h(0.136 - i * 0.022, (0.012 + i * 0.01) * y, -0.022), 0.0075, 0.0008, tooth, sub=0, verts=5)
    blade = NM.rusty('blade', P['blade'])
    edge = solid('edge', mul(P['blade'], 1.9), rough=0.35)
    for s, y in (('L', 1), ('R', -1)):
        w, t = J['hand' + s]
        with B.rigid('hand' + s):
            d, fw = V((0.02, 0.0, -1)).normalized(), V((1, 0, 0))
            L, n = 0.74, 9
            vs, fs, ev, ef = [], [], [], []
            for i in range(n + 1):
                k = i / n
                c = w + d * L * (k - 0.1) + fw * (0.3 * k * k - 0.05)
                g = (d + fw * 0.6 * k * L).normalized()
                m = V((g.z, 0, -g.x))  # 날 폭 방향
                if m.x < 0:
                    m = -m
                wd = 0.066 * (1 - k) ** 0.6 + 0.004
                th = 0.02 * (1 - k * 0.8)
                vs += [c - m * wd, c + V((0, th, 0)), c + m * wd * 0.75, c - V((0, th, 0))]
                ev += [c + m * wd * 0.45 + V((0, th * 0.5, 0)), c + m * wd * 1.05, c + m * wd * 0.45 - V((0, th * 0.5, 0))]
            for i in range(n):
                for j in range(4):
                    fs.append((i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j))
                for j in range(2):
                    ef.append((i * 3 + j, i * 3 + j + 1, i * 3 + 3 + j + 1, i * 3 + 3 + j))
            NM.mesh('blade', vs, fs, blade, smooth=False)
            NM.mesh('edge', ev, ef, edge, smooth=False)
        with B.rigid('farm' + s):  # 팔꿈치 가시
            a, b = J['farm' + s]
            C.limb(a, a + V((-0.13, 0.03 * y, 0.07)), 0.024, 0.001, edge, sub=0, verts=5)
    cm = crystal_mat()
    for bn, x, y, z, dd, L in (('chest', -0.1, 0.03, nz - 0.03, (-0.8, 0.2, 0.75), 0.17), ('chest', -0.11, -0.05, nz - 0.12, (-0.9, -0.3, 0.6), 0.14), ('uarmL', -0.0, 0.2, nz - 0.03, (-0.4, 0.7, 0.8), 0.15), ('uarmR', -0.0, -0.2, nz - 0.03, (-0.4, -0.7, 0.8), 0.12)):
        with B.rigid(bn):
            shard((x, y, z), dd, L, 0.024, cm, seed=int(L * 100))
    P_.skirt(B, [(bz + 0.02, 0.1, 0.13, 0.0), (bz - 0.08, 0.112, 0.145, 0), (bz - 0.3, 0.12, 0.15, 0.0)], P['cloth'], P_.cloth_mat(), folds=6, jag=0.5, seed=4)
    bone = solid('bone', (0.2, 0.16, 0.17))
    for s in 'LR':
        K.toes(B, s, bone, size=1.2, claw=0.07)
    return B


RP = dict(root=(-0.05, 0, -0.12), pelvis=(14, 0, 0), belly=(14, 0, 0), chest=(20, 0, 0), neck=(6, 0, 0), head=(-40, 0, 0), jaw=8,
          hands={'L': (0.3, 0.34, 0.92), 'R': (0.24, -0.36, 0.9)}, elbows={'L': (-0.6, 0.9, 0.5), 'R': (-0.6, -0.9, 0.5)}, wrist={'L': (-10, 0, 0), 'R': (-10, 0, 0)},
          feet={'L': (0.14, 0.12, 0.078), 'R': (-0.16, -0.12, 0.078)})
ripper_pose = biped(RP, [
    (0.42, dict(root=(-0.12, 0, -0.06), pelvis=(2, -10, 0), belly=(2, -8, 0), chest=(2, -14, 0), head=(-14, 26, 0), jaw=24, hands={'L': (0.16, 0.44, 1.3), 'R': (0.0, -0.46, 1.42)}, elbows={'L': (-0.6, 1, 0.1), 'R': (-0.6, -1, 0.1)}, wrist={'L': (-70, 0, 0), 'R': (-80, 0, 0)})),
    (0.6, dict(root=(0.0, 0, -0.1), pelvis=(10, 2, 0), belly=(10, 0, 0), chest=(14, 4, 0), head=(-28, 6, 0), jaw=26, hands={'L': (0.4, 0.36, 1.1), 'R': (0.4, -0.38, 1.2)}, elbows={'L': (-0.4, 1, 0.2), 'R': (-0.4, -1, 0.2)}, wrist={'L': (-50, 0, 0), 'R': (-60, 0, 0)})),
    (0.76, dict(root=(0.14, 0, -0.2), pelvis=(24, 10, 0), belly=(18, 8, 0), chest=(24, 14, 0), head=(-52, -18, 0), jaw=18, hands={'L': (0.42, 0.06, 0.62), 'R': (0.6, 0.02, 0.6)}, elbows={'L': (-0.6, 1, 0.5), 'R': (-0.2, -1, 0.5)}, wrist={'L': (-20, 30, 0), 'R': (-14, 30, 0)}, feet={'L': (0.3, 0.13, 0.078), 'R': (-0.24, -0.12, 0.078)})),
    (0.88, dict(root=(0.13, 0, -0.19), pelvis=(24, 10, 0), belly=(18, 8, 0), chest=(24, 14, 0), head=(-52, -18, 0), jaw=14, hands={'L': (0.36, 0.0, 0.56), 'R': (0.54, 0.1, 0.52)}, elbows={'L': (-0.6, 1, 0.5), 'R': (-0.2, -1, 0.5)}, wrist={'L': (0, 30, 0), 'R': (10, 30, 0)}, feet={'L': (0.3, 0.13, 0.078), 'R': (-0.24, -0.12, 0.078)})),
], stride=0.22, lift=0.12, duty=0.56, width=0.1, arms=(0.1, 0.1), twist=9, nod=6, bob=0.026)


# ───────────── 틈새 사냥개 ─────────────
def stalker(P):
    """털 없이 마른 짐승: 앞다리가 길고, 눈이 여섯, 등에 수정 가시"""
    B = K.Body(P_.quad_rest(h=1.16, l=0.98, w=1.0))
    J = B.rest
    skin = K.flesh_mat('hide', noise=9, mix=0.5, bump=0.9, rough=0.4, spec=0.4)
    f, dk, lt = P['flesh'], P['dark'], mul(P['flesh'], 1.55)
    H = 1.16
    B.col = f
    B.ell('chest', (0.13, 0, 0.545 * H), (0.19, 0.115, 0.17), k=0.05)
    B.ell('chest', (0.2, 0, 0.47 * H), (0.1, 0.075, 0.11), k=0.05)
    B.cone('chest', (0.16, -0.07, 0.65 * H), (0.16, 0.07, 0.65 * H), 0.07, 0.07, k=0.05)
    B.cone('belly', (0.02, 0, 0.55 * H), (-0.24, 0, 0.6 * H), 0.092, 0.056, k=0.06)
    B.ell('pelvis', (-0.33, 0, 0.58 * H), (0.11, 0.085, 0.08), k=0.05)
    B.cone('neck', (0.2, 0, 0.62 * H), (0.41, 0, 0.72 * H), 0.105, 0.07, k=0.05)
    B.path('tail1', [(-0.4, 0, 0.61 * H), (-0.57, 0, 0.5 * H)], [0.034, 0.024], k=0.03, col=dk)
    B.path('tail2', [(-0.57, 0, 0.5 * H), (-0.75, 0, 0.4 * H)], [0.024, 0.012], k=0.02, col=dk)
    for i in range(7):  # 갈비
        for y in (1, -1):
            x = 0.2 - i * 0.05
            B.path('chest' if x > 0.02 else 'belly', [(x, 0.075 * y, 0.66 * H), (x - 0.012, 0.118 * y - 0.004 * i * y, 0.55 * H), (x + 0.012, 0.07 * y, 0.43 * H + i * 0.008)], [0.0125] * 3, k=0.011, col=lt)
    for i in range(9):
        x = 0.24 - i * 0.075
        B.ell('chest' if x > 0.02 else 'belly' if x > -0.24 else 'pelvis', (x, 0, (0.715 - 0.012 * abs(i - 2)) * H), (0.022, 0.016, 0.022), k=0.014, col=lt)
    for s, y in (('L', 1), ('R', -1)):
        a, b, c, e = J['fu' + s][0], J['ff' + s][0], J['fp' + s][0], J['fp' + s][1]
        B.ell('fu' + s, a.lerp(b, 0.25) + V((0.0, 0.004 * y, 0.03)), (0.066, 0.044, 0.12), rot=(0, 20, 0), k=0.03)
        B.cone('fu' + s, a, b, 0.056, 0.036, k=0.03)
        B.cone('ff' + s, b, c, 0.034, 0.021, k=0.02)
        B.ell('ff' + s, b, (0.03, 0.028, 0.03), k=0.015, col=lt)
        B.cone('fp' + s, c, V((e.x - 0.01, e.y, 0.034)), 0.021, 0.024, k=0.015, col=dk)
        B.ell('fp' + s, (e.x + 0.02, e.y, 0.024), (0.056, 0.036, 0.024), k=0.015, col=dk)
        a, b, c, e = J['hu' + s][0], J['hs' + s][0], J['hm' + s][0], J['hm' + s][1]
        B.ell('hu' + s, a.lerp(b, 0.3), (0.075, 0.044, 0.12), rot=(0, -28, 0), k=0.03)
        B.cone('hu' + s, a, b, 0.056, 0.038, k=0.03)
        B.cone('hs' + s, b, c, 0.037, 0.019, k=0.02)
        B.cone('hm' + s, c, V((e.x - 0.015, e.y, 0.034)), 0.02, 0.022, k=0.015, col=dk)
        B.ell('hm' + s, (e.x + 0.014, e.y, 0.024), (0.05, 0.033, 0.023), k=0.015, col=dk)
    cut = V((0.1, 0, 0.55 * H))  # 양 옆구리의 틈
    for y in (1, -1):
        B.ell('chest', cut + V((0.0, 0.125 * y, 0.01)), (0.105, 0.05, 0.032), rot=(0, -24, 0), k=0.014, op='-')
    B.build('body', cell=0.0095, mat=skin, ao=(0.03, 0.88), ridge=(0.03, 0.7))
    glow = C.emission('eyerent', VIOLET, 0.8)
    void = style.material('void', (0.004, 0.0, 0.01), noise_mix=0.1, rough=0.6)
    with B.rigid('chest'):
        for y in (1, -1):
            for m, k, d in ((glow, 1.0, 0.0), (void, 0.7, 0.011)):
                o = C.ball(cut + V((0, (0.077 + d) * y, 0.01)), 0.1 * k, m, scale=(1, 0.2, 0.28 * (1 if m is glow else 0.6)), sub=1)
                o.rotation_euler = (0, math.radians(-24), 0)
    # 머리: 좁고 긴 주둥이, 둘로 갈라진 아래턱
    zt = J['head'][0].z - 0.74  # 뼈대가 높아진 만큼
    h = lambda x, y, z: (x * 0.98, y, z + zt)  # noqa: E731
    B.col = f
    B.ell('head', h(0.45, 0, 0.77), (0.085, 0.07, 0.062), k=0.03)
    B.cone('head', h(0.49, 0, 0.758), h(0.69, 0, 0.715), 0.054, 0.027, k=0.03)
    B.path('head', [h(0.7, 0, 0.738), h(0.55, 0, 0.8), h(0.42, 0, 0.838), h(0.33, 0, 0.85)], [0.01, 0.016, 0.02, 0.006], k=0.016, col=lt)
    for y in (1, -1):
        B.path('head', [h(0.68, 0.02 * y, 0.73), h(0.56, 0.055 * y, 0.765), h(0.45, 0.075 * y, 0.79)], [0.009, 0.014, 0.014], k=0.012, col=lt)
        B.cone('head', h(0.42, 0.055 * y, 0.8), h(0.27, 0.105 * y, 0.86), 0.03, 0.004, k=0.016, col=dk)
    B.build('head', cell=0.0062, mat=skin, ao=(0.018, 0.85), ridge=(0.022, 0.6))
    for y in (1, -1):
        B.path('jaw', [h(0.44, 0.035 * y, 0.71), h(0.54, 0.048 * y, 0.675), h(0.67, 0.034 * y, 0.672)], [0.034, 0.024, 0.012], k=0.014, col=dk)
    B.build('jaw', cell=0.0062, mat=skin, ao=(0.014, 0.6))
    tooth = solid('tooth', (0.52, 0.44, 0.36))
    maw = C.emission('eyemaw', VIOLET, 0.7)
    with B.rigid('head'):
        C.ball(h(0.52, 0, 0.705), 0.045, maw, scale=(1.5, 0.6, 0.2), sub=1)
        for y in (1, -1):
            for x, yy, z, e in ((0.6, 0.043, 0.757, 0.012), (0.545, 0.061, 0.778, 0.0125), (0.49, 0.073, 0.797, 0.0105)):
                o = C.eye(h(x, yy * y, z), e, P['eye'], 1.7)
                o.scale = (1.15, 0.8, 0.7)
            for i, (x, L) in enumerate(((0.69, 0.03), (0.665, 0.056), (0.63, 0.03), (0.6, 0.034), (0.57, 0.026))):
                C.limb(h(x, (0.014 + i * 0.006) * y, 0.704), h(x + 0.004, (0.014 + i * 0.006) * y, 0.7 - L), 0.0075, 0.0008, tooth, sub=0, verts=5)
    with B.rigid('jaw'):
        for y in (1, -1):
            for x, L in ((0.665, 0.05), (0.63, 0.026), (0.595, 0.028)):
                C.limb(h(x, 0.036 * y, 0.68), h(x + 0.004, 0.028 * y, 0.684 + L), 0.0075, 0.0008, tooth, sub=0, verts=5)
    cm = crystal_mat()
    for i, (bn, x, L) in enumerate((('neck', 0.33, 0.12), ('chest', 0.22, 0.19), ('chest', 0.13, 0.25), ('chest', 0.05, 0.19), ('belly', -0.05, 0.14), ('belly', -0.15, 0.17), ('pelvis', -0.27, 0.12))):
        with B.rigid(bn):
            y = 0.02 * (1 if i % 2 else -1)
            z = (0.71 if x < 0.3 else 0.74) * H
            shard((x, y, z - 0.02), (-0.55, y * 9, 1), L, 0.024 + L * 0.05, cm, seed=i + 3)
    with B.rigid('tail2'):
        a, b = J['tail2']
        for i in range(3):
            shard(a.lerp(b, 0.45 + i * 0.27), (-0.6, 0.5 * (i - 1), 0.5), 0.1, 0.017, cm, seed=i + 20)
    nail = solid('nail', (0.08, 0.06, 0.09), rough=0.4)
    for s, y in (('L', 1), ('R', -1)):
        for g in ('fp', 'hm'):
            e = J[g + s][1]
            with B.rigid(g + s):
                for i in range(3):
                    C.limb((e.x + 0.05, e.y + (i - 1) * 0.02, 0.022), (e.x + 0.12, e.y + (i - 1) * 0.032, 0.003), 0.012, 0.001, nail, sub=0, verts=5)
    return B


# ───────────── 수정 거수 ─────────────
def hulk(P):
    """작은 머리, 굽은 등에 솟은 수정 숲, 오른팔은 통째로 수정 망치"""
    r = K.human_rest(sh=0.29, hip=0.14, arm=1.22, torso=1.1, leg=0.84, neck=0.0, spread=0.16)
    B = K.Body(r)
    B.lie = 0.2
    skin = K.flesh_mat('skin', noise=6, mix=0.55, bump=1.0, rough=0.6, spec=0.25)
    f, dk, lt = P['flesh'], P['dark'], mul(P['flesh'], 1.4)
    K.anatomy(B, f, bulk=1.75, shin_col=dk)
    J = B.rest
    bz, cz, nz, hz = (J[k][0].z for k in ('belly', 'chest', 'neck', 'head'))
    B.cone('chest', (-0.09, -0.24, nz - 0.0), (-0.09, 0.24, nz - 0.0), 0.14, 0.14, k=0.06, col=dk)
    B.ell('chest', (-0.1, 0, nz + 0.02), (0.17, 0.2, 0.15), k=0.06, col=dk)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['farm' + s]
        B.cone('farm' + s, a, b, 0.09, 0.1, k=0.04, col=dk)
        a, b = J['uarm' + s]
        B.ell('uarm' + s, a + V((0, 0.02 * y, 0.02)), (0.13, 0.12, 0.14), k=0.04)
        t = J['foot' + s][1]
        B.ell('foot' + s, (t.x - 0.05, t.y, 0.05), (0.11, 0.085, 0.055), k=0.03, col=dk)
    mid = V((0.17, 0.0, cz + 0.02))
    B.ell('chest', mid + V((0.05, 0, 0)), (0.12, 0.06, 0.2), rot=(14, 0, 0), k=0.025, op='-')
    B.build('body', cell=0.0142, mat=skin, ao=(0.042, 0.9), ridge=(0.042, 0.7))
    rent(B, 'chest', mid + V((0.045, 0, 0)), 0.18, 0.066, depth=0.075, lean=math.radians(14))
    # 머리
    q = 1.32
    x0 = 0.13
    h = lambda x, y, z: (x0 + x * q, y * q, hz + z * q)  # noqa: E731
    B.col = f
    B.cone('neck', (-0.02, 0, nz), (x0 - 0.02, 0, hz + 0.06), 0.11, 0.09, k=0.04)
    B.ell('head', h(0.0, 0, 0.085), (0.105, 0.09, 0.085), k=0.03)
    B.cone('head', h(0.04, 0, 0.07), h(0.095, 0, 0.03), 0.066, 0.052, k=0.03)
    B.cone('head', h(0.098, -0.05, 0.105), h(0.098, 0.05, 0.105), 0.026, 0.026, k=0.016, col=lt)
    for y in (1, -1):
        B.cone('head', h(0.09, 0.055 * y, 0.04), h(0.0, 0.092 * y, 0.075), 0.022, 0.018, k=0.016, col=lt)
        B.ell('head', h(0.122, 0.036 * y, 0.076), (0.034, 0.024, 0.017), k=0.009, op='-')
    B.ell('head', h(0.13, 0, 0.0), (0.06, 0.05, 0.02), k=0.01, op='-')
    B.build('head', cell=0.0082, mat=skin, ao=(0.022, 0.88), ridge=(0.026, 0.65))
    B.path('jaw', [h(0.0, -0.075, 0.02), h(0.085, -0.066, -0.03), h(0.128, 0, -0.03), h(0.085, 0.066, -0.03), h(0.0, 0.075, 0.02)], [0.03, 0.036, 0.034, 0.036, 0.03], k=0.02, col=f)
    B.build('jaw', cell=0.0082, mat=skin, ao=(0.018, 0.7))
    tooth = solid('tooth', (0.5, 0.42, 0.33))
    dark = style.material('mouth', (0.02, 0.004, 0.02), noise_mix=0.1)
    with B.rigid('head'):
        C.ball(h(0.075, 0, 0.0), 0.05 * q, dark, scale=(1.0, 0.95, 0.5), sub=0)
        for y in (1, -1):
            e = C.eye(h(0.108, 0.037 * y, 0.077), 0.0145 * q, P['eye'], 1.7)
            e.scale = (0.8, 1.1, 0.7)
    with B.rigid('jaw'):
        for y in (1, -1):
            C.limb(h(0.125, 0.034 * y, -0.03), h(0.142, 0.046 * y, 0.05), 0.016 * q, 0.001, tooth, sub=0, verts=6)
            C.limb(h(0.138, 0.012 * y, -0.03), h(0.146, 0.012 * y, 0.012), 0.01 * q, 0.001, tooth, sub=0, verts=5)
    cm = crystal_mat()
    rnd = random.Random(5)
    spots = [(-0.2, 0.0, 0.1, 0.52, 0.075), (-0.17, 0.17, 0.08, 0.4, 0.062), (-0.16, -0.18, 0.09, 0.44, 0.064), (-0.05, 0.26, 0.1, 0.3, 0.05), (-0.04, -0.27, 0.1, 0.27, 0.048), (-0.24, 0.1, -0.08, 0.34, 0.055), (-0.24, -0.1, -0.09, 0.3, 0.052), (-0.1, 0.07, 0.15, 0.36, 0.05), (-0.09, -0.08, 0.15, 0.32, 0.047)]
    with B.rigid('chest'):
        for i, (x, y, z, L, rr) in enumerate(spots):
            shard((x, y, nz + z - 0.04), (-0.55 + rnd.uniform(-0.15, 0.15), y * 1.6, 1), L, rr, cm, seed=i + 1)
            shard((x + rnd.uniform(-0.05, 0.05), y + rnd.uniform(-0.06, 0.06), nz + z - 0.05), (-0.7, y * 3, 0.8), L * 0.45, rr * 0.6, cm, seed=i + 31)
    with B.rigid('uarmL'):
        a = J['uarmL'][0]
        cluster(a + V((0, 0.08, 0.06)), (-0.1, 0.8, 0.8), 0.22, 0.042, cm, n=3, seed=9)
    # 수정 망치 팔
    a, w = J['farmR']
    d = (w - a).normalized()
    with B.rigid('farmR'):
        for i in range(6):
            t = i / 6 * P_.W2
            n = V((math.cos(t), math.sin(t) * 0.9, -0.25)).normalized()
            shard(a.lerp(w, 0.45) + n * 0.075, d * 1.4 + n * 0.5, 0.2, 0.045, cm, seed=40 + i)
    with B.rigid('handR'):
        shard(w - d * 0.06, d, 0.4, 0.15, cm, seed=60)
        for i in range(7):
            t = i / 7 * P_.W2
            n = V((math.cos(t), math.sin(t), 0))
            shard(w - d * 0.04 + n * 0.085, d * 1.5 + n * (0.45 + 0.25 * (i % 2)), 0.24 + 0.07 * (i % 3), 0.085, cm, seed=61 + i)
        for i in range(4):
            t = i / 4 * P_.W2 + 0.5
            n = V((math.cos(t), math.sin(t), 0))
            shard(w - d * 0.08 + n * 0.09, n * 1.2 - d * 0.5, 0.17, 0.055, cm, seed=80 + i)
    with B.rigid('head'):  # 이마에서 뒤로 솟은 수정
        for i, (x, y, z, L) in enumerate(((0.07, 0.0, 0.135, 0.17), (0.055, 0.05, 0.125, 0.14), (0.055, -0.05, 0.125, 0.15), (0.0, 0.07, 0.12, 0.13), (0.0, -0.07, 0.12, 0.12))):
            shard(h(x, y, z), (-0.55, y * 9, 0.95), L, 0.03, cm, seed=90 + i)
    nail = solid('nail', (0.08, 0.06, 0.09), rough=0.4)
    K.hand(B, 'L', dk, skin, nail, size=1.95, claw=0.1, curl=0.5, thick=1.35, cell=0.012, fingers=3)
    P_.skirt(B, [(bz + 0.0, 0.19, 0.235, 0.0), (bz - 0.1, 0.2, 0.245, 0), (bz - 0.26, 0.205, 0.25, 0.0)], P['cloth'], P_.cloth_mat(), folds=6, jag=0.3, seed=7)
    for s in 'LR':
        K.toes(B, s, nail, size=2.4, claw=0.07)
    return B


HK = dict(root=(-0.05, 0, -0.08), pelvis=(12, 0, 0), belly=(14, 0, 0), chest=(20, 0, 0), neck=(0, 0, 0), head=(-34, 0, 0), jaw=8,
          hands={'L': (0.34, 0.5, 0.42), 'R': (0.3, -0.52, 0.42)}, elbows={'L': (-0.6, 1, 0.1), 'R': (-0.6, -1, 0.1)}, wrist={'L': (-16, 0, 0), 'R': (0, 0, 0)}, feet={'L': (0.14, 0.2, 0.062), 'R': (-0.14, -0.2, 0.062)})
hulk_pose = biped(HK, [
    (0.42, dict(root=(-0.14, 0, -0.03), pelvis=(-4, -14, 0), belly=(-6, -8, 0), chest=(-10, -16, 0), head=(-4, 26, 0), jaw=26, hands={'L': (0.44, 0.38, 0.8), 'R': (-0.14, -0.42, 1.5)}, elbows={'L': (-0.4, 1, 0), 'R': (-0.1, -1, 0)}, wrist={'L': (-30, 0, 0), 'R': (0, 0, 0)})),
    (0.6, dict(root=(0.0, 0, -0.05), pelvis=(6, 0, 0), belly=(6, 0, 0), chest=(8, 0, 0), head=(-22, 0, 0), jaw=28, hands={'L': (0.3, 0.52, 0.66), 'R': (0.44, -0.4, 1.24)}, elbows={'L': (-0.6, 1, 0), 'R': (0, -1, 0.1)})),
    (0.76, dict(root=(0.12, 0, -0.18), pelvis=(24, 10, 0), belly=(18, 8, 0), chest=(26, 12, 0), head=(-54, -16, 0), jaw=20, hands={'L': (0.0, 0.6, 0.6), 'R': (0.72, -0.12, 0.24)}, elbows={'L': (-1, 0.8, 0.2), 'R': (0, -1, 0.3)}, feet={'L': (0.28, 0.2, 0.062), 'R': (-0.22, -0.2, 0.062)})),
    (0.88, dict(root=(0.12, 0, -0.18), pelvis=(24, 10, 0), belly=(18, 8, 0), chest=(26, 12, 0), head=(-54, -16, 0), jaw=16, hands={'L': (0.0, 0.6, 0.58), 'R': (0.72, -0.12, 0.22)}, elbows={'L': (-1, 0.8, 0.2), 'R': (0, -1, 0.3)}, feet={'L': (0.28, 0.2, 0.062), 'R': (-0.22, -0.2, 0.062)})),
], stride=0.2, lift=0.09, duty=0.62, width=0.18, arms=(0.12, 0.08), twist=8, nod=4, bob=0.024)


D = dict
E_ORG = A1.E_ORG
MOBS = {
    'ripper_rift': D(make=ripper, pose=ripper_pose, tall=68, frame=(190, 160, 50), pal=D(flesh=(0.17, 0.125, 0.195), dark=(0.065, 0.047, 0.085), blade=(0.2, 0.165, 0.195), cloth=(0.07, 0.035, 0.09), eye=E_ORG)),
    'stalker_rift': D(make=stalker, pose=P_.quad(dict(jaw=16, neck=(16, 0, 0)), h=1.16, l=0.98, stride=0.25, lift=0.14), tall=52, face=math.radians(14), pal=D(flesh=(0.18, 0.13, 0.195), dark=(0.062, 0.043, 0.08), eye=E_ORG)),
    'hulk_rift': D(make=hulk, pose=hulk_pose, tall=94, frame=(270, 220, 65), pal=D(flesh=(0.155, 0.12, 0.185), dark=(0.07, 0.05, 0.085), cloth=(0.06, 0.035, 0.07), eye=E_ORG)),
}
