# 준보스 15마리의 움직임 (2026-12-28). 모양은 mobs_sub1~5x.py, 여기서는 동작과 게임에 넣을 묶음(장 수·보스 이름)만 정한다.
# 장 수는 게임 data/bossArt.ts 의 BOSS_SHEETS 와 같아야 한다. a1 = 때리기, a2 = 기술, s1·s2 = 그 준보스만의 기술
import math

from mathutils import Matrix, Vector

import mob_kit as K
import mob_parts as P_
import mobs_act2 as A2
import mobs_boss1 as B1
import mobs_sub1 as S1
import mobs_sub2 as S2
import mobs_sub3 as S3
import mobs_sub4 as S4
import mobs_sub5 as S5
import mobs_sub5x as S5X

V = Vector
D = dict
W2 = 2 * math.pi
sn, cs = math.sin, math.cos


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def fall_with(fn, **aim):
    """쓰러질 때 쥔 것을 눕힌다 (땅에 꽂히지 않게)"""
    def f(B, base, t):
        p = dict(fn(B, base, t))
        a = dict(base.get('aim') or {})
        p['aim'] = {**a, **{s: tuple(K.mix(V(a.get(s, (1, 0, 0))), V(d), smooth(t * 1.3))) for s, d in aim.items()}}
        return p
    return f


# ───────────── 1장 ─────────────
def sag(b, w):
    """지친 도살자: 식칼을 짚고 허리를 꺾은 채 헐떡인다"""
    s = sn(w)
    return {**b, 'root': (-0.02, 0, -0.13 + 0.01 * s), 'pelvis': (18, 4, 0), 'belly': (18 + 2 * s, 0, 0), 'chest': (22 + 4 * sn(w - 0.4), 4, 0), 'head': (2 + 5 * sn(w - 0.9), -6, 5), 'hands': {'L': (0.3, 0.26, 0.5 + 0.012 * s), 'R': (0.44, -0.3, 0.6 + 0.006 * s)},
            'elbows': {'L': (-0.8, 1, 0), 'R': (-0.5, -1, 0)}, 'wrist': {'L': (-10, 0, 0), 'R': (0, 0, 0)}, 'aim': {'R': (0.35, 0.0, -0.94)}, 'feet': {'L': (0.16, 0.19, 0.057), 'R': (-0.14, -0.18, 0.057)}}


butcher = S1.butcher_pose.again(calm=1.2, fall=fall_with(P_.fall_back, R=(0.25, -1, 0.02)), cast=[   # 크게 옆으로 휘두르기
    (0.4, D(root=(-0.07, 0, -0.03), pelvis=(2, -16, 0), belly=(2, -12, 0), chest=(6, -26, 0), head=(-18, 40, 0), hands={'L': (0.42, 0.14, 0.78), 'R': (-0.22, -0.6, 0.92)}, elbows={'L': (-0.4, 1, 0), 'R': (-0.4, -0.6, 0.5)}, aim={'R': (-0.62, -0.76, 0.12)})),
    (0.55, D(root=(0.0, 0, -0.05), pelvis=(6, -4, 0), belly=(6, -4, 0), chest=(10, -6, 0), head=(-24, 12, 0), hands={'L': (0.3, 0.34, 0.7), 'R': (0.34, -0.6, 0.84)}, elbows={'L': (-0.6, 1, 0), 'R': (-0.3, -1, 0.3)}, aim={'R': (0.62, -0.78, 0.02)}, feet={'L': (0.2, 0.17, 0.057), 'R': (-0.14, -0.16, 0.057)})),
    (0.7, D(root=(0.07, 0, -0.08), pelvis=(10, 12, 0), belly=(8, 10, 0), chest=(14, 22, 0), head=(-30, -30, 0), hands={'L': (0.02, 0.48, 0.6), 'R': (0.6, 0.02, 0.8)}, elbows={'L': (-1, 0.8, 0.2), 'R': (0, -1, 0.3)}, aim={'R': (0.84, 0.54, -0.04)}, feet={'L': (0.26, 0.17, 0.057), 'R': (-0.18, -0.16, 0.057)})),
    (0.84, D(root=(0.07, 0, -0.08), pelvis=(8, 18, 0), belly=(8, 14, 0), chest=(12, 32, 0), head=(-26, -44, 0), hands={'L': (-0.08, 0.46, 0.56), 'R': (0.42, 0.34, 0.78)}, elbows={'L': (-1, 0.8, 0.2), 'R': (0.3, -1, 0.3)}, aim={'R': (0.1, 0.98, 0.05)}, feet={'L': (0.26, 0.17, 0.057), 'R': (-0.18, -0.16, 0.057)})),
], acts={'s1': [   # 왼손으로 갈고리 사슬을 던져 잡아당긴다
    (0.38, D(root=(-0.08, 0, 0.0), pelvis=(0, 12, 0), belly=(-2, 8, 0), chest=(-4, 24, 0), head=(-8, -34, 0), hands={'L': (-0.2, 0.52, 1.14), 'R': (0.24, -0.36, 0.56)}, elbows={'L': (-0.3, 1, 0.2), 'R': (-1, -0.6, 0)})),
    (0.6, D(root=(0.08, 0, -0.07), pelvis=(12, -8, 0), belly=(8, -6, 0), chest=(14, -20, 0), head=(-32, 24, 0), hands={'L': (0.66, 0.08, 0.98), 'R': (-0.08, -0.46, 0.56)}, elbows={'L': (0, 1, 0), 'R': (-1, -0.6, 0)}, wrist={'L': (-40, 0, 0), 'R': (0, 0, 0)}, feet={'L': (0.26, 0.17, 0.057), 'R': (-0.18, -0.16, 0.057)})),
    (0.72, D(root=(0.08, 0, -0.07), pelvis=(12, -8, 0), belly=(8, -6, 0), chest=(14, -20, 0), head=(-32, 24, 0), hands={'L': (0.64, 0.08, 0.96), 'R': (-0.08, -0.46, 0.56)}, elbows={'L': (0, 1, 0), 'R': (-1, -0.6, 0)}, wrist={'L': (-40, 0, 0), 'R': (0, 0, 0)}, feet={'L': (0.26, 0.17, 0.057), 'R': (-0.18, -0.16, 0.057)})),
    (0.88, D(root=(-0.08, 0, -0.06), pelvis=(2, 6, 0), belly=(0, 6, 0), chest=(4, 14, 0), head=(-18, -18, 0), hands={'L': (0.2, 0.4, 0.8), 'R': (0.1, -0.42, 0.56)}, elbows={'L': (-0.6, 1, 0.1), 'R': (-1, -0.6, 0)}, feet={'L': (0.2, 0.17, 0.057), 'R': (-0.16, -0.16, 0.057)})),
], 'tired': sag})

witch = S1.witch_pose.again(calm=0.9, fall=fall_with(P_.fall_front, R=(0.9, -0.4, 0.03)), cast=[   # 국자를 높이 쳐들고 주문을 외운다
    (0.36, D(root=(-0.04, 0, -0.1), pelvis=(18, 0, 0), belly=(24, 0, 0), chest=(26, 0, 0), head=(-50, 0, 0), hands={'L': (0.3, 0.16, 0.6), 'R': (0.34, -0.24, 0.6)}, aim={'R': (0.2, -0.05, 1)})),
    (0.64, D(root=(-0.02, 0, 0.0), pelvis=(6, 0, 0), belly=(8, 0, 0), chest=(8, 6, 0), head=(-26, -4, 0), hands={'L': (0.3, 0.44, 1.02), 'R': (0.26, -0.34, 1.12)}, elbows={'L': (-0.3, 1, -0.4), 'R': (-0.2, -1, -0.3)}, wrist={'L': (-70, 0, 0), 'R': (0, 0, 0)}, aim={'R': (0.12, -0.2, 1)})),
    (0.84, D(root=(-0.02, 0, 0.0), pelvis=(6, 0, 0), belly=(8, 0, 0), chest=(9, 5, 0), head=(-28, -4, 0), hands={'L': (0.31, 0.43, 1.0), 'R': (0.27, -0.34, 1.1)}, elbows={'L': (-0.3, 1, -0.4), 'R': (-0.2, -1, -0.3)}, wrist={'L': (-64, 0, 0), 'R': (0, 0, 0)}, aim={'R': (0.2, -0.2, 1)})),
])


# ───────────── 네 발 (늑대 둘) ─────────────
WK, WS = B1.W_KEY, B1.W_ST


def beast_idle(B, t):
    w = W2 * t
    p = {**WK, 'root': (0, 0.004 * sn(w), WK['root'][2] + 0.007 * sn(w)), 'body': (1 + 0.6 * sn(w), 0, 0), 'arch': 2 + 1.6 * sn(w - 0.3), 'neck': (26 + 3 * sn(w - 0.6), 3 * cs(w), 0), 'head': (-18 + 3.5 * sn(w - 1.2), -12 + 5 * cs(w - 0.5), 1.5 * sn(w)), 'jaw': 12 + 6 * sn(w - 0.4), 'tail': (-8 + 5 * sn(w - 1), 10 * sn(w), 0)}
    return K.beast_pose(B, **p)


LEAP = [   # 웅크렸다 뛰어올라 덮친다 (0.36 에 땅을 떠나 0.66 에 닿음: 게임이 그동안 몸을 띄운다)
    (0.3, D(root=(-0.12, 0, -0.17), body=(5, 0, 0), arch=14, neck=(40, 0, 0), head=(-34, -6, 0), jaw=8, tail=(-26, 0, 0))),
    (0.4, D(root=(0.06, 0, 0.0), body=(-22, 0, 0), arch=-8, neck=(8, 0, 0), head=(-4, 0, 0), jaw=26, tail=(10, 0, 0), feet={'FL': (0.42, 0.11, 0.28), 'FR': (0.34, -0.11, 0.22), 'BL': (-0.5, 0.11, 0.03), 'BR': (-0.42, -0.11, 0.03)}, toes={'FL': -50, 'FR': -40, 'BL': 40, 'BR': 34})),
    (0.52, D(root=(0.08, 0, 0.03), body=(-4, 0, 0), arch=-12, neck=(12, 0, 0), head=(-4, 0, 0), jaw=42, tail=(-6, 0, 0), feet={'FL': (0.66, 0.11, 0.36), 'FR': (0.56, -0.11, 0.3), 'BL': (-0.72, 0.11, 0.26), 'BR': (-0.62, -0.11, 0.2)}, toes={'FL': -60, 'FR': -50, 'BL': 70, 'BR': 60})),
    (0.64, D(root=(0.08, 0, 0.0), body=(16, 0, 0), arch=2, neck=(16, 0, 0), head=(6, 0, 0), jaw=40, tail=(-30, 0, 0), feet={'FL': (0.46, 0.13, 0.05), 'FR': (0.38, -0.13, 0.03), 'BL': (-0.5, 0.12, 0.36), 'BR': (-0.4, -0.12, 0.3)}, toes={'FL': -16, 'FR': -12, 'BL': 40, 'BR': 34})),
    (0.74, D(root=(0.04, 0, -0.18), body=(3, 0, 0), arch=14, neck=(34, 0, 0), head=(-16, 0, 0), jaw=10, tail=(-22, 0, 0), feet={'FL': (0.38, 0.14, 0.03), 'FR': (0.28, -0.14, 0.03), 'BL': (-0.3, 0.13, 0.03), 'BR': (-0.18, -0.13, 0.03)})),
]


def beast(pose):
    def f(B, act, t):
        if act == 'idle':
            return beast_idle(B, t)
        if act == 's1':
            return K.beast_pose(B, **K.keys([(0, WK)] + [(k, {**WK, **d}) for k, d in LEAP] + [(1, WK)], t))
        if act == 's2':
            return B1.howl_pose(B, 'a2', t)
        return pose(B, act, t)
    return f


# ───────────── 2장 ─────────────
TS = {'FL': (0.24, 0.35, 0.02), 'FR': (0.24, -0.35, 0.02), 'BL': (-0.12, 0.4, 0.02), 'BR': (-0.12, -0.4, 0.02)}
T0 = dict(root=(0, 0, 0), body=(-10, 0, 0), arch=0, yaw=0, neck=(0, 0, 0), head=(4, 0, 0), jaw=0, tail=(0, 0, 0), feet=TS, toes={k: 0 for k in TS}, limp=0.0)
HOP = [
    (0.3, D(root=(-0.06, 0, -0.08), body=(-6, 0, 0), head=(0, 0, 0))),
    (0.4, D(root=(0.02, 0, 0.12), body=(-32, 0, 0), head=(10, 0, 0), feet={'FL': (0.3, 0.32, 0.24), 'FR': (0.3, -0.32, 0.2), 'BL': (-0.3, 0.36, 0.03), 'BR': (-0.3, -0.36, 0.03)}, toes={'FL': -20, 'FR': -20, 'BL': 60, 'BR': 60})),
    (0.52, D(root=(0.02, 0, 0.18), body=(-10, 0, 0), head=(0, 0, 0), jaw=8, feet={'FL': (0.4, 0.3, 0.3), 'FR': (0.4, -0.3, 0.26), 'BL': (-0.42, 0.34, 0.2), 'BR': (-0.42, -0.34, 0.16)}, toes={'FL': -20, 'FR': -20, 'BL': 74, 'BR': 74})),
    (0.65, D(root=(0.02, 0, 0.08), body=(10, 0, 0), head=(-10, 0, 0), jaw=14, feet={'FL': (0.36, 0.36, 0.03), 'FR': (0.36, -0.36, 0.02), 'BL': (-0.2, 0.4, 0.24), 'BR': (-0.2, -0.4, 0.2)}, toes={'FL': 0, 'FR': 0, 'BL': 30, 'BR': 30})),
    (0.74, D(root=(0.0, 0, -0.1), body=(-4, 0, 0), head=(4, 0, 0), jaw=4)),
    (0.86, D(root=(0.0, 0, 0.015), body=(-12, 0, 0))),
]

PUFF = [   # 웅크렸다가 몸이 떠오를 만큼 부풀고, 터지며 토해 낸 뒤 납작해진다
    (0.1, D(root=(0.0, 0, -0.05), body=(-4, 0, 0), head=(2, 0, 0))),
    (0.45, D(root=(-0.01, 0, 0.05), body=(-15, 0, 0), head=(0, 0, 0))),
    (0.74, D(root=(-0.02, 0, 0.11), body=(-22, 0, 0), head=(-4, 0, 0), jaw=-2)),
    (0.8, D(root=(0.05, 0, 0.05), body=(0, 0, 0), head=(-24, 0, 0), jaw=40)),
    (0.9, D(root=(0.01, 0, -0.1), body=(-3, 0, 0), head=(6, 0, 0), jaw=12)),
]


def toad(B, act, t):
    if act == 's2':   # 배 부풀리기
        M = K.beast_pose(B, **K.keys([(0, T0)] + [(k, {**T0, **d}) for k, d in PUFF] + [(1, T0)], t))
        b = K.keys([(0, (1.0,)), (0.1, (0.95,)), (0.74, (1.62,)), (0.8, (0.82,)), (0.9, (0.9,)), (1, (1.0,))], t)[0]
        b += 0.03 * sn(t * 40) * max(0.0, min(1.0, (t - 0.3) * 3)) * (t < 0.76)      # 팽팽해져 출렁인다
        at = V((-0.1, 0, 0.24))
        for bone, q in (('belly', 1.0), ('pelvis', 0.75), ('chest', 0.55)):
            g = 1 + (b - 1) * q
            M[bone] = M[bone] @ Matrix.Translation(at) @ Matrix.Diagonal((1 + (g - 1) * 0.5, 1 + (g - 1) * 1.3, g, 1)) @ Matrix.Translation(-at)
        out = Matrix.Translation(V((0.2, 0, 0.12)) * max(0.0, b - 1))      # 부푼 몸에 얼굴이 묻히지 않게 앞으로
        for bone in ('neck', 'head', 'jaw'):
            M[bone] = out @ M[bone]
        c, sac = B.rest['sac'][0], 1 + (b - 1) * 1.5
        M['sac'] = M['jaw'] @ Matrix.Translation(c) @ Matrix.Diagonal((1 + (sac - 1) * 0.6, sac, sac, 1)) @ Matrix.Translation(-c)
        M['tong'] = M['tip'] = M['jaw']
        return M
    if act not in ('idle', 's1'):
        return S2.toad_pose(B, act, t)
    w = W2 * t
    if act == 'idle':   # 목주머니가 부풀었다 꺼진다
        p, sac = {**T0, 'root': (0, 0, 0.005 * sn(w - 0.5)), 'body': (-10 + 1.2 * sn(w - 0.4), 0, 0), 'head': (4 - 1.5 * sn(w), 0, 0)}, 1.16 + 0.22 * sn(w)
    else:
        p, sac = K.keys([(0, T0)] + [(k, {**T0, **d}) for k, d in HOP] + [(1, T0)], t), K.keys([(0, (1.0,)), (0.3, (1.3,)), (0.45, (0.85,)), (0.74, (1.35,)), (1, (1.0,))], t)[0]
    M = K.beast_pose(B, **p)
    c = B.rest['sac'][0]
    M['sac'] = M['jaw'] @ Matrix.Translation(c) @ Matrix.Diagonal((1 + (sac - 1) * 0.6, sac, sac, 1)) @ Matrix.Translation(-c)
    M['tong'] = M['tip'] = M['jaw']
    return M


plague = S2.plague_pose.again(calm=1.0, cast=[   # 허리춤의 독을 뽑아 흩뿌린다
    (0.24, D(root=(-0.03, 0, -0.05), pelvis=(8, 6, 0), belly=(12, 6, 0), chest=(18, 14, 0), head=(-20, -10, 0), hands={'L': (0.24, 0.12, 0.84), 'R': (0.28, -0.38, 0.74)}, elbows={'L': (-0.5, 1, 0), 'R': (-0.9, -0.3, -0.3)})),
    (0.44, D(root=(-0.08, 0, 0.0), pelvis=(0, 12, 0), belly=(0, 8, 0), chest=(-4, 22, 0), head=(-6, -28, 0), hands={'L': (-0.16, 0.5, 1.2), 'R': (0.32, -0.36, 0.76)}, elbows={'L': (-0.2, 1, 0.1), 'R': (-0.9, -0.3, -0.3)})),
    (0.64, D(root=(0.06, 0, -0.06), pelvis=(12, -8, 0), belly=(10, -6, 0), chest=(16, -18, 0), head=(-32, 22, 0), hands={'L': (0.6, 0.02, 0.96), 'R': (0.2, -0.42, 0.72)}, elbows={'L': (0, 1, 0), 'R': (-0.9, -0.4, -0.2)}, wrist={'L': (-50, 0, 0), 'R': (0, 0, 0)}, feet={'L': (0.22, 0.1, 0.07), 'R': (-0.16, -0.1, 0.07)})),
    (0.8, D(root=(0.06, 0, -0.06), pelvis=(12, -10, 0), belly=(10, -8, 0), chest=(16, -24, 0), head=(-32, 28, 0), hands={'L': (0.44, -0.2, 0.82), 'R': (0.18, -0.44, 0.72)}, elbows={'L': (0, 1, 0), 'R': (-0.9, -0.4, -0.2)}, feet={'L': (0.22, 0.1, 0.07), 'R': (-0.16, -0.1, 0.07)})),
], fall=fall_with(P_.fall_back, R=(0.5, -0.85, 0.05)))

# ───────────── 3장 ─────────────
mummy = S3.mummy_pose.again(calm=0.8, fall=fall_with(P_.fall_back, L=(-0.3, 1, 0.06), R=(-0.3, -1, 0.06)), cast=[   # 두 손의 지팡이를 높이 들었다가 내리친다
    (0.24, D(root=(0, 0, -0.05), pelvis=(6, 0, 0), belly=(8, 0, 0), chest=(12, 0, 0), head=(-14, 4, 0))),
    (0.5, D(root=(-0.05, 0, 0.0), pelvis=(-3, 0, 0), belly=(-5, 0, 0), chest=(-8, 0, 0), head=(2, 4, 0), hands={'L': (0.1, 0.46, 1.4), 'R': (0.1, -0.46, 1.4)}, elbows={'L': (-0.1, 1, -0.3), 'R': (-0.1, -1, -0.3)}, aim={'L': (-0.15, 0.3, 0.95), 'R': (-0.15, -0.3, 0.95)})),
    (0.68, D(root=(0.05, 0, -0.09), pelvis=(12, 0, 0), belly=(12, 0, 0), chest=(18, 0, 0), head=(-32, 4, 0), hands={'L': (0.48, 0.3, 0.86), 'R': (0.48, -0.3, 0.86)}, elbows={'L': (-0.3, 1, 0), 'R': (-0.3, -1, 0)}, aim={'L': (0.85, 0.15, 0.3), 'R': (0.85, -0.15, 0.3)}, feet={'L': (0.16, 0.12, 0.073), 'R': (-0.13, -0.12, 0.073)})),
    (0.82, D(root=(0.05, 0, -0.09), pelvis=(12, 0, 0), belly=(12, 0, 0), chest=(18, 0, 0), head=(-32, 4, 0), hands={'L': (0.47, 0.3, 0.83), 'R': (0.47, -0.3, 0.83)}, elbows={'L': (-0.3, 1, 0), 'R': (-0.3, -1, 0)}, aim={'L': (0.85, 0.15, 0.22), 'R': (0.85, -0.15, 0.22)}, feet={'L': (0.16, 0.12, 0.073), 'R': (-0.13, -0.12, 0.073)})),
])

bug = P_.bug_pose(stride=0.12, lift=0.07)


def scarab(B, act, t):
    """딱정벌레: 숨 쉬기와, 등딱지를 벌리고 뛰어 덮치기"""
    if act not in ('idle', 's1'):
        return bug(B, act, t)
    w = W2 * t
    zero = dict(r=(0, 0, 0), b=(0, 0, 0), h=(0, 0, 0), o=0.0, up=0.0, sp=0.0)
    if act == 'idle':
        p = dict(r=(0, 0, 0.007 * sn(w)), b=(0.8 * sn(w - 0.4), 0, 0.6 * cs(w)), h=(3 * sn(w - 0.8), 4 * cs(w), 0), o=1.5 + 1.5 * sn(w - 0.5), up=0.0, sp=0.0)
    else:
        p = K.keys([(0, zero), (0.3, dict(r=(-0.05, 0, -0.06), b=(-6, 0, 0), h=(12, 0, 0), o=4.0, up=0.0, sp=0.0)), (0.4, dict(r=(0.03, 0, 0.06), b=(-20, 0, 0), h=(-10, 0, 0), o=34.0, up=0.5, sp=0.4)), (0.52, dict(r=(0.04, 0, 0.08), b=(-6, 0, 0), h=(-8, 0, 0), o=40.0, up=1.0, sp=1.0)),
                    (0.64, dict(r=(0.04, 0, 0.02), b=(14, 0, 0), h=(16, 0, 0), o=22.0, up=0.25, sp=0.6)), (0.72, dict(r=(0.02, 0, -0.07), b=(4, 0, 0), h=(20, 0, 0), o=5.0, up=0.0, sp=0.3)), (0.86, dict(r=(0, 0, 0.01), b=(-1, 0, 0), h=(4, 0, 0), o=1.0, up=0.0, sp=0.0)), (1, zero)], t)
    c = B.rest['body'][0].lerp(B.rest['body'][1], 0.6)
    M = {'body': Matrix.Translation(V(p['r'])) @ K.around(c, K.euler(*p['b']))}
    M['head'] = M['body'] @ K.around(B.rest['head'][0], K.euler(*p['h']))
    for s, y in (('L', 1), ('R', -1)):
        M['shell' + s] = M['body'] @ K.around(B.rest['shell' + s][0], K.euler(-p['o'] * 0.7, -p['o'] * y * 1.4, 0))
        for i in range(3):
            a, kn = B.rest[f'l{i}{s}a']
            f = B.rest[f'l{i}{s}b'][1]
            tgt = V(f) + V(((0.1, 0.0, -0.12)[i] * p['up'], 0.07 * y * p['sp'], 0.17 * p['up'] + 0.02 * i * p['up']))
            A = M['body'] @ a
            k2, e = K.ik(A, tgt, (kn - a).length, (f - kn).length, M['body'].to_3x3() @ V((0, 0.7 * y, 1)))
            M[f'l{i}{s}a'] = K.swing(M['body'], a, kn, A, k2)
            M[f'l{i}{s}b'] = K.swing(M[f'l{i}{s}a'], kn, f, k2, e)
    return M


def swipe(L0, z=1.0, foot=0.073, wide=0.09):
    """긴 손톱으로 할퀴기 (마녀 둘이 함께 씀)"""
    f = {'L': (0.18, wide, foot), 'R': (-0.12, -wide, foot)}
    return [
        (0.4, D(root=(-0.07, 0, 0.0), pelvis=(0, -10, 0), belly=(-2, -8, 0), chest=(-4, -20, 0), head=(-4, 30, 0), hands={'L': L0, 'R': (-0.12, -0.5, 1.18 * z)}, elbows={'L': (-0.6, 1, -0.2), 'R': (-0.1, -1, 0)}, wrist={'L': (-30, 0, 0), 'R': (-50, 0, 0)})),
        (0.56, D(root=(0.0, 0, -0.02), pelvis=(6, 0, 0), belly=(4, 0, 0), chest=(6, -4, 0), head=(-16, 8, 0), hands={'L': L0, 'R': (0.38, -0.44, 1.12 * z)}, elbows={'L': (-0.6, 1, -0.2), 'R': (0, -1, 0)}, wrist={'L': (-30, 0, 0), 'R': (-40, 0, 0)})),
        (0.7, D(root=(0.07, 0, -0.06), pelvis=(12, 10, 0), belly=(10, 8, 0), chest=(16, 20, 0), head=(-26, -26, 0), hands={'L': (0.02, 0.42, 0.66 * z), 'R': (0.56, 0.02, 0.82 * z)}, elbows={'L': (-1, 0.7, 0), 'R': (0, -1, 0)}, wrist={'L': (-24, 0, 0), 'R': (-20, 0, 0)}, feet=f)),
        (0.84, D(root=(0.07, 0, -0.06), pelvis=(12, 14, 0), belly=(10, 10, 0), chest=(16, 26, 0), head=(-26, -34, 0), hands={'L': (-0.02, 0.42, 0.62 * z), 'R': (0.38, 0.24, 0.66 * z)}, elbows={'L': (-1, 0.7, 0), 'R': (0.2, -1, 0)}, wrist={'L': (-24, 0, 0), 'R': (-14, 0, 0)}, feet=f)),
    ]


sandwitch = S3.sand_pose.again(atk=swipe((0.3, 0.34, 0.86)), cast=S3.sand_atk)

# ───────────── 4장 ─────────────
yeti = S4.yeti_pose.again(calm=1.3, cast=[   # 눈을 퍼 올려 던진다
    (0.26, D(root=(0.0, 0, -0.14), pelvis=(22, -6, 0), belly=(18, -4, 0), chest=(26, -8, 0), head=(-40, 10, 0), jaw=8, hands={'L': (0.42, 0.36, 0.2), 'R': (0.5, -0.36, 0.12)}, wrist={'L': (-10, 0, 0), 'R': (30, 0, 0)})),
    (0.5, D(root=(-0.12, 0, 0.0), pelvis=(-4, -12, 0), belly=(-6, -8, 0), chest=(-8, -22, 0), head=(-2, 32, 0), jaw=24, hands={'L': (0.5, 0.3, 1.0), 'R': (-0.24, -0.5, 1.56)}, elbows={'L': (-0.2, 1, 0.2), 'R': (0.2, -1, 0.1)}, wrist={'L': (-10, 0, 0), 'R': (-50, 0, 0)})),
    (0.7, D(root=(0.08, 0, -0.08), pelvis=(16, 10, 0), belly=(12, 8, 0), chest=(20, 18, 0), head=(-42, -20, 0), jaw=34, hands={'L': (0.1, 0.52, 0.7), 'R': (0.74, -0.12, 1.02)}, elbows={'L': (-0.8, 1, 0.2), 'R': (0, -1, 0.3)}, wrist={'L': (-10, 0, 0), 'R': (0, 0, 0)}, feet={'L': (0.22, 0.21, 0.056), 'R': (-0.18, -0.21, 0.056)})),
    (0.84, D(root=(0.08, 0, -0.1), pelvis=(18, 14, 0), belly=(14, 10, 0), chest=(22, 24, 0), head=(-44, -28, 0), jaw=20, hands={'L': (0.04, 0.54, 0.6), 'R': (0.6, 0.1, 0.46)}, elbows={'L': (-0.8, 1, 0.2), 'R': (0, -1, 0.3)}, feet={'L': (0.22, 0.21, 0.056), 'R': (-0.18, -0.21, 0.056)})),
])

# ───────────── 5장 ─────────────
gate = S5.gate_pose.again(calm=1.1, fall=fall_with(P_.fall_back, R=(0.2, -1, 0.02)))
fire = S5X.fire_a_pose.again(calm=1.2, cast=[   # 웅크려 불을 모았다가 두 팔을 벌려 터뜨린다
    (0.4, D(root=(-0.04, 0, -0.13), pelvis=(16, 0, 0), belly=(14, 0, 0), chest=(22, 0, 0), head=(-30, 4, 0), hands={'L': (0.42, 0.18, 0.72), 'R': (0.42, -0.18, 0.72)}, elbows={'L': (-0.3, 1, 0), 'R': (-0.3, -1, 0)}, wrist={'L': (-30, 0, 0), 'R': (-30, 0, 0)}, feet={'L': (0.16, 0.2, 0.062), 'R': (-0.14, -0.2, 0.062)})),
    (0.64, D(root=(-0.04, 0, 0.0), pelvis=(-4, 0, 0), belly=(-6, 0, 0), chest=(-12, 0, 0), head=(2, 4, 0), hands={'L': (0.16, 0.7, 1.32), 'R': (0.16, -0.7, 1.32)}, elbows={'L': (-0.4, 1, -0.4), 'R': (-0.4, -1, -0.4)}, wrist={'L': (-60, 0, 0), 'R': (-60, 0, 0)}, feet={'L': (0.16, 0.2, 0.062), 'R': (-0.14, -0.2, 0.062)})),
    (0.84, D(root=(-0.04, 0, -0.01), pelvis=(-3, 0, 0), belly=(-5, 0, 0), chest=(-10, 0, 0), head=(0, 4, 0), hands={'L': (0.18, 0.7, 1.28), 'R': (0.18, -0.7, 1.28)}, elbows={'L': (-0.4, 1, -0.4), 'R': (-0.4, -1, -0.4)}, wrist={'L': (-54, 0, 0), 'R': (-54, 0, 0)}, feet={'L': (0.16, 0.2, 0.062), 'R': (-0.14, -0.2, 0.062)})),
], acts={'s1': [   # 뛰어올라 두 주먹으로 내려찍는다 (0.36~0.66 은 떠 있음)
    (0.3, D(root=(-0.06, 0, -0.2), pelvis=(24, 0, 0), belly=(16, 0, 0), chest=(20, 0, 0), head=(-44, 4, 0), hands={'L': (-0.26, 0.52, 0.6), 'R': (-0.26, -0.52, 0.6)}, elbows={'L': (-0.6, 1, 0.4), 'R': (-0.6, -1, 0.4)})),
    (0.42, D(root=(0.02, 0, 0.06), pelvis=(4, 0, 0), belly=(-4, 0, 0), chest=(-8, 0, 0), head=(-10, 4, 0), hands={'L': (0.2, 0.42, 1.42), 'R': (0.2, -0.42, 1.42)}, elbows={'L': (0.1, 1, 0), 'R': (0.1, -1, 0)}, feet={'L': (0.02, 0.15, 0.2), 'R': (-0.24, -0.15, 0.16)}, toes={'L': 34, 'R': 50})),
    (0.54, D(root=(0.02, 0, 0.06), pelvis=(8, 0, 0), belly=(-4, 0, 0), chest=(-12, 0, 0), head=(-8, 4, 0), hands={'L': (0.06, 0.26, 1.62), 'R': (0.06, -0.26, 1.62)}, elbows={'L': (0.4, 1, 0.1), 'R': (0.4, -1, 0.1)}, feet={'L': (0.1, 0.17, 0.34), 'R': (-0.16, -0.17, 0.3)}, toes={'L': 20, 'R': 44})),
    (0.67, D(root=(0.08, 0, -0.22), pelvis=(30, 0, 0), belly=(18, 0, 0), chest=(24, 0, 0), head=(-58, 4, 0), hands={'L': (0.64, 0.2, 0.26), 'R': (0.64, -0.2, 0.26)}, elbows={'L': (0, 1, 0.3), 'R': (0, -1, 0.3)}, feet={'L': (0.2, 0.22, 0.062), 'R': (-0.18, -0.22, 0.062)})),
    (0.8, D(root=(0.08, 0, -0.2), pelvis=(28, 0, 0), belly=(18, 0, 0), chest=(24, 0, 0), head=(-56, 4, 0), hands={'L': (0.62, 0.2, 0.25), 'R': (0.62, -0.2, 0.25)}, elbows={'L': (0, 1, 0.3), 'R': (0, -1, 0.3)}, feet={'L': (0.2, 0.22, 0.062), 'R': (-0.18, -0.22, 0.062)})),
]})
dwitch = S5X.dwitch_b_pose.again(calm=1.0, atk=swipe((0.3, 0.38, 0.8)), cast=S5X.GATK)


# ───────────── 게임에 넣을 묶음: 이름, 자세, 장 수 ─────────────
FR = (440, 380, 120)
N = D(idle=12, walk=12, a1=12, a2=12, death=14)


def sheet(src, name, boss, pose, **n):
    k = {**N, **n}
    order = [a for a in ('idle', 'walk', 'a1', 'a2', 's1', 's2', 'tired', 'death') if k.get(a)]
    return {**src.MOBS[name], 'pose': pose, 'boss': boss, 'out': 1.5, 'frame': FR, 'anims': [(a, k[a]) for a in order]}


MOBS = {
    'butcher_sub': sheet(S1, 'butcher_sub', 'butcher', butcher, s1=12, tired=8),
    'wolf_sub': sheet(S1, 'wolf_sub', 'wolfLord', beast(B1.howl_pose), a2=14, s1=12),
    'witch_sub': sheet(S1, 'witch_sub', 'witch', witch),
    'toad_sub': sheet(S2, 'toad_sub', 'giantToad', toad, s1=12, s2=12),
    'plague_sub': sheet(S2, 'plague_sub', 'plagueLord', plague),
    'mother_sub': sheet(S2, 'mother_sub', 'rotMother', S2.mother_pose, idle=16, walk=0),
    'mummy_sub': sheet(S3, 'mummy_sub', 'mummyKing', mummy),
    'scarab_sub': sheet(S3, 'scarab_sub', 'giantScarab', scarab, a2=0, s1=12),
    'sandwitch_sub': sheet(S3, 'sandwitch_sub', 'sandWitch', sandwitch),
    'yeti_sub': sheet(S4, 'yeti_sub', 'yetiKing', yeti),
    'icewolf_sub': sheet(S4, 'icewolf_sub', 'frostWolf', beast(B1.breath_pose), a2=14, s1=12, s2=14),
    'heart_sub': sheet(S4, 'heart_sub', 'iceHeart', S4.heart_pose, idle=16, walk=0),
    'gate_sub': sheet(S5, 'gate_sub', 'gatekeeper', gate),
    'fire_sub': sheet(S5X, 'fire_sub', 'fireLord', fire, s1=12),
    'dwitch_sub': sheet(S5X, 'dwitch_sub', 'demonWitch', dwitch),
}
