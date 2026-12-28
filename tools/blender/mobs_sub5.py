# 5장 준보스 (2026-12-28 새로): 지옥문 수문장 (불의 군주와 악마 마녀는 mobs_sub5x.py)
# 원칙은 mobs_sub1.py 와 같다: 필드 보스보다 약해 보이게, 특징은 하나만.
#   수문장 = 떼어 낸 문짝 방패와 커다란 열쇠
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
from mobs_sub1 import ANIMS, links, stain
from mobs_sub3 import with_bones

V = Vector
D = dict


def torus(c, R, r, mat, rot=(0, 0, 0), n=32, m=8):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=n, minor_segments=m, location=c, rotation=rot)
    bpy.context.object.data.materials.append(mat)
    return bpy.context.object


def box(c, s, mat, bevel=0.006, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot)
    o = bpy.context.object
    o.scale = s
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('B', 'BEVEL')
    b.width, b.segments = bevel, 2
    o.data.materials.append(mat)
    return o


# ───────────── 지옥문 수문장 ─────────────
DOOR = V((0.4, 0.3, 0.5))


def gate_bones(r):
    return {'door': (DOOR, DOOR + V((0, 0, 0.3)))}


def gatekeeper(P):
    """굽은 거구: 앞이 거의 안 보이는 쇠통 투구, 떼어 낸 문짝을 방패로 들고 커다란 열쇠를 철퇴로 휘두른다"""
    B = K.Body(K.human_rest(sh=0.275, hip=0.135, arm=1.14, torso=1.12, leg=0.82, neck=0.02, spread=0.09))
    B.lie = 0.22
    skin = K.flesh_mat('skin', noise=7, mix=0.55, bump=0.9, rough=0.5, spec=0.3)
    f = P['flesh']
    K.anatomy(B, f, bulk=1.6, belly=0.75)
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    B.ell('chest', (-0.1, 0, nz - 0.05), (0.17, 0.25, 0.17), k=0.07)
    B.cone('chest', (-0.05, -0.21, nz - 0.02), (-0.05, 0.21, nz - 0.02), 0.1, 0.1, k=0.06)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        B.ell('uarm' + s, a.lerp(b, 0.35), (0.09, 0.085, 0.14), k=0.04)
        a, b = J['farm' + s]
        B.ell('farm' + s, a.lerp(b, 0.42), (0.078, 0.074, 0.125), k=0.035)
        a, b = J['shin' + s]
        B.cone('shin' + s, a.lerp(b, 0.1), b, 0.075, 0.068, k=0.03, col=P['boots'])
        t = J['foot' + s][1]
        B.ell('foot' + s, (t.x - 0.045, t.y, 0.048), (0.115, 0.07, 0.052), k=0.03, col=P['boots'])
    o = B.build('body', cell=0.0138, mat=skin, ao=(0.045, 0.9), ridge=(0.045, 0.5))
    stain(o, P['soot'], lambda p: 0.42 + 0.0 * p[:, 0], seed=5, f=8, lo=0.52, hi=0.7)
    iron = K.flesh_mat('ironskin', noise=9, mix=0.65, bump=0.8, rough=0.42, spec=0.6)
    ironm, dk = solid('iron', P['iron'], noise_scale=9, noise_mix=0.7, dark=0.35, rough=0.42, bump=0.7), style.material('hole', (0.008, 0.005, 0.004), noise_mix=0.1)
    # 쇠통 투구
    q = 1.5
    h = lambda x, y, u: V((0.09 + x * q, y * q, hz + u * q))  # noqa: E731
    B.col = P['iron']
    B.cone('head', h(0.0, 0, 0.0), h(-0.005, 0, 0.17), 0.1 * q, 0.088 * q, k=0.03)
    B.ell('head', h(-0.005, 0, 0.36), (0.3, 0.3, 0.145 * q), k=0.012, op='-')
    B.ell('head', h(0.0, 0, -0.17), (0.3, 0.3, 0.125 * q), k=0.012, op='-')
    B.path('head', [h(0.104, 0, 0.21), h(0.112, 0, 0.1), h(0.112, 0, -0.04)], [0.014 * q, 0.016 * q, 0.016 * q], k=0.012, col=mul(P['iron'], 1.4))   # 코뼈대
    B.path('head', [h(0.1 * math.cos(a) + 0.002, 0.1 * math.sin(a), 0.135) for a in [(i / 8 - 0.5) * 2.6 for i in range(9)]], [0.013 * q] * 9, k=0.01, col=mul(P['iron'], 1.4))
    for y in (1, -1):
        B.ell('head', h(0.1, 0.045 * y, 0.105), (0.05 * q, 0.034 * q, 0.0085 * q), rot=(0, 0, 22 * y), k=0.004, op='-')
        for i in range(3):   # 숨구멍
            for j in range(2):
                B.ell('head', h(0.098 - 0.01 * i, (0.03 + 0.021 * i) * y, 0.045 - 0.028 * j), (0.045 * q, 0.0052 * q, 0.0075 * q), rot=(0, 0, (14 + 12 * i) * y), k=0.002, op='-')
    B.ell('head', h(0.02, -0.095, 0.17), (0.05, 0.03, 0.045), k=0.02, op='-')   # 찌그러진 자국
    B.build('helm', cell=0.0078, mat=iron, ao=(0.02, 0.9), ridge=(0.02, 0.8))
    with B.rigid('head'):
        C.limb(h(0, 0, 0.0), h(-0.004, 0, 0.15), 0.084 * q, 0.076 * q, dk, sub=0, verts=20)
        for y in (1, -1):
            e = C.eye(h(0.08, 0.042 * y, 0.105), 0.0145 * q, P['eye'], 1.5)
            e.scale = (0.6, 1.5, 0.7)
        for i in range(12):
            a = i / 12 * W2
            C.ball(h(0.1 * math.cos(a) - 0.002, 0.1 * math.sin(a), 0.0), 0.0095 * q, ironm, sub=0)
    # 가죽 띠와 허리 두르개
    lea = solid('lea', P['leather'], noise_scale=14, noise_mix=0.6, bump=0.9)
    P_.skirt(B, [(bz + 0.02, 0.205, 0.235, 0.05), (pz - 0.04, 0.205, 0.245, 0.03), (0.34, 0.2, 0.245, 0.01)], P['leather'], P_.cloth_mat(), folds=6, depth=0.09, jag=0.14, seed=6, legs=0.6, dirt=P['soot'])
    with B.rigid('belly'):
        C.chain([V((0.075 + 0.215 * math.cos(a), 0.235 * math.sin(a), bz + 0.03 - 0.03 * math.cos(a))) for a in [i / 24 * W2 for i in range(25)]], [0.026] * 25, lea, joints=False)
        torus((0.292, 0, bz), 0.042, 0.011, ironm, rot=(0, math.pi / 2, 0))
    with B.rigid('chest'):
        pts = [(0.17, -0.2, nz - 0.1), (0.2, -0.06, cz + 0.13), (0.19, 0.1, cz + 0.02), (0.1, 0.2, cz - 0.05)]
        C.chain(pts, [0.026] * 4, lea, joints=False)
        C.chain([(0.17, -0.2, nz - 0.1), (0.05, -0.2, nz + 0.055), (-0.1, -0.12, nz + 0.075), (-0.22, 0.02, nz - 0.06)], [0.026] * 4, lea, joints=False)
    # 허리에 찬 열쇠 꾸러미
    with B.rigid('pelvis'):
        k0 = V((0.13, -0.25, bz - 0.06))
        torus(k0, 0.055, 0.009, ironm, rot=(math.pi / 2, 0, 0.4))
        for i, a in enumerate((-0.6, -0.15, 0.3)):
            d = V((math.sin(a), -0.08, -math.cos(a)))
            p = k0 + d * 0.05
            C.limb(p, p + d * 0.13, 0.008, 0.008, ironm, sub=0, verts=6)
            box(p + d * 0.115 + V((0.016, 0, 0)), (0.03, 0.009, 0.03), ironm, 0.002)
    # 문짝: 불에 그을린 널판, 쇠띠와 못, 고리 손잡이, 떨어져 나간 경첩
    wood, wood2 = solid('wood', P['wood'], noise_scale=5, noise_mix=0.8, dark=0.35, bump=1.3), solid('woodb', mul(P['wood'], 0.72), noise_scale=5, noise_mix=0.8, dark=0.35, bump=1.3)
    band = solid('band', mul(P['iron'], 1.15), noise_scale=8, noise_mix=0.75, dark=0.3, rough=0.4, bump=0.8)
    top = lambda y: 0.98 + 0.2 * math.sqrt(max(0, 1 - (y / 0.34) ** 2)) - 0.12  # noqa: E731
    with B.rigid('door'):
        n = 6
        for i in range(n):
            y = (i - (n - 1) / 2) * 0.104
            z0 = 0.03 + (0.05 if i == 5 else 0.02 if i == 2 else 0)
            z1 = top(abs(y) + 0.02) - (0.13 if i == 0 else 0)
            box(DOOR + V((0.004 * (-1) ** i, y, (z0 + z1) / 2 - DOOR.z)), (0.055, 0.099, z1 - z0), wood if i % 2 else wood2, 0.008)
        for z in (0.2, 0.52, 0.82):
            box(DOOR + V((0.034, 0, z - DOOR.z)), (0.018, 0.63, 0.062), band, 0.005)
            for i in range(7):
                C.ball(DOOR + V((0.044, (i - 3) * 0.095, z - DOOR.z)), 0.0165, band, scale=(0.8, 1, 1), sub=1)
        for i in range(12):   # 아치 테두리
            a0, a1 = math.pi * (i / 12), math.pi * ((i + 1) / 12)
            p = [DOOR + V((0.03, 0.31 * math.cos(a), 0.86 + 0.19 * math.sin(a) - DOOR.z)) for a in (a0, a1)]
            if i > 1:
                C.limb(p[0], p[1], 0.024, 0.024, band, sub=0, verts=6)
        # 고리를 문 악마 얼굴 고리쇠
        F = lambda x, y, z: DOOR + V((0.03 + x, y, 0.17 + z))  # noqa: E731
        brass, em = solid('knocker', P['brass'], noise_scale=12, noise_mix=0.7, dark=0.3, rough=0.35, bump=0.7), C.emission('eyeknock', (1.0, 0.3, 0.04), 1.1)
        C.ball(F(0.0, 0, 0.02), 0.105, brass, scale=(0.42, 0.92, 1.1), sub=2)
        C.ball(F(0.03, 0, -0.055), 0.062, brass, scale=(0.6, 1.05, 0.75), sub=2)
        C.chain([F(0.045, 0, 0.055), F(0.072, 0, 0.0), F(0.062, 0, -0.012)], [0.017, 0.022, 0.024], brass)
        for y in (1, -1):
            C.chain([F(0.048, 0.012 * y, 0.045), F(0.046, 0.05 * y, 0.062), F(0.018, 0.088 * y, 0.09)], [0.017, 0.018, 0.008], brass)
            C.ball(F(0.044, 0.04 * y, 0.03), 0.0155, em, scale=(0.6, 1.3, 0.7), sub=1)
            C.chain([F(0.01, 0.062 * y, 0.09), F(0.03, 0.115 * y, 0.125), F(0.05, 0.125 * y, 0.19)], [0.026, 0.019, 0.002], brass, joints=False)
            C.chain([F(0.0, 0.09 * y, 0.01), F(0.0, 0.135 * y, 0.03)], [0.024, 0.003], brass, joints=False)
            C.limb(F(0.06, 0.024 * y, -0.06), F(0.066, 0.026 * y, -0.095), 0.0085, 0.001, brass, sub=0, verts=5)
        torus(F(0.056, 0, -0.135), 0.066, 0.0125, band, rot=(0, math.pi / 2 - 0.16, 0))
        # 널판 틈에서 아직 타는 불씨
        glowm = C.emission('eyeember', (0.9, 0.2, 0.02), 0.6)
        rnd = random.Random(3)
        for y, z0, z1 in ((-0.208, 0.62, 0.8), (-0.104, 0.25, 0.42), (0.104, 0.86, 0.97), (0.208, 0.08, 0.3), (0.208, 0.56, 0.72), (-0.208, 0.06, 0.16)):
            m = 9
            C.chain([DOOR + V((0.0265, y + rnd.uniform(-0.0045, 0.0045), z0 + (z1 - z0) * i / m - DOOR.z)) for i in range(m + 1)], [0.0008] + [rnd.uniform(0.0022, 0.0066) for _ in range(m - 1)] + [0.0008], glowm, joints=False)
        for z in (0.2, 0.82):   # 뜯겨 나온 경첩
            C.chain([DOOR + V((0.03, 0.3, z - DOOR.z)), DOOR + V((0.03, 0.37, z - DOOR.z + 0.01)), DOOR + V((0.0, 0.42, z - DOOR.z + 0.05))], [0.03, 0.026, 0.012], band, joints=False)
        for y, z, a in ((0.12, 0.66, 0.5), (0.16, 0.64, 0.5), (0.2, 0.62, 0.5)):   # 손톱자국
            C.limb(DOOR + V((0.034, y, z - DOOR.z + 0.07)), DOOR + V((0.034, y - 0.05, z - DOOR.z - 0.07)), 0.006, 0.003, dk, sub=0, verts=4)
        box(DOOR + V((-0.045, 0, 0.06)), (0.03, 0.28, 0.05), lea, 0.006)
    # 커다란 열쇠
    K.fist(B, 'L', f, skin, size=1.6, cell=0.0105)
    g = K.fist(B, 'R', f, skin, size=1.6, cell=0.0105)
    tw = math.radians(P.get('twist', 60))
    T = lambda x, y, z: g + Matrix.Rotation(tw, 3, 'X') @ V((x, y, z))  # noqa: E731
    with B.rigid('handR'):
        C.limb(g + V((-0.17, 0, 0)), g + V((0.74, 0, 0)), 0.027, 0.024, ironm, sub=0, verts=12)
        for x in (0.1, 0.16, 0.7):
            C.limb(g + V((x, 0, 0)), g + V((x + 0.028, 0, 0)), 0.041, 0.041, ironm, sub=0, verts=12)
        for x, z in ((-0.3, 0.0), (-0.225, 0.075), (-0.225, -0.075)):
            torus(T(x, 0, z), 0.064, 0.019, ironm, rot=(math.pi / 2 + tw, 0, 0))
        box(T(0.6, 0, -0.1), (0.17, 0.04, 0.17), ironm, 0.008, rot=(tw, 0, 0))
        box(T(0.55, 0, -0.205), (0.05, 0.04, 0.09), ironm, 0.008, rot=(tw, 0, 0))
        box(T(0.655, 0, -0.195), (0.055, 0.04, 0.07), ironm, 0.008, rot=(tw, 0, 0))
        box(T(0.6, 0, -0.1), (0.05, 0.05, 0.06), dk, 0.004, rot=(tw, 0, 0))
        C.limb(g + V((0.73, 0, 0)), g + V((0.79, 0, 0)), 0.03, 0.012, ironm, sub=0, verts=12)
    # 오른 어깨의 두꺼운 쇠판과 몸에 두른 사슬
    a = V(J['uarmR'][0])
    B.col = P['iron']
    B.ell('uarmR', a + V((-0.005, -0.03, 0.03)), (0.15, 0.145, 0.125), rot=(24, 0, 0), k=0.02)
    B.ell('uarmR', a + V((-0.005, 0.0, -0.075)), (0.24, 0.24, 0.115), rot=(24, 0, 0), k=0.008, op='-')
    n = 18
    for w, dz in ((0.152, 0.028), (0.158, -0.004)):
        B.path('uarmR', [a + V((w * math.cos(i / n * W2), -0.03 + w * 0.95 * math.sin(i / n * W2), 0.012 + dz + 0.42 * w * math.sin(i / n * W2))) for i in range(n + 1)], [0.0155] * (n + 1), k=0.008, col=mul(P['iron'], 1.5))
    B.build('pauldron', cell=0.0092, mat=iron, ao=(0.02, 0.9), ridge=(0.02, 0.9))
    with B.rigid('uarmR'):
        for i in range(3):
            d = V((0.55 - 0.55 * i, -0.55, 0.85)).normalized()
            p = a + V((-0.005, -0.03, 0.03)) + V((d.x * 0.145, d.y * 0.14, d.z * 0.12))
            C.limb(p - d * 0.01, p + d * 0.095, 0.027, 0.002, ironm, sub=0, verts=8)
    with B.rigid('chest'):
        links([(0.13, 0.2, nz - 0.03), (0.215, 0.1, cz + 0.17), (0.235, -0.03, cz + 0.07), (0.2, -0.17, cz + 0.0), (0.1, -0.25, cz - 0.03)], 0.029, 0.0095, ironm)
        links([(0.13, 0.2, nz - 0.03), (0.0, 0.2, nz + 0.085), (-0.14, 0.1, nz + 0.07)], 0.029, 0.0095, ironm)
    return B


def hold_door(B, M, act, t):
    """문짝은 왼손 앞에 세워 든다 (yaw = 앞에서 옆으로 돌린 각도, pitch = 앞으로 기울임)"""
    w = M['handL'] @ B.rest['handL'][0]
    k = dict(yaw=-16, pitch=-5, roll=0, up=0.0, fwd=0.19)
    base = dict(k)
    if act == 'walk':
        k.update(up=0.02 + 0.012 * math.sin(2 * W2 * t), roll=2 * math.sin(W2 * t))
    elif act == 'a1':
        k = K.keys([(0, base), (0.42, {**base, 'yaw': 18, 'up': 0.05}), (0.76, {**base, 'yaw': 34, 'pitch': 4, 'up': 0.04}), (0.88, {**base, 'yaw': 34, 'pitch': 4, 'up': 0.03}), (1, base)], t)
    elif act == 'a2':
        k = K.keys([(0, base), (0.42, {**base, 'yaw': -10, 'pitch': -14, 'up': 0.06}), (0.76, {**base, 'yaw': -4, 'pitch': 14, 'up': 0.12, 'fwd': 0.24}), (0.88, {**base, 'yaw': -4, 'pitch': 12, 'up': 0.1, 'fwd': 0.24}), (1, base)], t)
    z = 0.5 + k['up']
    if act == 'death':
        q = t * t * (3 - 2 * t)
        k.update(pitch=-5 + 92 * q, yaw=-16 - 14 * q)
        z = 0.5 * (1 - q) + 0.06 * q
        w = V((0.34 + 0.34 * q, 0.34 + 0.08 * q, 0))
    M['door'] = Matrix.Translation((w.x + k['fwd'], w.y - 0.04, z)) @ K.euler(k['pitch'], k['yaw'], k['roll']) @ Matrix.Translation(-DOOR)
    return M


GK = dict(root=(-0.05, 0, -0.03), pelvis=(8, 0, 0), belly=(8, 0, 0), chest=(16, 0, 0), neck=(4, 0, 0), head=(-26, 0, 0),
          hands={'L': (0.33, 0.33, 0.62), 'R': (0.22, -0.43, 0.84)}, elbows={'L': (-0.8, 0.7, 0), 'R': (-1, -0.5, -0.3)}, wrist={'L': (0, 0, 0), 'R': (0, 0, 0)}, aim={'R': (0.12, -0.12, -1)},
          feet={'L': (0.12, 0.17, 0.058), 'R': (-0.12, -0.17, 0.058)})
gate_pose = biped(GK, [   # 열쇠 내려찍기
    (0.42, dict(root=(-0.1, 0, 0.0), pelvis=(-4, -12, 0), belly=(-6, -8, 0), chest=(-4, -18, 0), head=(-6, 26, 0), hands={'L': (0.36, 0.38, 0.7), 'R': (-0.04, -0.4, 1.36)}, elbows={'L': (-0.7, 1, 0), 'R': (0.3, -1, 0.2)}, aim={'R': (-0.5, -0.1, 0.85)})),
    (0.6, dict(root=(0.0, 0, -0.02), pelvis=(6, 0, 0), belly=(4, 0, 0), chest=(8, 0, 0), head=(-20, 4, 0), hands={'L': (0.3, 0.46, 0.7), 'R': (0.36, -0.42, 1.16)}, elbows={'L': (-0.7, 1, 0), 'R': (0, -1, 0.2)}, aim={'R': (0.6, -0.08, 0.7)})),
    (0.76, dict(root=(0.09, 0, -0.1), pelvis=(16, 10, 0), belly=(14, 8, 0), chest=(22, 14, 0), head=(-38, -14, 0), hands={'L': (0.12, 0.56, 0.66), 'R': (0.55, -0.16, 0.62)}, elbows={'L': (-1, 0.8, 0.2), 'R': (-0.2, -1, 0.3)}, aim={'R': (0.88, 0.02, -0.4)}, feet={'L': (0.25, 0.18, 0.058), 'R': (-0.18, -0.17, 0.058)})),
    (0.88, dict(root=(0.09, 0, -0.1), pelvis=(16, 9, 0), belly=(14, 7, 0), chest=(22, 13, 0), head=(-38, -14, 0), hands={'L': (0.12, 0.56, 0.66), 'R': (0.55, -0.16, 0.58)}, elbows={'L': (-1, 0.8, 0.2), 'R': (-0.2, -1, 0.3)}, aim={'R': (0.88, 0.02, -0.42)}, feet={'L': (0.25, 0.18, 0.058), 'R': (-0.18, -0.17, 0.058)})),
], stride=0.17, lift=0.08, duty=0.62, width=0.16, arms=(0.02, 0.07), twist=6, nod=4, bob=0.022, extra=hold_door, cast=[   # 문짝으로 들이받기
    (0.42, dict(root=(-0.14, 0, -0.07), pelvis=(10, 14, 0), belly=(10, 8, 0), chest=(16, 10, 0), head=(-34, -24, 0), hands={'L': (0.26, 0.24, 0.72), 'R': (-0.12, -0.42, 0.62)}, aim={'R': (0.3, -0.3, -0.8)})),
    (0.76, dict(root=(0.16, 0, -0.08), pelvis=(18, -8, 0), belly=(14, -6, 0), chest=(20, -8, 0), head=(-46, 16, 0), hands={'L': (0.52, 0.12, 0.76), 'R': (-0.1, -0.44, 0.72)}, aim={'R': (-0.5, -0.3, -0.7)}, feet={'L': (0.32, 0.17, 0.058), 'R': (-0.24, -0.17, 0.058)})),
    (0.88, dict(root=(0.15, 0, -0.08), pelvis=(18, -8, 0), belly=(14, -6, 0), chest=(20, -8, 0), head=(-46, 16, 0), hands={'L': (0.5, 0.12, 0.74), 'R': (-0.1, -0.44, 0.7)}, aim={'R': (-0.5, -0.3, -0.7)}, feet={'L': (0.32, 0.17, 0.058), 'R': (-0.24, -0.17, 0.058)})),
])


E_ORG = A1.E_ORG
MOBS = {
    'gate_sub': D(make=with_bones(gatekeeper, gate_bones), pose=gate_pose, tall=122, frame=(330, 280, 85), anims=ANIMS,
                  pal=D(flesh=(0.2, 0.085, 0.06), soot=(0.05, 0.032, 0.028), boots=(0.05, 0.034, 0.026), leather=(0.1, 0.055, 0.035), iron=(0.085, 0.078, 0.076), wood=(0.15, 0.085, 0.05), brass=(0.3, 0.17, 0.06), eye=E_ORG)),
}
