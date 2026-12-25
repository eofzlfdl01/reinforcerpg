# 강령술사 소환수 셋 (움직이는 그림): 해골 전사 · 해골 마법사 · 뼈 골렘
# 모습은 예전 그림(necro_minions.py) 그대로, 서 있는 자세를 뼈대의 쉬는 자세로 삼아 관절마다 나눠 붙였다.
import math
import random

from mathutils import Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import necro_minions as NM
import style
from mob_parts import biped, mul

V = Vector
D = dict


class Mats:
    """necro_minions 의 도우미들이 쓰는 재질 묶음"""

    def __init__(self, P):
        self.p = P
        self.bone = style.material('bone', P['bone'], noise_scale=9, noise_mix=0.6, dark=0.45, bump=0.6)
        self.cloth = style.material('cloth', P['cloth'], noise_scale=7, noise_mix=0.5, dark=0.45, bump=0.4)
        self.dark = style.material('hole', (0.012, 0.008, 0.006), noise_mix=0.1)
        self.wood = style.material('wood', (0.16, 0.1, 0.05), noise_scale=20, noise_mix=0.5, dark=0.5, bump=0.5)
        self.eye_c = P['eye']

    def glow(self, s=2.2):
        return C.emission('glow', self.p['magic'], s)


def rest_of(pelvis, belly, chest, neck, head, top, arms, legs, foot=0.15):
    """쉬는 자세의 관절 자리 → 뼈대. arms/legs = {'L': (어깨, 팔꿈치, 손목)} / {'L': (엉덩이, 무릎, 발목)}"""
    r = {'pelvis': (pelvis, belly), 'belly': (belly, chest), 'chest': (chest, neck), 'neck': (neck, head), 'head': (head, top), 'jaw': (head, top)}
    for s in 'LR':
        a, b, c = map(V, arms[s])
        r['uarm' + s], r['farm' + s], r['hand' + s] = (a, b), (b, c), (c, c + (c - b).normalized() * 0.12)
        a, b, c = map(V, legs[s])
        r['thigh' + s], r['shin' + s], r['foot' + s] = (a, b), (b, c), (c, c + V((foot, 0, -0.05)))
    return {k: (V(a), V(b)) for k, (a, b) in r.items()}


def legs_of(B, bone, r=0.034, toe=0.15):
    for s in 'LR':
        y = 1 if s == 'L' else -1
        hp, kn = B.rest['thigh' + s]
        an = B.rest['shin' + s][1]
        with B.rigid('thigh' + s):
            NM.bone(bone, hp, kn, r)
        with B.rigid('shin' + s):
            NM.bone(bone, kn + V((0, 0.012 * y, 0)), an, r * 0.85)
            C.ball(kn + V((0.025, 0, 0)), r * 1.24, bone)
        with B.rigid('foot' + s):
            for i in range(3):
                C.limb(an + V((0, (i - 1) * 0.03, -0.02)), an + V((toe, (i - 1) * 0.05, -0.055)), 0.022, 0.008, bone, sub=0, verts=6)


# ───────────── 해골 전사 ─────────────
W_L, W_R = ((0.04, 0.2, 1.3), (0.06, 0.33, 1.09), (0.26, 0.33, 1.1)), ((0.04, -0.2, 1.3), (-0.02, -0.35, 1.1), (0.16, -0.45, 1.18))


def warrior(P):
    """앞으로 굽은 뼈 몸, 해진 두건 천과 허리 천, 녹슨 이 빠진 칼과 부서진 방패, 갈비뼈 속 청록 혼불"""
    m = Mats(P)
    bone, rust = m.bone, NM.rusty()
    B = K.Body(rest_of((0, 0, 0.66), (-0.02, 0, 0.74), (-0.05, 0, 0.92), (0.07, 0, 1.32), (0.13, 0, 1.4), (0.2, 0, 1.6), {'L': W_L, 'R': W_R},
                       {'L': ((0, 0.1, 0.63), (0.13, 0.14, 0.36), (0.09, 0.15, 0.07)), 'R': ((0, -0.1, 0.63), (0.06, -0.14, 0.36), (-0.06, -0.15, 0.07))}))
    B.lie = 0.1
    sp = [V((-0.02, 0, 0.72)), V((-0.05, 0, 0.82)), V((-0.05, 0, 0.92)), V((0, 0, 1.18)), V((0.07, 0, 1.32)), V((0.13, 0, 1.4))]
    for i, b in enumerate(('belly', 'belly', 'chest', 'chest', 'neck')):
        with B.rigid(b):
            for s in range(3):
                C.ball(sp[i].lerp(sp[i + 1], s / 3), 0.04, bone, scale=(1, 1.2, 0.62), sub=1)
    with B.rigid('pelvis'):
        C.ball((0, 0, 0.66), 0.085, bone, scale=(0.75, 1.45, 0.75))
        for k in (1, -1):
            C.ball((0.01, 0.09 * k, 0.69), 0.07, bone, scale=(0.5, 1, 1.1))
        NM.rags([(0.76, 0.1, 0.13, 0), (0.68, 0.12, 0.16, 0), (0.44, 0.15, 0.19, 0.01)], m.cloth, folds=8, depth=0.16, jag=0.2, seed=8, thick=0.01)
        C.limb((0, -0.13, 0.745), (0, 0.13, 0.745), 0.02, 0.02, m.wood, sub=0, verts=6)
    with B.rigid('chest'):
        NM.ribs(bone, (0.05, 0, 0.94), 0.3, 0.165, 0.25, n=5, r=0.021, lean=0.07, gap=0.25)
        C.ball((0.05, 0, 1.06), 0.075, m.glow(0.85), scale=(0.8, 0.9, 1.2), sub=1)
        for y in (1, -1):
            C.limb((0.1, 0.02 * y, 1.3), (0.04, 0.2 * y, 1.3), 0.02, 0.024, bone, sub=0, verts=7)
        NM.rags([(1.4, 0.1, 0.12, 0.08), (1.33, 0.17, 0.23, 0.05), (1.2, 0.2, 0.27, 0.02)], m.cloth, folds=6, depth=0.12, jag=0.16, seed=3, arc=(0.9, 5.4))
    with B.rigid('head'):
        NM.skull(m, bone, (0.2, 0, 1.52), 0.142, (1, -0.08, 0.24), jaw=0.6, tilt=0.1)
    legs_of(B, bone)
    for s in 'LR':
        a, b = B.rest['uarm' + s]
        c = B.rest['farm' + s][1]
        with B.rigid('uarm' + s):
            C.ball(a, 0.05, bone)
            NM.bone(bone, a, b, 0.028)
        with B.rigid('farm' + s):
            NM.bone(bone, b, c, 0.025)
    # 쥔 것은 손에서 앞(+x)으로 뻗게 만들고, 자세마다 aim 으로 겨눈다
    c = B.rest['farmR'][1]
    with B.rigid('handR'):
        C.ball(c, 0.046, bone)
        for i in range(3):
            C.ball(c + V(((i - 1) * 0.033, 0, 0.03)), 0.021, bone, sub=1)
        NM.jag_sword(rust, m.wood, c, (1, 0, 0), (0, 0, -1), 0.74)
    c = B.rest['farmL'][1] + V((0.05, 0, 0))
    n, u, w = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
    rnd = random.Random(5)
    with B.rigid('handL'):
        C.ball(B.rest['farmL'][1], 0.042, bone)
        for i in range(6):
            x = (i - 2.5) * 0.066
            hh = math.sqrt(max(0.004, 0.2 ** 2 - x * x))
            top, bot = hh * rnd.uniform(0.75, 1.05) * (0.45 if i == 4 else 1), hh * rnd.uniform(0.8, 1.05)
            vs = [c + u * (x + a * 0.03) + w * b + n * t for t in (0.012, -0.012) for a, b in ((-1, -bot), (1, -bot + 0.02), (1, top), (-1, top - 0.025))]
            NM.mesh('plank', vs, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], m.wood, smooth=False)
        C.ball(c + n * 0.02, 0.055, rust, sub=1)
        for i in range(11):
            a0, a1 = i / 14 * 6.283 + 1.9, (i + 1) / 14 * 6.283 + 1.9
            C.limb(c + (u * math.cos(a0) + w * math.sin(a0)) * 0.2, c + (u * math.cos(a1) + w * math.sin(a1)) * 0.2, 0.017, 0.017, rust, sub=0, verts=6)
    return B


SHIELD = (0.78, 0.6, 0.05)
warrior_pose = biped(D(root=(0, 0, -0.02), pelvis=(2, 0, 0), belly=(2, 0, 0), chest=(4, 0, 0), neck=(0, 0, 0), head=(-6, 0, 0), jaw=0, hands={'L': W_L[2], 'R': W_R[2]}, elbows={'L': (-0.8, 0.8, -0.3), 'R': (-0.8, -0.8, -0.3)}, wrist={},
                       aim={'L': SHIELD, 'R': (0.12, -0.22, 1)}, feet={'L': (0.1, 0.13, 0.07), 'R': (-0.1, -0.14, 0.07)}, toes={'L': 0, 'R': 0}),
                     [(0.42, D(root=(-0.06, 0, -0.01), pelvis=(-4, -12, 0), chest=(-8, -20, 0), head=(2, 26, 0), hands={'L': (0.36, 0.26, 1.16), 'R': (-0.08, -0.42, 1.6)}, aim={'L': (1, 0.2, 0.05), 'R': (-0.55, -0.3, 0.8)})),
                      (0.6, D(root=(0.06, 0, -0.05), pelvis=(6, 2, 0), chest=(6, 2, 0), head=(-8, 4, 0), hands={'L': (0.22, 0.36, 1.1), 'R': (0.4, -0.42, 1.36)}, aim={'L': SHIELD, 'R': (0.75, -0.35, 0.6)})),
                      (0.74, D(root=(0.14, 0, -0.1), pelvis=(12, 14, 0), chest=(16, 20, 0), head=(-20, -22, 0), hands={'L': (0.02, 0.42, 1.0), 'R': (0.52, -0.06, 0.84)}, aim={'L': (0.5, 0.9, 0.1), 'R': (0.85, 0.35, -0.4)}, feet={'L': (0.27, 0.13, 0.07), 'R': (-0.18, -0.14, 0.07)})),
                      (0.84, D(root=(0.14, 0, -0.1), pelvis=(12, 16, 0), chest=(16, 24, 0), head=(-20, -24, 0), hands={'L': (0.0, 0.42, 1.0), 'R': (0.48, 0.06, 0.76)}, aim={'L': (0.5, 0.9, 0.1), 'R': (0.7, 0.5, -0.5)}, feet={'L': (0.27, 0.13, 0.07), 'R': (-0.18, -0.14, 0.07)}))],
                     stride=0.3, lift=0.15, duty=0.5, width=0.1, arms=(0.09, 0.08), bob=0.028, twist=9, nod=5, fall='scatter')


# ───────────── 해골 마법사 ─────────────
M_L, M_R = ((0.04, 0.17, 1.2), (0.18, 0.29, 1.08), (0.28, 0.34, 1.37)), ((0.04, -0.17, 1.2), (0.09, -0.3, 1.04), (0.24, -0.37, 1.07))


def mage(P):
    """해진 두건 옷을 뒤집어쓴 해골, 치켜든 손 위에 푸른 혼불, 다른 손엔 뼈 지팡이"""
    m = Mats(P)
    B, cloth = m.bone, m.cloth
    BD = K.Body(rest_of((0, 0, 0.66), (0, 0, 0.76), (0, 0, 0.88), (0.05, 0, 1.26), (0.09, 0, 1.34), (0.13, 0, 1.55), {'L': M_L, 'R': M_R},
                       {'L': ((0, 0.09, 0.62), (0.05, 0.1, 0.35), (0, 0.11, 0.07)), 'R': ((0, -0.09, 0.62), (0.05, -0.1, 0.35), (0, -0.11, 0.07))}))
    BD.lie = 0.12
    ice, core = C.emission('glowsoul', (0.12, 0.42, 0.95), 1.5), C.emission('glowcore', (0.55, 0.85, 1.0), 1.5)
    cm = P_.cloth_mat()
    legs_of(BD, B, r=0.028, toe=0.13)
    P_.skirt(BD, [(0.9, 0.11, 0.14, 0), (0.14, 0.18, 0.2, -0.02)], K.mix(P['cloth'], (0, 0, 0), 0.5), cm, folds=7, depth=0.12, jag=0.1, seed=4)
    P_.skirt(BD, [(0.86, 0.15, 0.18, 0), (0.5, 0.21, 0.24, -0.01), (0.22, 0.28, 0.3, -0.03)], P['cloth'], cm, folds=9, depth=0.13, jag=0.2, seed=2, arc=(0.42, 5.86))
    with BD.rigid('chest'):
        NM.rags([(1.26, 0.1, 0.16, 0.04), (1.12, 0.155, 0.215, 0.03), (0.82, 0.155, 0.185, 0.0)], cloth, folds=9, depth=0.05, jag=0.02, seed=2, arc=(0.42, 5.86))
        NM.ribs(B, (0.075, 0, 0.92), 0.22, 0.1, 0.24, n=4, r=0.018, lean=0.02)
    with BD.rigid('pelvis'):
        for i in range(4):
            C.ball((0.13, 0, 0.68 + i * 0.055), 0.026, B, scale=(1, 1.3, 0.7), sub=1)
        for y in (1, -1):
            C.limb((0.02, 0.18 * y, 0.83), (0.18, 0, 0.81), 0.018, 0.018, m.wood, sub=0, verts=6)
        NM.skull(m, B, (0.21, -0.09, 0.7), 0.05, (1, -0.3, 0), jaw=0, lit=False)
    hd = V((0.13, 0, 1.44))
    with BD.rigid('head'):
        NM.skull(m, B, hd, 0.118, V((1, -0.05, 0.16)), jaw=0.35)
        mesh = NM.mesh
        NU, NV = 40, 26
        vs, keep = [], []
        for j in range(NV + 1):
            th = j / NV * math.pi
            for i in range(NU):
                ph = i / NU * math.pi * 2
                x, y, z = math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)
                X, Y, Z = x * (0.2 if x < 0 else 0.205), y * 0.18, z * 0.215
                if z > 0.35:  # 뾰족하게 뒤로 넘어간 꼭대기
                    q = (z - 0.35) / 0.65
                    X -= 0.1 * q * q
                    Z += 0.07 * q * q
                if z < -0.3:  # 어깨로 흘러내림
                    q = (-z - 0.3) / 0.7
                    X, Y = X * (1 + 0.55 * q) , Y * (1 + 0.95 * q)
                fold = 1 + 0.05 * math.sin(ph * 9 + z * 3) * (1 if z < 0.2 else 0.3)
                vs.append(hd + V((X * fold - 0.02, Y * fold, Z - 0.005)))
                # 앞쪽 얼굴 구멍 (위는 이마를 살짝 덮음)
                keep.append(not (x > 0.3 and abs(y) < 0.66 and -0.95 < z < 0.5 - abs(y) * 0.25))
        fs = []
        for j in range(NV):
            for i in range(NU):
                a, b = j * NU + i, j * NU + (i + 1) % NU
                q = (a, a + NU, b + NU, b)
                if all(keep[v] for v in q):
                    fs.append(q)
        h = mesh('hood', vs, fs, cloth)
        s = h.modifiers.new('Sol', 'SOLIDIFY')
        s.thickness = 0.022
        s.offset = 1

    def sleeve(a, b, r0, r1):
        """소매: a 어깨 → b 손목, 끝이 넓고 해짐"""
        a, b = V(a), V(b)
        d = (b - a).normalized()
        s1 = d.cross(V((0, 0, 1))).normalized()
        s2 = s1.cross(d)
        n, k = 22, 7
        rnd = random.Random(int(abs(b.y) * 100))
        vs = []
        for j in range(k):
            t = j / (k - 1)
            for i in range(n):
                an = i / n * math.pi * 2
                rr = r0 + (r1 - r0) * t ** 1.6
                rr *= 1 + 0.1 * t * math.sin(an * 5)
                hang = max(0, -math.sin(an)) * 0.1 * t ** 2  # 아래로 늘어짐
                e = (rnd.random() * 0.07 if j == k - 1 else 0)
                vs.append(a + (b - a) * t + d * e + (s1 * math.cos(an) + s2 * math.sin(an)) * rr - V((0, 0, hang)))
        fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k - 1) for i in range(n)]
        q = mesh('sleeve', vs, fs, cloth).modifiers.new('Sol', 'SOLIDIFY')
        q.thickness = 0.012

    for s, r in (('L', (0.075, 0.085, 0.07, 0.105)), ('R', (0.075, 0.09, 0.075, 0.1))):
        a, el = BD.rest['uarm' + s]
        wr = BD.rest['farm' + s][1]
        with BD.rigid('uarm' + s):
            sleeve(a, a.lerp(el, 1.05), r[0], r[1])
        with BD.rigid('farm' + s):
            sleeve(el - (wr - el) * 0.12, el.lerp(wr, 0.74), r[2], r[3])
            NM.bone(B, el, wr, 0.024)
    # 왼손: 손가락이 앞(+x)으로, 그 끝에 혼불. 자세마다 aim 으로 위나 앞을 향함
    wr = BD.rest['farmL'][1]
    with BD.rigid('handL'):
        NM.hand(B, wr, (1, 0, 0), spread=0.95, size=1.05, curl=-0.2)
        orb = wr + V((0.21, 0, 0))
        C.ball(orb, 0.066, core, sub=2)
        for i in range(9):  # 소용돌이치는 불꼬리
            a = i / 9 * math.pi * 2
            pts = [orb + V(((i % 3 - 1) * 0.04 + s * (0.055 if i % 2 else 0.03), math.cos(a + s * 0.75) * (0.09 + s * 0.012), math.sin(a + s * 0.75) * (0.09 + s * 0.012))) for s in range(4)]
            C.chain(pts, [0.022, 0.017, 0.011, 0.002], ice, joints=False)
    # 오른손: 뼈 지팡이 (꼭대기에 뿔 달린 해골). +x 가 위쪽
    wr = BD.rest['farmR'][1]
    with BD.rigid('handR'):
        C.ball(wr, 0.045, B)
        a, b = wr - V((0.98, 0, 0)), wr + V((0.42, 0, 0))
        for i in range(6):
            p0, p1 = a.lerp(b, i / 6), a.lerp(b, (i + 1) / 6)
            C.limb(p0, p1, 0.022, 0.02, m.wood, sub=0, verts=7)
            C.ball(p1, 0.027, m.wood, sub=1)
        NM.skull(m, B, b + V((0.08, 0, 0)), 0.08, (0.35, -0.1, -1), jaw=0, horn=1.0)
    return BD


STAFF = (0.06, -0.05, 1)


def mage_fall(B, base, t):
    """앞으로 고꾸라지며 지팡이를 놓침"""
    k = min(1, t / 0.8)
    return {**P_.fall_front(B, base, t), 'aim': {'L': K.mix((0.35, 0.05, 1), (1, 0.5, 0.05), k), 'R': K.mix(STAFF, (1, -0.7, 0.02), k)}}


mage_pose = biped(D(root=(0, 0, -0.01), pelvis=(2, 0, 0), belly=(0, 0, 0), chest=(3, 0, 0), neck=(0, 0, 0), head=(-4, 0, 0), jaw=0, hands={'L': M_L[2], 'R': M_R[2]}, elbows={'L': (0.2, 0.8, -0.8), 'R': (-0.7, -0.8, -0.3)}, wrist={},
                    aim={'L': (0.35, 0.05, 1), 'R': STAFF}, feet={'L': (0.05, 0.1, 0.07), 'R': (-0.06, -0.1, 0.07)}, toes={'L': 0, 'R': 0}),
                  [(0.42, D(root=(-0.05, 0, 0), chest=(-10, 14, 0), head=(4, -10, 0), hands={'L': (0.1, 0.32, 1.5), 'R': (0.2, -0.38, 1.1)}, aim={'L': (0.1, 0.1, 1), 'R': (0.0, -0.1, 1)})),
                   (0.6, D(root=(0.05, 0, -0.03), pelvis=(6, -4, 0), chest=(8, -6, 0), head=(-10, 4, 0), hands={'L': (0.42, 0.24, 1.4), 'R': (0.14, -0.38, 1.08)}, aim={'L': (0.8, 0, 0.6), 'R': STAFF})),
                   (0.74, D(root=(0.12, 0, -0.06), pelvis=(9, -10, 0), chest=(13, -16, 0), head=(-16, 14, 0), hands={'L': (0.6, 0.1, 1.26), 'R': (0.06, -0.4, 1.05)}, aim={'L': (1, -0.05, 0.25), 'R': (-0.15, -0.1, 1)}, feet={'L': (0.2, 0.1, 0.07), 'R': (-0.14, -0.1, 0.07)})),
                   (0.84, D(root=(0.12, 0, -0.06), pelvis=(9, -10, 0), chest=(13, -16, 0), head=(-16, 14, 0), hands={'L': (0.57, 0.1, 1.3), 'R': (0.06, -0.4, 1.05)}, aim={'L': (1, -0.05, 0.4), 'R': (-0.15, -0.1, 1)}, feet={'L': (0.2, 0.1, 0.07), 'R': (-0.14, -0.1, 0.07)}))],
                  stride=0.24, lift=0.1, duty=0.52, width=0.09, arms=(0.05, 0.05), bob=0.022, twist=6, nod=4, fall=mage_fall)


# ───────────── 뼈 골렘 ─────────────
def g_arm(y):
    return ((0.0, 0.47 * y, 1.4), (0.1, 0.7 * y, 0.98), (0.34, 0.66 * y, 0.46))


def golem(P):
    """갈비뼈 통에 초록 혼불, 거대한 뼈 주먹, 등에 솟은 뼈창, 앞으로 내민 뿔 난 큰 두개골. 뼈가 서로 엉겨 붙은 한 덩어리"""
    m = Mats(P)
    B, G = m.bone, m.glow(0.8)
    rnd = random.Random(4)
    Y = K.Body(rest_of((-0.02, 0, 0.6), (-0.1, 0, 0.72), (-0.16, 0, 0.86), (-0.1, 0, 1.36), (0.1, 0, 1.48), (0.4, 0, 1.75), {'L': g_arm(1), 'R': g_arm(-1)},
                       {'L': ((0, 0.2, 0.58), (0.18, 0.31, 0.33), (0.02, 0.32, 0.07)), 'R': ((0, -0.2, 0.58), (0.18, -0.31, 0.33), (0.02, -0.32, 0.07))}, foot=0.25))
    Y.lie, Y.k = 0.16, 0.014
    f = P['bone']

    def bn(b, p, q, r, end=1.0, col=None):
        """양 끝이 뭉툭하고 가운데가 잘록한 뼈"""
        p, q = V(p), V(q)
        c, d = (p + q) / 2, (q - p).normalized()
        sd = d.cross(V((0.3, 0.2, 1))).normalized()
        Y.col = mul(col or f, rnd.uniform(0.72, 1.05))
        Y.cone(b, p, c, r, r * 0.7)
        Y.cone(b, c, q, r * 0.7, r * 0.95)
        for e in (p, q):
            for k in (1, -1):
                Y.ell(b, e + sd * r * 0.6 * k, (r * end,) * 3)

    def lump(b, c, r, scale=(1, 1, 1), col=None):
        Y.col = mul(col or f, rnd.uniform(0.75, 1.0))
        Y.ell(b, c, tuple(r * x for x in scale))

    def spike(b, p, q, r, tip=0.004):
        Y.col = mul(f, rnd.uniform(0.6, 0.85))
        Y.cone(b, p, q, r, tip)
    old = mul(f, 0.75)
    lump('pelvis', (-0.02, 0, 0.64), 0.15, (0.8, 1.35, 0.6), old)
    for y in (1, -1):  # 엉덩이뼈 날개
        lump('pelvis', (0.0, 0.15 * y, 0.7), 0.11, (0.5, 1.0, 1.05))
        Y.ell('pelvis', (0.1, 0.12 * y, 0.68), (0.06, 0.07, 0.06), op='-')
    for k in range(8):
        t = k / 7
        lump('belly' if k < 2 else 'chest', (-0.1 - math.sin(t * 2.4) * 0.12, 0, 0.7 + t * 0.62), 0.07, (1, 1.25, 0.6), old)
    for k in range(5):
        z, w = 0.78 + k * 0.132, 0.27 + math.sin((k + 0.8) / 5.2 * math.pi) * 0.13
        for sy in (1, -1):
            Y.col = mul(f, rnd.uniform(0.7, 1.0))
            stop = 7 if (k, sy) not in ((1, -1), (3, 1)) else 5  # 부러진 갈비
            pts = [V((-0.2 + (1 - math.cos(a)) * 0.24, math.sin(a) * w * sy, z + math.sin(a) * 0.05 - i * 0.014)) for i, a in enumerate(q / 6 * 2.55 for q in range(stop))]
            Y.path('chest', pts, [0.04 - i * 0.0025 for i in range(stop)])
    bn('chest', (0.265, 0, 0.88), (0.22, 0, 1.28), 0.042)
    for sy in (1, -1):
        bn('chest', (0.1, 0.06 * sy, 1.34), (0, 0.45 * sy, 1.42), 0.048)          # 빗장뼈
        bn('chest', (-0.2, 0.1 * sy, 1.3), (-0.1, 0.42 * sy, 1.36), 0.062, col=old)  # 어깨뼈
    for k in range(7):  # 등에 솟은 뼈창
        a = (k - 3) / 3
        b0 = V((-0.22, a * 0.36, 1.32 - abs(a) * 0.1))
        spike('chest', b0, b0 + V((-0.26 - rnd.random() * 0.1, a * 0.26, 0.32 + abs(a) * 0.06 + rnd.uniform(-0.1, 0.08))), 0.06)
    for i in range(4):
        lump('neck', (-0.08 + i * 0.09, 0, 1.38 + i * 0.045), 0.08 - i * 0.004, (0.75, 1.15, 1), old)
    for s in 'LR':
        sy = 1 if s == 'L' else -1
        sh, el, hd = map(V, g_arm(sy))
        b = 'uarm' + s
        lump(b, sh, 0.165, (1.05, 1.0, 0.85))
        for i in range(3):
            a = (i - 1) * 0.6
            q = sh + V((-0.08 + i * 0.03, 0.09 * sy, 0.07))
            spike(b, q, q + V((math.sin(a) * 0.12 - 0.06, 0.2 * sy, 0.16)), 0.045)
        for q, r in (((0.055, 0.03, 0), 0.06), ((-0.055, -0.02, 0.02), 0.052), ((0.0, 0.065, -0.03), 0.046)):
            bn(b, sh + V(q), el + V(q), r)
        b = 'farm' + s
        lump(b, el, 0.1, (1, 1, 1), old)
        spike(b, el, el + V((-0.24, 0.12 * sy, 0.14)), 0.055)
        for q, r in (((0.065, 0.05, 0), 0.058), ((-0.055, -0.045, 0.02), 0.052), ((0.0, 0.075, -0.05), 0.046), ((0.045, -0.055, 0.05), 0.05)):
            bn(b, el + V(q), hd + V(q) * 1.25, r)
        b = 'hand' + s
        lump(b, hd + V((0.02, 0, -0.06)), 0.17, (1.0, 1.05, 0.85), old)
        for i in range(4):
            y = (i - 1.5) * 0.105
            k0, k1, k2 = hd + V((0.13, y, 0.02)), hd + V((0.27, y, -0.1)), hd + V((0.2, y, -0.25))
            bn(b, k0, k1, 0.052, 1.1)
            bn(b, k1, k2, 0.044, 1.0)
        for i in range(3):
            y = (i - 1) * 0.12
            spike(b, hd + V((0.08, y, 0.06)), hd + V((0.2, y * 1.4, 0.24)), 0.042)
        hp, kn = Y.rest['thigh' + s]
        ft = Y.rest['shin' + s][1]
        for q in ((0.05, 0.03, 0), (-0.045, -0.03, 0)):
            bn('thigh' + s, hp + V(q), kn + V(q), 0.062)
            bn('shin' + s, kn + V(q), ft + V(q), 0.054)
        lump('shin' + s, kn + V((0.05, 0, 0.01)), 0.085, (0.9, 1, 1.05))
        lump('foot' + s, ft + V((0.03, 0, -0.01)), 0.09, (1.1, 1, 0.6), old)
        for i in range(3):
            spike('foot' + s, ft + V((0.05, (i - 1) * 0.07, -0.01)), ft + V((0.27, (i - 1) * 0.11, -0.05)), 0.046, 0.012)
    Y.build('body', cell=0.0125, mat=K.flesh_mat('bonemass', noise=10, mix=0.55, bump=0.9, rough=0.8, spec=0.12), ao=(0.05, 0.95), ridge=(0.03, 0.75))
    with Y.rigid('chest'):
        C.ball((0.03, 0, 1.0), 0.125, G, scale=(0.9, 1.0, 1.15), sub=1, rough=0.03)
    for s in 'LR':
        sy = 1 if s == 'L' else -1
        with Y.rigid('uarm' + s):
            NM.skull(m, B, V(g_arm(sy)[0]) + V((0.13, 0.05 * sy, 0.08)), 0.112, (1, 0.35 * sy, 0.05), jaw=0, lit=False)
    with Y.rigid('head'):
        W = NM.skull(m, B, (0.34, 0, 1.6), 0.25, (1, 0, 0.3), jaw=0.85, horn=1.15, fangs=1.4)
        C.ball(W(0.52, 0, -1.22), 0.06, G, scale=(1.2, 1, 0.6), sub=1)
    return Y


G_F = {'L': (0.04, 0.3, 0.07), 'R': (0.0, -0.3, 0.07)}
golem_pose = biped(D(root=(0, 0, 0), pelvis=(0, 0, 0), belly=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), jaw=0, hands={'L': g_arm(1)[2], 'R': g_arm(-1)[2]}, elbows={'L': (-0.4, 1, 0.1), 'R': (-0.4, -1, 0.1)}, wrist={}, feet=G_F, toes={'L': 0, 'R': 0}),
                   [(0.42, D(root=(-0.08, 0, 0.0), pelvis=(-4, -8, 0), belly=(-6, -6, 0), chest=(-8, -14, -6), head=(4, 18, 0), hands={'L': (0.3, 0.6, 0.6), 'R': (0.2, -0.6, 2.05)}, elbows={'L': (-0.4, 1, 0.1), 'R': (-0.6, -1, 0.2)})),
                    (0.6, D(root=(0.04, 0, -0.03), pelvis=(6, 2, 0), belly=(6, 2, 0), chest=(8, 4, 0), head=(-8, 0, 0), hands={'L': (0.24, 0.7, 0.6), 'R': (0.66, -0.56, 1.5)}, elbows={'L': (-0.4, 1, 0.1), 'R': (-0.2, -1, 0.4)})),
                    (0.74, D(root=(0.12, 0, -0.1), pelvis=(14, 10, 0), belly=(12, 8, 0), chest=(16, 14, 4), head=(-26, -16, 0), hands={'L': (0.06, 0.78, 0.56), 'R': (0.72, -0.24, 0.24)}, elbows={'L': (-0.6, 1, 0.1), 'R': (0, -1, 0.5)}, feet={'L': (0.18, 0.3, 0.07), 'R': (-0.12, -0.3, 0.07)})),
                    (0.84, D(root=(0.12, 0, -0.1), pelvis=(14, 10, 0), belly=(12, 8, 0), chest=(16, 14, 4), head=(-26, -16, 0), hands={'L': (0.06, 0.78, 0.56), 'R': (0.7, -0.22, 0.22)}, elbows={'L': (-0.6, 1, 0.1), 'R': (0, -1, 0.5)}, feet={'L': (0.18, 0.3, 0.07), 'R': (-0.12, -0.3, 0.07)}))],
                   stride=0.3, lift=0.14, duty=0.54, width=0.31, arms=(0.2, 0.2), bob=0.035, twist=8, nod=4, fall='scatter')

PAL = D(bone=(0.6, 0.55, 0.42), cloth=(0.085, 0.1, 0.085), eye=(0.3, 1.0, 0.55), magic=(0.25, 1.0, 0.5))
MOBS = {
    'skelwarrior_necro': D(make=warrior, pose=warrior_pose, tall=72, frame=(200, 180, 45), pal=PAL),
    'skelmage_necro': D(make=mage, pose=mage_pose, tall=74, pal=PAL),
    'bonegolem_necro': D(make=golem, pose=golem_pose, tall=126, frame=(280, 250, 75), out=1.6, pal=PAL),
}
