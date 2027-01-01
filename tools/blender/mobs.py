# 필드 몹 그림: 몹마다 서기·걷기·때리기·쓰러지기 장면 (도구는 mob_kit.py).
#
# blender --background --factory-startup --python tools/blender/mobs.py -- <임시폴더> <몹> [test[=장면,장면]] [res=4]
#   test = 큰 그림으로 몇 장만 (모양 확인용), pack=<public/art/mobs> = 다 찍고 한 장으로 묶기, packonly=<폴더> = 묶기만
import json
import math
import os
import random
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import creatures as C  # noqa: E402
import mob_kit as K  # noqa: E402
import mobs_act1  # noqa: E402
import mobs_act2  # noqa: E402
import mobs_act3  # noqa: E402
import mobs_act4  # noqa: E402
import mobs_act5  # noqa: E402
import mobs_boss1  # noqa: E402
import mobs_boss2  # noqa: E402
import mobs_boss3  # noqa: E402
import mobs_boss4  # noqa: E402
import mobs_boss5  # noqa: E402
import mobs_boss6  # noqa: E402
import mobs_minion  # noqa: E402
import mobs_fourblade  # noqa: E402
import mobs_rift  # noqa: E402
import mobs_sub1  # noqa: E402
import mobs_sub_moves  # noqa: E402
import mobs_riftsub  # noqa: E402
import mobs_sub5x
import mobs_sub5
import mobs_sub4
import mobs_sub3
import mobs_sub2
import necro_minions as NM  # noqa: E402
import rift_glow  # noqa: E402
import style  # noqa: E402

V = Vector
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def solid(name, c, **kw):
    a = dict(noise_scale=12, noise_mix=0.5, dark=0.5, bump=0.4)
    a.update(kw)
    return style.material(name, c, **a)


# ───────────── 구울 ─────────────
def ghoul(P):
    r = K.human_rest(sh=0.165, arm=1.18, torso=0.96, neck=0.11, spread=0.1)
    B = K.Body(r)
    skin = K.flesh_mat('skin', noise=8, mix=0.5, bump=0.6)
    bone = solid('bone', P['bone'])
    dark = style.material('mouth', (0.03, 0.008, 0.006), noise_mix=0.1)
    f, dirt = P['flesh'], P['dirt']
    K.anatomy(B, f, bulk=0.92, gaunt=0.75, rib=0.0115, bone_col=tuple(c * 1.35 for c in f), shin_col=tuple((a + b) / 2 for a, b in zip(f, dirt)))
    nz, hz = B.rest['neck'][0].z, B.rest['head'][0].z
    B.cone('neck', (0, 0, nz - 0.02), (0.02, 0, hz + 0.05), 0.047, 0.042, k=0.03, col=f)
    for y in (1, -1):
        B.cone('neck', (0.03, 0.025 * y, nz - 0.03), (0.015, 0.05 * y, hz + 0.05), 0.012, 0.013, k=0.012, col=f)
    B.build('body', cell=0.0105, mat=skin)
    if P.get('moss'):  # 늪: 어깨와 팔에 늘어진 이끼
        L = B.last
        v, n = L['verts'], L['nor']
        L['fur'] = np.where((n[:, 2] > 0.0) & (v[:, 2] > B.rest['chest'][0].z + 0.08) | (np.abs(v[:, 1]) > 0.24), 0.11, 0).astype(np.float32)
        B.tufts(260, lambda p: V((p[0], p[1], -1.6)), skin, width=0.011, col=P['moss'], dark=0.45, tip=1.7, jitter=0.2, lift=0.25, seed=6)
    if P.get('ice'):  # 설원: 등과 어깨에 얼어붙은 고드름
        z = B.rest['neck'][0].z
        mobs_act1.icicles(B, P['ice'], [('chest', (-0.09, 0.055 * i, z - 0.03 - 0.03 * abs(i)), (-0.8, 0.35 * i, 0.7), 0.16 - 0.02 * abs(i)) for i in (-2, -1, 0, 1, 2)] + [('farm' + s, V(B.rest['farm' + s][0]).lerp(V(B.rest['farm' + s][1]), 0.25 + 0.25 * i) + V((-0.02, 0, 0)), (-0.6, 0, -0.8), 0.1) for s in 'LR' for i in range(3)], r=0.022)
    head_ghoul(B, hz, f, skin, bone, dark, P)
    for s in 'LR':
        K.hand(B, s, tuple((a * 0.4 + b * 0.6) for a, b in zip(f, dirt)), skin, bone, size=1.25, claw=0.1, curl=0.5)
        K.toes(B, s, bone)
    with B.rigid('pelvis'):
        z = B.rest['belly'][0].z
        NM.rags([(z + 0.02, 0.09, 0.125, 0), (z - 0.05, 0.108, 0.145, 0), (z - 0.15, 0.122, 0.155, 0.01)], solid('cloth', P['cloth'], noise_scale=7), folds=7, depth=0.16, jag=0.24, seed=3, thick=0.008)
        C.limb((0, -0.12, z - 0.02), (0, 0.12, z - 0.02), 0.018, 0.018, solid('rope', (0.2, 0.15, 0.09)), sub=0)
    return B


def head_ghoul(B, hz, f, skin, bone, dark, P):
    q = 1.12

    def h(x, y, z):
        return (0.03 + (x - 0.03) * q, y * q, hz + z * q)

    pale = tuple(c * 1.25 for c in f)
    B.col = f
    B.ell('head', h(0.03, 0, 0.115), (0.1, 0.082, 0.088), k=0.03)
    B.ell('head', h(0.0, 0, 0.14), (0.09, 0.074, 0.07), k=0.02, fur=0.16)
    B.cone('head', h(0.075, 0, 0.1), h(0.105, 0, 0.045), 0.06, 0.043, k=0.03)
    for y in (1, -1):
        B.cone('head', h(0.118, 0.012 * y, 0.112), h(0.085, 0.066 * y, 0.138), 0.017, 0.016, k=0.012, col=pale)  # 치켜 올라간 눈썹뼈
        B.cone('head', h(0.112, 0.046 * y, 0.066), h(0.02, 0.078 * y, 0.092), 0.017, 0.014, k=0.014, col=pale)  # 광대
        B.cone('head', h(0.015, 0.08 * y, 0.09), h(-0.02, 0.1 * y, 0.125), 0.018, 0.005, k=0.012)  # 뜯긴 귀
        B.ell('head', h(0.13, 0.035 * y, 0.093), (0.036, 0.027, 0.021), rot=(22 * y, 0, 0), k=0.01, op='-')
        B.ell('head', h(0.075, 0.075 * y, 0.03), (0.05, 0.018, 0.03), k=0.012, op='-')  # 꺼진 볼
    B.ell('head', h(0.15, 0, 0.066), (0.022, 0.013, 0.02), k=0.006, op='-')
    B.ell('head', h(0.13, 0, 0.012), (0.075, 0.04, 0.026), k=0.01, op='-')
    B.ell('head', h(0.03, 0, 0.13), (0.09, 0.05, 0.06), k=0.02, op='+')
    B.build('head', cell=0.0062, mat=skin, ao=(0.018, 0.8), ridge=(0.02, 0.5))
    B.tufts(70, lambda p: V((-0.5, p[1] * 9, -1.1)), skin, width=0.009, col=P['hair'], tip=1.3, jitter=0.25, lift=0.25, seed=4)
    for y in (1, -1):
        B.path('jaw', [h(0.02, 0.066 * y, 0.055), h(0.035, 0.058 * y, -0.02), h(0.11, 0.03 * y, -0.05), h(0.135, 0, -0.05)], [0.018, 0.02, 0.019, 0.022], k=0.015, col=f)
    B.build('jaw', cell=0.0062, mat=skin, ao=(0.015, 0.7))
    with B.rigid('head'):
        C.ball(h(0.085, 0, 0.02), 0.045 * q, dark, scale=(1.1, 0.95, 0.75), sub=0)
        for i in range(7):
            a = (i / 6 - 0.5) * 2.1
            p = V(h(0.085 + 0.052 * math.cos(a), 0.04 * math.sin(a), 0.028))
            C.limb(p, p + V((0.006, 0, (-0.045 if i in (1, 5) else -0.03) * q)), 0.0085, 0.001, bone, sub=0, verts=5)
        for y in (1, -1):
            e = C.eye(h(0.112, 0.037 * y, 0.093), 0.0135 * q, P['eye'], 1.6)
            e.scale = (0.7, 1.15, 0.75)
    with B.rigid('jaw'):
        for i in range(6):
            a = (i / 5 - 0.5) * 2.0
            p = V(h(0.082 + 0.05 * math.cos(a), 0.036 * math.sin(a), -0.036))
            C.limb(p, p + V((0.004, 0, (0.042 if i in (1, 4) else 0.028) * q)), 0.008, 0.001, bone, sub=0, verts=5)
        C.ball(h(0.075, 0, -0.03), 0.036 * q, dark, scale=(1.2, 0.9, 0.4), sub=0)


def ghoul_pose(B, act, t):
    """act: idle walk a1 death, t 0~1"""
    H = B.rest['pelvis'][0].z
    base = dict(root=(-0.05, 0, -0.1), pelvis=(16, 0, 0), belly=(18, 0, 0), chest=(20, 0, 0), neck=(-6, 0, 0), head=(-34, 0, 0), jaw=8,
                hands={'L': (0.36, 0.3, 0.44), 'R': (0.3, -0.3, 0.4)}, elbows={'L': (-0.4, 1, 0.1), 'R': (-0.4, -1, 0.1)}, wrist={'L': (-20, 0, 0), 'R': (-20, 0, 0)},
                feet={'L': (0.1, 0.12, 0.07), 'R': (-0.14, -0.12, 0.07)}, toes=(0, 0))
    p = {k: (dict(v) if isinstance(v, dict) else v) for k, v in base.items()}
    if act == 'walk':
        w = 2 * math.pi * t
        for s, o, y in (('L', 0, 1), ('R', 0.5, -1)):
            x, z, a = K.step(t + o, 0.2, 0.11)
            p['feet'][s] = (x - 0.02, 0.11 * y, 0.07 + z)
            p['toes'] = {**(p['toes'] if isinstance(p['toes'], dict) else {}), s: a}
        s = math.cos(w)   # 왼발이 앞이면 +
        p['root'] = (-0.03, 0.02 * math.sin(w + 0.9), -0.12 + 0.022 * math.cos(2 * w + 2.4))
        p['pelvis'] = (18, -9 * s, 3 * math.sin(w))
        p['belly'] = (18, 6 * s, 0)
        p['chest'] = (22, 13 * s, -5 * math.sin(w))
        p['head'] = (-38, -10 * s, 8 * math.sin(w + 0.5))
        p['hands'] = {'L': (0.36 - 0.13 * s, 0.27, 0.44 + 0.05 * math.sin(w)), 'R': (0.36 + 0.13 * s, -0.27, 0.44 - 0.05 * math.sin(w))}
        p['jaw'] = 8 + 5 * math.sin(w)
    elif act == 'a1':
        up = {**base, 'root': (-0.1, 0, -0.07), 'pelvis': (4, -16, 0), 'belly': (4, -12, 0), 'chest': (4, -20, 6), 'head': (-14, 34, 0), 'jaw': 24,
              'hands': {'L': (0.42, 0.16, 0.72), 'R': (0.02, -0.52, 1.34)}, 'elbows': {'L': (-0.4, 1, 0), 'R': (-0.6, -1, -0.5)}, 'wrist': {'L': (-20, 0, 0), 'R': (-50, 0, 0)}, 'feet': {'L': (0.12, 0.12, 0.07), 'R': (-0.2, -0.13, 0.07)}}
        hit = {**base, 'root': (0.1, 0, -0.16), 'pelvis': (24, 14, 0), 'belly': (20, 12, 0), 'chest': (22, 22, -6), 'head': (-44, -30, 0), 'jaw': 20,
               'hands': {'L': (0.12, 0.42, 0.5), 'R': (0.7, -0.1, 0.5)}, 'elbows': {'L': (-1, 0.5, 0.3), 'R': (0, -1, 0.5)}, 'wrist': {'L': (0, 0, 0), 'R': (10, 0, 0)}, 'feet': {'L': (0.26, 0.13, 0.07), 'R': (-0.22, -0.13, 0.07)}}
        p = K.keys([(0, base), (0.45, up), (0.7, hit), (0.82, hit), (1, base)], t)
    elif act == 'death':
        a = {**base, 'root': (-0.08, 0, -0.08), 'pelvis': (-12, 10, 0), 'belly': (-14, 0, 0), 'chest': (-16, 10, 0), 'head': (-20, 0, 0), 'jaw': 26, 'hands': {'L': (0.2, 0.45, 0.95), 'R': (0.1, -0.46, 0.9)}}
        b = {**base, 'root': (-0.2, 0, -0.36), 'pelvis': (-46, 14, 0), 'belly': (-8, 0, 0), 'chest': (-6, 8, 0), 'head': (6, 0, 0), 'jaw': 26, 'hands': {'L': (-0.05, 0.5, 0.62), 'R': (-0.2, -0.5, 0.5)}, 'feet': {'L': (0.24, 0.14, 0.07), 'R': (0.1, -0.14, 0.07)}}
        c = {**base, 'root': (-0.2, 0, -H + 0.1), 'pelvis': (-86, 16, 0), 'belly': (-2, 0, 0), 'chest': (2, 6, 0), 'neck': (0, 0, 0), 'head': (4, 24, 0), 'jaw': 22, 'hands': {'L': (-0.62, 0.48, 0.05), 'R': (-0.42, -0.5, 0.05)}, 'feet': {'L': (0.36, 0.2, 0.09), 'R': (0.2, -0.16, 0.16)},
             'toes': (-40, -30)}
        p = K.keys([(0, base), (0.25, a), (0.65, b), (1, c)], t)
    else:
        p['root'] = (-0.05, 0, -0.1 + 0.008 * math.sin(2 * math.pi * t))
    return K.human_pose(B, **p)


# ───────────── 늑대 ─────────────
def wolf(P):
    """굶주린 큰 늑대: 깊은 가슴, 홀쭉한 배, 곤두선 갈기, 드러낸 이빨"""
    B = K.Body(K.beast_rest())
    fur = K.flesh_mat('fur', noise=14, mix=0.5, bump=0.7, rough=0.85, spec=0.1)
    bone = solid('bone', P['bone'])
    dark = style.material('mouth', (0.09, 0.015, 0.012), noise_mix=0.1)
    nose = style.material('nose', (0.012, 0.01, 0.01), noise_mix=0.1, rough=0.35)
    f, bk, bl = P['fur'], P['back'], P['belly']
    B.col = f
    B.ell('chest', (0.13, 0, 0.52), (0.19, 0.098, 0.15), k=0.05, fur=0.05)
    B.ell('chest', (0.19, 0, 0.45), (0.11, 0.058, 0.095), k=0.05, col=bl, fur=0.05)
    B.cone('belly', (0.02, 0, 0.535), (-0.24, 0, 0.58), 0.098, 0.064, k=0.06, fur=0.035)
    B.ell('pelvis', (-0.345, 0, 0.57), (0.105, 0.078, 0.078), k=0.05, fur=0.04)
    B.path('chest', [(0.24, 0, 0.67), (0.12, 0, 0.675), (0.02, 0, 0.64)], [0.036, 0.042, 0.03], k=0.04, col=bk, fur=0.13)
    B.path('belly', [(0.02, 0, 0.64), (-0.18, 0, 0.635)], [0.03, 0.024], k=0.03, col=bk, fur=0.09)
    B.path('pelvis', [(-0.18, 0, 0.635), (-0.4, 0, 0.625)], [0.024, 0.022], k=0.03, col=bk, fur=0.06)
    B.cone('neck', (0.2, 0, 0.6), (0.42, 0, 0.725), 0.108, 0.07, k=0.05, fur=0.09)
    B.cone('neck', (0.18, 0, 0.67), (0.38, 0, 0.785), 0.05, 0.045, k=0.04, col=bk, fur=0.14)
    B.path('tail1', [(-0.41, 0, 0.6), (-0.58, 0, 0.5)], [0.034, 0.042], k=0.03, fur=0.09)
    B.path('tail2', [(-0.58, 0, 0.5), (-0.76, 0, 0.4)], [0.042, 0.016], k=0.03, col=bk, fur=0.1)
    for i in range(5):   # 드러난 갈비
        for y in (1, -1):
            x = 0.18 - i * 0.05
            B.path('chest', [(x, 0.072 * y, 0.6), (x - 0.012, 0.096 * y, 0.52), (x + 0.006, 0.066 * y, 0.42)], [0.011] * 3, k=0.012, col=bl)
    for s, y in (('L', 1), ('R', -1)):
        a, b, c, e = V(B.rest['fu' + s][0]), V(B.rest['ff' + s][0]), V(B.rest['fp' + s][0]), V(B.rest['fp' + s][1])
        B.ell('fu' + s, (0.19, 0.074 * y, 0.545), (0.062, 0.034, 0.11), rot=(0, 20, 0), k=0.03, fur=0.045)
        B.cone('fu' + s, a, b, 0.056, 0.036, k=0.03, fur=0.03)
        B.cone('ff' + s, b, c, 0.034, 0.02, k=0.02, fur=0.02)
        B.cone('fp' + s, c, V((e.x - 0.01, e.y, 0.034)), 0.02, 0.022, k=0.015, col=bl)
        B.ell('fp' + s, (e.x + 0.015, e.y, 0.023), (0.042, 0.03, 0.022), k=0.015, col=bl)
        a, b, c, e = V(B.rest['hu' + s][0]), V(B.rest['hs' + s][0]), V(B.rest['hm' + s][0]), V(B.rest['hm' + s][1])
        B.ell('hu' + s, (-0.305, 0.07 * y, 0.49), (0.082, 0.04, 0.11), rot=(0, -28, 0), k=0.03, fur=0.045)
        B.cone('hu' + s, a, b, 0.058, 0.04, k=0.03, fur=0.03)
        B.cone('hs' + s, b, c, 0.04, 0.019, k=0.02, fur=0.03)
        B.cone('hm' + s, c, V((e.x - 0.015, e.y, 0.034)), 0.019, 0.02, k=0.015, col=bl)
        B.ell('hm' + s, (e.x + 0.012, e.y, 0.023), (0.042, 0.029, 0.022), k=0.015, col=bl)
    B.build('body', cell=0.0095, mat=fur, ao=(0.03, 0.8))

    def lay(p):
        return V((-1.0, p[1] * 1.5, -0.12 if p[2] > 0.55 else -0.5))
    B.tufts(1900, lay, fur, width=0.011, dark=0.55, tip=1.7, jitter=0.2, lift=0.28)
    # 머리
    B.col = f
    B.ell('head', (0.445, 0, 0.775), (0.085, 0.07, 0.062), k=0.03, fur=0.045)
    B.cone('head', (0.49, 0, 0.758), (0.64, 0, 0.722), 0.047, 0.026, k=0.03)
    B.ell('head', (0.4, 0, 0.755), (0.06, 0.078, 0.066), k=0.03, fur=0.09)
    for y in (1, -1):
        B.cone('head', (0.545, 0.022 * y, 0.785), (0.47, 0.048 * y, 0.808), 0.013, 0.016, k=0.012, col=bk)
        B.cone('head', (0.62, 0.016 * y, 0.712), (0.5, 0.044 * y, 0.722), 0.014, 0.018, k=0.012, col=bl)
        B.cone('head', (0.42, 0.05 * y, 0.815), (0.375, 0.07 * y, 0.9), 0.026, 0.004, k=0.012, col=bk)
        B.ell('head', (0.545, 0.043 * y, 0.768), (0.03, 0.016, 0.013), rot=(0, 16, 0), k=0.008, op='-')
    B.build('head', cell=0.0058, mat=fur, ao=(0.016, 0.8), ridge=(0.02, 0.45))
    B.tufts(260, lambda p: V((-1, p[1] * 6, -0.3)), fur, width=0.009, dark=0.6, tip=1.5, jitter=0.2, lift=0.2, seed=2)
    B.path('jaw', [(0.44, 0, 0.705), (0.52, 0, 0.69), (0.615, 0, 0.68)], [0.032, 0.026, 0.015], k=0.02, col=bl)
    B.build('jaw', cell=0.0058, mat=fur, ao=(0.014, 0.6))
    with B.rigid('head'):
        C.ball((0.663, 0, 0.732), 0.017, nose, scale=(0.9, 1.1, 0.8), sub=1)
        C.ball((0.55, 0, 0.703), 0.05, dark, scale=(1.5, 0.55, 0.22), sub=0)
        for y in (1, -1):
            e = C.eye((0.543, 0.042 * y, 0.767), 0.0115, P['eye'], 1.6)
            e.scale = (1.2, 0.8, 0.7)
            for i, (x, l) in enumerate(((0.645, 0.022), (0.628, 0.05), (0.605, 0.022), (0.585, 0.026), (0.562, 0.024))):
                C.limb((x, (0.013 + i * 0.005) * y, 0.71), (x + 0.004, (0.013 + i * 0.005) * y, 0.705 - l), 0.007, 0.0008, bone, sub=0, verts=5)
    with B.rigid('jaw'):
        C.ball((0.54, 0, 0.705), 0.04, dark, scale=(1.5, 0.5, 0.2), sub=0)
        for y in (1, -1):
            for i, (x, l) in enumerate(((0.618, 0.044), (0.598, 0.02), (0.578, 0.022), (0.556, 0.02))):
                C.limb((x, (0.01 + i * 0.005) * y, 0.688), (x + 0.004, (0.01 + i * 0.005) * y, 0.69 + l), 0.0065, 0.0008, bone, sub=0, verts=5)
    return B


def wolf_pose(B, act, t):
    st = {'FL': (0.24, 0.09, 0.03), 'FR': (0.14, -0.09, 0.03), 'BL': (-0.4, 0.09, 0.03), 'BR': (-0.28, -0.09, 0.03)}
    base = dict(root=(0, 0, -0.05), body=(3, 0, 0), arch=2, yaw=0, neck=(24, 0, 0), head=(-14, -12, 0), jaw=14, tail=(-8, 0, 0), feet=st, toes={k: 0 for k in st}, limp=0.0)
    w = 2 * math.pi * t
    if act == 'walk':  # 달리기: 뒷발로 차고 앞발로 받음
        feet, toes = {}, {}
        for leg, o, x0 in (('BL', 0.0, -0.3), ('BR', 0.12, -0.3), ('FL', 0.5, 0.2), ('FR', 0.62, 0.2)):
            x, z, a = K.step(t + o, 0.24, 0.13, duty=0.42)
            feet[leg] = (x0 + x, 0.075 * (1 if leg[1] == 'L' else -1), 0.03 + z)
            toes[leg] = a * 1.6
        return K.beast_pose(B, **{**base, 'root': (0, 0, -0.045 + 0.035 * math.sin(2 * w + 0.6)), 'body': (3 + 7 * math.sin(w + 0.4), 0, 0), 'arch': 5 - 14 * math.cos(w - 0.4), 'neck': (18 - 8 * math.sin(w + 0.4), 0, 0),
                                  'head': (-12, 0, 0), 'jaw': 12 + 5 * math.sin(w), 'tail': (-30 + 14 * math.sin(w + 1), 0, 0), 'feet': feet, 'toes': toes})
    if act == 'a1':
        a = {**base, 'root': (-0.1, 0, -0.15), 'body': (-3, 0, 0), 'arch': 14, 'neck': (28, 0, 0), 'head': (-24, 0, 0), 'jaw': 6, 'tail': (-20, 0, 0)}
        b = {**base, 'root': (0.2, 0, 0.04), 'body': (-14, 0, 0), 'arch': -10, 'neck': (6, 0, 0), 'head': (-6, -8, 14), 'jaw': 44, 'tail': (-30, 0, 0), 'feet': {'FL': (0.6, 0.08, 0.3), 'FR': (0.5, -0.1, 0.2), 'BL': (-0.34, 0.09, 0.03), 'BR': (-0.22, -0.09, 0.03)}, 'toes': {'FL': -50, 'FR': -40, 'BL': 30, 'BR': 20}}
        c = {**base, 'root': (0.16, 0, -0.06), 'body': (4, 0, 0), 'neck': (30, 0, 0), 'head': (4, 16, -16), 'jaw': 4, 'feet': {'FL': (0.44, 0.09, 0.03), 'FR': (0.34, -0.1, 0.03), 'BL': (-0.36, 0.09, 0.03), 'BR': (-0.24, -0.09, 0.03)}}
        return K.beast_pose(B, **K.keys([(0, base), (0.4, a), (0.7, b), (0.85, c), (1, base)], t))
    if act == 'death':
        a = {**base, 'root': (0, 0, -0.1), 'body': (-6, 0, 24), 'neck': (-14, 0, 0), 'head': (-20, 0, 0), 'jaw': 34, 'limp': 0.5}
        b = {**base, 'root': (0, -0.1, -0.33), 'body': (0, 0, 66), 'neck': (0, 10, 0), 'head': (-6, 0, 0), 'jaw': 30, 'limp': 1.0}
        c = {**base, 'root': (0, -0.16, -0.46), 'body': (0, 0, 88), 'arch': 6, 'neck': (14, -10, 0), 'head': (0, -8, 0), 'jaw': 22, 'tail': (10, 0, 0), 'limp': 1.0,
             'feet': {'FL': (0.36, 0.1, 0.1), 'FR': (0.28, -0.06, 0.02), 'BL': (-0.5, 0.1, 0.08), 'BR': (-0.36, -0.05, 0.02)}}
        return K.beast_pose(B, **K.keys([(0, base), (0.3, a), (0.7, b), (1, c)], t))
    return K.beast_pose(B, **{**base, 'root': (0, 0, -0.05 + 0.006 * math.sin(w))})


# ───────────── 트롤 ─────────────
def troll(P):
    """늙은 숲 트롤: 짧은 다리에 거대한 등과 팔뚝, 이끼와 돌이 자란 등, 처진 코와 엄니, 못 박힌 통나무"""
    B = K.Body(K.human_rest(sh=0.3, hip=0.15, arm=1.22, torso=1.1, leg=0.74, neck=0.04, spread=0.13))
    skin = K.flesh_mat('skin', noise=6, mix=0.5, bump=0.9)
    bone = solid('bone', P['bone'])
    dark = style.material('mouth', (0.05, 0.012, 0.01), noise_mix=0.1)
    f = P['flesh']
    K.anatomy(B, f, bulk=1.75, belly=1.1, shin_col=tuple(c * 0.75 for c in f))
    nz, cz, bz = B.rest['neck'][0].z, B.rest['chest'][0].z, B.rest['belly'][0].z
    B.ell('belly', (0.15, 0, (bz + cz) / 2 + 0.0), (0.16, 0.22, 0.17), k=0.06, col=P['belly'])
    B.ell('chest', (-0.12, 0, nz - 0.07), (0.17, 0.25, 0.17), k=0.07, col=P['back'])          # 등 혹
    B.cone('chest', (-0.08, -0.22, nz - 0.02), (-0.08, 0.22, nz - 0.02), 0.1, 0.1, k=0.06, col=P['back'])
    B.ell('belly', (0.265, 0, bz + 0.04), (0.02, 0.02, 0.02), k=0.02, op='-')
    for s, y in (('L', 1), ('R', -1)):
        a, b = B.rest['farm' + s]
        B.ell('farm' + s, a.lerp(b, 0.45), (0.085, 0.08, 0.13), k=0.04)                   # 커다란 팔뚝
        a, b = B.rest['uarm' + s]
        B.ell('uarm' + s, a + V((0, 0.02 * y, 0.01)), (0.105, 0.095, 0.12), k=0.04, col=P['back'])
        a, b = B.rest['shin' + s]
        B.cone('shin' + s, a, b, 0.07, 0.065, k=0.03)
        t = B.rest['foot' + s][1]
        B.ell('foot' + s, (t.x - 0.05, t.y, 0.04), (0.1, 0.07, 0.042), k=0.03, col=tuple(c * 0.6 for c in f))
    B.build('body', cell=0.0145, mat=skin, ao=(0.045, 0.85), ridge=(0.045, 0.5))
    # 머리: 목 없이 가슴 앞에 박힘
    hz = B.rest['head'][0].z
    q = 1.45

    def h(x, y, z):
        return (0.12 + x * q, y * q, hz - 0.02 + z * q)
    B.col = f
    B.ell('head', h(0.02, 0, 0.09), (0.12 * q * 0.85, 0.095 * q * 0.85, 0.08 * q), k=0.04)
    B.ell('head', h(0.03, 0, 0.0), (0.11 * q, 0.1 * q, 0.075 * q), k=0.05)
    B.path('head', [h(0.1, 0, 0.09), h(0.155, 0, 0.055), h(0.17, 0, 0.0)], [0.026 * q, 0.032 * q, 0.034 * q], k=0.02, col=tuple(c * 1.25 for c in f))  # 처진 코
    for y in (1, -1):
        B.cone('head', h(0.115, 0.01 * y, 0.115), h(0.075, 0.075 * y, 0.125), 0.024 * q, 0.02 * q, k=0.016, col=P['back'])
        B.ell('head', h(0.105, 0.05 * y, 0.02), (0.04 * q, 0.034 * q, 0.03 * q), k=0.02)
        B.path('head', [h(0.0, 0.09 * y, 0.06), h(-0.03, 0.14 * y, 0.075), h(-0.06, 0.185 * y, 0.05)], [0.03 * q, 0.024 * q, 0.008 * q], k=0.014)
        B.ell('head', h(0.118, 0.045 * y, 0.083), (0.026 * q, 0.022 * q, 0.016 * q), k=0.012, op='-')
    B.ell('head', h(0.12, 0, -0.045), (0.05 * q, 0.07 * q, 0.02 * q), k=0.014, op='-')
    B.build('head', cell=0.0095, mat=skin, ao=(0.026, 0.85), ridge=(0.03, 0.5))
    B.path('jaw', [h(0.0, 0.088 * 1, -0.02), h(0.07, 0.075, -0.075), h(0.13, 0.03, -0.085), h(0.13, -0.03, -0.085), h(0.07, -0.075, -0.075), h(0.0, -0.088, -0.02)], [0.03 * q, 0.034 * q, 0.034 * q, 0.034 * q, 0.034 * q, 0.03 * q], k=0.03, col=P['belly'])
    B.build('jaw', cell=0.0095, mat=skin, ao=(0.02, 0.7))
    with B.rigid('jaw'):
        for y in (1, -1):
            C.chain([h(0.135, 0.05 * y, -0.07), h(0.16, 0.06 * y, -0.02), h(0.155, 0.066 * y, 0.035)], [0.015 * q, 0.0125 * q, 0.002], bone, joints=False)
        for i in range(4):
            p = V(h(0.142, (i - 1.5) * 0.02, -0.062))
            C.limb(p, p + V((0, 0, 0.032)), 0.013, 0.003, bone, sub=0, verts=5)
    with B.rigid('head'):
        C.ball(h(0.08, 0, -0.04), 0.06 * q, dark, scale=(1.0, 1.1, 0.5), sub=0)
        for y in (1, -1):
            e = C.eye(h(0.112, 0.044 * y, 0.083), 0.0112 * q, P['eye'], 1.6)
            e.scale = (0.8, 1.15, 0.8)
    # 등에 자란 돌과 이끼
    rock = solid('rock', (0.17, 0.165, 0.15), noise_scale=9, noise_mix=0.6, bump=0.9)
    moss = solid('moss', P['moss'], noise_scale=18, noise_mix=0.6, bump=1.0)
    rnd = random.Random(4)
    with B.rigid('chest'):
        for i in range(8):
            a, z = rnd.uniform(-1.2, 1.2), rnd.uniform(-0.05, 0.1)
            p = V((-0.12 - 0.13 * math.cos(a) * (1 - z * 3), 0.24 * math.sin(a), nz - 0.05 + z))
            d = V((-0.8 * math.cos(a), 0.7 * math.sin(a), 0.75)).normalized()
            bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=rnd.uniform(0.035, 0.055), radius2=0.012, depth=rnd.uniform(0.09, 0.16), location=p + d * 0.05, rotation=d.to_track_quat('Z', 'Y').to_euler())
            bpy.context.object.data.materials.append(rock)
        for i in range(9):
            a = rnd.uniform(-1.5, 1.5)
            C.ball((-0.1 - 0.12 * math.cos(a), 0.25 * math.sin(a), nz + rnd.uniform(-0.05, 0.07)), rnd.uniform(0.04, 0.065), moss, scale=(1, 1.2, 0.55), sub=1, rough=0.03, seed=i)
    # 가죽 치마, 통나무
    with B.rigid('pelvis'):
        z = bz + 0.02
        NM.rags([(z, 0.19, 0.25, 0.02), (z - 0.1, 0.215, 0.275, 0.02), (z - 0.2, 0.215, 0.28, 0.02)], solid('hide', P['hide'], noise_scale=9, bump=0.9), folds=6, depth=0.12, jag=0.2, seed=6, thick=0.018)
    g = K.fist(B, 'R', f, skin, size=1.75, cell=0.0115)
    wood = solid('wood', (0.14, 0.085, 0.045), noise_scale=16, noise_mix=0.6, bump=1.0)
    iron = solid('iron', (0.12, 0.1, 0.09), rough=0.45)
    with B.rigid('handR'):
        ax = V((1, -0.05, 0.12)).normalized()
        C.chain([g - ax * 0.16, g + ax * 0.2, g + ax * 0.45, g + ax * 0.74], [0.036, 0.048, 0.08, 0.098], wood, joints=False)
        C.ball(g + ax * 0.73, 0.1, wood, scale=(0.7, 1, 1), sub=1, rough=0.03)
        for i in range(12):
            a, k = i * 2.4, 0.42 + (i % 4) * 0.09
            n = V((0, math.cos(a), math.sin(a)))
            C.limb(g + ax * k + n * 0.06, g + ax * k + n * 0.155, 0.017, 0.002, iron, sub=0, verts=5)
        for k in (0.38, 0.62):
            C.limb(g + ax * k, g + ax * (k + 0.035), 0.079 + k * 0.03, 0.082 + k * 0.03, iron, sub=0, verts=12)
    K.hand(B, 'L', f, skin, bone, size=1.9, claw=0.08, curl=0.6, thick=1.25, cell=0.011, fingers=3)
    for s in 'LR':
        K.toes(B, s, bone, n=3, size=2.2, claw=0.07)
    return B


def troll_pose(B, act, t):
    H = B.rest['pelvis'][0].z
    fz = B.rest['foot' + 'L'][0].z
    base = dict(root=(-0.06, 0, -0.03), pelvis=(8, 0, 0), belly=(10, 0, 0), chest=(20, 0, 0), neck=(-4, 0, 0), head=(-22, 0, 0), jaw=4,
                hands={'L': (0.36, 0.5, 0.36), 'R': (0.24, -0.56, 0.5)}, elbows={'L': (-0.6, 1, 0.2), 'R': (-0.6, -1, 0.2)}, wrist={'L': (-10, 0, 0), 'R': (52, -26, 0)},
                feet={'L': (0.12, 0.2, fz), 'R': (-0.12, -0.2, fz)}, toes={'L': 0, 'R': 0})
    p = dict(base)
    w = 2 * math.pi * t
    if act == 'walk':
        feet, toes = {}, {}
        for s, o, y in (('L', 0, 1), ('R', 0.5, -1)):
            x, z, a = K.step(t + o, 0.2, 0.1, duty=0.62)
            feet[s], toes[s] = (x, 0.19 * y, fz + z), a
        c = math.cos(w)
        p.update(root=(-0.05, 0.05 * math.sin(w + 0.9), -0.045 + 0.022 * math.cos(2 * w + 2.4)), pelvis=(8, -7 * c, 5 * math.sin(w + 0.6)), belly=(10, 5 * c, -3 * math.sin(w)), chest=(22, 9 * c, -5 * math.sin(w + 0.4)), head=(-24, -8 * c, 0),
                 hands={'L': (0.34 - 0.17 * c, 0.5, 0.36 + 0.03 * math.sin(w)), 'R': (0.24 + 0.13 * c, -0.56, 0.5 - 0.03 * math.sin(w))}, feet=feet, toes=toes)
    elif act == 'a1':
        up = {**base, 'root': (-0.12, 0, 0.0), 'pelvis': (-6, -10, 0), 'belly': (-8, -8, 0), 'chest': (-8, -14, 0), 'head': (4, 20, 0), 'jaw': 22, 'hands': {'L': (0.42, 0.3, 0.95), 'R': (-0.12, -0.4, 1.42)}, 'elbows': {'L': (-0.4, 1, 0), 'R': (0.4, -1, 0.1)}, 'wrist': {'L': (-20, 0, 0), 'R': (-40, 0, 0)}}
        hit = {**base, 'root': (0.12, 0, -0.1), 'pelvis': (20, 10, 0), 'belly': (18, 6, 0), 'chest': (26, 12, 0), 'head': (-42, -14, 0), 'jaw': 16, 'hands': {'L': (0.1, 0.55, 0.5), 'R': (0.56, -0.22, 0.4)}, 'elbows': {'L': (-1, 0.8, 0.3), 'R': (-0.2, -1, 0.4)}, 'wrist': {'L': (0, 0, 0), 'R': (74, 0, 0)},
               'feet': {'L': (0.24, 0.2, fz), 'R': (-0.18, -0.2, fz)}}
        mid = {**base, 'root': (0.02, 0, -0.03), 'pelvis': (8, 2, 0), 'belly': (6, 0, 0), 'chest': (10, 0, 0), 'head': (-22, 2, 0), 'jaw': 22, 'hands': {'L': (0.3, 0.5, 0.75), 'R': (0.4, -0.66, 1.08)}, 'elbows': {'L': (-0.6, 1, 0), 'R': (-0.2, -1, 0.1)}, 'wrist': {'L': (0, 0, 0), 'R': (52, -30, 0)}, 'feet': {'L': (0.2, 0.2, fz), 'R': (-0.16, -0.2, fz)}}
        p = K.keys([(0, base), (0.45, up), (0.6, mid), (0.74, hit), (0.84, hit), (1, base)], t)
    elif act == 'death':
        a = {**base, 'root': (-0.1, 0, -0.06), 'pelvis': (-10, 0, 6), 'belly': (-10, 0, 0), 'chest': (-8, 0, 0), 'head': (10, 0, 0), 'jaw': 26, 'hands': {'L': (0.2, 0.62, 0.9), 'R': (0.1, -0.66, 0.8)}}
        b = {**base, 'root': (-0.18, 0, -0.22), 'pelvis': (-44, 0, 8), 'belly': (-4, 0, 0), 'chest': (0, 0, 0), 'head': (0, 0, 0), 'jaw': 26, 'hands': {'L': (-0.1, 0.74, 0.62), 'R': (-0.25, -0.76, 0.5)}, 'feet': {'L': (0.26, 0.22, fz), 'R': (0.16, -0.22, fz)}}
        c = {**base, 'root': (-0.16, 0, -H + 0.2), 'pelvis': (-84, 0, 6), 'belly': (4, 0, 0), 'chest': (4, 0, 0), 'neck': (0, 0, 0), 'head': (-4, 16, 0), 'jaw': 22, 'hands': {'L': (-0.62, 0.82, 0.12), 'R': (-0.42, -0.86, 0.12)}, 'wrist': {'L': (0, 0, 0), 'R': (0, 0, 0)},
             'feet': {'L': (0.34, 0.26, 0.12), 'R': (0.28, -0.24, 0.12)}, 'toes': {'L': -60, 'R': -50}}
        p = K.keys([(0, base), (0.3, a), (0.7, b), (1, c)], t)
    return K.human_pose(B, **p)


# ───────────── 필드 해골 (강령술사 소환수와 다르게: 누렇고 흙 묻은 뼈, 녹슨 투구와 갑옷 조각, 붉은 천, 주황 눈) ─────────────
class _M:
    pass


def skeleton(P):
    r = K.human_rest(sh=0.165, hip=0.08, torso=1.0, neck=0.09, spread=0.09)
    B = K.Body(r)
    bone = solid('bone', P['bone'], noise_scale=9, noise_mix=0.75, dark=0.38, bump=0.6)
    rust = NM.rusty('rust', P['rust'])
    m = _M()
    m.dark, m.eye_c, m.bone = style.material('hole', (0.012, 0.007, 0.004), noise_mix=0.1), P['eye'], bone
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    with B.rigid('pelvis'):
        C.ball((0, 0, pz + 0.02), 0.07, bone, scale=(0.7, 1.4, 0.7))
        for k in (1, -1):
            C.ball((0.01, 0.075 * k, pz + 0.05), 0.066, bone, scale=(0.45, 0.95, 1.05))
    with B.rigid('belly'):
        for i in range(4):
            C.ball((-0.03, 0, bz + 0.0 + i * 0.045), 0.034, bone, scale=(1, 1.2, 0.6), sub=1)
    with B.rigid('chest'):
        for i in range(6):
            C.ball((-0.055 + 0.004 * i, 0, cz + i * 0.045), 0.033, bone, scale=(1, 1.2, 0.6), sub=1)
        NM.ribs(bone, (0.03, 0, cz - 0.02), 0.25, 0.135, 0.22, n=5, r=0.0185, lean=0.0, gap=0.2)
        C.limb((0.1, 0, cz + 0.2), (0.105, 0, cz + 0.02), 0.02, 0.012, bone, sub=0)
        for k in (1, -1):
            C.limb((0.06, 0.02 * k, nz - 0.03), (0, 0.16 * k, nz - 0.04), 0.017, 0.02, bone, sub=0, verts=7)
    with B.rigid('neck'):
        for i in range(3):
            C.ball((0.005 + i * 0.01, 0, nz + 0.01 + i * 0.035), 0.03, bone, scale=(1, 1.1, 0.6), sub=1)
    with B.rigid('head'):
        W = NM.skull(m, bone, (0.055, 0, hz + 0.105), 0.126, (1, 0, 0), jaw=0.6)
        # 녹슨 투구: 반쯤 깨진 쇠 모자 + 코가리개
        vs, fs, nu, nv = [], [], 28, 8
        rnd = random.Random(8)
        for j in range(nv + 1):
            for i in range(nu):
                a, b = i / nu * 2 * math.pi, j / nv * 1.02
                rr = 1.03 + (0.05 if j >= nv - 1 else 0)
                low = (0.16 * rnd.random() if j == nv and 7 < i < 14 else 0)
                vs.append(W(math.cos(a) * math.sin(b) * rr * (1.0 if math.cos(a) > 0 else 1.3) - 0.04, math.sin(a) * math.sin(b) * rr * 0.92, math.cos(b) * 0.98 + 0.05 + low + 0.14 * math.sin(b) * math.cos(a)))
        for j in range(nv):
            for i in range(nu):
                if j >= nv - 2 and 8 <= i <= 11:
                    continue  # 깨져 나간 자리
                a, b = j * nu + i, j * nu + (i + 1) % nu
                fs.append((a, a + nu, b + nu, b))
        o = NM.mesh('helm', vs, fs, rust)
        s = o.modifiers.new('S', 'SOLIDIFY')
        s.thickness = 0.012
        C.limb(W(0.86, 0, 0.62), W(1.17, 0, 0.0), 0.013, 0.01, rust, sub=0, verts=5)
        for i in range(9):  # 정수리 볏 (톱니)
            b = -0.75 + i * 0.17
            C.limb(W(math.sin(b) * 1.05, 0, math.cos(b) * 1.0 + 0.04), W(math.sin(b) * 1.2 - 0.03, 0, math.cos(b) * 1.16 + 0.04), 0.013, 0.004, rust, sub=0, verts=5)
    for s, y in (('L', 1), ('R', -1)):
        for n, rad in (('uarm', 0.0235), ('farm', 0.021), ('thigh', 0.03), ('shin', 0.026)):
            a, b = J[n + s]
            with B.rigid(n + s):
                NM.bone(bone, a, b, rad, end=1.35)
                if n in ('farm',):
                    NM.bone(bone, a + V((0.022, 0, 0)), b + V((0.014, 0, 0)), rad * 0.62, end=1.1)
        a, b = J['foot' + s]
        with B.rigid('foot' + s):
            C.ball(a + V((-0.02, 0, -0.02)), 0.028, bone)
            for i in range(3):
                C.limb(a + V((0, (i - 1) * 0.022, -0.02)), V((b.x + 0.02, b.y + (i - 1) * 0.038, 0.014)), 0.0165, 0.008, bone, sub=0, verts=6)
    w, t = J['handL']
    with B.rigid('handL'):
        NM.hand(bone, w, (t - w), size=0.95, curl=0.5)
    w, t = J['handR']
    g = w + (t - w).normalized() * 0.05
    with B.rigid('handR'):
        C.ball(g, 0.038, bone)
        for i in range(4):
            C.ball(g + V(((i - 1.5) * 0.026, 0.02, -0.022)), 0.017, bone, sub=1)
        NM.jag_sword(rust, solid('grip', (0.1, 0.06, 0.035)), g, (1, 0, 0.12), (0, 0, -1), 0.66)
    # 어깨 갑옷 한쪽
    a = J['uarmR'][0]
    with B.rigid('uarmR'):
        for i, (rr, dz) in enumerate(((0.082, 0.02), (0.078, -0.03), (0.07, -0.075))):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=rr, location=a + V((0, -0.012, dz)), segments=18, ring_count=9)
            o = bpy.context.object
            o.scale = (1, 0.95, 0.62)
            o.data.materials.append(rust)
            C.displace(o, 0.012, 0.05, seed=i)
        C.limb(a + V((0, -0.05, 0.04)), a + V((-0.01, -0.1, 0.14)), 0.017, 0.002, rust, sub=0, verts=5)
    red = solid('red', P['cloth'], noise_scale=8, noise_mix=0.7, dark=0.35)
    with B.rigid('pelvis'):
        z = bz + 0.0
        NM.rags([(z + 0.01, 0.075, 0.115, 0), (z - 0.05, 0.09, 0.13, 0.0), (z - 0.11, 0.1, 0.14, 0.01)], red, folds=6, depth=0.18, jag=0.27, seed=11, thick=0.008)
        C.limb((0, -0.11, z - 0.01), (0, 0.11, z - 0.01), 0.017, 0.017, solid('belt', (0.09, 0.055, 0.03)), sub=0)
    with B.rigid('chest'):  # 어깨에 걸친 찢어진 천
        NM.rags([(nz + 0.02, 0.07, 0.09, 0.0), (nz - 0.03, 0.12, 0.17, -0.01), (nz - 0.12, 0.14, 0.18, -0.02)], red, folds=5, depth=0.12, jag=0.2, seed=5, arc=(1.2, 4.4), thick=0.008)
    return B


def skeleton_pose(B, act, t):
    H = B.rest['pelvis'][0].z
    base = dict(root=(-0.02, 0, -0.04), pelvis=(4, -8, 0), belly=(6, 0, 0), chest=(8, -8, 0), neck=(4, 0, 0), head=(-24, 10, 7), jaw=0,
                hands={'L': (0.28, 0.27, 0.62), 'R': (0.18, -0.33, 0.68)}, elbows={'L': (-0.7, 1, -0.1), 'R': (-0.7, -1, -0.1)}, wrist={'L': (-50, 0, 0), 'R': (-34, -30, 0)},
                feet={'L': (0.14, 0.1, 0.07), 'R': (-0.12, -0.12, 0.07)}, toes={'L': 0, 'R': 0})
    p = dict(base)
    w = 2 * math.pi * t
    if act == 'walk':
        feet, toes = {}, {}
        for s, o, y in (('L', 0, 1), ('R', 0.5, -1)):
            x, z, a = K.step(t + o, 0.2, 0.1)
            feet[s], toes[s] = (x, 0.09 * y, 0.07 + z), a
        c = math.cos(w)
        p.update(root=(0, 0.018 * math.sin(w + 0.9), -0.05 + 0.02 * math.cos(2 * w + 2.4)), pelvis=(6, -9 * c, 3 * math.sin(w)), belly=(6, 5 * c, 0), chest=(10, 12 * c - 6, -4 * math.sin(w)), head=(-28, -8 * c + 8, 8 * math.sin(w + 0.5)),
                 hands={'L': (0.24 - 0.16 * c, 0.26, 0.62 + 0.03 * math.sin(w)), 'R': (0.18 + 0.12 * c, -0.32, 0.68 - 0.03 * math.sin(w))}, feet=feet, toes=toes)
    elif act == 'a1':
        up = {**base, 'root': (-0.06, 0, -0.02), 'pelvis': (0, -16, 0), 'belly': (-2, -8, 0), 'chest': (-6, -18, 0), 'head': (-2, 34, 0), 'hands': {'L': (0.36, 0.2, 0.85), 'R': (-0.06, -0.36, 1.32)}, 'elbows': {'L': (-0.5, 1, 0), 'R': (0.2, -1, -0.2)}, 'wrist': {'L': (-40, 0, 0), 'R': (-70, 0, 0)}}
        hit = {**base, 'root': (0.12, 0, -0.1), 'pelvis': (12, 14, 0), 'belly': (12, 8, 0), 'chest': (16, 18, 0), 'head': (-26, -24, 0), 'hands': {'L': (0.0, 0.4, 0.7), 'R': (0.56, -0.12, 0.7)}, 'elbows': {'L': (-1, 0.6, 0.2), 'R': (-0.2, -1, 0.2)}, 'wrist': {'L': (0, 0, 0), 'R': (62, 0, 0)}, 'feet': {'L': (0.28, 0.1, 0.07), 'R': (-0.2, -0.13, 0.07)}}
        p = K.keys([(0, base), (0.45, up), (0.7, hit), (0.84, hit), (1, base)], t)
    M = K.human_pose(B, **p)
    if act == 'death' and t > 0:  # 와르르: 뼈마다 따로 떨어짐
        rnd = random.Random(12)
        G = {}
        for n in B.names:
            a, b = B.rest[n]
            c0 = M[n] @ a.lerp(b, 0.5)
            ang, sp = rnd.uniform(0, 6.28), rnd.uniform(0.05, 0.2) + c0.z * 0.12
            end = V((c0.x * 0.7 + math.cos(ang) * sp, c0.y * 0.9 + math.sin(ang) * sp, {'chest': 0.1, 'head': 0.1, 'pelvis': 0.07}.get(n, 0.035)))
            late = min(1, c0.z / 1.2) * 0.3
            k = max(0, min(1, (t - late * 0.6) / (1 - late * 0.6)))
            pos = V((c0.x + (end.x - c0.x) * k, c0.y + (end.y - c0.y) * k, c0.z + (end.z - c0.z) * k * k))
            R0 = M[n].to_3x3()
            d = (R0 @ (b - a)).normalized()
            flat = V((math.cos(ang + 0.6), math.sin(ang + 0.6), 0.04))
            if n == 'head':
                flat = V((0.1, -0.5, 0.75))
            Q = d.rotation_difference(flat)
            Q = Matrix.Identity(3).to_quaternion().slerp(Q, k)
            G[n] = Matrix.Translation(pos) @ (Q.to_matrix() @ R0).to_4x4() @ Matrix.Translation(-a.lerp(b, 0.5))
        G['jaw'] = G['head']
        M = G
    return M


# ───────────── 목록: 만들기, 자세, 색, 키(게임 px) ─────────────
MOBS = {
    'ghoul_forest': dict(make=ghoul, pose=ghoul_pose, tall=57, pal=dict(flesh=(0.25, 0.265, 0.165), dirt=(0.085, 0.065, 0.045), bone=(0.5, 0.45, 0.33), cloth=(0.13, 0.085, 0.05), hair=(0.05, 0.045, 0.04), eye=(1.0, 0.2, 0.05))),
    'ghoul_swamp': dict(make=ghoul, pose=ghoul_pose, tall=57, pal=dict(flesh=(0.175, 0.21, 0.09), dirt=(0.05, 0.05, 0.025), bone=(0.45, 0.42, 0.25), cloth=(0.09, 0.08, 0.04), hair=(0.09, 0.12, 0.035), moss=(0.12, 0.16, 0.04), eye=(1.0, 0.62, 0.1))),
    'ghoul_snow': dict(make=ghoul, pose=ghoul_pose, tall=57, pal=dict(flesh=(0.3, 0.34, 0.43), dirt=(0.15, 0.17, 0.23), bone=(0.5, 0.5, 0.5), cloth=(0.12, 0.13, 0.18), hair=(0.5, 0.52, 0.56), ice=(0.36, 0.52, 0.82), eye=(1.0, 0.62, 0.1))),
    'wolf_snow': dict(make=wolf, pose=wolf_pose, tall=37, face=math.radians(14), pal=dict(fur=(0.44, 0.45, 0.48), back=(0.22, 0.24, 0.3), belly=(0.56, 0.56, 0.57), bone=(0.62, 0.57, 0.45), eye=(1.0, 0.55, 0.08))),
    'wolf_forest': dict(make=wolf, pose=wolf_pose, tall=37, face=math.radians(14), pal=dict(fur=(0.13, 0.115, 0.1), back=(0.05, 0.045, 0.045), belly=(0.2, 0.175, 0.145), bone=(0.6, 0.55, 0.42), eye=(1.0, 0.55, 0.08))),
    'troll_forest': dict(make=troll, pose=troll_pose, tall=80, frame=(230, 190, 60), pal=dict(flesh=(0.19, 0.2, 0.13), belly=(0.3, 0.27, 0.18), back=(0.09, 0.105, 0.06), bone=(0.55, 0.48, 0.33), hide=(0.12, 0.08, 0.05), moss=(0.09, 0.14, 0.04), eye=(1.0, 0.45, 0.05))),
    'skeleton_forest': dict(make=skeleton, pose=skeleton_pose, tall=61, pal=dict(bone=(0.47, 0.375, 0.225), rust=(0.2, 0.135, 0.1), cloth=(0.16, 0.05, 0.035), eye=(1.0, 0.25, 0.04))),
}
for m in (mobs_act1, mobs_act2, mobs_act3, mobs_act4, mobs_act5, mobs_rift, mobs_boss1, mobs_boss2, mobs_boss3, mobs_boss4, mobs_boss5, mobs_boss6, mobs_minion, mobs_fourblade, mobs_sub1, mobs_sub2, mobs_sub3, mobs_sub4, mobs_sub5, mobs_sub5x, mobs_sub_moves, mobs_riftsub):
    MOBS.update(m.MOBS)
ANIMS = [('idle', 1), ('walk', 8), ('a1', 5), ('death', 4)]
TIMES = {'a1': (0.22, 0.45, 0.6, 0.78, 0.92), 'a2': (0.22, 0.45, 0.6, 0.78, 0.92)}  # 때리기: 앞 두 장이 준비, 넷째 장이 맞는 순간
FRAME = (170, 140, 45)  # 칸 (게임 1배): 가로, 세로, 발 높이. 빈 곳은 묶을 때 잘라냄


def stage(res, samples=40):
    style.reset()
    style.setup_render(res, samples=samples, outline=True)
    sc = bpy.context.scene
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = 0.62
    style.add_lights()


def camera(px, w, h, foot):
    """px = Blender 1칸이 게임에서 몇 픽셀 (발밑 = 원점이 아래에서 foot)"""
    sc = bpy.context.scene
    s = sc['res_scale']
    sc.render.resolution_x, sc.render.resolution_y = int(w * s), int(h * s)
    bpy.ops.object.camera_add(rotation=(math.radians(60), 0, math.radians(45)))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(w, h) / px
    m = cam.matrix_world.to_3x3()
    cam.location = m @ V((0, (h / 2 - foot) / px, 30))
    sc.camera = cam


def height(B):
    """지금 자세의 화면 위 키 (Blender 칸)"""
    up = np.array(Matrix.Rotation(math.radians(45), 3, 'Z') @ Matrix.Rotation(math.radians(60), 3, 'X') @ V((0, 1, 0)), np.float32)
    bpy.context.view_layer.update()
    t = 0.0
    for o in [x[0] for x in B.skins] + [x[0] for x in B.rigids]:
        co = np.empty(len(o.data.vertices) * 3, np.float32)
        o.data.vertices.foreach_get('co', co)
        m = np.array(o.matrix_world, np.float32)
        t = max(t, float(((co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]) @ up).max()))
    return t


def crop(B, pad=0.05):
    """몸이 있는 곳만 찍기 (빈 곳까지 찍으면 느림)"""
    sc = bpy.context.scene
    cam = sc.camera
    bpy.context.view_layer.update()
    inv = np.array(cam.matrix_world.inverted(), np.float32)
    lo, hi = np.full(2, 9e9), np.full(2, -9e9)
    for o in [x[0] for x in B.skins] + [x[0] for x in B.rigids]:
        m = inv @ np.array(o.matrix_world, np.float32)
        p = np.array([v for v in o.bound_box], np.float32) if o in [x[0] for x in B.rigids] else None
        if p is None:
            p = np.empty(len(o.data.vertices) * 3, np.float32)
            o.data.vertices.foreach_get('co', p)
            p = p.reshape(-1, 3)
        q = (p @ m[:3, :3].T + m[:3, 3])[:, :2]
        lo, hi = np.minimum(lo, q.min(0)), np.maximum(hi, q.max(0))
    w, h = sc.render.resolution_x, sc.render.resolution_y
    u = cam.data.ortho_scale / max(w, h)
    r = sc.render
    r.use_border, r.use_crop_to_border = True, False
    r.border_min_x, r.border_max_x = max(0, (lo[0] - pad) / u / w + 0.5), min(1, (hi[0] + pad) / u / w + 0.5)
    r.border_min_y, r.border_max_y = max(0, (lo[1] - pad) / u / h + 0.5), min(1, (hi[1] + pad) / u / h + 0.5)


def eyes(k):
    """눈빛 세기 (쓰러지면 꺼짐)"""
    for m in bpy.data.materials:
        if m.name.startswith(('eye', 'glow')) and m.node_tree:
            for n in m.node_tree.nodes:
                if n.type == 'EMISSION':
                    n.inputs['Strength'].default_value *= k


def frames(D):
    for a, n in D.get('anims', ANIMS):
        for i in range(n):
            yield a, (TIMES[a][i] if a in TIMES and n == len(TIMES[a]) else (i + 1) / n if a == 'death' else i / n), f'{a}_{i}'


def pack(out, name, D, dst):
    """장면을 잘라 한 장에 모은다 → <이름>.webp + .json (Phaser atlas)"""
    items, W = [], 0
    for a, t, nm in frames(D):
        im = bpy.data.images.load(os.path.join(out, f'{name}_{nm}.png'))
        w, h = im.size
        px = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1].copy()
        bpy.data.images.remove(im)
        al = px[..., 3]
        if max(al[0].max(), al[-1].max(), al[:, 0].max(), al[:, -1].max()) > 0.2:
            print('CLIP', name, nm)
        ys, xs = np.where(al > 0.03)
        y0, y1, x0, x1 = max(0, ys.min() - 1), min(h, ys.max() + 2), max(0, xs.min() - 1), min(w, xs.max() + 2)
        items.append((nm, px[y0:y1, x0:x1], x0, y0, w, h))
    items.sort(key=lambda t: -t[1].shape[0])
    area = sum(i[1].shape[0] * i[1].shape[1] for i in items)
    W = max(max(i[1].shape[1] for i in items) + 2, int(math.sqrt(area) * 1.12 / 32 + 1) * 32)
    x = y = sh = 0
    place = []
    for it in items:
        h, w = it[1].shape[:2]
        if x + w + 1 > W:
            x, y, sh = 0, y + sh + 1, 0
        place.append((x, y))
        x, sh = x + w + 1, max(sh, h)
    H = y + sh + 1
    cv, fr = np.zeros((H, W, 4), np.float32), {}
    for it, (x, y) in zip(items, place):
        h, w = it[1].shape[:2]
        cv[y:y + h, x:x + w] = it[1]
        fr[it[0]] = {'frame': {'x': x, 'y': y, 'w': w, 'h': h}, 'rotated': False, 'trimmed': True, 'spriteSourceSize': {'x': int(it[2]), 'y': int(it[3]), 'w': w, 'h': h}, 'sourceSize': {'w': it[4], 'h': it[5]}}
    im = bpy.data.images.new('page', W, H, alpha=True)
    im.pixels = cv[::-1].ravel()
    im.file_format = 'WEBP'
    im.filepath_raw = os.path.join(dst, f'mob_{name}.webp')
    im.save(quality=88)
    big = D.get('out', 2)    # 게임 크기의 몇 배로 묶나 (필드 보스는 장수가 많아 1.5배)
    foot = D.get('frame', FRAME)[2] * big
    with open(os.path.join(dst, f'mob_{name}.json'), 'w') as f:
        json.dump({'frames': fr, 'meta': {'image': f'mob_{name}.webp', 'size': {'w': W, 'h': H}, 'scale': '1', 'foot': foot, 'tall': D['tall'] * big}}, f, separators=(',', ':'))
    print('PACK', name, W, H, round(W * H * 4 / 1048576, 2), 'MB', os.path.getsize(im.filepath_raw) // 1024, 'KB')


def opt_of(key):
    return next((a.split('=', 1)[1] for a in argv[2:] if a.startswith(key + '=')), '')


def pack_boss(out, name, D, dst):
    """필드 보스: 장면이 많아 2048 쪽 여러 장으로 (게임 data/bossArt.ts 의 장면 이름 <동작>_f_<번호>) → boss_<id>.json + _<쪽>.webp"""
    import hashlib
    size, items, big = 2048, [], D.get('out', 2)
    add = opt_of('add')          # add=s2: 그 동작만 새 쪽으로 더한다 (나머지 장면은 이미 묶여 있는 그대로)
    for a, t, nm in frames(D):
        if add and a not in add.split(','):
            continue
        im = bpy.data.images.load(os.path.join(out, f'{name}_{nm}.png'))
        w, h = im.size
        px = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1].copy()
        bpy.data.images.remove(im)
        if D['boss'].endswith('Rift'):
            px = rift_glow.bloom(px)
        al = px[..., 3]
        if max(al[0].max(), al[-1].max(), al[:, 0].max(), al[:, -1].max()) > 0.2:
            print('CLIP', name, nm)
        ys, xs = np.where(al > 0.03)
        y0, y1, x0, x1 = max(0, ys.min() - 1), min(h, ys.max() + 2), max(0, xs.min() - 1), min(w, xs.max() + 2)
        items.append((nm.replace('_', '_f_'), px[y0:y1, x0:x1], x0, y0, w, h))
    items.sort(key=lambda t: -t[1].shape[0])
    pages = []  # [선반들 [y, 높이, x], 놓인 것들]
    for it in items:
        h, w = it[1].shape[:2]
        for sh, put in pages:
            s = next((s for s in sh if h <= s[1] and s[2] + w <= size), None)
            y = max(s[0] + s[1] + 1 for s in sh)
            if not s and y + h <= size:
                s = [y, h, 0]
                sh.append(s)
            if s:
                break
        else:
            s, put = [0, h, 0], []
            pages.append(([s], put))
        put.append((it, s[2], s[0]))
        s[2] += w + 1
    tex, at = [], os.path.join(dst, f'boss_{D["boss"]}.json')
    if add:
        with open(at) as f:
            tex = json.load(f)['textures']
        old = {q['filename'] for t in tex for q in t['frames']}
        assert not old & {it[0] for it in items}, '이미 있는 장면'
    for n, (sh, put) in enumerate(pages, len(tex)):
        H = min(size, max(s[0] + s[1] for s in sh) + 1)
        W = min(size, max(x + it[1].shape[1] for it, x, y in put) + 1)
        cv = np.zeros((H, W, 4), np.float32)
        fr = []
        for it, x, y in put:
            h, w = it[1].shape[:2]
            cv[y:y + h, x:x + w] = it[1]
            fr.append({'filename': it[0], 'rotated': False, 'trimmed': True, 'sourceSize': {'w': it[4], 'h': it[5]},
                       'spriteSourceSize': {'x': int(it[2]), 'y': int(it[3]), 'w': w, 'h': h}, 'frame': {'x': x, 'y': y, 'w': w, 'h': h}})
        im = bpy.data.images.new('page', W, H, alpha=True)
        im.pixels = cv[::-1].ravel()
        im.file_format = 'WEBP'
        im.filepath_raw = p = os.path.join(dst, f'boss_{D["boss"]}_{n}.webp')
        im.save(quality=86)
        tex.append({'image': f'{os.path.basename(p)}?v={hashlib.md5(open(p, "rb").read()).hexdigest()[:8]}', 'format': 'RGBA8888', 'size': {'w': W, 'h': H}, 'scale': 1, 'frames': fr})
        print('PAGE', n, W, H, len(fr), round(W * H * 4 / 1048576, 1), 'MB', os.path.getsize(p) // 1024, 'KB')
    with open(at, 'w') as f:
        json.dump({'textures': tex}, f, separators=(',', ':'))
    print('BOSS', D['boss'], 'scale', round(1 / big, 3), 'tall', D['tall'] * big, 'frame', [round(v * big) for v in D.get('frame', FRAME)])


def main():
    """<임시폴더> <몹> [test[=장면:때,...]] [res=4] [pack=<내보낼 폴더>] [only=장면,...] [add=장면: 묶을 때 그 장면만 새 쪽으로 더하기] [fast = 네 배 빠르게 (n=4 와 함께, 눈으로는 같다)]"""
    out, name = argv[0], argv[1]
    os.makedirs(out, exist_ok=True)
    opt = {a.split('=')[0]: a.split('=', 1)[1] if '=' in a else '' for a in argv[2:]}
    D = MOBS[name]
    res = float(opt.get('res', D.get('out', 2) * 2))
    if 'packonly' not in opt:
        stage(res, int(opt.get("n", 14)))
        if 'fast' in opt:
            bpy.context.scene.cycles.denoising_quality = 'FAST'
            bpy.context.scene.cycles.denoising_prefilter = 'NONE'
        B = D['make'](D['pal'])
        face = D.get('face')
        K.apply(B, D['pose'](B, 'idle', 0), face)
        px = D['tall'] / height(B)
        print('PX', name, round(px, 1), 'verts', sum(len(s[1]) for s in B.skins))
        camera(px, *D.get('frame', FRAME))
        if 'test' in opt:
            want = [x.split(':') for x in (opt['test'] or 'idle:0,walk:0.0,walk:0.25,a1:0.45,a1:0.75,death:1').split(',')]
            jobs = [(a, float(t), f'{a}_{t}') for a, t in want]
        else:
            jobs = [j for j in frames(D) if 'only' not in opt or j[0] in opt['only'].split(',')]
        dim, pose, off = False, D['pose'], D.get('off', 0.6)
        jobs.sort(key=lambda j: j[0] == 'death')
        for a, t, nm in jobs:
            if a == 'death' and 'fall' in D and pose is D['pose']:  # 부서지며 쓰러지는 보스: 조각난 몸으로 바꿔 찍는다
                stage(res, 14)
                B, pose = D['fall'][0](D['pal']), D['fall'][1]
                camera(px, *D.get('frame', FRAME))
            if a == 'death' and t > off and not dim:
                eyes(0.12)
                dim = True
            K.apply(B, pose(B, a, t), face)
            crop(B)
            style.render_to(os.path.join(out, f'{name}_{nm}.png'), final_scale=1.0 if 'test' in opt else D.get('out', 2) / res)
    if 'pack' in opt or 'packonly' in opt:
        (pack_boss if 'boss' in D else pack)(out, name, D, opt.get('pack') or opt.get('packonly'))


if __name__ == '__main__':
    main()
