# 1장 준보스: 늑대 군주 스콜, 썩은 마녀 모르가, 숲의 타락자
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
from mob_parts import W2, biped, lerp, mul, solid

V = Vector
D = dict
# 준보스는 기술 쓰는 동작(a2)이 하나 더 있고, 천천히 쓰러진다
ANIMS = [('idle', 1), ('walk', 8), ('a1', 5), ('a2', 5), ('death', 6)]
LORD = [('idle', 24), ('walk', 16), ('a1', 16), ('a2', 24), ('death', 20)]  # 필드 보스: 서 있을 때도 살아 움직인다


# ───────────── 우두머리 늑대 (빙결 늑대도 같이 씀) ─────────────
def dire(P):
    """곰만 한 늑대: 산처럼 솟은 어깨와 갈기, 짧은 허리, 굵은 앞다리, 검치"""
    h, l, w = 1.06, 1.0, 1.45  # noqa: E741
    B = K.Body(P_.quad_rest(h, l, w))
    S = lambda x, y, z: V((x * l, y * w, z * h))  # noqa: E731
    ice = P['kind'] == 'frost'
    old = P['kind'] == 'old'  # 준보스 스콜 (mobs_sub1.py): 뿔·가시·사슬 없이 늙고 한쪽 눈이 먼 우두머리
    fur = K.flesh_mat('fur', noise=14, mix=0.5, bump=0.7, rough=0.85, spec=0.1)
    bone = solid('bone', P['bone'], noise_scale=10, noise_mix=0.7, bump=0.6)
    dark = style.material('mouth', (0.09, 0.015, 0.012), noise_mix=0.1)
    nose = style.material('nose', (0.012, 0.01, 0.01), noise_mix=0.1, rough=0.35)
    f, bk, bl = P['fur'], P['back'], P['belly']
    leg = mul(f, 0.62)
    B.col = f
    B.ell('chest', S(0.12, 0, 0.545), (0.22, 0.155, 0.185), k=0.06, fur=0.07)
    B.ell('chest', S(0.2, 0, 0.46), (0.13, 0.1, 0.12), k=0.05, col=bl, fur=0.1)
    B.ell('chest', S(0.08, 0, 0.69), (0.16, 0.105, 0.085), k=0.06, col=bk, fur=0.17)  # 어깨 봉우리
    B.cone('belly', S(0.02, 0, 0.545), S(-0.24, 0, 0.585), 0.135, 0.095, k=0.06, fur=0.06)
    B.ell('pelvis', S(-0.34, 0, 0.57), (0.13, 0.115, 0.1), k=0.05, fur=0.06)
    B.path('belly', [S(0.02, 0, 0.665), S(-0.18, 0, 0.66)], [0.045, 0.035], k=0.03, col=bk, fur=0.13)
    B.path('pelvis', [S(-0.18, 0, 0.66), S(-0.4, 0, 0.635)], [0.035, 0.03], k=0.03, col=bk, fur=0.1)
    B.cone('neck', S(0.18, 0, 0.6), S(0.42, 0, 0.72), 0.15, 0.105, k=0.06, fur=0.13)
    B.cone('neck', S(0.14, 0, 0.72), S(0.38, 0, 0.81), 0.085, 0.07, k=0.05, col=bk, fur=0.22)
    B.cone('neck', S(0.26, 0, 0.55), S(0.4, 0, 0.62), 0.09, 0.07, k=0.05, col=bl, fur=0.16)
    B.path('tail1', [S(-0.41, 0, 0.6), S(-0.58, 0, 0.5)], [0.05, 0.065], k=0.03, fur=0.13)
    B.path('tail2', [S(-0.58, 0, 0.5), S(-0.78, 0, 0.39)], [0.065, 0.025], k=0.03, col=bk, fur=0.15)
    for s, y in (('L', 1), ('R', -1)):
        a, b, c, e = V(B.rest['fu' + s][0]), V(B.rest['ff' + s][0]), V(B.rest['fp' + s][0]), V(B.rest['fp' + s][1])
        B.ell('fu' + s, S(0.18, 0.08 * y, 0.55), (0.095, 0.055, 0.145), rot=(0, 20, 0), k=0.04, fur=0.07)
        B.cone('fu' + s, a, b, 0.082, 0.056, k=0.03, fur=0.05)
        B.ell('ff' + s, b.lerp(c, 0.3), (0.05, 0.046, 0.08), k=0.025, fur=0.07)
        B.cone('ff' + s, b, c, 0.046, 0.032, k=0.02, fur=0.08)
        B.cone('fp' + s, c, V((e.x - 0.01, e.y, 0.04)), 0.032, 0.033, k=0.015, col=leg, fur=0.05)
        for i in range(3):
            B.ell('fp' + s, (e.x + 0.03, e.y + (i - 1) * 0.029, 0.028), (0.045, 0.02, 0.028), k=0.012, col=leg)
        a, b, c, e = V(B.rest['hu' + s][0]), V(B.rest['hs' + s][0]), V(B.rest['hm' + s][0]), V(B.rest['hm' + s][1])
        B.ell('hu' + s, S(-0.3, 0.075 * y, 0.49), (0.11, 0.058, 0.135), rot=(0, -28, 0), k=0.03, fur=0.06)
        B.cone('hu' + s, a, b, 0.076, 0.055, k=0.03, fur=0.04)
        B.cone('hs' + s, b, c, 0.055, 0.028, k=0.02, fur=0.08)
        B.cone('hm' + s, c, V((e.x - 0.015, e.y, 0.04)), 0.027, 0.029, k=0.015, col=leg, fur=0.05)
        for i in range(3):
            B.ell('hm' + s, (e.x + 0.026, e.y + (i - 1) * 0.026, 0.026), (0.042, 0.018, 0.026), k=0.012, col=leg)
        for n in ('fp', 'hm'):
            e = B.rest[n + s][1]
            with B.rigid(n + s):
                for i in range(3):
                    q = V((e.x + 0.062, e.y + (i - 1) * 0.026, 0.026))
                    C.limb(q, q + V((0.05, (i - 1) * 0.008, -0.022)), 0.012, 0.001, nose, sub=0, verts=5)
    B.build('body', cell=0.0095, mat=fur, ao=(0.035, 0.8))

    def lay(p):
        return V((-1.0, p[1] * 1.2, 0.1 if p[2] > 0.68 * h else -0.55))
    B.tufts(3300, lay, fur, width=0.0135, dark=0.5, tip=P.get('tip', 1.8), jitter=0.2, lift=0.32)
    # 머리: 늑대보다 넓은 이마와 턱
    q = 1.24
    H0 = V(B.rest['head'][0])
    T = lambda x, y, z: H0 + V(((x - 0.42), y, (z - 0.74))) * q  # noqa: E731
    R = lambda *r: tuple(x * q for x in r)  # noqa: E731
    B.col = f
    B.ell('head', T(0.445, 0, 0.775), R(0.09, 0.08, 0.066), k=0.03, fur=0.05)
    B.cone('head', T(0.49, 0, 0.758), T(0.64, 0, 0.722), 0.056 * q, 0.034 * q, k=0.03)
    B.ell('head', T(0.4, 0, 0.75), R(0.07, 0.098, 0.074), k=0.03, fur=0.13)
    for y in (1, -1):
        B.cone('head', T(0.55, 0.02 * y, 0.79), T(0.465, 0.056 * y, 0.815), 0.017 * q, 0.02 * q, k=0.012, col=bk)
        B.cone('head', T(0.62, 0.02 * y, 0.712), T(0.5, 0.052 * y, 0.722), 0.017 * q, 0.022 * q, k=0.012, col=bl)
        B.cone('head', T(0.41, 0.06 * y, 0.815), T(0.375, 0.085 * y, 0.858) if old and y < 0 else T(0.35, 0.09 * y, 0.905), 0.03 * q, 0.013 if old and y < 0 else 0.004, k=0.012, col=bk)
        B.ell('head', T(0.548, 0.049 * y, 0.768), R(0.032, 0.018, 0.0145), rot=(0, 18, 0), k=0.008, op='-')
    B.path('head', [T(0.6, 0, 0.758), T(0.5, 0, 0.8)], [0.012 * q, 0.016 * q], k=0.016, col=bk)
    if old:  # 하얗게 센 주둥이
        B.ell('head', T(0.61, 0, 0.72), R(0.075, 0.07, 0.05), k=0.05, op='paint', col=mul(bl, 1.35))
    B.build('head', cell=0.0062, mat=fur, ao=(0.018, 0.85), ridge=(0.022, 0.5))
    B.tufts(520, lambda p: V((-1, p[1] * 6, -0.3)), fur, width=0.0115, dark=0.55, tip=1.5, jitter=0.2, lift=0.22, seed=2)
    B.path('jaw', [T(0.44, 0, 0.7), T(0.52, 0, 0.684), T(0.622, 0, 0.674)], [0.04 * q, 0.033 * q, 0.021 * q], k=0.02, col=bl)
    B.build('jaw', cell=0.0062, mat=fur, ao=(0.016, 0.6))
    fang = bone if not ice else style.material('icefang', P['ice2'], noise_scale=8, noise_mix=0.3, rough=0.2)
    with B.rigid('head'):
        C.ball(T(0.668, 0, 0.732), 0.021 * q, nose, scale=(0.9, 1.15, 0.8), sub=1)
        C.ball(T(0.55, 0, 0.703), 0.055 * q, dark, scale=(1.5, 0.6, 0.22), sub=0)
        for y in (1, -1):
            if not (old and y < 0):
                e = C.eye(T(0.546, 0.048 * y, 0.767), 0.0125 * q, P['eye'], 1.7)
                e.scale = (1.25, 0.8, 0.7)
            for i, (x, L) in enumerate(((0.65, 0.024), (0.63, 0.088), (0.605, 0.026), (0.583, 0.032), (0.56, 0.028))):
                C.limb(T(x, 0.016 * y + i * 0.006 * y, 0.712), T(x + 0.006, (0.018 + i * 0.006) * y, 0.705 - L), 0.0088 * q if i != 1 else 0.012 * q, 0.0008, fang, sub=0, verts=6)
    with B.rigid('jaw'):
        C.ball(T(0.54, 0, 0.7), 0.045 * q, dark, scale=(1.5, 0.55, 0.2), sub=0)
        for y in (1, -1):
            for i, (x, L) in enumerate(((0.622, 0.05), (0.6, 0.024), (0.578, 0.026), (0.556, 0.022))):
                C.limb(T(x, (0.012 + i * 0.006) * y, 0.682), T(x + 0.004, (0.013 + i * 0.006) * y, 0.688 + L), 0.0078 * q, 0.0008, fang, sub=0, verts=5)
    if ice or old:
        return B, S, T, q
    # 등을 뚫고 나온 뼈 가시
    rnd = random.Random(4)
    for bn, x, z, L in (('neck', 0.3, 0.84, 0.13), ('neck', 0.2, 0.81, 0.2), ('chest', 0.12, 0.79, 0.25), ('chest', 0.03, 0.77, 0.23), ('belly', -0.07, 0.7, 0.17), ('belly', -0.16, 0.69, 0.14), ('pelvis', -0.26, 0.68, 0.11), ('pelvis', -0.35, 0.66, 0.08)):
        with B.rigid(bn):
            for y in ((0.03, -0.03) if L > 0.15 else (0,)):
                p = S(x, y, z - 0.05)
                d = V((-0.55, y * 9, 1)).normalized()
                m = p + d * L * 0.6
                C.chain([p, m, m + V((-0.45, y * 4, 0.7)).normalized() * L * 0.55], [0.024, 0.017, 0.0015], bone, joints=False)
    # 뒤로 굽은 뿔 (늑대의 왕관)
    hm = solid('horn', P['horn'], noise_scale=13, bump=0.9)
    with B.rigid('head'):
        for y in (1, -1):
            C.chain([T(0.44, 0.045 * y, 0.82), T(0.4, 0.075 * y, 0.89), T(0.32, 0.1 * y, 0.945), T(0.22, 0.11 * y, 0.955)], [0.027, 0.024, 0.017, 0.002], hm, joints=False)
            C.chain([T(0.47, 0.028 * y, 0.815), T(0.455, 0.042 * y, 0.865), T(0.41, 0.05 * y, 0.905)], [0.016, 0.013, 0.001], hm, joints=False)
        # 왼눈을 지나는 흉터
        scar = style.material('scar', (0.33, 0.17, 0.13), noise_mix=0.2)
        C.chain([T(0.5, 0.05, 0.815), T(0.545, 0.0555, 0.79)], [0.005, 0.005], scar, joints=False)
        C.chain([T(0.568, 0.055, 0.752), T(0.6, 0.044, 0.728)], [0.005, 0.004], scar, joints=False)
    # 끊어진 쇠사슬 목걸이
    iron = solid('iron', P['iron'], rough=0.45, noise_scale=16)
    with B.rigid('neck'):
        n0, n1 = V(B.rest['neck'][0]), V(B.rest['neck'][1])
        ax = (n1 - n0).normalized()
        c = n0.lerp(n1, 0.42) + V((0.01, 0, -0.015))
        sd = V((0, 1, 0))
        up = ax.cross(sd)
        ring = [c + sd * math.cos(a) * 0.168 + up * math.sin(a) * 0.172 for a in [i / 26 * W2 for i in range(27)]]
        C.chain(ring, [0.021] * 27, iron, joints=False)
        for i in range(0, 26, 3):
            o = ring[i]
            C.limb(o, o + (o - c).normalized() * 0.062, 0.015, 0.001, iron, sub=0, verts=5)
        p = c - up * 0.17 if up.z > 0 else c + up * 0.17
        for i in range(5):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.026, minor_radius=0.0085, major_segments=12, minor_segments=6, location=p + V((0.012 * i, 0.008 * (-1) ** i, -0.035 * (i + 0.6))), rotation=(math.pi / 2, 0, (i % 2) * math.pi / 2))
            bpy.context.object.data.materials.append(iron)
    return B


W_ST = {'FL': (0.24, 0.13, 0.03), 'FR': (0.14, -0.13, 0.03), 'BL': (-0.4, 0.13, 0.03), 'BR': (-0.28, -0.13, 0.03)}
W_BASE = dict(root=(0, 0, -0.05), body=(1, 0, 0), arch=2, neck=(26, 0, 0), head=(-18, -12, 0), jaw=12)
_run = P_.quad(W_BASE, h=1.06, w=0.11, stride=0.27, lift=0.13, lie=0.44, leap=1.2)
W_KEY = {**dict(root=(0, 0, -0.053), body=(1, 0, 0), arch=2, yaw=0, neck=(26, 0, 0), head=(-18, -12, 0), jaw=12, tail=(-8, 0, 0), feet=W_ST, toes={k: 0 for k in W_ST}, limp=0.0)}


def howl_pose(B, act, t):
    if act != 'a2':
        return _run(B, act, t)
    a = {**W_KEY, 'root': (-0.05, 0, -0.12), 'body': (4, 0, 0), 'arch': 8, 'neck': (44, 0, 0), 'head': (-6, 0, 0), 'jaw': 4, 'tail': (10, 0, 0)}
    b = {**W_KEY, 'root': (-0.03, 0, -0.02), 'body': (-11, 0, 0), 'arch': -6, 'neck': (-26, 0, 0), 'head': (-30, 0, 0), 'jaw': 34, 'tail': (-26, 0, 0)}
    c = {**b, 'root': (-0.02, 0, -0.01), 'neck': (-32, 0, 0), 'head': (-36, 0, 0), 'jaw': 42}
    return K.beast_pose(B, **K.keys([(0, W_KEY), (0.26, a), (0.55, b), (0.8, c), (0.92, b), (1, W_KEY)], t))


def breath_pose(B, act, t):
    if act != 'a2':
        return _run(B, act, t)
    a = {**W_KEY, 'root': (-0.1, 0, -0.06), 'body': (-9, 0, 0), 'arch': 8, 'neck': (-18, 0, 0), 'head': (-14, 0, 0), 'jaw': 8, 'tail': (-22, 0, 0)}
    b = {**W_KEY, 'root': (0.1, 0, -0.1), 'body': (6, 0, 0), 'arch': -4, 'neck': (38, 0, 0), 'head': (-30, 0, 0), 'jaw': 44, 'tail': (-34, 0, 0),
         'feet': {'FL': (0.4, 0.15, 0.03), 'FR': (0.3, -0.15, 0.03), 'BL': (-0.38, 0.13, 0.03), 'BR': (-0.26, -0.13, 0.03)}}
    return K.beast_pose(B, **K.keys([(0, W_KEY), (0.45, a), (0.56, a), (0.72, b), (0.92, b), (1, W_KEY)], t))


# ───────────── 썩은 마녀 모르가 ─────────────
def crone(B, sk, skin, hair, eye, q=1.12, x0=0.03, hl=0.26, hn=360, wart=(0.3, 0.12, 0.07), flow=None):
    """매부리코 노파 얼굴과 헝클어진 머리칼"""
    J = B.rest
    nz, hz = J['neck'][0].z, J['head'][0].z
    h = lambda x, y, z: (x0 + (x - 0.03) * q, y * q, hz + z * q)  # noqa: E731
    B.col = sk
    B.cone('neck', (0, 0, nz - 0.02), (x0 - 0.01, 0, hz + 0.05), 0.046, 0.042, k=0.03)
    B.ell('head', h(0.03, 0, 0.11), (0.095, 0.08, 0.095), k=0.03)
    B.cone('head', h(0.07, 0, 0.07), h(0.115, 0, -0.005), 0.055, 0.026, k=0.03)
    B.path('head', [h(0.11, 0, 0.115), h(0.17, 0, 0.09), h(0.195, 0, 0.045)], [0.02, 0.022, 0.009], k=0.012, col=mul(sk, 1.25))
    B.ell('head', h(0.172, 0.014, 0.108), (0.012, 0.012, 0.012), k=0.006, col=wart)
    for y in (1, -1):
        B.cone('head', h(0.115, 0.012 * y, 0.12), h(0.08, 0.07 * y, 0.155), 0.019, 0.014, k=0.012)
        B.ell('head', h(0.1, 0.046 * y, 0.068), (0.026, 0.024, 0.02), k=0.014, col=mul(sk, 1.2))
        B.ell('head', h(0.12, 0.036 * y, 0.1), (0.028, 0.024, 0.018), k=0.008, op='-')
        B.ell('head', h(0.085, 0.066 * y, 0.03), (0.04, 0.018, 0.032), k=0.012, op='-')
    B.ell('head', h(0.13, 0, 0.02), (0.042, 0.036, 0.014), k=0.006, op='-')
    B.build('head', cell=0.0062, mat=skin, ao=(0.018, 0.9), ridge=(0.02, 0.5))
    hm = P_.cloth_mat('hairskin')
    B.ell('head', h(0.0, 0, 0.12), (0.1 * q, 0.09 * q, 0.09 * q), k=0.03, col=hair, fur=hl)
    B.build('scalp', cell=0.012, mat=hm)
    B.tufts(hn, flow or (lambda p: V((-0.35 + (0.3 if p[0] > 0.03 else 0), p[1] * 7, -1.6))), hm, width=0.012, col=hair, tip=1.5, jitter=0.16, lift=0.35, seed=4)
    tooth = solid('tooth', (0.34, 0.28, 0.12))
    with B.rigid('head'):
        C.ball(h(0.105, 0, 0.02), 0.03, style.material('mouth', (0.04, 0.012, 0.01), noise_mix=0.1), sub=0)
        for i, y in enumerate((-0.018, 0.004, 0.02)):
            C.limb(h(0.128, y, 0.034), h(0.13, y, 0.012), 0.006, 0.002, tooth, sub=0, verts=4)
        for y in (1, -1):
            e = C.eye(h(0.108, 0.036 * y, 0.1), 0.0135 * q, eye, 1.7)
            e.scale = (0.7, 1.2, 0.72)
    return h


def feathers(B, bone, rings, col, n, L=0.3, width=0.026, seed=1, down=1.2, mat=None, tip=1.9):
    """까마귀 깃 망토: rings = 몸을 두르는 덩어리들 [(가운데, 반지름)]"""
    m = mat or K.flesh_mat('plume', noise=16, mix=0.35, bump=0.5, rough=0.4, spec=0.45)
    B.col = col
    for c, r in rings:
        B.ell(bone, c, r, k=0.05, fur=L)
    B.build('mantle', cell=0.0125, mat=m, ao=(0.03, 0.8))
    B.tufts(n, lambda p: V((p[0] * 3.2, p[1] * 3.2, -down)), m, width=width, dark=0.45, tip=tip, jitter=0.16, lift=0.28, seed=seed)
    return m


def witch(P):
    """썩은 마녀: 까마귀 깃 망토, 가시나무 관, 뼈만 남은 긴 손, 왼손에 독불"""
    r = K.human_rest(sh=0.165, hip=0.07, arm=1.24, torso=1.06, leg=0.96, neck=0.12, spread=0.13)
    r['flame'] = ((0, 0, 0), (0, 0, 0.1))
    B = K.Body(r)
    cl = P_.cloth_mat()
    skin = K.flesh_mat('skin', noise=9, mix=0.5, bump=0.8)
    nail = solid('nail', (0.1, 0.08, 0.05))
    f, sk = P['cloth'], P['flesh']
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    P_.robe_top(B, f, cl, bulk=0.88, trim=P['trim'], sleeve=0.092)
    P_.skirt(B, [(bz + 0.02, 0.105, 0.125, 0), (pz - 0.06, 0.13, 0.16, 0), (0.34, 0.18, 0.22, -0.01), (0.12, 0.24, 0.28, -0.04), (0.02, 0.26, 0.3, -0.07)], f, cl, folds=9, jag=0.24, seed=13, depth=0.2, dirt=P['dirt'], legs=0.7)
    P_.skirt(B, [(bz + 0.02, 0.115, 0.14, 0), (pz - 0.04, 0.15, 0.18, 0), (0.42, 0.19, 0.23, 0.0)], P['trim'], cl, folds=6, jag=0.3, seed=21, depth=0.18, legs=0.5)
    feathers(B, 'chest', [((-0.03, 0.12, nz - 0.045), (0.11, 0.1, 0.075)), ((-0.03, -0.12, nz - 0.045), (0.11, 0.1, 0.075)), ((-0.1, 0, nz - 0.07), (0.08, 0.15, 0.1)), ((0.055, 0.075, nz - 0.07), (0.05, 0.055, 0.04)), ((0.055, -0.075, nz - 0.07), (0.05, 0.055, 0.04))],
             P['feather'], 1000, L=0.3, width=0.024, seed=5, down=1.1)
    h = crone(B, sk, skin, P['hair'], P['eye'], q=1.24, hl=0.3, hn=300, flow=lambda p: V((-0.9, p[1] * 9, -1.1)))
    wood = solid('thorn', P['wood'], noise_scale=16, bump=1.0)
    bone = solid('bone', P['bone'], noise_scale=9, noise_mix=0.7, bump=0.6)
    rnd = random.Random(8)
    with B.rigid('head'):  # 가시나무 관: 사슴뿔처럼 갈라진 마른 가지
        for y in (1, -1):
            for k, (x, s, L, up) in enumerate(((0.0, 0.055, 0.34, 1.0), (0.05, 0.035, 0.22, 1.3), (-0.05, 0.05, 0.25, 0.7))):
                a = V(h(x, s * y, 0.18))
                d = V((-0.22 + k * 0.1, (0.62 - k * 0.12) * y, up)).normalized()
                pts = [a - d * 0.03]
                for i in range(1, 5):
                    d = (d + V((rnd.uniform(-0.25, 0.2), rnd.uniform(-0.12, 0.3) * y, rnd.uniform(0.0, 0.3)))).normalized()
                    pts.append(pts[-1] + d * L * 0.27)
                C.chain(pts, [0.02, 0.0165, 0.013, 0.008, 0.0015], wood, joints=False)
                for i in (1, 2, 3):
                    e = V((rnd.uniform(-0.5, 0.7), rnd.uniform(-0.3, 1.0) * y, rnd.uniform(0.2, 1))).normalized()
                    C.limb(pts[i], pts[i] + e * rnd.uniform(0.06, 0.12), 0.0085, 0.001, wood, sub=0, verts=5)
        ring = [V(h(0.03 + 0.108 * math.cos(a), 0.096 * math.sin(a), 0.165 + 0.012 * math.sin(a * 3))) for a in [i / 18 * W2 for i in range(19)]]
        C.chain(ring, [0.0145] * 19, wood, joints=False)
    with B.rigid('chest'):  # 뼈 목걸이
        for i in range(7):
            a = -1.0 + i / 6 * 2.0
            p = V((0.09 + 0.055 * math.cos(a), 0.11 * math.sin(a), nz - 0.14 - 0.075 * math.cos(a)))
            C.limb(p, p + V((0.016, 0, -0.07)), 0.0125, 0.002, bone, sub=0, verts=5)
    with B.rigid('pelvis'):
        for y, z in ((0.09, 0.17), (-0.1, 0.2), (-0.03, 0.13)):
            C.limb((0.13, y, bz), (0.17, y * 1.1, bz - z), 0.006, 0.006, wood, sub=0, verts=4)
            NM.skull(P_.M_(bone, P['eye']), bone, (0.185, y * 1.1, bz - z - 0.03), 0.045, (1, y * 2, -0.2), jaw=0.3, horn=0, lit=False)
    for s in 'LR':
        if s == 'L':
            K.hand(B, 'L', sk, skin, nail, size=1.35, claw=0.095, curl=0.55, spread=0.5)
    A1.fire(B, (0, 0, 0.05), (0, 0, 1), 0.05, 0.2, 46, bone='flame', col=P['flame'])
    g = K.fist(B, 'R', sk, skin, size=1.15)
    with B.rigid('handR'):  # 뒤틀린 지팡이 끝에 까마귀 해골 새장
        e = P_.staff(wood, g, up=0.62, down=0.72, r=0.021)
        for a in range(4):
            n = V((0, math.cos(a * W2 / 4 + 0.4), math.sin(a * W2 / 4 + 0.4)))
            C.chain([e - V((0.02, 0, 0)), e + V((0.05, 0, 0)) + n * 0.075, e + V((0.16, 0, 0)) + n * 0.085, e + V((0.27, 0, 0)) + n * 0.03, e + V((0.33, 0, 0)) + n * 0.055], [0.019, 0.017, 0.014, 0.009, 0.001], wood, joints=False)
        NM.skull(P_.M_(bone, P['flame']), bone, e + V((0.12, 0, 0)), 0.068, (0.15, 0, -1), jaw=0.4, horn=0)
        for i in range(4):
            p = e + V((-0.04 - i * 0.045, 0, -0.01))
            C.limb(p, p + V((-0.05, 0.05 * (i - 1.5), -0.17)), 0.017, 0.002, solid('feather', P['feather'], rough=0.4), sub=0, verts=4)
    return B


def in_palm(B, M, act, t):
    """왼손바닥 위에 뜬 불꽃: 손이 어디를 보든 늘 위로 타오른다"""
    w, e = B.rest['handL']
    c = M['handL'] @ (w.lerp(e, 0.75) + V((0.0, -0.045, 0)))
    M['flame'] = Matrix.Translation(c) @ Matrix.Scale({'death': max(0.001, 1 - t * 1.6)}.get(act, 1.0), 4)
    return M


WI = dict(root=(-0.06, 0, 0.06), pelvis=(8, 0, 0), belly=(14, 0, 0), chest=(18, 0, 0), neck=(6, 0, 0), head=(-34, 0, 0),
          hands={'L': (0.44, 0.3, 0.92), 'R': (0.22, -0.46, 0.84)}, elbows={'L': (-0.4, 1, -0.5), 'R': (-0.6, -1, -0.2)}, wrist={'L': (-64, 0, 0), 'R': (0, 0, 0)}, aim={'R': (0.16, -0.16, 1)}, feet={'L': (0.05, 0.08, 0.12), 'R': (-0.1, -0.08, 0.12)})
witch_pose = biped(WI, [
    (0.42, dict(root=(-0.12, 0, 0.1), pelvis=(0, 10, 0), belly=(0, 0, 0), chest=(2, 14, 0), head=(-14, -20, 0), hands={'L': (0.06, 0.46, 1.24), 'R': (0.26, -0.44, 0.92)}, elbows={'L': (-0.6, 1, -0.2), 'R': (-0.6, -1, -0.2)}, wrist={'L': (-70, 0, 0), 'R': (0, 0, 0)}, aim={'R': (0.05, -0.2, 1)})),
    (0.6, dict(root=(-0.06, 0, 0.1), pelvis=(4, 0, 0), belly=(6, 0, 0), chest=(8, 0, 0), head=(-20, 0, 0), hands={'L': (0.34, 0.36, 1.3), 'R': (0.24, -0.46, 0.9)}, wrist={'L': (-60, 0, 0), 'R': (-24, 0, 14)})),
    (0.74, dict(root=(0.08, 0, 0.0), pelvis=(14, -12, 0), belly=(18, -4, 0), chest=(20, -14, 0), head=(-44, 20, 0), hands={'L': (0.76, 0.1, 0.98), 'R': (0.02, -0.5, 0.86)}, elbows={'L': (0, 1, -0.4), 'R': (-0.8, -1, 0)}, wrist={'L': (-24, 0, 0), 'R': (0, 0, 0)}, aim={'R': (0.35, -0.3, 1)})),
    (0.88, dict(root=(0.07, 0, 0.01), pelvis=(14, -10, 0), belly=(16, -4, 0), chest=(20, -12, 0), head=(-42, 18, 0), hands={'L': (0.74, 0.1, 0.9), 'R': (0.04, -0.5, 0.86)}, wrist={'L': (-20, 0, 0), 'R': (0, 0, 0)}, aim={'R': (0.35, -0.3, 1)})),
], twist=6, fall=P_.fall_back, hover=0.1, extra=in_palm, cast=[
    (0.4, dict(root=(-0.02, 0, -0.04), pelvis=(16, 0, 0), belly=(20, 0, 0), chest=(24, 0, 0), head=(-30, 0, 0), hands={'L': (0.4, 0.16, 0.7), 'R': (0.36, -0.22, 0.7)}, wrist={'L': (-40, 0, 0), 'R': (0, 0, 0)}, aim={'R': (0.5, -0.1, 1)})),
    (0.62, dict(root=(-0.08, 0, 0.16), pelvis=(-4, 0, 0), belly=(-6, 0, 0), chest=(-8, 0, 0), head=(-8, 0, 0), hands={'L': (0.24, 0.52, 1.44), 'R': (0.2, -0.5, 1.34)}, elbows={'L': (0, 1, -0.4), 'R': (0, -1, -0.4)}, wrist={'L': (-70, 0, 0), 'R': (0, 0, 0)}, aim={'R': (-0.1, -0.25, 1)})),
    (0.78, dict(root=(-0.08, 0, 0.2), pelvis=(-8, 0, 0), belly=(-8, 0, 0), chest=(-12, 0, 0), head=(-14, 0, 0), hands={'L': (0.18, 0.62, 1.52), 'R': (0.14, -0.58, 1.4)}, elbows={'L': (0, 1, -0.4), 'R': (0, -1, -0.4)}, wrist={'L': (-80, 0, 0), 'R': (0, 0, 0)}, aim={'R': (-0.2, -0.3, 1)})),
    (0.9, dict(root=(-0.08, 0, 0.17), pelvis=(-6, 0, 0), belly=(-6, 0, 0), chest=(-10, 0, 0), head=(-14, 0, 0), hands={'L': (0.2, 0.6, 1.46), 'R': (0.16, -0.56, 1.36)}, elbows={'L': (0, 1, -0.4), 'R': (0, -1, -0.4)}, wrist={'L': (-78, 0, 0), 'R': (0, 0, 0)}, aim={'R': (-0.18, -0.3, 1)})),
])


# ───────────── 숲의 타락자 ─────────────
def horror_rest(broken=False):
    r = {'base': ((0, 0, 0.0), (0, 0, 0.42)), 't1': ((0, 0, 0.42), (0, 0, 0.8)), 't2': ((0, 0, 0.8), (0, 0, 1.24)), 'jaw': ((0.1, 0, 0.86), (0.3, 0, 0.78)), 'top': ((-0.02, 0, 1.24), (-0.05, 0, 1.6))}
    for s, y in (('L', 1), ('R', -1)):
        a, b, c = V((0.0, 0.24 * y, 1.12)), V((0.0, 0.62 * y, 0.98)), V((0.16, 0.8 * y, 0.58))
        r['uarm' + s], r['farm' + s], r['hand' + s] = (a, b), (b, c), (c, c + V((0.05, 0.02 * y, -0.2)))
    if broken:  # 부서지는 몸: 가운데 줄기가 둘로 쪼개지고, 조각이 튄다
        r['t1a'] = r['t1b'] = r['t1']
        for i in range(CHIPS):
            r[f'chip{i}'] = ((0, 0, 0), (0, 0, 0.1))
    return r


CHIPS = 16
# 함께 떨어지는 덩어리: 뼈 묶음, 부러진 자리 (가운데, 방향, 굵기, 가시 수)
CHUNKS = [('stump', ('base',), [((0, 0, 0.4), (0, 0, 1), 0.2, 20)]),
          ('left', ('t1a',), [((0, 0.09, 0.76), (0.1, 0.1, 1), 0.12, 8), ((0, 0.09, 0.45), (0, 0.1, -1), 0.11, 8), ((0.02, 0.0, 0.62), (0.2, -1, 0.1), 0.13, 9)]),
          ('right', ('t1b',), [((0, -0.09, 0.76), (0.1, -0.1, 1), 0.12, 8), ((0, -0.09, 0.45), (0, -0.1, -1), 0.11, 8), ((0.02, 0.0, 0.62), (-0.1, 1, 0.1), 0.13, 9)]),
          ('torso', ('t2',), [((0, 0, 0.8), (0, 0, -1), 0.21, 20), ((-0.04, 0, 1.31), (-0.1, 0, 1), 0.12, 10)]),
          ('crown', ('top',), [((-0.045, 0, 1.34), (0.1, 0, -1), 0.11, 10)]),
          ('armL', ('uarmL', 'farmL', 'handL'), [((0, 0.27, 1.11), (0, -1, 0.3), 0.105, 10)]),
          ('armR', ('uarmR', 'farmR', 'handR'), [((0, -0.27, 1.11), (0, 1, 0.3), 0.105, 10)])]


def splinters(B, bone, c, d, R, n, rnd):
    """부러진 자리: 뾰족하게 뜯긴 속나무"""
    c, d = V(c), V(d).normalized()
    a = d.cross(V((0.3, 0.2, 1)) if abs(d.z) < 0.9 else V((1, 0, 0))).normalized()
    b = d.cross(a)
    B.ell(bone, c + d * R * 2.6, (R * 2.6,) * 3, k=0.006, op='-')     # 먼저 싹둑 자르고
    for i in range(n):                                                # 그 위에 길고 짧은 나뭇결
        w, q = rnd.uniform(0, W2), math.sqrt((i + 0.5) / n) * R * 0.92
        o = c + a * math.cos(w) * q + b * math.sin(w) * q
        L = R * rnd.choice((0.35, 0.5, 0.8, 1.25))
        B.cone(bone, o - d * 0.05, o + d * L + a * rnd.uniform(-0.02, 0.02) + b * rnd.uniform(-0.02, 0.02), R * rnd.uniform(0.2, 0.32), 0.003, k=0.006, col=mul(RAW, rnd.uniform(0.5, 1.2)))
        B.prims[-1]['late'] = True


RAW = (0.47, 0.31, 0.165)


def bark(k=26, amt=0.55):
    """나무껍질: 세로로 갈라진 골"""
    def f(v, n, c):
        a = np.arctan2(v[:, 1], v[:, 0])
        q = a * k / 6.28 * 2 + 1.7 * np.sin(v[:, 2] * 9 + a * 2) + 0.9 * np.sin(v[:, 2] * 23 + a * 5)
        g = np.abs(np.sin(q * 1.5))
        return c * (1 - amt * np.clip(1 - g / 0.45, 0, 1) + 0.25 * np.clip((g - 0.8) / 0.2, 0, 1))[:, None]
    return f


def moss(B, P, wood, count):
    """이끼: 어깨와 팔에서 늘어짐"""
    if not count:
        return
    L = B.last
    v, n = L['verts'], L['nor']
    face = (v[:, 0] > 0.13) & (np.abs(v[:, 1]) < 0.2)
    up = (n[:, 2] > -0.1) & (n[:, 2] < 0.62) & (v[:, 2] > 0.86) & ~face   # 위를 보는 살에 심으면 털이 몸속으로 들어가 까만 점만 남는다
    L['fur'] = np.where(up, 0.2, np.where((n[:, 2] > 0.1) & (n[:, 2] < 0.6) & (v[:, 2] < 0.32) & (v[:, 2] > 0.06), 0.05, 0)).astype(np.float32)
    B.tufts(count, lambda p: V((p[0] * 0.8, p[1] * 0.8, -1.7)), wood, width=0.018, col=P['moss'], dark=0.45, tip=1.7, jitter=0.2, lift=0.25, seed=6)


def horror(P, broken=False):
    """썩은 고목: 부릅뜬 옹이 눈, 세로로 쪼개진 큰 입, 갈퀴 가지 팔, 땅을 움켜쥔 뿌리. broken = 덩어리마다 따로 (무너질 때)"""
    B = K.Body(horror_rest(broken))
    rnd = random.Random(11)
    wood = K.flesh_mat('bark', noise=8, mix=0.6, bump=1.5, rough=0.9, spec=0.12)
    f, dk, lt = P['bark'], P['dark'], P['light']
    B.col = f
    # 뿌리
    for i in range(9):
        a = i / 9 * W2 + rnd.uniform(-0.15, 0.15)
        L = rnd.uniform(0.5, 0.72)
        d = V((math.cos(a), math.sin(a), 0))
        sd = V((-d.y, d.x, 0)) * rnd.uniform(-0.12, 0.12)
        pts = [d * 0.12 + V((0, 0, 0.4)), d * 0.26 + V((0, 0, 0.17)), d * L * 0.68 + sd * 0.6 + V((0, 0, 0.085)), d * L + sd + V((0, 0, 0.02))]
        B.path('base', pts, [0.11, 0.092, 0.058, 0.014], k=0.05, col=lerp(f, dk, 0.4))
        if i % 2:
            B.path('base', [pts[2], pts[2] + V((-d.y, d.x, 0)) * 0.12 + d * 0.12 + V((0, 0, -0.06))], [0.042, 0.01], k=0.03, col=dk)
    # 몸통: 뒤틀린 줄기 여러 가닥
    B.cone('base', (0, 0, 0.14), (0, 0, 0.42), 0.25, 0.2, k=0.08)
    B.cone('t1', (0, 0, 0.4), (0, 0, 0.8), 0.195, 0.23, k=0.08)
    B.cone('t2', (0, 0, 0.8), (-0.02, 0, 1.18), 0.24, 0.2, k=0.08)
    B.cone('t2', (-0.02, -0.17, 1.12), (-0.02, 0.17, 1.12), 0.13, 0.13, k=0.08)
    B.cone('top', (-0.02, 0, 1.2), (-0.06, 0, 1.44), 0.15, 0.085, k=0.08)
    for i in range(9):
        a = i / 9 * W2 + 0.2
        tw = 0.7 * (-1) ** i
        for bn, z0, z1, r0, r1 in (('base', 0.1, 0.42, 0.25, 0.2), ('t1', 0.42, 0.8, 0.2, 0.235), ('t2', 0.8, 1.22, 0.235, 0.17)):
            if bn == 't2' and math.cos(a) > 0.55:
                continue
            p = lambda z, r: V((math.cos(a + tw * z) * r, math.sin(a + tw * z) * r, z))  # noqa: E731,B023
            B.path(bn, [p(z0, r0), p((z0 + z1) / 2, (r0 + r1) / 2 + 0.012), p(z1, r1)], [0.042, 0.036, 0.042], k=0.03, col=lt if i % 3 == 0 else f)
    # 얼굴
    for y in (1, -1):
        B.cone('t2', (0.25, 0.012 * y, 1.085), (0.19, 0.15 * y, 1.155), 0.045, 0.036, k=0.03, col=dk)  # 눈썹 옹이
        B.path('t2', [(0.24, 0.055 * y, 0.96), (0.2, 0.15 * y, 0.95), (0.16, 0.2 * y, 1.03)], [0.034, 0.034, 0.03], k=0.025, col=lt)  # 광대
        B.ell('t2', (0.24, 0.082 * y, 1.045), (0.07, 0.05, 0.036), rot=(24 * y, 0, 0), k=0.014, op='-')
        B.path('t2', [(0.22, 0.15 * y, 0.94), (0.22, 0.145 * y, 0.83)], [0.032, 0.03], k=0.025, col=f)
    B.path('t2', [(0.255, 0, 1.06), (0.29, 0, 0.98)], [0.03, 0.04], k=0.025, col=lt)  # 코 옹이
    B.ell('t2', (0.24, 0, 0.855), (0.13, 0.115, 0.085), k=0.02, op='-')
    # 팔: 굵은 가지
    for s, y in (('L', 1), ('R', -1)):
        a, b = B.rest['uarm' + s]
        c, t = B.rest['hand' + s]
        B.path('uarm' + s, [a, a.lerp(b, 0.5) + V((0, 0, 0.03)), b], [0.115, 0.082, 0.078], k=0.05)
        B.path('farm' + s, [b, b.lerp(c, 0.5) + V((-0.03, 0.03 * y, 0)), c], [0.08, 0.095, 0.06], k=0.04, col=lerp(f, dk, 0.3))
        for i in range(4):
            q = i / 4 * W2
            o = V((math.cos(q) * 0.05, 0, math.sin(q) * 0.05))
            B.path('uarm' + s, [a + o * 1.6, a.lerp(b, 0.55) + o * 1.5 + V((0, 0, 0.03)), b + o * 1.2], [0.03, 0.026, 0.028], k=0.02, col=lt if i % 2 else f)
            o = V((math.cos(q) * 0.06, math.sin(q) * 0.06, 0))
            B.path('farm' + s, [b + o, b.lerp(c, 0.5) + o * 1.35 + V((-0.03, 0.03 * y, 0)), c + o * 0.6], [0.03, 0.03, 0.024], k=0.02, col=dk if i % 2 else f)
        d = (t - c).normalized()
        B.ell('hand' + s, c + d * 0.02, (0.075, 0.066, 0.075), k=0.03, col=dk)
        fw = V((1, 0, 0))
        for i in range(4):  # 갈퀴 손가락
            u = (i - 1.5) / 1.5
            p0 = c + d * 0.05 + fw * u * 0.05
            p1 = p0 + (d + fw * u * 0.55 + V((0, 0.25 * y, 0))).normalized() * 0.15
            p2 = p1 + (d + fw * u * 0.25 + V((0, -0.35 * y, 0))).normalized() * 0.15
            p3 = p2 + (d + V((0, -0.7 * y, 0))).normalized() * 0.09
            B.path('hand' + s, [p0, p1, p2, p3], [0.036, 0.03, 0.021, 0.004], k=0.016, col=dk)
        p0 = c + d * 0.02 + fw * 0.06
        B.path('hand' + s, [p0, p0 + V((0.12, 0, -0.03)), p0 + V((0.18, 0, -0.12))], [0.032, 0.025, 0.004], k=0.016, col=dk)
    if not broken:
        B.build('body', cell=0.0135, mat=wood, ao=(0.04, 0.95), ridge=(0.035, 0.7), shade=bark())
        moss(B, P, wood, 1000)
    else:
        whole, cut = B.prims, random.Random(5)
        for name, bones, ends in CHUNKS:
            side = {'t1a': 1, 't1b': -1}.get(bones[0])
            if side:  # 줄기를 좌우로 쪼갠다
                B.prims = [{**q, 'bone': bones[0]} for q in whole if q['bone'] == 't1' and (q['a'][1] + q['b'][1]) * side > 0.02]
                B.cone(bones[0], (0, 0.085 * side, 0.44), (0, 0.095 * side, 0.78), 0.115, 0.135, k=0.08)
            else:
                B.prims = [q for q in whole if q['bone'] in bones]
            for c, d, R, n in ends:
                splinters(B, bones[0], c, d, R, n, cut)
            B.build(name, cell=0.0135, mat=wood, ao=(0.04, 0.95), ridge=(0.035, 0.7), shade=bark())
            moss(B, P, wood, {'torso': 420, 'armL': 260, 'armR': 260}.get(name, 0))
        chip = solid('chip', lerp(f, RAW, 0.45), noise_scale=11, noise_mix=0.8, bump=1.0)
        for i in range(CHIPS):  # 튀는 나뭇조각: 납작하고 길쭉하게 뜯긴 것
            with B.rigid(f'chip{i}'):
                L = cut.uniform(0.12, 0.34)
                o = C.limb((0, 0, -L / 2), (0, 0, L * 0.18), 0.012, L * 0.16, chip, sub=0, verts=5)
                o.scale.x *= 0.45
                o = C.limb((0, 0, L * 0.18), (L * 0.05, 0, L / 2), L * 0.16, 0.004, chip, sub=0, verts=5)
                o.scale.x *= 0.45
    # 턱
    B.path('jaw', [(0.12, 0.125, 0.84), (0.25, 0.085, 0.775), (0.295, 0, 0.765), (0.25, -0.085, 0.775), (0.12, -0.125, 0.84)], [0.045, 0.05, 0.055, 0.05, 0.045], k=0.03, col=lt)
    B.path('jaw', [(0.28, 0, 0.76), (0.29, 0, 0.66), (0.26, 0.01, 0.58)], [0.045, 0.03, 0.006], k=0.03, col=dk)
    for y in (1, -1):
        B.path('jaw', [(0.24, 0.07 * y, 0.765), (0.245, 0.08 * y, 0.67)], [0.035, 0.006], k=0.03, col=dk)
    B.build('jaw', cell=0.0115, mat=wood, ao=(0.03, 0.8), shade=bark())
    dark = style.material('mouth', (0.05, 0.018, 0.008), noise_mix=0.2)
    spl = solid('splinter', P['tooth'], noise_scale=14, noise_mix=0.6, bump=0.9)
    with B.rigid('t2'):
        C.ball((0.15, 0, 0.865), 0.115, dark, scale=(0.7, 1.0, 0.95), sub=1)
        for y in (1, -1):
            e = C.eye((0.208, 0.082 * y, 1.043), 0.036, P['eye'], 1.6)
            e.scale = (0.7, 1.15, 0.72)
        for i in range(8):  # 부러진 나뭇결 이빨
            y = (i - 3.5) * 0.029
            C.limb((0.262 - abs(y) * 0.45, y, 0.945), (0.285 - abs(y) * 0.45, y * 0.92, 0.945 - (0.055 if i % 2 else 0.088)), 0.0165, 0.002, spl, sub=0, verts=5)
    with B.rigid('jaw'):
        for i in range(7):
            y = (i - 3) * 0.032
            C.limb((0.285 - abs(y) * 0.5, y, 0.8), (0.295 - abs(y) * 0.5, y * 0.92, 0.8 + (0.05 if i % 2 else 0.078)), 0.016, 0.002, spl, sub=0, verts=5)
    twig = solid('twig', dk, noise_scale=14, noise_mix=0.6, bump=1.0)

    def branch(p, d, L, r, depth):
        pts, q = [V(p)], V(d).normalized()
        for i in range(4):
            q = (q + V((rnd.uniform(-0.35, 0.35), rnd.uniform(-0.35, 0.35), rnd.uniform(-0.1, 0.35)))).normalized()
            pts.append(pts[-1] + q * L / 4)
        C.chain(pts, [r, r * 0.8, r * 0.6, r * 0.38, r * 0.06], twig, joints=False)
        if depth:
            for i in (1, 2, 3):
                e = (q + V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.2, 0.7)))).normalized()
                branch(pts[i], e, L * 0.5, r * 0.5, depth - 1)
    with B.rigid('top'):  # 앙상한 머리 가지
        for i, (y, x, L) in enumerate(((0.55, 0.05, 0.6), (-0.6, 0.0, 0.62), (0.15, -0.35, 0.5), (-0.2, 0.35, 0.42), (1.0, -0.3, 0.42), (-1.05, -0.2, 0.44))):
            branch((-0.05 + x * 0.1, y * 0.07, 1.36), (x, y, 1.0 if i < 4 else 0.35), L, 0.044, 1)
    cap, gill = solid('cap', P['cap'], noise_scale=14), solid('gill', P['gill'], noise_scale=14)
    with B.rigid('t2'):  # 버섯 층
        for i in range(9):
            a, z = rnd.choice((1, -1)) * rnd.uniform(1.0, 2.3), rnd.uniform(0.86, 1.12)
            p = V((math.cos(a) * 0.235, math.sin(a) * 0.235, z))
            q = rnd.uniform(0.03, 0.055)
            C.ball(p, q, cap, scale=(1, 1, 0.38), sub=1)
            C.ball(p - V((0, 0, 0.012)), q * 0.9, gill, scale=(1, 1, 0.25), sub=0)
    bone = solid('bone', P['bone'], noise_scale=9, noise_mix=0.7, bump=0.6)
    with B.rigid('base'):  # 뿌리에 얽힌 해골
        m = P_.M_(bone, P['eye'])
        NM.skull(m, bone, (0.42, 0.17, 0.1), 0.075, (1, 0.5, 0.1), jaw=0.0, horn=0, lit=False)
        NM.skull(m, bone, (0.34, -0.3, 0.085), 0.07, (1, -0.9, -0.05), jaw=0.0, horn=0, lit=False, tilt=0.5)
        for i in range(5):
            a = rnd.uniform(-1.2, 1.2)
            p = V((math.cos(a) * 0.5, math.sin(a) * 0.52, 0.03))
            NM.bone(bone, p, p + V((rnd.uniform(-0.1, 0.1), rnd.uniform(-0.12, 0.12), 0.015)), 0.013)
    return B


H0 = dict(base=(0, 0, 0), t1=(0, 0, 0), t2=(4, 0, 0), top=(0, 0, 0), jaw=4, L=(0.3, 0.66, 0.5), R=(0.3, -0.66, 0.5), eL=(-0.5, 1, 0.5), eR=(-0.5, -1, 0.5), wL=(-10, 0, 0), wR=(-10, 0, 0), lift=0.0)
# 때리는 순간: a1 0.58, a2 0.6 (동작 길이에서 몇 번째인가)
H_A1 = [(0, H0),
        (0.32, {**H0, 't1': (-6, -10, -4), 't2': (-8, -16, 0), 'jaw': 14, 'R': (-0.2, -0.82, 1.5), 'eR': (-0.4, -1, 0.3), 'L': (0.4, 0.6, 0.7), 'wR': (-30, 0, 0)}),
        (0.43, {**H0, 't1': (-7, -12, -5), 't2': (-10, -19, 0), 'jaw': 18, 'R': (-0.26, -0.82, 1.55), 'eR': (-0.4, -1, 0.3), 'L': (0.42, 0.58, 0.72), 'wR': (-36, 0, 0)}),
        (0.58, {**H0, 't1': (12, 10, 0), 't2': (18, 16, 0), 'jaw': 30, 'R': (0.84, -0.06, 0.34), 'eR': (0, -1, 0.6), 'L': (0.0, 0.78, 0.56), 'wR': (24, 0, 0)}),
        (0.7, {**H0, 't1': (13, 13, 0), 't2': (19, 20, 0), 'jaw': 24, 'R': (0.76, 0.1, 0.3), 'eR': (0, -1, 0.6), 'L': (-0.04, 0.78, 0.56), 'wR': (26, 0, 0)}), (1, H0)]
H_A2 = [(0, H0),
        (0.34, {**H0, 't1': (-8, 0, 0), 't2': (-14, 0, 0), 'top': (-6, 0, 0), 'jaw': 28, 'L': (0.05, 0.66, 1.7), 'R': (0.05, -0.66, 1.7), 'eL': (0, 1, 0.2), 'eR': (0, -1, 0.2), 'wL': (-20, 0, 0), 'wR': (-20, 0, 0)}),
        (0.47, {**H0, 't1': (-10, 0, 0), 't2': (-17, 0, 0), 'top': (-8, 0, 0), 'jaw': 34, 'L': (0.0, 0.64, 1.76), 'R': (0.0, -0.64, 1.76), 'eL': (0, 1, 0.2), 'eR': (0, -1, 0.2), 'wL': (-28, 0, 0), 'wR': (-28, 0, 0)}),
        (0.6, {**H0, 't1': (16, 0, 0), 't2': (20, 0, 0), 'top': (6, 0, 0), 'jaw': 34, 'L': (0.6, 0.44, 0.17), 'R': (0.6, -0.44, 0.17), 'eL': (-0.1, 1, 0.8), 'eR': (-0.1, -1, 0.8), 'wL': (16, 0, 0), 'wR': (16, 0, 0)}),
        (0.75, {**H0, 't1': (14, 0, 0), 't2': (17, 0, 0), 'top': (2, 0, 0), 'jaw': 24, 'L': (0.6, 0.44, 0.15), 'R': (0.6, -0.44, 0.15), 'eL': (-0.1, 1, 0.8), 'eR': (-0.1, -1, 0.8), 'wL': (18, 0, 0), 'wR': (18, 0, 0)}), (1, H0)]


def crawl(t):
    """기어가기: 두 팔을 번갈아 앞으로 뻗어 땅을 짚고 몸을 끌어당긴다 (한 바퀴 = 게임에서 약 3칸)"""
    w = W2 * t
    a, h, _ = K.step(t, 0.36, 0.3, 0.56)
    b, g, _ = K.step(t + 0.5, 0.36, 0.3, 0.56)
    yaw = -16 * (a - b) / 0.72      # 뻗는 쪽 어깨가 앞으로
    lag = -16 * (K.step(t - 0.07, 0.36, 0.3, 0.56)[0] - K.step(t + 0.43, 0.36, 0.3, 0.56)[0]) / 0.72
    heave = math.sin(2 * w - 0.6)   # 당길 때마다 울컥
    return {**H0, 'lift': 0.02 + 0.02 * heave, 'base': (2.5 * heave, yaw * 0.3, 3 * math.sin(w)),
            't1': (12 + 2.5 * heave, yaw * 0.45, 4 * math.sin(w)), 't2': (15 + 3 * math.sin(2 * w - 1.1), yaw * 0.55, 3 * math.sin(w - 0.5)),
            'top': (-6 * math.sin(2 * w - 1.7), lag * 0.5 - yaw * 0.3, -6 * math.sin(w - 0.9)), 'jaw': 16 + 7 * math.sin(2 * w - 0.4),
            'L': (0.55 + a, 0.52, 0.1 + h), 'R': (0.55 + b, -0.52, 0.1 + g), 'eL': (-0.3, 1, 0.5), 'eR': (-0.3, -1, 0.5),
            'wL': (-20 + 60 * h, 0, 0), 'wR': (-20 + 60 * g, 0, 0)}


def horror_pose(B, act, t):
    w = W2 * t
    if act == 'walk':
        p = crawl(t)
    elif act == 'idle':  # 숨쉬듯 일렁임 (끝과 처음이 이어짐)
        sn, c = math.sin(w), math.cos(w)
        p = {**H0, 't1': (2 * sn, 0, 2.5 * c), 't2': (4 + 2.5 * math.sin(w - 0.6), 3 * c, 2 * math.cos(w - 0.6)), 'top': (3 * math.sin(w - 1.2), 0, 4 * math.cos(w - 1.2)), 'jaw': 5 + 4 * math.sin(w),
             'L': (0.3 + 0.05 * math.sin(w - 1), 0.66 + 0.03 * c, 0.52 + 0.05 * math.sin(w - 0.4)), 'R': (0.3 + 0.05 * math.sin(w + 1.6), -0.66 + 0.03 * c, 0.52 + 0.05 * math.sin(w + 2.4)),
             'wL': (-10 + 8 * math.sin(w - 1.6), 0, 0), 'wR': (-10 + 8 * math.sin(w + 1.0), 0, 0)}
    else:
        ks = {'a1': H_A1, 'a2': H_A2}[act]
        p = K.keys(ks, t)
        # 무거운 몸: 밑동이 먼저, 머리 가지와 손은 조금 늦게 따라온다
        a, b = K.keys(ks, max(0, t - 0.03)), K.keys(ks, max(0, t - 0.07))
        v = (p['t2'][0] + p['t1'][0] - b['t2'][0] - b['t1'][0], p['t2'][1] + p['t1'][1] - b['t2'][1] - b['t1'][1])
        q = 1 - max(0, (t - 0.9) / 0.1)
        p = {**p, 't2': K.mix(p['t2'], a['t2'], q), 'wL': K.mix(p['wL'], b['wL'], q), 'wR': K.mix(p['wR'], b['wR'], q),
             'top': (p['top'][0] - 0.55 * v[0] * q, p['top'][1] - 0.4 * v[1] * q, p['top'][2])}
    return horror_mats(B, p)


def horror_mats(B, p):
    r = B.rest
    M = {'base': Matrix.Translation((0, 0, p['lift'])) @ K.around(V((-0.15, 0, 0.05)), K.euler(*p['base']))}
    M['t1'] = M['base'] @ K.around(r['t1'][0], K.euler(*p['t1']))
    M['t2'] = M['t1'] @ K.around(r['t2'][0], K.euler(*p['t2']))
    M['top'] = M['t2'] @ K.around(r['top'][0], K.euler(*p['top']))
    M['jaw'] = M['t2'] @ K.around(r['jaw'][0], K.euler(p['jaw']))
    for s in 'LR':
        a, b = r['uarm' + s]
        c = r['farm' + s][1]
        sh = M['t2'] @ a
        el, wr = K.ik(sh, V(p[s]), (b - a).length, (c - b).length, V(p['e' + s]))
        M['uarm' + s] = K.swing(M['t2'], a, b, sh, el)
        M['farm' + s] = K.swing(M['uarm' + s], b, c, el, wr)
        M['hand' + s] = M['farm' + s] @ K.around(c, K.euler(*p['w' + s]))
    return M


# 무너짐: 팔을 치켜들고 몸부림치다가(0~0.3) 위에서부터 부서져 내린다
H_FALL = [(0, H0),
          (0.13, {**H0, 't1': (-9, 5, 4), 't2': (-15, 9, 5), 'top': (-10, 0, 6), 'jaw': 36, 'L': (0.12, 0.84, 1.42), 'R': (0.05, -0.82, 1.35), 'eL': (0, 1, 0.2), 'eR': (0, -1, 0.2), 'wL': (-26, 0, 0), 'wR': (-26, 0, 0)}),
          (0.24, {**H0, 't1': (-3, -8, -5), 't2': (2, -14, -6), 'top': (4, 0, -8), 'jaw': 30, 'L': (0.3, 0.86, 1.2), 'R': (0.2, -0.86, 1.05), 'eL': (0, 1, 0.2), 'eR': (0, -1, 0.2)}),
          (0.42, {**H0, 't1': (6, 10, 8), 't2': (14, 14, 8), 'jaw': 36, 'L': (0.35, 0.8, 0.7), 'R': (0.4, -0.7, 0.55)}), (1, {**H0, 't1': (10, 12, 10), 't2': (20, 16, 10), 'jaw': 30})]
# 덩어리: 쉬는 자리의 무게 중심, 떨어지기 시작 ~ 땅에 닿음, 닿는 자리, 도는 각도 (숙임, 돎, 기울임), 솟구침
FALL = {'crown': ((-0.04, 0, 1.5), 0.2, 0.47, (-0.5, -0.7, 0.2), (-30, 40, 118), 0.3),
        'armR': ((0.06, -0.62, 0.9), 0.28, 0.5, (0.5, -0.78, 0.13), (62, -35, 30), 0.12),
        'left': ((0, 0.1, 0.61), 0.37, 0.6, (-0.22, 0.52, 0.14), (-30, 25, -84), 0.1),
        'right': ((0, -0.1, 0.61), 0.35, 0.57, (0.16, -0.46, 0.13), (20, -15, 82), 0.08),
        'torso': ((0.02, 0, 1.0), 0.4, 0.66, (0.16, 0.05, 0.3), (-66, 16, -14), 0.05),
        'armL': ((0.06, 0.62, 0.9), 0.52, 0.72, (0.52, 0.74, 0.12), (56, 40, -34), 0.08)}
HANGS = {'crown': 'torso', 'armL': 'torso', 'armR': 'torso'}   # 몸통에 매달린 것


def drop(c0, spec, t):
    """떨어지는 덩어리의 움직임 (c0 = 떨어지기 시작할 때의 무게 중심)"""
    _, t0, t1, to, turn, hop = spec
    u = min(1, max(0, (t - t0) / (t1 - t0)))
    to = V(to)
    at = c0.lerp(to, u)
    at.z = c0.z + (to.z - c0.z) * u * u + hop * 4 * u * (1 - u)
    k = u
    if t > t1:  # 한 번 튀고 가라앉음
        q = min(1, (t - t1) / 0.1)
        at.z += 0.05 * math.sin(math.pi * q)
        k = 1 + 0.07 * math.sin(math.pi * q)
    return Matrix.Translation(at) @ K.euler(*[a * k for a in turn]) @ Matrix.Translation(-c0)


def horror_fall(B, act, t):
    t *= 0.86   # 다 떨어진 뒤의 똑같은 장면은 찍지 않는다

    def held(u):
        """아직 붙어 있는 몸의 자세"""
        p = K.keys(H_FALL, u)
        if u < 0.42:  # 부르르 떪
            s = math.sin(u * 95) * 2.2 * min(1, u / 0.1)
            p = {**p, 't1': (p['t1'][0], p['t1'][1] + s, p['t1'][2]), 'top': (p['top'][0] + s * 2, p['top'][1], p['top'][2] - s * 2)}
        m = horror_mats(B, p)
        m['t1a'] = m['t1b'] = m['t1']
        return m
    bones = {n: b for n, b, _ in CHUNKS}
    bones['torso'] = ('t2', 'jaw')

    def chunk(name, u):
        """덩어리의 뼈 행렬"""
        spec = FALL.get(name)
        up = HANGS.get(name)

        def own(q):
            m = held(q)
            if up and q > FALL[up][1]:  # 몸통이 먼저 떨어지면 매달려 따라간다
                x = lift(up, q)
                return {b: x @ m[b] for b in bones[name]}
            return {b: m[b] for b in bones[name]}
        if not spec or u <= spec[1]:
            return own(u)
        x = lift(name, u, own(spec[1]))
        return {b: x @ v for b, v in own(spec[1]).items()}

    def lift(name, u, at=None):
        spec = FALL[name]
        m = at or {b: held(spec[1])[b] for b in bones[name]}
        return drop(m[bones[name][0]] @ V(spec[0]), spec, u)
    M = {}
    for name in bones:
        if name == 'torso' and t > FALL['torso'][1]:
            m = held(FALL['torso'][1])
            x = lift('torso', t)
            M.update({b: x @ m[b] for b in bones[name]})
        else:
            M.update(chunk(name, t))
    rnd = random.Random(23)
    for i in range(CHIPS):
        a, z = rnd.uniform(0, W2), rnd.uniform(0.45, 1.15)
        t0 = rnd.choice((0.2, 0.3, 0.36, 0.4, 0.42)) + rnd.uniform(0, 0.03)
        far = rnd.uniform(0.55, 1.2)
        spec = (None, t0, t0 + rnd.uniform(0.2, 0.3), (math.cos(a) * far, math.sin(a) * far, 0.03), (rnd.uniform(200, 500), rnd.uniform(0, 360), 90), rnd.uniform(0.15, 0.5))
        c0 = V((math.cos(a) * 0.1, math.sin(a) * 0.1, z))
        M[f'chip{i}'] = Matrix.Scale(0.001, 4) if t <= t0 else drop(c0, spec, t) @ Matrix.Translation(c0)
    return M


E_RED, E_ORG, E_YEL = A1.E_RED, A1.E_ORG, A1.E_YEL
MOBS = {
    'wolflord_boss': D(make=dire, pose=howl_pose, tall=104, face=math.radians(14), frame=(280, 220, 70), anims=ANIMS,
                       pal=D(kind='lord', fur=(0.15, 0.145, 0.15), back=(0.04, 0.036, 0.04), belly=(0.27, 0.255, 0.24), bone=(0.56, 0.47, 0.32), horn=(0.14, 0.105, 0.08), iron=(0.17, 0.15, 0.14), eye=E_ORG)),
    'witch_boss': D(make=witch, pose=witch_pose, tall=132, frame=(280, 230, 70), anims=ANIMS,
                    pal=D(cloth=(0.06, 0.06, 0.05), trim=(0.1, 0.075, 0.05), dirt=(0.028, 0.026, 0.018), flesh=(0.34, 0.35, 0.2), hair=(0.2, 0.2, 0.18), feather=(0.035, 0.034, 0.042), wood=(0.105, 0.07, 0.045), bone=(0.5, 0.42, 0.27), flame=(0.26, 0.44, 0.025), eye=E_YEL)),
    'horror_boss': D(make=horror, pose=horror_pose, fall=(lambda P: horror(P, True), horror_fall), off=0.9, boss='forestHorror', tall=215, frame=(460, 400, 110), anims=LORD, out=1.5,
                     pal=D(bark=(0.15, 0.105, 0.07), dark=(0.07, 0.052, 0.04), light=(0.25, 0.185, 0.125), tooth=(0.42, 0.33, 0.2), moss=(0.13, 0.15, 0.05), cap=(0.17, 0.095, 0.055), gill=(0.24, 0.19, 0.12), bone=(0.47, 0.4, 0.27), eye=E_ORG)),
}
