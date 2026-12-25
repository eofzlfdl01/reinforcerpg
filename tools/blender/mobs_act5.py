# 5장 지옥: 임프, 지옥 구울, 지옥견, 악마 / 균열: 뒤틀린 살덩이, 눈알 기둥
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


def demon_head(B, f, skin, P, q=1.1, x0=0.03, horns='curl', ears=True, beard=False):
    """뿔 달린 악마 얼굴: 치켜뜬 눈, 넓은 입, 긴 송곳니"""
    hz = B.rest['head'][0].z
    h = lambda x, y, z: (x0 + x * q, y * q, hz + z * q)  # noqa: E731
    lt = mul(f, 1.4)
    B.col = f
    B.cone('neck', (0, 0, B.rest['neck'][0].z - 0.03), (x0 - 0.01, 0, hz + 0.06), 0.06 * q, 0.056 * q, k=0.03)
    B.ell('head', h(0.0, 0, 0.115), (0.1 * q, 0.085 * q, 0.09 * q), k=0.03)
    B.cone('head', h(0.045, 0, 0.09), h(0.095, 0, 0.055), 0.062 * q, 0.044 * q, k=0.03)
    B.ell('head', h(0.128, 0, 0.082), (0.018 * q, 0.02 * q, 0.02 * q), k=0.012, col=lt)
    for y in (1, -1):
        B.cone('head', h(0.105, 0.008 * y, 0.112), h(0.06, 0.078 * y, 0.155), 0.021 * q, 0.017 * q, k=0.012, col=lt)
        B.ell('head', h(0.09, 0.05 * y, 0.065), (0.03 * q, 0.026 * q, 0.022 * q), k=0.014, col=lt)
        B.ell('head', h(0.108, 0.04 * y, 0.1), (0.03 * q, 0.026 * q, 0.015 * q), rot=(24 * y, 0, 0), k=0.008, op='-')
        if ears:
            B.path('head', [h(-0.01, 0.08 * y, 0.11), h(-0.04, 0.13 * y, 0.15), h(-0.07, 0.17 * y, 0.2)], [0.022 * q, 0.017 * q, 0.003], k=0.012)
    B.ell('head', h(0.12, 0, 0.022), (0.05 * q, 0.056 * q, 0.02 * q), k=0.01, op='-')
    B.build('head', cell=0.0062 * q, mat=skin, ao=(0.018 * q, 0.85), ridge=(0.022 * q, 0.55))
    B.path('jaw', [h(0.0, 0.07, 0.03), h(0.07, 0.05, -0.012), h(0.115, 0, -0.018), h(0.07, -0.05, -0.012), h(0.0, -0.07, 0.03)], [0.022 * q, 0.023 * q, 0.025 * q, 0.023 * q, 0.022 * q], k=0.02, col=f)
    if beard:
        B.cone('jaw', h(0.11, 0, -0.03), h(0.12, 0, -0.1), 0.022 * q, 0.004, k=0.015)
    B.build('jaw', cell=0.0065 * q, mat=skin, ao=(0.015 * q, 0.6))
    tooth, hm = solid('tooth', (0.58, 0.48, 0.32)), solid('horn', P['horn'], noise_scale=13, bump=0.9)
    dark = style.material('mouth', (0.22, 0.03, 0.01), noise_mix=0.2)
    with B.rigid('head'):
        C.ball(h(0.07, 0, 0.022), 0.05 * q, dark, scale=(1, 1, 0.5), sub=0)
        for y in (1, -1):
            e = C.eye(h(0.1, 0.04 * y, 0.1), 0.0135 * q, P['eye'], 1.7)
            e.scale = (0.7, 1.25, 0.7)
            C.limb(h(0.118, 0.03 * y, 0.032), h(0.126, 0.03 * y, -0.02), 0.009 * q, 0.001, tooth, sub=0, verts=5)
            if horns == 'curl':
                C.chain([h(0.02, 0.06 * y, 0.175), h(0.0, 0.13 * y, 0.22), h(-0.03, 0.18 * y, 0.32), h(0.02, 0.19 * y, 0.43), h(0.09, 0.17 * y, 0.49)], [0.034 * q, 0.029 * q, 0.022 * q, 0.013 * q, 0.002], hm, joints=False)
            else:
                C.chain([h(0.03, 0.045 * y, 0.175), h(0.01, 0.075 * y, 0.25), h(0.04, 0.09 * y, 0.33)], [0.024 * q, 0.017 * q, 0.002], hm, joints=False)
        for i in range(4):
            C.limb(h(0.122, (i - 1.5) * 0.013, 0.034), h(0.124, (i - 1.5) * 0.013, 0.012), 0.0065 * q, 0.001, tooth, sub=0, verts=4)
    with B.rigid('jaw'):
        for y in (1, -1):
            C.limb(h(0.118, 0.022 * y, 0.0), h(0.124, 0.022 * y, 0.04), 0.0075 * q, 0.001, tooth, sub=0, verts=5)
    return h


# ───────────── 임프 ─────────────
def imp(P):
    r = K.human_rest(z=0.72, sh=0.12, hip=0.065, arm=1.25, torso=0.92, leg=0.86, neck=0.06, spread=0.12)
    P_.wing_rest(r, r['chest'][1][2] - 0.05, 0.78)
    P_.tail_rest(r, [(-0.06, 0, 0.46), (-0.18, 0, 0.36), (-0.32, 0, 0.32), (-0.44, 0, 0.42), (-0.48, 0, 0.55)])
    B = K.Body(r)
    B.lie = 0.08
    skin = K.flesh_mat('skin', noise=11, mix=0.5, bump=0.7, rough=0.45, spec=0.35)
    f = P['flesh']
    K.anatomy(B, f, bulk=0.8, belly=0.35, shin_col=mul(f, 0.5))
    tl = [B.rest[f'tail{i}'] for i in range(4)]
    for i, (a, b) in enumerate(tl):
        B.cone(f'tail{i}', a, b, 0.03 - i * 0.006, 0.024 - i * 0.006, k=0.015, col=mul(f, 0.8))
    B.build('body', cell=0.0082, mat=skin, ao=(0.022, 0.85), ridge=(0.022, 0.6))
    demon_head(B, f, skin, P, q=1.12, horns='straight')
    nail = solid('nail', (0.05, 0.03, 0.025))
    P_.wings(B, solid('wbone', mul(f, 0.7)), solid('web', P['web'], noise_scale=9, rough=0.6), 0.78, ragged=0.1, seed=3)
    with B.rigid('tail3'):
        b = tl[3][1]
        C.limb(b, b + V((-0.01, 0, 0.09)), 0.034, 0.001, nail, sub=0, verts=4)
    with B.rigid('chest'):
        for i in range(4):
            z = B.rest['chest'][1].z - i * 0.055
            C.limb((-0.06, 0, z), (-0.13, 0, z + 0.03), 0.013, 0.001, nail, sub=0, verts=5)
    for s in 'LR':
        K.hand(B, s, mul(f, 0.6), skin, nail, size=1.0, claw=0.055, curl=0.5)
        K.toes(B, s, nail, size=0.9, claw=0.04)
    return B


def imp_extra(B, M, act, t):
    w = W2 * t
    up = {'walk': 40 + 20 * math.sin(2 * w), 'idle': 40, 'a1': K.keys([(0, (40,)), (0.42, (60,)), (0.74, (24,)), (1, (40,))], t)[0], 'death': 40 - 40 * t}[act]
    d = t if act == 'death' else 0  # 쓰러지면 날개·꼬리가 바닥에 납작하게
    P_.wing_pose(B, M, up=up, back=-10 - 32 * d, fold=10 - 24 * d)
    return P_.tail_pose(B, M, w, amp=16 if act != 'death' else 5, lift=-40 * d)


imp_pose = biped(dict(root=(-0.02, 0, -0.05), pelvis=(14, 0, 0), belly=(10, 0, 0), chest=(16, 0, 0), head=(-34, 0, 0), jaw=10,
                      hands={'L': (0.28, 0.2, 0.46), 'R': (0.24, -0.22, 0.42)}, elbows={'L': (-0.6, 1, 0), 'R': (-0.6, -1, 0)}, wrist={'L': (-30, 0, 0), 'R': (-30, 0, 0)}, feet={'L': (0.09, 0.09, 0.05), 'R': (-0.1, -0.09, 0.05)}), [
    (0.42, dict(root=(-0.1, 0, 0.02), pelvis=(0, -10, 0), belly=(-4, -6, 0), chest=(-6, -14, 0), head=(-6, 26, 0), jaw=26, hands={'L': (0.28, 0.26, 0.8), 'R': (0.0, -0.32, 1.0)}, elbows={'L': (-0.3, 1, 0), 'R': (0, -1, 0)}, wrist={'L': (-40, 0, 0), 'R': (-50, 0, 0)})),
    (0.74, dict(root=(0.14, 0, -0.03), pelvis=(26, 12, 0), belly=(14, 8, 0), chest=(18, 14, 0), head=(-46, -20, 0), jaw=26, hands={'L': (0.14, 0.3, 0.44), 'R': (0.56, -0.04, 0.46)}, elbows={'L': (-1, 0.6, 0.1), 'R': (0, -1, 0.3)}, wrist={'L': (0, 0, 0), 'R': (0, 0, 0)}, feet={'L': (0.24, 0.09, 0.05), 'R': (-0.2, -0.09, 0.1)})),
    (0.86, dict(root=(0.14, 0, -0.05), pelvis=(26, 12, 0), belly=(14, 8, 0), chest=(18, 14, 0), head=(-46, -20, 0), jaw=16, hands={'L': (0.14, 0.3, 0.44), 'R': (0.52, 0.04, 0.4)}, elbows={'L': (-1, 0.6, 0.1), 'R': (0, -1, 0.3)}, wrist={'L': (0, 0, 0), 'R': (0, 0, 0)}, feet={'L': (0.24, 0.09, 0.05), 'R': (-0.2, -0.09, 0.07)})),
], stride=0.15, lift=0.09, duty=0.5, width=0.08, arms=(0.12, 0.12), twist=10, bob=0.03, extra=imp_extra)


# ───────────── 지옥 구울: 네 발로 기어 달려드는 숯덩이 ─────────────
def hellghoul(P):
    B = K.Body(K.human_rest(sh=0.165, arm=1.2, torso=0.98, neck=0.12, spread=0.1))
    skin = P_.cracks(K.flesh_mat('skin', noise=8, mix=0.55, bump=0.9, rough=0.6), P['lava'], 1.8, scale=7, width=0.05)
    f = P['flesh']
    K.anatomy(B, f, bulk=1.0, gaunt=0.6, rib=0.0115, bone_col=mul(f, 1.5), shin_col=mul(f, 0.7))
    B.build('body', cell=0.0105, mat=skin, ao=(0.03, 0.85), ridge=(0.03, 0.7))
    plain = K.flesh_mat('face', noise=8, mix=0.55, bump=0.9, rough=0.6)
    demon_head(B, f, plain, P, q=1.12, horns='straight', ears=False)
    nail = solid('nail', (0.05, 0.03, 0.025), rough=0.4)
    nz, cz = B.rest['neck'][0].z, B.rest['chest'][0].z
    with B.rigid('chest'):
        for i in range(5):
            z = nz - i * 0.055
            C.limb((-0.08, 0, z), (-0.17, 0, z + 0.07), 0.02, 0.001, nail, sub=0, verts=5)
    A1.fire(B, (-0.06, 0, nz - 0.02), (-0.8, 0, 1), 0.06, 0.2, 60, bone='chest')
    for s in 'LR':
        K.hand(B, s, mul(f, 0.7), skin, nail, size=1.35, claw=0.11, curl=0.45)
        K.toes(B, s, nail, claw=0.06, size=1.2)
    return B


def crawl_pose(B, act, t):
    """네 발로 뛰기 → 솟구쳐 할퀴기"""
    fz = 0.07
    base = dict(root=(-0.22, 0, -0.2), pelvis=(58, 0, 0), belly=(12, 0, 0), chest=(8, 0, 0), neck=(-24, 0, 0), head=(-46, 0, 0), jaw=14,
                hands={'L': (0.42, 0.2, 0.12), 'R': (0.32, -0.2, 0.12)}, elbows={'L': (-0.4, 1, 0.5), 'R': (-0.4, -1, 0.5)}, wrist={'L': (-50, 0, 0), 'R': (-50, 0, 0)},
                feet={'L': (-0.12, 0.13, fz), 'R': (-0.3, -0.13, fz)}, knees={'L': (1, 0.6, 0.2), 'R': (1, -0.6, 0.2)}, toes={'L': 20, 'R': 20})
    p = dict(base)
    w = W2 * t
    if act == 'walk':
        hands, feet, toes = {}, {}, {}
        for s, o, y in (('L', 0.0, 1), ('R', 0.14, -1)):
            x, z, a = K.step(t + o, 0.24, 0.13, duty=0.44)
            feet[s], toes[s] = (-0.2 + x, 0.13 * y, fz + z), 16 + a
            x, z, _ = K.step(t + o + 0.5, 0.26, 0.15, duty=0.44)
            hands[s] = (0.4 + x, 0.17 * y, 0.12 + z)
        p.update(root=(-0.22, 0, -0.18 + 0.045 * math.sin(2 * w + 0.6)), pelvis=(56 + 9 * math.sin(w), 0, 0), belly=(12 - 12 * math.cos(w - 0.4), 0, 0), chest=(8 - 8 * math.cos(w - 0.4), 4 * math.sin(w), 0), hands=hands, feet=feet, toes=toes, head=(-44 - 6 * math.sin(w), 0, 0))
    elif act == 'a1':
        a = {**base, 'root': (-0.3, 0, -0.26), 'pelvis': (50, 0, 0), 'head': (-40, 0, 0), 'jaw': 26}
        b = {**base, 'root': (-0.05, 0, -0.02), 'pelvis': (22, 6, 0), 'belly': (0, 0, 0), 'chest': (-2, 0, 0), 'head': (-18, 0, 0), 'jaw': 32, 'hands': {'L': (0.36, 0.36, 1.12), 'R': (0.3, -0.38, 1.18)}, 'elbows': {'L': (-0.2, 1, 0), 'R': (-0.2, -1, 0)}, 'wrist': {'L': (-40, 0, 0), 'R': (-40, 0, 0)}, 'feet': {'L': (0.04, 0.13, fz), 'R': (-0.26, -0.13, fz)}}
        c = {**base, 'root': (0.1, 0, -0.14), 'pelvis': (40, 0, 0), 'belly': (14, 0, 0), 'chest': (14, 0, 0), 'head': (-44, 0, 0), 'jaw': 26, 'hands': {'L': (0.7, 0.1, 0.46), 'R': (0.72, -0.12, 0.42)}, 'elbows': {'L': (0, 1, 0.3), 'R': (0, -1, 0.3)}, 'wrist': {'L': (0, 0, 0), 'R': (0, 0, 0)}, 'feet': {'L': (0.16, 0.13, fz), 'R': (-0.24, -0.13, fz)}}
        p = K.keys([(0, base), (0.3, a), (0.54, b), (0.74, c), (0.86, c), (1, base)], t)
    elif act == 'death':
        q = {**base, 'root': (-0.16, 0, -0.1), 'pelvis': (24, 0, 14), 'head': (-10, 0, 0), 'hands': {'L': (0.3, 0.4, 0.9), 'R': (0.2, -0.4, 0.8)}, 'elbows': {'L': (-0.6, 1, 0), 'R': (-0.6, -1, 0)}, 'jaw': 30}
        p = P_.fall_back(B, q, t) if t > 0.2 else K.mix(base, q, t / 0.2)
    p.setdefault('knees', None)
    return K.human_pose(B, **p)


# ───────────── 지옥견 ─────────────
def hellhound(P):
    """갈라진 가죽 사이로 불이 새는 개: 넓은 턱, 등뼈 가시, 불타는 갈기와 꼬리"""
    B = K.Body(K.beast_rest())
    skin = P_.cracks(K.flesh_mat('hide', noise=9, mix=0.5, bump=0.9, rough=0.55, spec=0.3), P['lava'], 1.8, scale=8, width=0.05)
    face = K.flesh_mat('face', noise=9, mix=0.5, bump=0.8, rough=0.5)
    bone = solid('spike', P['spike'], rough=0.5)
    f, dk = P['fur'], P['back']
    B.col = f
    B.ell('chest', (0.13, 0, 0.53), (0.2, 0.125, 0.165), k=0.05)
    B.ell('chest', (0.2, 0, 0.47), (0.12, 0.085, 0.11), k=0.05)
    B.cone('belly', (0.02, 0, 0.54), (-0.24, 0, 0.58), 0.115, 0.078, k=0.06)
    B.ell('pelvis', (-0.34, 0, 0.57), (0.12, 0.095, 0.09), k=0.05)
    B.cone('neck', (0.2, 0, 0.61), (0.42, 0, 0.73), 0.125, 0.09, k=0.05)
    B.path('tail1', [(-0.41, 0, 0.6), (-0.58, 0, 0.5)], [0.03, 0.022], k=0.03)
    B.path('tail2', [(-0.58, 0, 0.5), (-0.76, 0, 0.4)], [0.022, 0.012], k=0.02)
    for i in range(5):
        for y in (1, -1):
            x = 0.17 - i * 0.055
            B.path('chest' if x > 0.0 else 'belly', [(x, 0.09 * y, 0.62), (x - 0.012, 0.12 * y, 0.53), (x + 0.006, 0.085 * y, 0.43)], [0.013] * 3, k=0.012, col=mul(f, 1.6))
    for s, y in (('L', 1), ('R', -1)):
        a, b, c, e = V(B.rest['fu' + s][0]), V(B.rest['ff' + s][0]), V(B.rest['fp' + s][0]), V(B.rest['fp' + s][1])
        B.ell('fu' + s, (0.19, 0.09 * y, 0.54), (0.075, 0.048, 0.12), rot=(0, 20, 0), k=0.03)
        B.cone('fu' + s, a, b, 0.066, 0.045, k=0.03)
        B.cone('ff' + s, b, c, 0.042, 0.027, k=0.02)
        B.cone('fp' + s, c, V((e.x - 0.01, e.y, 0.034)), 0.027, 0.028, k=0.015, col=dk)
        B.ell('fp' + s, (e.x + 0.015, e.y, 0.027), (0.05, 0.037, 0.027), k=0.015, col=dk)
        a, b, c, e = V(B.rest['hu' + s][0]), V(B.rest['hs' + s][0]), V(B.rest['hm' + s][0]), V(B.rest['hm' + s][1])
        B.ell('hu' + s, (-0.305, 0.08 * y, 0.49), (0.092, 0.05, 0.12), rot=(0, -28, 0), k=0.03)
        B.cone('hu' + s, a, b, 0.068, 0.047, k=0.03)
        B.cone('hs' + s, b, c, 0.045, 0.024, k=0.02)
        B.cone('hm' + s, c, V((e.x - 0.015, e.y, 0.034)), 0.024, 0.025, k=0.015, col=dk)
        B.ell('hm' + s, (e.x + 0.012, e.y, 0.027), (0.048, 0.035, 0.026), k=0.015, col=dk)
        for g, x in (('fp', B.rest['fp' + s][1].x), ('hm', B.rest['hm' + s][1].x)):
            with B.rigid(g + s):
                for i in range(3):
                    C.limb((x + 0.045, (0.09 * y) + (i - 1) * 0.02, 0.022), (x + 0.1, (0.09 * y) + (i - 1) * 0.028, 0.004), 0.011, 0.001, bone, sub=0, verts=5)
    B.build('body', cell=0.0098, mat=skin, ao=(0.03, 0.85), ridge=(0.03, 0.7))
    B.col = f
    B.ell('head', (0.45, 0, 0.775), (0.095, 0.088, 0.07), k=0.03)
    B.cone('head', (0.49, 0, 0.758), (0.64, 0, 0.722), 0.062, 0.042, k=0.03)
    for y in (1, -1):
        B.cone('head', (0.55, 0.022 * y, 0.79), (0.47, 0.066 * y, 0.822), 0.018, 0.019, k=0.012, col=mul(f, 1.6))
        B.ell('head', (0.475, 0.07 * y, 0.735), (0.05, 0.03, 0.04), k=0.02)
        B.cone('head', (0.42, 0.06 * y, 0.815), (0.34, 0.1 * y, 0.86), 0.026, 0.004, k=0.012, col=dk)
        B.ell('head', (0.548, 0.05 * y, 0.77), (0.03, 0.02, 0.014), rot=(0, 16, 0), k=0.008, op='-')
    B.build('head', cell=0.0062, mat=face, ao=(0.018, 0.85), ridge=(0.022, 0.6))
    B.path('jaw', [(0.44, 0, 0.7), (0.52, 0, 0.68), (0.625, 0, 0.67)], [0.045, 0.04, 0.03], k=0.02, col=f)
    B.build('jaw', cell=0.0062, mat=face, ao=(0.014, 0.6))
    tooth = solid('tooth', (0.58, 0.46, 0.3))
    glowm = C.emission('eyemaw', P['lava'], 1.1)
    with B.rigid('head'):
        C.ball((0.55, 0, 0.704), 0.052, glowm, scale=(1.5, 0.7, 0.2), sub=1)
        for y in (1, -1):
            e = C.eye((0.545, 0.052 * y, 0.769), 0.0135, P['eye'], 1.7)
            e.scale = (1.2, 0.8, 0.7)
            for i, (x, L) in enumerate(((0.655, 0.026), (0.638, 0.058), (0.612, 0.028), (0.588, 0.03), (0.564, 0.026))):
                C.limb((x, (0.02 + i * 0.007) * y, 0.706), (x + 0.004, (0.02 + i * 0.007) * y, 0.7 - L), 0.0085, 0.0008, tooth, sub=0, verts=5)
            C.chain([(0.41, 0.05 * y, 0.84), (0.35, 0.09 * y, 0.91), (0.3, 0.1 * y, 1.0)], [0.026, 0.019, 0.002], bone, joints=False)
    with B.rigid('jaw'):
        for y in (1, -1):
            for i, (x, L) in enumerate(((0.63, 0.05), (0.606, 0.024), (0.582, 0.026))):
                C.limb((x, (0.017 + i * 0.007) * y, 0.69), (x + 0.004, (0.017 + i * 0.007) * y, 0.692 + L), 0.008, 0.0008, tooth, sub=0, verts=5)
    for bn, x, z in (('chest', 0.2, 0.7), ('chest', 0.11, 0.7), ('belly', 0.01, 0.67), ('belly', -0.09, 0.655), ('belly', -0.18, 0.655), ('pelvis', -0.28, 0.66), ('pelvis', -0.37, 0.65)):
        with B.rigid(bn):
            C.limb((x, 0, z - 0.03), (x - 0.06, 0, z + 0.09), 0.023, 0.001, bone, sub=0, verts=6)
    A1.fire(B, (0.29, 0, 0.72), (-1, 0, 0.7), 0.07, 0.24, 70, bone='neck')
    A1.fire(B, (-0.72, 0, 0.42), (-1, 0, 0.15), 0.028, 0.2, 34, bone='tail2', seed=8, name='eyefireb')
    return B


# ───────────── 악마 ─────────────
def demon(P):
    r = K.human_rest(sh=0.28, hip=0.13, arm=1.14, torso=1.12, leg=0.92, neck=0.06, spread=0.13)
    P_.wing_rest(r, r['chest'][1][2] - 0.08, 1.5, x=-0.12)
    P_.tail_rest(r, [(-0.12, 0, 0.62), (-0.28, 0, 0.44), (-0.46, 0, 0.3), (-0.64, 0, 0.26), (-0.8, 0, 0.34)])
    B = K.Body(r)
    B.lie = 0.18
    skin = P_.cracks(K.flesh_mat('skin', noise=7, mix=0.5, bump=0.9, rough=0.5, spec=0.35), P['lava'], 1.5, scale=5, width=0.035)
    face = K.flesh_mat('face', noise=7, mix=0.5, bump=0.9, rough=0.5, spec=0.35)
    f = P['flesh']
    K.anatomy(B, f, bulk=1.65, shin_col=mul(f, 0.45))
    J = B.rest
    pz, bz, cz, nz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck'))
    B.cone('chest', (-0.06, -0.22, nz - 0.03), (-0.06, 0.22, nz - 0.03), 0.1, 0.1, k=0.05)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['farm' + s]
        B.ell('farm' + s, a.lerp(b, 0.45), (0.08, 0.075, 0.12), k=0.04)
        a, b = J['uarm' + s]
        B.ell('uarm' + s, a + V((0, 0.01 * y, 0.0)), (0.1, 0.095, 0.115), k=0.04)
        t = J['foot' + s][1]
        B.ell('foot' + s, (t.x - 0.06, t.y, 0.05), (0.085, 0.066, 0.055), k=0.02, col=(0.04, 0.028, 0.025))  # 굽
    for i in range(4):
        a, b = J[f'tail{i}']
        B.cone(f'tail{i}', a, b, 0.062 - i * 0.012, 0.05 - i * 0.012, k=0.02, col=mul(f, 0.7))
    B.build('body', cell=0.0138, mat=skin, ao=(0.04, 0.9), ridge=(0.04, 0.65))
    demon_head(B, f, face, P, q=1.5, x0=0.1, horns='curl', beard=True)
    nail, iron = solid('nail', (0.05, 0.035, 0.03), rough=0.4), NM.rusty('iron', (0.17, 0.12, 0.1))
    P_.wings(B, solid('wbone', mul(f, 0.55)), solid('web', P['web'], noise_scale=7, rough=0.6), 1.5, ragged=0.12, seed=5)
    P_.skirt(B, [(bz + 0.0, 0.18, 0.22, 0.0), (bz - 0.1, 0.19, 0.23, 0), (bz - 0.3, 0.2, 0.24, 0.0)], P['cloth'], P_.cloth_mat(), folds=6, jag=0.24, seed=3)
    with B.rigid('pelvis'):
        for i in range(18):
            a = i / 18 * W2
            C.ball((0.185 * math.cos(a), 0.225 * math.sin(a), bz + 0.0), 0.03, iron, scale=(1, 1, 0.7), sub=0)
        C.ball((0.2, 0, bz + 0.0), 0.055, solid('bone', (0.5, 0.4, 0.26)), scale=(0.6, 1, 1.1), sub=1)
    with B.rigid('tail3'):
        b = J['tail3'][1]
        C.limb(b, b + V((-0.1, 0, 0.12)), 0.055, 0.001, nail, sub=0, verts=4)
    with B.rigid('uarmL'):
        a = J['uarmL'][0]
        for i in range(3):
            C.limb(a + V((0, 0.05 + i * 0.02, 0.08 - i * 0.05)), a + V((-0.02, 0.14 + i * 0.04, 0.2 - i * 0.07)), 0.03, 0.001, nail, sub=0, verts=5)
    K.hand(B, 'L', mul(f, 0.6), face, nail, size=1.75, claw=0.11, curl=0.5, thick=1.15, cell=0.0105)
    g = K.fist(B, 'R', mul(f, 0.7), face, size=1.6, cell=0.0105)
    with B.rigid('handR'):  # 불타는 큰 도끼날 칼
        C.limb(g + V((-0.2, 0, 0)), g + V((0.16, 0, 0)), 0.026, 0.026, solid('grip', (0.07, 0.045, 0.035)), sub=0)
        C.ball(g + V((-0.21, 0, 0)), 0.04, iron, sub=1)
        C.limb(g + V((0.16, -0.0, -0.1)), g + V((0.16, 0, 0.1)), 0.026, 0.026, iron, sub=0)
        up = [(0.16, 0.045), (0.3, 0.05), (0.33, 0.085), (0.5, 0.07), (0.66, 0.085), (0.8, 0.05), (0.92, 0.0)]
        dn = [(0.16, -0.045), (0.32, -0.08), (0.36, -0.05), (0.52, -0.1), (0.57, -0.065), (0.74, -0.09), (0.92, 0.0)]
        vs, fs = [], []
        for (x1, z1), (x2, z2) in zip(up, dn):
            m = (x1 + x2) / 2
            vs += [g + V((x1, 0, z1)), g + V((m, 0.016, 0)), g + V((x2, 0, z2)), g + V((m, -0.016, 0))]
        for i in range(6):
            for k in range(4):
                a, b = i * 4 + k, i * 4 + (k + 1) % 4
                fs.append((a, b, b + 4, a + 4))
        NM.mesh('blade', vs, fs, iron, smooth=False)
        C.limb(g + V((0.2, 0, 0)), g + V((0.78, 0, 0)), 0.02, 0.008, C.emission('eyeblade', P['lava'], 1.4), sub=0, verts=4)
    return B


def demon_extra(B, M, act, t):
    w = W2 * t
    up = {'walk': 32 + 7 * math.sin(w + 1), 'idle': 32, 'a1': K.keys([(0, (32,)), (0.42, (44,)), (0.74, (22,)), (1, (32,))], t)[0], 'death': 32 - 32 * t}[act]
    d = t if act == 'death' else 0
    P_.wing_pose(B, M, up=up, back=6 - 46 * d, fold=14 - 28 * d)
    return P_.tail_pose(B, M, w, amp=12 if act != 'death' else 4, lift=-30 * d)


DE = dict(root=(-0.05, 0, -0.06), pelvis=(8, -4, 0), belly=(8, 0, 0), chest=(14, 0, 0), neck=(0, 0, 0), head=(-26, 4, 0), jaw=8,
          hands={'L': (0.36, 0.48, 0.62), 'R': (0.26, -0.52, 0.62)}, elbows={'L': (-0.6, 1, 0.1), 'R': (-0.6, -1, 0.1)}, wrist={'L': (-20, 0, 0), 'R': (14, -20, 0)}, feet={'L': (0.14, 0.18, 0.065), 'R': (-0.14, -0.18, 0.065)})
demon_pose = biped(DE, [
    (0.42, dict(root=(-0.12, 0, -0.02), pelvis=(-4, -14, 0), belly=(-6, -8, 0), chest=(-8, -18, 0), head=(0, 30, 0), jaw=26, hands={'L': (0.42, 0.34, 0.96), 'R': (-0.12, -0.46, 1.5)}, elbows={'L': (-0.4, 1, 0), 'R': (0.1, -1, 0)}, wrist={'L': (-20, 0, 0), 'R': (-44, 0, 0)})),
    (0.6, dict(root=(0.0, 0, -0.05), pelvis=(6, 0, 0), belly=(6, 0, 0), chest=(8, 2, 0), head=(-18, 0, 0), jaw=26, hands={'L': (0.3, 0.5, 0.8), 'R': (0.44, -0.5, 1.2)}, elbows={'L': (-0.6, 1, 0), 'R': (0, -1, 0.1)}, wrist={'L': (-10, 0, 0), 'R': (20, 0, 0)})),
    (0.74, dict(root=(0.13, 0, -0.14), pelvis=(20, 12, 0), belly=(14, 8, 0), chest=(22, 14, 0), head=(-42, -20, 0), jaw=20, hands={'L': (0.0, 0.6, 0.7), 'R': (0.62, -0.14, 0.52)}, elbows={'L': (-1, 0.8, 0.2), 'R': (0, -1, 0.3)}, wrist={'L': (0, 0, 0), 'R': (66, 0, 0)}, feet={'L': (0.3, 0.18, 0.065), 'R': (-0.22, -0.18, 0.065)})),
    (0.86, dict(root=(0.13, 0, -0.14), pelvis=(20, 12, 0), belly=(14, 8, 0), chest=(22, 14, 0), head=(-42, -20, 0), jaw=16, hands={'L': (0.0, 0.6, 0.7), 'R': (0.6, -0.12, 0.48)}, elbows={'L': (-1, 0.8, 0.2), 'R': (0, -1, 0.3)}, wrist={'L': (0, 0, 0), 'R': (72, 0, 0)}, feet={'L': (0.3, 0.18, 0.065), 'R': (-0.22, -0.18, 0.065)})),
], stride=0.21, lift=0.1, duty=0.6, width=0.17, arms=(0.14, 0.1), twist=8, nod=4, bob=0.024, extra=demon_extra)


# ───────────── 균열: 뒤틀린 살덩이 ─────────────
def fleshmass(P):
    """녹아 붙은 몸뚱이: 입이 여럿, 눈이 아무 데나, 팔다리가 제멋대로"""
    r = K.human_rest(sh=0.24, hip=0.14, arm=1.05, torso=1.15, leg=0.66, neck=0.0, spread=0.18)
    B = K.Body(r)
    B.lie = 0.16
    skin = K.flesh_mat('skin', noise=7, mix=0.55, bump=0.9, rough=0.28, spec=0.55)
    f, lt, dk = P['flesh'], P['light'], P['dark']
    K.anatomy(B, f, bulk=1.35, shin_col=dk)
    J = B.rest
    pz, bz, cz, nz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck'))
    mid = (bz + cz) / 2
    B.ell('belly', (0.08, 0.02, mid), (0.27, 0.3, 0.26), k=0.08)
    B.ell('chest', (0.0, -0.06, nz - 0.02), (0.25, 0.3, 0.22), k=0.08)
    B.ell('chest', (-0.12, 0.14, nz + 0.1), (0.17, 0.17, 0.16), k=0.07, col=lt)
    B.ell('belly', (0.12, -0.2, mid - 0.06), (0.15, 0.14, 0.15), k=0.06, col=lt)
    B.ell('head', (0.1, -0.02, nz + 0.1), (0.14, 0.13, 0.12), k=0.06)
    a, b = J['farmR']
    B.ell('farmR', a.lerp(b, 0.6), (0.11, 0.11, 0.15), k=0.05, col=lt)
    a, b = J['uarmR']
    B.cone('uarmR', a, b, 0.1, 0.09, k=0.05)
    for s in 'LR':
        a, b = J['shin' + s]
        B.cone('shin' + s, a, b, 0.09, 0.085, k=0.04, col=dk)
        a, b = J['thigh' + s]
        B.cone('thigh' + s, a, b, 0.13, 0.1, k=0.05)
    rnd = random.Random(8)
    for i in range(12):
        a, e = rnd.uniform(-2.4, 2.4), rnd.uniform(-0.5, 1.2)
        c = V((0.04 + 0.27 * math.cos(a) * math.cos(e), 0.31 * math.sin(a) * math.cos(e), mid + 0.14 + 0.38 * math.sin(e)))
        q = rnd.uniform(0.03, 0.06)
        B.ell('belly' if c.z < cz + 0.1 else 'chest', c, (q, q, q), k=0.016, col=P['boil'])
    mouths = [('belly', V((0.33, 0.03, mid - 0.0)), 0.125, 0.05, 0.1), ('chest', V((0.2, -0.17, nz - 0.06)), 0.07, 0.034, -0.5), ('head', V((0.225, 0.0, nz + 0.055)), 0.065, 0.032, 0.0)]
    for bn, c, w, h, tilt in mouths:
        B.ell(bn, c, (0.09, w, h), rot=(math.degrees(tilt), 0, 0), k=0.016, op='-')
    B.build('body', cell=0.0135, mat=skin, ao=(0.036, 0.9), ridge=(0.036, 0.55))
    dark = style.material('mouth', (0.1, 0.008, 0.03), noise_mix=0.2, rough=0.3)
    tooth = solid('tooth', (0.55, 0.46, 0.36))
    for bn, c, w, h, tilt in mouths:
        with B.rigid(bn):
            C.ball(c - V((0.06, 0, 0)), max(w, h), dark, scale=(0.5, 1.0, h / w * 1.05), sub=1)
            n = int(w * 90)
            for i in range(n):
                k = (i + 0.5) / n * 2 - 1
                for sg in (1, -1):
                    e = V((0, k * w * 0.92, sg * h * 0.98 * math.sqrt(1 - k * k * 0.9)))
                    e = Matrix.Rotation(tilt, 3, 'X') @ e
                    p = c + V((-0.02, 0, 0)) + e
                    C.limb(p, p + V((0.02, 0, -sg * h * rnd.uniform(0.7, 1.15))), 0.013, 0.001, tooth, sub=0, verts=5)
    white = style.material('sclera', (0.62, 0.54, 0.4), noise_mix=0.35, rough=0.2)
    for bn, c, q in (('head', V((0.2, 0.06, nz + 0.14)), 0.04), ('head', V((0.2, -0.065, nz + 0.13)), 0.03), ('chest', V((0.03, 0.24, nz + 0.1)), 0.045), ('chest', V((0.22, 0.13, nz - 0.03)), 0.032), ('belly', V((0.26, -0.24, mid + 0.02)), 0.036), ('chest', V((-0.02, -0.26, nz + 0.13)), 0.034)):
        with B.rigid(bn):
            d = (c - V((-0.02, 0, c.z - 0.06))).normalized()
            C.ball(c, q, white, sub=2)
            C.eye(c + d * q * 0.72, q * 0.5, P['eye'], 1.5)
            C.ball(c + d * q * 1.12, q * 0.2, dark, sub=0)
    nail = solid('nail', (0.1, 0.06, 0.08))
    K.hand(B, 'L', f, skin, nail, size=1.3, claw=0.09, curl=0.5)
    K.hand(B, 'R', lt, skin, nail, size=2.1, claw=0.1, curl=0.5, thick=1.3, cell=0.0125, fingers=3)
    with B.rigid('chest'):  # 등에서 돋은 손가락 같은 촉수
        ten = solid('tent', mul(f, 1.2), rough=0.3)
        for i in range(5):
            a = 1.6 + i * 0.75
            p = V((-0.1 + 0.16 * math.cos(a), 0.05 + 0.22 * math.sin(a), nz + 0.14))
            d = V((math.cos(a) * 0.6 - 0.2, math.sin(a) * 0.7, 1)).normalized()
            C.chain([p - d * 0.06, p + d * 0.12, p + d * 0.2 + V((0.05, 0.04, 0.03)), p + d * 0.22 + V((0.13, 0.05, 0.05))], [0.036, 0.026, 0.017, 0.003], ten, joints=False)
    for s in 'LR':
        K.toes(B, s, nail, size=2.0, claw=0.05)
    return B


# ───────────── 균열: 눈알 기둥 ─────────────
EYE = [(0.0, 0, 0.0), (-0.03, 0, 0.2), (-0.05, 0, 0.42), (-0.02, 0, 0.62), (0.04, 0, 0.8), (0.1, 0, 0.93)]


def eyestalk(P):
    r = P_.spine_rest(EYE)
    c = V((0.13, 0, 1.07))
    r['eye'] = (c, c + V((0.18, 0, 0)))
    r['lidU'], r['lidD'] = (c, c + V((0.1, 0, 0.16))), (c, c + V((0.1, 0, -0.16)))
    for i in range(6):
        a = i / 6 * W2 + 0.4
        n = V((math.cos(a), math.sin(a), 0))
        r[f'r{i}'] = (n * 0.12 + V((0, 0, 0.1)), n * 0.4 + V((0, 0, 0.02)))
    B = K.Body(r)
    skin = K.flesh_mat('skin', noise=7, mix=0.55, bump=0.9, rough=0.28, spec=0.55)
    f, lt = P['flesh'], P['light']
    B.col = f
    R = [0.17, 0.115, 0.095, 0.085, 0.09, 0.12]
    for i in range(5):
        B.cone(f's{i}', EYE[i], EYE[i + 1], R[i], R[i + 1], k=0.03, col=f if i % 2 else P_.lerp(f, lt, 0.4))
        for j in range(3):
            a = i * 2.1 + j * 2.1
            m = V(EYE[i]).lerp(V(EYE[i + 1]), 0.5)
            rr = (R[i] + R[i + 1]) / 2
            B.path(f's{i}', [V(EYE[i]) + V((math.cos(a), math.sin(a), 0)) * R[i], V(EYE[i + 1]) + V((math.cos(a + 0.8), math.sin(a + 0.8), 0)) * R[i + 1]], [0.018, 0.018], k=0.014, col=lt)
    for i in range(6):  # 바닥을 움켜쥔 뿌리
        a = i / 6 * W2 + 0.4
        n, s = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0))
        L = 1.0 if i % 2 else 0.82
        B.path(f'r{i}', [n * 0.08 + V((0, 0, 0.13)), n * 0.22 * L + V((0, 0, 0.075)), n * 0.34 * L + s * 0.05 + V((0, 0, 0.03)), n * 0.46 * L + s * 0.02 + V((0, 0, 0.02))], [0.07, 0.05, 0.034, 0.01], k=0.03)
    B.ell('s4', c - V((0.03, 0, 0.0)), (0.17, 0.18, 0.18), k=0.05)
    B.ell('s4', c + V((0.1, 0, 0)), (0.17, 0.165, 0.165), k=0.015, op='-')
    B.build('stalk', cell=0.0115, mat=skin, ao=(0.03, 0.9), ridge=(0.03, 0.6))
    for bn, sg in (('lidU', 1), ('lidD', -1)):  # 눈꺼풀
        B.ell(bn, c, (0.196, 0.196, 0.196), k=0.01, col=P_.lerp(f, lt, 0.3))
        B.ell(bn, c, (0.176, 0.176, 0.176), k=0.004, op='-')
        B.ell(bn, c + V((0.02, 0, -0.2 * sg)), (0.4, 0.4, 0.23), k=0.01, op='-')
        B.ell(bn, c + V((-0.36, 0, 0)), (0.36, 0.4, 0.4), k=0.01, op='-')
        B.build(bn, cell=0.0105, mat=skin, ao=(0.02, 0.7), ridge=(0.025, 0.5))
    white = style.material('sclera', (0.62, 0.52, 0.42), noise_scale=5, noise_mix=0.5, rough=0.15, dark=0.5)
    vein = style.material('vein', (0.4, 0.03, 0.05), rough=0.3)
    rnd = random.Random(2)
    with B.rigid('eye'):
        C.ball(c, 0.168, white, sub=3)
        C.ball(c + V((0.098, 0, 0)), 0.094, C.emission('eyeiris', P['iris'], 1.15), scale=(0.86, 1, 1), sub=2)
        C.ball(c + V((0.136, 0, 0)), 0.056, style.material('pupil', (0.006, 0.0, 0.01), rough=0.15), scale=(0.86, 0.5, 1.25), sub=2)
        for i in range(12):
            a = i / 12 * W2
            pts = []
            for j in range(4):
                th = 1.35 - j * 0.24
                b = a + rnd.uniform(-0.14, 0.14)
                pts.append(c + V((math.cos(th), math.sin(th) * math.cos(b), math.sin(th) * math.sin(b))) * 0.1695)
            C.chain(pts, [0.006, 0.005, 0.004, 0.002], vein, joints=False)
    sp = solid('thorn', (0.13, 0.07, 0.12))
    with B.rigid('s4'):
        for i in range(7):
            a = -1.2 + i * 0.4
            n = V((-0.55 * math.cos(a * 0.5), math.sin(a), math.cos(a))).normalized()
            C.limb(c + n * 0.15 - V((0.03, 0, 0)), c + n * 0.3 - V((0.1, 0, 0)), 0.026, 0.001, sp, sub=0, verts=5)
    for i in (1, 2, 3):
        with B.rigid(f's{i}'):
            for j in range(3):
                a = i + j * 2.1
                n = V((math.cos(a), math.sin(a), 0.4))
                C.limb(V(EYE[i]) + n * 0.09, V(EYE[i]) + n * 0.17, 0.018, 0.001, sp, sub=0, verts=5)
    return B


def eye_pose(B, act, t):
    w = W2 * t
    pts = [V(p) for p in EYE]
    open_, pitch, drop = 0.0, 0.0, 0.0
    k = dict(x=0.0, z=0.0, o=30.0, p=0.0)
    if act in ('walk', 'idle'):
        k = dict(x=0.03 * math.sin(w), z=0.012 * math.sin(2 * w), o=30.0 + 3 * math.sin(w), p=4 * math.sin(w + 1))
    elif act == 'a1':
        k = K.keys([(0, k), (0.42, dict(x=-0.2, z=-0.05, o=8, p=-14)), (0.6, dict(x=-0.21, z=-0.05, o=4, p=-14)), (0.74, dict(x=0.17, z=-0.03, o=48, p=16)), (0.86, dict(x=0.15, z=-0.03, o=44, p=14)), (1, k)], t)
    elif act == 'death':
        q = [V((0, 0, 0)), V((0.02, 0.05, 0.13)), V((0.12, 0.14, 0.2)), V((0.26, 0.2, 0.17)), V((0.4, 0.2, 0.14)), V((0.5, 0.17, 0.15))]
        h = t * t * (3 - 2 * t)
        pts = [a.lerp(b, h) + V((0, 0, 0.06 * math.sin(h * math.pi) * i / 5)) for i, (a, b) in enumerate(zip(pts, q))]
        k = dict(x=0, z=0, o=30 - 32 * h, p=0)
    for i, p in enumerate(pts):
        f = (i / 5) ** 1.6
        p.x += k['x'] * f
        p.z += k['z'] * i / 5
        p.y += (0.03 * math.cos(w - i * 0.8) * f) if act in ('walk', 'idle') else 0
    M = P_.spine_pose(B, pts)
    c = B.rest['eye'][0]
    d = (pts[5] - pts[4]).normalized()
    d0 = (V(EYE[5]) - V(EYE[4])).normalized()
    back = d0.rotation_difference(d).to_matrix().to_4x4()
    keep = back if act == 'death' else Matrix.Identity(4)
    tip = M['s4'] @ c
    base = Matrix.Translation(tip) @ keep.lerp(back, 0.35) @ K.euler(k['p']) @ Matrix.Translation(-c)
    M['s4'] = base if act != 'death' else M['s4']
    if act == 'death':
        base = M['s4']
    M['eye'] = base
    for n, s in (('lidU', 1), ('lidD', -1)):
        M[n] = base @ K.around(c, K.euler(-k['o'] * s))
    for i in range(6):
        a = B.rest[f'r{i}'][0]
        M[f'r{i}'] = Matrix.Translation((0, 0, 0)) @ K.around(a, K.euler(0, 5 * math.sin(w + i * 1.3) if act in ('walk', 'idle') else 0, 0))
    return M


E_YEL, E_ORG, E_RED = A1.E_YEL, A1.E_ORG, A1.E_RED
D = dict
MOBS = {
    'imp_hell': D(make=imp, pose=imp_pose, tall=48, pal=D(flesh=(0.33, 0.065, 0.035), horn=(0.12, 0.08, 0.06), web=(0.17, 0.03, 0.02), eye=E_YEL)),
    'ghoul_hell': D(make=hellghoul, pose=crawl_pose, tall=42, face=math.radians(24), pal=D(flesh=(0.12, 0.055, 0.045), horn=(0.09, 0.06, 0.05), lava=(1.0, 0.27, 0.03), eye=E_YEL)),
    'hellhound_hell': D(make=hellhound, pose=P_.quad(dict(jaw=18, neck=(20, 0, 0)), stride=0.24, lift=0.13), tall=44, face=math.radians(14), pal=D(fur=(0.1, 0.042, 0.035), back=(0.04, 0.025, 0.023), spike=(0.2, 0.12, 0.09), lava=(1.0, 0.27, 0.03), eye=E_YEL)),
    'demon_hell': D(make=demon, pose=demon_pose, tall=92, frame=(260, 220, 65), pal=D(flesh=(0.3, 0.05, 0.03), horn=(0.11, 0.075, 0.06), web=(0.13, 0.022, 0.018), cloth=(0.07, 0.04, 0.03), lava=(1.0, 0.27, 0.03), eye=E_YEL)),
    'bloater_rift': D(make=fleshmass, pose=A1.bloater_pose, tall=58, pal=D(flesh=(0.3, 0.115, 0.19), light=(0.42, 0.2, 0.25), dark=(0.15, 0.06, 0.12), boil=(0.52, 0.32, 0.14), eye=E_ORG)),
    'eye_rift': D(make=eyestalk, pose=eye_pose, tall=76, face=math.radians(-24), pal=D(flesh=(0.24, 0.09, 0.19), light=(0.42, 0.2, 0.28), iris=(1.0, 0.36, 0.06))),
}
