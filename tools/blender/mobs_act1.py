# 1장에서 처음 나오는 몹과 그 지역 변형: 해골 궁수, 타락한 사제, 부푼 시체, 뼈 주술사, 까마귀 떼
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import necro_minions as NM
import style
from mob_parts import W2, biped, lerp, mul, solid

V = Vector


# ───────────── 해골 궁수 ─────────────
def archer(P):
    r = P_.bow_rest(K.human_rest(sh=0.155, hip=0.08, torso=0.98, neck=0.09, spread=0.09))
    B = K.Body(r)
    bone = solid('bone', P['bone'], noise_scale=9, noise_mix=0.75, dark=0.38, bump=0.6)
    if P.get('glow'):
        pass
    wood, wrap, metal = solid('wood', P.get('wood', (0.13, 0.075, 0.04)), noise_scale=16), solid('wrap', (0.2, 0.14, 0.08)), NM.rusty('rust', P['metal'])
    cl = P_.cloth_mat()
    P_.skel_body(B, bone, hands='')
    J = B.rest
    cz, nz, hz, bz = (J[k][0].z for k in ('chest', 'neck', 'head', 'belly'))
    m = P_.M_(bone, P['eye'])
    with B.rigid('head'):
        S = NM.skull(m, bone, (0.05, 0, hz + 0.1), 0.118, (1, 0, 0), jaw=0.5, horn=P.get('horn', 0))
    f = P['cloth']
    kind = P['kind']
    if kind in ('hood', 'fur'):  # 어깨까지 내려오는 해진 두건
        c = V((0.03, 0, hz + 0.115))
        B.col = f
        B.ell('head', c, (0.135, 0.118, 0.13), k=0.03)
        B.path('head', [c + V((-0.04, 0, 0.07)), c + V((-0.13, 0, 0.09)), c + V((-0.2, 0, 0.03))], [0.08, 0.055, 0.012], k=0.04)
        B.cone('neck', c + V((-0.03, 0, -0.08)), (-0.01, 0, nz - 0.03), 0.1, 0.12, k=0.04)
        B.cone('chest', (-0.01, -0.12, nz - 0.04), (-0.01, 0.12, nz - 0.04), 0.07, 0.07, k=0.04)
        B.ell('head', c + V((0.13, 0, -0.035)), (0.15, 0.088, 0.115), k=0.012, op='-')
        B.build('hood', cell=0.0095, mat=cl, ao=(0.022, 0.85), ridge=(0.022, 0.5))
        if kind == 'fur':
            B.col = P['fur']
            for i in range(9):
                a = i / 8 * 3.6 + 1.34
                B.ell('chest', (math.cos(a) * 0.12 - 0.01, math.sin(a) * 0.175, nz - 0.03), (0.05, 0.05, 0.045), k=0.03, fur=0.07)
            B.build('ruff', cell=0.0115, mat=cl)
            B.tufts(420, lambda p: V((p[0] * 5, p[1] * 5, -0.5)), cl, width=0.011, dark=0.6, tip=1.4, seed=2)
    elif kind == 'turban':
        c = V((0.03, 0, hz + 0.15))
        B.col = f
        for i in range(4):
            B.ell('head', c + V((-0.012 * i, 0.01 * (-1) ** i, 0.028 * i)), (0.138 - 0.016 * i, 0.122 - 0.014 * i, 0.034), rot=(8 * (-1) ** i, -10, 0), k=0.008, col=mul(f, 1 - 0.12 * (i % 2)))
        B.path('neck', [c + V((-0.12, 0.03, -0.02)), c + V((-0.16, 0.06, -0.16)), c + V((-0.15, 0.08, -0.32))], [0.04, 0.035, 0.012], k=0.02)
        B.build('turban', cell=0.0085, mat=cl, ao=(0.016, 0.8))
        with B.rigid('head'):
            C.ball(c + V((0.135, 0, 0.045)), 0.024, solid('gold', (0.5, 0.3, 0.06), rough=0.35), sub=1)
        B.col = f
        B.cone('neck', (0.02, 0, nz + 0.03), (0, 0, nz - 0.02), 0.075, 0.1, k=0.03)
        B.cone('chest', (0, -0.12, nz - 0.04), (0, 0.12, nz - 0.04), 0.06, 0.06, k=0.04)
        B.build('scarf', cell=0.011, mat=cl, shade=P_.folds(9, 0.3, 30))
    # 가죽 조끼와 띠, 치맛자락
    with B.rigid('chest'):
        NM.rags([(nz - 0.05, 0.105, 0.165, 0), (cz + 0.08, 0.13, 0.165, 0.01), (cz - 0.05, 0.125, 0.155, 0.01)], solid('vest', P['vest'], noise_scale=9, bump=0.7), folds=5, depth=0.05, jag=0.12, seed=4, arc=(0.75, 5.5), thick=0.01)
        q = V((-0.16, 0.02, cz + 0.02))  # 화살통
        d = V((-0.1, -0.42, 1)).normalized()
        C.limb(q - d * 0.16, q + d * 0.24, 0.05, 0.062, solid('quiver', (0.12, 0.07, 0.04), bump=0.8), sub=0, verts=12)
        rnd = random.Random(3)
        for i in range(5):
            a = q + d * 0.2 + V((rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03), 0))
            e = a + d * rnd.uniform(0.12, 0.19)
            C.limb(a, e, 0.006, 0.006, wood, sub=0, verts=5)
            C.limb(e, e - d * 0.06, 0.017, 0.012, solid('fletch', P['fletch']), sub=0, verts=4)
        C.limb((0.115, 0.13, cz - 0.02), (0.09, -0.11, nz - 0.06), 0.014, 0.014, wrap, sub=0, verts=5)
    P_.skirt(B, [(bz + 0.02, 0.09, 0.12, 0), (bz - 0.06, 0.105, 0.14, 0), (bz - 0.2, 0.125, 0.16, 0.01)], f, cl, folds=6, jag=0.26, seed=7)
    g = P_.bone_fist(B, 'L', bone)
    P_.bow(B, g, wood, wrap, solid('string', (0.5, 0.46, 0.38)), metal)
    P_.bone_fist(B, 'R', bone)
    if P.get('ice'):
        icicles(B, P['ice'], [('chest', (-0.02, 0.17 * y, nz - 0.02), (-0.2, 0.7 * y, 0.8), 0.1) for y in (1, -1)] + [('chest', (-0.09, 0.05 * i, nz - 0.02 - 0.04 * abs(i)), (-0.8, 0.3 * i, 0.7), 0.13) for i in (-1, 0, 1)])
    return B


def icicles(B, col, spots, r=0.02):
    ice = style.material('ice', col, noise_scale=8, noise_mix=0.3, rough=0.2)
    for i, (bn, p, d, L) in enumerate(spots):
        with B.rigid(bn):
            p, d = V(p), V(d).normalized()
            C.limb(p - d * 0.02, p + d * L, r, 0.002, ice, sub=0, verts=5)
            s = V((d.y, -d.x, 0.4)).normalized()
            C.limb(p, p + (d + s * 0.7).normalized() * L * 0.55, r * 0.7, 0.002, ice, sub=0, verts=5)


def archer_extra(B, M, act, t):
    d = 0.0
    if act == 'a1':  # 활을 세워 듦 (쉬는 자세의 +X = 활 위쪽, -Z = 쏘는 쪽)
        w, k = B.rest['handL']
        at = M['handL'] @ w
        f = (at - M['handR'] @ B.rest['handR'][0]).normalized() if t < 0.7 else V((1, 0.05, -0.05)).normalized()
        up = (V((-0.12, -0.3, 1)) - f * V((-0.12, -0.3, 1)).dot(f)).normalized()
        R = Matrix((up, up.cross(f) * 1.0, -f)).transposed()
        M['handL'] = Matrix.Translation(at) @ R.to_4x4() @ Matrix.Translation(-w)
    if act == 'a1' and t < 0.7:
        d = max(0, min(1, (t - 0.08) / 0.32))
    return P_.bow_string(B, M, d, act == 'a1' and t < 0.7)


A_BASE = dict(root=(-0.02, 0, -0.04), pelvis=(4, -14, 0), belly=(4, -4, 0), chest=(6, -8, 0), head=(-18, 20, 0),
              hands={'L': (0.34, 0.2, 0.7), 'R': (0.16, -0.3, 0.66)}, elbows={'L': (-0.4, 1, -0.3), 'R': (-0.7, -1, -0.1)}, wrist={'L': (-14, 0, 0), 'R': (-20, 0, 0)})
_draw = dict(root=(-0.05, 0, -0.05), pelvis=(-2, -40, 0), belly=(-2, -14, 0), chest=(-2, -20, 0), head=(-4, 64, 0), feet={'L': (0.16, 0.1, 0.07), 'R': (-0.18, -0.12, 0.07)})
archer_pose = biped(A_BASE, [
    (0.2, {**_draw, 'hands': {'L': (0.52, 0.12, 1.0), 'R': (0.2, -0.04, 1.0)}, 'elbows': {'L': (0, 1, -0.6), 'R': (-0.6, -1, 0.3)}, 'wrist': {'L': (0, 0, 0), 'R': (0, 0, 0)}}),
    (0.42, {**_draw, 'hands': {'L': (0.56, 0.1, 1.06), 'R': (-0.02, -0.06, 1.12)}, 'elbows': {'L': (0, 1, -0.6), 'R': (-1, -0.6, 0.3)}, 'wrist': {'L': (0, 0, 0), 'R': (0, 0, 0)}}),
    (0.68, {**_draw, 'hands': {'L': (0.56, 0.1, 1.06), 'R': (-0.04, -0.06, 1.12)}, 'elbows': {'L': (0, 1, -0.6), 'R': (-1, -0.6, 0.3)}, 'wrist': {'L': (0, 0, 0), 'R': (0, 0, 0)}}),
    (0.76, {**_draw, 'chest': (-6, -30, 0), 'hands': {'L': (0.56, 0.12, 1.03), 'R': (-0.16, -0.34, 1.12)}, 'elbows': {'L': (0, 1, -0.6), 'R': (-1, -0.3, 0.2)}, 'wrist': {'L': (6, 0, 0), 'R': (0, 0, 0)}}),
], arms=(0.05, 0.13), width=0.09, fall='scatter', extra=archer_extra)


# ───────────── 타락한 사제 ─────────────
def cultist(P):
    r = K.human_rest(sh=0.15, hip=0.08, arm=0.96, torso=1.0, neck=0.1, spread=0.1)
    B = K.Body(r)
    cl = P_.cloth_mat()
    skin = K.flesh_mat('skin', noise=9, mix=0.5)
    nail = solid('nail', (0.2, 0.17, 0.12))
    f = P['cloth']
    J = B.rest
    pz, bz, cz, nz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck'))
    P_.robe_top(B, f, cl, trim=P['trim'], sleeve=0.078)
    P_.skirt(B, [(bz + 0.0, 0.122, 0.145, 0), (pz - 0.08, 0.135, 0.165, 0), (0.3, 0.16, 0.19, 0.0), (0.13, 0.19, 0.22, -0.01)], f, cl, folds=8, jag=0.14, seed=5, depth=0.12, dirt=P['dirt'])
    c = P_.hood(B, f, cl, q=1.04, tip=0.12, eye=P['eye'], eye_r=0.0135, trim=P['trim'])
    # 앞자락 띠 + 허리 밧줄 + 뼈 부적
    with B.rigid('chest'):
        gold = solid('charm', P['charm'], rough=0.45)
        for i in range(7):
            a = -1.0 + i / 6 * 2.0
            C.ball((0.075 + 0.055 * math.cos(a), 0.105 * math.sin(a), nz - 0.07 - 0.1 * math.cos(a)), 0.014, gold, sub=0)
        C.ball((0.14, 0, nz - 0.2), 0.03, gold, scale=(0.5, 1, 1.2), sub=1)
    with B.rigid('pelvis'):
        rope = solid('rope', (0.24, 0.18, 0.1))
        for i in range(20):
            a = i / 20 * W2
            C.ball((0.125 * math.cos(a), 0.148 * math.sin(a), bz - 0.005), 0.017, rope, scale=(1, 1, 0.8), sub=0)
        C.chain([(0.125, 0.04, bz - 0.01), (0.15, 0.05, bz - 0.14), (0.155, 0.045, bz - 0.27)], [0.012, 0.011, 0.014], rope)
    if P.get('horn'):
        hm = solid('horn', P['horn'], noise_scale=10, bump=0.7)
        with B.rigid('head'):
            for y in (1, -1):
                C.chain([c + V((0.0, 0.075 * y, 0.08)), c + V((-0.02, 0.15 * y, 0.15)), c + V((-0.0, 0.17 * y, 0.25)), c + V((0.06, 0.14 * y, 0.32))], [0.03, 0.025, 0.017, 0.003], hm, joints=False)
    K.hand(B, 'L', P['flesh'], skin, nail, size=1.05, claw=0.035, curl=0.4)
    g = K.fist(B, 'R', P['flesh'], skin, size=1.05)
    with B.rigid('handR'):
        if P['weapon'] == 'dagger':  # 굽은 제물 칼
            iron = NM.rusty('iron', (0.3, 0.27, 0.24))
            C.limb(g + V((-0.06, 0, 0)), g + V((0.05, 0, 0)), 0.014, 0.014, rope, sub=0)
            C.limb(g + V((0.055, -0.035, 0)), g + V((0.055, 0.035, 0)), 0.011, 0.011, iron, sub=0)
            vs, fs = [], []
            for i in range(9):
                t = i / 8
                x, z = 0.06 + 0.3 * t, 0.05 * math.sin(t * W2) * (1 - t * 0.3)
                w = 0.026 * (1 - t ** 3) + 0.001
                vs += [g + V((x, 0, z + w)), g + V((x, 0.006, z)), g + V((x, 0, z - w)), g + V((x, -0.006, z))]
            for i in range(8):
                for k in range(4):
                    a, b = i * 4 + k, i * 4 + (k + 1) % 4
                    fs.append((a, b, b + 4, a + 4))
            NM.mesh('blade', vs, fs, iron, smooth=False)
        else:  # 화로 지팡이
            wood = solid('wood', (0.07, 0.04, 0.03), noise_scale=16)
            iron = solid('iron', (0.1, 0.075, 0.065), rough=0.5)
            e = P_.staff(wood, g, up=0.62, down=0.62)
            for i in range(5):
                a = i / 5 * W2
                n = V((0, math.cos(a), math.sin(a)))
                C.chain([e, e + V((0.05, 0, 0)) + n * 0.07, e + V((0.15, 0, 0)) + n * 0.062], [0.012, 0.011, 0.003], iron, joints=False)
            C.ball(e + V((0.05, 0, 0)), 0.05, style.material('coal', (0.05, 0.015, 0.01)), sub=1)
    if P['weapon'] == 'staff':
        fire(B, e + V((0.05, 0, 0)), (1, 0, 0), 0.05, 0.2, 40, bone='handR')
    return B


def fire(B, p, d, r, L, n, bone, col=(1.0, 0.32, 0.05), seed=3, name='eyefire'):
    """불꽃: p 에서 d 쪽으로 타오름 (밑은 노랗고 끝은 붉다)"""
    p, d = V(p), V(d).normalized()
    B.ell(bone, p, (r, r, r), k=0.02, col=col, fur=L)
    B.build('core', cell=max(0.008, r / 6), mat=P_.flames(name + 'c', 0.9), ao=(0.01, 0.0), ridge=(0.01, 0.0))
    B.last['fur'] = np.where((B.last['nor'] @ np.array(d)) > -0.2, L, 0.0).astype(np.float32)
    o = B.tufts(n, lambda q: d * 2.2, P_.flames(name, 1.0), width=r * 0.3, seed=seed, dark=1.0, tip=1.0, jitter=0.25, lift=0.25)
    a = o.data.attributes['Col'].data
    k = np.empty(len(a) * 4, np.float32)
    a.foreach_get('color', k)
    k = k.reshape(-1, 6, 4)
    k[:, :3, :3] = np.minimum(np.array(col) * np.array([1.0, 1.75, 1.8]), 1)
    k[:, 3:5, :3] = np.array(col) * np.array([0.95, 0.85, 0.7])
    k[:, 5, :3] = np.array(col) * np.array([0.5, 0.26, 0.2])
    a.foreach_set('color', k.ravel())


C_BASE = dict(root=(-0.03, 0, -0.03), pelvis=(4, 0, 0), belly=(8, 0, 0), chest=(14, 0, 0), head=(-12, 0, 0),
              hands={'L': (0.32, 0.2, 0.86), 'R': (0.28, -0.24, 0.8)}, elbows={'L': (-0.4, 1, -0.7), 'R': (-0.4, -1, -0.7)}, wrist={'L': (-30, 0, 0), 'R': (-10, 0, 0)})
cultist_pose = biped(C_BASE, [
    (0.42, dict(root=(-0.08, 0, 0.0), pelvis=(-2, -6, 0), belly=(-6, 0, 0), chest=(-10, -6, 0), head=(6, 6, 0), hands={'L': (0.26, 0.36, 1.32), 'R': (0.2, -0.36, 1.3)}, elbows={'L': (0, 1, -0.4), 'R': (0, -1, -0.4)}, wrist={'L': (-10, 0, 0), 'R': (30, 0, 0)})),
    (0.6, dict(root=(-0.06, 0, 0.0), belly=(-4, 0, 0), chest=(-6, -4, 0), head=(4, 4, 0), hands={'L': (0.34, 0.3, 1.3), 'R': (0.28, -0.32, 1.28)}, elbows={'L': (0, 1, -0.4), 'R': (0, -1, -0.4)}, wrist={'L': (-10, 0, 0), 'R': (30, 0, 0)})),
    (0.74, dict(root=(0.05, 0, -0.06), pelvis=(8, 6, 0), belly=(12, 0, 0), chest=(18, 8, 0), head=(-20, -8, 0), hands={'L': (0.52, 0.2, 0.98), 'R': (0.5, -0.12, 0.96)}, wrist={'L': (-40, 0, 0), 'R': (66, 0, 0)}, feet={'L': (0.2, 0.11, 0.07), 'R': (-0.16, -0.11, 0.07)})),
    (0.86, dict(root=(0.05, 0, -0.06), pelvis=(8, 6, 0), belly=(12, 0, 0), chest=(16, 8, 0), head=(-20, -8, 0), hands={'L': (0.5, 0.2, 0.92), 'R': (0.48, -0.12, 0.9)}, wrist={'L': (-40, 0, 0), 'R': (66, 0, 0)}, feet={'L': (0.2, 0.11, 0.07), 'R': (-0.16, -0.11, 0.07)})),
], stride=0.16, lift=0.07, arms=(0.05, 0.05), twist=6, fall=P_.fall_back)
flame_pose = biped({**C_BASE, 'hands': {'L': (0.3, 0.2, 0.8), 'R': (0.26, -0.4, 0.74)}, 'wrist': {'L': (-30, 0, 0), 'R': (-22, 0, 14)}}, [
    (0.42, dict(root=(-0.08, 0, 0.0), belly=(-6, 0, 0), chest=(-8, -10, 0), head=(4, 10, 0), hands={'L': (0.36, 0.3, 1.16), 'R': (0.22, -0.36, 1.12)}, wrist={'L': (-40, 0, 0), 'R': (-40, 0, 0)})),
    (0.6, dict(root=(-0.06, 0, 0.0), belly=(-4, 0, 0), chest=(-6, -8, 0), head=(4, 8, 0), hands={'L': (0.36, 0.3, 1.2), 'R': (0.26, -0.36, 1.16)}, wrist={'L': (-40, 0, 0), 'R': (-30, 0, 0)})),
    (0.74, dict(root=(0.05, 0, -0.06), pelvis=(8, 8, 0), belly=(12, 0, 0), chest=(16, 12, 0), head=(-20, -12, 0), hands={'L': (0.16, 0.36, 0.8), 'R': (0.52, -0.16, 0.92)}, wrist={'L': (-20, 0, 0), 'R': (52, 0, 0)})),
    (0.86, dict(root=(0.05, 0, -0.06), pelvis=(8, 8, 0), belly=(12, 0, 0), chest=(16, 12, 0), head=(-20, -12, 0), hands={'L': (0.16, 0.36, 0.8), 'R': (0.5, -0.16, 0.88)}, wrist={'L': (-20, 0, 0), 'R': (52, 0, 0)})),
], stride=0.16, lift=0.07, arms=(0.05, 0.04), twist=6, fall=P_.fall_back)


# ───────────── 부푼 시체 ─────────────
def bandage(k=0.036, dark=0.4):
    """붕대 감은 무늬"""
    def f(v, n, c):
        a = np.arctan2(v[:, 1], v[:, 0])
        q = v[:, 2] / k + 0.35 * np.sin(a * 2 + v[:, 2] * 9) + 0.6 * np.sin(v[:, 1] * 14)
        fr, i = q % 1, np.floor(q)
        tone = 0.8 + 0.32 * (np.sin(i * 12.9898) * 43758.5453 % 1)
        return c * (tone * np.where(fr < 0.2, dark, 1.0) * np.where(fr > 0.86, 1.16, 1.0))[:, None]
    return f


def bloater(P):
    r = K.human_rest(sh=0.21, hip=0.13, arm=0.98, torso=1.12, leg=0.7, neck=0.03, spread=0.17)
    B = K.Body(r)
    kind = P['kind']
    skin = K.flesh_mat('skin', noise=7, mix=0.5, bump=0.7, rough=0.42, spec=0.4)
    if P.get('lava'):
        P_.cracks(skin, P['lava'], 1.7, scale=6, width=0.055)
    f, bl = P['flesh'], P['belly']
    nail = solid('nail', P.get('nail', (0.16, 0.13, 0.09)))
    K.anatomy(B, f, bulk=1.42, shin_col=mul(f, 0.75))
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    mid = (bz + cz) / 2
    B.ell('belly', (0.1, 0, mid + 0.01), (0.27, 0.29, 0.27), k=0.07, col=bl)     # 터질 듯한 배
    B.ell('belly', (0.12, 0, mid - 0.13), (0.22, 0.24, 0.15), k=0.06, col=bl)
    B.ell('chest', (0.05, 0, cz + 0.16), (0.19, 0.24, 0.15), k=0.06)
    B.ell('chest', (-0.1, 0, nz - 0.07), (0.15, 0.2, 0.13), k=0.06)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        B.ell('uarm' + s, a.lerp(b, 0.3), (0.085, 0.08, 0.12), k=0.04)
        a, b = J['farm' + s]
        B.ell('farm' + s, a.lerp(b, 0.5), (0.062, 0.06, 0.12), k=0.04)
        a, b = J['shin' + s]
        B.cone('shin' + s, a, b, 0.075, 0.066, k=0.04)
        a, b = J['thigh' + s]
        B.cone('thigh' + s, a, b, 0.11, 0.085, k=0.05)
    B.ell('belly', (0.375, 0, mid - 0.05), (0.02, 0.022, 0.026), k=0.02, op='-')
    # 물집
    rnd = random.Random(P.get('seed', 5))
    boil = P['boil']
    for i in range(P.get('boils', 17)):
        a, e = rnd.uniform(-1.9, 1.5), rnd.uniform(-0.7, 1.1)
        big = rnd.uniform(0.034, 0.068)
        c = V((0.1 + 0.265 * math.cos(a) * math.cos(e), 0.285 * math.sin(a) * math.cos(e), mid + 0.27 * math.sin(e)))
        if c.z > cz + 0.12:
            c += V((-0.05, 0, 0.05))
        B.ell('belly' if c.z < cz else 'chest', c, (big, big, big * 0.9), k=0.012, col=boil)
    # 머리: 살에 파묻힌 부은 얼굴
    q = 1.1
    h = lambda x, y, z: (0.07 + x * q, y * q, hz - 0.0 + z * q)  # noqa: E731
    B.col = f
    B.ell('head', h(0.02, 0, 0.09), (0.105 * q, 0.095 * q, 0.1 * q), k=0.03)
    B.ell('head', h(0.03, 0, 0.02), (0.11 * q, 0.115 * q, 0.07 * q), k=0.05)
    B.ell('head', h(-0.02, 0, -0.03), (0.13 * q, 0.15 * q, 0.06 * q), k=0.05)
    for y in (1, -1):
        B.ell('head', h(0.1, 0.05 * y, 0.055), (0.04 * q, 0.042 * q, 0.036 * q), k=0.02, col=bl)
        B.cone('head', h(0.115, 0.014 * y, 0.112), h(0.08, 0.075 * y, 0.125 + 0.012 * y), 0.02 * q, 0.02 * q, k=0.012)
        B.ell('head', h(0.115, 0.043 * y, 0.092), (0.02 * q, 0.018 * q, 0.011 * q), k=0.008, op='-')
    B.ell('head', h(0.135, 0, 0.065), (0.018, 0.014, 0.014), k=0.008, op='-')
    B.ell('head', h(0.135, 0, 0.0), (0.06 * q, 0.05 * q, 0.034 * q), k=0.012, op='-')
    shade = bandage(0.045) if kind == 'wrap' else None
    B.build('body', cell=0.0135, mat=skin, ao=(0.035, 0.85), ridge=(0.035, 0.5), shade=shade)
    dark = style.material('mouth', (0.05, 0.012, 0.008), noise_mix=0.1)
    with B.rigid('head'):
        C.ball(h(0.075, 0, 0.0), 0.055 * q, dark, scale=(1.0, 0.95, 0.75), sub=0)
        for i in range(6):
            a = (i / 5 - 0.5) * 2.0
            p = V(h(0.092 + 0.042 * math.cos(a), 0.046 * math.sin(a), 0.026 if i % 2 else -0.03))
            C.limb(p, p + V((0.004, 0, -0.026 if i % 2 else 0.026)), 0.0095, 0.002, solid('tooth', (0.42, 0.36, 0.22)), sub=0, verts=5)
        for y in (1, -1):
            e = C.eye(h(0.108, 0.043 * y, 0.092), 0.0125 * q * (1 if y > 0 else 0.8), P['eye'], 1.6)
            e.scale = (0.7, 1.2, 0.7)
    for s in 'LR':
        K.hand(B, s, mul(f, 0.7), skin, nail, size=1.4, claw=0.05, curl=0.5, thick=1.35, cell=0.0095, fingers=3)
        K.toes(B, s, nail, size=1.7, claw=0.035)
    cl = P_.cloth_mat()
    P_.skirt(B, [(bz - 0.05, 0.2, 0.22, 0.03), (bz - 0.12, 0.2, 0.235, 0.03), (bz - 0.24, 0.2, 0.25, 0.02)], P['cloth'], cl, folds=6, jag=0.24, seed=3)
    if kind == 'fungus':  # 등에 자란 버섯
        cap, stem = solid('cap', (0.3, 0.15, 0.06), noise_scale=14, bump=0.7), solid('stem', (0.34, 0.31, 0.2))
        with B.rigid('chest'):
            for i in range(9):
                a = rnd.uniform(-1.3, 1.3)
                p = V((-0.12 - 0.12 * math.cos(a), 0.22 * math.sin(a), nz - 0.06 + rnd.uniform(-0.1, 0.05)))
                d = V((-0.7 * math.cos(a), 0.6 * math.sin(a), 0.8)).normalized()
                L, R = rnd.uniform(0.05, 0.1), rnd.uniform(0.035, 0.06)
                C.limb(p - d * 0.03, p + d * L, 0.013, 0.011, stem, sub=0, verts=6)
                o = C.ball(p + d * L, R, cap, scale=(1, 1, 0.5), sub=1)
                o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    elif kind == 'ice':
        sp = []
        for i in range(16):
            a, e = rnd.uniform(1.2, 5.1), rnd.uniform(-0.2, 1.0)
            n = V((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
            sp.append(('chest' if e > 0.2 else 'belly', V((-0.02, 0, mid + 0.1)) + V((n.x * 0.24, n.y * 0.27, n.z * 0.33)), n + V((0, 0, 0.35)), rnd.uniform(0.1, 0.22)))
        for i in range(6):
            a, e = rnd.uniform(-0.9, 0.9), rnd.uniform(-0.4, 0.6)
            n = V((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
            sp.append(('belly', V((0.1, 0, mid)) + V((n.x * 0.26, n.y * 0.28, n.z * 0.26)), n, rnd.uniform(0.07, 0.12)))
        icicles(B, P['ice'], sp, r=0.032)
    elif kind == 'burn':
        fire(B, (-0.09, 0, nz - 0.02), (-0.35, 0, 1), 0.12, 0.26, 90, bone='chest')
        for y in (1, -1):
            fire(B, V(J['uarm' + ('L' if y > 0 else 'R')][0]) + V((0, 0.02 * y, 0.05)), (-0.2, 0.2 * y, 1), 0.06, 0.17, 34, bone='uarm' + ('L' if y > 0 else 'R'), seed=5 + y, name='eyefire' + 'ab'[y > 0])
    return B


BL_BASE = dict(root=(-0.04, 0, -0.03), pelvis=(-4, 0, 0), belly=(-2, 0, 0), chest=(4, 0, 0), head=(-6, 8, 8), jaw=0,
               hands={'L': (0.3, 0.46, 0.5), 'R': (0.26, -0.46, 0.5)}, elbows={'L': (-0.7, 1, 0.1), 'R': (-0.7, -1, 0.1)}, wrist={'L': (-10, 0, 0), 'R': (-10, 0, 0)}, feet={'L': (0.1, 0.18, 0.05), 'R': (-0.08, -0.18, 0.05)})
bloater_pose = biped(BL_BASE, [
    (0.45, dict(root=(-0.12, 0, 0.0), pelvis=(-12, -8, 0), belly=(-10, 0, 0), chest=(-8, -10, 0), head=(4, 10, 0), hands={'L': (0.3, 0.42, 1.0), 'R': (0.2, -0.5, 1.02)}, elbows={'L': (-0.3, 1, 0), 'R': (-0.3, -1, 0)})),
    (0.74, dict(root=(0.12, 0, -0.06), pelvis=(10, 8, 0), belly=(12, 0, 0), chest=(14, 8, 0), head=(-20, -8, 0), hands={'L': (0.62, 0.22, 0.62), 'R': (0.6, -0.2, 0.6)}, feet={'L': (0.22, 0.18, 0.05), 'R': (-0.14, -0.18, 0.05)})),
    (0.86, dict(root=(0.12, 0, -0.06), pelvis=(10, 8, 0), belly=(12, 0, 0), chest=(14, 8, 0), head=(-20, -8, 0), hands={'L': (0.6, 0.22, 0.52), 'R': (0.58, -0.2, 0.5)}, feet={'L': (0.22, 0.18, 0.05), 'R': (-0.14, -0.18, 0.05)})),
], stride=0.12, lift=0.06, duty=0.64, width=0.18, arms=(0.1, 0.1), twist=6, nod=10, bob=0.022)


# ───────────── 뼈 주술사 ─────────────
def shaman(P):
    r = K.human_rest(sh=0.155, hip=0.08, arm=1.02, torso=0.96, leg=0.84, neck=0.1, spread=0.11)
    B = K.Body(r)
    kind = P['kind']
    cl = P_.cloth_mat()
    skin = K.flesh_mat('skin', noise=9, mix=0.5)
    bone = solid('bone', P['bone'], noise_scale=9, noise_mix=0.7, dark=0.4, bump=0.6)
    nail = solid('nail', mul(P['bone'], 0.7))
    f = P['cloth']
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    P_.robe_top(B, f, cl, bulk=0.98, trim=P['trim'], sleeve=0.066)
    P_.skirt(B, [(bz + 0.0, 0.12, 0.14, 0), (pz - 0.06, 0.135, 0.165, 0), (0.28, 0.17, 0.2, 0.0), (0.16, 0.19, 0.22, -0.01)], f, cl, folds=7, jag=0.22, seed=9, depth=0.15, dirt=P['dirt'])
    # 털·깃 목도리
    B.col = P['fur']
    for i in range(12):
        a = i / 12 * W2
        B.ell('chest', (math.cos(a) * 0.105 - 0.015, math.sin(a) * 0.17, nz - 0.045 - 0.02 * math.cos(a)), (0.055, 0.055, 0.05), k=0.03, fur=0.11)
    B.cone('neck', (0, 0, nz - 0.03), (0.02, 0, hz + 0.05), 0.07, 0.06, k=0.03, col=mul(P['fur'], 0.6))
    B.build('ruff', cell=0.012, mat=cl)
    B.tufts(620, lambda p: V((p[0] * 4, p[1] * 4, -0.9)), cl, width=0.013, dark=0.5, tip=1.6, jitter=0.25, lift=0.3, seed=2)
    # 짐승 뼈 가면
    m = P_.M_(bone, P['eye'])
    with B.rigid('head'):
        C.ball((0.0, 0, hz + 0.1), 0.108, solid('wrap', mul(f, 0.7)), scale=(1.05, 0.95, 1.05), sub=1)
        S = NM.skull(m, bone, (0.055, 0, hz + 0.095), 0.125, (1, 0, -0.12), jaw=0.35, horn=1.25 if kind == 'hell' else 0, fangs=1.4)
        top = V((0.02, 0, hz + 0.19))
        hm = solid('antler', P['horn'], noise_scale=12, bump=0.7)
        if kind == 'antler':
            for y in (1, -1):
                pts = [top + V((0, 0.05 * y, 0)), top + V((-0.03, 0.14 * y, 0.09)), top + V((-0.02, 0.2 * y, 0.21)), top + V((0.04, 0.2 * y, 0.33))]
                C.chain(pts, [0.02, 0.017, 0.013, 0.003], hm, joints=False)
                for i, (d, L) in enumerate(((V((0.7, 0.2 * y, 0.6)), 0.13), (V((0.4, 0.8 * y, 0.5)), 0.14), (V((-0.5, 0.4 * y, 0.8)), 0.12))):
                    p = pts[1].lerp(pts[2], i * 0.5)
                    C.limb(p, p + d.normalized() * L, 0.012, 0.002, hm, sub=0, verts=5)
        elif kind == 'ram':
            for y in (1, -1):
                pts = []
                for i in range(9):
                    a = -0.6 + i * 0.62
                    rr = 0.105 - i * 0.007
                    pts.append(top + V((-0.03 - math.cos(a + 1.2) * rr * 0.9 + 0.02, (0.075 + i * 0.016) * y, -0.07 + math.sin(a + 1.2) * rr)))
                C.chain(pts, [0.036 - i * 0.0036 for i in range(9)], hm, joints=False)
            gold = solid('gold', (0.5, 0.3, 0.06), rough=0.35)
            C.limb(top + V((0.075, -0.06, 0.0)), top + V((0.075, 0.06, 0.0)), 0.016, 0.016, gold, sub=0)
        elif kind == 'spore':  # 더듬이와 버섯
            for y in (1, -1):
                C.chain([top + V((0.05, 0.035 * y, -0.02)), top + V((0.1, 0.08 * y, 0.13)), top + V((0.19, 0.12 * y, 0.17))], [0.014, 0.01, 0.004], hm, joints=False)
                C.ball(top + V((0.19, 0.12 * y, 0.17)), 0.018, hm, sub=0)
            cap = solid('cap', (0.3, 0.13, 0.06), noise_scale=14)
            for i, (x, y, z, q) in enumerate(((-0.05, 0.05, 0.03, 0.06), (-0.08, -0.05, 0.02, 0.075), (0.0, -0.01, 0.06, 0.05), (-0.1, 0.01, -0.03, 0.055))):
                C.limb(top + V((x, y, z - 0.05)), top + V((x, y, z + 0.03)), 0.014, 0.012, bone, sub=0, verts=6)
                C.ball(top + V((x, y, z + 0.03)), q, cap, scale=(1, 1, 0.5), sub=1)
        elif kind == 'ice':
            ice = style.material('ice', P['ice'], noise_scale=8, noise_mix=0.3, rough=0.2)
            for i in range(7):
                a = -1.9 + i * 0.63
                d = V((math.cos(a) * 0.35 - 0.2, math.sin(a) * 0.55, 1)).normalized()
                C.limb(top + V((math.cos(a) * 0.06 - 0.03, math.sin(a) * 0.08, -0.03)), top + d * (0.24 if i % 2 else 0.16), 0.024, 0.002, ice, sub=0, verts=5)
    # 뼈 목걸이
    with B.rigid('chest'):
        for i in range(7):
            a = -1.05 + i / 6 * 2.1
            p = V((0.09 + 0.07 * math.cos(a), 0.135 * math.sin(a), nz - 0.1 - 0.08 * math.cos(a)))
            C.limb(p, p + V((0.012, 0, -0.065)), 0.012, 0.002, bone, sub=0, verts=5)
    with B.rigid('pelvis'):
        rope = solid('rope', (0.2, 0.15, 0.09))
        for i in range(18):
            a = i / 18 * W2
            C.ball((0.125 * math.cos(a), 0.145 * math.sin(a), bz - 0.005), 0.017, rope, sub=0)
        for y in (0.07, -0.08):
            C.limb((0.13, y, bz - 0.02), (0.155, y * 1.1, bz - 0.15), 0.006, 0.006, rope, sub=0, verts=4)
            C.ball((0.16, y * 1.1, bz - 0.17), 0.03, bone, scale=(0.9, 0.8, 1.1), sub=1)
    K.hand(B, 'L', P['flesh'], skin, nail, size=1.15, claw=0.06, curl=0.5)
    g = K.fist(B, 'R', P['flesh'], skin, size=1.1)
    with B.rigid('handR'):
        wood = solid('wood', P.get('wood', (0.1, 0.065, 0.04)), noise_scale=16, bump=0.8)
        e = P_.staff(wood, g, up=0.66, down=0.55, r=0.018)
        NM.skull(P_.M_(bone, P['eye']), bone, e + V((0.06, 0, -0.01)), 0.075, (0.12, 0, -1), jaw=0.4, horn=0)
        for y in (1, -1):
            C.chain([e, e + V((0.05, 0.08 * y, 0.0)), e + V((0.17, 0.09 * y, 0.0))], [0.014, 0.012, 0.003], wood, joints=False)
        for i in range(3):  # 매달린 깃털
            p = e + V((-0.05 - i * 0.05, 0, -0.01))
            C.limb(p, p + V((-0.03, 0.05 * (i - 1), -0.13)), 0.013, 0.002, solid('feather', P['trim']), sub=0, verts=4)
    if kind == 'hell':
        fire(B, e + V((0.1, 0, 0.03)), (1, 0, 0), 0.035, 0.17, 30, bone='handR')
    return B


shaman_pose = biped(dict(root=(-0.05, 0, -0.05), pelvis=(8, 0, 0), belly=(14, 0, 0), chest=(20, 0, 0), head=(-34, 0, 0),
                         hands={'L': (0.34, 0.26, 0.7), 'R': (0.24, -0.42, 0.68)}, elbows={'L': (-0.5, 1, -0.2), 'R': (-0.6, -1, -0.2)}, wrist={'L': (-30, 0, 0), 'R': (-26, 0, 16)}), [
    (0.42, dict(root=(-0.08, 0, 0.0), pelvis=(0, -6, 0), belly=(-2, 0, 0), chest=(0, -8, 0), head=(-10, 10, 0), hands={'L': (0.36, 0.36, 1.1), 'R': (0.24, -0.3, 1.02)}, wrist={'L': (-60, 0, 0), 'R': (-50, 0, 0)})),
    (0.6, dict(root=(-0.07, 0, 0.01), belly=(-2, 0, 0), chest=(0, -6, 0), head=(-8, 8, 0), hands={'L': (0.36, 0.36, 1.14), 'R': (0.26, -0.3, 1.08)}, wrist={'L': (-60, 0, 0), 'R': (-42, 0, 0)})),
    (0.74, dict(root=(0.04, 0, -0.08), pelvis=(12, 8, 0), belly=(16, 0, 0), chest=(22, 10, 0), head=(-38, -10, 0), hands={'L': (0.14, 0.4, 0.72), 'R': (0.54, -0.18, 0.76)}, wrist={'L': (-20, 0, 0), 'R': (46, 0, 0)}, feet={'L': (0.2, 0.11, 0.07), 'R': (-0.16, -0.11, 0.07)})),
    (0.86, dict(root=(0.04, 0, -0.08), pelvis=(12, 8, 0), belly=(16, 0, 0), chest=(22, 10, 0), head=(-38, -10, 0), hands={'L': (0.14, 0.4, 0.72), 'R': (0.52, -0.18, 0.72)}, wrist={'L': (-20, 0, 0), 'R': (46, 0, 0)}, feet={'L': (0.2, 0.11, 0.07), 'R': (-0.16, -0.11, 0.07)})),
], stride=0.15, lift=0.07, arms=(0.06, 0.05), twist=6, fall=P_.fall_back)


# ───────────── 까마귀 떼 (세 마리) ─────────────
CROWS = [((0.14, 0.06, 0.84), 1.05, 0.0), ((-0.16, 0.5, 0.5), 0.92, 0.37), ((-0.34, -0.42, 0.96), 0.9, 0.68)]


def crows(P):
    r = {}
    for i, (c, s, _) in enumerate(CROWS):
        c = V(c)
        r[f'b{i}'] = (c + V((-0.12, 0, 0)) * s, c + V((0.12, 0, 0.02)) * s)
        for n, y in (('L', 1), ('R', -1)):
            r[f'u{i}{n}'] = (c + V((0.05, 0.04 * y, 0.035)) * s, c + V((0.03, 0.19 * y, 0.04)) * s)
            r[f'v{i}{n}'] = (c + V((0.03, 0.19 * y, 0.04)) * s, c + V((-0.03, 0.4 * y, 0.03)) * s)
    B = K.Body(r)
    fm = K.flesh_mat('plume', noise=16, mix=0.35, bump=0.5, rough=0.45, spec=0.35)
    beak = solid('beak', (0.16, 0.13, 0.1), rough=0.4)
    f = P['feather']
    B.col = f
    for i, (c, s, _) in enumerate(CROWS):
        c, b = V(c), f'b{i}'
        q = lambda x, y, z: c + V((x, y, z)) * s  # noqa: E731,B023
        B.ell(b, q(0, 0, 0), (0.125 * s, 0.062 * s, 0.06 * s), rot=(0, -8, 0), k=0.03, fur=0.05)
        B.ell(b, q(0.13, 0, 0.055), (0.05 * s, 0.042 * s, 0.042 * s), k=0.03, fur=0.03)
        B.path(b, [q(-0.1, 0, 0.0), q(-0.24, 0, 0.0)], [0.03 * s, 0.03 * s], k=0.03, fur=0.09)
        for n, y in (('L', 1), ('R', -1)):
            B.path(f'u{i}{n}', [q(0.05, 0.03 * y, 0.035), q(0.055, 0.2 * y, 0.045)], [0.026 * s, 0.019 * s], k=0.02, fur=0.17)
            B.path(f'v{i}{n}', [q(0.055, 0.2 * y, 0.045), q(-0.01, 0.38 * y, 0.035)], [0.019 * s, 0.01 * s], k=0.02, fur=0.2)
        with B.rigid(b):
            C.limb(q(0.165, 0, 0.052), q(0.255, 0, 0.032), 0.021 * s, 0.003 * s, beak, sub=0, verts=6)
            for y in (1, -1):
                C.eye(q(0.155, 0.032 * y, 0.066), 0.0105 * s, P['eye'], 1.7)
                C.chain([q(-0.03, 0.02 * y, -0.05), q(-0.09, 0.022 * y, -0.085), q(-0.07, 0.022 * y, -0.12)], [0.008 * s, 0.006 * s, 0.003], beak, joints=False)
    B.build('crow', cell=0.009, mat=fm, ao=(0.02, 0.6))
    # 깃: 날개는 뒤로, 몸은 꼬리 쪽으로
    L = B.last
    names = B.names

    def flow(p):
        return V((-1, p[1] * 0.0, -0.05))
    wing = L['W'][:, [k for k, n in enumerate(names) if n[0] in 'uv']].sum(1)
    L['fur'] = np.where(wing > 0.5, np.where(np.abs(L['nor'][:, 2]) < 0.6, L['fur'] * s, 0), L['fur'])
    B.tufts(1500, flow, fm, width=0.016, dark=0.75, tip=1.7, jitter=0.1, lift=0.05, seed=3)
    return B


def crows_pose(B, act, t):
    M = {}
    for i, (c, s, ph) in enumerate(CROWS):
        c, b = V(c), f'b{i}'
        w = W2 * (t + ph)
        up = 34 * math.sin(w) + 6
        mv, tl = V((0.03 * math.sin(w * 1 + i), 0, -0.05 * math.sin(w))), (-4 + 6 * math.cos(w), 8 * (i - 1), 0)
        fold = 0
        if act == 'a1':  # 차례로 내리꽂기
            k = K.keys([(0, (0, 0, 0)), (0.42, (-0.12, 0.1, -28)), (0.74, (0.34, -0.2, 34)), (0.86, (0.3, -0.16, 10)), (1, (0, 0, 0))], max(0, min(1, t - 0.04 * i)))
            mv, tl = V((k[0], 0, k[1])), (k[2], 6 * (i - 1), 0)
            up = K.keys([(0, (6,)), (0.42, (52,)), (0.74, (30,)), (0.86, (-20,)), (1, (6,))], t)[0]
        elif act == 'death':
            k = min(1, max(0, t * 1.15 - 0.07 * i))
            e = V(((0.1, -0.06, -0.2)[i], (-0.05, 0.1, -0.12)[i], 0.05 - c.z))
            mv = V((e.x * k, e.y * k, e.z * k * k))
            tl = (30 * math.sin(k * math.pi) + 4, (40, -70, 110)[i] * k, (170, 14, -160)[i] * k)
            up, fold = 40 * (1 - k) + (-14, 8, -10)[i] * k, 40 * k
        T = Matrix.Translation(mv) @ K.around(c, K.euler(*tl))
        M[b] = T
        for n, y in (('L', 1), ('R', -1)):
            a, d = B.rest[f'u{i}{n}'][0], B.rest[f'v{i}{n}'][0]
            M[f'u{i}{n}'] = T @ K.around(a, K.euler(0, fold * 0.4 * y, up * y))
            M[f'v{i}{n}'] = M[f'u{i}{n}'] @ K.around(d, K.euler(0, fold * y, up * 0.55 * math.copysign(1, 1) * y - 12 * y))
    return M


E_RED, E_ORG, E_YEL = (1.0, 0.2, 0.04), (1.0, 0.4, 0.05), (1.0, 0.62, 0.1)
D = dict
MOBS = {
    # 해골 궁수
    'archer_forest': D(make=archer, pose=archer_pose, tall=61, pal=D(kind='hood', bone=(0.47, 0.375, 0.225), cloth=(0.1, 0.1, 0.055), vest=(0.13, 0.08, 0.045), metal=(0.22, 0.17, 0.14), fletch=(0.3, 0.08, 0.05), eye=E_RED)),
    'archer_desert': D(make=archer, pose=archer_pose, tall=61, pal=D(kind='turban', bone=(0.56, 0.44, 0.27), cloth=(0.36, 0.13, 0.06), vest=(0.26, 0.17, 0.08), metal=(0.5, 0.34, 0.1), fletch=(0.5, 0.36, 0.14), eye=E_ORG)),
    'archer_snow': D(make=archer, pose=archer_pose, tall=61, pal=D(kind='fur', bone=(0.4, 0.4, 0.42), cloth=(0.11, 0.14, 0.24), vest=(0.14, 0.13, 0.15), metal=(0.3, 0.34, 0.42), fur=(0.42, 0.42, 0.44), fletch=(0.4, 0.45, 0.6), ice=(0.36, 0.5, 0.78), wood=(0.12, 0.1, 0.1), eye=E_YEL)),
    'archer_hell': D(make=archer, pose=archer_pose, tall=61, pal=D(kind='bare', horn=1.0, bone=(0.2, 0.11, 0.08), cloth=(0.24, 0.035, 0.02), vest=(0.07, 0.045, 0.04), metal=(0.15, 0.09, 0.075), fletch=(0.5, 0.12, 0.03), wood=(0.06, 0.03, 0.025), eye=E_YEL)),
    # 사제
    'cultist_forest': D(make=cultist, pose=cultist_pose, tall=65, pal=D(weapon='dagger', cloth=(0.155, 0.045, 0.045), trim=(0.24, 0.15, 0.06), dirt=(0.06, 0.04, 0.025), charm=(0.4, 0.34, 0.2), flesh=(0.27, 0.24, 0.17), eye=E_ORG)),
    'cultist_hell': D(make=cultist, pose=flame_pose, tall=65, pal=D(weapon='staff', horn=(0.13, 0.08, 0.065), cloth=(0.085, 0.03, 0.03), trim=(0.42, 0.13, 0.03), dirt=(0.2, 0.05, 0.015), charm=(0.42, 0.2, 0.06), flesh=(0.3, 0.09, 0.055), eye=E_YEL)),
    # 부푼 시체
    'bloater_forest': D(make=bloater, pose=bloater_pose, tall=57, pal=D(kind='boil', flesh=(0.25, 0.225, 0.14), belly=(0.36, 0.225, 0.17), boil=(0.6, 0.44, 0.08), cloth=(0.14, 0.09, 0.05), eye=E_ORG)),
    'bloater_swamp': D(make=bloater, pose=bloater_pose, tall=57, pal=D(kind='fungus', flesh=(0.17, 0.2, 0.085), belly=(0.27, 0.28, 0.12), boil=(0.42, 0.42, 0.1), cloth=(0.1, 0.085, 0.045), seed=9, eye=E_YEL)),
    'bloater_desert': D(make=bloater, pose=bloater_pose, tall=57, pal=D(kind='wrap', flesh=(0.42, 0.32, 0.18), belly=(0.46, 0.34, 0.19), boil=(0.4, 0.26, 0.12), boils=5, cloth=(0.34, 0.22, 0.1), lava=(1.0, 0.4, 0.06), seed=2, eye=E_ORG)),
    'bloater_snow': D(make=bloater, pose=bloater_pose, tall=57, pal=D(kind='ice', flesh=(0.25, 0.27, 0.33), belly=(0.4, 0.41, 0.45), boil=(0.5, 0.56, 0.68), boils=7, cloth=(0.12, 0.12, 0.16), ice=(0.36, 0.52, 0.82), seed=4, eye=E_YEL)),
    'bloater_hell': D(make=bloater, pose=bloater_pose, tall=57, pal=D(kind='burn', flesh=(0.11, 0.05, 0.04), belly=(0.17, 0.055, 0.035), boil=(0.3, 0.08, 0.03), boils=8, cloth=(0.05, 0.03, 0.025), lava=(1.0, 0.27, 0.03), seed=6, eye=E_YEL)),
    # 주술사
    'shaman_forest': D(make=shaman, pose=shaman_pose, tall=66, pal=D(kind='antler', bone=(0.5, 0.42, 0.27), horn=(0.24, 0.17, 0.1), cloth=(0.16, 0.105, 0.055), trim=(0.3, 0.09, 0.05), fur=(0.1, 0.075, 0.055), dirt=(0.06, 0.045, 0.03), flesh=(0.24, 0.2, 0.13), eye=E_RED)),
    'shaman_swamp': D(make=shaman, pose=shaman_pose, tall=66, pal=D(kind='spore', bone=(0.42, 0.38, 0.2), horn=(0.12, 0.1, 0.05), cloth=(0.11, 0.12, 0.05), trim=(0.36, 0.3, 0.08), fur=(0.11, 0.14, 0.045), dirt=(0.05, 0.045, 0.02), flesh=(0.2, 0.22, 0.1), eye=E_YEL)),
    'shaman_desert': D(make=shaman, pose=shaman_pose, tall=66, pal=D(kind='ram', bone=(0.58, 0.46, 0.28), horn=(0.3, 0.2, 0.11), cloth=(0.42, 0.29, 0.14), trim=(0.42, 0.1, 0.05), fur=(0.3, 0.2, 0.1), dirt=(0.2, 0.13, 0.06), flesh=(0.3, 0.19, 0.1), eye=E_ORG)),
    'shaman_snow': D(make=shaman, pose=shaman_pose, tall=66, pal=D(kind='ice', bone=(0.44, 0.45, 0.48), horn=(0.3, 0.3, 0.34), cloth=(0.1, 0.13, 0.23), trim=(0.36, 0.42, 0.56), fur=(0.44, 0.45, 0.48), dirt=(0.3, 0.33, 0.4), flesh=(0.22, 0.25, 0.33), ice=(0.36, 0.52, 0.82), eye=E_YEL)),
    'shaman_hell': D(make=shaman, pose=shaman_pose, tall=66, pal=D(kind='hell', bone=(0.3, 0.17, 0.12), horn=(0.12, 0.07, 0.06), cloth=(0.17, 0.028, 0.02), trim=(0.45, 0.16, 0.03), fur=(0.07, 0.04, 0.035), dirt=(0.06, 0.02, 0.015), flesh=(0.26, 0.07, 0.045), eye=E_YEL)),
    # 까마귀
    'crow_forest': D(make=crows, pose=crows_pose, tall=52, face=math.radians(10), pal=D(feather=(0.045, 0.045, 0.055), eye=E_RED)),
}
