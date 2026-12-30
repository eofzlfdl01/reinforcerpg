# 강령술사 각성기 "망자의 마검사": 소환수들이 하나로 합쳐진 모습. 검은 손에 들고 휘두르고, 왼손으로는 초록 혼불 마법을 쓴다 (유저 12-30).
# 갈비뼈 갑옷 속에서 혼불이 타고, 오른 어깨는 뿔 난 골렘의 두개골, 머리는 뼈 왕관을 쓴 해골. 균열의 군주(보라·부서진 대검·검은 쇠)와 헷갈리지 않게 초록·날씬한 불타는 검·뼈.
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import mobs_boss6 as R
import necro_minions as NM
from mob_parts import W2, mul
from mobs_boss5 import glow, lit
from mobs_boss6 import fin, noise, plate
from mobs_minion import Mats

V = Vector
D = dict
ANIMS = [('idle', 12), ('walk', 16), ('a1', 12), ('a2', 14)]
BL = 1.78          # 쥔 곳에서 칼끝까지


def half(x, sg=1):
    """검의 반 너비: 날씬하고 끝으로 갈수록 살짝 넓어졌다 뾰족해진다"""
    t = max(0.0, min(1.0, x / BL))
    return (0.062 + 0.034 * math.sin(math.pi * min(1.0, t * 1.1)) ** 2) * min(1.0, (1 - t) / 0.2) ** 0.75


def blade(P, mat):
    """검은 쇠에 초록 글자가 타는 길고 날씬한 검"""
    n = 90
    prof = ((-1, 0), (-0.62, 0.55), (-0.2, 0.8), (0, 0.45), (0.2, 0.8), (0.62, 0.55), (1, 0), (0.62, -0.55), (0.2, -0.8), (0, -0.45), (-0.2, -0.8), (-0.62, -0.55))
    m = len(prof)
    dark, edge, vio, core = np.array(P['blade']), np.array(P['edge']), np.array(P['violet']), np.array(P['core'])
    rnd = np.random.default_rng(4)
    nick = np.interp(np.arange(n + 1), np.linspace(0, n, 34), rnd.uniform(0, 1, 34) ** 5 * 0.014)
    vs, cs, gs = [], [], []
    for j in range(n + 1):
        x = 0.14 + (BL - 0.14) * j / n
        h = half(x)
        for a, b in prof:
            w = h * a - math.copysign(nick[j], a) * (abs(a) == 1)
            vs.append((x, b * 0.021 * min(1, h / 0.03), w))
            e = abs(a) == 1
            rune = (1.0 if a == 0 else 0.16) * (0.5 + 0.28 * math.sin(x * 23) + 0.2 * math.sin(x * 61 + 1)) * min(1.0, (x - 0.14) / 0.1, max(0.0, (BL * 0.9 - x) / 0.25)) if abs(a) < 0.3 else 0
            cs.append(edge if e else dark * (0.8 + 0.5 * abs(a)))
            gs.append(vio * (0.55 if e else 0.03) * (0.6 + 0.4 * x / BL) + (vio * 1.5 + core * 0.9) * max(0.0, min(1.0, rune)))
    fs = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in range(n) for i in range(m)] + [tuple(range(m))[::-1], tuple(n * m + i for i in range(m))]
    o = NM.mesh('blade', vs, fs, mat, smooth=False)
    lit(o, np.array(vs, np.float32), np.array(cs), np.array(gs))
    return o


TN = 9             # 손 위 불꽃 한 갈래의 마디 수


def orb(B, P):
    """왼손 위에서 타는 혼불: 흰 속불 둘레로 초록 불길이 감아 오른다. 자리는 장면마다 orb_pose 가 잡는다"""
    rnd = random.Random(7)
    vio, core, deep = np.array(P['violet']), np.array(P['fire']), np.array(P['crack'])
    B.orb, cs, fd, fs = [], [], [], []
    for i in range(46):
        big = i < 14
        B.orb.append(D(a=rnd.uniform(0, W2), e=rnd.uniform(-0.9, 1.0), ln=rnd.uniform(0.3, 0.44) if big else rnd.uniform(0.14, 0.32), wd=rnd.uniform(0.06, 0.09) if big else rnd.uniform(0.02, 0.042), n=rnd.choice((1, 2)), ph=rnd.random(), sw=rnd.uniform(0.015, 0.05), r=rnd.uniform(0.02, 0.05) if big else rnd.uniform(0.03, 0.085)))
        b0 = len(cs)
        for j in range(TN + 1):
            q = j / TN
            for k in range(5):
                x = abs(k - 2) / 2
                cs.append((deep * 0.5 + vio * 0.75 * (1 - q)) if big else (core * 0.7 * (1 - q) ** 2 * (1 - x) + vio * (0.6 + 0.7 * (1 - q))))
                fd.append((0.42 if big else 0.7) * (1 - x) ** 1.1 * min(1.0, q / 0.2 + 0.25) * (1 - q) ** 0.7)
        fs += [(b0 + j * 5 + k, b0 + j * 5 + k + 1, b0 + j * 5 + k + 6, b0 + j * 5 + k + 5) for j in range(TN) for k in range(4)]
    b0 = len(cs)                 # 둥근 속불
    for j in range(7):
        q = j / 6
        for k in range(20):
            cs.append(core * 1.1 * (1 - q) ** 1.5 + vio * 1.0)
            fd.append(0.8 * (1 - q) ** 1.6)
    fs += [(b0 + j * 20 + k, b0 + j * 20 + (k + 1) % 20, b0 + (j + 1) * 20 + (k + 1) % 20, b0 + (j + 1) * 20 + k) for j in range(6) for k in range(20)]
    ob = NM.mesh('orbfire', [(0, 0, 0.1)] * len(cs), fs, bpy.data.materials['glowwisp'])
    R.paint(ob, np.zeros((len(cs), 3), np.float32), np.array(cs, np.float32))
    at = ob.data.attributes.new('Fade', 'FLOAT', 'POINT')
    at.data.foreach_set('value', np.array(fd, np.float32))
    ob.visible_shadow = False
    B.orbo = ob
    B.rigids.append([ob, 'world', Matrix.Identity(4)])


def orb_pose(B, at, q, w, wind):
    up, wind, out = V((0, 0, 1)), V(wind), []
    sx = up.cross(R.CAM).normalized()
    sy = R.CAM.cross(sx).normalized()
    for o in B.orb:
        life = (w / W2 * o['n'] + o['ph']) % 1
        g = math.sin(math.pi * life) ** 0.6 * q
        a = o['a'] + 1.6 * life
        r = o['r'] * q
        c = at + V((math.cos(a) * r, math.sin(a) * r, (0.02 + 0.05 * o['e'] + 0.16 * life) * q))
        P3 = []
        for j in range(TN + 1):
            h = j / TN
            P3.append(c + up * o['ln'] * g * h - V((math.cos(a), math.sin(a), 0)) * r * 0.8 * h * h + wind * (o['ln'] * 1.6 * g * h ** 1.4) + sx * o['sw'] * q * math.sin(h * 6 - o['n'] * w + o['a']) * h)
        for j in range(TN + 1):
            t = P3[min(j + 1, TN)] - P3[max(0, j - 1)]
            sd = t.cross(R.CAM)
            sd = sd.normalized() if sd.length > 1e-7 else sx
            h = j / TN
            wd = o['wd'] * g * (0.45 + 0.55 * math.sin(math.pi * min(1.0, h * 0.85 + 0.2))) * (1 - h) ** 0.5
            out += [P3[j] + sd * wd * (k - 2) / 2 for k in range(5)]
    c = at + V((0, 0, 0.05 * q)) + R.CAM * 0.02
    for j in range(7):
        r = 0.115 * q * (j / 6 + 0.001)
        out += [c + sx * r * math.cos(k / 20 * W2) + sy * r * 1.15 * math.sin(k / 20 * W2) for k in range(20)]
    me = B.orbo.data
    me.vertices.foreach_set('co', np.array([tuple(v) for v in out], np.float32).ravel())
    me.update()


def hilt(P, PB, mat):
    """손잡이: 가죽 감은 자루, 날 쪽으로 휜 뼈 코등이 한 쌍, 끝에 작은 혼불 구슬"""
    wrap, dark = K_solid('grip', P['leather']), K_solid('hiltiron', mul(P['iron'], 2.0))
    C.limb(V((-0.26, 0, 0)), V((0.1, 0, 0)), 0.021, 0.025, wrap, sub=0, verts=8)
    for x in (-0.25, -0.1, 0.05):
        C.limb(V((x - 0.012, 0, 0)), V((x + 0.012, 0, 0)), 0.031, 0.031, dark, sub=0, verts=6)
    C.limb(V((0.05, 0, 0)), V((0.17, 0, 0)), 0.045, 0.064, dark, sub=0, verts=6)
    C.ball((-0.28, 0, 0), 0.036, dark, sub=1)
    for y in (1, -1):
        fin((0.09, 0, 0.02 * y), (0.2, 0, y), (1, 0, 0), 0.36, 0.055, 0.034, mat, PB, bend=0.5, seed=3 + y)
        C.ball((0.115, 0.045 * y, 0), 0.024, C.emission('glowhilt', P['core'], 1.0), scale=(1.5, 0.6, 0.8), sub=1)


def K_solid(name, c):
    return R.solid(name, c, noise_scale=20)


def body(P):
    R.BL, R.half = BL, half        # 불꽃이 이 검의 길이·너비를 따라 붙게
    B = K.Body(R.knight_rest())
    J = B.rest
    m = Mats(P)
    iron, steel, vio, bone = P['iron'], P['steel'], P['violet'], P['bone']
    PB = {**P, 'iron': mul(bone, 0.42), 'steel': mul(bone, 1.7)}         # 뼈로 만든 가시·날개
    dark = glow(K.flesh_mat('castiron', noise=9, mix=0.45, bump=0.3, rough=0.5, spec=0.4))
    bn = glow(K.flesh_mat('bonearmor', noise=11, mix=0.5, bump=0.55, rough=0.62, spec=0.25))
    cloth = glow(P_.cloth_mat('robecloth'))
    old, pale = mul(bone, 0.62), mul(bone, 1.1)
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    H = nz - cz
    top, bot = nz + 0.0, cz - 0.05

    def bust(u, v, off=0.0):
        g = u * 2.3
        w = math.sin(math.pi * min(1.0, 0.25 + v * 0.95)) ** 0.6
        rx, ry = 0.142 + 0.05 * w + off, 0.19 + 0.085 * w - 0.04 * v + off
        zt = top - 0.06 * math.exp(-(u / 0.3) ** 2)
        return V((0.005 + rx * math.cos(g), ry * math.sin(g), zt * (1 - v) + (bot + 0.06 * abs(u)) * v))

    # ── 가슴: 갈비뼈를 엮은 흉갑, 그 속에서 혼불이 탄다
    n, k_, vs, cs = 26, 48, [], []
    for j in range(n + 1):
        for i in range(k_ + 1):
            u, v = (i / k_ * 2 - 1) * 0.8, 0.02 + 0.96 * j / n
            vs.append(bust(u, v, -0.022))
            q = 0.5 + 0.5 * noise(vs[-1], 15, 2)
            hot = math.exp(-((u / 0.42) ** 2 + ((v - 0.42) / 0.36) ** 2))
            cs.append(np.array(P['crack']) * (0.35 + 0.5 * q) + (np.array(P['core']) * 1.0 + np.array(vio) * 0.5) * hot * (0.6 + 0.5 * q))
    with B.rigid('chest'):
        o = NM.mesh('heart', vs, [(j * (k_ + 1) + i, j * (k_ + 1) + i + 1, (j + 1) * (k_ + 1) + i + 1, (j + 1) * (k_ + 1) + i) for j in range(n) for i in range(k_)], P_.flames('glowheart', 1.0))
        R.paint(o, np.array([tuple(p) for p in vs], np.float32), np.clip(np.array(cs, np.float32), 0, 1))
    B.col = mul(iron, 0.8)
    B.ell('chest', (-0.06, 0, cz + H * 0.5), (0.1, 0.21, H * 0.62), k=0.03)
    B.cone('chest', (-0.04, -0.24, nz - 0.08), (-0.04, 0.24, nz - 0.08), 0.085, 0.085, k=0.05)
    B.cone('belly', (0.0, 0, bz), (0.0, 0, cz + 0.02), 0.125, 0.135, k=0.03)
    B.build('torso', cell=0.013, mat=dark, ao=(0.026, 1.0), ridge=(0.02, 1.4))
    for k in range(5):
        for y in (1, -1):
            v0 = 0.06 + 0.185 * k
            stop = 0.1 + (0.34 if (k, y) in ((3, -1), (4, 1)) else 0.03 * k)
            us = np.linspace(0.98, stop, 9)
            pts = [bust(u * y, min(1.02, v0 + 0.13 * (1 - u) ** 1.3), 0.014 + 0.016 * (1 - u)) for u in us]
            B.col = mul(bone, 0.95 - 0.05 * k)
            B.path('chest', pts, list(np.linspace(0.031, 0.0165, 9)), k=0.003)
            if stop > 0.35:          # 부러진 갈비
                B.cone('chest', pts[-1], pts[-1] + (pts[-1] - pts[-2]).normalized() * 0.07, 0.021, 0.002, k=0.004)
    B.col = pale
    for i in range(5):               # 가슴뼈: 아래로 갈수록 좁은 칼 모양
        a, b = bust(0, 0.14 + 0.15 * i, 0.03), bust(0, 0.27 + 0.15 * i, 0.034)
        B.cone('chest', a, b, 0.032 - 0.004 * i, 0.027 - 0.004 * i, k=0.008)
    for y in (1, -1):
        B.path('chest', [bust(0.04 * y, 0.05, 0.028), bust(0.3 * y, 0.0, 0.035), V((-0.01, 0.31 * y, nz - 0.03))], [0.032, 0.026, 0.034], k=0.008)
    B.build('ribs', cell=0.0088, mat=bn, ao=(0.02, 1.0), ridge=(0.012, 1.1))
    # ── 배: 등뼈 마디 같은 겹판
    for i in range(3):
        z0 = cz + 0.0 - i * 0.07
        f = lambda u, v, z0=z0, i=i: V((0.012 + (0.16 - 0.008 * i + 0.02 * v + 0.03 * max(0.0, 1 - abs(u) * 4)) * math.cos(u * 1.9), (0.195 - 0.01 * i + 0.02 * v) * math.sin(u * 1.9), z0 - 0.09 * v - 0.05 * v * math.exp(-(u * 1.9 / 0.4) ** 2)))  # noqa: E731
        plate(B, 'belly' if i < 2 else 'pelvis', f, 40, 7, mul(iron, 1.5), mul(bone, 0.9), dark, seed=i, chip=0.3)
    # ── 높은 깃: 뼈 조각을 세운 부채꼴
    with B.rigid('chest'):
        for i in range(9):
            a = (i - 4) / 4 * 1.75 + math.pi
            p = V((-0.02 + 0.13 * math.cos(a), 0.17 * math.sin(a), nz - 0.03))
            up = 0.42 - 0.2 * abs(i - 4) / 4
            fin(p, V((0.5 * math.cos(a), 0.75 * math.sin(a), 1)), V((-math.sin(a), math.cos(a), 0)), up, 0.05, 0.02, bn, PB, bend=0.0, seed=300 + i)
    # ── 어깨: 오른쪽은 뿔 난 골렘의 두개골, 왼쪽은 뼈칼을 겹친 견갑
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        B.cone('uarm' + s, a, b, 0.082, 0.066, k=0.02, col=mul(iron, 1.0))
        B.build('rerebrace' + s, cell=0.013, mat=dark, ao=(0.022, 1.0), ridge=(0.02, 1.8))
        dn, ow = (b - a).normalized(), V((0.3, 0.9 * y, 0.1))
        ow = (ow - dn * ow.dot(dn)).normalized()
        sw = dn.cross(ow)
        for i in range(2):
            f = lambda u, v, i=i, a=a, b=b, dn=dn, ow=ow, sw=sw: a.lerp(b, 0.4 + 0.24 * i + 0.32 * v) + (ow * math.cos(u * 2.0) + sw * math.sin(u * 2.0)) * (0.094 - 0.006 * i + 0.012 * v + 0.014 * max(0.0, 1 - abs(u) * 4)) + dn * 0.06 * (1 - abs(u)) * v  # noqa: E731
            plate(B, 'uarm' + s, f, 18, 7, mul(bone, 0.62), mul(bone, 1.6), bn, seed=50 + i + (3 if y > 0 else 0), chip=0.14)
        big = 1.15 if s == 'L' else 1.0
        for i in range(3 if s == 'L' else 1):
            p0, p1 = ((-58, 26), (0, 62), (40, 98))[i]

            def f(u, v, p0=p0, p1=p1, i=i, a=a, y=y, big=big):
                g = u * 1.25
                pk = max(0.0, 1 - abs(u) * 1.5)
                h = math.radians(p0 + (p1 - p0 + 24 * pk) * v)
                q = (1.2, 1.08, 0.95)[i] * big * (1 + (0.12 + 0.2 * pk) * v ** 2 + 0.07 * max(0.0, 1 - abs(u) * 3.5))
                return a + V((0.16 * q * math.sin(g), (0.18 * q * math.cos(g) * math.sin(h)) * y, 0.005 + 0.145 * q * math.cos(g * 0.8) * math.cos(h)))
            plate(B, 'pd' + s, f, 34, 12, mul(bone, 0.72 - 0.08 * i), mul(bone, 1.7), bn, seed=20 + i + (5 if y > 0 else 0), th=0.024, chip=0.16, edge=0.13)
        with B.rigid('pd' + s):
            if s == 'L':
                for i, (px, py, pz_, dx, dy, dz, ln, wd) in enumerate(((0.07, 0.07, 0.12, 0.25, 0.75, 1.0, 0.3, 0.066), (-0.02, 0.09, 0.13, -0.1, 0.85, 1.0, 0.42, 0.08), (-0.1, 0.08, 0.09, -0.5, 0.9, 0.75, 0.34, 0.07), (0.02, 0.18, 0.04, 0.0, 1.0, 0.45, 0.3, 0.065))):
                    dd = V((dx, dy, dz)).normalized()
                    fin(a + V((px, py, pz_)) * big, dd, dd.cross(R.CAM), ln, wd, 0.026, bn, PB, bend=-0.28, seed=30 + i)
            else:
                NM.skull(m, m.bone, a + V((0.06, -0.125, 0.045)), 0.142, (1, -0.85, -0.2), jaw=0, horn=1.25, lit=False, fangs=1.5)
        # ── 팔뚝
        a, b = J['farm' + s]
        d = (b - a).normalized()
        B.ell('farm' + s, a, (0.074, 0.072, 0.072), k=0.012, col=mul(iron, 1.2))
        B.cone('farm' + s, a, b, 0.064, 0.052, k=0.014)
        B.build('vambrace' + s, cell=0.011, mat=dark, ao=(0.02, 1.0), ridge=(0.018, 2.0))
        od = V((-0.35, 0.9 * y, 0.05))
        od = (od - d * od.dot(d)).normalized()
        sd = d.cross(od)
        for i in range(2):
            f = lambda u, v, i=i, a=a, b=b, d=d, od=od, sd=sd: a.lerp(b, (0.06, 0.42)[i] + (0.46, 0.54)[i] * v) + (od * math.cos(u * 2.0) + sd * math.sin(u * 2.0)) * (0.08 + 0.004 * i + 0.022 * v + 0.016 * max(0.0, 1 - abs(u) * 4)) + d * (0.06 * (1 - abs(u)) * v)  # noqa: E731
            plate(B, 'farm' + s, f, 20, 8, mul(bone, 0.7), mul(bone, 1.7), bn, seed=60 + i + (3 if y > 0 else 0), chip=0.2)
        with B.rigid('farm' + s):
            fin(a + od * 0.05, od * 0.8 - d * 0.75, d, 0.3, 0.05, 0.026, bn, PB, bend=-0.15, seed=71)
            fin(a.lerp(b, 0.45) + od * 0.08, od * 0.7 - d * 0.75, d, 0.18, 0.036, 0.02, bn, PB, bend=-0.1, seed=72)
        # ── 다리
        a, b = J['thigh' + s]
        c = J['shin' + s][1]
        t = J['foot' + s][1]
        B.col = iron
        B.cone('thigh' + s, a, b, 0.11, 0.082, k=0.02, col=mul(iron, 0.8))
        B.cone('shin' + s, b, c, 0.08, 0.062, k=0.015)
        B.cone('foot' + s, V((c.x - 0.06, c.y, 0.045)), V((c.x + 0.05, c.y, 0.05)), 0.05, 0.062, k=0.02)
        B.cone('foot' + s, c + V((0.02, 0, -0.02)), V((t.x + 0.03, t.y, 0.036)), 0.06, 0.036, k=0.02)
        B.build('leg' + s, cell=0.0135, mat=dark, ao=(0.024, 1.0), ridge=(0.02, 1.8))
        B.col = mul(bone, 0.85)
        B.ell('shin' + s, b + V((0.045, 0, 0)), (0.07, 0.08, 0.09), k=0.01)
        B.cone('shin' + s, b + V((0.075, 0, -0.03)), c + V((0.055, 0, 0.03)), 0.034, 0.026, k=0.012)
        for i in range(3):
            B.cone('foot' + s, V((t.x - 0.03, t.y + (i - 1) * 0.035, 0.05)), V((t.x + 0.16, t.y + (i - 1) * 0.06, 0.02)), 0.03, 0.002, k=0.004)
        B.build('shinbone' + s, cell=0.0105, mat=bn, ao=(0.02, 1.0), ridge=(0.014, 1.6))
        with B.rigid('shin' + s):
            fin(b + V((0.09, 0, 0.02)), (0.5, 0.1 * y, 1), (0, 1, 0), 0.26, 0.06, 0.028, bn, PB, seed=80)
    # ── 허리: 해골을 꿴 띠와 뼈 자락
    R.robe(B, P, bz, cloth)
    for j in (1, 0):
        for y in (1, -1):
            for i, g0 in enumerate((0.75, 1.5, 2.25)):
                def f(u, v, g0=g0, j=j, y=y):
                    g = (g0 + u * (0.36 - 0.2 * v)) * y
                    r_ = 0.09 * (j + v) + 0.04 * v * v + 0.026 * max(0.0, 1 - abs(u) * 2.2)
                    return V((0.012 + (0.172 + r_) * math.cos(g), (0.207 + r_) * math.sin(g), bz - 0.13 * j - (0.14 + 0.2 * (1 - abs(u))) * v))
                plate(B, ('ts' + ('L' if y > 0 else 'R')) if i < 2 else 'pelvis', f, 16, 10, mul(bone, (0.66, 0.5)[j]), mul(bone, 1.6), bn, seed=100 + j * 7 + i + (3 if y > 0 else 0), chip=0.1, th=0.02, edge=0.15)
    B.col = mul(iron, 1.5)
    for i in range(24):
        a0, a1 = i / 24 * W2, (i + 1) / 24 * W2
        B.cone('pelvis', (0.012 + 0.16 * math.cos(a0), 0.195 * math.sin(a0), bz), (0.012 + 0.16 * math.cos(a1), 0.195 * math.sin(a1), bz), 0.03, 0.03, k=0.008)
    B.build('belt', cell=0.012, mat=dark, ao=(0.018, 1.0), ridge=(0.018, 2.0))
    with B.rigid('pelvis'):
        for a, r_ in ((0, 0.078), (0.62, 0.058), (-0.62, 0.058), (1.2, 0.05), (-1.2, 0.05)):
            NM.skull(m, m.bone, (0.03 + 0.18 * math.cos(a), 0.215 * math.sin(a), bz + 0.01), r_, (math.cos(a), math.sin(a), -0.1), jaw=0.35 if a == 0 else 0, lit=a == 0)
    R.loin(B, P, bz, cloth)
    # ── 손과 검
    g = K.fist(B, 'R', mul(bone, 0.8), bn, size=1.7, cell=0.009)
    B.grip = g
    K.fist(B, 'L', mul(bone, 0.8), bn, size=1.7, cell=0.009)
    i0, i1 = B.names.index('handL'), B.names.index('gripL')
    Wt = B.skins[-1][2]
    Wt[:, i1] += Wt[:, i0]
    Wt[:, i0] = 0
    R.claw(B, 'L', mul(bone, 0.85), bn, 1.75)
    with B.rigid('sword'):
        before = set(bpy.context.scene.objects)
        hilt(P, PB, bn)
        bpy.context.view_layer.update()
        for o in set(bpy.context.scene.objects) - before:
            o.matrix_world = Matrix.Translation(g) @ o.matrix_world
    with B.rigid('edge'):
        blade(P, glow(K.flesh_mat('bladesteel', noise=13, mix=0.4, bump=0.35, rough=0.34, spec=0.6)))
    R.cape(B, {**P, 'core': (0, 0, 0)})        # 별은 균열의 군주만
    R.mantle(B, P, nz)
    R.wisps(B, {**P, 'core': P['fire']})
    orb(B, P)
    bpy.context.scene['flame'] = 'green'
    # ── 머리: 뼈 왕관을 쓴 해골
    with B.rigid('head'):
        c = V((0.1, 0, hz + 0.15))
        NM.skull(m, m.bone, c, 0.168, (1, 0, -0.03), jaw=0.6, fangs=1.25)
        for i in range(9):
            a = (i - 4) / 4 * 2.35
            p = c + V((-0.045 + 0.145 * math.cos(a), 0.14 * math.sin(a), 0.095 + 0.012 * math.cos(a)))
            ln = (0.46, 0.25, 0.4, 0.23, 0.33)[abs(i - 4)]
            fin(p, V((-0.22 + 0.34 * math.cos(a), 0.42 * math.sin(a), 1)), V((-math.sin(a), math.cos(a), 0)), ln, 0.046, 0.024, bn, PB, bend=0.0, seed=140 + i)
    B.col = mul(bone, 0.6)
    for i in range(20):                      # 왕관 테
        a0, a1 = i / 20 * W2, (i + 1) / 20 * W2
        at = lambda a: (0.055 + 0.155 * math.cos(a), 0.15 * math.sin(a), hz + 0.24 + 0.012 * math.cos(a))  # noqa: E731
        B.cone('head', at(a0), at(a1), 0.025, 0.025, k=0.006)
    B.build('crown', cell=0.008, mat=bn, ao=(0.014, 1.0), ridge=(0.012, 1.8))
    B.drift = []
    R.rim(P)
    return B


# ───────────── 자세 ─────────────
Q0 = {**R.Q0, 'root': (0, 0, 0.0), 'pelvis': (0, 6, 0), 'belly': (-1, 0, 1), 'chest': (-3, -4, 2), 'neck': (2, 0, 0), 'head': (-8, -4, -2), 'L': (0.44, 0.36, 1.08), 'eL': (-0.5, 1, -0.5), 'wL': (-62, 0, 0), 'fkL': (0, 0, 0, 0), 'fkR': (1, -4, 17, 12),
      'aim': (0.62, -0.72, -0.34), 'edge': (0.45, 0.15, -0.9), 'drag': 0.0, 'orb': 1.0, 'burn': 0.9, 'cape': (15, 24, 0), 'wind': (-0.08, -0.03, 0)}
F1, F2 = R.F1, R.F2
OFF = (0, 0, 0, 0)
# 휩쓸기: 오른쪽 뒤로 크게 젖혔다가 왼쪽 끝까지 가로로 벤다
A1 = [(0, Q0),
      (0.22, {**Q0, 'root': (-0.08, 0, -0.08), 'pelvis': (0, -20, 0), 'belly': (0, -12, 0), 'chest': (-3, -28, 0), 'head': (-6, 48, 0), 'R': (-0.2, -0.66, 1.18), 'eR': (-1, -0.8, 0.3), 'fkR': OFF, 'aim': (-0.75, -0.6, 0.22), 'edge': (0.5, -0.7, -0.3), 'feet': F1, 'orb': 0.7, 'cape': (12, 10, 0)}),
      (0.38, {**Q0, 'root': (-0.1, 0, -0.1), 'pelvis': (0, -24, 0), 'belly': (0, -15, 0), 'chest': (-4, -34, 0), 'head': (-6, 58, 0), 'R': (-0.28, -0.64, 1.24), 'eR': (-1, -0.8, 0.3), 'fkR': OFF, 'aim': (-0.85, -0.42, 0.3), 'edge': (0.4, -0.8, -0.3), 'feet': F1, 'orb': 0.6, 'cape': (14, 8, 0)}),
      (0.5, {**Q0, 'root': (0.14, 0, -0.18), 'pelvis': (6, 0, 0), 'belly': (7, 2, 0), 'chest': (8, 2, 0), 'neck': (0, 0, 0), 'head': (-22, -2, 0), 'R': (0.72, -0.34, 1.02), 'eR': (0, -1, -0.1), 'fkR': OFF, 'aim': (0.92, -0.38, -0.08), 'edge': (0.35, 0.9, -0.1), 'feet': F2, 'orb': 0.5, 'burn': 1.5, 'cape': (44, 20, 0)}),
      (0.6, {**Q0, 'root': (0.18, 0, -0.18), 'pelvis': (6, 16, 0), 'belly': (7, 12, 0), 'chest': (8, 26, 0), 'neck': (0, 0, 0), 'head': (-20, -44, 0), 'R': (0.6, 0.34, 1.06), 'eR': (0.3, -1, -0.2), 'fkR': OFF, 'aim': (0.25, 0.96, 0.02), 'edge': (-0.9, 0.25, 0), 'feet': F2, 'L': (-0.1, 0.6, 1.1), 'orb': 0.5, 'burn': 1.5, 'cape': (30, 6, 0), 'lean': -14}),
      (0.76, {**Q0, 'root': (0.16, 0, -0.16), 'pelvis': (5, 18, 0), 'belly': (6, 13, 0), 'chest': (7, 30, 0), 'neck': (0, 0, 0), 'head': (-18, -48, 0), 'R': (0.44, 0.46, 1.1), 'eR': (0.3, -1, -0.2), 'fkR': OFF, 'aim': (-0.28, 0.94, 0.12), 'edge': (-0.9, -0.2, 0), 'feet': F2, 'L': (-0.14, 0.6, 1.08), 'orb': 0.6, 'burn': 1.2, 'cape': (18, 8, 0), 'lean': -8}),
      (1, Q0)]
# 마법: 왼손의 혼불을 머리 위로 키웠다가 앞으로 내지른다
A2 = [(0, Q0),
      (0.3, {**Q0, 'root': (-0.05, 0, 0.0), 'pelvis': (-2, 10, 0), 'belly': (-4, 8, 0), 'chest': (-10, 20, 2), 'head': (-10, -34, 0), 'L': (0.12, 0.56, 1.84), 'eL': (-0.2, 1, -0.7), 'wL': (-92, 0, 0), 'orb': 1.7, 'fkR': (1, -10, 24, 14), 'cape': (24, 30, 0), 'burn': 1.2}),
      (0.48, {**Q0, 'root': (-0.07, 0, 0.02), 'pelvis': (-3, 12, 0), 'belly': (-5, 10, 0), 'chest': (-13, 24, 2), 'head': (-10, -40, 0), 'L': (0.08, 0.56, 1.92), 'eL': (-0.2, 1, -0.7), 'wL': (-96, 0, 0), 'orb': 2.2, 'fkR': (1, -12, 27, 14), 'cape': (32, 34, 0), 'burn': 1.4}),
      (0.6, {**Q0, 'root': (0.16, 0, -0.16), 'pelvis': (8, -10, 0), 'belly': (8, -8, 0), 'chest': (12, -20, 0), 'neck': (0, 0, 0), 'head': (-28, 32, 0), 'L': (0.86, 0.12, 1.2), 'eL': (0, 1, -0.3), 'wL': (-70, 0, 0), 'orb': 1.4, 'fkR': (1, -24, 26, 10), 'feet': F2, 'cape': (50, 22, 0), 'burn': 1.4}),
      (0.82, {**Q0, 'root': (0.14, 0, -0.15), 'pelvis': (7, -9, 0), 'belly': (7, -8, 0), 'chest': (11, -18, 0), 'neck': (0, 0, 0), 'head': (-26, 30, 0), 'L': (0.82, 0.15, 1.22), 'eL': (0, 1, -0.3), 'wL': (-66, 0, 0), 'orb': 0.5, 'fkR': (1, -20, 24, 10), 'feet': F2, 'cape': (26, 14, 0), 'burn': 1.0}),
      (1, Q0)]


def pose(B, act, t):
    w, sn, cs = W2 * t, math.sin, math.cos
    if act == 'walk':
        feet, toes = {}, {}
        for s, o, y in (('L', 0, 1), ('R', 0.5, -1)):
            x, z, a = K.step(t + o, 0.3, 0.12, duty=0.6)
            feet[s], toes[s] = (x, 0.16 * y, 0.09 + z), a
        c = cs(w)
        p = {**Q0, 'root': (0.02, 0.03 * sn(w + 0.9), -0.05 + 0.024 * cs(2 * w + 2.4)), 'pelvis': (3, -8 * c, 3 * sn(w)), 'belly': (4, 5 * c, 1), 'chest': (7 + 1.5 * sn(2 * w), -6 + 7 * c, 2 - 3 * sn(w)), 'head': (-18, 4 - 4 * c, 2 * sn(w + 0.5)), 'feet': feet, 'toes': toes,
             'L': (0.42 - 0.05 * c, 0.38, 1.08 + 0.03 * sn(2 * w)), 'fkR': (1, -10 + 6 * cs(w - 0.5), 18 + 1.5 * sn(w), 10), 'aim': (0.2, -0.86, -0.4 + 0.05 * sn(w)), 'cape': (32 + 3 * sn(2 * w), 14, 0), 'sway': 7, 'wind': (-0.32, -0.04, 0), 'burn': 1.0}
    elif act in ('a1', 'a2'):
        ks = {'a1': A1, 'a2': A2}[act]
        p = K.keys(ks, t)
        p = {**p, 'cape': K.mix(p['cape'], K.keys(ks, max(0, t - 0.06))['cape'], 1 - max(0, (t - 0.9) / 0.1))}
    else:
        p = {**Q0, 'root': (0, 0.004 * sn(w), 0.006 * sn(w)), 'belly': (-1 + sn(w - 0.4), 0, 1), 'chest': (-3 + 2.0 * sn(w - 0.6), -4 + 1.5 * cs(w - 0.3), 2), 'head': (-8 - 1.5 * sn(w - 1.2), -4 + 6 * cs(w - 0.8), -2), 'L': (0.44, 0.36, 1.08 + 0.02 * sn(w - 0.9)), 'fkR': (1, -4 + sn(w - 1), 17 + 0.8 * sn(w - 0.9), 12 + 1.5 * sn(w - 1.2))}
    if act in ('idle', 'walk', 'a2'):
        e = V(p['aim']).normalized().cross(R.CAM)
        p = {**p, 'edge': tuple(e if e.z < 0 else -e)}
    M = R.knight_mats(B, p, w)
    h = M['handL']
    a, b = V(B.rest['handL'][0]), V(B.rest['handL'][1])
    palm = h @ (a + (b - a).normalized() * 0.13)
    q = p['orb'] * (1 + 0.06 * sn(3 * w))
    orb_pose(B, palm + V((0.04, -0.02, 0.07 + 0.05 * q)), q, w * 2, p.get('wind', (0, 0, 0)))
    return M


MOBS = {'spellblade_necro': D(make=body, pose=pose, boss='spellblade', tall=205, frame=(560, 470, 130), anims=ANIMS, out=1.2,
                              pal=D(bone=(0.5, 0.45, 0.34), cloth=(0.02, 0.035, 0.03), magic=(0.12, 0.95, 0.4), iron=(0.02, 0.03, 0.028), steel=(0.3, 0.38, 0.33), crack=(0.01, 0.42, 0.14), core=(0.5, 1.0, 0.62), leather=(0.03, 0.028, 0.024), cape=(0.014, 0.026, 0.022), dust=(0.008, 0.035, 0.018),
                                    robe=(0.016, 0.028, 0.025), loin=(0.016, 0.07, 0.045), deep=(0.003, 0.1, 0.04), blade=(0.035, 0.05, 0.045), edge=(0.5, 0.7, 0.58), violet=(0.05, 0.75, 0.26), fire=(0.2, 0.85, 0.4), eye=(0.2, 1.0, 0.45), rim=0.16))}
