# 2장 썩은 늪: 역병 쥐, 벌레 떼, 독침 두꺼비, 늪 마녀, 늪 거인, 늪 거머리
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


# ───────────── 역병 쥐 ─────────────
def rat(P):
    """개만 한 병든 쥐: 굽은 등, 털 빠진 살, 긴 맨 꼬리, 누런 앞니"""
    h, l = 0.52, 0.86  # noqa: E741
    r = P_.quad_rest(h, l, 0.95)
    r['tail1'], r['tail2'] = ((-0.36, 0, 0.27), (-0.62, 0, 0.13)), ((-0.62, 0, 0.13), (-1.0, 0, 0.06))
    B = K.Body(r)
    B.mid = (-0.05, 0, 0.29)
    fur = K.flesh_mat('fur', noise=13, mix=0.5, bump=0.7, rough=0.85, spec=0.1)
    f, bald = P['fur'], P['bald']
    B.col = f
    B.ell('chest', (0.1, 0, 0.29), (0.15, 0.1, 0.115), k=0.05, fur=0.045)
    B.ell('belly', (-0.06, 0, 0.32), (0.18, 0.125, 0.13), k=0.06, fur=0.05)
    B.ell('pelvis', (-0.24, 0, 0.3), (0.16, 0.13, 0.13), k=0.06, fur=0.05)
    B.ell('pelvis', (-0.3, 0.05, 0.37), (0.075, 0.06, 0.05), k=0.03, col=bald)
    B.ell('belly', (0.0, -0.07, 0.4), (0.07, 0.05, 0.05), k=0.03, col=bald)
    B.cone('neck', (0.16, 0, 0.31), (0.33, 0, 0.35), 0.092, 0.066, k=0.05, fur=0.045)
    B.path('tail1', [(-0.36, 0, 0.27), (-0.5, 0, 0.18), (-0.62, 0, 0.13)], [0.036, 0.026, 0.02], k=0.02, col=bald)
    B.path('tail2', [(-0.62, 0, 0.13), (-0.8, 0.0, 0.08), (-1.0, 0, 0.06)], [0.02, 0.015, 0.006], k=0.01, col=bald)
    nail = solid('nail', (0.3, 0.26, 0.18))
    for s, y in (('L', 1), ('R', -1)):
        for u, m, q, k in (('fu', 'ff', 'fp', 1.0), ('hu', 'hs', 'hm', 1.35)):
            a, b, c, e = V(B.rest[u + s][0]), V(B.rest[m + s][0]), V(B.rest[q + s][0]), V(B.rest[q + s][1])
            B.cone(u + s, a, b, 0.05 * k, 0.034 * k, k=0.03, fur=0.03)
            B.cone(m + s, b, c, 0.03 * k, 0.019, k=0.02, fur=0.012)
            B.cone(q + s, c, V((e.x, e.y, 0.024)), 0.018, 0.018, k=0.015, col=bald)
            B.cone(q + s, V((e.x, e.y, 0.02)), V((e.x + 0.06, e.y, 0.016)), 0.02, 0.018, k=0.015, col=bald)
            with B.rigid(q + s):
                for i in range(3):
                    C.limb((e.x + 0.06, e.y + (i - 1) * 0.018, 0.018), (e.x + 0.105, e.y + (i - 1) * 0.028, 0.005), 0.0075, 0.001, nail, sub=0, verts=5)
    B.build('body', cell=0.0088, mat=fur, ao=(0.026, 0.8))
    B.tufts(1100, lambda p: V((-1, p[1] * 1.5, -0.25)), fur, width=0.009, dark=0.5, tip=1.6, jitter=0.28, lift=0.35)
    H = lambda x, y, z: (0.33 + x, y, 0.36 + z)  # noqa: E731
    B.col = f
    B.ell('head', H(0.03, 0, 0.01), (0.08, 0.066, 0.06), k=0.03, fur=0.03)
    B.cone('head', H(0.07, 0, 0.0), H(0.2, 0, -0.03), 0.048, 0.02, k=0.03)
    for y in (1, -1):
        B.ell('head', H(-0.01, 0.062 * y, 0.066), (0.014, 0.036, 0.044), rot=(-26 * y, 0, 20 * y), k=0.01, col=bald)
        B.ell('head', H(0.012, 0.064 * y, 0.066), (0.012, 0.024, 0.03), rot=(-26 * y, 0, 20 * y), k=0.006, op='-')
        B.ell('head', H(0.092, 0.036 * y, 0.022), (0.022, 0.014, 0.013), k=0.006, op='-')
    B.build('head', cell=0.006, mat=fur, ao=(0.016, 0.8), ridge=(0.018, 0.4))
    B.tufts(170, lambda p: V((-1, p[1] * 4, 0.1)), fur, width=0.007, dark=0.6, tip=1.5, jitter=0.25, lift=0.3, seed=2)
    B.path('jaw', [H(0.05, 0, -0.04), H(0.16, 0, -0.056)], [0.03, 0.013], k=0.02, col=bald)
    B.build('jaw', cell=0.006, mat=fur, ao=(0.014, 0.6))
    tooth = solid('tooth', (0.55, 0.42, 0.16))
    with B.rigid('head'):
        C.ball(H(0.212, 0, -0.022), 0.015, solid('nose', (0.3, 0.12, 0.1)), sub=0)
        for y in (1, -1):
            e = C.eye(H(0.092, 0.036 * y, 0.022), 0.012, P['eye'], 1.6)
            e.scale = (1.1, 0.8, 0.85)
            C.limb(H(0.185, 0.009 * y, -0.04), H(0.19, 0.008 * y, -0.095), 0.0095, 0.005, tooth, sub=0, verts=5)
    with B.rigid('jaw'):
        for y in (1, -1):
            C.limb(H(0.155, 0.008 * y, -0.05), H(0.165, 0.007 * y, -0.012), 0.008, 0.004, tooth, sub=0, verts=5)
    return B


rat_pose = P_.quad(dict(neck=(14, 0, 0), head=(-10, -10, 0), tail=(0, 0, 0), jaw=10, root=(0, 0, -0.02)), h=0.52, l=0.86, stride=0.15, lift=0.06, arch=12, lie=0.2, leap=0.8)


# ───────────── 벌레 떼 ─────────────
def bug(P):
    """늪 벌레: 마디진 배, 가시 다리, 큰 집게턱, 해진 날개"""
    B = K.Body(P_.bug_rest(z=0.24, L=0.34, wide=0.36, xs=(0.13, 0.02, -0.08)))
    sh = K.flesh_mat('shell', noise=10, mix=0.5, bump=0.5, rough=0.35, spec=0.6)
    f, bl = P['shell'], P['belly']
    B.col = f
    B.ell('body', (0.06, 0, 0.26), (0.13, 0.1, 0.09), k=0.02)
    for i in range(6):  # 배 마디
        t = i / 5
        B.ell('body', (-0.08 - i * 0.068, 0, 0.25 - 0.05 * t * t), (0.056, 0.112 * (1 - 0.7 * t * t), 0.1 * (1 - 0.62 * t * t)), k=0.012, col=P_.lerp(f, bl, 0.75 if i % 2 else 0.15))
    B.ell('head', (0.225, 0, 0.225), (0.075, 0.07, 0.06), k=0.02, col=mul(f, 1.3))
    B.build('bug', cell=0.0088, mat=sh, ao=(0.02, 0.8), ridge=(0.02, 0.6))
    leg = solid('leg', P['leg'], rough=0.45)
    P_.bug_legs(B, leg, r=0.02, hook=leg)
    jaw = solid('jawm', P['jaw'], rough=0.4)
    with B.rigid('head'):
        for y in (1, -1):
            C.chain([(0.265, 0.045 * y, 0.205), (0.33, 0.075 * y, 0.19), (0.385, 0.045 * y, 0.18), (0.4, 0.008 * y, 0.178)], [0.02, 0.018, 0.012, 0.002], jaw, joints=False)
            C.chain([(0.26, 0.03 * y, 0.275), (0.34, 0.075 * y, 0.36), (0.44, 0.12 * y, 0.37)], [0.007, 0.005, 0.002], leg, joints=False)
            e = C.eye((0.262, 0.05 * y, 0.252), 0.022, P['eye'], 1.3)
            e.scale = (0.9, 0.9, 1.0)
    with B.rigid('body'):
        for i in range(5):
            C.limb((0.1 - i * 0.1, 0, 0.33 - i * 0.012), (0.05 - i * 0.1, 0, 0.4 - i * 0.022), 0.016, 0.001, jaw, sub=0, verts=5)
    web = style.material('wing', P['wing'], noise_scale=10, noise_mix=0.7, rough=0.3)
    for s, y in (('L', 1), ('R', -1)):
        with B.rigid('shell' + s):
            for dz, L, w in ((0.0, 0.42, 0.12), (-0.03, 0.34, 0.1)):
                vs, n = [V((0.06, 0.035 * y, 0.35 + dz))], 9
                for i in range(n + 1):
                    a = -0.5 + i / n
                    k = 1 - (2 * abs(a)) ** 3 * 0.5 - (0.12 if i in (3, 6) else 0)
                    vs.append(V((0.06 - L * k, (0.04 + 0.2 * k) * y + a * w * 2, 0.35 + dz + 0.08 * k - 0.03 * (2 * a) ** 2)))
                o = NM.mesh('wing', vs, [(0, i + 1, i + 2) for i in range(n)], web, smooth=False)
                o.modifiers.new('S', 'SOLIDIFY').thickness = 0.004
                for i in (2, 4, 5, 7, 9):  # 날개맥
                    C.limb(vs[0], vs[i], 0.0075, 0.003, leg, sub=0, verts=4)
    return B


# ───────────── 독침 두꺼비 ─────────────
def toad(P):
    r = {'belly': ((-0.2, 0, 0.2), (0.0, 0, 0.24)), 'pelvis': ((-0.05, 0, 0.22), (-0.28, 0, 0.18)), 'chest': ((-0.02, 0, 0.24), (0.16, 0, 0.27)), 'neck': ((0.12, 0, 0.27), (0.17, 0, 0.29)),
         'head': ((0.14, 0, 0.3), (0.42, 0, 0.33)), 'jaw': ((0.12, 0, 0.26), (0.42, 0, 0.23)), 'tail1': ((-0.3, 0, 0.18), (-0.34, 0, 0.16)), 'tail2': ((-0.34, 0, 0.16), (-0.36, 0, 0.15)), 'sac': ((0.18, 0, 0.17), (0.3, 0, 0.17))}
    for s, y in (('L', 1), ('R', -1)):
        r['fu' + s], r['ff' + s], r['fp' + s] = ((0.14, 0.17 * y, 0.22), (0.09, 0.32 * y, 0.15)), ((0.09, 0.32 * y, 0.15), (0.2, 0.34 * y, 0.05)), ((0.2, 0.34 * y, 0.05), (0.24, 0.35 * y, 0.02))
        r['hu' + s], r['hs' + s], r['hm' + s] = ((-0.2, 0.15 * y, 0.18), (0.03, 0.34 * y, 0.22)), ((0.03, 0.34 * y, 0.22), (-0.2, 0.36 * y, 0.07)), ((-0.2, 0.36 * y, 0.07), (-0.12, 0.4 * y, 0.02))
    B = K.Body(r)
    B.mid, B.hints = (-0.05, 0, 0.22), ((-0.6, 1.0, 0.4), (1.0, 0.9, 0.7))
    skin = K.flesh_mat('skin', noise=9, mix=0.5, bump=1.0, rough=0.32, spec=0.5)
    f, bl, wart = P['flesh'], P['belly'], P['wart']
    B.col = f
    B.ell('belly', (-0.08, 0, 0.23), (0.24, 0.235, 0.17), k=0.06)
    B.ell('pelvis', (-0.22, 0, 0.2), (0.15, 0.17, 0.13), k=0.06)
    B.ell('chest', (0.08, 0, 0.25), (0.18, 0.22, 0.15), k=0.06)
    B.ell('belly', (-0.02, 0, 0.14), (0.24, 0.21, 0.1), k=0.05, col=bl)
    for s, y in (('L', 1), ('R', -1)):
        a, b, c, e = (V(B.rest[k + s][i]) for k, i in (('fu', 0), ('ff', 0), ('fp', 0), ('fp', 1)))
        B.cone('fu' + s, a, b, 0.07, 0.05, k=0.03)
        B.cone('ff' + s, b, c, 0.05, 0.036, k=0.02)
        for i in range(4):
            B.cone('fp' + s, c, V((e.x + 0.07, e.y + (i - 1.5) * 0.045, 0.016)), 0.022, 0.017, k=0.012)
        a, b, c, e = (V(B.rest[k + s][i]) for k, i in (('hu', 0), ('hs', 0), ('hm', 0), ('hm', 1)))
        B.cone('hu' + s, a, b, 0.11, 0.075, k=0.04)
        B.cone('hs' + s, b, c, 0.066, 0.04, k=0.025)
        for i in range(4):
            B.cone('hm' + s, c, V((e.x + 0.12, e.y + (i - 1.3) * 0.055, 0.014)), 0.026, 0.017, k=0.012)
    rnd = random.Random(4)
    for i in range(26):  # 독 사마귀
        a, e = rnd.uniform(0, W2), rnd.uniform(0.35, 1.3)
        c = V((-0.08 + 0.23 * math.cos(a) * math.cos(e), 0.225 * math.sin(a) * math.cos(e), 0.23 + 0.17 * math.sin(e)))
        q = rnd.uniform(0.018, 0.036)
        B.ell('belly' if c.x < 0 else 'chest', c, (q, q, q), k=0.01, col=wart if i % 3 else mul(wart, 1.5))
    B.build('body', cell=0.0098, mat=skin, ao=(0.03, 0.85), ridge=(0.03, 0.55))
    # 넓적한 머리와 턱
    B.col = f
    B.ell('head', (0.22, 0, 0.32), (0.17, 0.2, 0.085), k=0.04)
    B.path('head', [(0.12, 0.2, 0.28), (0.3, 0.13, 0.285), (0.385, 0, 0.29), (0.3, -0.13, 0.285), (0.12, -0.2, 0.28)], [0.034, 0.03, 0.03, 0.03, 0.034], k=0.02, col=mul(bl, 0.8))
    for y in (1, -1):
        B.ell('head', (0.2, 0.115 * y, 0.4), (0.062, 0.056, 0.056), k=0.02)
        B.ell('head', (0.375, 0.03 * y, 0.335), (0.012, 0.009, 0.009), k=0.004, op='-')
    B.build('head', cell=0.0082, mat=skin, ao=(0.02, 0.85), ridge=(0.024, 0.5))
    B.path('jaw', [(0.1, 0.19, 0.25), (0.28, 0.13, 0.225), (0.375, 0, 0.225), (0.28, -0.13, 0.225), (0.1, -0.19, 0.25)], [0.03] * 5, k=0.03, col=bl)
    B.ell('jaw', (0.2, 0, 0.225), (0.15, 0.15, 0.03), k=0.03, col=bl)
    B.ell('sac', (0.23, 0, 0.18), (0.11, 0.12, 0.07), k=0.04, col=mul(bl, 1.15))
    B.build('jaw', cell=0.0085, mat=skin, ao=(0.02, 0.6))
    dark = style.material('mouth', (0.12, 0.02, 0.025), noise_mix=0.2, rough=0.4)
    with B.rigid('head'):
        C.ball((0.2, 0, 0.27), 0.15, dark, scale=(0.95, 0.95, 0.16), sub=1)
        for y in (1, -1):
            e = C.eye((0.222, 0.13 * y, 0.408), 0.044, P['eye'], 1.15)
            C.ball((0.258, 0.144 * y, 0.412), 0.03, style.material('slit', (0.01, 0.005, 0.0)), scale=(0.45, 0.45, 0.95) if y > 0 else (0.45, 0.45, 0.95), sub=1)
    with B.rigid('jaw'):
        C.chain([(0.12, 0, 0.252), (0.26, 0, 0.26), (0.34, 0, 0.255)], [0.045, 0.04, 0.03], solid('tongue', (0.42, 0.1, 0.1), rough=0.3), joints=False)
    with B.rigid('belly'):
        sp = solid('spine', P['spine'], rough=0.4)
        for i in range(9):
            a = rnd.uniform(-1.1, 1.1)
            p = V((-0.16 + rnd.uniform(-0.12, 0.14), 0.16 * math.sin(a), 0.23 + 0.165 * math.cos(a * 0.8)))
            C.limb(p - V((0, 0, 0.03)), p + V((-0.05, 0.1 * math.sin(a), 0.1)), 0.013, 0.001, sp, sub=0, verts=5)
    return B


def toad_pose(B, act, t):
    st = {'FL': (0.24, 0.35, 0.02), 'FR': (0.24, -0.35, 0.02), 'BL': (-0.12, 0.4, 0.02), 'BR': (-0.12, -0.4, 0.02)}
    base = dict(root=(0, 0, 0), body=(-10, 0, 0), arch=0, yaw=0, neck=(0, 0, 0), head=(4, 0, 0), jaw=0, tail=(0, 0, 0), feet=st, toes={k: 0 for k in st}, limp=0.0)
    p, sac = dict(base), 1.0
    if act == 'walk':  # 폴짝
        up = max(0, math.sin((t - 0.2) / 0.55 * math.pi)) if 0.2 < t < 0.75 else 0
        cr = 0.05 * math.exp(-((t - 0.1) / 0.09) ** 2) + 0.05 * math.exp(-((t - 0.84) / 0.08) ** 2)
        air = {k: (x + (0.12 if k[0] == 'F' else -0.24) * up, y * (1 - 0.15 * up), 0.02 + (0.2 if k[0] == 'F' else 0.13) * up) for k, (x, y, z) in st.items()}
        p.update(root=(0, 0, 0.2 * up - cr), body=(-10 - 14 * math.cos((t - 0.2) / 0.55 * math.pi) * (1 if 0.2 < t < 0.75 else 0), 0, 0), feet=air, toes={'FL': -14 * up, 'FR': -14 * up, 'BL': 60 * up, 'BR': 60 * up})
    elif act == 'a1':
        a = {**base, 'root': (-0.1, 0, -0.03), 'body': (-24, 0, 0), 'head': (8, 0, 0)}
        b = {**base, 'root': (0.09, 0, 0.03), 'body': (0, 0, 0), 'head': (-24, 0, 0), 'jaw': 34}
        p = K.keys([(0, base), (0.45, a), (0.62, a), (0.74, b), (0.86, b), (1, base)], t)
        sac = K.keys([(0, (1.0,)), (0.45, (1.7,)), (0.62, (1.85,)), (0.74, (0.8,)), (1, (1.0,))], t)[0]
    elif act == 'death':
        a = {**base, 'root': (-0.05, 0, 0.12), 'body': (-30, 0, 60), 'jaw': 24, 'limp': 1.0}
        b = {**base, 'root': (-0.08, 0, 0.06), 'body': (-6, 0, 140), 'jaw': 24, 'limp': 1.0}
        c = {**base, 'root': (-0.08, 0, -0.03), 'body': (4, 0, 176), 'head': (-10, 0, 0), 'jaw': 20, 'limp': 1.0, 'feet': {'FL': (0.26, 0.38, 0.1), 'FR': (0.2, -0.36, 0.06), 'BL': (-0.34, 0.42, 0.08), 'BR': (-0.3, -0.4, 0.12)}}
        p = K.keys([(0, base), (0.3, a), (0.65, b), (1, c)], t)
    else:
        sac = 1.08
    M = K.beast_pose(B, **p)
    M['sac'] = M['jaw'] @ Matrix.Translation(B.rest['sac'][0]) @ Matrix.Diagonal((1 + (sac - 1) * 0.6, sac, sac, 1)) @ Matrix.Translation(-B.rest['sac'][0])
    return M


# ───────────── 늪 마녀 견습 ─────────────
def hag(P):
    r = K.human_rest(sh=0.15, hip=0.08, arm=1.08, torso=0.98, leg=0.88, neck=0.12, spread=0.11)
    B = K.Body(r)
    cl = P_.cloth_mat()
    skin = K.flesh_mat('skin', noise=9, mix=0.5, bump=0.7)
    nail = solid('nail', (0.14, 0.11, 0.06))
    f, sk = P['cloth'], P['flesh']
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    P_.robe_top(B, f, cl, bulk=0.92, trim=P['trim'], sleeve=0.074)
    P_.skirt(B, [(bz + 0.0, 0.115, 0.135, 0), (pz - 0.06, 0.135, 0.16, 0), (0.28, 0.17, 0.2, 0.0), (0.15, 0.2, 0.23, -0.01)], f, cl, folds=7, jag=0.26, seed=13, depth=0.17, dirt=P['dirt'])
    P_.skirt(B, [(bz + 0.02, 0.125, 0.145, 0), (pz - 0.04, 0.15, 0.175, 0), (0.38, 0.17, 0.2, 0.0)], P['trim'], cl, folds=5, jag=0.24, seed=21, depth=0.14, legs=0.6)
    # 얼굴: 매부리코와 뾰족한 턱
    q = 1.12
    h = lambda x, y, z: (0.03 + (x - 0.03) * q, y * q, hz + z * q)  # noqa: E731
    B.col = sk
    B.cone('neck', (0, 0, nz - 0.02), (0.02, 0, hz + 0.05), 0.046, 0.042, k=0.03)
    B.ell('head', h(0.03, 0, 0.11), (0.095, 0.08, 0.095), k=0.03, fur=0.0)
    B.cone('head', h(0.07, 0, 0.07), h(0.115, 0, 0.0), 0.055, 0.03, k=0.03)
    B.path('head', [h(0.11, 0, 0.115), h(0.17, 0, 0.09), h(0.195, 0, 0.045)], [0.02, 0.022, 0.01], k=0.012, col=mul(sk, 1.25))
    B.ell('head', h(0.172, 0.014, 0.108), (0.012, 0.012, 0.012), k=0.006, col=(0.3, 0.12, 0.07))
    for y in (1, -1):
        B.cone('head', h(0.112, 0.014 * y, 0.122), h(0.08, 0.07 * y, 0.15), 0.018, 0.014, k=0.012)
        B.ell('head', h(0.1, 0.046 * y, 0.068), (0.026, 0.024, 0.02), k=0.014, col=mul(sk, 1.2))
        B.ell('head', h(0.12, 0.036 * y, 0.1), (0.026, 0.022, 0.015), k=0.008, op='-')
        B.ell('head', h(0.085, 0.066 * y, 0.03), (0.04, 0.018, 0.028), k=0.012, op='-')
    B.ell('head', h(0.13, 0, 0.022), (0.04, 0.032, 0.01), k=0.006, op='-')
    B.build('head', cell=0.0068, mat=skin, ao=(0.018, 0.85), ridge=(0.02, 0.5))
    B.ell('head', h(0.0, 0, 0.12), (0.1, 0.09, 0.09), k=0.03, col=P['hair'], fur=0.26)
    B.build('scalp', cell=0.012, mat=cl)
    B.tufts(360, lambda p: V((-0.35 + (0.3 if p[0] > 0.03 else 0), p[1] * 7, -1.6)), cl, width=0.012, col=P['hair'], tip=1.5, jitter=0.16, lift=0.35, seed=4)
    # 축 늘어진 뾰족 모자
    hc = f
    c = V(h(-0.02, 0, 0.18))
    B.col = mul(hc, 0.85)
    B.ell('head', c, (0.21, 0.2, 0.018), rot=(0, -20, 0), k=0.02)
    B.path('head', [c, c + V((-0.03, 0, 0.12)), c + V((-0.09, 0.03, 0.22)), c + V((-0.2, 0.06, 0.25)), c + V((-0.27, 0.07, 0.19))], [0.115, 0.08, 0.05, 0.03, 0.008], k=0.03)
    B.build('hat', cell=0.0095, mat=cl, ao=(0.024, 0.85), ridge=(0.02, 0.6))
    with B.rigid('head'):
        for y in (1, -1):
            e = C.eye(h(0.108, 0.036 * y, 0.1), 0.0125 * q, P['eye'], 1.6)
            e.scale = (0.7, 1.2, 0.7)
        C.limb(c + V((0.108, -0.05, 0.035)), c + V((0.108, 0.05, 0.035)), 0.017, 0.017, solid('band', P['trim']), sub=0)
    K.hand(B, 'L', sk, skin, nail, size=1.2, claw=0.075, curl=0.5)
    g = K.fist(B, 'R', sk, skin, size=1.08)
    with B.rigid('handR'):  # 굽은 지팡이 + 매단 등불
        wood = solid('wood', (0.1, 0.075, 0.04), noise_scale=16, bump=0.9)
        e = P_.staff(wood, g, up=0.6, down=0.55, r=0.018)
        C.chain([e, e + V((0.08, 0, -0.03)), e + V((0.1, 0, -0.1)), e + V((0.04, 0, -0.15))], [0.022, 0.018, 0.013, 0.004], wood, joints=False)
        iron = solid('iron', (0.09, 0.08, 0.06), rough=0.5)
        p = e + V((0.03, 0, -0.17))
        C.eye(p + V((-0.05, 0, 0)), 0.034, P['lamp'], 1.5)
        for a in range(4):
            n = V((0, math.cos(a * W2 / 4), math.sin(a * W2 / 4))) * 0.042
            C.limb(p + V((-0.01, 0, 0)) + n * 0.6, p + V((-0.095, 0, 0)) + n, 0.006, 0.006, iron, sub=0, verts=4)
        C.limb(p + V((-0.095, 0, 0)), p + V((-0.11, 0, 0)), 0.05, 0.04, iron, sub=0, verts=8)
        C.limb(p, p + V((-0.012, 0, 0)), 0.02, 0.035, iron, sub=0, verts=8)
    return B


# ───────────── 늪 거인 ─────────────
def bogbeast(P):
    """진흙과 뿌리로 된 거인: 산처럼 솟은 어깨, 가슴에 박힌 얼굴, 땅에 끌리는 팔, 늘어진 이끼"""
    B = K.Body(K.human_rest(sh=0.33, hip=0.17, arm=1.3, torso=1.16, leg=0.7, neck=0.0, spread=0.13))
    B.lie = 0.22
    mud = K.flesh_mat('mud', noise=7, mix=0.55, bump=1.2, rough=0.5, spec=0.35)
    f, dk = P['mud'], P['dark']
    K.anatomy(B, f, bulk=1.8, belly=0.8, shin_col=dk)
    J = B.rest
    pz, bz, cz, nz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck'))
    B.ell('chest', (-0.12, 0, nz + 0.0), (0.22, 0.32, 0.2), k=0.08, col=dk)  # 솟은 등
    B.cone('chest', (-0.06, -0.3, nz + 0.0), (-0.06, 0.3, nz + 0.0), 0.14, 0.14, k=0.07, col=dk)
    B.ell('belly', (0.1, 0, (bz + cz) / 2), (0.2, 0.25, 0.2), k=0.07)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['farm' + s]
        B.ell('farm' + s, a.lerp(b, 0.55), (0.115, 0.11, 0.17), k=0.05, col=dk)
        a, b = J['uarm' + s]
        B.ell('uarm' + s, a.lerp(b, 0.4), (0.1, 0.1, 0.14), k=0.05)
        a, b = J['shin' + s]
        B.cone('shin' + s, a, b, 0.1, 0.12, k=0.04, col=dk)
        t = J['foot' + s][1]
        B.ell('foot' + s, (t.x - 0.06, t.y, 0.045), (0.14, 0.1, 0.05), k=0.03, col=dk)
    # 가슴 위 얼굴
    hz = nz + 0.02
    B.ell('head', (0.14, 0, hz + 0.0), (0.12, 0.14, 0.13), k=0.06)
    for y in (1, -1):
        B.cone('head', (0.245, 0.02 * y, hz + 0.045), (0.2, 0.12 * y, hz + 0.085), 0.034, 0.03, k=0.02, col=dk)
        B.ell('head', (0.25, 0.062 * y, hz + 0.012), (0.04, 0.034, 0.024), k=0.012, op='-')
    B.ell('head', (0.25, 0, hz - 0.085), (0.07, 0.1, 0.04), k=0.016, op='-')
    B.build('body', cell=0.0155, mat=mud, ao=(0.045, 0.9), ridge=(0.045, 0.55))
    L = B.last  # 이끼: 어깨·등·팔 윗면에서 늘어짐
    v, n = L['verts'], L['nor']
    top = (n[:, 2] > 0.1) & (v[:, 2] > cz) & ~((v[:, 0] > 0.13) & (np.abs(v[:, 1]) < 0.17))
    farm = np.abs(v[:, 1]) > 0.4
    L['fur'] = np.where(top | farm, np.where(farm, 0.13, 0.17), 0).astype(np.float32)
    B.tufts(900, lambda p: V((p[0] * 1.2, p[1] * 1.2, -1.5)), mud, width=0.017, col=P['moss'], dark=0.45, tip=1.7, jitter=0.22, lift=0.3, seed=6)
    dark = style.material('mouth', (0.02, 0.014, 0.006), noise_mix=0.1)
    root = solid('root', P['root'], noise_scale=14, noise_mix=0.6, bump=1.0)
    with B.rigid('head'):
        C.ball((0.19, 0, hz - 0.085), 0.08, dark, scale=(0.8, 1.1, 0.5), sub=0)
        for y in (1, -1):
            e = C.eye((0.232, 0.062 * y, hz + 0.012), 0.022, P['eye'], 1.6)
            e.scale = (0.8, 1.2, 0.75)
        for i in range(5):  # 뿌리 이빨
            y = (i - 2) * 0.036
            C.limb((0.235, y, hz - 0.045), (0.255, y * 0.9, hz - 0.115), 0.013, 0.003, root, sub=0, verts=5)
    rnd = random.Random(2)
    with B.rigid('chest'):  # 등에서 자란 죽은 가지와 버섯
        for i in range(7):
            a = -1.3 + i * 0.43
            p = V((-0.16 - 0.08 * math.cos(a), 0.3 * math.sin(a), nz + 0.13))
            d = V((-0.45, 0.6 * math.sin(a), 1)).normalized()
            L_ = rnd.uniform(0.14, 0.3)
            m = p + d * L_ * 0.55 + V((0, 0.02, 0))
            C.chain([p - d * 0.05, m, p + d * L_ + V((0.03, -0.03, 0))], [0.026, 0.018, 0.003], root, joints=False)
            C.limb(m, m + V((0.05 * (-1) ** i, 0.08, 0.09)), 0.012, 0.002, root, sub=0, verts=5)
        cap = solid('cap', P['cap'], noise_scale=14)
        for i in range(8):
            a = rnd.uniform(-1.4, 1.4)
            C.ball((-0.05 - 0.15 * math.cos(a), 0.34 * math.sin(a), nz + 0.13 - 0.05 * abs(math.sin(a))), rnd.uniform(0.03, 0.055), cap, scale=(1, 1, 0.5), sub=1)
    for s in 'LR':
        K.hand(B, s, dk, mud, root, size=2.5, claw=0.12, curl=0.6, thick=1.25, cell=0.014, fingers=3)
        a, b = J['farm' + s]
        with B.rigid('farm' + s):  # 팔을 감은 뿌리
            pts = []
            for i in range(9):
                t = i / 8
                w = t * 9
                pts.append(a.lerp(b, 0.1 + t * 0.85) + V((math.cos(w) * 0.11, math.sin(w) * 0.105, 0)))
            C.chain(pts, [0.02] * 9, root, joints=False)
        K.toes(B, s, root, n=3, size=2.8, claw=0.08)
    return B


BOG = dict(root=(-0.06, 0, -0.04), pelvis=(8, 0, 0), belly=(10, 0, 0), chest=(18, 0, 0), neck=(0, 0, 0), head=(-16, 0, 0),
           hands={'L': (0.4, 0.56, 0.3), 'R': (0.34, -0.58, 0.28)}, elbows={'L': (-0.5, 1, 0.2), 'R': (-0.5, -1, 0.2)}, wrist={'L': (-10, 0, 0), 'R': (-10, 0, 0)}, feet={'L': (0.12, 0.22, 0.05), 'R': (-0.12, -0.22, 0.05)})
bog_pose = biped(BOG, [
    (0.42, dict(root=(-0.14, 0, 0.0), pelvis=(-8, 0, 0), belly=(-8, 0, 0), chest=(-12, 0, 0), head=(8, 0, 0), hands={'L': (0.1, 0.36, 1.62), 'R': (0.1, -0.36, 1.62)}, elbows={'L': (0.3, 1, 0.1), 'R': (0.3, -1, 0.1)}, wrist={'L': (-20, 0, 0), 'R': (-20, 0, 0)})),
    (0.6, dict(root=(-0.02, 0, -0.02), pelvis=(6, 0, 0), belly=(6, 0, 0), chest=(8, 0, 0), head=(-10, 0, 0), hands={'L': (0.6, 0.36, 1.1), 'R': (0.6, -0.36, 1.1)}, elbows={'L': (0, 1, 0.3), 'R': (0, -1, 0.3)})),
    (0.74, dict(root=(0.1, 0, -0.14), pelvis=(22, 0, 0), belly=(18, 0, 0), chest=(22, 0, 0), head=(-34, 0, 0), hands={'L': (0.66, 0.26, 0.14), 'R': (0.66, -0.26, 0.14)}, elbows={'L': (-0.2, 1, 0.3), 'R': (-0.2, -1, 0.3)}, feet={'L': (0.2, 0.24, 0.05), 'R': (-0.16, -0.24, 0.05)})),
    (0.86, dict(root=(0.1, 0, -0.14), pelvis=(22, 0, 0), belly=(18, 0, 0), chest=(22, 0, 0), head=(-34, 0, 0), hands={'L': (0.66, 0.26, 0.14), 'R': (0.66, -0.26, 0.14)}, elbows={'L': (-0.2, 1, 0.3), 'R': (-0.2, -1, 0.3)}, feet={'L': (0.2, 0.24, 0.05), 'R': (-0.16, -0.24, 0.05)})),
], stride=0.18, lift=0.09, duty=0.64, width=0.21, arms=(0.15, 0.15), twist=8, nod=4, bob=0.024)


# ───────────── 늪 거머리 ─────────────
LEECH = [(-0.52, 0, 0.05), (-0.4, 0, 0.09), (-0.27, 0, 0.12), (-0.13, 0, 0.13), (0.0, 0, 0.15), (0.11, 0, 0.21), (0.19, 0, 0.3), (0.27, 0, 0.37)]


def leech(P):
    B = K.Body(P_.spine_rest(LEECH))
    skin = K.flesh_mat('skin', noise=10, mix=0.5, bump=0.5, rough=0.2, spec=0.7)
    f, bl = P['flesh'], P['belly']
    R = [0.045, 0.085, 0.112, 0.122, 0.115, 0.1, 0.09, 0.098]
    for i in range(7):
        a, b = V(LEECH[i]), V(LEECH[i + 1])
        for j in range(3):  # 마디 주름
            t = (j + 0.5) / 3
            rr = R[i] * (1 - t) + R[i + 1] * t
            c = a.lerp(b, t)
            d = (b - a).normalized()
            B.ell(f's{i}', c, (0.034, rr * 1.1, rr * 0.95), rot=(0, -math.degrees(math.asin(d.z)), 0), k=0.014, col=f if j != 1 else mul(f, 1.5))
    B.path('s2', [V(LEECH[2]) + V((0, 0, -0.07)), V(LEECH[3]) + V((0, 0, -0.07))], [0.07, 0.07], k=0.03, col=bl)
    e = V(LEECH[-1])
    d = (e - V(LEECH[-2])).normalized()
    B.ell('s6', e + d * 0.01, (0.05, 0.11, 0.1), rot=(0, -math.degrees(math.asin(d.z)), 0), k=0.02, col=P['lip'])
    B.ell('s6', e + d * 0.07, (0.075, 0.078, 0.07), rot=(0, -math.degrees(math.asin(d.z)), 0), k=0.012, op='-')
    B.build('leech', cell=0.0088, mat=skin, ao=(0.022, 0.8), ridge=(0.022, 0.6))
    dark = style.material('mouth', (0.16, 0.015, 0.02), noise_mix=0.3, rough=0.3)
    tooth = solid('tooth', (0.55, 0.48, 0.34))
    side = V((0, 1, 0))
    up = d.cross(side) * -1
    with B.rigid('s6'):
        C.ball(e - d * 0.0, 0.078, dark, scale=(0.5, 1, 1), sub=1)
        for ring, n, rr, L in ((0, 11, 0.078, 0.052), (1, 7, 0.05, 0.036)):
            for i in range(n):
                a = i / n * W2 + ring * 0.3
                q = side * math.cos(a) + up * math.sin(a)
                p = e + d * (0.045 - ring * 0.03) + q * rr
                C.limb(p, p + d * L * 0.5 - q * L * 0.75, 0.0105, 0.001, tooth, sub=0, verts=5)
        for y in (1, -1):
            C.eye(e - d * 0.05 + side * 0.075 * y + up * 0.075, 0.0155, P['eye'], 1.6)
            C.eye(e - d * 0.075 + side * 0.04 * y + up * 0.1, 0.011, P['eye'], 1.6)
    return B


def leech_pose(B, act, t):
    w = W2 * t
    pts = [V(p) for p in LEECH]
    n = len(pts)
    if act in ('walk', 'idle'):  # 자벌레처럼 오므렸다 폄
        k = 0.5 - 0.5 * math.cos(w)
        for i, p in enumerate(pts):
            f = i / (n - 1)
            hump = math.exp(-((f - 0.38 - 0.12 * math.sin(w)) / 0.17) ** 2) * 0.16 * k
            p.x += (0.5 - f) * 0.24 * k * (1.1 - f * 0.4)
            p.z += hump
            p.y += 0.035 * math.sin(w - f * 4) * (1 - f * 0.5)
    elif act == 'a1':
        a = [V((-0.42, 0, 0.05)), V((-0.32, 0, 0.09)), V((-0.2, 0, 0.12)), V((-0.08, 0, 0.18)), V((-0.02, 0, 0.29)), V((-0.02, 0, 0.42)), V((0.03, 0, 0.54)), V((0.13, 0, 0.6))]
        b = [V((-0.36, 0, 0.05)), V((-0.24, 0, 0.09)), V((-0.11, 0, 0.12)), V((0.03, 0, 0.15)), V((0.16, 0, 0.2)), V((0.29, 0, 0.25)), V((0.41, 0, 0.27)), V((0.53, 0, 0.26))]
        z = [tuple(p) for p in pts]
        q = K.keys([(0, dict(enumerate(z))), (0.42, dict(enumerate(map(tuple, a)))), (0.6, dict(enumerate(map(tuple, a)))), (0.74, dict(enumerate(map(tuple, b)))), (0.86, dict(enumerate(map(tuple, b)))), (1, dict(enumerate(z)))], t)
        pts = [V(q[i]) for i in range(n)]
    elif act == 'death':
        c = [V((0.13 * math.cos(1.2 + i * 0.62) * (1.1 + i * 0.12), 0.16 * math.sin(1.2 + i * 0.62) * (1.0 + i * 0.12), 0.07)) for i in range(n)]
        k = t * t * (3 - 2 * t)
        pts = [p.lerp(q, k) + V((0, 0, 0.12 * math.sin(math.pi * min(1, t * 1.3)) * (i / n) if t < 0.77 else 0)) for i, (p, q) in enumerate(zip(pts, c))]
    return P_.spine_pose(B, pts)


# ───────────── 알 (역병 군주·부패의 어머니·타락한 왕이 낳음) ─────────────
def egg(P):
    """가죽 같은 알주머니: 속이 비치고 핏줄이 돋음, 바닥에 끈적한 줄기"""
    B = K.Body({'body': ((0, 0, 0.0), (0, 0, 0.42)), 'top': ((0, 0, 0.42), (0.02, 0, 0.86)), 'web': ((0, 0, 0), (0, 0, 0.02))})
    skin = K.flesh_mat('sac', noise=5, mix=0.6, bump=0.9, rough=0.25, spec=0.6)
    f, lt = P['flesh'], P['light']
    B.col = f
    B.ell('body', (0, 0, 0.3), (0.3, 0.29, 0.3), k=0.06)
    B.ell('top', (0.01, 0.0, 0.56), (0.235, 0.225, 0.3), k=0.08, col=P_.lerp(f, lt, 0.5))
    for i in range(7):  # 세로 핏줄
        a = i / 7 * W2 + 0.2
        n = lambda r, z, d=0.0: (r * math.cos(a + d), r * math.sin(a + d), z)  # noqa: E731
        B.path('body', [n(0.36, 0.02), n(0.3, 0.16, 0.06), n(0.292, 0.32, -0.05), n(0.262, 0.46, 0.05)], [0.05, 0.028, 0.02, 0.016], k=0.02, col=lt)
        B.path('top', [n(0.262, 0.46, 0.05), n(0.21, 0.66, -0.06), n(0.1, 0.83, 0.04)], [0.016, 0.014, 0.008], k=0.016, col=lt)
    for i in range(6):  # 오므린 주둥이
        a = i / 6 * W2
        B.path('top', [(0.02 + 0.12 * math.cos(a), 0.12 * math.sin(a), 0.78), (0.02 + 0.075 * math.cos(a), 0.075 * math.sin(a), 0.87), (0.02 + 0.03 * math.cos(a), 0.03 * math.sin(a), 0.9)], [0.036, 0.034, 0.018], k=0.012, col=P['lip'])
    for i in range(9):  # 안에서 꿈틀대는 혹
        a, z = i * 2.4, 0.2 + (i * 0.37 % 1) * 0.42
        r = 0.27 - 0.1 * max(0, z - 0.4)
        B.ell('body' if z < 0.44 else 'top', (r * math.cos(a), r * math.sin(a), z), (0.075, 0.075, 0.085), k=0.04, col=P['boil'])
    B.build('sac', cell=0.0125, mat=skin, ao=(0.035, 0.9), ridge=(0.035, 0.6))
    root = solid('root', P['root'], rough=0.4)
    rnd = random.Random(4)
    with B.rigid('web'):
        for i in range(9):
            a = i / 9 * W2 + rnd.uniform(-0.2, 0.2)
            L = rnd.uniform(0.42, 0.56)
            C.chain([(0.24 * math.cos(a), 0.24 * math.sin(a), 0.1), (0.34 * math.cos(a), 0.34 * math.sin(a), 0.035), (L * math.cos(a + 0.2), L * math.sin(a + 0.2), 0.008)], [0.034, 0.022, 0.004], root, joints=False)
    return B


def egg_pose(B, act, t):
    w = W2 * t if act == 'walk' else 0
    S = lambda c, x, z: Matrix.Translation(c) @ Matrix.Diagonal((x, x, z, 1)) @ Matrix.Translation(-V(c))  # noqa: E731
    p = 0.035 * math.sin(w)
    M = {'web': Matrix.Identity(4), 'body': S(V((0, 0, 0)), 1 + p, 1 - p * 0.5)}
    M['top'] = M['body'] @ S(B.rest['top'][0], 1 + 0.05 * math.sin(w - 0.9), 1 + 0.04 * math.sin(w + 0.6))
    if act == 'a1':
        M['top'] = M['top'] @ K.around(B.rest['top'][0], K.euler(0, 0, 0))
    if act == 'death':  # 터져서 쭈그러듦
        k = t * t * (3 - 2 * t)
        burst = 0.22 * math.sin(min(1, t * 2) * math.pi)
        M['body'] = S(V((0, 0, 0)), 1 + 0.32 * k + burst, 1 - 0.68 * k)
        M['top'] = M['body'] @ Matrix.Translation((0.1 * k, 0.05 * k, -0.16 * k)) @ S(B.rest['top'][0], 1 + 0.1 * k, 1 - 0.6 * k) @ K.around(B.rest['top'][0], K.euler(24 * k, 0, 10 * k))
    return M


E_YEL, E_ORG, E_RED = A1.E_YEL, A1.E_ORG, A1.E_RED
D = dict
MOBS = {
    'rat_swamp': D(make=rat, pose=rat_pose, tall=27, face=math.radians(14), pal=D(fur=(0.13, 0.1, 0.075), bald=(0.36, 0.2, 0.15), eye=E_RED)),
    'insect_swamp': D(make=bug, pose=P_.bug_pose(stride=0.11, lift=0.07), tall=31, face=math.radians(18), pal=D(shell=(0.1, 0.095, 0.035), belly=(0.36, 0.27, 0.07), leg=(0.07, 0.05, 0.025), jaw=(0.22, 0.11, 0.04), wing=(0.15, 0.13, 0.075), eye=E_ORG)),
    'toad_swamp': D(make=toad, pose=toad_pose, tall=44, face=math.radians(-20), pal=D(flesh=(0.12, 0.15, 0.05), belly=(0.4, 0.36, 0.19), wart=(0.34, 0.2, 0.05), spine=(0.5, 0.3, 0.08), eye=(1.0, 0.55, 0.06))),
    'hag_swamp': D(make=hag, pose=A1.shaman_pose, tall=68, pal=D(cloth=(0.085, 0.1, 0.055), trim=(0.21, 0.13, 0.06), dirt=(0.045, 0.04, 0.02), flesh=(0.29, 0.3, 0.17), hair=(0.3, 0.29, 0.24), lamp=(1.0, 0.6, 0.1), eye=E_YEL)),
    'bogbeast_swamp': D(make=bogbeast, pose=bog_pose, tall=76, frame=(230, 200, 60), pal=D(mud=(0.17, 0.135, 0.075), dark=(0.085, 0.07, 0.04), moss=(0.14, 0.17, 0.045), root=(0.15, 0.1, 0.055), cap=(0.4, 0.2, 0.06), eye=E_YEL)),
    'egg_swamp': D(make=egg, pose=egg_pose, tall=44, pal=D(flesh=(0.26, 0.17, 0.1), light=(0.3, 0.07, 0.05), lip=(0.17, 0.06, 0.045), root=(0.14, 0.085, 0.05), boil=(0.5, 0.36, 0.16))),
    'leech_swamp': D(make=leech, pose=leech_pose, tall=36, face=math.radians(2), pal=D(flesh=(0.075, 0.06, 0.04), belly=(0.34, 0.16, 0.07), lip=(0.3, 0.07, 0.06), eye=E_ORG)),
}
