# 보스 기술에 나오는 것들을 새 보스와 같은 손으로: 석관·불타는 바위·갈고리와 쇠사슬·불길 베기·얼음 감옥·얼어붙은 땅·숨결·뿌리·죽은 손
# 그림 한 장씩: blender --background --factory-startup --python tools/blender/boss_fx.py -- <출력폴더> <이름,이름|all> [res=1.6]
# 게임용 움직임: ... boss_fx.py -- <출력폴더> bake=<묶음,묶음|all> [skip]  (skip = 이미 찍은 장면은 건너뜀)
# 묶기: ... boss_fx.py -- <출력폴더> pack=<public/art/bossfx 절대 경로>  → bfx_<묶음>.webp + .json (게임: src/render/bossFx.ts)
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
import mob_parts as P_  # noqa: E402
import mobs  # noqa: E402
import mobs_boss1 as B1  # noqa: E402
import mobs_boss2 as B2  # noqa: E402
import mobs_boss3 as B3  # noqa: E402
import mobs_boss4 as B4  # noqa: E402
import mobs_boss5 as B5  # noqa: E402
import mobs_boss6 as B6  # noqa: E402
import necro_minions as NM  # noqa: E402
import style  # noqa: E402
from mob_parts import W2, lerp, mul, solid  # noqa: E402

V = Vector
D = dict
TOMB = B3.MOBS['tomb_boss']['pal']
KING = B5.MOBS['king_boss']['pal']
LORD = B6.MOBS['rift_boss']['pal']
FROST = B4.MOBS['frost_boss']['pal']
TREE = B1.MOBS['horror_boss']['pal']
SWAMP = next(iter(B2.MOBS.values()))['pal']
RT, FR = V((1, 1, 0)).normalized(), V((1, -1, 0)).normalized()     # 화면 오른쪽, 보는 사람 쪽


def S(r, f, z):
    """화면 기준 자리: r 오른쪽, f 앞(보는 쪽), z 위"""
    return RT * r + FR * f + V((0, 0, z))


def body():
    return K.Body({'b': ((0, 0, 0), (0, 0, 1))})


def fresh():
    return set(bpy.context.scene.objects)


def move(before, M):
    """before 뒤에 만든 것을 통째로 옮긴다"""
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o not in before and o.type == 'MESH':
            o.matrix_world = M @ o.matrix_world


def face(deg):
    """앞(+X)을 보는 쪽(-45도)으로, deg 만큼 비스듬히"""
    return Matrix.Rotation(math.radians(-45 + deg), 4, 'Z')


def rocks(ring, mat, col, rnd, n, size, tilt=0.7, z=0.0, flat=0.4):
    """깨져 들린 바닥돌과 돌부스러기: ring(각) = 가운데서 거리"""
    B = body()
    for i in range(n):
        a = i / n * W2 + rnd.uniform(-0.2, 0.2)
        r = ring(a) * rnd.uniform(0.88, 1.15)
        s = size * rnd.uniform(0.5, 1.2)
        c = V((r * math.cos(a), r * math.sin(a), z + s * 0.28))
        B.ell('b', c, (s, s * rnd.uniform(0.7, 1.1), s * flat), rot=(rnd.uniform(-20, 20) - math.sin(a) * 42 * tilt * -1, -math.cos(a) * 42 * tilt, math.degrees(a)), k=0.01, col=mul(col, rnd.uniform(0.7, 1.2)))
    for i in range(n * 3):       # 모난 데를 만든다
        a = rnd.uniform(0, W2)
        r = ring(a) * rnd.uniform(0.8, 1.25)
        B.ell('b', (r * math.cos(a), r * math.sin(a), z + size * rnd.uniform(0.3, 0.9)), (size * 0.5, size * 0.1, size * 0.5), rot=(rnd.uniform(-60, 60), rnd.uniform(-60, 60), rnd.uniform(0, 180)), k=0.006, op='-')
    B.build('rocks', cell=0.013, mat=mat, ao=(0.025, 0.9), ridge=(0.02, 1.0))


def flame(mat, P, at, up, L, w=1.0, seed=0.0, twist=0.0):
    o = B5.tongue(mat, P, seed)
    q = V((0, 0, 1)).rotation_difference(V(up).normalized())
    o.matrix_world = Matrix.Translation(V(at)) @ q.to_matrix().to_4x4() @ Matrix.Rotation(twist, 4, 'Z') @ Matrix.Diagonal((L * w, L * w, L, 1))
    return o


def puff(mat, at, r, col, d):
    """가장자리로 갈수록 사라지는 입김 한 뭉치"""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1)
    o = bpy.context.object
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.materials.append(mat)
    va = np.array([tuple(v.co) for v in o.data.vertices], np.float32)
    B5.paint(o, va, np.tile(np.array(col, np.float32), (len(va), 1)))
    q = V((1, 0, 0)).rotation_difference(V(d).normalized()).to_matrix().to_4x4()
    o.matrix_world = Matrix.Translation(V(at)) @ q @ Matrix.Diagonal((r * 1.7, r, r * 0.8, 1))


def ease(t, a=0.0, b=1.0):
    k = max(0.0, min(1.0, (t - a) / (b - a)))
    return k * k * (3 - 2 * k)


def sparks(name, pts, col, k, rs):
    m = C.emission(name, col, k)
    for p, r in zip(pts, rs):
        C.ball(V(p), r, m, sub=0)


# ───────────── 무덤의 군주: 석관 ─────────────
def coffin(st, t=None):
    """그가 등에 진 것과 같은 석관. rise = 땅을 뚫고 솟는 중, stand = 선 채로 잠잠, open = 뚜껑이 밀려나고 망자가 나온다"""
    P = TOMB
    up = (0.62 if t is None else t) if st == 'rise' else 1.0      # 솟은 만큼
    op = (1.0 if t is None else t) if st == 'open' else 0.0      # 열린 만큼
    rnd = random.Random(5)
    stone = K.flesh_mat('coffstone', noise=11, mix=0.5, bump=0.9, rough=0.85, spec=0.2)
    gmat = K.flesh_mat('coffgold', noise=14, mix=0.5, bump=0.5, rough=0.42, spec=0.6)
    wrap = K.flesh_mat('coffwrap', noise=8, mix=0.5, bump=0.8, rough=0.9, spec=0.1)
    gold, blue, stn = P['gold'], P['blue'], mul(P['stone'], 1.25)
    gl, bl = np.array(K.rgb(gold)), np.array(K.rgb(blue))
    half = lambda z: B3.half(z + 0.36)  # noqa: E731
    H0, H1 = 0.05, 1.75
    zs = [H0 + i * 0.0708 for i in range(25)]
    b0 = fresh()
    B = body()
    B.col = stn
    for z in zs:
        w = half(z)
        B.cone('b', (0, -w + 0.07, z), (0, w - 0.07, z), 0.135, 0.135, k=0.05)
    for z in zs[1:-1]:
        w = half(z) - 0.04
        B.cone('b', (0.11, -w + 0.06, z), (0.11, w - 0.06, z), 0.115, 0.115, k=0.02, op='-')
    for c, r in (((0.08, 0.34, 1.22), (0.09, 0.06, 0.06)), ((0.08, -0.24, 0.42), (0.09, 0.05, 0.08)), ((-0.02, 0.16, 1.76), (0.12, 0.07, 0.05))):
        B.ell('b', c, r, rot=(25, 10, 30), k=0.008, op='-')

    def band(v, n, c):
        z = v[:, 2]
        t = np.abs(((z - 0.1) / 0.19) % 1 - 0.5)
        wear = 0.5 + 0.5 * np.sin(v[:, 1] * 37 + z * 23) * np.sin(v[:, 0] * 51 - z * 41)
        out = (n[:, 0] < 0.6) & (v[:, 0] < 0.1)
        k1 = np.clip((t < 0.07) * out * 0.9 * (0.35 + 0.65 * wear), 0, 1)[:, None]
        k2 = ((t > 0.1) & (t < 0.17) & out)[:, None] * 0.7 * wear[:, None]
        lum = np.clip(c.mean(1, keepdims=True) / max(1e-3, float(np.mean(K.rgb(stn)))), 0.15, 2)
        c = c * (1 - k2) + bl * lum * k2
        return c * (1 - k1) + gl * lum * k1
    B.build('coffin', cell=0.0125, mat=P_.cracks(stone, P['ember'], strength=0.5, scale=3.4, width=0.026), ao=(0.035, 1.05), ridge=(0.022, 1.3), shade=band)
    zz = [H0 + i * 1.7 / 34 for i in range(35)]
    for y in (1, -1):
        for i in range(34):
            if rnd.random() < 0.08:
                continue
            B.cone('b', (0.098, y * (half(zz[i]) - 0.012), zz[i]), (0.098, y * (half(zz[i + 1]) - 0.012), zz[i + 1]), 0.02, 0.02, k=0.003, col=mul((gold, gold, blue)[i % 3], rnd.uniform(0.8, 1.15)))
    B.build('rim', cell=0.0095, mat=gmat, ao=(0.018, 0.9), ridge=(0.018, 0.9))
    if op > 0:               # 안에 선 망자: 붕대 감긴 몸, 두 손이 테를 잡는다
        B.col = mul(P['wrap'], 0.8)
        B.ell('b', (0.05, 0, 1.06), (0.1, 0.19, 0.26), k=0.05)
        B.cone('b', (0.05, 0, 0.9), (0.03, 0, 0.45), 0.11, 0.13, k=0.05)
        B.ell('b', (0.14, 0.0, 1.41), (0.085, 0.075, 0.105), k=0.03)
        B.cone('b', (0.1, 0, 1.3), (0.06, 0, 1.2), 0.05, 0.07, k=0.03)
        for y in (1, -1):
            B.path('b', [(0.06, 0.16 * y, 1.17), (0.2, 0.27 * y, 1.0), (0.17, 0.3 * y, 0.82 + 0.1 * (y > 0))], [0.055, 0.042, 0.034], k=0.025)
            for i in range(4):
                z = 0.8 + 0.1 * (y > 0) + 0.024 * i
                B.path('b', [(0.16, 0.29 * y, z), (0.15, 0.335 * y, z + 0.004), (0.09, 0.355 * y, z - 0.004)], [0.0135, 0.0125, 0.009], k=0.008, col=mul(P['flesh'], 1.6))
            B.ell('b', (0.205, 0.032 * y, 1.425), (0.03, 0.021, 0.02), k=0.008, op='-')
        B.ell('b', (0.215, 0, 1.345), (0.03, 0.03, 0.018), k=0.006, op='-')

        def turns(v, n, c):  # 감긴 붕대 결
            q = v[:, 2] * 150 + np.sin(v[:, 1] * 14) * 3.2 + np.sin(v[:, 0] * 17) * 2
            return c * (0.62 + 0.5 * np.clip(np.abs(np.sin(q * 0.5)) * 1.6, 0, 1))[:, None]
        B.build('mummy', cell=0.0085, mat=wrap, ao=(0.02, 1.2), ridge=(0.014, 0.9), shade=turns)
        e = C.emission('eyemummy', P['eye'], 2.2)
        for y in (1, -1):
            C.ball(V((0.2, 0.032 * y, 1.424)), 0.0125, e, sub=1)
        for y, z0, l in ((0.1, 0.95, 0.4), (-0.13, 1.05, 0.55), (0.02, 0.7, 0.3)):   # 풀려 늘어진 붕대
            B.path('b', [(0.15, y, z0), (0.19, y * 1.1, z0 - l * 0.4), (0.2, y * 1.2, z0 - l)], [0.012, 0.011, 0.008], k=0.006, col=P['wrap'])
        B.build('loose', cell=0.0075, mat=wrap)
    # ── 뚜껑: 왕의 얼굴을 새긴 돌판
    b1 = fresh()
    B.col = mul(stn, 1.1)
    for z in zs[1:-1]:
        w = half(z) - 0.03
        B.cone('b', (0.135, -w + 0.05, z), (0.135, w - 0.05, z), 0.052, 0.052, k=0.035)
    q = 1.18
    f = lambda x, y, z: (0.19 + x * q, y * q, 1.37 + z * q)  # noqa: E731
    B.ell('b', f(0.0, 0, 0.0), (0.07 * q, 0.125 * q, 0.17 * q), k=0.02, col=mul(gold, 0.85))     # 두건
    for y in (1, -1):
        B.path('b', [f(-0.005, 0.105 * y, 0.05), f(0.0, 0.14 * y, -0.09), f(0.0, 0.12 * y, -0.25)], [0.045, 0.052, 0.042], k=0.02, col=mul(gold, 0.85))
    B.ell('b', f(0.05, 0, -0.005), (0.05 * q, 0.072 * q, 0.105 * q), k=0.008, col=mul(gold, 1.5))          # 얼굴
    B.cone('b', f(0.096, 0, 0.015), f(0.11, 0, -0.022), 0.009, 0.013, k=0.012, col=gold)
    B.ell('b', f(0.088, 0, -0.058), (0.018, 0.032, 0.01), k=0.006, col=mul(gold, 0.8))
    B.cone('b', f(0.075, 0, -0.1), f(0.085, 0, -0.2), 0.017, 0.02, k=0.008, col=blue)            # 턱수염
    B.path('b', [f(0.05, 0, 0.13), f(0.1, 0, 0.17), f(0.09, 0, 0.215)], [0.02, 0.017, 0.012], k=0.01, col=gold)
    for y in (1, -1):
        B.ell('b', f(0.096, 0.033 * y, 0.022), (0.02, 0.023, 0.0095), k=0.005, op='-')
        B.cone('b', f(0.088, 0.013 * y, 0.045), f(0.078, 0.058 * y, 0.04), 0.009, 0.006, k=0.006, col=blue)
        B.path('b', [(0.185, 0.27 * y, 1.02), (0.205, 0.1 * y, 0.93), (0.225, -0.1 * y, 1.0 + 0.03 * y)], [0.046, 0.044, 0.038], k=0.012, col=mul(stn, 1.25))   # 엇갈린 팔
        B.path('b', [(0.225, -0.1 * y, 0.86), (0.24, -0.1 * y, 1.03), (0.235, -0.085 * y, 1.2), (0.225, -0.15 * y, 1.25)][: 4 if y > 0 else 3], [0.016, 0.017, 0.016, 0.013][: 4 if y > 0 else 3], k=0.006, col=gold)   # 지팡이와 도리깨
    for j, z in enumerate((0.72, 0.58, 0.44, 0.3)):
        w = half(z) - 0.06
        B.cone('b', (0.18, -w, z), (0.18, w, z), 0.018, 0.018, k=0.004, col=(gold, blue)[j % 2])
    B.cone('b', (0.187, 0, 0.7), (0.187, 0, 0.12), 0.026, 0.022, k=0.004, col=gold)
    for i in range(10):      # 새긴 글자
        z = 0.66 - i * 0.056
        for y in (1, -1):
            B.cone('b', (0.196, 0.06 * y + rnd.uniform(-0.01, 0.01), z), (0.196, (0.06 + rnd.uniform(0.02, 0.07)) * y, z + rnd.uniform(-0.015, 0.015)), 0.0075, 0.0075, k=0.004, op='-')

    def lidshade(v, n, c):   # 두건의 줄무늬와 닳은 자국
        hd = (np.hypot(v[:, 1] / 0.2, (v[:, 2] - 1.3) / 0.3) < 1) & (v[:, 0] < 0.262)
        s = (np.sin(v[:, 2] * 105 + np.abs(v[:, 1]) * 40) > 0.1) & hd
        wear = 0.5 + 0.5 * np.sin(v[:, 1] * 41 + v[:, 2] * 27) * np.sin(v[:, 2] * 53 - v[:, 1] * 19)
        lum = np.clip(c.mean(1, keepdims=True) / 0.3, 0.1, 1.6)
        c = np.where(s[:, None], bl * lum * 1.6, c)
        k = (0.6 * np.clip(wear * 1.6 - 0.95, 0, 1))[:, None]
        return c * (1 - k) + np.array(K.rgb(stn)) * k
    B.build('lid', cell=0.0088, mat=P_.cracks(K.flesh_mat('lidmat', noise=12, mix=0.5, bump=0.7, rough=0.55, spec=0.45), P['ember'], strength=0.35 + 0.2 * max(op, 1 - up), scale=3.8, width=0.022), ao=(0.02, 1.2), ridge=(0.014, 1.1), shade=lidshade)
    e = C.emission('eyelid', P['eye'], 1.5)
    for y in (1, -1):
        C.ball(V(f(0.083, 0.033 * y, 0.021)), 0.011, e, scale=(0.6, 1.4, 0.55), sub=1)
    if op > 0:               # 앞으로 들렸다가 옆으로 밀려나 기대 선다
        a, b = ease(op, 0, 0.35), ease(op, 0.15, 1)
        move(b1, Matrix.Translation((0.16 * a, 0.5 * b, -0.12 * b)) @ Matrix.Rotation(math.radians(24 * b), 4, 'Z') @ Matrix.Rotation(math.radians(-13 * b), 4, 'X') @ Matrix.Rotation(math.radians(-6 * b), 4, 'Y'))
    q = 1 - (1 - up) ** 1.6
    tilt = (lerp((24,), (3,), q)[0], lerp((-1.85,), (-0.1,), q)[0])
    a = math.radians(tilt[0])        # 기운 채 제 몸 방향으로 솟는다 (늘 모래 가운데를 뚫고)
    move(b0, face(16) @ Matrix.Translation((0, -math.sin(a) * tilt[1], math.cos(a) * tilt[1])) @ Matrix.Rotation(a, 4, 'X') @ Matrix.Rotation(math.radians(-5), 4, 'Y'))
    # ── 모래와 깨진 바닥돌
    sand = K.flesh_mat('sand', noise=26, mix=0.35, bump=0.7, rough=1.0, spec=0.05)
    sc = (0.4, 0.27, 0.13)
    wide = 0.93
    rush = math.sin(math.pi * min(1, up)) ** 0.7 if up < 1 else 0.0      # 모래가 솟구치는 세기
    B.col = sc
    for i in range(30):
        a = i / 30 * W2
        r = rnd.uniform(0.18, 0.5) * wide
        h = rnd.uniform(0.05, 0.13) * (1 + 0.5 * rush) * (0.35 + 0.65 * min(1, up * 3))
        B.ell('b', (r * math.cos(a), r * math.sin(a), 0.0), (rnd.uniform(0.13, 0.22), rnd.uniform(0.12, 0.2), h), rot=(0, 0, rnd.uniform(0, 180)), k=0.09, col=mul(sc, rnd.uniform(0.85, 1.15)))
    ripple = lambda v, n, c: c * (0.9 + 0.16 * np.sin(np.hypot(v[:, 0], v[:, 1]) * 62 + np.sin(np.arctan2(v[:, 1], v[:, 0]) * 5) * 2))[:, None]  # noqa: E731
    B.build('sand', cell=0.0135, mat=sand, ao=(0.05, 0.8), ridge=(0.03, 0.5), shade=ripple)
    rocks(lambda a: 0.6 * wide, stone, mul(stn, 1.1), rnd, 8, 0.115)
    if up < 1:               # 솟구치는 모래
        n = 520
        for i in range(n):
            a = rnd.uniform(0, W2)
            t = rnd.random() ** 0.7
            r = 0.3 + (0.35 + 0.3 * up) * t + rnd.gauss(0, 0.05)
            z = 0.05 + (0.05 + 1.0 * t * (1.25 - t) * 1.6 * rnd.uniform(0.35, 1.0)) * rush
            B.ell('b', (r * math.cos(a), r * math.sin(a), z), (rnd.uniform(0.008, 0.026) * (1.3 - t) * (0.3 + 0.7 * rush),) * 3, k=0.012, col=mul(sc, rnd.uniform(0.8, 1.35)))
        for i in range(34):
            a = i / 34 * W2 + rnd.uniform(-0.1, 0.1)
            h = rnd.uniform(0.25, 0.62) * rush
            B.path('b', [(0.3 * math.cos(a), 0.3 * math.sin(a), 0.0), (0.4 * math.cos(a), 0.4 * math.sin(a), h * 0.6), (0.52 * math.cos(a), 0.52 * math.sin(a), h)], [0.07, 0.045, 0.008], k=0.05, col=mul(sc, rnd.uniform(0.85, 1.2)))
        B.build('spray', cell=0.0125, mat=sand, ao=(0.03, 0.7), ridge=(0.02, 0.6))
    else:                    # 어깨와 머리에서 흘러내리는 모래
        for y, z0, q in ((0.24, 0.98, 1.0), (-0.21, 0.92, 0.8), (-0.12, 0.62, 0.6)):
            p = face(16) @ V((0.2, y, z0))
            B.path('b', [p + V((0.012 * math.sin(i * 1.7), 0.01 * math.sin(i * 2.3), -z0 * i / 9)) for i in range(10)], [(0.006 + 0.012 * (i / 9) ** 2) * q for i in range(10)], k=0.012, col=mul(sc, 1.15))
        B.build('drip', cell=0.0075, mat=sand)


# ───────────── 타락의 왕: 지옥의 바위비 ─────────────
def rock(B, c, r, rnd, col, chop=12):
    c = V(c)
    for _ in range(5):
        d = V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        B.ell('b', c + d * r * 0.35, (r * rnd.uniform(0.6, 0.85), r * rnd.uniform(0.55, 0.8), r * rnd.uniform(0.55, 0.8)), rot=(rnd.uniform(0, 180), rnd.uniform(0, 180), 0), k=r * 0.2, col=mul(col, rnd.uniform(0.8, 1.2)))
    for _ in range(chop):    # 깎인 면
        d = V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        q = d.to_track_quat('Z', 'Y').to_euler()
        B.ell('b', c + d * r * 1.36, (r * 0.85, r * 0.85, r * 0.42), rot=tuple(math.degrees(x) for x in q), k=r * 0.05, op='-')


def meteor(st, t=None):
    P = KING
    rnd = random.Random(8)
    char = (0.045, 0.036, 0.036)
    sd0 = 0.0 if t is None else t * 40       # 불꽃이 일렁이는 모양
    heat = {'fall': 1.0, 'hit': 1.0, 'cool': 0.0}[st] if t is None or st == 'fall' else 1 - ease(t, 0.2, 1)
    blaze = {'fall': 1.0, 'hit': 1.0, 'cool': 0.0}[st] if t is None or st == 'fall' else min(1.0, 0.45 + t * 3.2) * (1 - ease(t, 0.3, 0.92))
    mat = P_.cracks(K.flesh_mat('hellrock', noise=7, mix=0.55, bump=1.2, rough=0.85, spec=0.25), P['lava'], strength=0.4 + 1.1 * heat, scale=3.6, width=0.05)
    fire = B5.fire_mat()
    B = body()
    if st == 'fall':         # 비스듬히 떨어지는 불덩이
        c = S(-0.28, 0, 0.62)
        rock(B, c, 0.36, rnd, char)
        B.build('rock', cell=0.012, mat=mat, ao=(0.04, 1.0), ridge=(0.025, 1.2))
        back = S(0.62, 0, 0.95).normalized()
        sd = back.cross(FR).normalized()
        for i in range(46):
            a, t = rnd.uniform(0, W2), rnd.random()
            r = 0.34 * math.sqrt(rnd.random())
            at = c + (sd * math.cos(a) + FR * math.sin(a)) * r + back * (0.12 + 0.35 * t)
            flame(fire, P, at, back + (sd * math.cos(a)) * -0.12 + sd * rnd.uniform(-0.1, 0.1), rnd.uniform(0.6, 1.25) * (1.15 - r) * (1 if t is None else 0.88 + 0.12 * math.sin(i * 2.1 + t * W2)), 0.62, i * 1.7 + sd0, rnd.uniform(0, 3))
        for i in range(16):  # 앞쪽을 감싸는 짧은 불
            a = i / 16 * W2
            flame(fire, P, c + (sd * math.cos(a) + FR * math.sin(a)) * 0.31 - back * 0.06, back + (sd * math.cos(a) + FR * math.sin(a)) * 0.35, 0.42, 0.75, i * 2.3 + sd0)
        sparks('glowspark', [c + back * rnd.uniform(0.3, 1.7) + sd * rnd.gauss(0, 0.2) for _ in range(40)], (1.0, 0.27, 0.04), 1.0, [rnd.uniform(0.005, 0.014) for _ in range(40)])
    else:                    # 땅에 박혀 쪼개진 자리
        for a, r, q in ((0.4, 0.2, 0.25), (2.1, 0.26, 0.21), (3.6, 0.22, 0.23), (5.2, 0.27, 0.18), (1.2, 0.5, 0.11), (4.4, 0.55, 0.1), (2.9, 0.56, 0.12)):
            rock(B, (r * math.cos(a), r * math.sin(a), q * 0.55), q, rnd, char, 9)
        B.build('chunks', cell=0.0115, mat=mat, ao=(0.035, 1.1), ridge=(0.022, 1.2))
        gm = P_.cracks(K.flesh_mat('burnt', noise=9, mix=0.5, bump=1.0, rough=0.95, spec=0.1), P['lava'], strength=0.35 + 0.85 * heat, scale=2.6, width=0.05)
        B.col = (0.05, 0.04, 0.037)
        for i in range(22):
            a = i / 22 * W2
            r = 0.62 + 0.1 * math.sin(a * 3 + 1)
            B.ell('b', (r * math.cos(a), r * math.sin(a), 0.0), (0.16, 0.13, rnd.uniform(0.04, 0.1)), rot=(0, 0, math.degrees(a)), k=0.05)
        B.ell('b', (0, 0, -0.02), (0.66, 0.66, 0.045), k=0.05, col=(0.03, 0.022, 0.02))
        B.build('crater', cell=0.0135, mat=gm, ao=(0.04, 1.0), ridge=(0.025, 0.9))
        rocks(lambda a: 0.78 + 0.08 * math.sin(a * 4), mat, char, rnd, 13, 0.1)
        if blaze > 0.04:
            for i in range(40):
                a = rnd.uniform(0, W2)
                r = rnd.choice([0.12, 0.3, 0.48, 0.66])
                flame(fire, P, (r * math.cos(a), r * math.sin(a), 0.05), (0.35 * math.cos(a), 0.35 * math.sin(a), 1), rnd.uniform(0.35, 0.95) * (1.25 - r) * max(0.06, blaze * (0.85 + 0.15 * math.sin(i + sd0))), 0.75, i * 1.3 + sd0 * 0.4, rnd.uniform(0, 3))
            fly = 0.5 if t is None else t
            pts = [(rnd.gauss(0, 0.3 + 0.35 * fly), rnd.gauss(0, 0.3 + 0.35 * fly), rnd.uniform(0.2, 1.25) * (0.35 + 1.2 * fly)) for _ in range(60)]
            sparks('glowspark', pts, (1.0, 0.27, 0.04), 1.0, [rnd.uniform(0.005, 0.016) * (0.4 + 0.6 * blaze) for _ in pts])
        if heat < 0.5:       # 식어 가며 남은 잔불
            for i in range(7):
                a = i / 7 * W2 + 0.4
                flame(fire, P, (0.34 * math.cos(a), 0.34 * math.sin(a), 0.03), (0, 0, 1), rnd.uniform(0.14, 0.28) * (1 if t is None else 1 - ease(t, 0.75, 1) * 0.7), 0.8, i * 1.9 + sd0 * 0.4)


# ───────────── 도살자·균열의 군주: 갈고리와 쇠사슬 ─────────────
def torus(at, ax, up, R, r, mat, stretch=1.45):
    """길쭉한 사슬 고리: up 쪽으로 길다"""
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=20, minor_segments=8)
    o = bpy.context.object
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.materials.append(mat)
    ax, up = V(ax).normalized(), V(up).normalized()
    M = Matrix((up, ax.cross(up), ax)).transposed().to_4x4()
    o.matrix_world = Matrix.Translation(V(at)) @ M @ Matrix.Diagonal((stretch, 0.92, 1, 1))


def hook(st, only=None, t_chain=True):
    """벼려 만든 정육점 갈고리가 사슬을 끌고 날아간다. rift = 균열의 군주가 훔쳐 쓰는 검은 쇠, 보랏빛 금"""
    rnd = random.Random(4)
    rift = st == 'rift'
    if only is not None:     # 사슬 고리 하나 (0 옆모습, 1 세운 모습)
        iron = (0.05, 0.046, 0.055) if rift else (0.115, 0.095, 0.085)
        link = solid('linkiron', mul(iron, 1.5), rough=0.4, noise_scale=20)
        if rift:
            link = P_.cracks(K.flesh_mat('linkrift', noise=13, mix=0.5, bump=0.6, rough=0.4, spec=0.65), (0.34, 0.07, 1.0), strength=0.5, scale=9, width=0.05)
        torus(S(0, 0, 0.2), FR + S(0, 0, 0.6) if only else S(0, 0, 1) - FR * 0.3, S(1, 0, 0), 0.05, 0.0165, link)
        return
    iron, edge = ((0.05, 0.046, 0.055), (0.3, 0.28, 0.31)) if rift else ((0.115, 0.095, 0.085), (0.34, 0.3, 0.27))
    mat = K.flesh_mat('hookiron', noise=13, mix=0.5, bump=0.8, rough=0.42, spec=0.65)
    if rift:
        mat = P_.cracks(mat, (0.34, 0.07, 1.0), strength=1.1, scale=5.5, width=0.05)
    B = body()
    B.col = iron
    p = lambda x, y: S(x, 0, y)  # noqa: E731
    arc = [p(0.52 + 0.3 * math.cos(a), 0.62 + 0.3 * math.sin(a) * 1.05) for a in [math.radians(112 - i * 24) for i in range(11)]]
    pts = [p(-0.12, 0.92), p(0.12, 0.95)] + arc
    rs = [0.05, 0.056] + [0.06 + 0.012 * math.sin(i / 10 * math.pi) - 0.034 * (i / 10) ** 2 for i in range(11)]
    B.path('b', pts, rs, k=0.012)
    tip = arc[-1]
    d = (arc[-1] - arc[-2]).normalized()
    B.cone('b', tip, tip + d * 0.17, 0.034, 0.002, k=0.006, col=edge)
    B.cone('b', tip + d * 0.02, tip - d * 0.03 + S(0.1, 0, -0.035), 0.025, 0.003, k=0.008, col=edge)       # 미늘
    for i in (2, 4, 6):      # 등에 돋은 이
        o = (arc[i] - p(0.52, 0.62)).normalized()
        B.cone('b', arc[i] + o * 0.03, arc[i] + o * 0.135 + (arc[i] - arc[i - 1]).normalized() * -0.03, 0.03, 0.003, k=0.012, col=edge)
    for x in (-0.06, 0.02, 0.1):
        B.cone('b', p(x - 0.014, 0.93), p(x + 0.014, 0.932), 0.073, 0.073, k=0.004, col=mul(iron, 1.3))

    def rust(v, n, c):       # 안쪽 날은 갈려 번뜩이고 끝은 피로 검붉다
        r = v @ np.array(RT, np.float32)
        z = v[:, 2]
        q = np.hypot(r - 0.52, (z - 0.62) / 1.05)
        k = np.clip((0.285 - q) / 0.03, 0, 1)[:, None] * (z < 0.86)[:, None]
        c = c * (1 - k * 0.7) + np.array(K.rgb(edge)) * k * 0.7
        if not rift:
            t = np.clip((0.62 - z) / 0.2, 0, 1) * np.clip(0.6 + 0.6 * np.sin(r * 40 + z * 23), 0, 1)
            c = c * (1 - 0.8 * t)[:, None] + np.array([0.09, 0.006, 0.004]) * (0.8 * t)[:, None]
        return c
    B.build('hook', cell=0.0078, mat=mat, ao=(0.016, 1.0), ridge=(0.012, 1.8), shade=rust)
    link = solid('linkiron', mul(iron, 1.5), rough=0.4, noise_scale=20)
    if rift:
        link = P_.cracks(K.flesh_mat('linkrift', noise=13, mix=0.5, bump=0.6, rough=0.4, spec=0.65), (0.34, 0.07, 1.0), strength=0.5, scale=9, width=0.05)
    torus(p(-0.19, 0.915), FR, S(1, 0, 0.05), 0.066, 0.02, link, 1.1)
    x, z = -0.31, 0.91
    a = 0.0
    for i in range(16 if t_chain else 0):      # 늘어지며 흔들리는 사슬
        a = 0.03 + 0.32 * math.sin(i * 0.52 + 0.6) * min(1, i / 5) * 0.7 - 0.018 * i * 0.2
        u = S(-math.cos(a), 0, -math.sin(a) * 0.9)
        x, z = x - 0.057 * math.cos(a), z - 0.057 * math.sin(a)
        ax = FR if i % 2 else u.cross(FR)
        torus(S(x, 0, z), (ax + FR * 0.25 * (i % 2 == 0) + V((0, 0, 0.2))).normalized() if i % 2 == 0 else ax, u, 0.05, 0.0165, link)
        x, z = x - 0.057 * math.cos(a), z - 0.057 * math.sin(a)

# ───────────── 타락의 왕: 불길이 남는 베기 ─────────────
def slash(st):
    P = KING
    rnd = random.Random(12)
    fire = B5.fire_mat()
    a0, a1 = {'start': (150, 60), 'full': (165, -28), 'fade': (120, -40)}[st]
    R = 1.05
    c = S(-0.1, 0, 0.35)
    q = lambda a, r: c + S(r * math.cos(a), 0.0, r * math.sin(a) * 0.82)  # noqa: E731
    n, vs, fs, cs = 60, [], [], []
    hot, lava, deep = np.array([1.0, 0.62, 0.2]), np.array(K.rgb(P['lava'])), np.array(K.rgb(P['deep']))
    for i in range(n + 1):
        t = i / n
        a = math.radians(a0 + (a1 - a0) * t)
        w = 0.36 * math.sin(math.pi * t ** 0.75) ** 0.8 * (0.35 if st == 'fade' else 1)
        for j in range(5):
            u = j / 4
            vs.append(q(a, R - w * (1 - u)) + FR * 0.05 * math.sin(math.pi * u))
            cs.append(deep * (1 - u) * 0.25 + lava * u * (1 - u) * 1.4 + hot * u ** 4)
    fs = [(i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5) for i in range(n) for j in range(4)]
    if st != 'fade':
        o = NM.mesh('arc', vs, fs, P_.flames('glowarc', 1.1))
        B5.paint(o, np.array([tuple(v) for v in vs], np.float32), np.array(cs, np.float32))
    N = {'start': 26, 'full': 58, 'fade': 30}[st]
    for i in range(N):       # 칼이 지나간 자리에서 뒤로 끌리는 불꽃 혀
        t = (i + rnd.random()) / N
        a = math.radians(a0 + (a1 - a0) * t)
        k = math.sin(math.pi * min(1, t * 0.92 + 0.04)) ** 0.7
        back = q(a + 0.1, R) - q(a, R)
        out = (q(a, R) - c).normalized()
        L = rnd.uniform(0.35, 0.85) * k * (0.6 if st == 'fade' else 1)
        flame(fire, P, q(a, R - rnd.uniform(-0.02, 0.2) * k), back.normalized() * 1.0 + out * rnd.uniform(-0.45, 0.4) + V((0, 0, 0.25)), max(0.05, L), 0.55 if st != 'fade' else 0.7, i * 1.7, rnd.uniform(0, 3))
    pts = [q(math.radians(rnd.uniform(min(a0, a1), max(a0, a1))), R + rnd.gauss(0.0, 0.13)) for _ in range(70)]
    sparks('glowspark', pts, (1.0, 0.27, 0.04), 1.0, [rnd.uniform(0.004, 0.013) for _ in pts])


def veil_mat():
    """Fade 값만큼만 보이는 얇은 불막"""
    m = P_.flames('glowarc', 1.1)
    nt = m.node_tree
    e, o = [n for n in nt.nodes if n.type == 'EMISSION'][0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    at, tr, mx = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader')
    at.attribute_name = 'Fade'
    nt.links.new(at.outputs['Fac'], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(e.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], o.inputs[0])
    return m


def fan(phi, t):
    """왕의 심판: 땅과 나란히 앞쪽 절반을 쓸어 간 불길. phi = 화면에서 본 방향 (0 오른쪽, 90 아래), t = 0 베기 시작 ~ 1 사그라듦"""
    P = KING
    rnd = random.Random(12)
    fire = B5.fire_mat()
    go = 0.42                    # 칼이 다 지나가는 때
    half = 95
    at = lambda u, r: S(r * math.cos(math.radians(phi + half - 2 * half * u)), r * math.sin(math.radians(phi + half - 2 * half * u)), 0)  # noqa: E731
    age = lambda u: (t - u * go) / (1 - go)      # noqa: E731  그 자리를 칼이 지난 뒤 흐른 때 (0~1)
    z0 = 0.2
    hot, lava, deep = np.array([1.0, 0.62, 0.2]), np.array(K.rgb(P['lava'])), np.array(K.rgb(P['deep']))
    n, m, vs, cs, fs, fade = 200, 16, [], [], [], []
    grain = [0.45 + 0.55 * rnd.random() for _ in range(m + 1)]
    tip = min(1.0, t / go)       # 칼끝이 와 있는 자리
    for i in range(n + 1):       # 칼날이 그은 자국: 결이 있고 안쪽·뒤쪽으로 사라지는 얇은 불막
        u = i / n
        a = age(u)
        lead = max(0.0, min(1.0, (tip - u) / 0.22)) if tip < 1 else min(1.0, (1 - u) / 0.12)
        w = 0.42 * min(1.0, u / 0.12) ** 0.6 * lead ** 0.55 + 0.0005
        for j in range(m + 1):
            v = j / m
            vs.append(at(u, 1.0 - w * (1 - v)) + V((0, 0, z0 + 0.05 * math.sin(math.pi * v))))
            cs.append(deep * 0.8 * (1 - v) + lava * v * (1.1 - 0.5 * v) + hot * 0.6 * v ** 8)
            wave = 0.7 + 0.3 * math.sin(u * 46 + j * 2.1) * math.sin(u * 17 - j * 1.3)
            fade.append(max(0.0, min(1.0, (1.7 * v ** 1.2 * grain[j] * wave + 0.9 * v ** 8) * min(1.0, lead * 1.5) * (max(0.0, 1 - max(0.0, a) * 1.9) ** 1.1))) if a >= 0 else 0.0)
    q = m + 1
    fs = [(i * q + j, i * q + j + 1, i * q + j + q + 1, i * q + j + q) for i in range(n) for j in range(m) if age((i + 1) / n) >= 0 and max(fade[i * q + j], fade[i * q + j + 1]) > 0.01]
    if fs:
        o = NM.mesh('arc', vs, fs, veil_mat())
        B5.paint(o, np.array([tuple(v) for v in vs], np.float32), np.array(cs, np.float32))
        o.data.attributes.new('Fade', 'FLOAT', 'POINT').data.foreach_set('value', fade)
    N = 120
    for i in range(N):       # 지나간 자리에 남아 타오르다 하나둘 꺼지는 불꽃 혀
        u, r, L, tw, ln = (i + rnd.random()) / N, 1 - 0.3 * rnd.random() ** 1.6, rnd.uniform(0.22, 0.62), rnd.uniform(0, 3), rnd.uniform(-0.3, 0.3)
        life, fat = rnd.uniform(0.45, 1.05), rnd.uniform(0.55, 0.8)
        a = age(u)
        if a < 0:
            continue
        k = min(1.0, 0.35 + a * 4) * max(0.0, 1 - a / life) ** 0.6 * min(1.0, 0.35 + 4 * u) * min(1.0, 0.35 + 4 * (1 - u))
        if L * k < 0.07:
            continue
        back = (at(u - 0.02, r) - at(u, r)).normalized()
        out = at(u, 1).normalized()
        lift = 0.35 + 1.3 * min(1, a * 1.6)
        flame(fire, P, at(u, r) + V((0, 0, z0 * max(0.0, 1 - a * 2.2))), back * (1 - 0.7 * min(1, a * 1.5)) + out * ln + V((0, 0, lift)), L * k, fat * (1 + 0.5 * a), i * 1.7 + t * 9, tw)
    pts, rs = [], []
    for i in range(80):
        u, r, z = rnd.random(), 1 + rnd.gauss(0, 0.1), rnd.uniform(0.1, 0.7)
        q = rnd.uniform(0.005, 0.013)
        a = age(u)
        if 0 <= a < 0.9:
            pts.append(at(u, r) + V((0, 0, z0 + z * a)))
            rs.append(q * (1 - a))
    if pts:
        sparks('glowspark', pts, (1.0, 0.27, 0.04), 1.0, rs)


# ───────────── 서리 여왕 ─────────────
def ice_kit():
    P = FROST
    B4.SEED.seed(31)
    m = B4.ice_mat('icefx')
    bs = m.node_tree.nodes['Principled BSDF']
    bs.inputs['Roughness'].default_value = 0.12
    bs.inputs['Emission Color'].default_value, bs.inputs['Emission Strength'].default_value = (0.06, 0.2, 0.6, 1), 0.1
    for n in m.node_tree.nodes:
        if n.type == 'BUMP':
            n.inputs['Strength'].default_value = 0.15
    return (m, (0.02, 0.055, 0.15), (0.1, 0.21, 0.42), (0.7, 0.86, 1.0))


def rime(B, spots, col=(0.5, 0.62, 0.8)):
    """밑동에 쌓인 서리 눈"""
    for c, r, h in spots:
        B.ell('b', c, (r, r * 0.9, h), k=0.05, col=col)
    B.build('rime', cell=0.0125, mat=K.flesh_mat('rimemat', noise=24, mix=0.25, bump=0.8, rough=0.9, spec=0.2), ao=(0.04, 0.8), ridge=(0.03, 0.4))


def cluster(ice, at, h, rnd, lean=(0, 0), n=7, fat=1.0):
    """칼날처럼 솟은 얼음 한 무더기: 가운데가 높고 둘레로 갈수록 벌어진다"""
    at, lean = V(at), V((*lean, 0))
    for i in range(n):
        a = i / max(1, n - 1) * W2 + rnd.uniform(-0.3, 0.3)
        r = 0 if i == 0 else rnd.uniform(0.07, 0.17) * fat
        k = 1 if i == 0 else rnd.uniform(0.38, 0.78)
        d = V((math.cos(a) * r * 1.9, math.sin(a) * r * 1.9, 0)) + lean * k + V((rnd.gauss(0, 0.02), rnd.gauss(0, 0.02), 0))
        b = at + V((math.cos(a) * r, math.sin(a) * r, -0.05))
        B4.shard(b, b + d + V((0, 0, h * k)), (0.105 if i == 0 else 0.075) * fat * rnd.uniform(0.85, 1.15), ice, n=rnd.choice([5, 6]), mid=0.3)
    for i in range(6):       # 밑동의 잔 조각
        a = rnd.uniform(0, W2)
        b = at + V((math.cos(a) * 0.17 * fat, math.sin(a) * 0.17 * fat, -0.02))
        B4.shard(b, b + V((math.cos(a) * 0.12, math.sin(a) * 0.12, rnd.uniform(0.08, 0.2))), 0.03, ice, n=4)


def ice(st, t=None):
    P = FROST
    rnd = random.Random(3)
    k = ice_kit()
    B = body()
    if st == 'wall':         # 감옥 벽 하나하나: 네 가지 생김새
        for i, (h, n, f) in enumerate(((1.25, 8, 1.0), (1.05, 6, 1.15), (1.4, 7, 0.85), (0.8, 9, 1.05))):
            at = S(-1.2 + i * 0.8, 0, 0)
            cluster(k, at, h, rnd, n=n, fat=f, lean=(rnd.uniform(-0.1, 0.1), rnd.uniform(-0.1, 0.1)))
            rime(B, [(at + V((0.2 * math.cos(a), 0.2 * math.sin(a), 0)), rnd.uniform(0.07, 0.12), rnd.uniform(0.03, 0.06)) for a in [j / 9 * W2 for j in range(9)]])
    elif st == 'prison':     # 빙 둘러 안으로 기울며 갇힌다
        m = 11
        for i in range(m):
            a = i / m * W2 + 0.15
            front = V((math.cos(a), math.sin(a), 0)).dot(FR)
            h = (1.0 - 0.45 * max(0, front)) * rnd.uniform(0.85, 1.2)
            at = V((0.92 * math.cos(a), 0.92 * math.sin(a), 0))
            cluster(k, at, h, rnd, lean=(-0.26 * math.cos(a), -0.26 * math.sin(a)), n=6, fat=rnd.uniform(0.85, 1.1))
        rime(B, [(V((r * math.cos(a), r * math.sin(a), 0)), rnd.uniform(0.09, 0.17), rnd.uniform(0.02, 0.05)) for a, r in [(j / 34 * W2, rnd.uniform(0.75, 1.12)) for j in range(34)]])
    elif st == 'lean':       # 감옥 벽 한 칸: 가운데를 향해 기운다 (t = 화면 각도)
        rnd = random.Random(40 + int(t))
        d = RT * math.cos(math.radians(t)) + FR * math.sin(math.radians(t))
        cluster(k, (0, 0, 0), rnd.uniform(1.15, 1.4), rnd, lean=(-0.3 * d.x, -0.3 * d.y), n=8, fat=1.05)
        rime(B, [(V((0.22 * math.cos(a), 0.22 * math.sin(a), 0)), rnd.uniform(0.07, 0.13), rnd.uniform(0.03, 0.06)) for a in [j / 10 * W2 for j in range(10)]])
    elif st == 'spike':      # 땅에서 돋는 서리 칼날 한 줌
        rnd = random.Random(60 + int(t))
        cluster(k, (0, 0, 0), (0.75, 0.6, 0.85, 0.5)[int(t)], rnd, n=(6, 5, 5, 7)[int(t)], fat=(0.75, 0.8, 0.65, 0.8)[int(t)], lean=((0.12, 0), (0, 0.1), (-0.08, 0.06), (0, 0))[int(t)])
        rime(B, [(V((0.15 * math.cos(a), 0.15 * math.sin(a), 0)), rnd.uniform(0.05, 0.09), rnd.uniform(0.02, 0.035)) for a in [j / 7 * W2 for j in range(7)]])
    elif st == 'mist':       # 숨결 한 뭉치 (가장자리로 갈수록 사라짐)
        rnd = random.Random(80 + int(t))
        mist = B5.fire_mat()
        [n for n in mist.node_tree.nodes if n.type == 'EMISSION'][0].inputs['Strength'].default_value = 0.75
        [n for n in mist.node_tree.nodes if n.type == 'MATH'][0].inputs[2].default_value = 0.2
        for i in range(26):
            r = abs(rnd.gauss(0, 0.5))
            at = S(rnd.gauss(0, 0.42), 0, 0.55 + rnd.gauss(0, 0.15))
            puff(mist, at, rnd.uniform(0.12, 0.3) * (1.1 - 0.5 * min(1, r)), lerp((0.62, 0.82, 1.0), (0.36, 0.55, 0.95), rnd.random()), RT)
    elif st == 'ground':     # 얼어붙는 땅: 꽃잎처럼 번진 얼음판과 낮은 칼날
        t = 1.0 if t is None else t
        g = 1 - (1 - t) ** 2
        sheet(1.15 * max(0.12, g), k, rnd)
        for i in range(26):
            a = i / 26 * W2 + rnd.uniform(-0.1, 0.1)
            r = rnd.choice([0.55, 0.8, 1.0, 1.12]) * rnd.uniform(0.92, 1.05)
            b = V((r * math.cos(a), r * math.sin(a), -0.02))
            h = rnd.uniform(0.14, 0.5) * (0.6 + 0.4 * r)
            q = max(0.0, min(1.0, (g * 1.25 - r * 0.9) / 0.22))      # 얼음이 닿은 자리부터 돋는다
            if q < 0.05:
                rnd.random(), rnd.random(), rnd.random()
                continue
            h *= q
            B4.shard(b, b + V((math.cos(a) * h * 0.55, math.sin(a) * h * 0.55, h)), rnd.uniform(0.035, 0.075), k, n=5)
            if i % 2:
                a += 0.09
                b = V((r * math.cos(a), r * math.sin(a), -0.02))
                B4.shard(b, b + V((math.cos(a) * h * 0.4, math.sin(a) * h * 0.4, h * 0.5)), 0.03, k, n=4)
    else:                    # 숨결: 입김이 뻗은 부채꼴을 따라 서리 칼날이 돋는다
        mist = B5.fire_mat()
        [n for n in mist.node_tree.nodes if n.type == 'EMISSION'][0].inputs['Strength'].default_value = 0.7
        [n for n in mist.node_tree.nodes if n.type == 'MATH'][0].inputs[2].default_value = 0.13
        org = S(-1.35, 0.35, 0.0)
        for i in range(110):
            a, t = math.radians(rnd.uniform(-19, 19)), 0.86 * rnd.random() ** 0.8
            d = RT * math.cos(a) + FR * math.sin(a) * 1.0
            at = org + d * (0.2 + 2.2 * t) + V((0, 0, 0.62 - 0.42 * t + rnd.gauss(0, 0.05 + 0.08 * t)))
            puff(mist, at, (0.06 + 0.17 * t) * rnd.uniform(0.7, 1.3), lerp((0.62, 0.82, 1.0), (0.34, 0.52, 0.95), t), d)
        for i in range(44):
            a, t = math.radians(rnd.uniform(-23, 23)), rnd.uniform(0.15, 0.95)
            d = RT * math.cos(a) + FR * math.sin(a)
            b = org + d * (0.35 + 2.2 * t) + V((0, 0, -0.02))
            h = rnd.uniform(0.12, 0.42) * (0.45 + 0.75 * t)
            B4.shard(b, b + d * h * 0.5 + V((0, 0, h)), rnd.uniform(0.03, 0.065) * (0.6 + 0.6 * t), k, n=5)
        rime(B, [(org + (RT * math.cos(a) + FR * math.sin(a)) * r, rnd.uniform(0.05, 0.11), rnd.uniform(0.008, 0.018)) for a, r in [(math.radians(rnd.uniform(-22, 22)), 0.5 + 2.0 * rnd.random() ** 0.7) for _ in range(60)]])


def sheet(R, ice, rnd):
    """땅에 번진 얼음판: 가장자리가 삐죽삐죽"""
    n, m, vs, fs, cs = 120, 12, [], [], []
    deep, tip = np.array(K.rgb(ice[1])), np.array(K.rgb(ice[3]))
    jag = [R * (0.86 + 0.14 * abs(math.sin(i / n * W2 * 6.5 + 0.7)) + 0.07 * rnd.uniform(-1, 1)) for i in range(n)]
    for j in range(m + 1):
        t = j / m
        for i in range(n):
            a = i / n * W2
            r = jag[i] * t
            ray = 0.5 + 0.5 * math.sin(a * 13 + math.sin(t * 7) * 1.2)
            vs.append((r * math.cos(a), r * math.sin(a), 0.022 * (1 - t ** 6) + 0.012 * ray * t))
            cs.append(deep * (1.3 - 0.4 * t) * (0.7 + 0.8 * ray * t) + tip * (0.55 * max(0, t - 0.72) / 0.28 + 0.1 * ray * t))
    for j in range(m):
        for i in range(n):
            fs.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    o = NM.mesh('sheet', vs, fs, ice[0], smooth=False)
    B4.paint(o, np.array(vs, np.float32), np.clip(np.array(cs, np.float32), 0, 1))


# ───────────── 숲의 타락자: 뿌리 ─────────────
def roots(st, t=None):
    P = TREE
    rnd = random.Random(21)
    wood = K.flesh_mat('bark', noise=8, mix=0.6, bump=1.5, rough=0.9, spec=0.12)
    B = body()
    k = {'crack': 0.42, 'full': 1.0, 'line': 0.8}[st] if t is None else max(0.1, 1 - (1 - t) ** 1.7)
    fly = 0.5 if t is None else math.sin(math.pi * min(1, t)) + 0.04        # 튀어 오른 흙
    earth = K.flesh_mat('earth', noise=16, mix=0.5, bump=1.2, rough=1.0, spec=0.05)

    def strand(at, h, lean, w, turn, sd):
        """비틀리며 솟아 끝이 앞으로 꺾이는 뿌리 한 줄기, 가시와 잔뿌리"""
        at, lean = V(at), V(lean)
        side = lean.cross(V((0, 0, 1))).normalized()
        pts, rs = [], []
        for i in range(9):
            t = i / 8
            pts.append(at + V((0, 0, -0.1 + (h + 0.1) * math.sin(t * 2.25))) + lean * (t ** 1.7) * h * 0.8 + side * math.sin(t * 5 + turn) * 0.09 * h * (1 - 0.4 * t))
            rs.append(w * (1 - t) ** 0.75 + 0.004)
        B.path('b', pts, rs, k=0.03, col=mul(P['bark'], rnd.uniform(0.85, 1.2)))
        for q in (0.35, 2.3, 4.2):      # 겉을 감고 오르는 가는 뿌리
            wind = [p + V((math.cos(q + i * 0.9), math.sin(q + i * 0.9), 0)) * r * 0.85 for i, (p, r) in enumerate(zip(pts, rs))]
            B.path('b', wind[:8], [r * 0.34 for r in rs[:8]], k=0.014, col=mul(P['light'], rnd.uniform(0.6, 0.95)))
        for i in range(2, 8):
            a = turn + i * 2.1
            d = (V((math.cos(a), math.sin(a), 0.35))).normalized()
            B.cone('b', pts[i] + d * rs[i] * 0.7, pts[i] + d * (rs[i] + 0.075 * h), 0.018 * h + 0.004, 0.001, k=0.01, col=P['light'])
        return pts

    def ring(at, r, n, up=0.09):
        """들려 갈라진 흙"""
        for i in range(n):
            a = i / n * W2 + rnd.uniform(-0.2, 0.2)
            q = r * rnd.uniform(0.75, 1.25)
            B.ell('b', V(at) + V((q * math.cos(a), q * math.sin(a), 0.01)), (rnd.uniform(0.06, 0.13), rnd.uniform(0.05, 0.1), rnd.uniform(0.04, up)), rot=(rnd.uniform(-25, 25), -30 * math.cos(a), math.degrees(a)), k=0.02, col=mul((0.085, 0.062, 0.042), rnd.uniform(0.7, 1.35)))
    spots = [(0, 0)] if st != 'line' else [(-1.25, 0.45, 0.62), (-0.62, 0.2, 0.75), (0.05, -0.05, 0.88), (0.75, -0.3, 1.0)]
    grown = []
    if st == 'line':
        for x, y, q in spots:
            for j in range(3):
                a = j / 3 * W2 + x * 3
                grown.append((S(x, y, 0) + V((0.09 * math.cos(a), 0.09 * math.sin(a), 0)), q * rnd.uniform(0.6, 0.95), RT * 0.8 + V((math.cos(a), math.sin(a), 0)) * 0.55, 0.055 * q + 0.02, a, j))
    else:
        n, fat = (9, 1.0) if t is None else (6, 1.65)      # 게임에서는 작게 보이니 굵고 적게 (가늘면 뼈 손가락 같음)
        for j in range(n):
            a = j / n * W2 + 0.3 + rnd.uniform(-0.2, 0.2)
            q = rnd.uniform(0.1, 0.36)
            grown.append(((q * math.cos(a), q * math.sin(a), 0), k * rnd.uniform(0.6, 1.0) * (1.25 if j in (2, n - 3) else 1), (math.cos(a + 0.5) * rnd.uniform(0.7, 1.25), math.sin(a + 0.5) * rnd.uniform(0.7, 1.25), 0), rnd.uniform(0.05, 0.078) * fat * (0.25 + 0.75 * k), a * 2, j))
    for g in grown:
        strand(*g)
    B.build('roots', cell=0.0108, mat=wood, ao=(0.03, 1.0), ridge=(0.022, 1.0), shade=B1.bark(9, 0.35))
    for s in spots:
        c = S(s[0], s[1], 0) if len(s) == 3 else V((0, 0, 0))
        q = s[2] if len(s) == 3 else 1.0
        g = 1.0 if t is None else 0.4 + 0.6 * min(1, t * 2.2)
        ring(c, 0.2 * q * g, 8, 0.12 * g)
        ring(c, 0.36 * q * g, 11, 0.1 * g)
        for _ in range(16 if k > 0.5 or t is not None else 8):       # 튀어 오른 흙덩이
            a = rnd.uniform(0, W2)
            r = rnd.uniform(0.3, 0.62) * q
            z = rnd.uniform(0.0, 0.84) * q * fly
            B.ell('b', c + V((r * math.cos(a), r * math.sin(a), z)), (rnd.uniform(0.012, 0.034),) * 3, k=0.004, col=mul((0.085, 0.062, 0.042), rnd.uniform(0.7, 1.4)))
    B.build('earth', cell=0.0112, mat=earth, ao=(0.03, 1.0), ridge=(0.02, 0.8))


# ───────────── 늪의 여왕: 죽은 손 ─────────────
def hands(st, t=None):
    P = SWAMP
    rnd = random.Random(9)
    dead = lerp(P['dead'], P['weed'], 0.35)
    skin = K.flesh_mat('deadskin', noise=11, mix=0.55, bump=0.9, rough=0.45, spec=0.4)
    nail = solid('nail', P['nail'])
    if t is None:
        curl, rise = {'rise': (0.9, 0.12), 'reach': (0.15, 1.0), 'grab': (1.15, 0.86)}[st]
        spr, wet = 0.42 if st == 'reach' else 0.2, 1.0
    else:                    # 솟으며 손을 펴고, 뻗었다가, 움켜쥐며 내려앉는다
        a, b = ease(t, 0, 0.5), ease(t, 0.62, 1)
        curl, rise, spr, wet = 1.0 - 0.85 * ease(t, 0.12, 0.55) + 1.0 * b, -0.9 + 1.9 * a - 0.14 * b, 0.2 + 0.22 * ease(t, 0.2, 0.55) - 0.22 * b, 0.45 + 0.55 * min(1, t * 2.5)
    one = st == 'one'
    for i, (x, f, s, tx, ty, rz, sd) in enumerate(((0, 0, 2.9, 5, -6, 40, 'L'),) if one else ((0, 0, 3.1, 4, -8, 60, 'L'), (0.46, 0.18, 2.3, 24, 12, -20, 'R'), (-0.44, 0.1, 2.5, -20, -16, 110, 'L'), (0.2, -0.42, 2.0, 12, -20, 200, 'R'), (-0.16, 0.5, 2.1, -14, 20, 30, 'L'))):
        b0 = fresh()
        B = K.Body(K.human_rest())
        a, b = B.rest['farm' + sd]
        w, t = B.rest['hand' + sd]
        B.col = dead
        B.cone('farm' + sd, a.lerp(b, 0.2), b, 0.042, 0.021, k=0.02)
        for q in (1, -1):    # 팔뚝의 두 뼈와 힘줄
            B.cone('farm' + sd, a.lerp(b, 0.25) + V((0.018 * q, 0, 0)), b + V((0.009 * q, 0, 0)), 0.024, 0.014, k=0.014, col=mul(dead, 1.15))
        for _ in range(3):   # 감긴 물풀
            q = rnd.uniform(0.35, 0.9)
            c, h = a.lerp(b, q), rnd.uniform(0, W2)
            ring = [c + V((0.036 * math.cos(h + j), 0.036 * math.sin(h + j), 0.012 * j - 0.03)) for j in range(6)]
            B.path('farm' + sd, ring, [0.0075] * 6, k=0.006, col=P['weed'])
        B.build('arm', cell=0.0065, mat=skin, ao=(0.016, 1.0), ridge=(0.012, 0.9))
        K.hand(B, sd, dead, skin, nail, size=1.15, claw=0.04, curl=curl * rnd.uniform(0.8, 1.2), spread=spr, cell=0.0055 if t is None else 0.0065)
        ax = (w - a).normalized()
        up = ax.rotation_difference(V((0, 0, 1))).to_matrix().to_4x4()
        move(b0, Matrix.Translation(S(x, f, -0.1 - (1 - rise) * 0.2 * s)) @ Matrix.Rotation(math.radians(tx), 4, 'Y') @ Matrix.Rotation(math.radians(ty), 4, 'X') @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Scale(s, 4) @ up @ Matrix.Translation(-a.lerp(b, 0.2)))
    B = body()
    mud = K.flesh_mat('mudfx', noise=9, mix=0.4, bump=0.6, rough=0.12 if t is None else 0.32, spec=0.7 if t is None else 0.4)
    m0 = mul(lerp(P['mud'], P['weed'], 0.25), 0.55 if t is None else 0.24)
    for i in range(34):
        a = i / 34 * W2
        r = rnd.uniform(0.1, 0.66) * wet * (0.42 if one else 1)
        B.ell('b', (r * math.cos(a), r * math.sin(a), -0.02), (rnd.uniform(0.14, 0.26) * (0.6 if one else 1), rnd.uniform(0.12, 0.22) * (0.6 if one else 1), rnd.uniform(0.03, 0.06)), rot=(0, 0, rnd.uniform(0, 180)), k=0.08, col=mul(m0, rnd.uniform(0.8, 1.2)))
    for i in range(12):      # 부글거리는 거품
        a, r = rnd.uniform(0, W2), rnd.uniform(0.2, 0.72) * wet * (0.42 if one else 1)
        B.ell('b', (r * math.cos(a), r * math.sin(a), 0.02), (rnd.uniform(0.02, 0.045),) * 3, k=0.012, col=mul(m0, 1.3))
    B.build('mud', cell=0.0125, mat=mud, ao=(0.04, 0.7), ridge=(0.03, 0.5))


# ───────────── 숲의 타락자: 썩은 열매·다리를 감는 덩굴 ─────────────
ROT = D(skin=(0.105, 0.036, 0.04), mold=(0.13, 0.13, 0.08), goo=(0.12, 0.135, 0.035), glow=(0.34, 0.34, 0.05), flesh=(0.22, 0.085, 0.045))


def fruit(st, t, shell=True):
    """sit: 떨어져 눌린 썩은 열매가 부풀며 껍질이 갈라진다 / pop: 터져서 껍질과 독즙이 튄다"""
    P = ROT
    rnd = random.Random(5)
    B = body()
    if st == 'sit':
        r = 0.25 + 0.1 * t
        mat = P_.cracks(K.flesh_mat('rotskin', noise=7, mix=0.55, bump=1.1, rough=0.45, spec=0.4), P['glow'], strength=0.04 + 0.75 * t * t, scale=3.4, width=0.025 + 0.035 * t)
        B.ell('b', (0, 0, r * 0.8), (r * (1.12 - 0.06 * t), r * (1.05 - 0.02 * t), r * (0.86 + 0.12 * t)), col=P['skin'])
        for i in range(6):       # 울퉁불퉁한 골
            a = i / 6 * W2 + 0.3
            B.ell('b', (r * 0.5 * math.cos(a), r * 0.5 * math.sin(a), r * (0.72 + 0.1 * math.sin(i * 2.2))), (r * 0.6, r * 0.46, r * 0.68), rot=(0, 0, math.degrees(a)), k=0.05, col=mul(P['skin'], rnd.uniform(0.75, 1.35)))
        for i in range(9):       # 곰팡이와 물집
            a, z = rnd.uniform(0, W2), rnd.uniform(0.2, 0.95)
            q = math.sqrt(max(0.05, 1 - (z * 2 - 1) ** 2))
            B.ell('b', (r * 1.02 * q * math.cos(a), r * 1.02 * q * math.sin(a), r * (0.06 + z * 1.5)), (r * rnd.uniform(0.12, 0.24) * (0.8 + 0.5 * t),) * 3, k=0.03, col=mul(P['mold'], rnd.uniform(0.8, 1.3)))
        top = V((0.03, 0.0, r * 1.66))
        B.ell('b', top, (r * 0.34, r * 0.34, r * 0.16), k=0.03, op='-')
        B.path('b', [top - V((0, 0, 0.06)), top + V((0.01, 0.0, 0.05)), top + V((0.05, -0.03, 0.11)), top + V((0.12, -0.05, 0.13))], [0.03, 0.022, 0.018, 0.022], k=0.02, col=TREE['bark'])
        for a in (0.5, 2.4, 4.3):        # 시든 꽃받침
            d = V((math.cos(a), math.sin(a), 0))
            B.path('b', [top, top + d * r * 0.4 + V((0, 0, 0.02)), top + d * r * 0.72 - V((0, 0, 0.05))], [0.03, 0.028, 0.008], k=0.012, col=mul(TREE['moss'], 0.8))
        B.build('fruit', cell=0.0095, mat=mat, ao=(0.03, 1.0), ridge=(0.022, 0.8))
        J = body()
        for i in range(11):      # 밑에 배어 나온 즙
            a = i / 11 * W2
            q = r * rnd.uniform(0.6, 1.0) * (0.9 + 0.3 * t)
            J.ell('b', (q * math.cos(a), q * math.sin(a), 0), (0.13, 0.1, 0.02), rot=(0, 0, math.degrees(a)), k=0.07, col=mul(P['goo'], 0.5))
        J.build('juice', cell=0.0105, mat=K.flesh_mat('juice', noise=9, mix=0.4, bump=0.4, rough=0.15, spec=0.6), ao=(0.03, 0.6), ridge=(0.03, 0.4))
        return
    up = math.sin(math.pi * min(1, 0.12 + t * 0.95))
    goo = style.material('goo', P['goo'], rough=0.14, noise_scale=12, noise_mix=0.5, dark=0.5, bump=0.4)
    B.col = P['goo']
    R = 0.3 + 0.5 * ease(t, 0, 0.5)
    for i in range(15):          # 퍼지는 독즙
        a = i / 15 * W2 + rnd.uniform(-0.15, 0.15)
        q = R * rnd.uniform(0.35, 1.05)
        B.ell('b', (q * math.cos(a), q * math.sin(a), 0), (0.15, 0.11, 0.035 * (1.2 - t * 0.7)), rot=(0, 0, math.degrees(a)), k=0.06)
    if up > 0.05:
        s = 0.12 + 0.4 * ease(t, 0, 0.8)
        for i in range(26):      # 낮게 벌어지는 막
            a = i / 26 * W2
            d = V((math.cos(a), math.sin(a), 0))
            h = (0.2 + 0.09 * math.sin(a * 5 + 1) + 0.05 * math.sin(a * 9)) * up
            B.path('b', [d * s, d * (s + 0.05) + V((0, 0, h * 0.5)), d * (s + 0.14 + 0.1 * t) + V((0, 0, h))], [0.06 * (1 - 0.6 * t), 0.042 * (1 - 0.6 * t), 0.02 * (1 - 0.6 * t)], k=0.05, col=mul(P['goo'], rnd.uniform(0.8, 1.3)))
        for i in range(9):       # 막 끝에서 휘어 떨어지는 굵고 가는 줄기
            a = i / 9 * W2 + rnd.uniform(-0.3, 0.3)
            d = V((math.cos(a), math.sin(a), 0))
            h, L = rnd.uniform(0.3, 0.62) * up, rnd.uniform(0.16, 0.38) * (0.5 + t)
            w = rnd.uniform(0.7, 1.3) * (1 - 0.55 * t)
            B.path('b', [d * (s + 0.05) + V((0, 0, h * 0.35)), d * (s + 0.08 + L * 0.4) + V((0, 0, h * 0.85)), d * (s + 0.1 + L * 0.8) + V((0, 0, h)), d * (s + 0.1 + L * 1.15) + V((0, 0, h * 0.86))], [0.05 * w, 0.026 * w, 0.02 * w, 0.034 * w], k=0.035, col=mul(P['goo'], rnd.uniform(0.9, 1.5)))
    B.build('splash', cell=0.0105, mat=goo, ao=(0.03, 0.8), ridge=(0.03, 0.9))
    for i in range(26):          # 튀는 방울
        a, v = rnd.uniform(0, W2), rnd.uniform(0.4, 1.0)
        C.ball(V((math.cos(a) * v * (0.2 + 0.75 * t), math.sin(a) * v * (0.2 + 0.75 * t), 0.15 + rnd.uniform(0.3, 1.0) * up)), rnd.uniform(0.014, 0.038) * (1.1 - 0.6 * t), goo, sub=1)
    if not shell:                # 솥이 뱉은 독은 껍질이 없다
        return
    mat = K.flesh_mat('rotskin', noise=7, mix=0.55, bump=1.1, rough=0.45, spec=0.4)
    S_ = body()
    for i in range(8):           # 날아가는 껍질 조각
        a = i / 8 * W2 + 0.2
        v = rnd.uniform(0.55, 0.95)
        c = V((math.cos(a) * (0.2 + 0.62 * t) * v, math.sin(a) * (0.2 + 0.62 * t) * v, 0.08 + rnd.uniform(0.35, 0.8) * up))
        q = rnd.uniform(0.07, 0.12)
        S_.ell('b', c, (q, q * 0.8, q * 0.32), rot=(rnd.uniform(-70, 70) + t * 160, rnd.uniform(-60, 60) + t * 90, math.degrees(a)), k=0.008, col=mul(rnd.choice((P['skin'], P['skin'], P['flesh'])), rnd.uniform(0.8, 1.5)))
    S_.build('shell', cell=0.0095, mat=mat, ao=(0.02, 0.9), ridge=(0.02, 0.9))


def blob(i):
    """솥이 뱉은 독 덩이: 출렁이며 난다"""
    goo = style.material('goo', (0.12, 0.155, 0.035), rough=0.12, noise_scale=14, noise_mix=0.5, dark=0.5, bump=0.5)
    w = i / 3 * W2
    C.ball(V((0, 0, 0.2)), 0.12, goo, scale=(1 + 0.16 * math.sin(w), 1, 1 - 0.16 * math.sin(w)), sub=1)
    for j in range(4):
        a = j * 1.7 + w * 0.3
        C.ball(V((0.11 * math.cos(a), 0.11 * math.sin(a), 0.2 + 0.07 * math.sin(a * 2))), 0.05, goo, sub=1)
    for j, z in enumerate((0.36, 0.44)):
        C.ball(V((0.02 * math.sin(w + j), 0, z)), 0.035 - 0.012 * j, goo, sub=1)


def coil(t):
    """발목부터 허리까지 감아 오르는 가시덩굴. 사람 앞에 얹는 그림이라 앞쪽 절반만 굵다"""
    P = TREE
    rnd = random.Random(12)
    B = body()
    g = 0.18 + 0.82 * t
    for j, (q0, turns, w, hmax) in enumerate(((0.4, 2.1, 0.052, 0.74), (2.7, 1.7, 0.04, 0.6))):
        pts, rs = [], []
        n = 46
        for i in range(n):
            u = i / (n - 1)
            if u > g:
                break
            a = q0 + u * turns * W2 * (1 if j == 0 else -1)
            r = (0.34 - 0.07 * u) * (1.12 - 0.12 * t)
            p = V((math.cos(a) * r, math.sin(a) * r, 0.03 + hmax * u))
            front = max(0.0, min(1.0, 0.5 + p.dot(FR) * 4))      # 뒤로 돌아간 쪽은 사라지듯 가늘게
            pts.append(p)
            rs.append(w * (1 - 0.55 * (u / g) ** 2) * (0.1 + 0.9 * front) + 0.002)
        for i in range(0, len(pts) - 1, 2):
            B.path('b', pts[i:i + 3], rs[i:i + 3], k=0.012, col=mul(P['bark'], rnd.uniform(0.9, 1.5)))
            d = V((pts[i].x, pts[i].y, 0.1)).normalized()
            if rs[i] > 0.02:
                B.cone('b', pts[i] + d * rs[i] * 0.6, pts[i] + d * (rs[i] + 0.085) + V((0, 0, 0.03)), 0.017, 0.001, k=0.008, col=P['light'])
    for i in range(9):           # 발밑에서 뚫고 나온 흙
        a = i / 9 * W2
        B.ell('b', (0.36 * math.cos(a), 0.36 * math.sin(a), 0.0), (rnd.uniform(0.05, 0.1), rnd.uniform(0.05, 0.08), rnd.uniform(0.03, 0.07)), rot=(rnd.uniform(-20, 20), 0, math.degrees(a)), k=0.02, col=mul((0.085, 0.062, 0.042), rnd.uniform(0.8, 1.4)))
    B.build('coil', cell=0.0095, mat=K.flesh_mat('bark', noise=8, mix=0.6, bump=1.5, rough=0.9, spec=0.12), ao=(0.022, 1.0), ridge=(0.018, 1.0))


# ───────────── 썩은 마녀: 끓는 솥 (등에 지고 다니던 그 무쇠솥) ─────────────
def pot(st, t):
    P = D(iron=(0.05, 0.05, 0.052), rust=(0.17, 0.08, 0.04), slime=(0.1, 0.14, 0.03))
    rnd = random.Random(4)
    iron = K.flesh_mat('ironpot', noise=9, mix=0.55, bump=0.8, rough=0.45, spec=0.55)
    goo = style.material('goo', P['slime'], rough=0.12, noise_scale=14, noise_mix=0.5, dark=0.5, bump=0.5)
    R = 0.36
    c = V((0, 0, 0.5))

    def shell(B, half=0):
        B.col = P['iron']
        B.ell('b', c, (R, R, R * 0.94))
        B.ell('b', c + V((0, 0, 0.05)), (R * 0.86, R * 0.86, R * 0.86), k=0.004, op='-')
        for i in range(24):      # 두툼한 테
            a = i / 24 * W2
            B.ell('b', c + V((R * 0.86 * math.cos(a), R * 0.86 * math.sin(a), R * 0.56)), (0.062, 0.042, 0.036), rot=(0, 0, math.degrees(a)), k=0.02, col=mul(P['iron'], 1.5))
        B.ell('b', c + V((0, 0, R * 1.14)), (R * 1.2, R * 1.2, R * 0.5), k=0.004, op='-')
        for i in range(30):      # 녹슨 띠
            a = i / 30 * W2
            B.ell('b', c + V((R * math.cos(a), R * math.sin(a), 0)), (0.016, 0.042, 0.02), rot=(0, 0, math.degrees(a)), k=0.01, col=P['rust'])
        for a in (0.3, 2.4, 4.5):
            d = V((math.cos(a), math.sin(a), 0))
            B.cone('b', c + d * R * 0.55 - V((0, 0, R * 0.72)), c + d * R * 0.86 - V((0, 0, 0.48)), 0.055, 0.034, k=0.02, col=P['iron'])
        if half:                 # 세로로 쪼갠 반쪽
            for z in (0.15, 0.4, 0.65, 0.9):
                B.ell('b', c + RT * (-half * (0.62 + 0.05 * math.sin(z * 9))) + V((0, 0, z - 0.5)), (0.62, 0.62, 0.3), k=0.004, op='-')
    if st == 'boil':
        B = body()
        shell(B)
        B.build('pot', cell=0.0105, mat=iron, ao=(0.04, 1.0), ridge=(0.03, 1.2))
        z0 = R * 0.5
        C.limb(c + V((0, 0, z0 - 0.06)), c + V((0, 0, z0)), R * 0.8, R * 0.8, goo, sub=0, verts=28)
        for i in range(13):      # 부글부글: 저마다 다른 때에 부풀었다 꺼진다
            a, k, ph = rnd.uniform(0, W2), rnd.uniform(0.1, 0.72), rnd.random()
            u = (t + ph) % 1.0
            r = rnd.uniform(0.05, 0.11) * math.sin(math.pi * min(1, u * 1.15)) ** 0.7 if u < 0.87 else 0
            if r > 0.01:
                C.ball(c + V((math.cos(a) * R * k, math.sin(a) * R * k, z0 + r * 0.35)), r, goo, scale=(1, 1, 0.85), sub=1)
        for i in range(4):       # 튀어 오르는 방울
            ph = rnd.random()
            u = (t + ph) % 1.0
            a = rnd.uniform(0, W2)
            C.ball(c + V((math.cos(a) * (0.1 + 0.28 * u), math.sin(a) * (0.1 + 0.28 * u), z0 + 0.42 * math.sin(math.pi * u))), 0.022, goo, sub=1)
        for a, L in ((-1.2, 0.3), (-0.5, 0.16), (-0.85, 0.42), (-2.0, 0.24), (0.5, 0.2)):   # 넘쳐흐른 독
            pts = [c + V((math.cos(a) * rr * R, math.sin(a) * rr * R, z)) for rr, z in ((0.8, z0 + 0.01), (1.0, z0 + 0.045), (1.03, z0 - 0.04), (1.05, z0 - L * 0.55), (1.04 - L * 0.12, z0 - L))]
            C.chain(pts, [0.03, 0.032, 0.026, 0.02, 0.026], goo)
        fire = B5.fire_mat()
        for i in range(15):      # 밑에서 핥는 불
            a = i / 15 * W2
            r = 0.13 + 0.12 * (i % 2)
            flame(fire, KING, (r * math.cos(a), r * math.sin(a), 0.02), (0.4 * math.cos(a), 0.4 * math.sin(a), 1), 0.24 + 0.09 * math.sin(i * 2.1 + t * W2), 0.9, i * 1.7 + math.sin(t * W2) * 0.6, i * 0.8)
        wood = solid('log', (0.07, 0.045, 0.03), noise_scale=18, bump=1.0)
        for a in (0.2, 1.3, 2.3):
            d = V((math.cos(a), math.sin(a), 0)) * 0.42
            C.limb(-d + V((0, 0, 0.05)), d + V((0, 0, 0.07)), 0.05, 0.04, wood, sub=0, verts=9)
        return
    fall = ease(t, 0.05, 0.75)
    for half in (1, -1):         # 둘로 쪼개져 양옆으로 쓰러진다
        b0 = fresh()
        B = body()
        shell(B, half)
        B.build('pot', cell=0.0115, mat=iron, ao=(0.04, 1.0), ridge=(0.03, 1.2))
        ax = FR * half
        foot = RT * half * 0.2
        move(b0, Matrix.Translation(RT * half * 0.16 * fall + V((0, 0, -0.1 * fall)) + foot) @ Matrix.Rotation(math.radians(-64 * fall), 4, ax) @ Matrix.Translation(-foot))
    B = body()
    k = ease(t, 0.0, 0.8)
    for i in range(20):          # 쏟아져 퍼지는 독
        a = i / 20 * W2
        q = (0.15 + 0.62 * k) * rnd.uniform(0.3, 1.1)
        B.ell('b', (q * math.cos(a), q * math.sin(a), 0), (0.17, 0.13, 0.05 * (1.2 - 0.6 * k)), rot=(0, 0, math.degrees(a)), k=0.07)
    lump = 1 - ease(t, 0, 0.6)
    if lump > 0.05:              # 갈라진 틈으로 무너져 내리는 덩어리
        B.ell('b', (0, 0, 0.3 * lump), (R * 0.72, R * 0.72, 0.1 + R * 0.75 * lump), k=0.08)
    B.build('spill', cell=0.0125, mat=goo, ao=(0.04, 0.8), ridge=(0.03, 0.9))
    for i in range(22):
        a, v = rnd.uniform(0, W2), rnd.uniform(0.3, 1.0)
        C.ball(V((math.cos(a) * v * (0.25 + 0.65 * t), math.sin(a) * v * (0.25 + 0.65 * t), 0.1 + rnd.uniform(0.4, 1.0) * math.sin(math.pi * min(1, 0.15 + t * 0.9)))), rnd.uniform(0.018, 0.042) * (1.1 - 0.5 * t), goo, sub=1)


# ───────────── 2장: 늪의 여왕의 물거품과 저주, 부패의 어머니의 독 분수, 역병 안개 ─────────────
BOG = D(film=(0.16, 0.22, 0.1), murk=(0.055, 0.075, 0.03), dark=(0.035, 0.05, 0.026), eye=(0.42, 0.4, 0.1), mud=(0.07, 0.055, 0.035))


def film_mat(col, lo, hi, power=1.6):
    """가운데는 비치고 가장자리로 갈수록 짙어지는 물막"""
    m = bpy.data.materials.new('glowfilm')
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = (*col, 1)
    bs.inputs['Roughness'].default_value = 0.08
    bs.inputs['Specular IOR Level'].default_value = 0.8
    lw, pw, mr, tr, mx = (nt.nodes.new('ShaderNode' + n) for n in ('LayerWeight', 'Math', 'MapRange', 'BsdfTransparent', 'MixShader'))
    lw.inputs['Blend'].default_value = 0.42
    pw.operation = 'POWER'
    pw.inputs[1].default_value = power
    mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = lo, hi
    nt.links.new(lw.outputs['Facing'], pw.inputs[0])
    nt.links.new(pw.outputs[0], mr.inputs['Value'])
    nt.links.new(mr.outputs[0], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(bs.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def bubble(st, t):
    """float: 떠다니는 물거품 (속에 썩은 물이 고여 출렁인다) / trap: 나를 가둔 것 (속이 보이게 물이 바닥에만) / pop: 터진다 / orb: 머리 위에서 커지는 저주"""
    P = BOG
    rnd = random.Random(21)
    w = t * W2
    c = V((0, 0, 0.52))
    R = 0.36
    goo = style.material('murk', P['murk'], rough=0.1, noise_scale=13, noise_mix=0.5, dark=0.5, bump=0.4)
    if st in ('float', 'trap'):
        skin = film_mat(P['film'], 0.1, 0.9) if st == 'float' else film_mat(mul(P['film'], 1.2), 0.07, 0.95, 2.0)
        C.ball(c, R, skin, scale=(1 + 0.045 * math.sin(w), 1 + 0.045 * math.sin(w + 2.1), 1 - 0.05 * math.sin(w)), sub=2)
        B = body()           # 아래쪽 절반에 고여 기울며 출렁이는 썩은 물
        B.ell('b', c, (R * 0.95, R * 0.95, R * 0.93), col=P['murk'])
        tilt = V((0.1 * math.sin(w), 0.1 * math.cos(w), 1)).normalized()
        B.ell('b', c + tilt * (1.42 if st == 'float' else 1.335), (1.6, 1.6, 1.6), k=0.02, op='-')
        for i in range(6 if st == 'float' else 0):
            a = i * 1.1 + w
            B.ell('b', c + V((0.17 * math.cos(a), 0.17 * math.sin(a), -0.135)), (0.06, 0.05, 0.02 + 0.012 * math.sin(a * 2)), k=0.03, col=mul(P['murk'], 1.3))
        B.build('pool', cell=0.0115, mat=goo, ao=(0.03, 0.6), ridge=(0.03, 0.5))
        for i in range(4 if st == 'float' else 0):   # 떠다니는 찌꺼기
            a = w + i * 1.7
            C.ball(c + V((0.17 * math.cos(a), 0.17 * math.sin(a), -0.05 + 0.1 * math.sin(a * 1 + i * 2))), 0.022 + 0.008 * (i % 2), goo, sub=0)
        for i, (a, z, r) in enumerate(((0.4, -0.3, 0.085), (2.6, 0.24, 0.06), (4.4, -0.16, 0.05))):   # 곁에 붙은 작은 거품
            C.ball(c + V((math.cos(a) * 0.36, math.sin(a) * 0.36, z + 0.015 * math.sin(w + i * 2))), r, skin, sub=1)
        shine = C.emission('glowshine', (0.3, 0.36, 0.22), 0.8)
        pts = [c + (S(math.cos(q), 0, math.sin(q)) * 0.8 + FR * 0.58).normalized() * R * 0.99 for q in (1.95, 2.15, 2.35, 2.55, 2.75)]   # 물막에 맺힌 초승달 빛
        C.chain(pts, [0.003, 0.011, 0.015, 0.011, 0.003], shine, joints=False)
        return
    if st == 'pop':
        skin = film_mat(P['film'], 0.35, 0.95, 1.0)
        k = ease(t, 0, 1)
        for i in range(16):      # 찢어져 날아가는 물막
            a, e = rnd.uniform(0, W2), rnd.uniform(-0.9, 1.2)
            d = V((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
            n = d.cross(V((0, 0, 1))).normalized()
            r = R * (1.05 + 0.75 * k)
            at = c + d * r - V((0, 0, 0.3 * k * k))
            q = 0.12 * (1 - 0.85 * k)
            if q > 0.02:
                C.chain([at - n * q, at + d * q * 0.25, at + n * q], [0.006, 0.03 * (1 - 0.6 * k), 0.006], skin, joints=False)
        for i in range(44):      # 물방울
            a, e, v = rnd.uniform(0, W2), rnd.uniform(-0.8, 1.3), rnd.uniform(0.6, 1.25)
            d = V((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
            at = c + d * (R * 0.95 + 0.5 * k * v) - V((0, 0, 0.5 * k * k))
            if at.z > 0.0:
                C.ball(at, rnd.uniform(0.014, 0.042) * (1.1 - 0.75 * k), goo, sub=0)
        B = body()               # 떨어진 썩은 물이 바닥에 퍼진다
        g = ease(t, 0.15, 0.9)
        if g > 0.05:
            for i in range(13):
                a = i / 13 * W2 + rnd.uniform(-0.2, 0.2)
                q = 0.34 * g * rnd.uniform(0.3, 1.1)
                B.ell('b', (q * math.cos(a), q * math.sin(a), 0), (0.12 * g, 0.1 * g, 0.03), rot=(0, 0, math.degrees(a)), k=0.05, col=P['murk'])
            B.build('spill', cell=0.0125, mat=goo, ao=(0.03, 0.6), ridge=(0.03, 0.5))
        elif t < 0.3:
            C.ball(c - V((0, 0, 0.22 + 0.5 * t)), 0.17, goo, scale=(1, 1, 0.6), sub=1)
        return
    # 저주: 검은 물방울 속에 해골이 잠겨 있다
    bone = K.flesh_mat('drowned', noise=12, mix=0.5, bump=0.7, rough=0.5, spec=0.3)
    B = body()
    B.col = (0.34, 0.33, 0.22)
    nod = 0.02 * math.sin(w)
    L_ = lambda r, f, z: c + S(r + 0.25 * nod, f, z - 0.02 + nod)  # noqa: E731
    B.ell('b', L_(0, 0, 0.07), (0.17, 0.17, 0.155), k=0.03)
    B.ell('b', L_(0, 0.09, -0.04), (0.105, 0.105, 0.1), k=0.04)
    for r in (-1, 1):
        B.ell('b', L_(0.095 * r, 0.11, -0.01), (0.045, 0.045, 0.026), k=0.03)         # 광대
        B.ell('b', L_(0.068 * r, 0.175, 0.055), (0.05, 0.075, 0.046), k=0.012, op='-')
    B.ell('b', L_(0, 0.2, -0.015), (0.02, 0.04, 0.03), k=0.01, op='-')
    B.ell('b', L_(0, 0.1, -0.15 - 0.02 * abs(math.sin(w))), (0.075, 0.08, 0.04), k=0.02)     # 벌어진 턱
    B.ell('b', L_(0, 0.19, -0.1), (0.05, 0.06, 0.03 + 0.012 * abs(math.sin(w))), k=0.012, op='-')
    B.build('skull', cell=0.0075, mat=bone, ao=(0.02, 1.0), ridge=(0.016, 0.8))
    B = body()                   # 겉물: 위로 꼬리를 끌며 맺힌 방울
    B.col = P['film']
    b = 0.018 * math.sin(w + 1)
    B.ell('b', c, (0.3 + b, 0.3 + b, 0.3 - b), k=0.05)
    B.path('b', [c + V((0, 0, 0.14)), c + V((0.03 * math.sin(w), 0, 0.33)), c + V((0.07 * math.sin(w + 0.8), 0, 0.46)), c + V((0.1 * math.sin(w + 1.5), 0, 0.57))], [0.22, 0.12, 0.05, 0.008], k=0.08)
    B.build('drop', cell=0.0125, mat=film_mat(mul(P['film'], 0.5), 0.34, 0.97, 1.1))
    for i in range(5):           # 밑으로 뚝뚝 떨어지는 물
        u = (t + i / 5) % 1.0
        a = i * 2.4
        C.ball(c + V((0.14 * math.cos(a), 0.14 * math.sin(a), -0.27 - 0.24 * u * u)), 0.03 * (1 - 0.5 * u), goo, scale=(0.8, 0.8, 1.4), sub=0)


def spring(st, t):
    """hole: 진흙이 벌어져 독이 끓는 구멍 / jet: 독이 기둥처럼 솟구친다"""
    P = BOG
    rnd = random.Random(33)
    goo = style.material('venom', ROT['goo'], rough=0.12, noise_scale=14, noise_mix=0.5, dark=0.5, bump=0.5)
    if st == 'hole':
        B = body()
        mud = K.flesh_mat('mudrim', noise=9, mix=0.5, bump=1.0, rough=0.5, spec=0.35)
        for i in range(17):      # 들린 진흙 둘레
            a = i / 17 * W2 + rnd.uniform(-0.1, 0.1)
            r = 0.4 * rnd.uniform(0.92, 1.1)
            s = rnd.uniform(0.8, 1.25)
            B.ell('b', (r * math.cos(a), r * math.sin(a), 0.03), (0.1 * s, 0.085 * s, 0.085 * s), rot=(0, 25, math.degrees(a)), k=0.035, col=mul(P['mud'], rnd.uniform(0.7, 1.35)))
        for i in range(12):      # 바깥으로 흘러내린 진흙
            a = i / 12 * W2 + rnd.uniform(-0.2, 0.2)
            B.ell('b', (0.54 * math.cos(a), 0.54 * math.sin(a), 0.0), (rnd.uniform(0.08, 0.14), 0.07, 0.03), rot=(0, 0, math.degrees(a)), k=0.05, col=mul(P['mud'], rnd.uniform(0.6, 1.0)))
        B.ell('b', (0, 0, 0.12), (0.31, 0.31, 0.16), k=0.03, op='-')
        B.build('rim', cell=0.0115, mat=mud, ao=(0.035, 1.0), ridge=(0.025, 0.9))
        C.limb((0, 0, 0.0), (0, 0, 0.04), 0.33, 0.33, goo, sub=0, verts=26)
        for i in range(10):      # 부글거림
            a, k, ph = rnd.uniform(0, W2), rnd.uniform(0.1, 0.7), rnd.random()
            u = (t + ph) % 1.0
            r = rnd.uniform(0.045, 0.1) * math.sin(math.pi * min(1, u * 1.15)) ** 0.7 if u < 0.87 else 0
            if r > 0.01:
                C.ball((math.cos(a) * 0.3 * k, math.sin(a) * 0.3 * k, 0.045 + r * 0.3), r, goo, scale=(1, 1, 0.85), sub=1)
        return
    B = body()
    B.col = ROT['goo']
    up, down = ease(t, 0, 0.3), ease(t, 0.55, 1)
    h = 1.5 * up * (1 - 0.8 * down)
    thin = 1 - 0.6 * down
    for j in range(15):          # 가는 줄기 여럿이 벌어지며 솟고, 끝은 휘어 떨어진다
        a = j * 2.4 + rnd.uniform(-0.3, 0.3)
        out = (0.04 if j < 3 else rnd.uniform(0.22, 0.62)) * (0.6 + 0.7 * t)
        hj = h * (rnd.uniform(0.82, 1.0) if j < 3 else rnd.uniform(0.4, 0.85)) * (1 - 0.2 * out)
        fat = rnd.uniform(0.7, 1.25) * thin * (0.55 + 0.45 * up)
        d = V((math.cos(a), math.sin(a), 0))
        bend = rnd.uniform(0.15, 0.5) * (0.4 + 1.3 * down)          # 끝이 고꾸라지는 정도
        pts, rs = [], []
        for i in range(9):
            u = i / 8
            sway = 0.02 * math.sin(u * 9 - t * 16 + j)
            pts.append(d * (0.04 + out * u ** 1.4) + V((sway, -sway, hj * (u * 1.3 - (0.3 + bend) * u ** 3))))
            rs.append(max(0.006, (0.062 - 0.05 * u ** 0.8 + 0.012 * math.sin(u * 17 - t * 20 + j * 2)) * fat))
        B.path('b', pts, rs, k=0.022, col=mul(ROT['goo'], rnd.uniform(0.6, 1.7)))
    B.ell('b', (0, 0, 0.1 * up), (0.15 * thin, 0.15 * thin, 0.2 * up * thin + 0.02), k=0.05)
    for i in range(30):          # 꼭대기에서 흩어지는 덩이
        a = i * 2.4 + rnd.uniform(-0.3, 0.3)
        d = V((math.cos(a), math.sin(a), 0))
        v, z0, s = rnd.uniform(0.3, 1.0), rnd.uniform(0.5, 1.05), rnd.uniform(0.4, 1.2)
        f = max(0.0, t - 0.1 - 0.02 * (i % 5))
        p = d * (0.08 + 0.75 * v * f) + V((0, 0, 1.5 * z0 * min(1.0, up * 1.05) + 0.9 * f - 3.4 * f * f * (1.1 - 0.3 * v)))
        if up < 0.3 or p.z < 0.04:
            continue
        fall = 0.9 - 6.8 * f * (1.1 - 0.3 * v)
        o = C.ball(p, 0.04 * s * (1 - 0.35 * t), goo, scale=(0.75, 0.75, 1.15 + 0.5 * min(1.0, abs(fall) / 2)), sub=1)
        o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = V((0, 0, 1)).rotation_difference((d * 0.7 * v + V((0, 0, fall))).normalized())
    for i in range(22):          # 밑동에서 퍼지는 물 (구멍 둘레까지만)
        a = i * 2.4 + rnd.uniform(-0.15, 0.15)
        q = (0.12 + 0.3 * ease(t, 0.05, 0.9)) * math.sqrt((i + 1) / 22) * rnd.uniform(0.85, 1.15)
        B.ell('b', (q * math.cos(a), q * math.sin(a), 0), (0.11, 0.085, 0.04 * (1.3 - 0.8 * t)), rot=(0, 0, math.degrees(a)), k=0.05, col=mul(ROT['goo'], rnd.uniform(0.6, 1.0)))
    B.build('jet', cell=0.0105, mat=goo, ao=(0.03, 0.9), ridge=(0.03, 1.0))
    for i in range(34):          # 튀는 방울
        a, v, z = rnd.uniform(0, W2), rnd.uniform(0.3, 1.0), rnd.uniform(0.3, 1.15)
        at = V((math.cos(a) * v * (0.1 + 0.55 * t), math.sin(a) * v * (0.1 + 0.55 * t), 1.55 * z * up - 1.3 * down * z))
        if at.z > 0:
            C.ball(at, rnd.uniform(0.014, 0.04) * (1.1 - 0.5 * t), goo, sub=0)


def miasma(i):
    """역병 안개 한 뭉치: 칙칙한 풀빛 연기가 몽글몽글 뭉친 것"""
    rnd = random.Random(90 + i)
    m = B5.fire_mat()
    [n for n in m.node_tree.nodes if n.type == 'EMISSION'][0].inputs['Strength'].default_value = 0.62
    [n for n in m.node_tree.nodes if n.type == 'MATH'][0].inputs[2].default_value = 0.15
    lobes = [(rnd.uniform(-0.55, 0.55), rnd.uniform(0.4, 0.85), rnd.uniform(0.2, 0.34)) for _ in range(6)]     # 뭉게뭉게한 덩이들
    for j in range(84):
        x, z, r = lobes[j % 6]
        at = S(x + rnd.gauss(0, r * 0.5), rnd.uniform(-0.1, 0.1), z + rnd.gauss(0, r * 0.38))
        shade = max(0.0, min(1.0, (at.z - 0.25) / 0.7))      # 위는 밝고 아래는 어둡게
        q = rnd.uniform(0.11, 0.24)
        puff(m, at, q, lerp((0.022, 0.03, 0.013), (0.165, 0.18, 0.06), shade * rnd.uniform(0.6, 1.0)), S(rnd.uniform(-1, 1), 0, rnd.uniform(-0.8, 0.8)))


def splash(t):
    """저주가 터지며 쏟아지는 검은 물"""
    keep = ROT['goo']
    ROT['goo'] = mul(BOG['murk'], 1.25)
    fruit('pop', t, False)
    ROT['goo'] = keep


# 이름: (만드는 함수, 장면, 폭, 높이, 발밑, 1칸 픽셀)
# ───────────── 3장: 모래로 빚은 도끼·꺼지는 바닥·모래공·회오리 ─────────────
DUST = D(sand=(0.2, 0.14, 0.075), dark=(0.05, 0.034, 0.02), stone=(0.115, 0.085, 0.053), bone=(0.3, 0.26, 0.18), gold=(0.42, 0.24, 0.05), glow=(1.0, 0.5, 0.12))


def haze(k, edge=0.2):
    """뿌연 모래 먼지의 재질: k = 밝기, edge = 가운데의 짙기"""
    m = B5.fire_mat()
    [n for n in m.node_tree.nodes if n.type == 'EMISSION'][0].inputs['Strength'].default_value = k
    [n for n in m.node_tree.nodes if n.type == 'MATH'][0].inputs[2].default_value = edge
    return m


def sandaxe(t):
    """눕혀서 도는 커다란 도끼: 모래로 빚어 날에만 잔불빛이 돈다. t = 0~1 한 바퀴"""
    P = DUST
    before = fresh()
    B3.crescent(V((0, 0, 0)), D(wood=mul(P['stone'], 0.55), gold=mul(P['gold'], 0.8), bronze=mul(P['sand'], 0.9), wrap=mul(P['bone'], 0.6)))
    w = -t * W2
    tilt = Matrix.Rotation(math.radians(14), 4, V((1, 0.4, 0)).normalized())       # 살짝 기울어 돌아서 날이 보인다
    M = Matrix.Translation((0, 0, 0.5)) @ tilt @ Matrix.Rotation(w, 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Diagonal((0.88, 1.3, 1.25, 1)) @ Matrix.Translation((-0.18, 0, 0))
    move(before, M)
    m = haze(0.62, 0.3)
    rnd = random.Random(4)
    for i in range(70):      # 날 끝이 지나간 자리에 남는 모래
        u = rnd.random()
        a = w + 0.25 + u * 1.9 if i % 3 else w + math.pi + 0.2 + u * 1.3
        r = (rnd.uniform(0.62, 0.98) if i % 3 else rnd.uniform(0.7, 1.0))
        at = tilt @ V((math.cos(a) * r, math.sin(a) * r, rnd.uniform(-0.03, 0.03))) + V((0, 0, 0.5))
        q = 0.14 * (1 - u) ** 0.7 * rnd.uniform(0.6, 1.2) + 0.015
        puff(m, at, q, lerp(P['sand'], P['dark'], u * 0.8), V((-math.sin(a), math.cos(a), 0)))
    for i in range(9):
        a, r = w + 0.2 + rnd.random() * 2.2, rnd.uniform(0.7, 1.08)
        C.ball(tilt @ V((math.cos(a) * r, math.sin(a) * r, 0)) + V((0, 0, 0.5 + rnd.uniform(-0.05, 0.05))), rnd.uniform(0.006, 0.016), solid('grain', P['sand']), sub=0)


TILE = 1.3     # 꺼지는 칸의 반쪽 (칸 = 게임 한 칸, data/bossSkills.ts sinkFloor.half)


def guard(st, t):
    """파수꾼: 모래에 턱까지 묻힌 거대한 왕의 돌머리. up = 솟는 중 (눈 감음), eye = 눈꺼풀이 올라가며 눈을 뜬다 (t = 뜬 만큼)"""
    P = TOMB
    up, op = (t, 0.0) if st == 'up' else (1.0, t)
    rnd = random.Random(21)
    stn = (0.36, 0.265, 0.165)
    stone = K.flesh_mat('guardstone', noise=10, mix=0.5, bump=1.0, rough=0.9, spec=0.15)
    b0 = fresh()
    B = body()
    B.col = stn
    # 두건: 가로 골이 진 천이 위에서 아래로 넓게 퍼진다
    wide = lambda z: float(np.interp(z, (-0.1, 0.3, 0.62, 0.9, 1.1, 1.24, 1.34), (0.5, 0.55, 0.53, 0.45, 0.37, 0.27, 0.13)))  # noqa: E731
    B.ell('b', (-0.13, 0, 1.2), (0.25, 0.3, 0.19), k=0.03)
    for i in range(16):
        z = -0.06 + i * 0.085
        w = wide(z)
        r = 0.135 if z < 1.2 else 0.11
        B.cone('b', (-0.05, -w + r, z), (-0.05, w - r, z), r, r, k=0.012, col=mul(stn, (1.1, 0.92)[i % 2]))
        B.cone('b', (-0.26, -w * 0.75 + r, z), (-0.26, w * 0.75 - r, z), r, r, k=0.03)
    for y in (1, -1):        # 가슴으로 내려온 두 자락: 앞으로 나와 얼굴 옆을 감싼다
        for i in range(9):
            z = 0.02 + i * 0.085
            B.cone('b', (0.1, (0.27 + 0.02 * (i < 5)) * y, z), (0.07, (wide(z) - 0.09) * y, z), 0.085, 0.08, k=0.01, col=mul(stn, (1.1, 0.92)[i % 2]))
    for c, r in (((0.05, 0.5, 0.78), (0.2, 0.1, 0.07)), ((0.0, -0.36, 1.2), (0.16, 0.1, 0.06)), ((0.12, -0.5, 0.2), (0.12, 0.09, 0.1))):   # 떨어져 나간 데
        B.ell('b', c, r, rot=(30, 15, 40), k=0.01, op='-')
    B.build('hood', cell=0.0115, mat=stone, ao=(0.03, 1.3), ridge=(0.02, 1.0), shade=hood)
    # 이마 띠와 고개를 든 뱀
    for z, r in ((1.085, 0.022), (1.12, 0.03), (1.155, 0.022)):
        B.path('b', [(-0.03 + 0.135 * math.cos(a), 0.355 * math.sin(a), z) for a in (-1.5, -1.1, -0.7, -0.35, 0, 0.35, 0.7, 1.1, 1.5)], [r] * 9, k=0.006, col=mul(P['gold'], 0.62))
    B.path('b', [(0.1, 0, 1.13), (0.165, 0.0, 1.19), (0.14, 0.0, 1.26), (0.185, 0.0, 1.305)], [0.03, 0.046, 0.034, 0.02], k=0.016, col=mul(P['gold'], 0.7))
    B.build('band', cell=0.009, mat=K.flesh_mat('guardgold', noise=14, mix=0.55, bump=0.7, rough=0.55, spec=0.45), ao=(0.02, 1.1), ridge=(0.016, 1.0))
    # 얼굴
    B.col = mul(stn, 1.15)
    B.ell('b', (0.07, 0, 0.8), (0.24, 0.285, 0.36), k=0.03)
    B.ell('b', (0.14, 0, 0.53), (0.17, 0.2, 0.15), k=0.09)                     # 턱
    for y in (1, -1):
        B.ell('b', (0.2, 0.175 * y, 0.71), (0.09, 0.085, 0.09), k=0.06)        # 광대
        B.ell('b', (0.3, 0.13 * y, 0.865), (0.07, 0.098, 0.052), rot=(-9 * y, 0, 0), k=0.014, op='-')     # 눈구멍
        B.path('b', [(0.3, 0.03 * y, 0.915), (0.305, 0.12 * y, 0.95), (0.235, 0.235 * y, 0.955)], [0.026, 0.028, 0.017], k=0.02, col=mul(stn, 1.25))   # 눈썹: 가운데로 내려앉음
    B.path('b', [(0.295, 0, 0.93), (0.345, 0, 0.82), (0.375, 0.0, 0.735)], [0.026, 0.032, 0.044], k=0.03)
    B.ell('b', (0.41, 0.03, 0.72), (0.04, 0.045, 0.04), rot=(20, 10, 30), k=0.008, op='-')   # 깨진 코끝
    for z, r in ((0.632, 0.02), (0.596, 0.024)):                                # 굳게 다문 입
        B.path('b', [(0.262, -0.105, z - 0.012), (0.305, 0, z), (0.262, 0.105, z - 0.012)], [r * 0.6, r, r * 0.6], k=0.014, col=mul(stn, 1.1))
    B.path('b', [(0.285, -0.12, 0.603), (0.33, 0, 0.614), (0.285, 0.12, 0.603)], [0.008, 0.01, 0.008], k=0.005, op='-')
    B.ell('b', (0.25, 0.21, 0.56), (0.07, 0.05, 0.07), rot=(30, 15, 40), k=0.01, op='-')     # 떨어져 나간 뺨
    # 눈꺼풀: 감으면 맞닿고, 뜨면 위로 말려 올라간다
    for y in (1, -1):
        c = V((0.25, 0.13 * y, 0.865))
        a = 0.04 * op
        B.ell('b', c + V((0.004 - 0.012 * op, 0, 0.026 + a)), (0.06, 0.097, 0.031 - 0.008 * op), rot=(-9 * y, 0, 0), k=0.007, col=mul(stn, 1.4))
        B.ell('b', c + V((0, 0, -0.03 - a * 0.25)), (0.055, 0.093, 0.025), rot=(-9 * y, 0, 0), k=0.007, col=mul(stn, 1.2))
    B.cone('b', (0.2, 0, 0.47), (0.25, 0, 0.0), 0.06, 0.08, k=0.015, col=mul(P['blue'], 0.9))  # 턱수염
    for z in (0.38, 0.3, 0.22, 0.14):
        B.path('b', [(0.24, -0.09, z), (0.3, 0, z), (0.24, 0.09, z)], [0.012] * 3, k=0.006, op='-')
    B.build('face', cell=0.0085, mat=P_.cracks(stone, P['ember'], strength=0.15 + 0.45 * op, scale=2.4, width=0.014), ao=(0.03, 1.25), ridge=(0.014, 1.1))
    if op > 0.02:
        fire = C.emission('eyeguard', (1.0, 0.24, 0.015), 0.4 + 0.55 * op)
        core = C.emission('eyeguardcore', (1.0, 0.55, 0.13), 0.5 + 0.8 * op)
        for y in (1, -1):
            c = V((0.262, 0.13 * y, 0.866))
            C.ball(c, 0.084, fire, scale=(0.4, 1, 0.1 + 0.36 * op), sub=1)
            C.ball(c + V((0.022, 0, 0)), 0.034, core, scale=(0.5, 1.15, 0.2 + 0.62 * op), sub=1)
    q = 1 - (1 - up) ** 1.6
    move(b0, face(12) @ Matrix.Translation((0, 0, -1.55 * (1 - q) - 0.04)) @ Matrix.Rotation(math.radians(-4 + 9 * (1 - q)), 4, 'X') @ Matrix.Rotation(math.radians(5), 4, 'Y') @ Matrix.Scale(1.08, 4))
    # 모래 더미와 솟구치는 모래
    sand = K.flesh_mat('sand', noise=26, mix=0.35, bump=0.7, rough=1.0, spec=0.05)
    sc = (0.4, 0.27, 0.13)
    rush = math.sin(math.pi * min(1, up)) ** 0.7 if up < 1 else 0.0
    B.col = sc
    for i in range(34):
        a = i / 34 * W2
        r = rnd.uniform(0.3, 0.68)
        h = rnd.uniform(0.06, 0.15) * (1 + 0.5 * rush) * (0.35 + 0.65 * min(1, up * 3))
        B.ell('b', (r * math.cos(a), r * math.sin(a), 0.0), (rnd.uniform(0.16, 0.26), rnd.uniform(0.14, 0.24), h), rot=(0, 0, rnd.uniform(0, 180)), k=0.1, col=mul(sc, rnd.uniform(0.85, 1.15)))
    B.build('sand', cell=0.0155, mat=sand, ao=(0.05, 0.8), ridge=(0.03, 0.5), shade=lambda v, n, c: c * (0.9 + 0.16 * np.sin(np.hypot(v[:, 0], v[:, 1]) * 62 + np.sin(np.arctan2(v[:, 1], v[:, 0]) * 5) * 2))[:, None])
    rocks(lambda a: 0.8, stone, mul(stn, 1.0), rnd, 8, 0.11)
    if up < 1:
        for i in range(420):
            a, k = rnd.uniform(0, W2), rnd.random() ** 0.7
            r = 0.42 + (0.35 + 0.3 * up) * k + rnd.gauss(0, 0.05)
            z = 0.05 + (0.05 + 1.0 * k * (1.25 - k) * 1.6 * rnd.uniform(0.35, 1.0)) * rush
            B.ell('b', (r * math.cos(a), r * math.sin(a), z), (rnd.uniform(0.01, 0.03) * (1.3 - k) * (0.3 + 0.7 * rush),) * 3, k=0.012, col=mul(sc, rnd.uniform(0.8, 1.35)))
        for i in range(34):
            a = i / 34 * W2 + rnd.uniform(-0.1, 0.1)
            h = rnd.uniform(0.25, 0.62) * rush
            B.path('b', [(0.42 * math.cos(a), 0.42 * math.sin(a), 0.0), (0.53 * math.cos(a), 0.53 * math.sin(a), h * 0.6), (0.66 * math.cos(a), 0.66 * math.sin(a), h)], [0.08, 0.05, 0.008], k=0.05, col=mul(sc, rnd.uniform(0.85, 1.2)))
        B.build('spray', cell=0.014, mat=sand, ao=(0.03, 0.7), ridge=(0.02, 0.6))
    else:                    # 두건 주름에서 흘러내리는 모래
        for y, z0, k in ((0.34, 0.9, 1.0), (-0.4, 0.7, 0.8), (-0.12, 1.25, 0.5)):
            p = face(12) @ V((0.2 if abs(y) > 0.2 else 0.3, y, z0))
            n = 10 if abs(y) > 0.2 else 5
            B.path('b', [p + V((0.012 * math.sin(i * 1.7), 0.01 * math.sin(i * 2.3), -z0 * i / 9)) for i in range(n)], [(0.007 + 0.012 * (i / 9) ** 2) * k for i in range(n)], k=0.012, col=mul(sc, 1.15))
        B.build('drip', cell=0.0075, mat=sand)


def hood(v, n, c):
    """두건 골마다 번갈아 푸른 칠과 금: 닳아서 군데군데만 남았다"""
    bl, gl = np.array(K.rgb(TOMB['blue'])), np.array(K.rgb(TOMB['gold']))
    z, y = v[:, 2], v[:, 1]
    row = np.round((z + 0.06) / 0.085).astype(int) % 2
    wear = 0.5 + 0.5 * np.sin(y * 13 + z * 9 + 1) * np.sin(z * 17 - y * 11 + v[:, 0] * 9)
    fine = 0.5 + 0.5 * np.sin(y * 61 + z * 37) * np.sin(z * 83 - y * 43)
    k = np.clip((wear * 0.75 + fine * 0.45) * 1.9 - 0.45, 0, 1)
    lum = np.clip(c.mean(1, keepdims=True) / 0.25, 0.15, 1.7)
    kb, kg = ((row == 0) * k * 0.85)[:, None], ((row == 1) * k * 0.45)[:, None]
    c = c * (1 - kb) + bl * lum * 1.35 * kb
    return c * (1 - kg) + gl * lum * 0.9 * kg


def shards(n=15, seed=6):
    """네모 바닥돌을 깨진 조각들로 (가까운 점끼리 나누기)"""
    rnd = random.Random(seed)
    h = TILE - 0.05
    pts = []
    while len(pts) < n:
        p = V((rnd.uniform(-h, h), rnd.uniform(-h, h), 0))
        if all((p - q).length > 0.42 for q in pts):
            pts.append(p)
    out = []
    for p in pts:
        poly = [V((-h, -h, 0)), V((h, -h, 0)), V((h, h, 0)), V((-h, h, 0))]
        for q in pts:
            if q is p:
                continue
            mid, d = (p + q) / 2, (q - p)
            nw = []
            for a, b in zip(poly, poly[1:] + poly[:1]):
                sa, sb = (a - mid).dot(d), (b - mid).dot(d)
                if sa <= 0:
                    nw.append(a)
                if sa * sb < 0:
                    nw.append(a.lerp(b, sa / (sa - sb)))
            poly = nw
        c = sum(poly, V()) / len(poly)
        out.append((c, [v - c for v in poly]))
    return out


ABYSS = D(stone=(0.075, 0.068, 0.095), sand=(0.11, 0.075, 0.17), glow=(0.36, 0.09, 0.95), star=(0.8, 0.68, 1.0))


def floor(st, t):
    """균열의 군주, 꺼지는 바닥. crack: 바닥돌에 금이 가며 틈으로 보랏빛이 샌다 / fall: 조각이 별이 뜬 어둠으로 쏟아진다 (마지막 장면 = 빈 구덩이)"""
    P = ABYSS
    rnd = random.Random(12)
    stone = solid('slab', P['stone'], rough=0.95, noise_scale=7, noise_mix=0.65, bump=1.1)
    side = solid('slabside', mul(P['stone'], 0.45), rough=0.95, noise_scale=9, noise_mix=0.5)
    sand = solid('sandfall', P['sand'], rough=1.0, noise_scale=20, noise_mix=0.4)
    for i, (c, poly) in enumerate(shards()):
        out = c.length / TILE
        late = rnd.uniform(0, 0.22) + 0.14 * out       # 가운데부터 무너진다
        spin = (rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.3, 0.3))
        if st == 'crack':
            gap = 0.985 - 0.085 * t
            z = -0.1 * ease(t, 0.35, 1) * rnd.uniform(0.2, 1.3) + 0.022
            turn = [x * 5 * ease(t, 0.3, 1) for x in spin]
        else:
            k = max(0.0, t - late) / 0.55
            gap = 0.9
            z = -0.1 - 2.6 * k * k
            turn = [x * (5 + 120 * k) for x in spin]
        if z < -2.2:
            continue
        M = Matrix.Translation(c + V((0, 0, z))) @ Matrix.Rotation(math.radians(turn[0]), 4, 'X') @ Matrix.Rotation(math.radians(turn[1]), 4, 'Y') @ Matrix.Rotation(math.radians(turn[2]), 4, 'Z')
        n = len(poly)
        rim = [v * gap for v in poly]
        top = [v * (gap - 0.055) for v in poly]
        vs = [M @ v for v in top] + [M @ (v + V((0, 0, -0.03))) for v in rim] + [M @ (v * 0.96 + V((0, 0, -0.16))) for v in rim]
        NM.mesh('slab', vs[:2 * n], [tuple(range(n))] + [(j, j + n, (j + 1) % n + n, (j + 1) % n) for j in range(n)], stone, smooth=False)
        NM.mesh('slabside', vs[n:], [(j, j + n, (j + 1) % n + n, (j + 1) % n) for j in range(n)], side, smooth=False)
    # 구덩이: 위는 흙벽, 아래로 갈수록 캄캄
    h = TILE - 0.03
    cs = [V((-h, -h, 0)), V((h, -h, 0)), V((h, h, 0)), V((-h, h, 0))]
    for z0, z1, k in ((0, -0.16, 0.5), (-0.16, -0.38, 0.2), (-0.38, -0.7, 0.07), (-0.7, -2.4, 0.02)):
        w = solid(f'wall{k}', mul(P['stone'], k), rough=1.0, noise_scale=9, noise_mix=0.5, bump=0.8)
        for a, b in zip(cs, cs[1:] + cs[:1]):
            NM.mesh('wall', [a + V((0, 0, z0)), b + V((0, 0, z0)), b + V((0, 0, z1)), a + V((0, 0, z1))], [(0, 1, 2, 3)], w, smooth=False)
    NM.mesh('deep', [c + V((0, 0, -2.3)) for c in cs], [(0, 1, 2, 3)], solid('deep', (0.004, 0.003, 0.003), rough=1.0), smooth=False)
    # 구덩이 속: 돌 틈마다 비치는 보랏빛과 별 (떨어지는 조각보다 아래)
    e = 0.25 + 0.75 * (ease(t, 0, 0.5) if st == 'fall' else 0.5 * t)
    n, sky = 40, []
    for j in range(n + 1):
        for i in range(n + 1):
            x, y = (i / n * 2 - 1), (j / n * 2 - 1)
            q = B6.noise((x * 1.1, y * 1.1, 0.3), 1.3, 2.0) * 0.5 + 0.5
            r_ = B6.noise((x * 2.3, y * 2.3, 1.7), 1.6, 5.0) * 0.5 + 0.5
            sky.append(np.array(P["glow"]) * (0.006 + 0.34 * max(0.0, q - 0.35) ** 1.3 * (0.4 + r_)) * (1 - 0.6 * max(abs(x), abs(y)) ** 4) * e)
    o = NM.mesh('sky', [V(((i / n * 2 - 1) * h, (j / n * 2 - 1) * h, -0.78)) for j in range(n + 1) for i in range(n + 1)], [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(n) for i in range(n)], B6.glow(solid('sky', (0.002, 0.001, 0.004), rough=1.0)), smooth=False)
    B6.lit(o, np.array([v.co[:] for v in o.data.vertices], np.float32), np.full((len(sky), 3), 0.002), np.array(sky))
    sr = random.Random(5)
    for i in range(64):
        a = V((sr.uniform(-h, h), sr.uniform(-h, h), -sr.uniform(0.7, 0.77)))
        C.ball(a, sr.choice((0.006, 0.008, 0.008, 0.011, 0.016)), C.emission(f'star{i % 4}', mul(P['star'], (0.9, 0.6, 0.35, 0.75)[i % 4]), (0.35 + 0.65 * e)), sub=0)
    for a, b in zip(cs, cs[1:] + cs[:1]):       # 가장자리 돌의 부러진 면에 도는 빛
        NM.mesh('lip', [a + V((0, 0, -0.1)), b + V((0, 0, -0.1)), b * 0.985 + V((0, 0, -0.125)), a * 0.985 + V((0, 0, -0.125))], [(0, 1, 2, 3)], C.emission('lip', mul(P['glow'], 0.5), 0.45 * e), smooth=False)
    if st == 'crack':        # 틈으로 새는 모래
        for i in range(int(4 + 20 * t)):
            a, r = rnd.uniform(0, W2), TILE * math.sqrt(rnd.random()) * 0.9
            C.ball((math.cos(a) * r, math.sin(a) * r, 0.03 + 0.14 * t * rnd.random()), rnd.uniform(0.012, 0.035), sand, sub=0)
    else:                    # 가장자리에서 쏟아지는 모래
        for i in range(26):
            e = rnd.randrange(4)
            p = cs[e].lerp(cs[(e + 1) % 4], rnd.random()) * 0.985
            L = rnd.uniform(0.3, 0.9) * (1 - 0.6 * ease(t, 0.5, 1))
            z = -rnd.uniform(0, 0.25) - 0.5 * t * rnd.random()
            C.limb(p + V((0, 0, z)), p * 0.97 + V((0, 0, z - L)), rnd.uniform(0.012, 0.03), 0.004, sand, sub=0, verts=5)
    for i in range(20):      # 둘레에 흩어진 부스러기
        e = rnd.randrange(4)
        p = cs[e].lerp(cs[(e + 1) % 4], rnd.random()) * rnd.uniform(1.0, 1.05)
        C.ball(p + V((0, 0, 0.01)), rnd.uniform(0.015, 0.04), stone if i % 2 else sand, scale=(1, 1, 0.6), sub=0)
    return TILE - 0.02


def bladeshard(k, lit, fly=False):
    """흩어진 대검: 땅에 박힌 칼 조각 하나 (k = 몇 번째 토막, 다섯 가지). lit = 살아 있다, 아니면 밟혀서 빛이 꺼지고 기울었다. fly = 날아가는 조각만 (가운데가 축)"""
    P = {**LORD, 'violet': mul(LORD['violet'], 0.5), 'core': mul(LORD['core'], 0.32)} if lit else {**LORD, 'violet': (0, 0, 0), 'core': (0, 0, 0), 'edge': mul(LORD['edge'], 0.4), 'blade': mul(LORD['blade'], 0.7)}
    before = fresh()
    mat = B6.glow(K.flesh_mat('bladesteel', noise=13, mix=0.45, bump=0.45, rough=0.36, spec=0.6))
    (ob, va, ids), (beam, vb) = B6.blade(P, mat)
    want = np.array([q['i'] == k + 1 for q in B6.PIECE])[ids]
    lo, hi = va[want][:, 0].min(), va[want][:, 0].max()
    p = va.copy()
    for n, q in enumerate(B6.PIECE):        # 세로로 갈라진 토막은 조금 벌린다
        p[ids == n, 2] += 0.014 * q['side']
    p[~want] = ((lo + hi) / 2, 0, 0)
    ob.data.vertices.foreach_set('co', p.astype(np.float32).ravel())
    ob.data.update()
    bpy.data.objects.remove(beam, do_unlink=True)
    S = 3.1
    tip = k == 4
    # 칼날 쪽이 아래로: 마지막 토막(칼끝)은 깊이 박힌다
    lean = ((16, 22), (-20, 12), (12, -24), (-14, -18), (20, 14))[k]
    low = (0.3 if tip else 0.16) * (1.0 if lit else 1.5)
    M = Matrix.Translation((0, 0, -low)) @ face(20) @ Matrix.Rotation(math.radians(lean[0] * (1 if lit else 1.9)), 4, 'X') @ Matrix.Rotation(math.radians(lean[1] * (1 if lit else 1.6)), 4, 'Y') @ Matrix.Scale(S, 4) @ Matrix.Rotation(math.radians(90), 4, 'Y') @ Matrix.Translation((-hi, 0, 0))
    if fly:
        M = Matrix.Translation((0, 0, 0.9)) @ face(20) @ Matrix.Rotation(math.radians(25), 4, 'X') @ Matrix.Scale(S, 4) @ Matrix.Rotation(math.radians(90), 4, 'Y') @ Matrix.Translation((-(lo + hi) / 2, 0, 0))
    move(before, M)
    if fly:
        return ''
    rnd = random.Random(70 + k)
    stone = solid('chunk', ABYSS['stone'], rough=0.95, noise_scale=7, noise_mix=0.65, bump=1.0)
    for i in range(17):          # 박히며 들린 돌조각
        a = i / 17 * W2 + rnd.uniform(-0.2, 0.2)
        r = rnd.uniform(0.26, 0.5)
        C.ball((r * math.cos(a), r * math.sin(a), 0.02), rnd.uniform(0.035, 0.1), stone, scale=(1, rnd.uniform(0.6, 1), rnd.uniform(0.5, 0.9)), sub=1)
    if lit:                      # 갈라진 땅에서 새는 빛
        for i in range(7):
            a = i / 7 * W2 + rnd.uniform(-0.3, 0.3)
            pts = [V((r * math.cos(a + rnd.uniform(-0.2, 0.2)), r * math.sin(a + rnd.uniform(-0.2, 0.2)), 0.012)) for r in (0.1, 0.26, 0.42, rnd.uniform(0.5, 0.68))]
            for u, v, w0, w1 in zip(pts, pts[1:], (0.034, 0.027, 0.016), (0.027, 0.016, 0.003)):
                C.limb(u, v, w0, w1, C.emission('glowcrack', LORD['violet'], 0.5), sub=0, verts=5)


def sandball(phi, t):
    """뼈와 천 조각이 박힌 커다란 모래공. phi = 굴러가는 쪽 (0 오른쪽, 90 아래), t = 반 바퀴의 몇 %. 반 바퀴마다 같은 모습"""
    P = DUST
    rnd = random.Random(50)
    R = 0.86
    d = RT * math.cos(math.radians(phi)) + FR * math.sin(math.radians(phi))
    ax = V((0, 0, 1)).cross(d).normalized()
    turn = [Matrix.Rotation(t * math.pi + k * math.pi, 4, ax) for k in (0, 1)]
    c = V((0, 0, R))
    mat = K.flesh_mat('ball', noise=6, mix=0.55, bump=1.3, rough=0.95, spec=0.1)
    bone = solid('bone', P['bone'], rough=0.7, noise_scale=12, noise_mix=0.5, bump=0.5)
    cloth = solid('cloth', mul(P['bone'], 0.55), rough=1.0, noise_scale=18, noise_mix=0.5)
    peb = solid('pebble', mul(P['stone'], 0.6), rough=0.9, noise_scale=8, noise_mix=0.6, bump=1.0)
    B = body()
    B.col = P['sand']
    B.ell('b', c, (R * 0.95, R * 0.95, R * 0.95), k=0.02)
    lumps = [(V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(), rnd.uniform(0.16, 0.3), rnd.uniform(0.65, 1.35)) for _ in range(20)]
    dents = [(V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(), rnd.uniform(0.1, 0.2)) for _ in range(10)]
    stuck = [(V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized(), rnd.randrange(4), rnd.uniform(0, W2)) for _ in range(13)]
    for M in turn:
        for v, r, q in lumps:
            B.ell('b', c + (M @ v) * (R - r * 0.5), (r, r, r * 0.8), k=0.07, col=mul(P['sand'], q))
        for v, r in dents:
            B.ell('b', c + (M @ v) * R * 1.02, (r, r, r), k=0.05, op='-', col=P['dark'])
    B.build('ball', cell=0.019, mat=mat, ao=(0.06, 1.1), ridge=(0.03, 1.0))
    for M in turn:
        for v, kind, a in stuck:
            s = v.orthogonal().normalized()
            s = Matrix.Rotation(a, 4, v) @ s
            p = v * R * 0.99
            g = lambda q: c + (M @ q)
            if kind == 0:        # 뼈
                C.limb(g(p - s * 0.15 - v * 0.02), g(p + s * 0.15 + v * 0.05), 0.022, 0.026, bone, sub=0, verts=8)
                for e in (-1, 1):
                    C.ball(g(p + s * 0.16 * e + v * (0.05 if e > 0 else -0.02)), 0.038, bone, sub=1)
            elif kind == 1:      # 반쯤 묻힌 해골: 머리통·광대·이빨, 뻥 뚫린 눈과 코
                u, hole = v.cross(s), solid('hole', (0.008, 0.006, 0.005))
                old = solid('skull', mul(P['bone'], 0.6), rough=0.8, noise_scale=10, noise_mix=0.6, bump=0.7)
                C.ball(g(p - v * 0.045), 0.15, old, sub=2)
                C.limb(g(p + u * 0.07), g(p + u * 0.2 - v * 0.02), 0.1, 0.07, old, sub=0, verts=9)
                for e in (-1, 1):
                    C.ball(g(p + v * 0.07 + s * 0.058 * e + u * 0.045), 0.046, hole, sub=1)
                C.ball(g(p + v * 0.072 + u * 0.125), 0.02, hole, sub=1)
                for j in range(5):
                    C.ball(g(p + v * 0.045 + s * 0.024 * (j - 2) + u * 0.205), 0.014, bone, sub=0)
            elif kind == 2:      # 돌
                C.ball(g(p), rnd.uniform(0.05, 0.09), peb, scale=(1, 0.8, 0.9), sub=1)
            else:                # 감긴 천
                u = v.cross(s)
                pts = [g((v + s * (i - 3) * 0.11 + u * 0.05 * math.sin(i * 1.3)).normalized() * (R * 1.005)) for i in range(7)]
                C.chain(pts, [0.02, 0.034, 0.036, 0.034, 0.036, 0.03, 0.012], cloth, joints=False)
    m = haze(0.55, 0.28)
    for i in range(16):          # 밑에서 이는 먼지
        u = rnd.random()
        puff(m, d * (-0.35 - 0.55 * u) + ax * rnd.gauss(0, 0.28) + V((0, 0, 0.06 + 0.12 * u)), rnd.uniform(0.09, 0.19) * (1 - 0.3 * u), lerp(P['sand'], P['dark'], rnd.uniform(0.2, 0.7)), d)


def twister(t):
    """떠도는 회오리: 세 갈래로 감기는 모래 바람 (t = 한 바퀴의 1/3). 속에서 돌과 뼛조각이 돈다"""
    P = DUST
    rnd = random.Random(61)
    m = haze(0.7, 0.34)
    H = 1.85
    rad = lambda u: 0.1 + 0.09 * math.sin(u * 7 - t * W2) * u + 0.5 * u ** 1.35
    lean = lambda u: V((0.09 * math.sin(u * 4.2 + t * W2), 0.09 * math.cos(u * 3.6 + t * W2), 0)) * u
    for i in range(300):
        u = (i + rnd.random()) / 300
        arm = i % 3
        off = rnd.uniform(-0.62, 0.62)       # 감기는 줄무늬: 한쪽은 밝고 한쪽은 어둡다
        a = arm * W2 / 3 + t * W2 / 3 - u * 5.4 + off
        r = rad(u) * rnd.uniform(0.82, 1.08)
        at = lean(u) + V((math.cos(a) * r, math.sin(a) * r, 0.03 + u * H))
        # 보는 쪽은 밝고 속은 어둡게, 왼쪽 위에서 빛
        front = (V((math.cos(a), math.sin(a), 0)).dot(FR * 0.6 - RT * 0.8) + 1) / 2
        puff(m, at, 0.06 + 0.13 * u * rnd.uniform(0.7, 1.3), lerp(mul(P['dark'], 0.8), P['sand'], 0.04 + 0.96 * front ** 0.8 * (0.5 + 0.5 * math.sin(off * 2.5)) * rnd.uniform(0.75, 1.0)), V((-math.sin(a), math.cos(a), 0.12)))
    for i in range(26):          # 밑동에서 쓸려 도는 먼지
        a = i * 2.4 + t * W2 / 3
        r = rnd.uniform(0.15, 0.44)
        puff(m, V((math.cos(a) * r, math.sin(a) * r, rnd.uniform(0.02, 0.1))), rnd.uniform(0.06, 0.13), lerp(P['dark'], P['sand'], rnd.uniform(0.2, 0.8)), V((-math.sin(a), math.cos(a), 0)))
    st, bo = solid('chip', mul(P['stone'], 0.7), rough=0.9), solid('bonechip', P['bone'], rough=0.7)
    for i in range(5):           # 세 갈래가 같은 모습이라 이어진다
        u, a0, s = rnd.uniform(0.25, 0.95), rnd.uniform(0, W2), rnd.uniform(0.014, 0.028)
        for k in range(3):
            a = a0 + k * W2 / 3 + t * W2 / 3
            p = lean(u) + V((math.cos(a) * rad(u) * 1.05, math.sin(a) * rad(u) * 1.05, 0.05 + u * H))
            if i % 3:
                C.ball(p, s, st, scale=(1, 0.7, 0.8), sub=1)
            else:
                q = V((math.cos(a + 1), math.sin(a + 1), 0.6)).normalized() * s * 2.2
                C.limb(p - q, p + q, s * 0.4, s * 0.5, bo, sub=0, verts=6)


WRAP_LEN = 6.5      # 붕대 그림 하나의 길이 (칸). 게임에서 두 장을 이어 한 줄로 깐다


def wrap(st):
    """위에서 내려다본 낡은 붕대 한 줄 (가로로 이어 붙일 수 있다). loose: 늘어져 구불거리고 군데군데 뒤집힌 천 / tight: 팽팽하게 당겨져 꼬인 천"""
    P = TOMB
    rnd = random.Random(21 if st == 'loose' else 22)
    tight = st == 'tight'
    N, M = 260, 8
    cloth = solid('bandage', tuple(a * b for a, b in zip(P['wrap'], (0.42, 0.46, 0.44) if not tight else (0.6, 0.64, 0.6))), rough=1.0, noise_scale=26, noise_mix=0.55, bump=1.2)
    k = W2 / WRAP_LEN
    for layer in range(2):       # 두 가닥이 서로 얽힌다
        ph = layer * 2.3
        half = (0.15 if layer == 0 else 0.1) if not tight else (0.1 if layer == 0 else 0.075)
        vs, fs = [], []
        fray = [[rnd.uniform(-0.016, 0.016) for _ in range(N + 1)] for _ in range(2)]
        for e in fray:
            e[N] = e[0]
        for i in range(N + 1):
            x = i / N * WRAP_LEN
            u = k * x
            y = (0.13 * math.sin(u * 2 + ph) + 0.06 * math.sin(u * 5 + ph * 2)) if not tight else 0.035 * math.sin(u * 4 + ph * 1.4)
            # 뒤집히는 곳: 천이 제 축으로 돈다
            tw = (1.25 * math.sin(u * 3 + ph * 1.7) ** 7 * 1.3) if not tight else 0.55 * math.sin(u * 5 + ph) + 0.25
            w = half * (1 + 0.14 * math.sin(u * 7 + ph))
            for j in range(M + 1):
                v = j / M * 2 - 1
                e = fray[0][i] if j == 0 else fray[1][i] if j == M else 0
                fold = 0.034 * math.sin(v * 5 + u * 9 + ph) + 0.022 * math.sin(v * 11 - u * 13)        # 세로 주름
                vs.append(V((x - WRAP_LEN / 2 + 0.02 * math.sin(v * 3 + u * 4), y + (v * w + e) * math.cos(tw), 0.05 + layer * 0.05 + fold * (1 - abs(tw) * 0.3) + v * w * math.sin(tw) * 0.8)))
        for i in range(N):
            for j in range(M):
                a = i * (M + 1) + j
                fs.append((a, a + M + 1, a + M + 2, a + 1))
        o = NM.mesh('band', vs, fs, cloth, smooth=True)
        o.modifiers.new('S', 'SOLIDIFY').thickness = 0.012
    thread = solid('thread', mul(P['wrap'], 0.6), rough=1.0)
    for i in range(16):          # 풀린 실밥
        x, a, L = rnd.uniform(-WRAP_LEN / 2 + 0.3, WRAP_LEN / 2 - 0.3), rnd.choice((-1, 1)) * rnd.uniform(0.5, 2.6), rnd.uniform(0.08, 0.2)
        u = k * (x + WRAP_LEN / 2)
        y = (0.13 * math.sin(u * 2) + 0.06 * math.sin(u * 5)) if not tight else 0
        p = V((x, y + math.copysign(0.1 if not tight else 0.07, a), 0.06))
        q = p + V((math.cos(a) * L * 0.5, math.sin(a) * L, 0))
        C.chain([p, (p + q) / 2 + V((rnd.uniform(-0.03, 0.03), 0, 0)), q], [0.011, 0.009, 0.004], thread, joints=False)
    return 'top'


# ───────────── 4장: 얼음 거울·얼음 창·얼음 바위·얼음 빛줄기 ─────────────
def glass_mat():
    """거울 면: 검푸르고 매끈한 얼음에 비스듬한 빛 띠"""
    m = bpy.data.materials.new('mirror')
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    bs.inputs['Roughness'].default_value = 0.08
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'Col'
    nt.links.new(at.outputs['Color'], bs.inputs['Base Color'])
    nt.links.new(at.outputs['Color'], bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value = 0.35
    return m


def mirror(st, t):
    """땅에서 솟은 얼음 거울: 칼날 같은 테두리 속의 매끈한 면. up: 솟는다 / break: 금이 가며 흩어진다"""
    rnd = random.Random(70)
    k = ice_kit()
    B4.SEED.seed(71)
    before = fresh()
    W, H = 0.5, 1.5
    top = lambda x: H * (1 - 0.42 * abs(x / W) ** 1.7)       # 위가 뾰족한 거울
    n = 15
    vs, fs, cs = [], [], []
    for i in range(n):
        for j in range(13):
            x = (i / (n - 1) * 2 - 1) * W * (0.82 + 0.18 * min(1, j / 5))
            z = 0.1 + (top(x) - 0.1) * j / 12
            vs.append(V((x, 0, z)))
            band = math.exp(-((x * 1.3 + z * 0.55 - 0.72) / 0.09) ** 2) + 0.7 * math.exp(-((x * 1.3 + z * 0.55 - 0.98) / 0.035) ** 2)
            deep = lerp((0.012, 0.03, 0.075), (0.05, 0.11, 0.22), j / 12)
            cs.append(lerp(deep, (0.5, 0.66, 0.85), min(0.85, 0.75 * band)))
    for i in range(n - 1):
        for j in range(12):
            a = i * 13 + j
            fs.append((a, a + 13, a + 14, a + 1))
    gone = ease(t, 0, 0.3) if st == 'break' else 0
    if gone < 0.5:
        o = NM.mesh('glass', vs, fs, glass_mat(), smooth=True)
        B4.paint(o, np.array([tuple(v) for v in vs], np.float32), np.array(cs, np.float32))
        o.modifiers.new('S', 'SOLIDIFY').thickness = 0.05
        if st == 'break':    # 첫 장면: 쩍 갈라진 금
            for i in range(9):
                a, c = rnd.uniform(0, W2), V((0.05, -0.04, 0.8))
                C.limb(c, c + V((math.cos(a) * rnd.uniform(0.2, 0.5), 0, math.sin(a) * rnd.uniform(0.3, 0.6))), 0.008, 0.002, solid('crackw', (0.6, 0.75, 0.9)), sub=0, verts=4)
    fly = max(0.0, t - 0.1) if st == 'break' else 0
    keep = 1 - ease(t, 0.55, 1) if st == 'break' else 1
    for i in range(30):          # 테두리 칼날
        u = i / 29 * 2 - 1
        x = u * W * 1.02
        if abs(u) > 0.86:        # 옆 기둥
            z0 = rnd.uniform(0.0, 0.75)
            a = V((math.copysign(W * 1.0, u), rnd.uniform(-0.04, 0.04), z0))
            b = a + V((math.copysign(rnd.uniform(0.02, 0.16), u), 0, rnd.uniform(0.35, 0.6)))
        else:
            a = V((x, rnd.uniform(-0.04, 0.04), top(x) - 0.16))
            b = a + V((u * rnd.uniform(0.1, 0.28), rnd.uniform(-0.05, 0.05), rnd.uniform(0.22, 0.5) * (1.15 - 0.5 * abs(u))))
        out = V((u * 0.9 + rnd.uniform(-0.3, 0.3), rnd.uniform(-0.6, 0.1), rnd.uniform(0.1, 0.9))) * fly * 1.1 - V((0, 0, 1.9)) * fly * fly
        if keep > 0.05 and (a + out).z > -0.3:
            B4.shard(a + out, a + out + (b - a) * keep, rnd.uniform(0.045, 0.08) * keep, k, n=rnd.choice([4, 5, 6]), mid=0.3)
    if st == 'break' and fly > 0:        # 흩어지는 거울 조각
        gm = glass_mat()
        for i in range(30):
            p = V((rnd.uniform(-W, W) * 0.9, 0, rnd.uniform(0.2, 1.3)))
            p += V((p.x * 1.6 + rnd.uniform(-0.5, 0.5), rnd.uniform(-1.0, 0.2), rnd.uniform(0.2, 1.3))) * fly - V((0, 0, 2.6)) * fly * fly
            if p.z < 0.02:
                continue
            q = rnd.uniform(0.05, 0.13) * keep
            tri = [p + V((rnd.uniform(-q, q), rnd.uniform(-q, q) * 0.4, rnd.uniform(-q, q) * 1.3)) for _ in range(3)]
            o = NM.mesh('bit', tri, [(0, 1, 2)], gm, smooth=False)
            B4.paint(o, np.array([tuple(v) for v in tri], np.float32), np.array([lerp((0.05, 0.11, 0.22), (0.6, 0.75, 0.92), rnd.random())] * 3, np.float32))
    for i in range(12):          # 밑동의 얼음
        x = rnd.uniform(-0.62, 0.62)
        b = V((x, rnd.uniform(-0.16, 0.14), -0.03))
        B4.shard(b, b + V((x * 0.35, rnd.uniform(-0.12, 0.05), rnd.uniform(0.15, 0.42) * max(0.3, keep))), rnd.uniform(0.04, 0.085), k, n=5)
    bpy.context.view_layer.update()
    move(before, face(90 - 12))           # 거울 면이 보는 쪽을 향하게 (살짝 비스듬히)
    B = body()
    rime(B, [(S(0.55 * math.cos(a), 0.22 * math.sin(a), 0), rnd.uniform(0.06, 0.13), rnd.uniform(0.012, 0.035)) for a in [j / 30 * W2 for j in range(30)]])
    if st == 'up':               # 땅속에서 솟는다
        bpy.context.view_layer.update()
        move(set(o for o in bpy.context.scene.objects if o.name.startswith('rime')), Matrix.Translation((0, 0, -1.9 * (1 - ease(t, 0, 1)))))


def icelance():
    """날아가는 얼음 창 (화면 오른쪽으로. 게임에서 날아가는 쪽으로 돌린다)"""
    k = ice_kit()
    before = fresh()
    B4.lance(V((0, 0, 0)), k, FROST)
    for i in range(7):           # 굵은 머리
        a = i / 7 * W2
        nv = V((0, math.cos(a), math.sin(a)))
        B4.shard(V((0.4, 0, 0)) + nv * 0.03, V((1.15 + 0.1 * (i % 3), 0, 0)) + nv * 0.11, 0.05, k, n=5, mid=0.35)
    move(before, Matrix.Translation(S(0, 0, 0.5)) @ Matrix((RT, FR, V((0, 0, 1)))).transposed().to_4x4() @ Matrix.Diagonal((0.85, 1.6, 1.6, 1)))
    m = haze(0.8, 0.22)
    rnd = random.Random(5)
    for i in range(46):          # 뒤로 흩날리는 서리
        u = rnd.random()
        puff(m, S(-0.1 - 1.5 * u, 0, 0.5 + rnd.gauss(0, 0.03 + 0.07 * u)), rnd.uniform(0.04, 0.1) * (0.5 + u), lerp((0.5, 0.7, 0.95), (0.12, 0.22, 0.5), u), RT)


def iceboulder(st, t):
    """설인 왕이 던지는 얼음 바위. fly: 구르며 날아감 / sit: 땅에 박힘 / break: 산산조각"""
    k = ice_kit()
    rnd = random.Random(90)
    B4.SEED.seed(91)
    B = body()
    col = (0.11, 0.17, 0.26)
    mat = B4.ice_mat('icerock')
    R = 0.62
    if st == 'break':
        f = max(0.02, t)
        for i in range(15):
            d = V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.uniform(0.1, 1.2))).normalized()
            q = rnd.uniform(0.13, 0.27)
            at = V((0, 0, 0.5)) + d * (0.3 + 1.25 * f) + V((0, 0, 0.5 * f - 2.1 * f * f))
            if at.z < q * 0.3:
                at.z = q * 0.3
            rock(B, at, q * (1 - 0.35 * f), rnd, col, 7)
        B.build('bits', cell=0.0145, mat=mat, ao=(0.04, 1.0), ridge=(0.025, 1.2))
        for i in range(22):
            d = V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.uniform(0.2, 1.4))).normalized()
            at = V((0, 0, 0.5)) + d * (0.4 + 1.6 * f) - V((0, 0, 2.0 * f * f))
            if at.z > 0:
                B4.shard(at, at + d * 0.2 * (1 - 0.5 * f), 0.035, k, n=4)
        m = haze(0.7, 0.2)
        for i in range(34):
            a, r = rnd.uniform(0, W2), rnd.uniform(0.1, 0.5) + 0.8 * f
            puff(m, V((math.cos(a) * r, math.sin(a) * r, rnd.uniform(0.05, 0.4))), rnd.uniform(0.1, 0.24) * (1 - 0.6 * f), lerp((0.3, 0.42, 0.62), (0.08, 0.13, 0.26), f), (1, 0, 0))
        return
    before = fresh()
    c = V((0, 0, 0))
    rock(B, c, R, rnd, col, 16)
    for i in range(13):          # 크게 깨져 나간 면
        d = V((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, 1))).normalized()
        q = d.to_track_quat('Z', 'Y').to_euler()
        B.ell('b', c + d * R * 1.28, (R * 1.1, R * 1.1, R * 0.44), rot=tuple(math.degrees(x) for x in q), k=0.012, op='-', col=mul(col, rnd.uniform(0.6, 1.5)))
    B.build('boulder', cell=0.0135, mat=mat, ao=(0.05, 1.05), ridge=(0.028, 1.3))
    for g in (V((-0.5, 0.2, 0.9)), V((0.9, 0.3, 0.2)), V((-0.3, -0.9, -0.1)), V((0.2, 0.4, -1))):      # 몇 군데에 뭉쳐 튀어나온 얼음 날
        for i in range(5):
            d = (g.normalized() + V((rnd.gauss(0, 0.28), rnd.gauss(0, 0.28), rnd.gauss(0, 0.28)))).normalized()
            B4.shard(d * R * 0.5, d * R * rnd.uniform(0.95, 1.4), rnd.uniform(0.07, 0.15), k, n=rnd.choice([5, 6]), mid=0.45)
    if st == 'fly':
        move(before, Matrix.Translation((0, 0, 0.62)) @ Matrix.Rotation(-t * W2, 4, FR))
        return
    move(before, Matrix.Translation((0, 0, 0.3)) @ Matrix.Rotation(2.3, 4, V((1, 0.3, 0)).normalized()))
    for i in range(18):          # 박히며 솟은 얼음과 눈
        a = i / 18 * W2 + rnd.uniform(-0.15, 0.15)
        b = V((math.cos(a) * 0.54, math.sin(a) * 0.54, -0.03))
        B4.shard(b, b + V((math.cos(a) * 0.2, math.sin(a) * 0.2, rnd.uniform(0.12, 0.34))), rnd.uniform(0.04, 0.08), k, n=5)
    rime(body(), [(V((r * math.cos(a), r * math.sin(a), 0)), rnd.uniform(0.09, 0.18), rnd.uniform(0.03, 0.06)) for a, r in [(j / 44 * W2, rnd.uniform(0.45, 0.78)) for j in range(44)]])


RAY_LEN = 8.5      # 얼음 빛줄기 그림의 길이 (칸)


def ray():
    """위에서 내려다본 얼음 빛줄기: 가운데로 푸른 빛이 흐르고 양옆으로 서리 깃이 뻗는다 (왼쪽 끝이 여왕)"""
    k = ice_kit()
    B4.SEED.seed(95)
    rnd = random.Random(96)
    x0 = -RAY_LEN / 2
    for i in range(170):         # 깃털 같은 서리 가지: 바깥쪽으로 비스듬히
        u = (i + rnd.random()) / 170
        x = x0 + u * RAY_LEN
        side = 1 if i % 2 else -1
        L = (0.13 + 0.24 * abs(math.sin(u * 34)) ** 0.7) * min(1, 0.45 + u * 3) * (1 if u < 0.94 else (1 - u) / 0.06 + 0.1)
        a = V((x, side * 0.02, 0.03 + rnd.uniform(0, 0.05)))
        B4.shard(a, a + V((L * rnd.uniform(0.9, 1.3), side * L, rnd.uniform(0.0, 0.07))), rnd.uniform(0.022, 0.045), k, n=4, mid=0.3, hot=0.9)
    for i in range(26):          # 가운데 줄기
        u = i / 26
        a = V((x0 + u * RAY_LEN, rnd.uniform(-0.02, 0.02), 0.1))
        B4.shard(a, a + V((0.5, rnd.uniform(-0.03, 0.03), 0)), 0.05 * min(1, 0.5 + 2 * u), k, n=5, mid=0.5, hot=1.2)
    m = haze(0.85, 0.16)
    for i in range(90):          # 둘레의 푸른 기운
        u = rnd.random() ** 0.9
        puff(m, V((x0 + 0.1 + u * (RAY_LEN - 0.5), rnd.gauss(0, 0.1), 0.02)), rnd.uniform(0.09, 0.19) * min(1, 0.5 + 2 * u), lerp((0.10, 0.24, 0.6), (0.2, 0.42, 0.8), rnd.random()), (1, 0, 0))
    return 'top'


# ───────────── 5장: 땅불·불씨·지옥문·처형의 문장과 칼 ─────────────
def blaze(st, phi):
    """땅에 붙은 불 한 칸(burn), 공중에 떠서 타는 불씨(seed). phi = 되풀이하는 자리 0~1"""
    P = KING
    fire = B5.fire_mat()
    rnd = random.Random(41)
    w = phi * W2
    if st == 'burn':
        for i in range(34):
            a, r = rnd.uniform(0, W2), 0.5 * math.sqrt(rnd.random())
            p = rnd.uniform(0, W2)
            L = rnd.uniform(0.32, 0.85) * (1.2 - r) * (0.78 + 0.3 * math.sin(w + p))
            flame(fire, P, (r * math.cos(a), r * math.sin(a), 0.02), (0.25 * math.cos(a), 0.25 * math.sin(a), 1), L, 0.8, p + w, rnd.uniform(0, 3))
        for i in range(16):      # 가장자리의 낮은 불
            a = i / 16 * W2
            flame(fire, P, (0.52 * math.cos(a), 0.52 * math.sin(a), 0.0), (0.5 * math.cos(a), 0.5 * math.sin(a), 1), 0.2 + 0.07 * math.sin(w + i * 2.1), 1.0, i * 1.7 + w)
        pts = []
        for i in range(26):
            z = (rnd.random() + phi) % 1
            pts.append((rnd.gauss(0, 0.26), rnd.gauss(0, 0.26), 0.15 + z * 1.05))
        sparks('glowspark', pts, (1.0, 0.27, 0.04), 1.0, [0.014 * (1.25 - q[2]) + 0.002 for q in pts])
        return
    c = V((0, 0, 0.62 + 0.03 * math.sin(w)))
    B = body()
    rock(B, c, 0.2, rnd, (0.045, 0.036, 0.036), 10)
    B.build('core', cell=0.0095, mat=P_.cracks(K.flesh_mat('hellrock', noise=7, mix=0.55, bump=1.2, rough=0.85, spec=0.25), P['lava'], strength=1.5, scale=5.5, width=0.07), ao=(0.03, 1.0), ridge=(0.02, 1.2))
    for i in range(38):
        a, u = rnd.uniform(0, W2), rnd.random()
        r = 0.2 * math.sqrt(1 - (u * 1.5 - 0.75) ** 2)
        p = rnd.uniform(0, W2)
        flame(fire, P, c + V((math.cos(a) * r, math.sin(a) * r, (u - 0.5) * 0.3)), (0.35 * math.cos(a), 0.35 * math.sin(a), 1), rnd.uniform(0.3, 0.72) * (0.8 + 0.25 * math.sin(w + p)), 0.66, p + w, rnd.uniform(0, 3))
    pts = []
    for i in range(20):
        z = (rnd.random() + phi) % 1
        pts.append((rnd.gauss(0, 0.13), rnd.gauss(0, 0.13), 0.8 + z * 0.8))
    sparks('glowspark', pts, (1.0, 0.27, 0.04), 1.0, [0.013 * (1.7 - q[2]) + 0.002 for q in pts])


def hellgate(st, t):
    """땅을 찢고 솟은 지옥문: 검은 뿔 기둥 둘이 맞닿고, 그 사이에서 불이 끓는다. up: 솟는다 / burn: 타오른다 (되풀이)"""
    P = KING
    rnd = random.Random(61)
    fire = B5.fire_mat()
    k = ease(t, 0, 0.8) if st == 'up' else 1.0
    w = t * W2 if st == 'burn' else 0.0
    mat = P_.cracks(K.flesh_mat('hellhorn', noise=8, mix=0.55, bump=1.2, rough=0.6, spec=0.4), P['lava'], strength=1.0, scale=3.4, width=0.035)
    horn = (0.05, 0.04, 0.042)
    before = fresh()
    B = body()
    for s in (1, -1):
        pts = [(0.56 * s, 0, -0.1), (0.68 * s, 0, 0.35), (0.7 * s, 0, 0.8), (0.55 * s, 0, 1.25), (0.28 * s, 0.0, 1.55), (0.05 * s, -0.02 * s, 1.68)]
        B.path('b', [V(p) for p in pts], [0.17, 0.15, 0.125, 0.1, 0.075, 0.045], k=0.03, col=horn)
        for i in range(9):       # 마디
            u = 0.06 + i * 0.1
            j = min(4, int(u * 5))
            q = V(pts[j]).lerp(V(pts[j + 1]), u * 5 - j)
            d = (V(pts[j + 1]) - V(pts[j])).normalized()
            r = 0.17 - 0.115 * u
            e = d.to_track_quat('Z', 'Y').to_euler()
            B.ell('b', q, (r * 1.18, r * 1.18, 0.028), rot=tuple(math.degrees(x) for x in e), k=0.02, col=mul(horn, 1.5))
        for i, (z, L) in enumerate(((0.3, 0.3), (0.62, 0.36), (0.95, 0.32), (1.26, 0.26))):      # 바깥으로 뻗은 가시
            x = (0.7, 0.74, 0.7, 0.56)[i] * s
            B.cone('b', (x, 0, z), (x + L * s * 0.8, rnd.uniform(-0.06, 0.06), z + L * 0.75), 0.055, 0.006, k=0.02, col=mul(horn, 1.3))
        for i in range(2):       # 안쪽 이빨
            z = 0.55 + i * 0.4
            B.cone('b', (0.64 * s, 0, z), (0.42 * s, 0, z - 0.08), 0.04, 0.004, k=0.015, col=(0.34, 0.27, 0.2))
    # 꼭대기의 뿔 난 해골
    bone, c = (0.36, 0.29, 0.22), V((0, -0.06, 1.66))
    B.ell('b', c, (0.15, 0.13, 0.145), k=0.02, col=bone)
    B.ell('b', c + V((0, -0.04, -0.13)), (0.085, 0.085, 0.085), k=0.03, col=bone)
    for s in (1, -1):
        B.path('b', [c + V((0.1 * s, 0, 0.06)), c + V((0.25 * s, -0.02, 0.1)), c + V((0.34 * s, -0.03, 0.27)), c + V((0.3 * s, -0.03, 0.43))], [0.05, 0.042, 0.027, 0.006], k=0.015, col=mul(horn, 1.6))
        B.ell('b', c + V((0.06 * s, -0.125, -0.005)), (0.042, 0.05, 0.036), k=0.008, op='-', col=(0.02, 0.01, 0.008))
    B.ell('b', c + V((0, -0.13, -0.075)), (0.018, 0.04, 0.026), k=0.006, op='-', col=(0.02, 0.01, 0.008))
    for i in range(5):
        B.ell('b', c + V(((i - 2) * 0.03, -0.12, -0.185)), (0.005, 0.03, 0.03), k=0.003, op='-', col=(0.02, 0.01, 0.008))
    B.build('gate', cell=0.0125, mat=mat, ao=(0.04, 1.1), ridge=(0.025, 1.3))
    for s in (1, -1):
        C.ball(c + V((0.06 * s, -0.105, -0.005)), 0.02, C.emission('eyegate', (1.0, 0.3, 0.04), 1.3), sub=1)
    if k > 0.35:                 # 문 안에서 끓는 불
        for i in range(74):
            x = rnd.uniform(-0.56, 0.56)
            z = rnd.random() ** 1.3 * 1.05
            hi = 1.35 * math.sqrt(max(0.05, 1 - (x / 0.66) ** 2))
            p = rnd.uniform(0, W2)
            if z < hi - 0.2:
                flame(fire, P, (x * (1 - 0.2 * z), rnd.uniform(-0.02, 0.14), z), (-x * 0.35, 0, 1), min(hi - z + 0.1, rnd.uniform(0.4, 0.85)) * (0.8 + 0.22 * math.sin(w + p)) * ease(k, 0.35, 1), 0.72, p + w, rnd.uniform(-0.6, 0.6))
    bpy.context.view_layer.update()
    move(before, face(90 - 24) @ Matrix.Translation((0, 0, -1.95 * (1 - k))))
    gm = P_.cracks(K.flesh_mat('burnt', noise=9, mix=0.5, bump=1.0, rough=0.95, spec=0.1), P['lava'], strength=1.1, scale=2.6, width=0.05)
    rocks(lambda a: 0.34 + 0.44 * abs(math.cos(a + math.radians(45 - 66))), gm, (0.05, 0.04, 0.037), rnd, 15, 0.12)
    for i in range(14):
        a = i / 14 * W2
        r = 0.4 + 0.42 * abs(math.cos(a - math.radians(21)))
        flame(fire, P, (r * math.cos(a), r * math.sin(a), 0.02), (0, 0, 1), 0.2 + 0.08 * math.sin(w + i * 2.4), 0.9, i * 1.7 + w)


def edict(lit):
    """위에서 내려다본 처형의 문장: 거꾸로 선 칼과 왕관을 두른 쇠 낙인 (반지름 1.5칸). lit = 달아오른 것"""
    P = KING
    rnd = random.Random(77)
    hot = C.emission('glowbrand', (0.95, 0.14, 0.012), 1.05)
    mid = C.emission('glowbrand2', (1.0, 0.36, 0.06), 1.3)
    iron = solid('brand', (0.06, 0.045, 0.045), noise_scale=9, noise_mix=0.7, dark=0.35, rough=0.5, bump=0.8)
    m = hot if lit else iron
    line = lambda pts, r, q=None: C.chain([V((x, y, 0.05)) for x, y in pts], r if isinstance(r, list) else [r] * len(pts), q or m, joints=True)  # noqa: E731
    ring = lambda R, n=72: [(R * math.cos(i / n * W2), R * math.sin(i / n * W2)) for i in range(n + 1)]  # noqa: E731
    line(ring(1.36), 0.036)
    line(ring(1.16), 0.018)
    for i in range(24):          # 테두리의 가시와 눈금
        a = i / 24 * W2
        big = i % 6 == 0
        line([(1.36 * math.cos(a), 1.36 * math.sin(a)), ((1.52 if big else 1.44) * math.cos(a), (1.52 if big else 1.44) * math.sin(a))], [0.036, 0.006])
        line([(1.2 * math.cos(a + 0.13), 1.2 * math.sin(a + 0.13)), (1.31 * math.cos(a + rnd.uniform(0.05, 0.2)), 1.31 * math.sin(a + rnd.uniform(0.05, 0.2)))], 0.016)
    up = V((-1, 1, 0)).normalized()          # 화면 위쪽 (땅에서)
    rt = V((1, 1, 0)).normalized()
    at = lambda x, y: tuple((rt * x + up * y)[:2])  # noqa: E731
    line([at(0, 0.34), at(0, -0.72), at(0, -1.02)], [0.075, 0.062, 0.006])      # 날
    line([at(0, 0.3), at(0, -0.7)], 0.02, mid if lit else None)
    line([at(-0.38, 0.28), at(-0.2, 0.36), at(0, 0.33), at(0.2, 0.36), at(0.38, 0.28)], [0.014, 0.045, 0.055, 0.045, 0.014])   # 코등이
    line([at(0, 0.36), at(0, 0.58)], 0.034)
    line([at(-0.42, 0.66), at(-0.52, 1.0), at(-0.24, 0.8), at(0, 1.08), at(0.24, 0.8), at(0.52, 1.0), at(0.42, 0.66), at(-0.42, 0.66)], 0.038)      # 왕관
    for s in (1, -1):            # 양옆의 날개
        for j in range(4):
            line([at(0.2 * s, 0.1 - j * 0.13), at((0.62 - j * 0.07) * s, 0.16 - j * 0.16), at((0.98 - j * 0.13) * s, -0.02 - j * 0.2)], [0.03, 0.028, 0.005])
    if lit:
        h = haze(0.8, 0.18)
        for i in range(70):
            a, r = rnd.uniform(0, W2), rnd.choice([1.26, 1.26, 1.3, rnd.uniform(0.1, 0.9)])
            puff(h, V((r * math.cos(a), r * math.sin(a), 0.01)), rnd.uniform(0.08, 0.17), lerp((0.55, 0.09, 0.01), (0.9, 0.22, 0.03), rnd.random()), (-math.sin(a), math.cos(a), 0))
    return 'top'


def execution(st):
    """하늘에서 내리꽂히는 왕의 칼. fall: 불을 끌며 떨어짐 / stuck: 땅에 꽂힘"""
    P = KING
    rnd = random.Random(83)
    fire = B5.fire_mat()
    before = fresh()
    B5.greatsword(P)
    bpy.context.view_layer.update()
    q = 1.75
    top = B5.BLADE * q - (0.34 if st == 'stuck' else 0)
    move(before, Matrix.Translation((0, 0, top)) @ Matrix.Rotation(math.radians(-45 + 62), 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'Y') @ Matrix.Diagonal((q, q * 1.3, q * 1.25, 1)))
    if st == 'fall':
        for i in range(44):      # 날을 타고 위로 흐르는 불
            u = rnd.random()
            z = 0.1 + u * 2.2
            x = rnd.gauss(0, 0.06 + 0.05 * u)
            flame(fire, P, S(x, rnd.uniform(-0.08, 0.02), z), S(x * 0.6, 0, 1), rnd.uniform(0.4, 0.95), 0.5, i * 1.3, rnd.uniform(-0.6, 0.6))
        sparks('glowspark', [S(rnd.gauss(0, 0.17), 0, rnd.uniform(0.3, 3.2)) for _ in range(40)], (1.0, 0.27, 0.04), 1.0, [rnd.uniform(0.005, 0.014) for _ in range(40)])
        return
    gm = P_.cracks(K.flesh_mat('burnt', noise=9, mix=0.5, bump=1.0, rough=0.95, spec=0.1), P['lava'], strength=1.2, scale=2.6, width=0.05)
    rocks(lambda a: 0.25 + 0.05 * math.sin(a * 3), gm, (0.05, 0.04, 0.037), rnd, 9, 0.12)
    for i in range(18):
        a, r = rnd.uniform(0, W2), rnd.uniform(0.1, 0.34)
        flame(fire, P, (r * math.cos(a), r * math.sin(a), 0.02), (0.3 * math.cos(a), 0.3 * math.sin(a), 1), rnd.uniform(0.25, 0.6), 0.8, i * 1.7)


def top_camera(px, w, h):
    """바로 위에서 내려다보기 (바닥에 눕히는 그림)"""
    sc = bpy.context.scene
    s = sc['res_scale']
    sc.render.resolution_x, sc.render.resolution_y = int(w * s), int(h * s)
    bpy.ops.object.camera_add(location=(0, 0, 30))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(w, h) / px
    sc.camera = cam


def frame(how, px, w, h, foot):
    """땅과 카메라. how = 만드는 법이 돌려준 것: 뚫린 네모의 반쪽 / 'top' 위에서"""
    ground(how)
    if how == 'top':
        top_camera(px, w, h)
    else:
        mobs.camera(px, w, h, foot)


SHOTS = {
    'guard_rise': (lambda st: guard('up', 0.5), '', 300, 280, 80, 130), 'guard_shut': (lambda st: guard('eye', 0.0), '', 300, 280, 80, 130), 'guard_half': (lambda st: guard('eye', 0.4), '', 300, 280, 80, 130), 'guard_open': (lambda st: guard('eye', 1.0), '', 300, 280, 80, 130),
    'coffin_rise': (coffin, 'rise', 300, 250, 80, 130), 'coffin_stand': (coffin, 'stand', 260, 300, 70, 130), 'coffin_open': (coffin, 'open', 300, 300, 74, 130),
    'meteor_fall': (meteor, 'fall', 330, 320, 50, 130), 'meteor_hit': (meteor, 'hit', 320, 260, 90, 130), 'meteor_cool': (meteor, 'cool', 320, 200, 90, 130),
    'hook_butcher': (hook, 'butcher', 400, 190, 10, 130), 'hook_rift': (hook, 'rift', 400, 190, 10, 130),
    'slash_start': (slash, 'start', 360, 270, 40, 130), 'slash_full': (slash, 'full', 360, 270, 40, 130), 'slash_fade': (slash, 'fade', 360, 270, 40, 130),
    'ice_wall': (ice, 'wall', 440, 250, 50, 130), 'ice_prison': (ice, 'prison', 360, 280, 95, 130), 'ice_ground': (ice, 'ground', 380, 260, 110, 130), 'ice_breath': (ice, 'breath', 460, 280, 105, 130),
    'root_crack': (roots, 'crack', 220, 170, 60, 130), 'root_full': (roots, 'full', 320, 290, 70, 130), 'root_line': (roots, 'line', 440, 260, 80, 130),
    'hand_rise': (hands, 'rise', 280, 230, 80, 130), 'hand_reach': (hands, 'reach', 280, 260, 80, 130), 'hand_grab': (hands, 'grab', 280, 250, 80, 130),
}


def shoot(path, soft):
    """불꽃처럼 빛나는 것은 테두리 없이 따로 찍어 뒤·앞으로 겹친다"""
    sc = bpy.context.scene
    if not soft:
        return style.render_to(path)
    solids = [o for o in bpy.data.objects if o.type == 'MESH' and o not in soft and o.name != 'ground']
    for o in soft:
        o.hide_render = True
    style.render_to(path)
    a = load(path)
    for o in soft:
        o.hide_render = False
    for o in solids:         # 물건은 가리개로만 (뒤에 있는 불꽃은 가려진다)
        o.is_holdout = True
    sc['outline'] = False
    style.render_to(path)
    b = load(path)
    k = b[..., 3:4]
    al = k + a[..., 3:4] * (1 - k)
    rgb = (b[..., :3] * k + a[..., :3] * a[..., 3:4] * (1 - k)) / np.maximum(al, 1e-5)
    save(path, np.concatenate([rgb, al], 2))


def load(p):
    im = bpy.data.images.load(p, check_existing=False)
    w, h = im.size
    a = np.array(im.pixels[:], np.float32).reshape(h, w, 4)
    bpy.data.images.remove(im)
    return a


def save(p, a):
    h, w = a.shape[:2]
    im = bpy.data.images.new('o', w, h, alpha=True)
    im.pixels = a.astype(np.float32).ravel()
    im.filepath_raw, im.file_format = p, 'PNG'
    im.save()


# 게임용 움직임: 묶음 → {장면: (장 수, 만드는 법(i, t), 폭, 높이, 발밑, 1칸 픽셀(게임 1배), 굽는 배율)}. t = 0~1
FANS = (-90, -45, 0, 45, 90)
SEQ = {
    'coffin': {'up': (9, lambda i, t: coffin('rise', max(0.06, t)), 280, 280, 74, 112, 1.25), 'open': (7, lambda i, t: coffin('open', (i + 1) / 7), 280, 280, 74, 112, 1.25)},
    'meteor': {'fall': (4, lambda i, t: meteor('fall', i / 4), 250, 250, 40, 95, 1.25), 'hit': (8, lambda i, t: meteor('hit', t), 240, 200, 66, 95, 1.25)},
    'fan': {f'd{j}': (5, lambda i, t, q=q: fan(q, (0.14, 0.33, 0.49, 0.65, 0.8)[i]), 720, 560, 220, 281, 0.55) for j, q in enumerate(FANS)},
    'ice': {'wall': (8, lambda i, t: ice('lean', i * 45), 170, 200, 40, 112, 1.25), 'ground': (6, lambda i, t: ice('ground', (i + 1) / 6), 160, 110, 46, 55, 1.5),
            'spike': (4, lambda i, t: ice('spike', i), 110, 110, 24, 84, 1.25), 'mist': (3, lambda i, t: ice('mist', i), 220, 130, 10, 80, 0.8)},
    'root': {'up': (8, lambda i, t: roots('full', (i + 1) / 8), 210, 190, 46, 80, 1.25)},
    'hand': {'up': (9, lambda i, t: hands('all', max(0.05, t)), 230, 215, 64, 104, 1.25), 'one': (8, lambda i, t: hands('one', max(0.05, t)), 90, 120, 26, 78, 1.25)},
    'hook': {'meat': (1, lambda i, t: hook('butcher', t_chain=False), 180, 110, 2, 95, 1.4), 'rift': (1, lambda i, t: hook('rift', t_chain=False), 180, 110, 2, 95, 1.4),
             'mlink': (2, lambda i, t: hook('butcher', i), 30, 40, 2, 95, 1.6), 'rlink': (2, lambda i, t: hook('rift', i), 30, 40, 2, 95, 1.6)},
    'fruit': {'sit': (7, lambda i, t: fruit('sit', t), 110, 100, 26, 84, 1.25), 'pop': (6, lambda i, t: fruit('pop', max(0.06, t)), 230, 180, 56, 84, 1.25), 'coil': (6, lambda i, t: coil(t), 100, 110, 26, 84, 1.25)},
    'pot': {'boil': (8, lambda i, t: pot('boil', i / 8), 130, 150, 34, 92, 1.25), 'break': (6, lambda i, t: pot('break', max(0.05, t)), 230, 180, 56, 92, 1.25), 'splat': (6, lambda i, t: fruit('pop', max(0.06, t), False), 230, 180, 56, 84, 1.0), 'blob': (3, lambda i, t: blob(i), 50, 60, 8, 92, 1.25)},
    'bubble': {'float': (8, lambda i, t: bubble('float', i / 8), 100, 110, 14, 92, 1.5), 'trap': (8, lambda i, t: bubble('trap', i / 8), 100, 110, 14, 92, 2), 'pop': (6, lambda i, t: bubble('pop', max(0.08, t)), 180, 150, 44, 92, 1.25),
               'orb': (6, lambda i, t: bubble('orb', i / 6), 90, 120, 6, 92, 1.5), 'splash': (6, lambda i, t: splash(max(0.06, t)), 230, 180, 56, 84, 1.25)},
    'spring': {'hole': (6, lambda i, t: spring('hole', i / 6), 130, 90, 36, 84, 1.25), 'jet': (8, lambda i, t: spring('jet', max(0.07, t)), 150, 200, 44, 84, 1.25)},
    'axe': {'spin': (10, lambda i, t: sandaxe(i / 10), 250, 170, 50, 95, 1.25)},
    'floor': {'crack': (7, lambda i, t: floor('crack', t), 220, 160, 82, 51, 1.6), 'fall': (8, lambda i, t: floor('fall', max(0.05, t)), 220, 160, 82, 51, 1.6)},
    'blade': {'lit': (5, lambda i, t: bladeshard(i, True), 150, 130, 36, 51, 1.6), 'dark': (5, lambda i, t: bladeshard(i, False), 150, 130, 36, 51, 1.6), 'fly': (5, lambda i, t: bladeshard(i, True, True), 110, 110, 15, 51, 1.6)},
    'ball': {f'd{j}': (10, lambda i, t, q=q: sandball(q, i / 10), 140, 130, 26, 51, 1.5) for j, q in enumerate(FANS)},
    'wrap': {s: (1, lambda i, t, s=s: wrap(s), 332, 56, 28, 332 / WRAP_LEN, 1.5) for s in ('loose', 'tight')},
    'mirror': {'up': (6, lambda i, t: mirror('up', (i + 1) / 6), 130, 200, 30, 88, 1.25), 'break': (6, lambda i, t: mirror('break', t), 210, 200, 44, 88, 1.25), 'lance': (1, lambda i, t: icelance(), 310, 110, 18, 84, 1.5)},
    'boulder': {'fly': (8, lambda i, t: iceboulder('fly', i / 8), 130, 130, 16, 70, 1.25), 'sit': (1, lambda i, t: iceboulder('sit', 0), 140, 130, 34, 70, 1.5), 'break': (7, lambda i, t: iceboulder('break', t), 260, 190, 66, 70, 1.25)},
    'ray': {'glow': (1, lambda i, t: ray(), 434, 60, 30, 434 / RAY_LEN, 1.5)},
    'blaze': {'burn': (8, lambda i, t: blaze('burn', i / 8), 120, 130, 30, 84, 1.0), 'seed': (6, lambda i, t: blaze('seed', i / 6), 100, 150, 10, 84, 1.25)},
    'gate': {'up': (7, lambda i, t: hellgate('up', (i + 1) / 7), 200, 220, 40, 84, 1.0), 'burn': (6, lambda i, t: hellgate('burn', i / 6), 200, 220, 40, 84, 1.0)},
    'edict': {'dim': (1, lambda i, t: edict(False), 164, 164, 82, 51, 1.5), 'lit': (1, lambda i, t: edict(True), 164, 164, 82, 51, 1.5), 'fall': (1, lambda i, t: execution('fall'), 110, 330, 20, 84, 1.25), 'stuck': (1, lambda i, t: execution('stuck'), 130, 290, 36, 84, 1.25)},
    'guard': {'up': (8, lambda i, t: guard('up', max(0.07, t)), 220, 210, 62, 92, 1.8), 'eye': (7, lambda i, t: guard('eye', t), 220, 210, 62, 92, 1.8)},
    'twister': {'spin': (9, lambda i, t: twister(i / 9), 150, 200, 26, 84, 1.25)},
    'fog': {'puff': (4, lambda i, t: miasma(i), 250, 170, 24, 80, 0.8)},
}


def ground(hole=None):
    """땅: 속에 묻힌 것을 가린다. hole = 가운데 뚫린 네모의 반쪽 (꺼지는 바닥)"""
    h = hole if isinstance(hole, float) else 0
    R = 15
    for x0, x1, y0, y1 in ((-R, -h, -R, R), (h, R, -R, R), (-h, h, -R, -h), (-h, h, h, R)) if h else ((-R, R, -R, R),):
        o = NM.mesh('ground', [V((x0, y0, 0)), V((x1, y0, 0)), V((x1, y1, 0)), V((x0, y1, 0))], [(0, 1, 2, 3)], solid('ground', (0, 0, 0)), smooth=False)
        o.is_holdout = True
        o.visible_shadow = o.visible_diffuse = o.visible_glossy = False


def bake(out, names, skip):
    for g, seqs in SEQ.items():
        for s, (n, fn, w, h, foot, px, res) in seqs.items():
            if names != 'all' and not any(q in (g, f'{g}.{s}') for q in names.split(',')):
                continue
            for i in range(n):
                p = os.path.join(out, f'{g}_{s}_{i}.png')
                if skip and os.path.exists(p):
                    continue
                mobs.stage(res, 20)
                style.STYLE['outline']['thickness'] = 0.8      # 작은 그림이라 테두리는 가늘게
                bpy.context.scene.cycles.transparent_max_bounces = 128
                frame(fn(i, i / max(1, n - 1)), px, w, h, foot)
                shoot(p, [o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0].name.startswith('glow')])
                print('OUT', g, s, i, flush=True)


def pack(out, dst):
    """묶음마다 한 장(webp)으로. 장면 이름 = <장면>_<번호>, meta.seq = 장 수·칸·발밑·배율"""
    os.makedirs(dst, exist_ok=True)
    for g, seqs in SEQ.items():
        if not all(os.path.exists(os.path.join(out, f'{g}_{s}_{i}.png')) for s, q in seqs.items() for i in range(q[0])):
            print('SKIP', g)
            continue
        items = []
        for s, (n, fn, w0, h0, foot, px, res) in seqs.items():
            for i in range(n):
                a = load(os.path.join(out, f'{g}_{s}_{i}.png'))[::-1]
                al = a[..., 3]
                h, w = al.shape
                if max(al[0].max(), al[:, 0].max(), al[:, -1].max(), al[-1].max()) > 0.25:
                    print('CLIP', g, s, i)
                ys, xs = np.where(al > 0.02)
                y0, y1, x0, x1 = max(0, ys.min() - 1), min(h, ys.max() + 2), max(0, xs.min() - 1), min(w, xs.max() + 2)
                items.append((f'{s}_{i}', a[y0:y1, x0:x1], int(x0), int(y0), w, h))
        items.sort(key=lambda q: -q[1].shape[0])
        area = sum(q[1].shape[0] * q[1].shape[1] for q in items)
        W = min(2048, max(max(q[1].shape[1] for q in items) + 2, int(math.sqrt(area * 1.12))))
        x = y = row = 0
        fr, put = {}, []
        for nm, a, x0, y0, w, h in items:
            ah, aw = a.shape[:2]
            if x + aw + 1 > W:
                x, y, row = 0, y + row + 1, 0
            put.append((x, y, a))
            fr[nm] = {'frame': {'x': x, 'y': y, 'w': aw, 'h': ah}, 'rotated': False, 'trimmed': True, 'spriteSourceSize': {'x': x0, 'y': y0, 'w': aw, 'h': ah}, 'sourceSize': {'w': w, 'h': h}}
            x += aw + 1
            row = max(row, ah)
        H = y + row + 1
        c = np.zeros((H, W, 4), np.float32)
        for x, y, a in put:
            c[y:y + a.shape[0], x:x + a.shape[1]] = a
        im = bpy.data.images.new('page', W, H, alpha=True)
        im.pixels = c[::-1].ravel()
        im.file_format = 'WEBP'
        im.filepath_raw = os.path.join(dst, f'bfx_{g}.webp')
        im.save(quality=88)
        seq = {s: {'n': q[0], 'foot': round(q[4] / q[3], 4), 's': round(1 / q[6], 4)} for s, q in seqs.items()}
        json.dump({'frames': fr, 'meta': {'image': f'bfx_{g}.webp', 'size': {'w': W, 'h': H}, 'scale': '1', 'seq': seq}}, open(os.path.join(dst, f'bfx_{g}.json'), 'w'), separators=(',', ':'))
        print('PACK', g, W, H, len(fr), os.path.getsize(os.path.join(dst, f'bfx_{g}.webp')) // 1024, 'KB', round(W * H * 4 / 1048576, 1), 'MB')


def main():
    av = sys.argv[sys.argv.index('--') + 1:]
    out, names = av[0], av[1]
    os.makedirs(out, exist_ok=True)
    if names.startswith('bake='):
        return bake(out, names[5:], 'skip' in av)
    if names.startswith('pack='):
        return pack(out, names[5:])
    res = next((float(a[4:]) for a in av if a.startswith('res=')), 1.6)
    os.makedirs(out, exist_ok=True)
    pick = [k for k in SHOTS if names == 'all' or any(k.startswith(n) for n in names.split(','))]
    for k in pick:
        fn, st, w, h, foot, px = SHOTS[k]
        mobs.stage(res)
        bpy.context.scene.cycles.transparent_max_bounces = 128      # 겹친 불꽃·입김이 까맣게 막히지 않게
        fn(st)
        ground()
        mobs.camera(px, w, h, foot)
        soft = [o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0].name.startswith('glow')]
        shoot(os.path.join(out, k + '.png'), soft)
        print('OUT', k, flush=True)


main()
