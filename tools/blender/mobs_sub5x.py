# 5장 준보스 불의 군주·악마 마녀 (2026-12-28). 유저가 두 가지씩 보고 고름: 불 = fire_a(→ fire_sub), 마녀 = dwitch_b(→ dwitch_sub)
#   fire_a = 지금 모습 업그레이드(화로 머리 + 덩치 + 녹아내린 두 팔)   fire_b = 새 컨셉(몸통이 쇠 용광로인 거인)
#   dwitch_a = 업그레이드(크게 휜 뿔이 촛대)                          dwitch_b = 새 컨셉(염소 머리 마녀)
import math
import random

import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import mobs_act1 as A1
import necro_minions as NM
from mob_parts import W2, biped, mul, solid
from mobs_sub1 import ANIMS, stain
from mobs_sub2 import glow
from mobs_sub3 import hang_bones, with_bones
from mobs_sub5 import torus

V = Vector
D = dict


def dirv(a, z=0.0):
    return V((math.cos(a), math.sin(a), z))


def ridged(B, bone, pts, r0, r1, col, n=34, ring=0.13, k=0.007, power=0.8):
    """마디진 뿔: 점들을 부드럽게 이어 굵기를 줄여 간다 → (이은 점들)"""
    pts = [V(p) for p in pts]
    out = []
    m = len(pts) - 1
    for i in range(n + 1):
        t = i / n * m
        s = min(m - 1, int(t))
        u = t - s
        p0, p1, p2, p3 = pts[max(0, s - 1)], pts[s], pts[s + 1], pts[min(m, s + 2)]
        out.append(0.5 * ((2 * p1) + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u))
    rs = [(r1 + (r0 - r1) * (1 - i / n) ** power) * (1.0 if i % 2 else 1 - ring) for i in range(n + 1)]
    B.path(bone, out, rs, k=k, col=col)
    return out


def flame_mats():
    return C.emission('eyeflame', (1.0, 0.34, 0.05), 1.3), C.emission('eyeflameb', (1.0, 0.68, 0.22), 1.4)


def candle(p, L, r, wax, mats, seed=0):
    """똑바로 선 촛불과 흘러내린 촛농"""
    p = V(p)
    up = V((0, 0, 1))
    C.limb(p - up * 0.02, p + up * L, r * 1.08, r * 0.92, wax, sub=0, verts=10)
    C.ball(p, r * 1.5, wax, scale=(1, 1, 0.6), sub=1)
    rnd = random.Random(seed)
    for i in range(5):
        a = rnd.uniform(0, W2)
        d = dirv(a) * r * 1.02
        l2 = rnd.uniform(0.35, 1.0) * L
        C.limb(p + d + up * L * 0.98, p + d * 1.15 + up * (L - l2 - 0.02), r * 0.34, r * 0.26, wax, sub=0, verts=6)
        C.ball(p + d * 1.15 + up * (L - l2 - 0.02), r * 0.36, wax, sub=0)
    k = p + up * (L + r * 0.6)
    for m, s in ((mats[0], 1.0), (mats[1], 0.6)):
        C.ball(k + up * 0.004, r * 0.95 * s, m, scale=(1, 1, 1.15), sub=1)
        C.limb(k + up * 0.01 * s, k + up * r * 3.6 * s, r * 0.84 * s, 0.001, m, sub=0, verts=10)


# ───────────── 불의 군주 1: 업그레이드 ─────────────
def brazier(B, P, c, s, iron, hot):
    """머리 대신 얹힌 쇠 화로 (s = 크기)"""
    hz = B.rest['head'][0].z
    ember, coal = C.emission('eyeember', P['lava'], 0.95), solid('coal', (0.035, 0.026, 0.024), noise_scale=12, bump=1.0)
    z = lambda k: V((0, 0, k * s))  # noqa: E731
    with B.rigid('head'):
        C.limb(V((0.03, 0, hz)), c - z(0.085), 0.08 * s, 0.1 * s, iron, sub=0, verts=16)
        C.limb(c - z(0.09), c - z(0.05), 0.1 * s, 0.142 * s, iron, sub=0, verts=18)
        n = 11
        for i in range(n):
            d = dirv(i / n * W2 + 0.13) * s
            C.chain([c + d * 0.138 - z(0.055), c + d * 0.168 + z(0.05), c + d * 0.172 + z(0.15), c + d * 0.2 + z(0.2 if i % 2 else 0.27)], [0.014 * s, 0.014 * s, 0.0135 * s, 0.004], iron, joints=False)
        for h, rr, th, m in ((-0.052, 0.142, 0.015, iron), (0.045, 0.17, 0.0135, iron), (0.135, 0.173, 0.017, hot)):
            torus(c + z(h), rr * s, th * s, m)
        C.ball(c, 0.125 * s, ember, scale=(1, 1, 0.8), sub=1)
        rnd = random.Random(4)
        for i in range(40):
            a, u = rnd.uniform(0, W2), rnd.uniform(-0.5, 1.2)
            C.ball(c + dirv(a) * 0.128 * s * math.cos(min(1.2, abs(u))) + z(0.105 * math.sin(u) + 0.01), rnd.uniform(0.024, 0.04) * s, coal, scale=(1, rnd.uniform(0.7, 1), rnd.uniform(0.6, 0.9)), sub=0)
    F = c + V((0.13 * s, 0, 0))
    f = lambda x, y, u: F + V((x, y, u)) * s  # noqa: E731
    B.col = P['iron']
    B.ell('head', c + V((0.03, 0, 0.005)) * s, (0.165 * s, 0.128 * s, 0.155 * s), k=0.02)
    B.ell('head', c + V((0.005, 0, 0.005)) * s, (0.165 * s, 0.128 * s, 0.16 * s), k=0.004, op='-')
    B.ell('head', c + V((-0.12, 0, 0)) * s, (0.175 * s, 0.3, 0.3), k=0.004, op='-')
    B.path('head', [f(0.055, 0, 0.055), f(0.075, 0, 0.0), f(0.07, 0, -0.03)], [0.013 * s, 0.016 * s, 0.018 * s], k=0.014)
    for y in (1, -1):
        B.cone('head', f(0.068, 0.012 * y, 0.046), f(0.03, 0.09 * y, 0.092), 0.018 * s, 0.016 * s, k=0.012, col=mul(P['iron'], 1.3))
        B.ell('head', f(0.05, 0.047 * y, 0.026), (0.06 * s, 0.033 * s, 0.017 * s), rot=(24 * y, 0, 0), k=0.004, op='-')
    for i in range(6):
        B.ell('head', f(0.05, (i - 2.5) * 0.025, -0.078 + 0.007 * abs(i - 2.5)), (0.06 * s, 0.0085 * s, 0.03 * s), k=0.002, op='-')
    B.build('plate', cell=0.0068, mat=K.flesh_mat('plate', noise=9, mix=0.65, bump=0.8, rough=0.42, spec=0.6), ao=(0.015, 0.9), ridge=(0.016, 0.8))
    with B.rigid('head'):
        for y in (1, -1):
            e = C.eye(f(0.026, 0.049 * y, 0.024), 0.023 * s, P['lava'], 1.7)
            e.scale = (0.6, 1.5, 0.9)
        C.ball(f(0.01, 0, -0.078), 0.055 * s, ember, scale=(0.3, 1.35, 0.55), sub=0)


def fire_a(P):
    """화로를 머리에 인 거구: 숯이 된 몸, 팔꿈치 아래는 통째로 녹아 타오르고, 끊어진 쇠사슬 끝에 쇠공이 끌린다"""
    B = K.Body(K_REST_A())
    B.lie = 0.22
    skin = P_.cracks(K.flesh_mat('skin', noise=7, mix=0.6, bump=1.3, rough=0.7), P['lava'], 1.5, scale=5.0, width=0.045)
    f = P['flesh']
    K.anatomy(B, f, bulk=1.72, rib=0.0, bone_col=mul(f, 1.6))
    J = B.rest
    bz, cz, nz, hz = (J[k][0].z for k in ('belly', 'chest', 'neck', 'head'))
    B.ell('chest', (-0.1, 0, nz - 0.05), (0.18, 0.27, 0.17), k=0.07)
    B.cone('chest', (-0.05, -0.23, nz - 0.02), (-0.05, 0.23, nz - 0.02), 0.105, 0.105, k=0.06)
    rnd = random.Random(8)
    for i in range(26):   # 어깨와 등에 굳은 숯 덩이
        a, u = rnd.uniform(-1.1, 1.1), rnd.uniform(-0.2, 0.9)
        c = V((-0.1 - 0.12 * math.cos(a * 0.6) * math.cos(u), 0.26 * math.sin(a), nz - 0.03 + 0.11 * math.sin(u)))
        q = rnd.uniform(0.03, 0.05)
        B.ell('chest', c, (q, q * rnd.uniform(0.7, 1.2), q * rnd.uniform(0.7, 1.1)), rot=(rnd.uniform(-50, 50), rnd.uniform(-50, 50), 0), k=0.008, col=mul(f, rnd.uniform(0.7, 1.3)))
    o = B.build('body', cell=0.0132, mat=skin, ao=(0.04, 0.95), ridge=(0.04, 0.75))
    stain(o, P['ash'], lambda p: 0.5 * np.clip((p[:, 2] - 0.8) / 0.4, 0, 1), seed=7, f=9)
    # 녹아내린 팔
    molten = P_.cracks(K.flesh_mat('molten', noise=8, mix=0.6, bump=1.4, rough=0.6), P['lava'], 1.6, scale=7.5, width=0.2)
    B.col = mul(f, 0.9)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['farm' + s]
        B.cone('farm' + s, a, b, 0.082, 0.088, k=0.03)
        B.ell('farm' + s, a.lerp(b, 0.5), (0.1, 0.095, 0.15), k=0.04)
        B.ell('farm' + s, a, (0.085, 0.085, 0.085), k=0.03)
        for i in range(5):   # 흘러내리는 방울
            p = a.lerp(b, 0.2 + 0.17 * i) + V((-0.06, 0.03 * y * (i % 2), 0))
            B.cone('farm' + s, p, p + V((-0.02, 0, -0.07 - 0.02 * (i % 3))), 0.026, 0.009, k=0.02)
    B.build('forearms', cell=0.0112, mat=molten, ao=(0.03, 0.9), ridge=(0.03, 0.7))
    nail = solid('nail', (0.03, 0.022, 0.02), rough=0.4)
    for s in 'LR':
        K.hand(B, s, mul(f, 0.9), molten, nail, size=2.05, claw=0.09, curl=0.6, thick=1.35, cell=0.0112)
        K.toes(B, s, nail, claw=0.045, size=1.7)
    for s, y in (('L', 1), ('R', -1)):   # 팔에서 뒤로 타오르는 불길
        a, b = J['farm' + s]
        A1.fire(B, a.lerp(b, 0.25) + V((-0.05, 0.02 * y, 0)), (0.75, 0.1 * y, 1), 0.07, 0.2, 56, bone='farm' + s, name='eyefire')
        A1.fire(B, a.lerp(b, 0.75) + V((-0.04, 0.02 * y, 0)), (0.85, 0.1 * y, 1), 0.055, 0.15, 40, bone='farm' + s, name='eyefire')
    # 화로 머리
    iron = solid('iron', P['iron'], noise_scale=10, noise_mix=0.7, dark=0.35, rough=0.45, bump=0.8)
    hot = glow(solid('hot', P['hot'], noise_scale=9, noise_mix=0.6, rough=0.5), P['lava'], 0.35)
    c = V((0.13, 0, hz + 0.17))
    brazier(B, P, c, 1.22, iron, hot)
    A1.fire(B, c + V((-0.01, 0, 0.08)), (-0.35, 0, 1), 0.095, 0.4, 90, bone='head', name='eyefire')
    # 허리: 굵은 사슬과 불탄 두르개
    P_.skirt(B, [(bz + 0.0, 0.18, 0.21, 0.0), (bz - 0.12, 0.19, 0.23, 0), (bz - 0.38, 0.2, 0.245, 0.0)], P['cloth'], P_.cloth_mat(), folds=6, depth=0.12, jag=0.28, seed=3, legs=0.65, dirt=P['ember'])
    with B.rigid('pelvis'):
        for k in range(20):
            a = k / 20 * W2
            torus((0.195 * math.cos(a), 0.225 * math.sin(a), bz + 0.012), 0.031, 0.0105, iron, rot=(math.pi / 2 if k % 2 else 0, 0, a + math.pi / 2), n=14, m=6)
    for s in 'LR':
        a, b = J['farm' + s]
        with B.rigid('farm' + s):
            for k in (0.74, 0.96):
                o = torus(a.lerp(b, k), 0.094, 0.017, iron, n=22, m=6)
                o.rotation_mode = 'QUATERNION'
                o.rotation_quaternion = V((0, 0, 1)).rotation_difference((b - a).normalized())
        w = V(J['hang' + s][0]) + V((-0.06, 0, 0))
        n = 8 if s == 'R' else 4
        with B.rigid('hang' + s):
            for i in range(n):
                torus(w + V((0.005 * (-1) ** i, 0, -0.05 - i * 0.05)), 0.026, 0.0095, iron, rot=(math.pi / 2, 0, (i % 2) * math.pi / 2), n=14, m=6).scale = (1, 1.35, 1)
            if s == 'R':
                C.ball(w + V((0, 0, -0.05 - n * 0.05 - 0.035)), 0.062, iron, sub=2)
    return B


def swing_iron(B, M, act, t):
    """손목의 사슬과 쇠공: 붕대와 달리 늘어나지 않고 흔들리기만 한다"""
    for s, y in (('L', 1), ('R', -1)):
        c = B.rest['hang' + s][0]
        a = 8 * math.sin(W2 * t + y) if act == 'walk' else 0
        if act == 'a1':
            a = K.keys([(0, (0,)), (0.42, (36,)), (0.6, (4,)), (0.76, (-66,)), (0.88, (-48,)), (1, (0,))], t)[0]
        elif act == 'death':
            a = 60 * t
        M['hang' + s] = Matrix.Translation(M['farm' + s] @ c) @ K.rot('Y', a) @ Matrix.Translation(-c)
    return M


def K_REST_A():
    return K.human_rest(sh=0.3, hip=0.14, arm=1.2, torso=1.14, leg=0.86, neck=0.03, spread=0.12)


FA = dict(root=(-0.05, 0, -0.03), pelvis=(8, -4, 0), belly=(8, 0, 0), chest=(14, 0, 0), neck=(2, 0, 0), head=(-32, 6, 0),
          hands={'L': (0.24, 0.42, 0.52), 'R': (0.16, -0.43, 0.52)}, elbows={'L': (-0.8, 0.7, 0), 'R': (-0.8, -0.7, 0)}, wrist={'L': (-14, 0, 0), 'R': (-14, 0, 0)}, feet={'L': (0.13, 0.17, 0.062), 'R': (-0.13, -0.17, 0.062)})
fire_a_pose = biped(FA, [
    (0.42, dict(root=(-0.12, 0, 0.0), pelvis=(-4, -14, 0), belly=(-6, -8, 0), chest=(-8, -20, 0), head=(-6, 30, 0), hands={'L': (0.4, 0.34, 0.9), 'R': (-0.1, -0.5, 1.4)}, elbows={'L': (-0.4, 1, -0.2), 'R': (0, -1, 0)}, wrist={'L': (-30, 0, 0), 'R': (-50, 0, 0)})),
    (0.6, dict(root=(0.0, 0, -0.02), hands={'L': (0.3, 0.46, 0.8), 'R': (0.5, -0.46, 1.2)}, wrist={'L': (-20, 0, 0), 'R': (-20, 0, 0)})),
    (0.76, dict(root=(0.1, 0, -0.1), pelvis=(18, 14, 0), belly=(12, 8, 0), chest=(18, 16, 0), head=(-46, -22, 0), hands={'L': (0.0, 0.54, 0.8), 'R': (0.68, -0.08, 0.5)}, elbows={'L': (-1, 0.7, 0.1), 'R': (0, -1, 0.2)}, wrist={'L': (-20, 0, 0), 'R': (10, 0, 0)}, feet={'L': (0.28, 0.17, 0.062), 'R': (-0.2, -0.17, 0.062)})),
    (0.88, dict(root=(0.1, 0, -0.1), pelvis=(18, 14, 0), belly=(12, 8, 0), chest=(18, 16, 0), head=(-46, -22, 0), hands={'L': (0.0, 0.54, 0.78), 'R': (0.64, -0.02, 0.46)}, elbows={'L': (-1, 0.7, 0.1), 'R': (0, -1, 0.2)}, wrist={'L': (-20, 0, 0), 'R': (10, 0, 0)}, feet={'L': (0.28, 0.17, 0.062), 'R': (-0.2, -0.17, 0.062)})),
], stride=0.18, lift=0.08, duty=0.62, width=0.16, arms=(0.1, 0.1), twist=8, nod=3, bob=0.022, extra=swing_iron)


# ───────────── 불의 군주 2: 걸어 다니는 용광로 ─────────────
def fire_b(P):
    """몸통이 쇠 용광로인 거인: 배의 창살 문 안에서 불이 타고, 등의 굴뚝 셋이 불을 뿜고, 불꽃 수염이 난 숯 머리"""
    B = K.Body(K.human_rest(sh=0.4, hip=0.165, arm=1.3, torso=1.2, leg=0.62, neck=0.0, spread=0.11))
    B.lie = 0.22
    f, ir = P['flesh'], P['iron']
    rock = P_.cracks(K.flesh_mat('rock', noise=7, mix=0.6, bump=1.4, rough=0.75), P['lava'], 1.5, scale=5.5, width=0.05)
    plate = K.flesh_mat('plate', noise=8, mix=0.7, bump=0.8, rough=0.42, spec=0.6)
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    # 팔다리: 갈라진 숯
    B.col = f
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        c = J['farm' + s][1]
        B.cone('uarm' + s, a, b, 0.105, 0.085, k=0.04)
        B.ell('uarm' + s, a.lerp(b, 0.45), (0.115, 0.105, 0.14), k=0.04)
        B.cone('farm' + s, b, c, 0.092, 0.098, k=0.04)
        B.ell('farm' + s, b.lerp(c, 0.55), (0.125, 0.12, 0.16), k=0.04)
        a, b = J['thigh' + s]
        c = J['shin' + s][1]
        B.cone('thigh' + s, a, b, 0.13, 0.1, k=0.04)
        B.cone('shin' + s, b, c, 0.1, 0.1, k=0.04)
        t = J['foot' + s][1]
        B.ell('foot' + s, (t.x - 0.05, t.y, 0.05), (0.14, 0.1, 0.055), k=0.03, col=mul(f, 0.8))
    B.ell('pelvis', (0, 0, pz + 0.02), (0.17, 0.21, 0.13), k=0.05)
    B.build('limbs', cell=0.0135, mat=rock, ao=(0.04, 0.95), ridge=(0.04, 0.7))
    # 용광로 몸통
    cx, z0, z1 = 0.02, bz - 0.07, nz + 0.0
    zm = (z0 + z1) / 2
    B.col = ir
    R0 = 0.318
    B.cone('chest', (cx, -0.03, z0 + 0.26), (cx, -0.03, z1 - 0.26), R0, R0, k=0.05)
    B.cone('chest', (cx, 0.03, z0 + 0.26), (cx, 0.03, z1 - 0.26), R0, R0, k=0.05)
    door = V((cx + 0.318, 0, zm - 0.055))
    n = 14
    ring = [door + V((-0.045, 0.186 * math.cos(i / n * W2), 0.142 * math.sin(i / n * W2) + (0.03 if math.sin(i / n * W2) > 0 else 0))) for i in range(n + 1)]
    B.path('chest', ring, [0.031] * (n + 1), k=0.012, col=mul(ir, 1.5))   # 문틀
    B.ell('chest', door + V((-0.06, 0, 0.012)), (0.19, 0.166, 0.136), k=0.008, op='-')
    B.ell('chest', (cx - 0.02, 0, zm - 0.03), (0.23, 0.22, 0.18), k=0.008, op='-')
    for s, y in (('L', 1), ('R', -1)):   # 어깨 쇠판
        a = J['uarm' + s][0]
        B.ell('uarm' + s, a + V((0, 0.03 * y, 0.03)), (0.175, 0.165, 0.12), rot=(-22 * y, 0, 0), k=0.02, col=mul(ir, 1.15))
        for w, z in ((0.172, 0.035), (0.182, -0.01)):   # 겹친 쇠판
            m = 18
            B.path('uarm' + s, [a + V((w * math.cos(i / m * W2), 0.03 * y + w * 0.93 * math.sin(i / m * W2), z - 0.36 * w * math.sin(i / m * W2) * y)) for i in range(m + 1)], [0.017] * (m + 1), k=0.008, col=mul(ir, 1.5))
        B.ell('uarm' + s, a + V((0, 0.06 * y, -0.17)), (0.26, 0.26, 0.15), rot=(-22 * y, 0, 0), k=0.008, op='-')
    ang = lambda v: np.arctan2(v[:, 1], v[:, 0] - cx)  # noqa: E731
    B.build('furnace', cell=0.0112, mat=plate, ao=(0.03, 1.0), ridge=(0.03, 0.8), shade=lambda v, nn, c: c * (1 - 0.45 * np.clip(np.cos(ang(v) * 7) * 14 - 13, 0, 1) * (np.abs(v[:, 1]) < 0.36))[:, None])
    iron = solid('iron', mul(ir, 1.15), noise_scale=10, noise_mix=0.7, dark=0.35, rough=0.45, bump=0.8)
    hot = glow(solid('hot', P['hot'], noise_scale=9, noise_mix=0.6, rough=0.5), P['lava'], 0.4)
    ember, coal = C.emission('eyeember', P['lava'], 0.95), solid('coal', (0.035, 0.026, 0.024), noise_scale=12, bump=1.0)
    rnd = random.Random(5)
    with B.rigid('chest'):
        for z in (z0 + 0.075, z1 - 0.1):   # 쇠 띠와 못
            pts = [V((cx + 0.3 * math.cos(a), 0.33 * math.sin(a), z)) for a in [i / 40 * W2 for i in range(41)]]
            C.chain(pts, [0.02] * 41, iron, joints=False)
            for i in range(0, 40, 2):
                C.ball(pts[i] + (pts[i] - V((cx, 0, z))).normalized() * 0.014, 0.0165, iron, sub=0)
        C.ball((cx - 0.02, 0, zm - 0.045), 0.215, ember, scale=(1.0, 0.95, 0.8), sub=1)   # 속불
        for i in range(34):
            a, u = rnd.uniform(-1.2, 1.2), rnd.uniform(-0.9, 0.15)
            C.ball(V((cx - 0.0 + 0.215 * math.cos(a) * math.cos(u), 0.19 * math.sin(a), zm - 0.05 + 0.16 * math.sin(u))), rnd.uniform(0.026, 0.046), coal, scale=(1, 1, 0.8), sub=0)
        for i in range(5):   # 창살
            y = (i - 2) * 0.064
            h = 0.138 * math.sqrt(1 - (y / 0.19) ** 2)
            C.limb(door + V((-0.022, y, -h)), door + V((-0.022, y, h + 0.02)), 0.0125, 0.0125, hot if i in (1, 2, 3) else iron, sub=0, verts=7)
        C.limb(door + V((-0.012, -0.178, 0.01)), door + V((-0.012, 0.178, 0.01)), 0.0125, 0.0125, iron, sub=0, verts=7)
        # 굴뚝
        for y, z, L, r in ((0.17, 0.0, 0.34, 0.062), (-0.17, 0.0, 0.42, 0.068), (0.0, 0.03, 0.54, 0.076)):
            a = V((-0.16, y, z1 - 0.1 + z))
            d = V((-0.34, y * 0.7, 1)).normalized()
            e = a + d * L
            C.limb(a, e, r * 1.1, r, iron, sub=0, verts=16)
            for k in (0.42, 0.72, 0.985):
                o = torus(a.lerp(e, k), r * (1.12 if k < 0.9 else 1.2), 0.0135 if k < 0.9 else 0.019, hot if k > 0.9 else iron, n=20, m=6)
                o.rotation_mode = 'QUATERNION'
                o.rotation_quaternion = V((0, 0, 1)).rotation_difference(d)
            C.ball(e, r * 0.86, ember, scale=(1, 1, 0.5), sub=1)
    for y, z, L, r in ((0.17, 0.0, 0.34, 0.062), (-0.17, 0.0, 0.42, 0.068), (0.0, 0.03, 0.54, 0.076)):
        e = V((-0.16, y, z1 - 0.1 + z)) + V((-0.34, y * 0.7, 1)).normalized() * L
        A1.fire(B, e, (-0.5, y * 0.4, 1), r * 0.78, r * 3.1, 46, bone='chest', name='eyefire')
    A1.fire(B, door + V((-0.1, 0, -0.03)), (0.25, 0, 1), 0.075, 0.16, 40, bone='chest', name='eyefire')
    # 숯 머리와 불꽃 수염
    q = 1.25
    h = lambda x, y, u: V((0.2 + x * q, y * q, hz + 0.055 + u * q))  # noqa: E731
    B.col = mul(f, 1.1)
    B.ell('head', h(0.0, 0, 0.09), (0.115 * q, 0.095 * q, 0.1 * q), k=0.04)
    B.cone('head', h(0.05, 0, 0.05), h(0.085, 0, -0.03), 0.075 * q, 0.056 * q, k=0.03)
    B.path('head', [h(0.105, 0, 0.1), h(0.132, 0, 0.06)], [0.015 * q, 0.022 * q], k=0.014)
    for y in (1, -1):
        B.cone('head', h(0.118, 0.008 * y, 0.105), h(0.07, 0.085 * y, 0.15), 0.028 * q, 0.022 * q, k=0.012)
        B.ell('head', h(0.115, 0.04 * y, 0.083), (0.028 * q, 0.026 * q, 0.014 * q), k=0.008, op='-')
    B.ell('head', h(0.13, 0, 0.006), (0.04 * q, 0.044 * q, 0.012 * q), k=0.006, op='-')
    B.build('head', cell=0.0086, mat=rock, ao=(0.022, 0.95), ridge=(0.024, 0.75))
    with B.rigid('head'):
        for y in (1, -1):
            e = C.eye(h(0.106, 0.04 * y, 0.083), 0.0155 * q, (1.0, 0.6, 0.12), 1.8)
            e.scale = (0.7, 1.35, 0.75)
        C.ball(h(0.105, 0, 0.005), 0.034 * q, ember, scale=(0.8, 1.1, 0.4), sub=0)
    for p, d, r, L, m in ((h(0.08, 0, -0.04), (0.6, 0, -1), 0.062, 0.1, 50), (h(0.045, 0.075, 0.01), (0.3, 0.6, -1), 0.045, 0.09, 30), (h(0.045, -0.075, 0.01), (0.3, -0.6, -1), 0.045, 0.09, 30)):
        A1.fire(B, p, d, r, L, m, bone='head', name='eyefire')
    # 녹은 주먹
    molten = P_.cracks(K.flesh_mat('molten', noise=8, mix=0.6, bump=1.4, rough=0.6), P['lava'], 1.6, scale=8, width=0.17)
    for s in 'LR':
        K.fist(B, s, mul(f, 0.9), molten, size=2.35, cell=0.0125)
        a, b = J['farm' + s]
        with B.rigid('farm' + s):
            for k in (0.32, 0.92):
                o = torus(a.lerp(b, k), 0.123 if k < 0.5 else 0.112, 0.021, iron, n=24, m=6)
                o.rotation_mode = 'QUATERNION'
                o.rotation_quaternion = V((0, 0, 1)).rotation_difference((b - a).normalized())
        a, b = J['shin' + s]
        with B.rigid('shin' + s):
            torus(a.lerp(b, 0.75), 0.112, 0.02, iron, n=24, m=6)
    return B


FB = dict(root=(-0.02, 0, -0.02), pelvis=(0, -3, 0), belly=(0, 0, 0), chest=(1, 0, 0), neck=(0, 0, 0), head=(-10, 6, 0),
          hands={'L': (0.2, 0.56, 0.4), 'R': (0.14, -0.57, 0.4)}, elbows={'L': (-0.7, 0.8, 0), 'R': (-0.7, -0.8, 0)}, wrist={'L': (-8, 0, 0), 'R': (-8, 0, 0)}, feet={'L': (0.1, 0.2, 0.05), 'R': (-0.1, -0.2, 0.05)})
fire_b_pose = biped(FB, [
    (0.42, dict(root=(-0.1, 0, 0.0), pelvis=(-4, 0, 0), belly=(-4, 0, 0), chest=(-8, 0, 0), head=(-6, 0, 0), hands={'L': (0.1, 0.46, 1.5), 'R': (0.1, -0.46, 1.5)}, elbows={'L': (0.2, 1, 0.1), 'R': (0.2, -1, 0.1)})),
    (0.6, dict(root=(-0.02, 0, 0.0), hands={'L': (0.52, 0.42, 1.1), 'R': (0.52, -0.42, 1.1)}, elbows={'L': (0, 1, 0.3), 'R': (0, -1, 0.3)})),
    (0.76, dict(root=(0.08, 0, -0.08), pelvis=(14, 0, 0), belly=(8, 0, 0), chest=(14, 0, 0), head=(-34, 0, 0), hands={'L': (0.62, 0.32, 0.2), 'R': (0.62, -0.32, 0.2)}, elbows={'L': (-0.2, 1, 0.2), 'R': (-0.2, -1, 0.2)})),
    (0.88, dict(root=(0.08, 0, -0.08), pelvis=(14, 0, 0), belly=(8, 0, 0), chest=(14, 0, 0), head=(-34, 0, 0), hands={'L': (0.62, 0.32, 0.19), 'R': (0.62, -0.32, 0.19)}, elbows={'L': (-0.2, 1, 0.2), 'R': (-0.2, -1, 0.2)})),
], stride=0.13, lift=0.07, duty=0.64, width=0.2, arms=(0.1, 0.1), twist=7, nod=3, bob=0.02)


# ───────────── 악마 마녀 1: 업그레이드 ─────────────
def dwitch_a(P):
    """뿔이 촛대인 귀부인: 크게 휘어 오른 뿔마다 촛불, 부챗살처럼 선 깃, 끝이 타들어 가는 검붉은 드레스, 손바닥 위의 불"""
    B = K.Body(K.human_rest(sh=0.15, hip=0.08, arm=1.08, torso=1.04, leg=1.1, neck=0.11, spread=0.1))
    cl = K.flesh_mat('silk', noise=6, mix=0.45, bump=0.4, rough=0.6, spec=0.3)
    skin = K.flesh_mat('skin', noise=9, mix=0.3, bump=0.3, rough=0.5)
    f, sk, blk = P['cloth'], P['flesh'], P['black']
    J = B.rest
    pz, bz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'neck', 'head'))
    P_.robe_top(B, f, cl, bulk=0.92, trim=blk, sleeve=0.115)
    P_.skirt(B, [(bz + 0.03, 0.098, 0.103, 0), (pz - 0.04, 0.15, 0.17, 0), (0.38, 0.23, 0.26, -0.03), (0.05, 0.38, 0.42, -0.08)], f, cl, folds=10, depth=0.13, jag=0.1, seed=5, dirt=P['ember'], n=80)
    P_.skirt(B, [(bz + 0.04, 0.104, 0.109, 0), (pz - 0.03, 0.166, 0.188, -0.005), (0.42, 0.25, 0.28, -0.05), (0.1, 0.4, 0.44, -0.12)], blk, cl, folds=7, depth=0.12, jag=0.24, seed=12, arc=(0.72, 5.56), legs=0.75, dirt=P['ember'], n=64)
    for a in (0.35, 1.05, 1.7, 2.4, 3.14, 3.9, 4.6, 5.2, 5.8):   # 타들어 가는 자락
        p = V((-0.09 + 0.36 * math.cos(a), 0.4 * math.sin(a), 0.05))
        A1.fire(B, p, (0.25 * math.cos(a) - 0.1, 0.25 * math.sin(a), 1), 0.03, 0.15, 20, bone='pelvis', name='eyefire', seed=int(a * 10))
    gm = solid('gold', P['gold'], rough=0.35)
    with B.rigid('pelvis'):
        C.chain([(0.107 * math.cos(i / 20 * W2), 0.112 * math.sin(i / 20 * W2), bz + 0.03 - 0.014 * math.cos(i / 20 * W2)) for i in range(21)], [0.015] * 21, gm, joints=False)
        C.chain([(0.112, 0, bz + 0.015), (0.165, 0, bz - 0.12), (0.2, 0, bz - 0.28)], [0.012, 0.011, 0.01], gm, joints=False)
        C.ball((0.202, 0, bz - 0.3), 0.026, solid('gem', P['gem'], rough=0.12), scale=(0.7, 1, 1.3), sub=1)
    with B.rigid('chest'):   # 부챗살 깃
        NM.rags([(nz + 0.34, 0.26, 0.36, -0.1), (nz + 0.17, 0.17, 0.235, -0.055), (nz + 0.04, 0.092, 0.125, -0.012), (nz - 0.06, 0.092, 0.15, 0.0)], solid('collar', blk, noise_scale=8), folds=11, depth=0.05, jag=-0.09, seed=4, arc=(1.2, 5.08), thick=0.013)
        for y in (1, -1):
            C.ball((0.07, 0.1 * y, nz - 0.045), 0.024, gm, scale=(0.7, 1, 1), sub=1)
        C.chain([(0.075, 0.1, nz - 0.05), (0.115, 0.05, nz - 0.09), (0.125, 0, nz - 0.105), (0.115, -0.05, nz - 0.09), (0.075, -0.1, nz - 0.05)], [0.008] * 5, gm, joints=False)
    # 얼굴
    q = 1.2
    h = lambda x, y, u: V((0.03 + x * q, y * q, hz + u * q))  # noqa: E731
    B.col = sk
    B.cone('neck', (0, 0, nz - 0.02), (0.02, 0, hz + 0.05), 0.042, 0.038, k=0.03)
    B.ell('head', h(0.005, 0, 0.115), (0.094 * q, 0.076 * q, 0.095 * q), k=0.03)
    B.cone('head', h(0.045, 0, 0.075), h(0.077, 0, 0.018), 0.056 * q, 0.026 * q, k=0.03)
    B.path('head', [h(0.093, 0, 0.115), h(0.107, 0, 0.082)], [0.009, 0.013], k=0.012)
    B.ell('head', h(0.093, 0, 0.044), (0.014, 0.022, 0.009), k=0.008, col=P['lip'])
    for y in (1, -1):
        B.cone('head', h(0.09, 0.012 * y, 0.124), h(0.062, 0.062 * y, 0.142), 0.011, 0.01, k=0.01)
        B.ell('head', h(0.095, 0.034 * y, 0.1), (0.027, 0.024, 0.014), rot=(14 * y, 0, 0), k=0.009, op='-')
        B.ell('head', h(0.09, 0.038 * y, 0.098), (0.042, 0.036, 0.024), k=0.014, op='paint', col=(0.03, 0.012, 0.014))
        B.path('head', [h(0.1, 0.036 * y, 0.09), h(0.092, 0.041 * y, 0.045)], [0.006, 0.002], k=0.005, op='paint', col=(0.03, 0.012, 0.014))
        B.ell('head', h(0.062, 0.058 * y, 0.045), (0.03, 0.014, 0.026), k=0.012, op='-')
    B.build('head', cell=0.0066, mat=skin, ao=(0.018, 0.75), ridge=(0.02, 0.3))
    # 검은 두건과 뿔 촛대
    B.col = blk
    B.ell('head', h(-0.022, 0, 0.145), (0.106 * q, 0.1 * q, 0.098 * q), k=0.03)
    for y in (1, -1):
        B.path('head', [h(0.03, 0.082 * y, 0.17), h(0.0, 0.102 * y, 0.08), h(-0.02, 0.1 * y, -0.05)], [0.026, 0.032, 0.024], k=0.02)
    B.ell('head', h(0.1, 0, 0.09), (0.078, 0.073, 0.088), k=0.014, op='-')
    B.build('hood', cell=0.0082, mat=cl, ao=(0.022, 0.8), ridge=(0.02, 0.8))
    wax, mats = solid('wax', P['wax'], noise_scale=10, rough=0.4), flame_mats()
    tips = []
    for y in (1, -1):
        pts = ridged(B, 'head', [h(-0.01, 0.05 * y, 0.18), h(-0.03, 0.13 * y, 0.255), h(-0.05, 0.25 * y, 0.275), h(-0.06, 0.36 * y, 0.33), h(-0.055, 0.42 * y, 0.45), h(-0.04, 0.4 * y, 0.57)], 0.047 * q, 0.008, P['horn'], n=36)
        tips += [(pts[12], 0.085, 0.019), (pts[20], 0.12, 0.02), (pts[27], 0.075, 0.017)]
    B.build('horns', cell=0.0076, mat=K.flesh_mat('horn', noise=14, mix=0.5, bump=0.8, rough=0.5, spec=0.35), ao=(0.016, 1.0), ridge=(0.016, 0.9))
    with B.rigid('head'):
        for i, (p, L, r) in enumerate(tips):
            candle(p + V((0, 0, 0.022)), L, r, wax, mats, seed=i)
        for i, y in enumerate((0.0, 0.055, -0.055)):   # 이마 위 작은 초
            candle(h(0.015 - 0.4 * abs(y), y, 0.235 - 0.3 * abs(y)), 0.075 - 0.4 * abs(y), 0.0165, wax, mats, seed=20 + i)
        C.chain([h(0.098 * math.cos(a) - 0.01, 0.1 * math.sin(a), 0.172 + 0.02 * math.cos(a)) for a in [(i / 12 - 0.5) * 2.7 for i in range(13)]], [0.0135] * 13, gm, joints=False)
        C.ball(h(0.093, 0, 0.198), 0.02, solid('gem2', P['gem'], rough=0.12), scale=(0.6, 1, 1.3), sub=1)
        for y in (1, -1):
            e = C.eye(h(0.086, 0.035 * y, 0.1), 0.0125 * q, P['eye'], 1.7)
            e.scale = (0.7, 1.4, 0.66)
    nail = solid('nail', (0.05, 0.012, 0.014), rough=0.25)
    for s in 'LR':
        K.hand(B, s, sk, skin, nail, size=1.18, claw=0.085, curl=0.4)
    w, t = V(J['handR'][0]), V(J['handR'][1])   # 오른손의 불
    A1.fire(B, w.lerp(t, 1.0) + V((0.1, 0.05, 0)), (1, 0, 0.1), 0.05, 0.17, 44, bone='handR', name='eyefire')
    return B


WA = dict(root=(-0.01, 0, -0.01), pelvis=(2, -4, 0), belly=(2, 0, 0), chest=(2, 0, 0), neck=(0, 0, 0), head=(-10, 8, 0),
          hands={'L': (0.12, 0.28, 0.72), 'R': (0.3, -0.3, 0.86)}, elbows={'L': (-1, 0.4, 0), 'R': (-0.8, -0.5, -0.6)}, wrist={'L': (-14, 0, 0), 'R': (-20, 0, 0)},
          feet={'L': (0.05, 0.08, 0.075), 'R': (-0.05, -0.08, 0.075)})
WATK = [
    (0.42, dict(root=(-0.06, 0, 0.01), pelvis=(-2, -6, 0), belly=(-6, 0, 0), chest=(-10, -6, 0), head=(2, 10, 0), hands={'L': (0.22, 0.44, 1.26), 'R': (0.2, -0.44, 1.3)}, elbows={'L': (-0.3, 1, -0.4), 'R': (-0.3, -1, -0.4)}, wrist={'L': (-30, 0, 0), 'R': (-30, 0, 0)})),
    (0.6, dict(root=(-0.05, 0, 0.01), pelvis=(-2, -6, 0), belly=(-6, 0, 0), chest=(-10, -6, 0), head=(2, 10, 0), hands={'L': (0.24, 0.44, 1.3), 'R': (0.22, -0.44, 1.34)}, elbows={'L': (-0.3, 1, -0.4), 'R': (-0.3, -1, -0.4)}, wrist={'L': (-30, 0, 0), 'R': (-30, 0, 0)})),
    (0.76, dict(root=(0.04, 0, -0.03), pelvis=(8, 4, 0), belly=(6, 2, 0), chest=(10, 6, 0), head=(-24, -8, 0), hands={'L': (0.12, 0.42, 0.76), 'R': (0.54, -0.2, 1.0)}, elbows={'L': (-1, 0.6, 0), 'R': (-0.3, -0.6, -1)}, wrist={'L': (-16, 0, 0), 'R': (-34, 0, 0)}, feet={'L': (0.16, 0.08, 0.075), 'R': (-0.1, -0.08, 0.075)})),
    (0.88, dict(root=(0.04, 0, -0.03), pelvis=(8, 4, 0), belly=(6, 2, 0), chest=(10, 6, 0), head=(-24, -8, 0), hands={'L': (0.12, 0.42, 0.74), 'R': (0.53, -0.2, 0.97)}, elbows={'L': (-1, 0.6, 0), 'R': (-0.3, -0.6, -1)}, wrist={'L': (-16, 0, 0), 'R': (-34, 0, 0)}, feet={'L': (0.16, 0.08, 0.075), 'R': (-0.1, -0.08, 0.075)})),
]
dwitch_a_pose = biped(WA, WATK, stride=0.13, lift=0.05, duty=0.64, width=0.08, arms=(0.05, 0.03), bob=0.01, twist=4, nod=2, fall=P_.fall_back)


# ───────────── 악마 마녀 2: 염소 머리 ─────────────
def dwitch_b(P):
    """염소 머리 마녀: 옆으로 크게 벌어진 마디진 뿔, 뿔 사이의 횃불, 긴 주둥이와 수염, 해진 검은 로브에 검붉은 띠"""
    B = K.Body(K.human_rest(sh=0.175, hip=0.085, arm=1.24, torso=1.08, leg=1.08, neck=0.12, spread=0.1))
    cl = P_.cloth_mat()
    fur = K.flesh_mat('fur', noise=9, mix=0.45, bump=0.8, rough=0.95, spec=0.05)
    skin = K.flesh_mat('hide', noise=10, mix=0.45, bump=0.8, rough=0.7)
    f, dk, red = P['cloth'], P['fur'], P['red']
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    P_.robe_top(B, f, cl, bulk=1.08, trim=mul(f, 1.6), sleeve=0.11)
    P_.skirt(B, [(bz + 0.03, 0.114, 0.12, 0), (pz - 0.04, 0.165, 0.195, 0), (0.4, 0.215, 0.25, -0.02), (0.08, 0.29, 0.33, -0.05)], f, cl, folds=8, depth=0.14, jag=0.22, seed=9, dirt=mul(f, 0.45), n=76)
    # 검붉은 띠: 목에서 무릎까지
    rs, gm = solid('stole', red, noise_scale=8, noise_mix=0.6, rough=0.85), solid('gold', P['gold'], noise_scale=12, rough=0.4)
    with B.rigid('chest'):
        for y in (1, -1):
            pts = [(-0.1, 0.05 * y, nz + 0.03), (-0.03, 0.115 * y, nz + 0.02), (0.075, 0.1 * y, nz - 0.06), (0.128, 0.068 * y, cz + 0.08), (0.125, 0.055 * y, cz - 0.04)]
            vs = []
            for i, p in enumerate(pts):
                p = V(p)
                w = V((0, 0.036 * y, 0)) if i > 1 else V((0.036, 0.0, 0.0))
                vs += [p - w * 0.9, p + w]
            o = NM.mesh('st', vs, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(4)], rs)
            o.modifiers.new('B', 'SUBSURF').levels = 2
            o.modifiers.new('S', 'SOLIDIFY').thickness = 0.014
    with B.rigid('pelvis'):
        NM.rags([(bz + 0.03, 0.124, 0.13, 0.0), (pz - 0.06, 0.182, 0.2, 0.0), (0.34, 0.255, 0.275, -0.01)], rs, folds=3, depth=0.03, jag=0.1, seed=4, arc=(-0.36, 0.36), thick=0.013)
        C.chain([(0.123 * math.cos(i / 20 * W2), 0.13 * math.sin(i / 20 * W2), bz + 0.03) for i in range(21)], [0.018] * 21, gm, joints=False)
        torus((0.138, 0, bz + 0.03), 0.045, 0.011, gm, rot=(0, math.pi / 2, 0))
    # 털 목도리
    n = 12
    B.path('chest', [V((0.115 * math.cos(i / n * W2) - 0.01, 0.17 * math.sin(i / n * W2), nz - 0.01 - 0.03 * math.cos(i / n * W2))) for i in range(n + 1)], [0.06] * (n + 1), k=0.03, col=dk, fur=0.13)
    B.build('ruff', cell=0.013, mat=fur)
    B.tufts(900, lambda p: V((p[0] * 2.4, p[1] * 2.2, -0.9)), fur, width=0.015, dark=0.45, tip=1.7, jitter=0.2, lift=0.35, seed=5)
    # 염소 머리
    q = 1.42
    h = lambda x, y, u: V((0.045 + x * q, y * q, hz + u * q))  # noqa: E731
    B.col = dk
    B.cone('neck', (-0.01, 0, nz - 0.03), h(-0.02, 0, 0.07), 0.095, 0.085, k=0.04)
    B.ell('head', h(0.0, 0, 0.11), (0.095 * q, 0.076 * q, 0.082 * q), k=0.03)
    B.path('head', [h(0.04, 0, 0.1), h(0.12, 0, 0.052), h(0.19, 0, -0.008), h(0.215, 0, -0.035)], [0.066 * q, 0.05 * q, 0.039 * q, 0.03 * q], k=0.03, col=P['muzzle'])
    B.path('head', [h(0.05, 0, 0.165), h(0.12, 0, 0.1), h(0.19, 0, 0.032)], [0.022 * q, 0.02 * q, 0.016 * q], k=0.02, col=mul(dk, 1.3))
    for y in (1, -1):
        B.cone('head', h(0.075, 0.022 * y, 0.15), h(0.035, 0.078 * y, 0.142), 0.021 * q, 0.018 * q, k=0.014)
        B.ell('head', h(0.072, 0.062 * y, 0.112), (0.028 * q, 0.02 * q, 0.017 * q), rot=(0, 24, 20 * y), k=0.008, op='-')
        B.ell('head', h(0.226, 0.018 * y, -0.014), (0.012 * q, 0.008 * q, 0.006 * q), k=0.005, op='-')
        B.path('head', [h(0.215, 0.026 * y, -0.045), h(0.15, 0.043 * y, -0.01), h(0.1, 0.05 * y, 0.02)], [0.005 * q, 0.005 * q, 0.003 * q], k=0.004, op='-')
        B.path('head', [h(-0.015, 0.07 * y, 0.13), h(-0.02, 0.135 * y, 0.125), h(-0.015, 0.2 * y, 0.075), h(-0.005, 0.225 * y, 0.03)], [0.022 * q, 0.03 * q, 0.022 * q, 0.004 * q], k=0.014, col=mul(dk, 1.2))   # 처진 귀
        B.ell('head', h(0.02, 0.165 * y, 0.105), (0.03 * q, 0.06 * q, 0.02 * q), rot=(-32 * y, 0, 0), k=0.008, op='-')
    B.cone('head', h(0.06, 0, 0.02), h(0.165, 0, -0.055), 0.04 * q, 0.026 * q, k=0.02, col=P['muzzle'])
    B.build('goat', cell=0.0082, mat=skin, ao=(0.022, 0.95), ridge=(0.024, 0.6))
    B.path('head', [h(0.09, 0, -0.03), h(0.155, 0, -0.075)], [0.03 * q, 0.02 * q], k=0.02, col=P['beard'], fur=0.2)
    B.build('beard', cell=0.011, mat=fur)
    B.tufts(260, lambda p: V((0.05, p[1] * 1.0, -1.7)), fur, width=0.012, dark=0.5, tip=1.4, jitter=0.12, lift=0.25, seed=5)
    for y in (1, -1):
        ridged(B, 'head', [h(0.02, 0.035 * y, 0.17), h(-0.02, 0.1 * y, 0.255), h(-0.05, 0.2 * y, 0.31), h(-0.06, 0.31 * y, 0.31), h(-0.045, 0.4 * y, 0.355), h(-0.02, 0.43 * y, 0.46)], 0.043 * q, 0.006, P['horn'], n=44, ring=0.17, k=0.006)
    B.build('horns', cell=0.0076, mat=K.flesh_mat('horn', noise=14, mix=0.5, bump=0.8, rough=0.55, spec=0.3), ao=(0.016, 1.0), ridge=(0.016, 0.95))
    iron = solid('iron', P['iron'], noise_scale=12, noise_mix=0.6, rough=0.45, bump=0.6)
    with B.rigid('head'):
        a, b = h(-0.015, 0, 0.17), h(-0.03, 0, 0.27)
        C.limb(a, b, 0.018, 0.022, iron, sub=0, verts=10)
        C.limb(b, b + V((-0.004, 0, 0.04)), 0.026, 0.05, iron, sub=0, verts=14)
        for y in (1, -1):
            e = C.eye(h(0.066, 0.062 * y, 0.112), 0.0145 * q, P['eye'], 1.7)
            e.scale = (1.15, 0.7, 0.75)
    A1.fire(B, h(-0.034, 0, 0.3), (-0.12, 0, 1), 0.036, 0.24, 30, bone='head', name='eyefire')
    nail = solid('nail', (0.035, 0.025, 0.022), rough=0.35)
    for s in 'LR':
        K.hand(B, s, mul(dk, 1.3), skin, nail, size=1.5, claw=0.1, curl=0.45, spread=0.4)
        w = J['farm' + s][1]
        with B.rigid('farm' + s):
            for k in (0.0, 0.03):
                torus(w + V((0.0, 0, 0.035 + k)), 0.04, 0.008, gm, n=20, m=6)
    return B


WB = dict(root=(-0.03, 0, -0.02), pelvis=(4, -3, 0), belly=(6, 0, 0), chest=(10, 0, 0), neck=(6, 0, 0), head=(-14, 10, 0),
          hands={'L': (0.18, 0.33, 0.58), 'R': (0.22, -0.34, 0.62)}, elbows={'L': (-1, 0.5, 0), 'R': (-1, -0.5, 0)}, wrist={'L': (-20, 0, 0), 'R': (-20, 0, 0)},
          feet={'L': (0.06, 0.09, 0.073), 'R': (-0.06, -0.09, 0.073)})
GATK = [   # 두 손을 벌려 들었다가 앞으로 뻗어 불을 부른다 (얼굴을 가리지 않게 낮고 넓게)
    (0.42, dict(root=(-0.08, 0, 0.0), pelvis=(-2, -6, 0), belly=(-4, 0, 0), chest=(-8, -8, 0), neck=(2, 0, 0), head=(-2, 14, 0), hands={'L': (0.16, 0.5, 1.12), 'R': (0.12, -0.5, 1.16)}, elbows={'L': (-0.4, 1, -0.3), 'R': (-0.4, -1, -0.3)}, wrist={'L': (-50, 0, 0), 'R': (-50, 0, 0)})),
    (0.6, dict(root=(-0.06, 0, 0.0), pelvis=(-2, -6, 0), belly=(-4, 0, 0), chest=(-8, -8, 0), neck=(2, 0, 0), head=(-2, 14, 0), hands={'L': (0.18, 0.5, 1.16), 'R': (0.14, -0.5, 1.2)}, elbows={'L': (-0.4, 1, -0.3), 'R': (-0.4, -1, -0.3)}, wrist={'L': (-50, 0, 0), 'R': (-50, 0, 0)})),
    (0.76, dict(root=(0.06, 0, -0.05), pelvis=(10, 4, 0), belly=(8, 2, 0), chest=(14, 6, 0), neck=(8, 0, 0), head=(-20, -2, 0), hands={'L': (0.5, 0.4, 0.8), 'R': (0.5, -0.42, 0.78)}, elbows={'L': (-0.6, 1, -0.2), 'R': (-0.6, -1, -0.2)}, wrist={'L': (-64, 0, 0), 'R': (-64, 0, 0)}, feet={'L': (0.18, 0.09, 0.073), 'R': (-0.12, -0.09, 0.073)})),
    (0.88, dict(root=(0.06, 0, -0.05), pelvis=(10, 4, 0), belly=(8, 2, 0), chest=(14, 6, 0), neck=(8, 0, 0), head=(-20, -2, 0), hands={'L': (0.49, 0.4, 0.77), 'R': (0.49, -0.42, 0.75)}, elbows={'L': (-0.6, 1, -0.2), 'R': (-0.6, -1, -0.2)}, wrist={'L': (-64, 0, 0), 'R': (-64, 0, 0)}, feet={'L': (0.18, 0.09, 0.073), 'R': (-0.12, -0.09, 0.073)})),
]
dwitch_b_pose = biped(WB, GATK, stride=0.15, lift=0.06, duty=0.64, width=0.09, arms=(0.07, 0.07), bob=0.014, twist=5, nod=3, fall=P_.fall_back)


E_YEL, E_ORG, E_RED = A1.E_YEL, A1.E_ORG, A1.E_RED
FIRE = D(flesh=(0.07, 0.05, 0.045), ash=(0.17, 0.15, 0.14), lava=(1.0, 0.28, 0.03), iron=(0.085, 0.076, 0.072), hot=(0.34, 0.07, 0.025), cloth=(0.075, 0.035, 0.028), ember=(0.42, 0.1, 0.02))
MOBS = {
    'fire_sub': D(make=with_bones(fire_a, hang_bones), pose=fire_a_pose, tall=140, frame=(340, 300, 85), anims=ANIMS, pal=FIRE),
    'fire_b': D(make=fire_b, pose=fire_b_pose, tall=146, frame=(340, 300, 85), anims=ANIMS, pal=FIRE),
    'dwitch_a': D(make=dwitch_a, pose=dwitch_a_pose, tall=142, frame=(330, 300, 85), anims=ANIMS,
                  pal=D(cloth=(0.21, 0.02, 0.022), ember=(0.5, 0.12, 0.02), black=(0.036, 0.028, 0.034), flesh=(0.4, 0.33, 0.32), lip=(0.16, 0.012, 0.018), gold=(0.45, 0.27, 0.07), gem=(0.45, 0.02, 0.02), horn=(0.075, 0.05, 0.045), wax=(0.52, 0.44, 0.31), eye=E_RED)),
    'dwitch_sub': D(make=dwitch_b, pose=dwitch_b_pose, tall=142, frame=(330, 300, 85), anims=ANIMS,
                  pal=D(cloth=(0.05, 0.038, 0.042), fur=(0.1, 0.075, 0.066), muzzle=(0.2, 0.16, 0.14), beard=(0.2, 0.17, 0.15), red=(0.24, 0.02, 0.02), gold=(0.42, 0.26, 0.07), horn=(0.2, 0.155, 0.11), iron=(0.085, 0.075, 0.07), eye=E_ORG)),
}
