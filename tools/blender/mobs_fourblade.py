# 강령술사 각성기 "망자의 검령": 소환수들이 하나로 합쳐진 네 팔의 검귀 (유저 12-31).
# 위 두 팔은 휘어진 검을 한 자루씩, 아래 두 팔은 혼불을 모은다. 다리는 없고 허리 아래가 뼈가 도는 초록 회오리.
# 균열의 군주·5장 보스(망토·치마·왕관·큰 칼)와 겹치지 않게: 위가 넓고 아래가 뾰족한 몸, 뒤로 젖힌 긴 뿔, 드러난 갈비뼈.
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import mobs_boss6 as R
import mobs_spellblade as S1
import necro_minions as NM
import style
from mob_parts import W2, mul
from mobs_boss5 import glow, lit
from mobs_boss6 import fin, noise
from mobs_minion import Mats

V = Vector
D = dict
ANIMS = [('idle', 8), ('walk', 8), ('a1', 10), ('a2', 10)]
UP = V((0, 0, 1))
LIFT = 0.36        # 몸을 이만큼 띄워 회오리를 길게
HIP = 1.02         # 회오리가 몸과 만나는 높이
JUNK = 13          # 회오리에 섞여 도는 해골·뼛조각
BL = 1.42          # 쥔 곳에서 칼끝까지


def rest():
    r = {'whirl': ((0, 0, 0), (0, 0, HIP)), 'pelvis': ((0, 0, HIP), (0.0, 0, 1.14)), 'belly': ((0.0, 0, 1.14), (0.0, 0, 1.36)), 'chest': ((0.0, 0, 1.36), (0.02, 0, 1.92)),
         'neck': ((0.02, 0, 1.92), (0.09, 0, 2.06)), 'head': ((0.09, 0, 2.06), (0.14, 0, 2.3))}
    for s, y in (('L', 1), ('R', -1)):
        S, E, W = V((-0.02, 0.4 * y, 1.82)), V((-0.06, 0.58 * y, 1.42)), V((0.02, 0.66 * y, 1.03))
        r['uarm' + s], r['farm' + s], r['hand' + s] = (S, E), (E, W), (W, W + V((0, 0, -0.16)))
        S, E, W = V((0.05, 0.25 * y, 1.5)), V((-0.02, 0.46 * y, 1.24)), V((0.12, 0.5 * y, 0.95))
        r['uarm2' + s], r['farm2' + s], r['hand2' + s] = (S, E), (E, W), (W, W + V((0, 0, -0.14)))
    for i in range(JUNK):
        r[f'junk{i}'] = ((0, 0, 0), (0, 0, 0.1))
    return r


# ───────────── 검 ─────────────
def bow(x):
    """칼등 쪽(+Z)으로 휘는 정도"""
    t = max(0.0, x - 0.1) / BL
    return 0.34 * t ** 2.1


def blade(P, mat, seed):
    """검은 쇠로 된 휘어진 외날검: 날은 희고, 등은 톱니, 가운데 홈에 혼불이 흐른다. 날 = -Z"""
    n = 76
    rnd = np.random.default_rng(seed)
    dark, edge, vio, core = (np.array(P[k]) for k in ('blade', 'edge', 'violet', 'core'))
    prof = ((-1.0, 0.0), (-0.72, 0.5), (-0.1, 0.95), (0.16, 0.55), (0.42, 0.95), (1.0, 0.55), (1.0, -0.55), (0.42, -0.95), (0.16, -0.55), (-0.1, -0.95), (-0.72, -0.5))
    m = len(prof)
    nick = np.interp(np.arange(n + 1), np.linspace(0, n, 30), rnd.uniform(0, 1, 30) ** 4 * 0.02)
    vs, cs, gs = [], [], []
    for j in range(n + 1):
        x = 0.1 + (BL - 0.1) * j / n
        t = (x - 0.1) / (BL - 0.1)
        w = (0.058 + 0.05 * math.sin(math.pi * min(1.0, t * 1.02) ** 1.5) ** 1.3) * min(1.0, (1 - t) / 0.24) ** 0.7
        saw = 0.022 * ((t * 13) % 1) * (0.1 < t < 0.62)
        c = V((x - 0.1 * t * t, 0, bow(x)))
        for a, b in prof:
            z = a * w - (nick[j] * 0 if a > -1 else -nick[j]) + (saw if a == 1.0 else 0)
            vs.append((c.x, b * 0.026 * min(1.0, w / 0.03), c.z + z))
            line = 1.0 if a == 0.16 else 0.0
            rune = line * (0.55 + 0.3 * math.sin(x * 21 + seed) + 0.2 * math.sin(x * 57)) * min(1.0, t / 0.08) * max(0.0, min(1.0, (0.93 - t) / 0.15))
            e = a == -1.0
            cs.append(edge * (0.7 + 0.3 * t) if e else dark * (0.75 + 0.6 * max(0.0, -a)))
            gs.append(vio * (0.5 if e else 0.02) * (0.5 + 0.5 * t) + (vio * 1.3 + core * 0.8) * max(0.0, min(1.0, rune)))
    fs = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in range(n) for i in range(m)] + [tuple(range(m))[::-1], tuple(n * m + i for i in range(m))]
    o = NM.mesh('blade', vs, fs, mat, smooth=False)
    lit(o, np.array(vs, np.float32), np.array(cs), np.array(gs))
    return o


def hilt(P, PB, mat):
    wrap, dark = S1.K_solid('grip', P['leather']), S1.K_solid('hiltiron', mul(P['iron'], 2.0))
    C.limb(V((-0.2, 0, -0.015)), V((0.1, 0, 0)), 0.02, 0.025, wrap, sub=0, verts=8)
    C.limb(V((0.05, 0, 0)), V((0.15, 0, 0.004)), 0.04, 0.06, dark, sub=0, verts=6)
    for z, L in ((-1, 0.26), (1, 0.16)):       # 갈고리 코등이
        fin((0.1, 0, 0.02 * z), (0.35, 0, z), (1, 0, 0), L, 0.045, 0.03, mat, PB, bend=0.5, seed=3 + z)
    fin((-0.18, 0, -0.01), (-1, 0, -0.5), (0, 0, 1), 0.15, 0.03, 0.022, mat, PB, bend=0.3, seed=9)


# ───────────── 회오리 ─────────────
NH, NA = 46, 60


def wr(h):
    """회오리 반지름 (h: 0 땅 ~ 1 허리): 바닥은 뾰족, 위로 갈수록 벌어졌다가 허리에서 살짝 죈다"""
    up = min(1.0, h / 0.7)
    r = 0.03 + 0.3 * math.sin(up * math.pi / 2 * 0.96) ** 1.55
    q = max(0.0, h - 0.64) / 0.36
    return r * (1 - 0.66 * q * q * (3 - 2 * q))


def whirl(B, P, bn):
    rnd = random.Random(11)
    vio, core, deep, fire = (np.array(P[k]) for k in ('violet', 'core', 'crack', 'fire'))
    # 속기둥: 비틀린 검은 연기. 골마다 초록이 비친다
    vs, cs, gs = [], [], []
    for j in range(NH + 1):
        h = j / NH
        for i in range(NA):
            a = i / NA * W2
            g = 0.5 + 0.5 * math.sin(3 * a + 9.5 * h)
            g2 = 0.5 + 0.5 * math.sin(6 * a + 24 * h + 1)
            vs.append((math.cos(a) * wr(h), math.sin(a) * wr(h), h * HIP))
            q = g ** 3 * (0.6 + 0.4 * g2)
            cs.append(np.array(P['smoke']) * (0.45 + 1.1 * g + 0.4 * g2))
            gs.append((deep * 0.4 + vio * 0.4) * (1 - g) ** 5 * (0.25 + 0.55 * (1 - h)))
    fs = [(j * NA + i, j * NA + (i + 1) % NA, (j + 1) * NA + (i + 1) % NA, (j + 1) * NA + i) for j in range(NH) for i in range(NA)]
    o = NM.mesh('whirlcore', vs, fs, glow(K.flesh_mat('whirlskin', noise=6, mix=0.55, bump=0.7, rough=0.9, spec=0.02)))
    lit(o, np.array(vs, np.float32), np.array(cs), np.array(gs))
    B.wcore = o
    B.rigids.append([o, 'world', Matrix.Identity(4)])
    # 겉을 도는 바람 줄기: 끝이 스러지는 얇은 띠
    B.wind_, cs, fd, fs = [], [], [], []
    for i in range(112):
        kind = 0 if i < 58 else 1 if i < 90 else 2      # 0 어두운 연기, 1 초록 바람, 2 가늘고 밝은 줄
        h = rnd.uniform(0.02, 1.0) ** 0.8
        B.wind_.append(D(h=h, a=rnd.uniform(0, W2), arc=rnd.uniform(1.1, 2.4), wd=(rnd.uniform(0.05, 0.12), rnd.uniform(0.018, 0.045), rnd.uniform(0.006, 0.012))[kind], out=(rnd.uniform(1.0, 1.12), rnd.uniform(1.04, 1.45), rnd.uniform(1.08, 1.8))[kind] + 0.9 * (1 - h) ** 3 + (0.7 * (h - 0.72) if h > 0.72 else 0), up=rnd.uniform(0.03, 0.14), n=rnd.choice((1, 1, 2)), kind=kind, tilt=rnd.uniform(-0.6, 0.6)))
        b0 = len(cs)
        for j in range(17):
            q = j / 16
            for k in range(5):
                x = abs(k - 2) / 2
                f = math.sin(math.pi * q ** 0.8) ** 0.8 * (1 - x) ** (0.7, 0.9, 0.6)[kind]
                if kind == 0:
                    cs.append(np.array(P['smoke']) * (1.0 + 1.2 * (1 - x)) + deep * 0.05)
                    fd.append(0.72 * f)
                elif kind == 1:
                    cs.append(deep * 0.45 + vio * (0.2 + 0.55 * q) * (1 - 0.4 * x))
                    fd.append(0.62 * f)
                else:
                    cs.append(fire * 0.9 + core * 0.5 * q)
                    fd.append(0.95 * f)
        fs += [(b0 + j * 5 + k, b0 + j * 5 + k + 1, b0 + j * 5 + k + 6, b0 + j * 5 + k + 5) for j in range(16) for k in range(4)]
    # 허리를 감싸고 치솟는 찢긴 연기 (몸과 회오리의 이음매)
    B.petal = []
    for i in range(34):
        kind = i % 3
        B.petal.append(D(a=rnd.uniform(0, W2), ln=rnd.uniform(0.2, 0.42) if kind else rnd.uniform(0.28, 0.5), wd=(rnd.uniform(0.07, 0.12), rnd.uniform(0.03, 0.055), rnd.uniform(0.012, 0.022))[kind], r=rnd.uniform(0.95, 1.12), h=rnd.uniform(0.7, 0.92), tw=rnd.uniform(0.5, 1.1), ph=rnd.random(), n=1))
        b0 = len(cs)
        for j in range(17):
            q = j / 16
            for k in range(5):
                x = abs(k - 2) / 2
                f = min(1.0, q / 0.2) * (1 - q) ** 0.8 * (1 - x) ** 0.8
                cs.append((np.array(P['smoke']) * 1.8 + deep * 0.08, deep * 0.6 + vio * 0.35 * (1 - q), fire * 0.7 + core * 0.2)[kind])
                fd.append((0.85, 0.6, 0.8)[kind] * f)
        fs += [(b0 + j * 5 + k, b0 + j * 5 + k + 1, b0 + j * 5 + k + 6, b0 + j * 5 + k + 5) for j in range(16) for k in range(4)]
    # 땅을 쓸고 도는 고리
    B.dust = []
    for i in range(16):
        B.dust.append(D(a=rnd.uniform(0, W2), r=rnd.uniform(0.16, 0.5), arc=rnd.uniform(0.9, 2.0), wd=rnd.uniform(0.03, 0.07), n=1, z=rnd.uniform(0.01, 0.05)))
        b0 = len(cs)
        dim = i % 3 != 0
        for j in range(17):
            q = j / 16
            for k in range(5):
                f = math.sin(math.pi * q) * (1 - abs(k - 2) / 2)
                cs.append(np.array(P['smoke']) * 2.4 + deep * 0.1 if dim else deep * 0.8 + vio * 0.5)
                fd.append((0.45 if dim else 0.5) * f)
        fs += [(b0 + j * 5 + k, b0 + j * 5 + k + 1, b0 + j * 5 + k + 6, b0 + j * 5 + k + 5) for j in range(16) for k in range(4)]
    ob = NM.mesh('whirlwind', [(0, 0, 0.1)] * len(cs), fs, bpy.data.materials['glowwisp'])
    R.paint(ob, np.zeros((len(cs), 3), np.float32), np.array(cs, np.float32))
    at = ob.data.attributes.new('Fade', 'FLOAT', 'POINT')
    at.data.foreach_set('value', np.array(fd, np.float32))
    ob.visible_shadow = False
    B.windo = ob
    B.rigids.append([ob, 'world', Matrix.Identity(4)])
    # 함께 도는 해골과 뼛조각
    m, B.junk = B.mats, []
    for i in range(JUNK):
        nm = f'junk{i}'
        B.junk.append(D(nm=nm, h=(0.12, 0.3, 0.47, 0.62, 0.78)[i % 5] + rnd.uniform(-0.04, 0.04), a=i * 2.4, out=rnd.uniform(1.16, 1.42), n=1, rx=rnd.uniform(0, W2), ry=rnd.uniform(0, W2)))
        with B.rigid(nm):
            if i % 4 == 0:
                NM.skull(m, m.bone, (0, 0, 0), 0.078, (1, 0, 0), jaw=0, lit=True)
            elif i % 4 == 2:
                L = rnd.uniform(0.09, 0.13)
                NM.bone(m.bone, (-L, 0, 0), (L, 0, 0), 0.02)
            else:
                fin((-0.09, 0, 0), (1, 0, 0), (0, 0, 1), rnd.uniform(0.17, 0.26), 0.032, 0.018, bn, P['PB'], bend=0.5, seed=60 + i)


def whirl_pose(B, w, hip, tail=(0, 0, 0), puff=1.0):
    """w = 한 바퀴 도는 시각, hip = 허리 자리(행렬), tail = 꼬리(땅에 닿는 끝)가 끌리는 쪽"""
    top, foot = hip @ V((0, 0, HIP)), V(tail)
    Z = hip.to_3x3() @ UP

    def mid(h):
        k = 1 - h
        # 허리에서는 몸을 따라 곧게 내려오다가 끝은 뒤로 끌린다
        a = foot * (k ** 2) + top * (1 - k ** 2)
        s = (top - Z * (HIP * k))
        q = a.lerp(V((s.x, s.y, a.z)), 0.5 * h)
        return V((q.x + 0.025 * math.sin(w + 5 * h) * k, q.y + 0.025 * math.cos(w + 5 * h) * k, foot.z + (top.z - foot.z) * h))
    out = []
    for j in range(NH + 1):
        h = j / NH
        c = mid(h)
        for i in range(NA):
            a = i / NA * W2
            g = math.sin(3 * a + 9.5 * h)
            r = wr(h) * puff * (1 + 0.17 * g + 0.045 * math.sin(6 * a + 24 * h + 1))
            b = a + w
            out.append((c.x + math.cos(b) * r, c.y + math.sin(b) * r, c.z))
    me = B.wcore.data
    me.vertices.foreach_set('co', np.array(out, np.float32).ravel())
    me.update()
    out = []
    for o in B.wind_:
        for j in range(17):
            q = j / 16
            h = min(1.04, max(0.0, o['h'] + o['up'] * (q - 0.5)))
            c = mid(min(1.0, h))
            a = o['a'] + o['n'] * w + o['arc'] * q
            r = wr(min(1.0, h)) * o['out'] * puff
            p = c + V((math.cos(a) * r, math.sin(a) * r, o['tilt'] * r * 0.4 * math.sin(a)))
            for k in range(5):
                out.append(p + UP * o['wd'] * (k - 2) / 2 * (0.35 + 0.65 * math.sin(math.pi * q)) + V((math.cos(a), math.sin(a), 0)) * 0.3 * o['wd'] * (k - 2) / 2)
    for o in B.petal:
        P3 = []
        for j in range(17):
            q = j / 16
            h = o['h'] + (o['ln'] / HIP) * q
            c = mid(min(1.0, h)) + Z * max(0.0, h - 1) * HIP
            a = o['a'] + o['n'] * w + o['tw'] * q
            r = wr(min(1.0, o['h'] + 0.1 * q)) * o['r'] * puff * (1 - 0.35 * q) + 0.03 * math.sin(2 * w + 7 * q + o['a']) * q
            P3.append(c + V((math.cos(a) * r, math.sin(a) * r, 0)))
        for j in range(17):
            t = P3[min(j + 1, 16)] - P3[max(0, j - 1)]
            sd = t.cross(R.CAM)
            sd = sd.normalized() if sd.length > 1e-7 else V((0, 1, 0))
            q = j / 16
            out += [P3[j] + sd * o['wd'] * (1 - q) ** 0.6 * (k - 2) / 2 for k in range(5)]
    for o in B.dust:
        for j in range(17):
            q = j / 16
            a = o['a'] + o['n'] * w + o['arc'] * q
            for k in range(5):
                r = (o['r'] + o['wd'] * (k - 2) / 2) * puff
                out.append(V((foot.x + math.cos(a) * r, foot.y + math.sin(a) * r, max(0.006, foot.z) + o['z'])))
    me = B.windo.data
    me.vertices.foreach_set('co', np.array([tuple(v) for v in out], np.float32).ravel())
    me.update()
    M = {}
    for o in B.junk:
        a = o['a'] + o['n'] * w
        r = wr(o['h']) * o['out'] * puff + 0.03
        p = mid(o['h']) + V((math.cos(a) * r, math.sin(a) * r, 0.02 * math.sin(2 * w + o['a'])))
        M[o['nm']] = Matrix.Translation(p) @ Matrix.Rotation(a + math.pi / 2, 4, 'Z') @ Matrix.Rotation(o['rx'] + w, 4, 'X') @ Matrix.Rotation(0.5 * math.sin(o['ry']), 4, 'Y')
    return M


# ───────────── 몸 ─────────────
def paw(B, n, y, col, mat, q):
    """아래 두 손: 혼불을 받쳐 든 갈퀴손 (손바닥은 안쪽)"""
    w, t = B.rest[n]
    d = (t - w).normalized()
    sd = V((0, -y, 0))
    fw = V((1, 0, 0))
    B.col = col
    B.cone(n, w - d * 0.03 * q, w + d * 0.035 * q, 0.024 * q, 0.034 * q, k=0.02)
    B.ell(n, w + d * 0.06 * q, (0.04 * q, 0.02 * q, 0.042 * q), k=0.02)
    for i in range(4):
        f = 1 - i * 2 / 3
        p = w + d * 0.095 * q + fw * f * 0.033 * q
        pts, a = [p], math.radians(12 + 6 * i)
        for L, turn in ((0.05, 22), (0.042, 26), (0.062, 0)):
            p = p + (d * math.cos(a) + sd * math.sin(a) + fw * f * 0.28).normalized() * L * q
            pts.append(p)
            a += math.radians(turn)
        B.path(n, pts, [0.016 * q, 0.0145 * q, 0.012 * q, 0.0025 * q], k=0.004, col=mul(col, 1.0 + 0.25 * (i % 2)))
    a = w + d * 0.028 * q + fw * 0.034 * q
    b = a + (fw * 0.7 + d * 0.6 + sd * 0.4).normalized() * 0.05 * q
    B.path(n, [a, b, b + (d + fw * 0.2 + sd * 0.5).normalized() * 0.06 * q], [0.017 * q, 0.014 * q, 0.0025 * q], k=0.006)
    B.build(n, cell=0.0078, mat=mat, ao=(0.012, 0.9), ridge=(0.012, 1.6))


def body(P):
    B = K.Body(rest())
    J = B.rest
    m = B.mats = Mats(P)
    bone, iron, vio = P['bone'], P['iron'], P['violet']
    PB = P['PB'] = {**P, 'iron': mul(bone, 0.42), 'steel': mul(bone, 1.7)}
    flesh = glow(K.flesh_mat('sinew', noise=9, mix=0.55, bump=0.6, rough=0.55, spec=0.3))
    bn = glow(K.flesh_mat('bonearmor', noise=11, mix=0.5, bump=0.55, rough=0.62, spec=0.25))
    m.skull = style.material('mask', mul(bone, 1.5), noise_scale=9, noise_mix=0.6, dark=0.45, bump=0.6)
    pale, sin = mul(bone, 1.35), P['sinew']
    see(P)
    bz, cz, nz = J['belly'][0].z, J['chest'][0].z, J['neck'][0].z
    # ── 등뼈: 회오리에서 솟아 목까지. 마디마다 뒤로 가시
    n = 13
    for i in range(n):
        t = i / (n - 1)
        z = HIP - 0.02 + (nz + 0.02 - HIP) * t
        x = -0.02 - 0.1 * math.sin(math.pi * min(1.0, t * 1.1)) ** 1.0
        bo = 'pelvis' if z < bz else 'belly' if z < cz else 'chest'
        q = 0.062 - 0.012 * t
        B.ell(bo, (x, 0, z), (q, q * 1.12, 0.036), k=0.014, col=pale)
        for y in (1, -1):
            B.cone(bo, (x - 0.01, 0.02 * y, z), (x - 0.035, (q + 0.06) * y, z + 0.012), 0.02, 0.007, k=0.012, col=bone)
        B.cone(bo, (x - 0.03, 0, z), (x - 0.13 - 0.05 * math.sin(math.pi * t), 0, z - 0.035), 0.022, 0.003, k=0.012, col=bone)
    B.build('spine', cell=0.0095, mat=bn, ao=(0.02, 1.0), ridge=(0.014, 1.1))
    # 등뼈를 감아 오르는 힘줄 (허리가 끊겨 보이지 않게)
    for k in range(5):
        a0 = k / 5 * W2
        pts = [V((-0.07 + (0.085 + 0.09 * (1 - t) ** 2) * math.cos(a0 + 2.6 * t), (0.095 + 0.12 * (1 - t) ** 2) * math.sin(a0 + 2.6 * t), HIP - 0.06 + 0.46 * t)) for t in np.linspace(0, 1, 9)]
        for i in range(8):
            z = (pts[i].z + pts[i + 1].z) / 2
            B.cone('pelvis' if z < bz else 'belly' if z < cz else 'chest', pts[i], pts[i + 1], 0.03 - 0.0015 * i, 0.03 - 0.0015 * (i + 1), k=0.01, col=mul(sin, 1.0 + 0.4 * (k % 2)))
    B.build('waist', cell=0.011, mat=flesh, ao=(0.022, 1.0), ridge=(0.016, 1.4))
    # ── 갈비: 여섯 쌍, 앞이 벌어진 발톱처럼. 속에서 혼불이 탄다
    top = nz - 0.06
    for k in range(6):
        t = k / 5
        z = top - 0.085 * k
        wy = 0.235 + 0.075 * math.sin(math.pi * (0.32 + 0.52 * t))
        dx = 0.17 + 0.045 * math.sin(math.pi * (0.2 + 0.6 * t))
        end = (2.62, 2.66, 2.6, 2.48, 2.26, 1.95)[k]
        for y in (1, -1):
            pts = []
            for a in np.linspace(0.12, end, 11):
                f = a / math.pi
                pts.append(V((-0.075 + dx * (1 - math.cos(a)) * 0.98 - 0.06, math.sin(a) ** 0.85 * wy * y + 0.02 * y, z + 0.03 * math.sin(a) - 0.16 * f ** 1.6)))
            q = pts[-1] + (pts[-1] - pts[-2]).normalized() * 0.07 + V((0.012, 0, -0.02))
            B.path('chest', pts + [q], list(np.linspace(0.029, 0.017, 11)) + [0.002], k=0.004, col=mul(pale, 1.0 - 0.07 * k))
    for y in (1, -1):         # 빗장뼈와 어깨뼈
        B.path('chest', [V((0.17, 0.03 * y, nz - 0.03)), V((0.13, 0.2 * y, nz + 0.0)), V((-0.0, 0.41 * y, nz - 0.02))], [0.024, 0.021, 0.034], k=0.01, col=pale)
        B.cone('chest', (-0.15, 0.1 * y, nz - 0.3), (-0.1, 0.36 * y, nz - 0.06), 0.05, 0.06, k=0.03, col=bone)
    B.build('ribs', cell=0.009, mat=bn, ao=(0.02, 1.0), ridge=(0.012, 1.1))
    B.cone('chest', (-0.09, -0.3, nz - 0.1), (-0.09, 0.3, nz - 0.1), 0.055, 0.055, k=0.04, col=mul(sin, 0.9))
    for y in (1, -1):         # 등과 어깨를 잇는 검은 힘줄
        B.cone('chest', (-0.12, 0.04 * y, cz + 0.12), (-0.06, 0.34 * y, nz - 0.08), 0.05, 0.075, k=0.04, col=sin)
        B.cone('chest', (-0.1, 0.05 * y, cz + 0.02), (0.02, 0.24 * y, J['uarm2L'][0].z), 0.045, 0.05, k=0.03, col=sin)
        B.cone('chest', (-0.03, 0.04 * y, nz + 0.05), (-0.04, 0.33 * y, nz - 0.05), 0.04, 0.05, k=0.03, col=mul(sin, 1.2))
    B.cone('neck', J['neck'][0] + V((-0.02, 0, -0.03)), J['neck'][1] + V((-0.01, 0, 0.02)), 0.062, 0.05, k=0.03, col=mul(sin, 1.2))
    B.build('back', cell=0.013, mat=flesh, ao=(0.026, 1.0), ridge=(0.02, 1.4))
    # 갈비 속 불덩이
    vs, fs, cs = [], [], []
    for j in range(17):
        th = j / 16 * math.pi
        for i in range(28):
            a = i / 28 * W2
            d = V((math.sin(th) * math.cos(a), math.sin(th) * math.sin(a), math.cos(th)))
            q = 1 + 0.16 * noise(d, 2.4, 5)
            vs.append(V((0.0 + d.x * 0.1 * q, d.y * 0.135 * q, 1.67 + d.z * 0.17 * q)))
            hot = 0.5 + 0.5 * noise(d, 3.1, 1)
            edge = max(0.0, 1 - abs(d.dot(R.CAM)))
            cs.append(np.array(P['core']) * (0.1 + 0.62 * hot ** 2) * (1 - 0.8 * edge) + np.array(vio) * (0.35 + 0.35 * hot) * (1 - 0.5 * edge) + np.array(P['crack']) * 0.3)
    fs = [(j * 28 + i, j * 28 + (i + 1) % 28, (j + 1) * 28 + (i + 1) % 28, (j + 1) * 28 + i) for j in range(16) for i in range(28)]
    with B.rigid('chest'):
        o = NM.mesh('heart', vs, fs, P_.flames('glowheart', 1.0))
        R.paint(o, np.array([tuple(p) for p in vs], np.float32), np.clip(np.array(cs, np.float32), 0, 1))
    # ── 팔 넷: 뼈에 검은 힘줄이 감겼고 팔뚝에 뼈칼이 돋았다
    for k2, big in (('', 1.0), ('2', 0.78)):
        for s, y in (('L', 1), ('R', -1)):
            u, f_, h_ = 'uarm' + k2 + s, 'farm' + k2 + s, 'hand' + k2 + s
            a, b = J[u]
            c = J[f_][1]
            d = (b - a).normalized()
            ow = V((0.1, 0.95 * y, 0.25))
            ow = (ow - d * ow.dot(d)).normalized()
            B.ell(u, a + V((0.0, 0.02 * y, 0.0)), (0.095 * big, 0.088 * big, 0.1 * big), k=0.03, col=sin)
            B.cone(u, a, b, 0.078 * big, 0.056 * big, k=0.02, col=sin)
            B.ell(u, a.lerp(b, 0.48) + V((0.028, 0.012 * y, 0)) * big, (0.06 * big, 0.062 * big, 0.13 * big), k=0.02, col=mul(sin, 1.25))
            B.ell(u, a.lerp(b, 0.55) + V((-0.03, 0.01 * y, 0)) * big, (0.042 * big, 0.046 * big, 0.11 * big), k=0.02, col=mul(sin, 1.1))
            B.cone(f_, b, c, 0.066 * big, 0.042 * big, k=0.02, col=sin)
            B.ell(f_, b.lerp(c, 0.3) + V((0.018, 0.012 * y, 0)) * big, (0.052 * big, 0.05 * big, 0.11 * big), k=0.02, col=mul(sin, 1.25))
            B.build(u + 'm', cell=0.011 if not k2 else 0.0095, mat=flesh, ao=(0.022, 1.0), ridge=(0.018, 1.5))
            d2 = (c - b).normalized()
            od = V((-0.5, 0.85 * y, 0))
            od = (od - d2 * od.dot(d2)).normalized()
            B.ell(f_, b + od * 0.02 * big, (0.05 * big, 0.05 * big, 0.055 * big), k=0.012, col=pale)          # 팔꿈치뼈
            B.path(f_, [b + od * 0.05 * big, b.lerp(c, 0.5) + od * 0.055 * big, c + od * 0.03 * big], [0.026 * big, 0.022 * big, 0.026 * big], k=0.01, col=bone)
            B.build(f_ + 'b', cell=0.0092, mat=bn, ao=(0.018, 1.0), ridge=(0.012, 1.4))
            with B.rigid(f_):
                fin(b + od * 0.04 * big, od * 0.65 - d2 * 0.85, d2, 0.26 * big, 0.042 * big, 0.024, bn, PB, bend=-0.2, seed=71)
                if not k2:
                    fin(b.lerp(c, 0.4) + od * 0.06, od * 0.8 - d2 * 0.65, d2, 0.19, 0.036, 0.02, bn, PB, bend=-0.2, seed=72)
                    fin(b.lerp(c, 0.74) + od * 0.05, od * 0.8 - d2 * 0.65, d2, 0.13, 0.03, 0.018, bn, PB, bend=-0.2, seed=73)
            if not k2:       # 어깨에서 돋은 뼈칼 (갑옷 대신)
                with B.rigid(u):
                    for i, (px, py, pz, dx, dy, dz, L, wd) in enumerate(((0.05, 0.03, 0.06, 0.1, 0.55, 1.0, 0.36, 0.06), (-0.04, 0.05, 0.06, -0.35, 0.75, 1.0, 0.44, 0.068), (0.0, 0.09, 0.01, 0.0, 1.0, 0.5, 0.3, 0.055))):
                        dd = V((dx, dy * y, dz)).normalized()
                        fin(a + V((px, py * y, pz)), dd, dd.cross(R.CAM), L, wd, 0.028, bn, PB, bend=-0.3 * y, seed=30 + i)
                g = K.fist(B, s, mul(sin, 1.5), flesh, size=1.5, cell=0.009)
                with B.rigid(h_):
                    before = set(bpy.context.scene.objects)
                    hilt(P, PB, bn)
                    blade(P, B.steel if hasattr(B, 'steel') else glow_steel(B), 4 + y)
                    bpy.context.view_layer.update()
                    for o in set(bpy.context.scene.objects) - before:
                        o.matrix_world = Matrix.Translation(g) @ o.matrix_world
            else:
                paw(B, h_, y, mul(bone, 0.8), bn, 1.5)
    # ── 머리: 뼈 탈, 뒤로 길게 젖힌 뿔
    c = V((0.16, 0, 2.17))
    with B.rigid('head'):
        NM.skull(m, m.skull, c, 0.185, (1, 0, 0.12), jaw=0, fangs=1.6)
        for y in (1, -1):
            fin(c + V((0.02, 0.1 * y, -0.06)), V((0.35, 0.5 * y, -1)), V((1, 0, 0)), 0.24, 0.04, 0.022, bn, PB, bend=0.25, seed=91)      # 볼에서 내려온 뼈칼
    B.ell('head', c + V((-0.1, 0, -0.02)), (0.11, 0.1, 0.12), k=0.03, col=sin)
    for y in (1, -1):
        for (y0, z0, L, r0, up) in ((0.1, 0.09, 1.0, 0.05, 0.62), (0.115, 0.0, 0.62, 0.036, 0.16)):
            pts = []
            for t in np.linspace(0, 1, 15):
                pts.append(c + V((0.02 - 0.74 * L * math.sin(t * 1.55) + 0.05 * t, (y0 + 0.2 * L * math.sin(t * 2.3)) * y, z0 + up * L * t ** 1.25 * (1 - 0.18 * t))))
            rs = [r0 * (1 - 0.93 * t) * (1 + 0.1 * math.cos(t * 60)) for t in np.linspace(0, 1, 15)]
            B.path('head', pts, rs, k=0.006, col=mul(bone, 0.5))
    B.build('horns', cell=0.0088, mat=bn, ao=(0.016, 1.0), ridge=(0.012, 1.9))
    # ── 불: 두 손 사이의 혼불, 뒤통수에서 나부끼는 불갈기, 회오리
    S1.orb(B, P)
    mane(B, P)
    whirl(B, P, bn)
    bpy.context.scene['flame'] = 'green'
    R.rim(P)
    return B


def glow_steel(B):
    B.steel = glow(K.flesh_mat('bladesteel', noise=13, mix=0.4, bump=0.35, rough=0.34, spec=0.6))
    return B.steel


def see(P):
    """비치는 불 재질 'glowwisp' (균열의 군주 wisps 와 같은 것)"""
    m = P_.flames('glowwisp', 1.0)
    nt = m.node_tree
    e, o = [n for n in nt.nodes if n.type == 'EMISSION'][0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    at, tr, mx = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader')
    at.attribute_name = 'Fade'
    for a, b in ((at.outputs['Fac'], mx.inputs[0]), (tr.outputs[0], mx.inputs[1]), (e.outputs[0], mx.inputs[2]), (mx.outputs[0], o.inputs[0])):
        nt.links.new(a, b)


MN = 12


def mane(B, P):
    rnd = random.Random(3)
    vio, core, deep, fire = (np.array(P[k]) for k in ('violet', 'core', 'crack', 'fire'))
    B.mane, cs, fd, fs = [], [], [], []
    for i in range(30):
        big = i < 12
        B.mane.append(D(y=rnd.uniform(-1, 1), z=rnd.uniform(-0.6, 1), ln=rnd.uniform(0.42, 0.72) if big else rnd.uniform(0.24, 0.5), wd=rnd.uniform(0.05, 0.085) if big else rnd.uniform(0.018, 0.034), n=rnd.choice((1, 2)), ph=rnd.uniform(0, W2), sw=rnd.uniform(0.05, 0.11)))
        b0 = len(cs)
        for j in range(MN + 1):
            q = j / MN
            for k in range(5):
                x = abs(k - 2) / 2
                cs.append(deep * 0.55 + vio * 0.75 * (1 - q) if big else fire * 0.8 * (1 - q) + core * 0.4 * (1 - q) ** 2 * (1 - x) + vio * 0.5)
                fd.append((0.6 if big else 0.85) * (1 - x) ** 0.9 * min(1.0, q / 0.1 + 0.3) * (1 - q) ** 0.75)
        fs += [(b0 + j * 5 + k, b0 + j * 5 + k + 1, b0 + j * 5 + k + 6, b0 + j * 5 + k + 5) for j in range(MN) for k in range(4)]
    ob = NM.mesh('mane', [(0, 0, 0.1)] * len(cs), fs, bpy.data.materials['glowwisp'])
    R.paint(ob, np.zeros((len(cs), 3), np.float32), np.array(cs, np.float32))
    at = ob.data.attributes.new('Fade', 'FLOAT', 'POINT')
    at.data.foreach_set('value', np.array(fd, np.float32))
    ob.visible_shadow = False
    B.maneo = ob
    B.rigids.append([ob, 'world', Matrix.Identity(4)])


def mane_pose(B, H, w, wind, k_=1.0):
    out, wd_ = [], V(wind)
    H3 = H.to_3x3()
    for o in B.mane:
        p = H @ V((0.02, 0.075 * o['y'], 2.17 + 0.07 * o['z']))
        d = (H3 @ V((-0.8, 0.35 * o['y'], 0.55 + 0.3 * o['z']))).normalized()
        P3 = []
        for j in range(MN + 1):
            h = j / MN
            L = o['ln'] * h * k_
            P3.append(p + d * L * (1 - 0.35 * h) + UP * 0.3 * L * h + wd_ * L * 1.6 * h + V((0, 1, 0)) * o['sw'] * h * math.sin(6 * h - o['n'] * w + o['ph']) + UP * o['sw'] * 0.7 * h * math.sin(5 * h - o['n'] * w + o['ph'] + 1))
        for j in range(MN + 1):
            t = P3[min(j + 1, MN)] - P3[max(0, j - 1)]
            sd = t.cross(R.CAM)
            sd = sd.normalized() if sd.length > 1e-7 else V((0, 1, 0))
            h = j / MN
            r = o['wd'] * (0.5 + 0.5 * math.sin(math.pi * min(1.0, h * 0.9 + 0.15))) * (1 - h) ** 0.5
            out += [P3[j] + sd * r * (k - 2) / 2 for k in range(5)]
    me = B.maneo.data
    me.vertices.foreach_set('co', np.array([tuple(v) for v in out], np.float32).ravel())
    me.update()


# ───────────── 자세 ─────────────
#  R/L = 검 쥔 손 자리, aR/aL = 칼끝이 가리키는 쪽, r/l = 아래 손 자리, orb = 혼불 크기, at = 혼불 자리
Q0 = D(root=(0, 0, 0), pelvis=(0, 0, 0), belly=(4, 0, 0), chest=(6, 0, 0), neck=(4, 0, 0), head=(-10, 0, 0), tail=(-0.02, 0, 0),
       R=(0.16, -0.84, 1.6), aR=(-0.2, -0.75, 0.66), eR=(-0.5, -1, -0.55), L=(0.12, 0.84, 1.5), aL=(0.35, 0.75, 0.55), eL=(-0.5, 1, -0.55),
       r=(0.42, -0.42, 1.24), er=(-0.4, -1, -0.1), l=(0.42, 0.4, 1.22), el=(-0.4, 1, -0.1), at=(0.52, 0, 1.24), orb=1.3, wind=(-0.1, 0, 0), mane=1.0)
# 두 검으로 양옆에서 엇갈려 휩쓸기
A1 = [(0, Q0),
      (0.28, {**Q0, 'root': (-0.12, 0, 0.04), 'belly': (-6, 0, 0), 'chest': (-12, 0, 0), 'head': (2, 0, 0), 'tail': (0.05, 0, 0), 'R': (-0.18, -0.84, 1.94), 'aR': (-0.62, -0.45, 0.62), 'L': (-0.18, 0.84, 1.9), 'aL': (-0.62, 0.45, 0.62), 'orb': 0.9}),
      (0.42, {**Q0, 'root': (-0.15, 0, 0.05), 'belly': (-8, 0, 0), 'chest': (-15, 0, 0), 'head': (-4, 0, 0), 'tail': (0.08, 0, 0), 'R': (-0.24, -0.82, 2.02), 'aR': (-0.75, -0.32, 0.56), 'L': (-0.24, 0.82, 1.98), 'aL': (-0.75, 0.32, 0.56), 'orb': 0.8}),
      (0.55, {**Q0, 'root': (0.26, 0, 0.0), 'belly': (9, 0, 0), 'chest': (11, 0, 0), 'head': (-24, 0, 0), 'tail': (-0.2, 0, 0), 'R': (0.72, -0.44, 1.42), 'aR': (0.95, 0.1, -0.12), 'L': (0.7, 0.44, 1.62), 'aL': (0.95, -0.1, 0.06), 'orb': 0.6, 'wind': (-0.5, 0, 0)}),
      (0.66, {**Q0, 'root': (0.3, 0, 0.0), 'belly': (10, 0, 0), 'chest': (12, 0, 0), 'head': (-26, 0, 0), 'tail': (-0.24, 0, 0), 'R': (0.72, 0.16, 1.32), 'aR': (0.5, 0.86, -0.1), 'eR': (0.1, -1, -0.5), 'L': (0.68, -0.16, 1.66), 'aL': (0.5, -0.86, 0.1), 'eL': (0.1, 1, -0.2), 'orb': 0.6, 'wind': (-0.5, 0, 0)}),
      (0.8, {**Q0, 'root': (0.24, 0, 0.0), 'belly': (8, 0, 0), 'chest': (10, 0, 0), 'head': (-22, 0, 0), 'tail': (-0.16, 0, 0), 'R': (0.6, 0.2, 1.3), 'aR': (0.16, 0.98, -0.06), 'eR': (0.1, -1, -0.5), 'L': (0.56, -0.2, 1.64), 'aL': (0.16, -0.98, 0.12), 'eL': (0.1, 1, -0.2), 'orb': 0.8}),
      (1, Q0)]
# 혼불 터뜨리기: 두 손 사이에서 키워 머리 위로 들었다가 앞으로 내던진다
A2 = [(0, Q0),
      (0.3, {**Q0, 'root': (-0.05, 0, 0.05), 'belly': (-4, 0, 0), 'chest': (-8, 0, 0), 'head': (-4, 0, 0), 'r': (0.48, -0.34, 1.62), 'l': (0.48, 0.32, 1.62), 'at': (0.56, 0, 1.78), 'orb': 2.0, 'R': (0.0, -0.9, 1.56), 'aR': (0.1, -0.8, 0.5), 'L': (-0.05, 0.9, 1.5), 'aL': (0.1, 0.85, 0.45), 'mane': 1.2}),
      (0.46, {**Q0, 'root': (-0.1, 0, 0.08), 'belly': (-7, 0, 0), 'chest': (-13, 0, 0), 'head': (-4, 0, 0), 'r': (0.4, -0.38, 1.92), 'er': (0.4, -1, -0.5), 'l': (0.4, 0.36, 1.92), 'el': (0.4, 1, -0.5), 'at': (0.46, 0, 2.16), 'orb': 2.7, 'R': (-0.1, -0.92, 1.5), 'aR': (-0.1, -0.85, 0.4), 'L': (-0.15, 0.92, 1.46), 'aL': (-0.1, 0.9, 0.35), 'mane': 1.4}),
      (0.6, {**Q0, 'root': (0.24, 0, 0.0), 'belly': (10, 0, 0), 'chest': (12, 0, 0), 'head': (-26, 0, 0), 'tail': (-0.18, 0, 0), 'r': (0.86, -0.2, 1.4), 'l': (0.86, 0.18, 1.4), 'at': (1.02, 0, 1.46), 'orb': 2.2, 'R': (-0.15, -0.9, 1.6), 'aR': (-0.45, -0.75, 0.4), 'L': (-0.2, 0.9, 1.56), 'aL': (-0.45, 0.8, 0.36), 'wind': (-0.5, 0, 0), 'mane': 1.4}),
      (0.8, {**Q0, 'root': (0.18, 0, -0.02), 'belly': (11, 0, 0), 'chest': (12, 0, 0), 'head': (-26, 0, 0), 'tail': (-0.12, 0, 0), 'r': (0.8, -0.24, 1.36), 'l': (0.8, 0.22, 1.36), 'at': (0.86, 0, 1.4), 'orb': 0.5, 'R': (-0.05, -0.9, 1.6), 'aR': (-0.2, -0.75, 0.5), 'L': (-0.1, 0.9, 1.54), 'aL': (-0.2, 0.8, 0.46)}),
      (1, Q0)]


def basis(x, e):
    x = V(x).normalized()
    e = V(e)
    e = (e - x * e.dot(x)).normalized()
    m = Matrix((x, e, x.cross(e))).transposed()
    return m


def pose(B, act, t):
    w, sn, cs = W2 * t, math.sin, math.cos
    J = B.rest
    if act == 'walk':
        p = {**Q0, 'root': (0.06, 0.02 * sn(w), 0.03 + 0.02 * sn(w)), 'belly': (9, 0, 2 * sn(w)), 'chest': (12, 3 * cs(w), 0), 'head': (-22, -3 * cs(w), 0), 'tail': (-0.26, 0.02 * cs(w), 0), 'wind': (-0.55, 0, 0),
             'R': (0.1, -0.88, 1.56 + 0.03 * sn(w)), 'aR': (-0.3, -0.75, 0.42), 'L': (0.04, 0.88, 1.5 + 0.03 * sn(w + 0.6)), 'aL': (-0.3, 0.85, 0.36), 'mane': 1.25}
    elif act in ('a1', 'a2'):
        p = K.keys({'a1': A1, 'a2': A2}[act], t)
    else:
        p = {**Q0, 'root': (0, 0.01 * sn(w), 0.025 * sn(w)), 'belly': (4 + sn(w), 0, 0), 'chest': (6 + 1.6 * sn(w - 0.5), 0, 0), 'head': (-10 - 1.5 * sn(w - 1), 3 * sn(w), 0),
             'R': (0.16, -0.84, 1.6 + 0.03 * sn(w - 0.7)), 'L': (0.12, 0.84, 1.5 + 0.03 * sn(w - 1.1)), 'r': (0.42, -0.42, 1.24 + 0.015 * sn(w - 0.9)), 'l': (0.42, 0.4, 1.22 + 0.015 * sn(w - 0.9)), 'at': (0.52, 0, 1.24 + 0.02 * sn(w - 0.9))}
    M = {'whirl': Matrix.Identity(4)}
    p = {**p, 'root': tuple(V(p['root']) + UP * LIFT), **{k: tuple(V(p[k]) + UP * LIFT) for k in ('R', 'L', 'r', 'l', 'at')}}
    M['pelvis'] = Matrix.Translation(V(p['root'])) @ K.around(J['pelvis'][0], K.euler(*p['pelvis']))
    for n, up in (('belly', 'pelvis'), ('chest', 'belly'), ('neck', 'chest'), ('head', 'neck')):
        M[n] = M[up] @ K.around(J[n][0], K.euler(*p[n]))
    at = V(p['at'])
    for k2 in ('', '2'):
        for s in 'LR':
            u, f_, h_ = 'uarm' + k2 + s, 'farm' + k2 + s, 'hand' + k2 + s
            a, b = J[u]
            c = J[f_][1]
            key = s if not k2 else s.lower()
            sh = M['chest'] @ a
            el, wr_ = K.ik(sh, V(p[key]), (b - a).length, (c - b).length, V(p['e' + key]))
            M[u] = K.swing(M['chest'], a, b, sh, el)
            M[f_] = K.swing(M[u], b, c, el, wr_)
            fd = (wr_ - el).normalized()
            if not k2:
                aim = V(p['a' + s])
                R0 = basis((1, 0, 0), (0, 0, -1))
                flat = aim.normalized().cross(R.CAM)
                flat = -flat if flat.dot(fd + V((0, 0, -0.4))) < 0 else flat
                R1 = basis(aim, flat + fd * 0.25)
                M[h_] = Matrix.Translation(wr_) @ (R1 @ R0.transposed()).to_4x4() @ Matrix.Translation(-c)
            else:              # 손바닥이 혼불을 보게
                y = 1 if s == 'L' else -1
                to = (at - wr_).normalized()
                R0 = basis((0, 0, -1), (0, -y, 0))
                R1 = basis((to * 0.55 + UP * 0.25 + fd * 0.6).normalized(), to)
                M[h_] = Matrix.Translation(wr_) @ (R1 @ R0.transposed()).to_4x4() @ Matrix.Translation(-c)
    q = p['orb'] * (1 + 0.05 * sn(3 * w))
    S1.orb_pose(B, at, q, w * 2, V(p['wind']) * 0.6)
    mane_pose(B, M['head'], w, p['wind'], p['mane'])
    M.update(whirl_pose(B, w, M['pelvis'], p['tail']))
    return M


MOBS = {'fourblade_necro': D(make=body, pose=pose, tall=190, frame=(520, 400, 80), anims=ANIMS, out=1.5, face=None,
                             pal=D(bone=(0.5, 0.45, 0.34), cloth=(0.02, 0.035, 0.03), magic=(0.12, 0.95, 0.4), iron=(0.02, 0.03, 0.028), steel=(0.3, 0.38, 0.33), crack=(0.01, 0.42, 0.14), core=(0.5, 1.0, 0.62), leather=(0.03, 0.028, 0.024),
                                   sinew=(0.028, 0.042, 0.036), smoke=(0.012, 0.024, 0.02), blade=(0.035, 0.05, 0.045), edge=(0.62, 0.78, 0.68), violet=(0.05, 0.75, 0.26), fire=(0.2, 0.85, 0.4), eye=(0.2, 1.0, 0.45), rim=0.14))}
