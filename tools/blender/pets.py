# 펫 세 마리 (2026-12-31, 유저: 종류 몇 가지, 줍기만 하고 능력은 똑같음): crow 해골 탈 까마귀 · skull 푸른 불 해골 · dragon 새끼 용
# 확인용 한 장: blender --background --factory-startup --python tools/blender/pets.py -- <폴더> <이름|all> [res=3] [n=24]
# 좌표: +X 앞, +Y 왼쪽, +Z 위. 떠 있는 몸이라 가운데가 z≈0.8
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
import mobs as M_  # noqa: E402
import necro_minions as NM  # noqa: E402
import style  # noqa: E402
from mob_parts import W2, solid  # noqa: E402

V = Vector
D = dict
UP = V((0, 0, 1))
# 카메라 쪽 (몸 좌표): 불길을 카메라에 마주 세울 때
CAM = Matrix.Rotation(-C.FACE, 3, 'Z') @ (Matrix.Rotation(math.radians(45), 3, 'Z') @ Matrix.Rotation(math.radians(60), 3, 'X') @ V((0, 0, 1)))


def paint(o, vs, cs):
    n = len(vs)
    a = o.data.attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    a.data.foreach_set('color', np.concatenate([np.clip(cs, 0, 4), np.ones((n, 1), np.float32)], 1).astype(np.float32).ravel())
    a = o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
    a.data.foreach_set('vector', np.asarray(vs, np.float32).ravel())


def tube(pts, rs, mat, sides=9, sub=5, ridge=0.0, ring=0.02):
    """휜 관 하나 (뿔·날개뼈): 점들을 부드럽게 잇는다. ridge = 마디 주름 깊이, ring = 주름 간격"""
    pts = [V(p) for p in pts]
    P, Rr = [], []
    for i in range(len(pts) - 1):
        a, b, c, d = pts[max(0, i - 1)], pts[i], pts[i + 1], pts[min(len(pts) - 1, i + 2)]
        for j in range(sub):
            t = j / sub
            P.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
            Rr.append(rs[i] * (1 - t) + rs[i + 1] * t)
    P.append(pts[-1])
    Rr.append(rs[-1])
    vs, run, side = [], 0.0, None
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(0, i - 1)]).normalized()
        side = (side - d * side.dot(d)).normalized() if side else d.cross(V((0.31, 0.2, 0.93))).normalized()
        up = d.cross(side)
        run += (p - P[i - 1]).length if i else 0
        r = Rr[i] * (1 - ridge * (0.5 + 0.5 * math.cos(run / ring * W2)))
        vs += [p + (side * math.cos(k / sides * W2) + up * math.sin(k / sides * W2)) * r for k in range(sides)]
    n = len(P)
    fs = [(i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k) for i in range(n - 1) for k in range(sides)]
    fs += [tuple(range(sides))[::-1], tuple((n - 1) * sides + k for k in range(sides))]
    return NM.mesh('tube', vs, fs, mat)


def ember(p, r, core, mid, deep, scale=(1, 1, 1), k=1.0):
    """눈구멍 속의 불빛: 가운데가 하얗게 타고 가장자리는 스러진다"""
    m = C.emission('glowember', mid, k)
    nt = m.node_tree
    e, o = [n for n in nt.nodes if n.type == 'EMISSION'][0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    lw, tr, mx, cr, ar = (nt.nodes.new('ShaderNode' + n) for n in ('LayerWeight', 'BsdfTransparent', 'MixShader', 'ValToRGB', 'ValToRGB'))
    lw.inputs['Blend'].default_value = 0.5
    els = cr.color_ramp.elements
    els[0].position, els[0].color = 0.02, (*core, 1)
    els[1].position, els[1].color = 0.5, (*deep, 1)
    q = els.new(0.2)
    q.color = (*mid, 1)
    ar.color_ramp.elements[0].position, ar.color_ramp.elements[0].color = 0.12, (1, 1, 1, 1)
    ar.color_ramp.elements[1].position, ar.color_ramp.elements[1].color = 0.8, (0, 0, 0, 1)
    for a, b in ((lw.outputs['Facing'], cr.inputs['Fac']), (lw.outputs['Facing'], ar.inputs['Fac']), (cr.outputs['Color'], e.inputs['Color']), (ar.outputs['Color'], mx.inputs[0]),
                 (tr.outputs[0], mx.inputs[1]), (e.outputs[0], mx.inputs[2]), (mx.outputs[0], o.inputs[0])):
        nt.links.new(a, b)
    b = C.ball(p, r, m, scale=scale, sub=1)
    b.visible_shadow = False
    return b


# ───────────── 깃털 ─────────────
def feather(p, d, up, L, w, mat, c0, c1, bend=0.06, tip=0.8, seed=0):
    """깃 하나: p 에서 d 쪽으로 L, 폭 w. 가운데 깃대가 살짝 솟고 끝은 둥글게 뾰족. c0 뿌리 → c1 끝"""
    rnd = random.Random(seed)
    p, d, up = V(p), V(d).normalized(), V(up).normalized()
    sd = d.cross(up).normalized()
    up = sd.cross(d).normalized()
    n, vs, cs, fs = 9, [], [], []
    c0, c1 = np.array(c0), np.array(c1)
    for j in range(n + 1):
        t = j / n
        r = w * (min(1, t / 0.18) ** 0.6 * 0.35 + 0.65 * min(1, t / 0.45)) * (1 if t < tip else math.sqrt(max(0, 1 - ((t - tip) / (1 - tip)) ** 2)))
        q = p + d * L * t - up * bend * L * t * t
        for k in (-1, -0.45, 0, 0.45, 1):
            notch = -0.035 * L * rnd.random() if abs(k) == 1 and 0.4 < t < 0.95 else 0
            vs.append(q + sd * r * k + d * notch + up * (0.012 if k == 0 else 0.004 if abs(k) < 1 else 0))
            c = c0 * (1 - t) + c1 * t
            cs.append(c * (1.75 if k == 0 else 0.92 if abs(k) < 1 else 1.3))
    fs = [(j * 5 + k, j * 5 + k + 1, j * 5 + k + 6, j * 5 + k + 5) for j in range(n) for k in range(4)]
    o = NM.mesh('feather', vs, fs, mat)
    paint(o, np.array([tuple(v) for v in vs], np.float32), np.array(cs, np.float32))
    o.modifiers.new('S', 'SOLIDIFY').thickness = 0.004
    return o


def feather_mat():
    m = K.flesh_mat('feathers', noise=16, mix=0.3, bump=0.25, rough=0.42, spec=0.5)
    return m


# ───────────── 까마귀 ─────────────
def crow_rest():
    r = {'pelvis': ((-0.02, 0, 0.8), (-0.2, 0, 0.74)), 'chest': ((0.02, 0, 0.82), (0.18, 0, 0.9)), 'neck': ((0.18, 0, 0.92), (0.25, 0, 1.0)),
         'head': ((0.25, 0, 1.0), (0.4, 0, 1.0)), 'jaw': ((0.31, 0, 0.965), (0.46, 0, 0.93)), 'tail0': ((-0.18, 0, 0.76), (-0.46, 0, 0.66))}
    for n, y in (('L', 1), ('R', -1)):
        r['wa' + n] = ((0.1, 0.075 * y, 0.9), (0.17, 0.33 * y, 0.95))
        r['wb' + n] = ((0.17, 0.33 * y, 0.95), (0.05, 0.62 * y, 0.95))
        r['leg' + n] = ((-0.03, 0.055 * y, 0.72), (0.02, 0.06 * y, 0.59))
    return r


def crow(P):
    B = K.Body(crow_rest())
    B.k = 0.05
    f, hi = P['feather'], P['edge']
    fm = feather_mat()
    B.ell('chest', (0.05, 0, 0.82), (0.18, 0.115, 0.12), rot=(0, -20, 0), col=f, fur=0.085)
    B.ell('pelvis', (-0.09, 0, 0.775), (0.15, 0.085, 0.085), rot=(0, -14, 0), col=f, fur=0.09)
    B.cone('neck', (0.13, 0, 0.88), (0.255, 0, 0.985), 0.088, 0.066, col=f, fur=0.075)
    B.ell('head', (0.27, 0, 1.0), (0.078, 0.066, 0.066), col=f, fur=0.05)
    for y in (1, -1):
        B.ell('leg' + ('L' if y > 0 else 'R'), (-0.02, 0.055 * y, 0.72), (0.058, 0.046, 0.085), col=f, fur=0.07)
    B.build('body', cell=0.0095, mat=fm)
    B.tufts(620, lambda p: V((-1.5, p[1] * 1.6, -0.55 - max(0, p[2] - 0.93) * 2)), fm, width=0.019, seed=5, dark=0.6, tip=2.9, jitter=0.14, lift=0.16)
    # 목과 뒤통수의 삐죽한 깃
    for i in range(9):
        a = (i / 8 - 0.5) * 2.1
        with B.rigid('neck' if i % 2 else 'head'):
            q = V((0.22, 0.062 * math.sin(a), 1.0 + 0.05 * math.cos(a)))
            feather(q, V((-1.0, 0.75 * math.sin(a), 0.42 * math.cos(a) - 0.1)), UP, 0.15 + 0.03 * (i % 3), 0.017, fm, f, hi, bend=0.12, tip=0.4, seed=i)
    arm = solid('arm', f, bump=0.3)
    # 날개: 안쪽 깃(둘째 마디까지) + 바깥 깃(손가락처럼 벌어짐) + 덮는 짧은 깃 두 겹
    for n, y in (('L', 1), ('R', -1)):
        s, w = B.rest['wa' + n]
        _, e = B.rest['wb' + n]
        up = V((0, 0, 1))
        with B.rigid('wa' + n):
            C.chain([s, w], [0.026, 0.016], arm, joints=True)
            for i in range(8):
                t = (i + 0.4) / 8
                p = s.lerp(w, t)
                feather(p - UP * 0.004 * i, V((-1, 0.1 * y + 0.22 * t * y, -0.05)), up, 0.24 + 0.06 * t, 0.034, fm, f, hi, bend=0.13, tip=0.82, seed=20 + i)
            for i in range(9):
                t = (i + 0.2) / 9
                feather(s.lerp(w, t) + V((0.012, 0, 0.016)), V((-1, 0.16 * y, 0.02)), up, 0.125 + 0.02 * (i % 2), 0.027, fm, K.rgb(f) * 1.15, K.rgb(hi) * 0.95, bend=0.16, tip=0.7, seed=40 + i)
            for i in range(9):
                t = i / 8
                feather(s.lerp(w, t) + V((0.022, 0, 0.026)), V((-1, 0.1 * y, 0.02)), up, 0.066, 0.02, fm, K.rgb(f) * 1.3, K.rgb(hi) * 1.05, bend=0.2, tip=0.6, seed=60 + i)
            for i in range(10):     # 아래에서 보이는 쪽도 짧은 깃으로 덮는다 (뼈대가 막대처럼 보이지 않게)
                t = i / 9
                feather(s.lerp(w, t) + V((0.03, 0, -0.014)), V((-1, 0.14 * y, -0.06)), -up, 0.13 + 0.02 * (i % 2), 0.027, fm, K.rgb(f) * 1.1, K.rgb(hi) * 0.8, bend=0.1, tip=0.7, seed=140 + i)
                feather(s.lerp(w, t) + V((0.038, 0, -0.02)), V((-1, 0.1 * y, -0.06)), -up, 0.07, 0.021, fm, K.rgb(f) * 1.4, K.rgb(hi), bend=0.16, tip=0.6, seed=160 + i)
        with B.rigid('wb' + n):
            C.chain([w, w.lerp(e, 0.45)], [0.016, 0.008], arm, joints=True)
            for i in range(9):
                t = i / 8
                a = math.radians(12 + 88 * t ** 0.92)
                d = V((-math.cos(a), math.sin(a) * y, 0.02))
                feather(w.lerp(e, 0.4 * t) - UP * 0.004 * (i - 8), d, up, 0.29 + 0.13 * math.sin(math.pi * min(1, 0.25 + t * 0.6)), 0.029 - 0.006 * t, fm, f, hi, bend=0.1 - 0.16 * t, tip=0.74, seed=80 + i)
            for i in range(7):
                t = i / 6
                a = math.radians(8 + 80 * t)
                feather(w.lerp(e, 0.36 * t) + V((0.008, 0, 0.018)), V((-math.cos(a), math.sin(a) * y, 0.03)), up, 0.135, 0.025, fm, K.rgb(f) * 1.2, K.rgb(hi), bend=0.1, tip=0.7, seed=100 + i)
            for i in range(8):
                t = i / 7
                a = math.radians(6 + 82 * t)
                d = V((-math.cos(a), math.sin(a) * y, -0.04))
                feather(w.lerp(e, 0.36 * t) + V((0.022, 0, -0.016)), d, -up, 0.145, 0.025, fm, K.rgb(f) * 1.1, K.rgb(hi) * 0.85, bend=0.08, tip=0.7, seed=180 + i)
                feather(w.lerp(e, 0.36 * t) + V((0.03, 0.006 * y, -0.022)), d, -up, 0.072, 0.019, fm, K.rgb(f) * 1.4, K.rgb(hi), bend=0.12, tip=0.6, seed=200 + i)
    # 꼬리: 부채꼴
    with B.rigid('tail0'):
        for i in range(7):
            a = (i / 6 - 0.5) * 0.95
            feather((-0.16, 0.03 * math.sin(a * 2), 0.77 - 0.003 * abs(i - 3)), V((-math.cos(a), math.sin(a), -0.3)), UP, 0.3 - 0.025 * abs(i - 3), 0.034, fm, f, hi, bend=-0.05, tip=0.82, seed=120 + i)
    # 다리와 발톱
    leg, claw = solid('leg', (0.1, 0.085, 0.075), bump=0.8), solid('claw', (0.05, 0.042, 0.036), rough=0.4)
    for n, y in (('L', 1), ('R', -1)):
        a, b = B.rest['leg' + n]
        with B.rigid('leg' + n):
            C.limb(a - UP * 0.03, b, 0.015, 0.0105, leg, sub=0, verts=8)
            C.ball(b, 0.015, leg)
            for dx, dy in ((1, 0.0), (0.72, 0.6), (0.72, -0.6), (-0.85, 0)):
                t = b + V((dx * 0.06, dy * 0.06, -0.028))
                C.limb(b, t, 0.0105, 0.0085, leg, sub=0, verts=7)
                C.limb(t, t + V((dx * 0.026, dy * 0.026, -0.036)), 0.0085, 0.0008, claw, sub=0, verts=6)
    # 해골 탈: 까마귀 머리뼈 (긴 부리, 큰 눈구멍)
    bn = P['bone']
    B.k = 0.018
    q = lambda x, y, z: V((0.268 + x, y, 1.0 + z))  # noqa: E731
    B.ell('head', q(0.024, 0, 0.012), (0.082, 0.071, 0.066), col=bn)
    B.cone('head', q(0.07, 0, 0.0), q(0.16, 0, -0.012), 0.046, 0.031, k=0.03, col=bn)
    B.cone('head', q(0.16, 0, -0.012), q(0.262, 0, -0.066), 0.031, 0.006, k=0.02, col=tuple(c * 0.62 for c in bn))
    B.cone('head', q(0.03, 0, 0.07), q(0.15, 0, 0.018), 0.014, 0.009, k=0.02, col=bn)       # 콧등
    for y in (1, -1):
        B.cone('head', q(0.072, 0.03 * y, 0.052), q(0.0, 0.072 * y, 0.05), 0.013, 0.013, k=0.014, col=bn)   # 눈두덩
        B.cone('head', q(0.075, 0.04 * y, -0.028), q(-0.03, 0.07 * y, -0.018), 0.012, 0.012, k=0.014, col=bn)   # 광대
        B.ell('head', q(0.052, 0.063 * y, 0.013), (0.035, 0.034, 0.028), rot=(0, 0, 24 * y), k=0.008, op='-')
        B.ell('head', q(0.125, 0.03 * y, 0.008), (0.02, 0.012, 0.007), rot=(0, 12, 0), k=0.005, op='-')     # 콧구멍
    B.ell('head', q(-0.075, 0, -0.012), (0.055, 0.09, 0.09), k=0.012, op='-')     # 뒤는 뚫려 있음 (탈)
    B.build('mask', cell=0.0052, mat=K.flesh_mat('bone', noise=22, mix=0.35, bump=0.45, rough=0.55), ao=(0.016, 0.8), ridge=(0.016, 0.6))
    B.k = 0.014
    B.path('jaw', [q(0.055, 0, -0.045), q(0.14, 0, -0.056), q(0.222, 0, -0.084)], [0.026, 0.02, 0.005], col=tuple(c * 0.72 for c in bn))
    B.build('jaw', cell=0.0055, mat=K.flesh_mat('bone2', noise=22, mix=0.35, bump=0.4, rough=0.55), ao=(0.014, 0.7), ridge=(0.014, 0.5))
    dark = style.material('hole', (0.006, 0.004, 0.004), noise_mix=0.1)
    strap = solid('strap', (0.14, 0.075, 0.04), bump=0.7)
    with B.rigid('head'):
        for y in (1, -1):
            C.ball(q(0.03, 0.04 * y, 0.013), 0.028, dark, sub=1)
            ember(q(0.056, 0.054 * y, 0.012), 0.024, (1.0, 0.72, 0.3), P['eye'], tuple(c * 0.4 for c in P['eye']))
        # 탈을 묶은 가죽끈
        for i in range(16):
            a, b = i / 16 * W2, (i + 1) / 16 * W2
            g = lambda t: q(-0.022, 0.079 * math.sin(t), 0.0 + 0.076 * math.cos(t))  # noqa: E731
            C.limb(g(a), g(b), 0.0078, 0.0078, strap, sub=0, verts=6)
    # 목걸이: 낡은 금 고리와 붉은 돌 (주운 보물)
    gold, gem = solid('gold', (0.42, 0.26, 0.07), rough=0.35, noise_mix=0.3), solid('gem', (0.5, 0.02, 0.02), rough=0.2, noise_mix=0.1)
    with B.rigid('neck'):
        ax = V((0.62, 0, 0.78)).normalized()
        u, w = V((0, 1, 0)), ax.cross(V((0, 1, 0)))
        c = V((0.185, 0, 0.9))
        pts = [c + (u * math.cos(t / 28 * W2) * 0.1 + w * math.sin(t / 28 * W2) * 0.098) for t in range(28)]
        for i in range(28):
            C.limb(pts[i], pts[(i + 1) % 28], 0.0095, 0.0095, gold, sub=0, verts=7)
        low = min(pts, key=lambda p: -p.x)
        C.ball(low + V((0.012, 0, -0.026)), 0.026, gold, scale=(0.55, 1, 1.15))
        C.ball(low + V((0.024, 0, -0.026)), 0.017, gem, scale=(0.6, 1, 1.2))
    return B


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def crow_flap(t, load=0.0):
    """날갯짓 한 번의 자세 값. t 0 = 날개가 맨 위. 내려칠 때는 빠르고, 올릴 때는 손목을 접어 천천히. load = 짐을 든 만큼 크고 깊게"""
    w = W2 * t + 0.32 * (1 - math.cos(W2 * t))
    c, s_ = math.cos(w), math.sin(w)
    fold = max(0.0, -math.sin(w - 0.25))
    return D(z=-0.026 * s_ - 0.006 * load, pitch=-30 - 7 * load - 3 * c, up=15 + (42 + 6 * load) * c, out=-16 + 26 * math.cos(w - 0.85), fold=8 + 40 * fold, twist=-24 + 13 * s_,
             neck=13 + 3 * c + 4 * load, head=11 + 2 * c, jaw=11, tail=-9 - 7 * math.sin(w - 0.9), legL=50 - 16 * load + 4 * s_, legR=64 - 22 * load + 4 * s_, legz=-0.075 * load, face=-8)


CROW_DIVE = D(z=0.0, pitch=34, up=40, out=-10, fold=66, twist=-6, neck=-14, head=-6, jaw=3, tail=2, legL=74, legR=80, legz=0.0, face=14)
CROW_GRAB = D(z=0.0, pitch=-54, up=50, out=10, fold=6, twist=-34, neck=30, head=24, jaw=18, tail=-26, legL=2, legR=8, legz=-0.08, face=0)


def crow_vals(act, t):
    mixv = lambda a, b, k: {q: a[q] * (1 - k) + b[q] * k for q in a}  # noqa: E731
    if act == 'carry':
        return crow_flap(t, 1.0)
    if act == 'dive':       # 날개를 접으며 고개를 떨군다 → 그대로 내리꽂힘 (마지막 장이 멈춤 자세)
        return mixv(crow_flap(0.02), CROW_DIVE, ease((t + 0.25) * 1.0))
    if act == 'grab':       # 날개를 펼쳐 멈추며 발을 뻗는다 → 움켜쥐고 날개를 끝까지 든다
        return mixv(CROW_DIVE, CROW_GRAB, ease((t + 0.25) / 0.5)) if t < 0.5 else mixv(CROW_GRAB, crow_flap(0.0, 1.0), ease((t - 0.25) / 0.75))
    return crow_flap(t)


def crow_pose(B, act, t):
    q = crow_vals(act, t)
    M = {}
    M['pelvis'] = Matrix.Translation((0, 0, q['z'])) @ K.around((0.02, 0, 0.84), K.euler(q['pitch'], 0, 0))
    M['chest'] = M['pelvis']
    M['neck'] = M['chest'] @ K.around(B.rest['neck'][0], K.euler(q['neck'], -8, 0))
    M['head'] = M['neck'] @ K.around(B.rest['head'][0], K.euler(q['head'], -10, -6)) @ K.around(B.rest['head'][0], Matrix.Scale(1.24, 4))
    M['jaw'] = M['head'] @ K.around(B.rest['jaw'][0], K.euler(q['jaw'], 0, 0))
    M['tail0'] = M['pelvis'] @ K.around(B.rest['tail0'][0], K.euler(q['tail'], 0, 0))
    for n, y in (('L', 1), ('R', -1)):
        M['leg' + n] = M['pelvis'] @ Matrix.Translation((0, 0, q['legz'])) @ K.around(B.rest['leg' + n][0], K.euler(q['leg' + n], 0, 0))
        a, b = B.rest['wa' + n][0], B.rest['wb' + n][0]
        M['wa' + n] = M['chest'] @ K.around(a, K.euler(q['twist'], (-4 + q['fold'] * 0.35) * y, q['up'] * y))
        M['wb' + n] = M['wa' + n] @ K.around(b, K.euler(0, q['fold'] * y, q['out'] * y))
    M['face'] = math.radians(q['face'])
    return M


# ───────────── 푸른 불 ─────────────
TON = 12


def fire_mat(name='glowwisp', k=1.0):
    m = P_.flames(name, k)
    nt = m.node_tree
    e, o = [n for n in nt.nodes if n.type == 'EMISSION'][0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    at, tr, mx = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader')
    at.attribute_name = 'Fade'
    for a, b in ((at.outputs['Fac'], mx.inputs[0]), (tr.outputs[0], mx.inputs[1]), (e.outputs[0], mx.inputs[2]), (mx.outputs[0], o.inputs[0])):
        nt.links.new(a, b)
    return m


class Fire:
    """카메라를 마주 보는 얇은 불꽃 갈래들. 자리는 장면마다 flow 가 잡는다"""

    def __init__(self, B, items, P, bone='head'):
        self.items = items
        core, mid, deep = (np.array(P[k]) for k in ('core', 'mid', 'deep'))
        cs, fd, fs = [], [], []
        for q in items:
            b0 = len(cs)
            for j in range(TON + 1):
                h = j / TON
                for k in range(5):
                    x = abs(k - 2) / 2
                    hot = q['hot'] * (1 - h) ** 1.5 * (1 - x) ** 0.8
                    cs.append(core * hot + mid * (1 - hot) * (1 - 0.55 * h) + deep * h * 0.8)
                    fd.append(q['a'] * (1 - x) ** 1.1 * min(1.0, h / 0.14 + 0.05) * (1 - h) ** 0.7)
            fs += [(b0 + j * 5 + k, b0 + j * 5 + k + 1, b0 + j * 5 + k + 6, b0 + j * 5 + k + 5) for j in range(TON) for k in range(4)]
        self.n = len(cs)
        self.o = NM.mesh('fire', [(0, 0, 0.8)] * self.n, fs, fire_mat())
        paint(self.o, np.zeros((self.n, 3), np.float32), np.array(cs, np.float32))
        f = self.o.data.attributes.new('Fade', 'FLOAT', 'POINT')
        f.data.foreach_set('value', np.array(fd, np.float32))
        self.o.visible_shadow = False
        bpy.context.scene['flame'] = 'blue'
        B.rigids.append([self.o, bone, Matrix.Identity(4)])

    def flow(self, w, wind):
        """w = 한 바퀴 도는 때 (0~2π), wind = 쏠리는 쪽"""
        wind, out = V(wind), []
        for q in self.items:
            life = (w / W2 * q['n'] + q['ph']) % 1
            g = 0.55 + 0.45 * math.sin(math.pi * life) if q.get('stay') else math.sin(math.pi * life) ** 0.7
            ln, wd = q['ln'] * g, q['wd'] * (0.4 + 0.6 * g) * (g > 0.02)
            at = V(q['p']) + (V(q['d']) * 0.05 + UP * 0.05) * life
            pts = []
            for j in range(TON + 1):
                h = j / TON
                d = V(q['d']) * (1 - h) + (UP + wind) * h
                pts.append((pts[-1] if pts else at) + d.normalized() * ln / TON if j else at)
            sw = CAM.cross(UP).normalized()
            pts = [p + sw * q['sw'] * math.sin(j / TON * 6.0 - q['n'] * w + q['ph'] * W2) * (j / TON) * ln for j, p in enumerate(pts)]
            for j in range(TON + 1):
                h = j / TON
                t = pts[min(j + 1, TON)] - pts[max(0, j - 1)]
                sd = t.cross(CAM)
                sd = sd.normalized() if sd.length > 1e-7 else V((0, 1, 0))
                r = wd * (0.35 + 0.65 * math.sin(math.pi * min(1.0, h * 0.85 + 0.18))) * (1 - h) ** 0.5
                out += [pts[j] + sd * r * (k - 2) / 2 for k in range(5)]
        self.o.data.vertices.foreach_set('co', np.array([tuple(p) for p in out], np.float32).ravel())
        self.o.data.update()


# ───────────── 불타는 해골 ─────────────
SK = V((0.02, 0, 0.88))
SR = 0.165


def skull_rest():
    return {'pelvis': ((0, 0, 0.8), (0, 0, 0.9)), 'chest': ((0, 0, 0.8), (0, 0, 0.9)), 'head': (tuple(SK), (0.2, 0, 0.88)), 'jaw': (tuple(SK + V((-0.06, 0, -0.42)) * SR), (0.16, 0, 0.68))}


def lamp(at, color, watt, size=0.05):
    bpy.ops.object.light_add(type='POINT', location=at)
    o = bpy.context.object
    o.data.color, o.data.energy, o.data.shadow_soft_size = color, watt, size
    return o


def skull_fire(B, P, k=1.0):
    rnd, it = random.Random(8), []
    for i in range(260):        # 정수리·뒤통수·턱선에서 피어올라 뒤로 쓸리는 불
        z = rnd.uniform(-1.0, 1.0)
        ph = rnd.uniform(-math.pi, math.pi)
        d = V((math.sqrt(1 - z * z) * math.cos(ph), math.sqrt(1 - z * z) * math.sin(ph), z))
        if d.x > 0.1 + 0.25 * max(0, d.z) or (d.x > -0.15 and d.z < -0.5):
            continue
        big = i % 3 == 0
        back = d.x < -0.25
        it.append(D(p=SK + V((-0.03 + d.x * SR * 1.02, d.y * SR * 0.7, 0.03 + d.z * SR * 0.72)), d=d * (0.9 if back else 0.55) + UP * 0.35, ln=(rnd.uniform(0.3, 0.52) if big else rnd.uniform(0.14, 0.28)) * (0.72 + 0.28 * max(0, d.z)) * k,
                    wd=rnd.uniform(0.065, 0.105) if big else rnd.uniform(0.026, 0.05), hot=0.15 if big else 0.95, a=0.6 if big else 0.85, n=rnd.choice((1, 2)), ph=rnd.random(), sw=rnd.uniform(0.05, 0.14)))
    B.fire = Fire(B, it, P)


def skull(P):
    """순한 얼굴: 둥근 머리통, 크고 동그란 눈구멍, 짧은 코와 턱, 다문 입에 고른 이"""
    B = K.Body(skull_rest())
    s = SR
    q = lambda x, y, z: SK + V((x, y, z)) * s  # noqa: E731
    r3 = lambda *a: tuple(v * s for v in a)  # noqa: E731
    c = P['bone']
    hi, pit = tuple(v * 1.18 for v in c), (0.006, 0.012, 0.035)
    B.k = 0.035
    B.ell('head', q(-0.08, 0, 0.24), r3(1.02, 0.92, 0.88), col=c)
    B.ell('head', q(0.34, 0, 0.24), r3(0.6, 0.72, 0.6), col=c)                                    # 볼록한 이마
    B.cone('head', q(0.4, 0, -0.32), q(0.56, 0, -0.6), 0.4 * s, 0.33 * s, k=0.035, col=c)          # 짧은 위턱
    B.cone('head', q(0.84, 0, -0.1), q(0.9, 0, -0.24), 0.08 * s, 0.07 * s, k=0.014, col=hi)        # 콧등
    for y in (1, -1):
        B.cone('head', q(0.86, 0.2 * y, 0.24), q(0.62, 0.68 * y, 0.14), 0.1 * s, 0.1 * s, k=0.026, col=c)        # 눈썹뼈: 바깥이 처진 순한 눈매
        B.cone('head', q(0.74, 0.42 * y, -0.44), q(0.36, 0.76 * y, -0.34), 0.13 * s, 0.13 * s, k=0.026, col=hi)     # 둥근 광대
        B.cone('head', q(0.36, 0.76 * y, -0.34), q(-0.15, 0.82 * y, -0.18), 0.1 * s, 0.09 * s, k=0.02, col=c)
        B.ell('head', q(0.08, 1.02 * y, 0.04), r3(0.34, 0.16, 0.28), k=0.02, op='-')
        B.ell('head', q(0.76, 0.4 * y, -0.06), r3(0.42, 0.285, 0.275), rot=(-10 * y, 0, 0), k=0.01, op='-')     # 크고 동그란 눈구멍
        B.ell('head', q(0.76, 0.4 * y, -0.06), r3(0.4, 0.25, 0.24), rot=(-10 * y, 0, 0), k=0.016, op='paint', col=pit)
        B.ell('head', q(0.9, 0.06 * y, -0.385), r3(0.2, 0.05, 0.085), rot=(-16 * y, 0, 0), k=0.005, op='-')
        B.ell('head', q(0.9, 0.06 * y, -0.385), r3(0.2, 0.045, 0.08), rot=(-16 * y, 0, 0), k=0.008, op='paint', col=pit)
    for a, b in zip([(0.55, -0.42, 0.72), (0.42, -0.36, 0.86), (0.3, -0.46, 0.95)], [(0.42, -0.36, 0.86), (0.3, -0.46, 0.95), (0.1, -0.38, 1.05)]):     # 작은 금
        B.cone('head', q(*a), q(*b), 0.028 * s, 0.022 * s, k=0.004, op='-')
        B.cone('head', q(*a), q(*b), 0.044 * s, 0.034 * s, k=0.006, op='paint', col=pit)
    bm = K.flesh_mat('bone', noise=9, mix=0.36, bump=0.42, rough=0.62)
    B.build('skull', cell=0.0056, mat=bm, ao=(0.02, 0.85), ridge=(0.02, 0.45))
    B.k = 0.022
    for y in (1, -1):
        B.path('jaw', [q(-0.02, 0.66 * y, -0.42), q(0.06, 0.6 * y, -0.78), q(0.42, 0.38 * y, -0.98), q(0.68, 0.14 * y, -1.03)], [0.1 * s, 0.135 * s, 0.13 * s, 0.155 * s], k=0.022, col=c)
    B.ell('jaw', q(0.7, 0, -1.03), r3(0.16, 0.24, 0.14), k=0.022, col=hi)
    B.build('jawbone', cell=0.0056, mat=bm, ao=(0.018, 0.8), ridge=(0.018, 0.45))
    tooth, dark = solid('tooth', tuple(v * 1.2 for v in c), noise_scale=20, noise_mix=0.3, bump=0.25), style.material('hole', (0.004, 0.006, 0.014), noise_mix=0.1)
    for bone, z, dz in (('head', -0.79, -0.018), ('jaw', -0.94, 0.017)):      # 고른 이 (송곳니 없음), 입꼬리가 살짝 올라감
        with B.rigid(bone):
            for i in range(-4, 5):
                a = i / 4 * 1.05
                b = q(0.47 + 0.36 * math.cos(a), 0.36 * math.sin(a), z + 0.05 * (i / 4) ** 2)
                tube([b - UP * dz, b + UP * dz * 0.3, b + UP * dz], [0.0108, 0.0106, 0.0072], tooth, sub=3)
    with B.rigid('head'):
        C.ball(q(0.34, 0, -0.84), 0.3 * s, dark, scale=(1.3, 1.0, 0.5))
        for y in (1, -1):
            ember(q(0.52, 0.41 * y, -0.07), 0.039, P['core'], P['mid'], P['deep'], (0.6, 1.0, 1.0))
        lamp(q(-0.2, 0, 1.75), P['mid'], 1.6)
        lamp(q(-0.7, 1.6, 0.2), P['mid'], 1.5)
        lamp(q(-0.7, -1.6, 0.2), P['mid'], 1.5)
    skull_fire(B, P, 0.82)
    return B


def skull_vals(act, t):
    """둥실 떠 있고, 내려갈 때 입을 쩍 벌리고, 덥석 물어 온다. w = 불꽃이 도는 때, wind = 불꽃이 쏠리는 쪽"""
    w, shut, wide = W2 * t, 2.0, 32.0
    mixv = lambda a, b, k: {q: a[q] * (1 - k) + b[q] * k for q in a}  # noqa: E731
    idle = lambda w: D(z=0.022 * math.sin(w), pitch=-16 + 3 * math.sin(w + 0.8), roll=-9 + 2 * math.sin(w), jaw=shut + 1.5 * math.sin(w), wx=-0.55, wz=0.25, face=-22)  # noqa: E731
    load = lambda w: D(z=0.014 * math.sin(w), pitch=-19 + 2 * math.sin(w + 0.8), roll=-6 + 2 * math.sin(w), jaw=shut + 7, wx=-0.95, wz=0.05, face=-16)  # noqa: E731
    dive = D(z=0.0, pitch=-16, roll=12, jaw=wide, wx=-1.5, wz=0.5, face=2)
    bite = D(z=0.0, pitch=-24, roll=6, jaw=wide + 9, wx=-0.6, wz=0.9, face=-6)
    if act == 'carry':
        return load(w), w
    if act == 'dive':
        return mixv(idle(0.0), dive, ease(t + 0.25)), W2 * t * 0.5
    if act == 'grab':
        return (mixv(dive, bite, ease((t + 0.25) / 0.5)) if t < 0.5 else mixv(bite, load(0.0), ease((t - 0.25) / 0.5))), W2 * (0.5 + t * 0.5)
    return idle(w), w


def skull_pose(B, act, t):
    q, w = skull_vals(act, t)
    M = {'pelvis': Matrix.Translation((0, 0, q['z']))}
    M['chest'] = M['pelvis']
    M['head'] = M['pelvis'] @ K.around(SK, K.euler(q['pitch'], -4, q['roll']))
    M['jaw'] = M['head'] @ K.around(B.rest['jaw'][0], K.euler(q['jaw'], 0, 0))
    B.fire.flow(w, (q['wx'], 0, q['wz']))
    M['face'] = math.radians(q['face'])
    return M


# ───────────── 새끼 용 ─────────────
def wings(B, P, bone, horn):
    """박쥐 날개: 휜 손가락뼈 사이에 한 장으로 이어진 막. 마디가 굽어도 막이 끊기지 않게 점마다 뼈 무게를 준다"""
    mat = K.flesh_mat('web', noise=11, mix=0.5, bump=0.35, rough=0.55)
    nt = mat.node_tree
    bs = nt.nodes['Principled BSDF']
    at = next(n for n in nt.nodes if n.type == 'ATTRIBUTE' and n.attribute_name == 'Col')
    nt.links.new(at.outputs['Color'], bs.inputs['Emission Color'])      # 막이 살짝 비치는 느낌
    bs.inputs['Emission Strength'].default_value = 0.42
    web, rim = np.array(P['web']), np.array(P['web']) * 0.3
    for n, y in (('L', 1), ('R', -1)):
        s, w = B.rest['wa' + n]
        tips = [V((-0.2, 0.62 * y, 1.2)), V((-0.22, 0.66 * y, 0.93)), V((-0.2, 0.47 * y, 0.72)), V((-0.11, 0.075 * y, 0.68))]
        bow = [V((0, 0.02 * y, 0.05)), V((0, 0.03 * y, 0.045)), V((0, 0.035 * y, 0.02)), V((0, 0, 0))]

        def ray(k, t):
            return w.lerp(tips[k], t) + bow[k] * math.sin(math.pi * t)

        vs, cs, ws, fs = [], [], [], []
        iw, ib, ic = (B.names.index(q) for q in ('wa' + n, 'wb' + n, 'chest'))
        NT, NU = 8, 8

        def add(p, c, wt):
            vs.append(p)
            cs.append(c)
            row = np.zeros(len(B.names), np.float32)
            for i, v in wt:
                row[i] += v
            ws.append(row)

        for k in range(3):
            b0, deep = len(vs), (0.2, 0.22, 0.2)[k]
            for i in range(NU + 1):
                u = i / NU
                for j in range(NT + 1):
                    t = j / NT * (1 - deep * math.sin(math.pi * u) ** 0.8)
                    p = ray(k, t).lerp(ray(k + 1, t), u)
                    p += V((-0.05, 0, 0)) * math.sin(math.pi * u) * math.sin(math.pi * min(1, j / NT)) * 0.8     # 바람을 안고 부푼다
                    q = math.sin(math.pi * u) ** 0.6
                    c = rim * (1 - q) + web * q * (1.35 - 0.8 * j / NT)
                    add(p, c, [(ib, 1.0 if k < 2 else 1 - u * t), (ic, 0.0 if k < 2 else u * t)])
            fs += [(b0 + i * (NT + 1) + j, b0 + i * (NT + 1) + j + 1, b0 + (i + 1) * (NT + 1) + j + 1, b0 + (i + 1) * (NT + 1) + j) for i in range(NU) for j in range(NT)]
        b0 = len(vs)
        for i in range(NU + 1):     # 어깨와 몸통 쪽 막
            u = i / NU
            for j in range(NT + 1):
                t = j / NT
                a, b = w.lerp(tips[3], t), s.lerp(V((-0.11, 0.03 * y, 0.72)), t)
                add(a.lerp(b, u), rim * u + web * (1 - u) * (0.9 - 0.4 * t), [(ib, (1 - t) * (1 - u)), (iw, (1 - t) * u), (ic, t)])
        fs += [(b0 + i * (NT + 1) + j, b0 + i * (NT + 1) + j + 1, b0 + (i + 1) * (NT + 1) + j + 1, b0 + (i + 1) * (NT + 1) + j) for i in range(NU) for j in range(NT)]
        va = np.array([tuple(p) for p in vs], np.float32)
        o = NM.mesh('web', va.tolist(), fs, mat)
        paint(o, va, np.array(cs, np.float32))
        o.modifiers.new('S', 'SOLIDIFY').thickness = 0.006
        B.skins.append([o, va, np.array(ws, np.float32)])
        with B.rigid('wa' + n):
            tube([s, s.lerp(w, 0.5) + V((0.012, 0, -0.014)), w], [0.03, 0.021, 0.0185], bone)
        with B.rigid('wb' + n):
            C.ball(w, 0.0235, bone)
            tube([w, w + V((0.025, -0.01 * y, 0.045)), w + V((0.055, -0.012 * y, 0.07))], [0.0145, 0.0095, 0.001], horn)      # 날개 엄지발톱
            for k in range(3):
                pts = [ray(k, t) for t in (0, 0.25, 0.5, 0.75, 1.0)]
                tube(pts, [0.0145, 0.0115, 0.009, 0.0065, 0.002], bone, sub=4, sides=7)
def dragon_rest():
    r = {'pelvis': ((-0.03, 0, 0.66), (-0.03, 0, 0.76)), 'chest': ((0.0, 0, 0.78), (0.03, 0, 0.9)), 'neck': ((0.03, 0, 0.9), (0.08, 0, 0.99)), 'head': ((0.08, 0, 1.0), (0.25, 0, 1.02)),
         'jaw': ((0.11, 0, 0.985), (0.28, 0, 0.955))}
    for n, y in (('L', 1), ('R', -1)):
        r['wa' + n] = ((-0.075, 0.05 * y, 0.9), (-0.15, 0.26 * y, 1.06))
        r['wb' + n] = ((-0.15, 0.26 * y, 1.06), (-0.2, 0.5 * y, 1.0))
        r['arm' + n] = ((0.07, 0.1 * y, 0.83), (0.17, 0.115 * y, 0.76))
        r['leg' + n] = ((0.02, 0.085 * y, 0.66), (0.08, 0.11 * y, 0.52))
    return P_.tail_rest(r, [(-0.12, 0, 0.64), (-0.22, 0, 0.56), (-0.32, 0, 0.52), (-0.42, 0, 0.53), (-0.5, 0, 0.58), (-0.55, 0, 0.66)])


def dragon(P):
    B = K.Body(dragon_rest())
    f, be, dk = P['scale'], P['belly'], tuple(c * 0.6 for c in P['scale'])
    sk = K.flesh_mat('scales', noise=26, mix=0.45, bump=0.9, rough=0.42, spec=0.55)
    B.k = 0.05
    B.ell('pelvis', (-0.025, 0, 0.69), (0.125, 0.12, 0.125), col=f)
    B.ell('chest', (0.01, 0, 0.81), (0.105, 0.108, 0.11), col=f)
    B.cone('neck', (0.02, 0, 0.88), (0.075, 0, 0.99), 0.078, 0.062, col=f)
    B.path('tail0', [(-0.09, 0, 0.66), (-0.22, 0, 0.56)], [0.082, 0.056], col=f)
    for i in range(1, 5):
        a, b = B.rest[f'tail{i}']
        B.cone(f'tail{i}', a, b, 0.056 - 0.011 * (i - 1), 0.045 - 0.011 * (i - 1), k=0.03, col=f)
    for n, y in (('L', 1), ('R', -1)):
        B.path('arm' + n, [(0.045, 0.09 * y, 0.85), (0.085, 0.125 * y, 0.79), (0.15, 0.1 * y, 0.765)], [0.04, 0.03, 0.025], k=0.03, col=f)
        B.path('leg' + n, [(-0.01, 0.085 * y, 0.65), (0.075, 0.125 * y, 0.6), (0.04, 0.12 * y, 0.52)], [0.064, 0.05, 0.03], k=0.035, col=f)
        B.path('leg' + n, [(0.04, 0.12 * y, 0.52), (0.085, 0.125 * y, 0.495)], [0.032, 0.028], k=0.02, col=dk)
    # 배: 가로 비늘 판
    for i in range(8):
        z = 0.58 + i * 0.043
        x = 0.098 - 0.55 * (z - 0.7) ** 2 * 6 * 0.3
        B.ell('pelvis' if z < 0.75 else 'chest', (x - 0.018 + (0.012 if z > 0.85 else 0), 0, z), (0.036, 0.074 - 0.12 * abs(z - 0.7), 0.0235), rot=(0, 12, 0), k=0.012, col=be)
    B.build('body', cell=0.0088, mat=sk, ao=(0.024, 0.8), ridge=(0.022, 0.65))

    # 머리: 큼직하고 둥근 새끼 얼굴, 짧은 주둥이
    q = lambda x, y, z: V((0.085 + x, y, 1.03 + z))  # noqa: E731
    B.k = 0.035
    B.ell('head', q(0.02, 0, 0.02), (0.118, 0.106, 0.098), col=f)
    B.cone('head', q(0.09, 0, -0.008), q(0.178, 0, -0.022), 0.066, 0.05, k=0.045, col=f)
    B.ell('head', q(0.186, 0, -0.004), (0.035, 0.046, 0.03), k=0.025, col=f)
    for y in (1, -1):
        B.cone('head', q(0.128, 0.034 * y, 0.066), q(0.045, 0.098 * y, 0.084), 0.021, 0.02, k=0.02, col=tuple(c * 1.3 for c in f))    # 눈두덩
        B.ell('head', q(0.196, 0.026 * y, 0.016), (0.02, 0.014, 0.012), k=0.014, col=f)
        B.ell('head', q(0.07, 0.078 * y, -0.034), (0.05, 0.034, 0.04), k=0.03, col=f)     # 볼
        B.ell('head', q(0.096, 0.082 * y, 0.032), (0.036, 0.034, 0.033), rot=(0, 0, 34 * y), k=0.01, op='-')
        B.ell('head', q(0.217, 0.024 * y, 0.013), (0.011, 0.0065, 0.0065), k=0.004, op='-')
    B.ell('head', q(0.13, 0, -0.064), (0.115, 0.062, 0.016), rot=(0, 7, 0), k=0.008, op='-')
    B.build('head', cell=0.0058, mat=sk, ao=(0.018, 0.8), ridge=(0.018, 0.6))
    B.k = 0.02
    B.path('jaw', [q(0.03, 0, -0.07), q(0.11, 0, -0.082), q(0.178, 0, -0.078)], [0.05, 0.043, 0.034], col=be)
    B.build('jaw', cell=0.0065, mat=sk, ao=(0.016, 0.7), ridge=(0.016, 0.5))

    horn = solid('horn', P['horn'], noise_scale=22, bump=0.9, rough=0.5)
    tooth = solid('tooth', (0.72, 0.66, 0.52), noise_mix=0.2)
    spike = solid('spike', P['horn'], noise_scale=16, bump=0.7)
    dark = style.material('hole', (0.02, 0.004, 0.003), noise_mix=0.1)
    gold, amber = C.emission('eye', P['eye'], 0.85), C.emission('eye2', tuple(c * 0.45 for c in P['eye']), 0.8)
    slit = C.emission('slit', (0.01, 0.004, 0.0), 1.0)
    shine = C.emission('shine', (1.0, 0.97, 0.88), 1.3)
    with B.rigid('head'):
        C.ball(q(0.1, 0, -0.05), 0.05, dark, scale=(1.6, 0.95, 0.35))
        for y in (1, -1):
            c = q(0.088, 0.071 * y, 0.032)
            n = V((0.88, 0.5 * y, 0.14)).normalized()
            C.ball(c, 0.0335, amber, sub=1).visible_shadow = False
            C.ball(c + n * 0.0105, 0.0255, gold, sub=1).visible_shadow = False
            side = n.cross(UP).normalized()
            up = side.cross(n)
            o = C.ball(c + n * 0.0305, 0.021, slit, scale=(0.36, 0.3, 1.0), sub=1)
            o.rotation_euler = (0, 0, math.atan2(n.y, n.x))
            C.ball(c + n * 0.031 + up * 0.0145 + side * 0.0115, 0.0045, shine, sub=1)
            # 뿔: 뒤로 휘어 오름, 뒤에 작은 뿔 하나 더
            pts = [q(-0.02, 0.062 * y, 0.085), q(-0.07, 0.092 * y, 0.135), q(-0.135, 0.108 * y, 0.16), q(-0.205, 0.104 * y, 0.205)]
            tube(pts, [0.029, 0.023, 0.0155, 0.0015], horn, sub=12, ridge=0.16, ring=0.021)
            tube([q(-0.03, 0.08 * y, 0.02), q(-0.1, 0.125 * y, 0.045), q(-0.16, 0.14 * y, 0.08)], [0.019, 0.013, 0.0012], horn, sub=9, ridge=0.14, ring=0.018)
            for i in range(4):
                a = q(0.105 + 0.03 * i, (0.056 - 0.0075 * i) * y, -0.048)
                C.limb(a, a + V((0.002, 0, -0.03 if i == 3 else -0.018)), 0.0078, 0.0008, tooth, sub=0, verts=6)
    # 등 가시: 머리부터 꼬리까지
    for b, x, z, L in (('head', 0.02, 1.142, 0.034), ('chest', -0.075, 0.955, 0.07), ('chest', -0.1, 0.87, 0.07), ('pelvis', -0.14, 0.785, 0.066), ('pelvis', -0.165, 0.7, 0.058)):
        with B.rigid(b):
            C.limb((x + 0.02, 0, z - 0.012), (x - L * 0.75, 0, z + L * 0.72), 0.023, 0.001, spike, sub=0, verts=7)
    for i in range(5):
        a, b = B.rest[f'tail{i}']
        d = (b - a).normalized()
        n = V((-d.z, 0, d.x))
        n = n if n.z > 0 else -n
        with B.rigid(f'tail{i}'):
            r = 0.056 - 0.011 * i
            C.limb(a + n * r * 0.7, a + n * (r + 0.042 - 0.005 * i) - d * -0.02, 0.0165 - 0.002 * i, 0.001, spike, sub=0, verts=7)
    # 꼬리 끝: 창날
    a, b = B.rest['tail4']
    d = (b - a).normalized()
    n = V((-d.z, 0, d.x)).normalized()
    with B.rigid('tail4'):
        out = [b - d * 0.012, b + n * 0.058 - d * 0.006, b + n * 0.026 + d * 0.04, b + d * 0.12, b - n * 0.026 + d * 0.04, b - n * 0.058 - d * 0.006]
        mid = b + d * 0.035
        vs = [mid + V((0, 0.016, 0)), mid - V((0, 0.016, 0))] + out
        fs = [(0, 2 + i, 2 + (i + 1) % 6) for i in range(6)] + [(1, 2 + (i + 1) % 6, 2 + i) for i in range(6)]
        NM.mesh('spade', vs, fs, horn, smooth=False)
    # 발톱
    for n_, y in (('L', 1), ('R', -1)):
        with B.rigid('arm' + n_):
            for k in (-1, 0, 1):
                a = V((0.16, 0.1 * y + 0.017 * k, 0.76))
                C.chain([a, a + V((0.024, 0.006 * k, -0.004)), a + V((0.04, 0.008 * k, -0.026))], [0.0105, 0.0085, 0.001], horn, joints=False)
        with B.rigid('leg' + n_):
            for k in (-1, 0, 1):
                a = V((0.095, 0.125 * y + 0.022 * k, 0.492))
                C.chain([a, a + V((0.03, 0.008 * k, -0.003)), a + V((0.046, 0.01 * k, -0.024))], [0.0125, 0.0105, 0.001], horn, joints=False)
    wings(B, P, solid('wingbone', tuple(c * 1.35 for c in f), bump=0.6), horn)
    return B


def dragon_flap(t, load=0.0):
    """까마귀보다 무겁게: 깊게 내려치고 몸이 크게 떠오른다. 꼬리와 다리는 늦게 따라온다"""
    w = W2 * t + 0.32 * (1 - math.cos(W2 * t))
    c, s_ = math.cos(w), math.sin(w)
    fold = max(0.0, -math.sin(w - 0.25))
    return D(z=-0.034 * s_ - 0.008 * load, pitch=5 - 4 * load - 3 * c, chest=5 + 2 * s_, up=2 + (41 + 5 * load) * c, out=-8 + 24 * math.cos(w - 0.85), fold=2 + 30 * fold, twist=2 + 11 * s_, back=6 + 8 * fold,
             neck=-4 + 3 * c, head=2 + 2 * c + 5 * load, jaw=8, ty0=34, ty=13, tw=w, tamp=6, tl=3, armp=6 + 7 * math.sin(w - 0.8) + 14 * load, legL=8 - 12 * load + 7 * math.sin(w - 0.9), legR=20 - 20 * load + 7 * math.sin(w - 0.9), face=-14)


DRAGON_DIVE = D(z=0.0, pitch=58, chest=6, up=44, out=4, fold=44, twist=-20, back=26, neck=-22, head=-24, jaw=4, ty0=14, ty=5, tw=0.6, tamp=3, tl=-3, armp=34, legL=44, legR=52, face=16)
DRAGON_GRAB = D(z=0.0, pitch=-20, chest=-4, up=44, out=14, fold=0, twist=-10, back=0, neck=14, head=16, jaw=22, ty0=30, ty=10, tw=1.2, tamp=5, tl=8, armp=-16, legL=-34, legR=-28, face=0)


def dragon_vals(act, t):
    mixv = lambda a, b, k: {q: a[q] * (1 - k) + b[q] * k for q in a}  # noqa: E731
    if act == 'carry':
        return dragon_flap(t, 1.0)
    if act == 'dive':
        return mixv(dragon_flap(0.02), DRAGON_DIVE, ease(t + 0.25))
    if act == 'grab':
        return mixv(DRAGON_DIVE, DRAGON_GRAB, ease((t + 0.25) / 0.5)) if t < 0.5 else mixv(DRAGON_GRAB, dragon_flap(0.0, 1.0), ease((t - 0.25) / 0.75))
    return dragon_flap(t)


def dragon_pose(B, act, t):
    q = dragon_vals(act, t)
    M = {'pelvis': Matrix.Translation((0, 0, q['z'])) @ K.around((0, 0, 0.8), K.euler(q['pitch'], 0, 0))}
    M['chest'] = M['pelvis'] @ K.around(B.rest['chest'][0], K.euler(q['chest'], 0, 0))
    M['neck'] = M['chest'] @ K.around(B.rest['neck'][0], K.euler(q['neck'], -5, 0))
    M['head'] = M['neck'] @ K.around(B.rest['head'][0], K.euler(q['head'], -10, -7))
    M['jaw'] = M['head'] @ K.around(B.rest['jaw'][0], K.euler(q['jaw'], 0, 0))
    for n, y in (('L', 1), ('R', -1)):
        a, b = B.rest['wa' + n][0], B.rest['wb' + n][0]
        M['wa' + n] = M['chest'] @ K.around(a, K.euler(q['twist'], q['back'] * y, q['up'] * y))
        M['wb' + n] = M['wa' + n] @ K.around(b, K.euler(0, q['fold'] * y, q['out'] * y))
        M['arm' + n] = M['chest'] @ K.around(B.rest['arm' + n][0], K.euler(q['armp'], 0, 0))
        M['leg' + n] = M['pelvis'] @ K.around(B.rest['leg' + n][0], K.euler(q['leg' + n], 0, 0))
    par = M['pelvis']
    for i in range(5):      # 꼬리는 옆으로 감아 날개 밑으로 보이게 (뒤로 곧으면 끝이 뿔처럼 겹쳐 보인다)
        M[f'tail{i}'] = par = par @ K.around(B.rest[f'tail{i}'][0], K.euler(q['tl'] * math.sin(q['tw'] - i * 0.8) * (1.0 + 0.3 * i), (q['ty0'] if i == 0 else q['ty']) + q['tamp'] * math.sin(q['tw'] - i * 0.9), 0))
    M['face'] = math.radians(q['face'])
    return M


PETS = {
    'crow': D(anims=[('fly', 12), ('dive', 4), ('grab', 4), ('carry', 12)], game=0.486, make=crow, pose=crow_pose, t=0.1, px=106, mid=0.9, size=104, pal=D(feather=(0.066, 0.076, 0.112), edge=(0.25, 0.3, 0.46), bone=(0.62, 0.55, 0.42), eye=(1.0, 0.16, 0.03))),
    'skull': D(anims=[('fly', 16), ('dive', 4), ('grab', 4), ('carry', 16)], game=0.57, size=150, make=skull, pose=skull_pose, t=0.1, px=138, mid=0.98, pal=D(bone=(0.4, 0.36, 0.29), core=(0.4, 0.74, 1.0), mid=(0.025, 0.2, 0.85), deep=(0.008, 0.035, 0.3))),
    'dragon': D(anims=[('fly', 12), ('dive', 4), ('grab', 4), ('carry', 12)], game=0.49, size=120, make=dragon, pose=dragon_pose, t=0.1, px=118, mid=0.88, pal=D(scale=(0.075, 0.078, 0.1), belly=(0.36, 0.17, 0.075), horn=(0.34, 0.27, 0.19), web=(0.27, 0.026, 0.018), eye=(1.0, 0.42, 0.02))),
}


def pack_pet(out, name, D_, dst):
    """장면을 잘라 한 장으로 → pet_<이름>.webp + .json. 그림 한가운데가 몸 가운데"""
    side = D_['size']
    M_.pack(out, name, D(anims=D_['anims'], tall=60, frame=(side, side, side / 2), out=2), dst)
    for e in ('webp', 'json'):
        os.replace(os.path.join(dst, f'mob_{name}.{e}'), os.path.join(dst, f'pet_{name}.{e}'))
    p = os.path.join(dst, f'pet_{name}.json')
    with open(p) as f:
        t = f.read()
    with open(p, 'w') as f:
        f.write(t.replace(f'mob_{name}.webp', f'pet_{name}.webp'))


def main():
    """<폴더> <이름|all> [res] [n] [zoom] [mid] = 큰 그림 한 장씩 / anim[=장면,...] = 움직임 장면들 (게임 크기 2배) / pack=<내보낼 폴더>"""
    argv = sys.argv[sys.argv.index('--') + 1:]
    out, names = argv[0], (list(PETS) if argv[1] == 'all' else argv[1].split(','))
    opt = {a.split('=')[0]: a.split('=', 1)[1] if '=' in a else '' for a in argv[2:]}
    os.makedirs(out, exist_ok=True)
    anim = 'anim' in opt
    res, zoom = float(opt.get('res', 4 if anim else 3)), float(opt.get('zoom', 1))      # zoom = 얼굴 확인용 확대
    for n in names:
        D_ = PETS[n]
        if 'only' not in opt or opt['only'] != 'pack':
            M_.stage(res, int(opt.get('n', 14 if anim else 24)))
            B = D_['make'](D_['pal'])
            side = D_['size'] if anim else 170
            px = D_['px'] * (D_['game'] if anim else zoom)
            # 몸 가운데(mid)가 그림 가운데 오게: 화면 위쪽으로 z·sin60 만큼 올라가 보인다
            M_.camera(px, side, side, side / 2 - float(opt.get('mid', D_['mid'])) * math.sin(math.radians(60)) * px)
            jobs = [j for j in M_.frames(D_) if not opt['anim'] or j[0] in opt['anim'].split(',')] if anim else [(None, None, None)]
            for a, t, nm in jobs:
                M = D_['pose'](B, a or 'fly', float(opt.get('t', D_['t'])) if t is None else t)
                K.apply(B, M, M.pop('face', None))
                style.render_to(os.path.join(out, f'{n}_{nm}.png' if anim else f'{n}.png'), final_scale=2 / res if anim else 1.0)
            print('DONE', n)
        if 'pack' in opt:
            pack_pet(out, n, D_, opt['pack'])


if __name__ == '__main__':
    main()
