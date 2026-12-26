# 균열의 군주: 자기 키보다 긴 통짜 대검을 짚은 검은 갑옷의 기사. 갈라진 갑옷과 칼, 투구 틈에서 보랏빛 균열이 새어 나오고,
# 넓게 퍼진 망토 끝은 보랏빛으로 타들어 가며 조각조각 흩어진다
import math
import random

import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import necro_minions as NM
import style
from mob_parts import W2, mul, solid
from mobs_boss3 import blend
from mobs_boss4 import paint
from mobs_boss5 import ease, glow, lit

V = Vector
D = dict
KNIGHT = [('idle', 20), ('walk', 16), ('a1', 14), ('a2', 18), ('s1', 14), ('s2', 28), ('tired', 10), ('death', 24)]
Z = 1.28
BL = 1.74                      # 쥔 곳에서 칼끝까지: 손잡이까지 더하면 키보다 길다
CZ, CX = 1.55, -0.15           # 망토가 달린 곳
CL = 1.45
VOID = [s + x for s in ('uarm', 'farm', 'hand', 'thigh', 'shin', 'foot') for x in 'LR']


def cape_y(h):
    return 0.42 + 0.72 * h ** 0.95


def cape_x(h):
    return CX - 0.2 * h


def knight_rest():
    r = K.human_rest(z=Z, sh=0.305, hip=0.145, arm=1.1, torso=1.04, leg=1.12, neck=0.1, spread=0.15)
    r['sword'] = r['handR']
    r['edge'] = ((0, 0, 0), (1, 0, 0))
    for s in 'LR':
        r['pd' + s], r['ts' + s], r['grip' + s] = r['uarm' + s], r['thigh' + s], r['hand' + s]
    bz = r['belly'][0][2]
    r['ap0'], r['ap1'] = ((0.16, 0, bz), (0.195, 0, bz - 0.3)), ((0.195, 0, bz - 0.3), (0.23, 0, bz - 0.78))
    for c in range(5):
        k = (c - 2) / 2
        for j in range(4):
            a, b = j / 4, (j + 1) / 4
            r[f'cp{c}_{j}'] = ((cape_x(a), k * cape_y(a), CZ - CL * a), (cape_x(b), k * cape_y(b), CZ - CL * b))
    return r


def lame(B, bone, f, nu, nv, col, trim, mat, rim=(1, 1), edge=0.13, seed=0):
    """각지게 접은 갑옷 판: 가장자리에 닳은 쇠테가 또렷하게 둘러진다. f(u, v) = 자리 (u -1~1, v 0 위 ~ 1 아래)"""
    V_ = [i / nv * (1 - edge) for i in range(nv + 1)] + [1 - edge + 0.004, 1.0] if rim[0] else [i / nv for i in range(nv + 1)]
    e = edge * 0.6
    U = [-1 + 2 * i / nu for i in range(nu + 1)]
    if rim[1]:
        U = [-1.0, -1 + e] + [(-1 + e) + (2 - 2 * e) * i / nu for i in range(nu + 1)] + [1 - e, 1.0]
        U = sorted(set(round(x, 5) for x in U) | {round(-1 + e - 0.004, 5), round(1 - e + 0.004, 5)})
    rnd = random.Random(seed)
    c0, g0 = np.array(K.rgb(col)), np.array(K.rgb(trim))
    vs, cs = [], []
    for v in V_:
        for u in U:
            g = (rim[0] and v > 1 - edge + 0.002) or (rim[1] and abs(u) > 1 - e + 0.002)
            vs.append(f(u, v))
            cs.append(g0 * rnd.uniform(0.6, 1.15) if g else c0 * (0.6 + 0.65 * v) * rnd.uniform(0.88, 1.12) * (0.7 if v > 1 - edge - 0.01 else 1))
    n = len(U)
    fs = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(V_) - 1) for i in range(n - 1)]
    va = np.array([tuple(p) for p in vs], np.float32)
    with B.rigid(bone):
        o = NM.mesh('lame', va.tolist(), fs, mat, smooth=False)
        paint(o, va, np.array(cs, np.float32))
        o.modifiers.new('S', 'SOLIDIFY').thickness = 0.014
    return o


def fin(p, d, side, L, w, th, mat, bend=0.0, n=6):
    """납작한 칼날 뿔: p 에서 d 쪽으로, side 쪽이 넓다. bend = 끝이 side 쪽으로 휨"""
    p, d, side = V(p), V(d).normalized(), V(side)
    side = (side - d * side.dot(d)).normalized()
    nr = d.cross(side)
    vs, fs = [], []
    for j in range(n + 1):
        t = j / n
        c = p + d * L * t + side * (bend * L * t * t)
        k = (1 - t) ** 0.75 + 0.002
        vs += [c + side * w * k, c + nr * th * k, c - side * w * k, c - nr * th * k]
    for j in range(n):
        for i in range(4):
            fs.append((j * 4 + i, j * 4 + (i + 1) % 4, j * 4 + 4 + (i + 1) % 4, j * 4 + 4 + i))
    fs.append((3, 2, 1, 0))
    return NM.mesh('fin', vs, fs, mat, smooth=False)


# ───────────── 대검 ─────────────
def half(x):
    """날 너비의 절반: 곧게 뻗다가 끝에서 뾰족하게 모인다"""
    w = 0.146 - 0.03 * (x - 0.14) + 0.034 * math.exp(-((x - 0.14) / 0.035) ** 2)
    return w if x < BL - 0.27 else w * max(0.0, (BL - x) / 0.27) ** 0.7


def vein(x):
    """날 한가운데 홈을 타고 내려가는 보랏빛 금"""
    k = x / 0.075
    i = int(k)
    r = lambda n: ((math.sin(n * 127.1 + 3.7) * 43758.5453) % 1 - 0.5) * 0.24  # noqa: E731
    return r(i) + (r(i + 1) - r(i)) * (k - i)


def blade(P, mat):
    """제 키보다 긴 통짜 강철 날: 가운데는 깊은 홈, 양쪽은 갈아 세운 흰 날, 싸움에 이 빠진 자리 몇 군데"""
    n, m = 150, 32
    rnd = np.random.default_rng(3)
    base, edge = (np.array(K.rgb(P[k])) for k in ('blade', 'edge'))
    red, core = np.array(P['crack']), np.array(P['core'])
    nick = [(rnd.uniform(0.3, BL - 0.3), rnd.choice([-1, 1]), rnd.uniform(0.07, 0.17), rnd.uniform(0.008, 0.02)) for _ in range(9)]
    vs, cs, gs, fs = [], [], [], []
    for sg in (1, -1):
        for i in range(n + 1):
            x = 0.13 + (BL - 0.13) * (i / n) ** 0.95
            for o in range(m + 1):
                u = o / m * 2 - 1
                w = half(x)
                for q, sd, dp, wd in nick:
                    w *= 1 - dp * math.exp(-((x - q) / wd) ** 2) * (u * sd > 0) * abs(u) ** 3
                a = abs(u)
                gv = (a < 0.24) * min(1.0, max(0.0, (BL - 0.26 - x) / 0.12))
                th = 0.027 * min(1.0, (1 - a) / 0.46) + 0.001 - 0.011 * gv
                vs.append((x, sg * th, u * w))
                k = max(0.0, (a - 0.56) / 0.44) ** 0.8
                c = base * (0.86 + 0.16 * math.sin(x * 23 + u * 5) * math.sin(x * 61 - u * 3)) * (1 - 0.7 * gv) * (0.6 if 0.24 <= a < 0.29 and x < BL - 0.3 else 1)
                cs.append(c * (1 - k) + edge * k * (0.85 + 0.15 * math.sin(x * 90 + u * 2)))
                d = (u - vein(x)) * half(x)
                on = min(1.0, (x - 0.2) / 0.1) * min(1.0, max(0.0, (BL - 0.2 - x) / 0.25))
                gs.append(max(0.0, on) * (red * (math.exp(-(d / 0.0075) ** 2) + 0.1 * math.exp(-(d / 0.024) ** 2)) + core * math.exp(-(d / 0.0028) ** 2)))
    N = (n + 1) * (m + 1)
    for i in range(n):
        for o in range(m):
            q = i * (m + 1) + o
            fs += [(q, q + 1, q + m + 2, q + m + 1), (N + q, N + q + m + 1, N + q + m + 2, N + q + 1)]
    ob = NM.mesh('blade', vs, fs, mat, smooth=False)
    va = np.array(vs, np.float32)
    lit(ob, va, np.array(cs), np.array(gs))
    return ob, va


def sink(B, A):
    """땅에 박힌 만큼은 보이지 않게 (칼날을 땅 높이에서 자른다)"""
    ob, va = B.blade
    az, at = A.col[0].z, A.translation.z
    out = va.copy()
    if az < -0.05:
        lim = -(at + va[:, 1] * A.col[1].z + va[:, 2] * A.col[2].z) / az
        out[:, 0] = np.minimum(va[:, 0], np.maximum(0.13, lim))
    ob.data.vertices.foreach_set('co', out.ravel())
    ob.data.update()


def hilt(P):
    steel, dark, wrap = solid('steel', P['steel'], rough=0.35, noise_scale=16), solid('black', mul(P['iron'], 1.6), rough=0.35, noise_scale=12), solid('grip', P['leather'], noise_scale=22)
    C.limb(V((-0.32, 0, 0)), V((0.1, 0, 0)), 0.021, 0.024, wrap, sub=0, verts=8)
    for x in (-0.3, -0.13, 0.05):
        C.limb(V((x - 0.01, 0, 0)), V((x + 0.01, 0, 0)), 0.03, 0.03, steel, sub=0, verts=8)
    for y in (1, -1):        # 끝이 손잡이 쪽으로 말려 올라간 코등이
        C.chain([V((0.115, 0, 0)), V((0.105, 0, 0.13 * y)), V((0.075, 0, 0.215 * y)), V((0.0, 0, 0.275 * y)), V((-0.075, 0, 0.27 * y))], [0.042, 0.036, 0.03, 0.019, 0.002], dark, joints=False)
        fin((0.09, 0, 0.2 * y), (0.75, 0, 0.75 * y), (0.7, 0, -0.7 * y), 0.13, 0.034, 0.02, steel)
        fin((0.09, 0, 0.1 * y), (-0.9, 0, 0.3 * y), (0, 0, 1), 0.075, 0.024, 0.018, steel)
        fin((-0.33, 0, 0.0), (-0.42, 0, y), (1, 0, 0), 0.085, 0.032, 0.026, steel)
        fin((0.03, 0.02 * y, 0), (1, 0.05 * y, 0), (0, 0, 1), 0.3, 0.062, 0.026, steel)
        C.ball((0.1, 0.045 * y, 0), 0.021, C.emission('eyehilt', P['crack'], 1.2), scale=(1.5, 0.5, 1), sub=1)
    fin((-0.31, 0, 0), (-1, 0, 0), (0, 0, 1), 0.12, 0.034, 0.03, steel)


# ───────────── 망토 ─────────────
def cape(B, P):
    n, m = 72, 150
    rnd = np.random.default_rng(6)
    kn = 27
    # 길게 찢어진 끝: 큰 갈래 + 잔 올
    kx = np.linspace(0, 1, kn) + np.append(np.append(0, rnd.uniform(-0.012, 0.012, kn - 2)), 0)
    jag = np.interp(np.linspace(0, 1, m + 1), kx, rnd.uniform(0.12, 0.5, kn) * np.where(np.arange(kn) % 2, 0.1, 1.0))
    jag = np.clip(jag + rnd.uniform(-0.018, 0.018, m + 1), 0, 0.6)
    holes = [(rnd.uniform(0.06, 0.94), rnd.uniform(0.5, 0.9), rnd.uniform(0.006, 0.018)) for _ in range(12)]
    base, low, vio = np.array(K.rgb(P['cape'])), np.array(K.rgb(P['dust'])), np.array(P['violet'])
    vs, cs, gs, fs, keep = [], [], [], [], []
    W = np.zeros(((n + 1) * (m + 1), len(B.names)), np.float32)
    ids = [[B.names.index(f'cp{c}_{j}') for j in range(4)] for c in range(5)]
    for j in range(n + 1):
        for i in range(m + 1):
            h = j / n * (1 - jag[i] * min(1.0, j / n / 0.3))
            a = i / m
            u = a * 2 - 1
            fold = math.sin(u * 15 + 1.4 * math.sin(h * 3 + u * 2)) * (0.012 + 0.045 * h) + math.sin(u * 31 + h * 2) * 0.009 * h
            x = cape_x(h) + fold + 0.12 * u * u * (1 - h) - 0.05 * h * (1 - u * u)
            vs.append((x, u * cape_y(h), CZ - CL * h + 0.05 * (1 - u * u) * (1 - h)))
            near = 1 - jag[i] - h if j / n > 0.3 else 1.0
            for ha, hh, hr in holes:
                near = min(near, max(0, math.hypot((a - ha) * 1.3, (h - hh) * 0.5) - hr))
            hole = near < 1 - jag[i] - h - 1e-6 and near <= 0
            keep.append(not hole)
            q = max(0.0, 1 - max(0, near) / 0.075)
            k = min(1.0, max(0.0, (h - 0.25) / 0.75))
            cs.append((base * (1 - k) + low * k) * (0.55 + 8.5 * fold) * (0.85 + 0.25 * math.sin(a * 190 + h * 9)))
            gs.append(vio * ((q ** 2.5) * 0.5 * h ** 1.5 * (0.6 + 0.4 * math.sin(a * 70 + h * 5)) + 0.004 * k * k))
            r = j * (m + 1) + i
            cc, rr = a * 4, h * 4 - 0.5
            c0 = min(3, int(cc))
            r0 = max(0, min(3, int(math.floor(rr))))
            r1 = min(3, r0 + 1)
            fc, fr = cc - c0, max(0.0, min(1.0, rr - r0))
            for c, k in ((c0, 1 - fc), (c0 + 1, fc)):
                W[r, ids[c][r0]] += k * (1 - fr)
                W[r, ids[c][r1]] += k * fr
    for j in range(n):
        for i in range(m):
            q = j * (m + 1) + i
            f = (q, q + 1, q + m + 2, q + m + 1)
            if all(keep[z] for z in f):
                fs.append(f)
    o = NM.mesh('cape', vs, fs, glow(P_.cloth_mat('capecloth')))
    va = np.array(vs, np.float32)
    lit(o, va, np.clip(np.array(cs), 0, 1), np.array(gs))
    B.skins.append([o, va, W])
    # 끝에서 떨어져 나가 흩어지는 조각
    rnd = random.Random(8)
    v2, c2, g2, f2, rows = [], [], [], [], []
    for _ in range(64):
        i = rnd.randrange(2, m - 2)
        d = 0.01 + rnd.random() ** 1.6 * 0.2
        h = min(1.0, 1 - jag[i] + d)
        j = n
        c = V(vs[j * (m + 1) + i]) + V((-0.12 * d, 0, -d * CL * 0.8)) + V((rnd.uniform(-0.09, 0.03), rnd.uniform(-0.03, 0.03), rnd.uniform(-0.02, 0.02)))
        c.z = max(0.03, c.z)
        r = rnd.uniform(0.008, 0.024) * (1 - 2.6 * d)
        a0, sq = rnd.uniform(0, W2), rnd.uniform(0.4, 0.8)
        b = len(v2)
        for z in range(3):
            a = a0 + z * W2 / 3 + rnd.uniform(-0.5, 0.5)
            v2.append(c + V((rnd.uniform(-0.3, 0.3) * r, r * math.cos(a), r * math.sin(a) / sq)))
            c2.append(low * 0.8)
            g2.append(vio * (0.12 + 1.6 * d) * rnd.uniform(0.5, 1.2))
            rows.append(W[j * (m + 1) + i])
        f2.append((b, b + 1, b + 2))
    o = NM.mesh('capebits', v2, f2, glow(P_.cloth_mat('capebits')))
    va = np.array(v2, np.float32)
    lit(o, va, np.array(c2), np.array(g2))
    B.skins.append([o, va, np.array(rows, np.float32)])


def rift(B, bone, f, pts, w, P, off=0.02, seed=0):
    """갑옷이 갈라진 틈: 판 위(f)의 점들을 잇는 들쭉날쭉한 금. 가장자리는 캄캄하고 속은 보랏빛, 한가운데는 밝다"""
    rnd = random.Random(seed)
    L = [V((*p, 0)) for p in pts]
    q = []
    for a, b in zip(L, L[1:]):
        k = max(2, int((b - a).length / 0.09))
        q += [a.lerp(b, i / k) + (V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)) * 0.022 if i else V()) for i in range(k)]
    q.append(L[-1])
    P3, N3 = [], []
    for p in q:
        o, e = V(f(p.x, p.y)), 0.01
        nr = (V(f(p.x + e, p.y)) - o).cross(V(f(p.x, p.y + e)) - o).normalized()
        mid = (V(B.rest[bone][0]) + V(B.rest[bone][1])) / 2
        P3.append(o)
        N3.append(nr if nr.dot(o - mid) > 0 else -nr)
    mats = (solid('riftbed', P['void'], rough=0.9), C.emission('riftglow', P['crack'], 1.0), C.emission('riftcore', P['core'], 1.0))
    with B.rigid(bone):
        for lay, (k, up) in enumerate(((2.3, 0), (1.0, 0.004), (0.36, 0.007))):
            vs = []
            for i, (p, nr) in enumerate(zip(P3, N3)):
                t = (P3[min(i + 1, len(P3) - 1)] - P3[max(0, i - 1)]).normalized()
                s = t.cross(nr).normalized()
                g = i / (len(P3) - 1)
                r = w * k * (0.12 + 0.88 * math.sin(math.pi * min(1, 0.18 + 0.82 * g)) ** 0.7) * rnd.uniform(0.75, 1.25)
                vs += [p + nr * (off + up) + s * r, p + nr * (off + up + 0.002), p + nr * (off + up) - s * r]
            fs = [f4 for i in range(len(P3) - 1) for f4 in ((i * 3, i * 3 + 1, i * 3 + 4, i * 3 + 3), (i * 3 + 1, i * 3 + 2, i * 3 + 5, i * 3 + 4))]
            NM.mesh('rift', vs, fs, mats[lay], smooth=False)


def rim(P):
    """몸 가장자리에 도는 보랏빛: 균열의 기운이 감싼 느낌 (따로 놀지 않게 재질에 넣음)"""
    import bpy
    for m in bpy.data.materials:
        if not m.node_tree:
            continue
        nt = m.node_tree
        bs = nt.nodes.get('Principled BSDF')
        out = nt.nodes.get('Material Output')
        if not bs or not out or not out.inputs['Surface'].is_linked:
            continue
        lw, pw, em, ad = nt.nodes.new('ShaderNodeLayerWeight'), nt.nodes.new('ShaderNodeMath'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeAddShader')
        lw.inputs['Blend'].default_value = 0.5
        pw.operation = 'POWER'
        pw.inputs[1].default_value = 4.0
        mu = nt.nodes.new('ShaderNodeMath')
        mu.operation = 'MULTIPLY'
        mu.inputs[1].default_value = P['rim'] * (0.12 if m.name.startswith(('cape', 'loin', 'mantle')) else 1)
        em.name = 'Rim'
        em.inputs['Color'].default_value = (*P['violet'], 1)
        nt.links.new(lw.outputs['Facing'], pw.inputs[0])
        nt.links.new(pw.outputs[0], mu.inputs[0])
        nt.links.new(mu.outputs[0], em.inputs['Strength'])
        src = out.inputs['Surface'].links[0].from_socket
        nt.links.new(src, ad.inputs[0])
        nt.links.new(em.outputs[0], ad.inputs[1])
        nt.links.new(ad.outputs[0], out.inputs['Surface'])


def mantle(B, P, nz):
    """목과 어깨를 덮은 찢어진 천"""
    n, m = 9, 72
    rnd = np.random.default_rng(12)
    jag = np.interp(np.arange(m + 1), np.linspace(0, m, 25), np.append(rnd.uniform(0, 0.55, 24), 0) * np.where(np.arange(25) % 2, 0.25, 1))
    base, low = np.array(K.rgb(P['cape'])), np.array(K.rgb(P['dust']))
    for lay in range(2):
        vs, cs, fs, keep = [], [], [], []
        for j in range(n + 1):
            h = j / n
            for i in range(m + 1):
                g = i / m * W2
                fold = math.sin(g * 11 + h * 2 + lay * 2) * (0.006 + 0.016 * h)
                r0 = (0.02 + 0.03 * lay) + h
                vs.append(((0.1 + (0.17 - 0.03 * lay) * h + fold) * math.cos(g) - 0.01, (0.13 + (0.25 - 0.05 * lay) * h + fold) * math.sin(g), nz + 0.075 + 0.015 * lay - 0.03 * r0 - (0.17 - 0.05 * lay) * h ** 1.6 * (0.55 + 0.45 * abs(math.cos(g)))))
                keep.append(h <= 1 - jag[(i + lay * 17) % (m + 1)])
                cs.append((base * (1 - 0.5 * h) + low * 0.5 * h) * (0.75 + 22 * fold) * (1.25 if lay else 1))
        for j in range(n):
            for i in range(m):
                q = j * (m + 1) + i
                f = (q, q + 1, q + m + 2, q + m + 1)
                if all(keep[z] for z in f):
                    fs.append(f)
        with B.rigid('chest'):
            o = NM.mesh('mantle', vs, fs, P_.cloth_mat('mantlecloth'))
            paint(o, np.array(vs, np.float32), np.clip(np.array(cs, np.float32), 0, 1))
            o.modifiers.new('S', 'SOLIDIFY').thickness = 0.006


# ───────────── 몸 ─────────────
def knight(P):
    B = K.Body(knight_rest())
    J = B.rest
    iron, steel = P['iron'], P['steel']
    plate = K.flesh_mat('plate', noise=9, mix=0.5, bump=0.4, rough=0.4, spec=0.55)
    pl = K.flesh_mat('lames', noise=7, mix=0.55, bump=0.16, rough=0.36, spec=0.65)
    void = K.flesh_mat('void', noise=8, mix=0.6, bump=0.5, rough=0.8, spec=0.1)
    dark = solid('horn', mul(iron, 1.2), rough=0.34, noise_scale=12, bump=0.6)
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    H = nz - cz
    # 갑옷 속은 캄캄한 어둠
    K.anatomy(B, P['void'], bulk=1.45)
    B.cone('neck', (0, 0, nz - 0.05), (0.03, 0, hz + 0.08), 0.06, 0.06, k=0.02, col=P['void'])
    B.void = [B.build('void', cell=0.016, mat=void, ao=(0.03, 0.5))]
    # ── 가슴판: 가운데가 칼등처럼 솟았다
    B.col = iron
    B.ell('chest', (0.0, 0, cz + H * 0.52), (0.205, 0.295, H * 0.7), k=0.03)
    B.cone('chest', (-0.03, -0.25, nz - 0.07), (-0.03, 0.25, nz - 0.07), 0.115, 0.115, k=0.05)
    B.cone('chest', (0.185, 0, nz - 0.06), (0.24, 0, cz + 0.06), 0.028, 0.036, k=0.06)
    for y in (1, -1):
        B.ell('chest', (0.13, 0.12 * y, cz + H * 0.66), (0.088, 0.15, H * 0.31), rot=(22 * y, -16, 0), k=0.01)
        B.ell('chest', (0.12, 0.112 * y, cz + H * 0.26), (0.085, 0.135, H * 0.27), rot=(-16 * y, 6, 0), k=0.008, col=mul(iron, 1.2))
    B.build('cuirass', cell=0.0115, mat=plate, ao=(0.026, 1.05), ridge=(0.02, 1.4))
    def breast(u, v):         # 가운데가 칼등처럼 솟은 통짜 가슴판
        g = u * 1.42
        keel = 0.05 * max(0.0, 1 - abs(u) * 2.4) + 0.035 * math.exp(-((abs(u) - 0.42) / 0.26) ** 2) * math.sin(math.pi * min(1, v * 1.25)) ** 2
        r = 0.9 + 0.16 * math.sin(math.pi * (0.12 + 0.62 * v)) - 0.12 * v
        return V((0.012 + (0.222 * r + keel) * math.cos(g), 0.292 * r * math.sin(g), nz - 0.035 - 0.05 * (1 - abs(u)) - (H * 0.98 - 0.03 * abs(u)) * v))
    lame(B, 'chest', breast, 18, 8, mul(iron, 2.5), mul(steel, 1.15), pl, edge=0.06, seed=200)
    # 가슴판을 가로지른 균열
    rift(B, 'chest', breast, [(0.52, 0.06), (0.36, 0.2), (0.3, 0.36), (0.1, 0.46), (0.04, 0.62), (-0.14, 0.74), (-0.2, 0.96)], 0.0095, P, seed=1)
    rift(B, 'chest', breast, [(0.3, 0.36), (0.46, 0.44), (0.52, 0.58)], 0.005, P, seed=2)
    rift(B, 'chest', breast, [(0.1, 0.46), (-0.08, 0.42), (-0.16, 0.32), (-0.3, 0.3)], 0.005, P, seed=3)
    rift(B, 'chest', breast, [(-0.14, 0.74), (-0.32, 0.78)], 0.004, P, seed=4)
    for i in range(4):
        z0 = cz + 0.045 - i * 0.056
        f = lambda u, v, z0=z0, i=i: V((0.01 + (0.198 - 0.007 * i + 0.022 * v) * math.cos(u * math.pi), (0.245 - 0.01 * i + 0.02 * v) * math.sin(u * math.pi), z0 - 0.075 * v - 0.04 * v * math.exp(-(u * math.pi / 0.45) ** 2)))  # noqa: E731
        lame(B, 'chest' if i == 0 else 'belly' if i < 3 else 'pelvis', f, 22, 2, mul(iron, 1.1), mul(iron, 2.2), pl, rim=(1, 0), edge=0.16, seed=i)
    for i in range(2):       # 목가리개
        f = lambda u, v, i=i: V((-0.005 + (0.15 + 0.05 * v - 0.028 * i) * math.cos(u * math.pi), (0.158 + 0.06 * v - 0.028 * i) * math.sin(u * math.pi), nz + 0.055 + 0.05 * i - 0.1 * v - 0.05 * v * math.exp(-(u * math.pi / 0.5) ** 2)))  # noqa: E731
        lame(B, 'chest', f, 18, 2, mul(iron, 1.3), steel, pl, rim=(1, 0), edge=0.2, seed=80 + i)
    # ── 허리: 넓은 띠와 겹판, 앞뒤로 찢어진 천
    f = lambda u, v: V((0.01 + 0.205 * math.cos(u * math.pi), 0.247 * math.sin(u * math.pi), bz + 0.035 - 0.06 * v))  # noqa: E731
    lame(B, 'pelvis', f, 24, 2, mul(steel, 0.8), steel, pl, rim=(0, 0), seed=90)
    with B.rigid('pelvis'):
        st = solid('steel', steel, rough=0.35, noise_scale=16)
        fin((0.215, 0, bz + 0.1), (0.06, 0, -1), (0, 1, 0), 0.26, 0.07, 0.032, st)
        C.ball((0.246, 0, bz + 0.03), 0.02, C.emission('glowbelt', P['crack'], 1.0), scale=(0.5, 1, 1.4), sub=1)
        for y in (1, -1):
            fin((0.2, 0.05 * y, bz + 0.03), (-0.1, y, 0.12), (0, 0, 1), 0.17, 0.042, 0.022, st)
    for j in (3, 2, 1, 0):
        for y in (1, -1):
            for i, g0 in enumerate((0.84, 1.55, 2.35)):
                def f(u, v, g0=g0, j=j, y=y):
                    g = (g0 + u * (0.42 - 0.08 * v)) * y
                    k = 0.045 * (j + v)
                    return V((0.012 + (0.214 + k * 0.8 + 0.035 * v * v) * math.cos(g), (0.258 + k * 0.9 + 0.035 * v * v) * math.sin(g), bz - 0.01 - 0.11 * j - (0.11 + 0.065 * (1 - abs(u))) * v))
                lame(B, ('ts' + ('L' if y > 0 else 'R')) if i < 2 else 'pelvis', f, 4, 2, mul(iron, 1.45 - 0.12 * j), steel, pl, edge=0.13, seed=40 + j * 7 + i)
    # ── 어깨: 크고 각진 겹판, 위로 솟은 칼날
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        big = 1.3
        B.cone('uarm' + s, a.lerp(b, 0.1), b, 0.108, 0.09, k=0.02)
        B.build('rerebrace' + s, cell=0.013, mat=plate, ao=(0.022, 1.0), ridge=(0.018, 2.0))
        dn, ow = (b - a).normalized(), V((0.35, 0.9 * y, 0.1))
        ow = (ow - dn * ow.dot(dn)).normalized()
        sw = dn.cross(ow)
        for i in range(2):   # 위팔을 두른 겹판
            f = lambda u, v, i=i, a=a, b=b, dn=dn, ow=ow, sw=sw: a.lerp(b, 0.42 + 0.24 * i + 0.3 * v) + (ow * math.cos(u * 1.9) + sw * math.sin(u * 1.9)) * (0.112 - 0.008 * i + 0.012 * v) + dn * 0.03 * (1 - abs(u)) * v  # noqa: E731
            lame(B, 'uarm' + s, f, 8, 2, mul(iron, 1.4), steel, pl, edge=0.16, seed=160 + i)
        for i in range(4):
            p0, p1 = ((-58, 24), (-4, 56), (30, 84), (58, 112))[i]
            q = (1.2, 1.08, 0.97, 0.87)[i] * big

            def f(u, v, p0=p0, p1=p1, q=q, i=i):
                g = u * (1.15, 1.3, 1.3, 1.2)[i]
                h = math.radians(p0 + (p1 - p0 + 14 * (1 - abs(u))) * v)
                r = q * (1 + 0.16 * v ** 2)
                return a + V((0.152 * r * math.sin(g), (0.015 + 0.16 * r * math.cos(g) * math.sin(h)) * y, 0.0 + 0.13 * r * math.cos(g * 0.75) * math.cos(h) + (0.03 * v * v if i == 0 else 0)))
            lame(B, 'pd' + s, f, 14, 5, mul(iron, 1.5 - 0.12 * i), steel, pl, edge=0.1, seed=20 + i)
            if i == 0:
                rift(B, 'pd' + s, f, [(0.5 * y, 0.95), (0.36 * y, 0.62), (0.44 * y, 0.4), (0.24 * y, 0.12)] if y > 0 else [(0.62, 0.9), (0.4, 0.66), (0.44, 0.44), (0.2, 0.2)], 0.0075, P, seed=11 + (y > 0))
        a, b = J['farm' + s]
        B.ell('farm' + s, a, (0.098, 0.098, 0.092), k=0.01, col=mul(iron, 1.3))
        B.cone('farm' + s, a, b, 0.09, 0.07, k=0.012)
        B.cone('farm' + s, a.lerp(b, 0.45), b, 0.076, 0.1, k=0.01, col=mul(iron, 1.2))
        B.build('vambrace' + s, cell=0.0112, mat=plate, ao=(0.018, 1.0), ridge=(0.016, 2.0))
        d, od = (b - a).normalized(), V((-0.45, 0.9 * y, 0.1)).normalized()
        od = (od - d * od.dot(d)).normalized()
        sd = d.cross(od)
        for i in range(2):   # 팔뚝판과 팔꿈치판
            def arm(u, v, i=i, a=a, b=b, d=d, od=od, sd=sd):
                q = (0.16 + 0.78 * v) if i else (-0.16 + 0.34 * v)
                r_ = (0.106 + 0.018 * v) if i else 0.118
                return a.lerp(b, q) + (od * math.cos(u * 2.2) + sd * math.sin(u * 2.2)) * r_ + d * (0.03 * (1 - abs(u)) * (v * 2 - 1))
            lame(B, 'farm' + s, arm, 8, 2, mul(iron, (1.5, 1.35)[i]), steel, pl, edge=0.15, seed=140 + i)
        with B.rigid('farm' + s):
            fin(a + V((-0.06, 0.03 * y, 0.0)), (-1, 0.15 * y, 0.35), (0, 0, 1), 0.1, 0.075, 0.03, dark)
        # ── 다리
        a, b = J['thigh' + s]
        c = J['shin' + s][1]
        B.cone('thigh' + s, a, b, 0.138, 0.104, k=0.02, col=mul(iron, 0.85))
        B.build('cuisse' + s, cell=0.014, mat=plate, ao=(0.022, 1.0), ridge=(0.018, 1.8))
        for i in range(2):
            f = lambda u, v, i=i: a.lerp(b, 0.3 + 0.3 * i + 0.36 * v) + V((0.152 * math.cos(u * 1.5) - 0.016 * i - 0.01 + 0.012 * v, 0.152 * math.sin(u * 1.5), -0.05 * (1 - abs(u)) * v))  # noqa: E731
            lame(B, 'thigh' + s, f, 6, 2, mul(iron, 1.35 - 0.1 * i), steel, pl, edge=0.15, seed=100 + i)
        B.ell('shin' + s, b + V((0.03, 0, 0)), (0.1, 0.104, 0.1), k=0.008, col=mul(iron, 1.35))
        B.cone('shin' + s, b, c, 0.098, 0.078, k=0.015)
        B.cone('shin' + s, b + V((0.088, 0, -0.03)), c + V((0.078, 0, 0.02)), 0.03, 0.024, k=0.01, col=mul(iron, 1.3))
        B.cone('shin' + s, c.lerp(b, 0.25), c, 0.086, 0.104, k=0.012)
        B.build('greave' + s, cell=0.0118, mat=plate, ao=(0.02, 1.0), ridge=(0.017, 2.0))
        for i in range(2):   # 정강이받이와 무릎판
            def shin(u, v, i=i, b=b, c=c):
                q = (0.12 + 0.86 * v) if i else (-0.1 + 0.3 * v)
                r_ = (0.119 - 0.022 * v) if i else (0.124 + 0.014 * v)
                return b.lerp(c, q) + V((r_ * math.cos(u * 1.5) + 0.024 * (1 - abs(u)), r_ * math.sin(u * 1.5), 0.035 * (1 - abs(u)) * (1 - v) - (0 if i else 0.03) * (1 - abs(u)) * v))
            lame(B, 'shin' + s, shin, 6, 3 - i, mul(iron, (1.5, 1.35)[i]), steel, pl, edge=(0.2, 0.1)[i], seed=110 + i)
        t = J['foot' + s][1]
        for i in range(4):   # 겹겹의 발등판이 앞코로 갈수록 좁아진다
            f = lambda u, v, i=i, t=t, c=c: V((c.x + 0.02 + 0.062 * i + 0.09 * v + 0.03 * (1 - abs(u)), c.y + (t.y - c.y) * (i + v) / 4 + (0.1 - 0.017 * (i + v)) * math.sin(u * 1.5), 0.004 + (0.135 - 0.026 * (i + v)) * math.cos(u * 1.5) ** 0.8))  # noqa: E731
            lame(B, 'foot' + s, f, 8, 2, mul(iron, 1.4), mul(steel, 0.8), pl, rim=(1, 0), edge=0.2, seed=120 + i)
        B.cone('foot' + s, V((c.x - 0.05, c.y, 0.046)), V((c.x + 0.05, c.y, 0.05)), 0.066, 0.08, k=0.02)
        B.cone('foot' + s, c + V((0.02, 0, -0.02)), V((t.x + 0.03, t.y, 0.042)), 0.08, 0.055, k=0.02, col=mul(iron, 1.15))
        B.cone('foot' + s, V((t.x + 0.02, t.y, 0.032)), V((t.x + 0.17, t.y, 0.022)), 0.052, 0.006, k=0.01, col=mul(iron, 1.35))
        B.build('sabaton' + s, cell=0.0112, mat=plate, ao=(0.018, 1.0), ridge=(0.016, 2.0))
        with B.rigid('shin' + s):
            fin(b + V((0.09, 0, 0.0)), (0.45, 0.03 * y, 0.95), (0, 1, 0), 0.13, 0.075, 0.03, dark)
    loin(B, P, bz)
    mantle(B, P, nz)
    # ── 손
    K.fist(B, 'L', mul(iron, 1.4), plate, size=1.95, cell=0.009)
    i0, i1 = B.names.index('handL'), B.names.index('gripL')
    W = B.skins[-1][2]
    W[:, i1] += W[:, i0]
    W[:, i0] = 0
    K.hand(B, 'L', mul(iron, 1.4), plate, dark, size=1.75, claw=0, curl=0.75, spread=0.22, cell=0.009, thick=1.55)
    g = K.fist(B, 'R', mul(iron, 1.4), plate, size=1.95, cell=0.009)
    B.grip = g
    # ── 대검
    with B.rigid('sword'):
        import bpy
        before = set(bpy.context.scene.objects)
        hilt(P)
        bpy.context.view_layer.update()
        for o in set(bpy.context.scene.objects) - before:
            o.matrix_world = Matrix.Translation(g) @ o.matrix_world
    with B.rigid('edge'):
        B.blade = blade(P, glow(K.flesh_mat('bladesteel', noise=14, mix=0.3, bump=0.22, rough=0.3, spec=0.8), 1.0))
    cape(B, P)
    helm(B, P, hz, plate, pl, dark)
    rim(P)
    return B


def loin(B, P, bz):
    """앞에 늘어진 찢어진 천"""
    n, m = 40, 22
    base, low = np.array(K.rgb(P['cape'])), np.array(K.rgb(P['dust']))
    rnd = np.random.default_rng(3)
    jag = np.interp(np.arange(m + 1), np.linspace(0, m, 12), rnd.uniform(0, 0.42, 12) * np.where(np.arange(12) % 2, 0.25, 1))
    vs, cs, fs, keep = [], [], [], []
    W = np.zeros(((n + 1) * (m + 1), len(B.names)), np.float32)
    ids = [B.names.index(k) for k in ('pelvis', 'ap0', 'ap1')]
    for j in range(n + 1):
        h = j / n
        for i in range(m + 1):
            u = i / m * 2 - 1
            fold = 0.015 * math.sin(u * 9 + h * 2) * (0.3 + h)
            vs.append((0.208 + 0.06 * h - 0.03 * u * u + fold, u * (0.1 + 0.03 * h), bz - 0.7 * h))
            keep.append(1 - jag[i] - h >= -0.01)
            cs.append((base * (1 - 0.5 * h) + low * 0.5 * h) * (1.0 + 20 * fold) * (0.85 + 0.25 * math.sin(u * 60 + h * 7)))
            r = j * (m + 1) + i
            q = h * 2.4
            k = [max(0, 1 - q * 2.5), 0, max(0.0, min(1.0, q - 0.8))]
            k[1] = 1 - k[0] - k[2]
            for a, b in zip(ids, k):
                W[r, a] = b
    for j in range(n):
        for i in range(m):
            q = j * (m + 1) + i
            f = (q, q + 1, q + m + 2, q + m + 1)
            if all(keep[z] for z in f):
                fs.append(f)
    o = NM.mesh('loin', vs, fs, P_.cloth_mat('loincloth'))
    va = np.array(vs, np.float32)
    paint(o, va, np.clip(np.array(cs, np.float32), 0, 1))
    B.skins.append([o, va, W])


def helm(B, P, hz, plate, pl, dark):
    """앞이 뾰족한 닫힌 투구: 찌푸린 눈 틈으로 보랏빛만 새어 나온다"""
    iron, steel = P['iron'], P['steel']
    c = lambda x, y, z: V((0.04 + x * 1.05, y * 1.05, hz + 0.105 + z * 1.05))  # noqa: E731
    B.col = mul(iron, 1.3)
    B.ell('head', c(-0.012, 0, 0.03), (0.135, 0.114, 0.142), k=0.02)
    for y in (1, -1):        # 볼판이 앞으로 모여 칼날처럼 만난다
        B.cone('head', c(0.05, 0.062 * y, -0.005), c(0.085, 0.022 * y, -0.13), 0.045, 0.03, k=0.016)
        B.cone('head', c(0.092, 0.012 * y, 0.055), c(0.03, 0.085 * y, 0.062), 0.03, 0.026, k=0.012, col=mul(iron, 1.35))   # 눈 위 차양
        B.cone('head', c(-0.02, 0.085 * y, -0.02), c(0.0, 0.06 * y, -0.12), 0.035, 0.03, k=0.02)
    B.path('head', [c(0.108, 0, 0.05), c(0.132, 0, -0.03), c(0.12, 0, -0.11), c(0.09, 0, -0.165)], [0.018, 0.02, 0.02, 0.012], k=0.012, col=mul(iron, 1.35))
    for y in (1, -1):        # 눈 틈, 숨구멍
        B.cone('head', c(0.142, 0.008 * y, 0.0), c(0.075, 0.09 * y, 0.03), 0.0155, 0.015, k=0.004, op='-')
        B.cone('head', c(0.14, 0.008 * y, 0.0), c(0.075, 0.09 * y, 0.03), 0.02, 0.018, k=0.006, op='paint', col=(0.002, 0.001, 0.002))
    B.build('helm', cell=0.0068, mat=plate, ao=(0.014, 1.1), ridge=(0.013, 2.4), blend=0.01)
    for y in (1, -1):        # 칼날처럼 앞에서 만나는 얼굴판과 눈 위 차양
        def cheek(u, v, y=y):
            a = (u + 1) / 2
            return c((0.156 - 0.112 * a ** 1.3) * (1 - 0.2 * v), (0.004 + 0.1 * a ** 0.8) * (1 - 0.36 * v) * y, (-0.012 + 0.024 * a) * (1 - v) + (-0.195 + 0.075 * a) * v)

        def brow(u, v, y=y):
            a = (u + 1) / 2
            return c(0.132 - 0.12 * a + 0.036 * v, (0.004 + 0.106 * a ** 0.85) * y, (0.105 - 0.01 * a) * (1 - v) + (0.018 + 0.026 * a) * v)
        lame(B, 'head', cheek, 4, 3, mul(iron, 1.5), steel, pl, edge=0.1, seed=130)
        lame(B, 'head', brow, 4, 2, mul(iron, 1.6), steel, pl, edge=0.16, seed=131)
    eye = C.emission('eyeknight', P['eye'], 1.5)
    with B.rigid('head'):
        for y in (1, -1):    # 가로 눈 틈, 가운데서 아래로 갈라진 틈
            C.limb(c(0.13, 0.01 * y, 0.001), c(0.082, 0.072 * y, 0.024), 0.0085, 0.0055, eye, sub=0, verts=6)
        C.limb(c(0.158, 0, -0.012), c(0.128, 0, -0.15), 0.0065, 0.003, eye, sub=0, verts=6)
        fin(c(0.03, 0, 0.13), (-0.42, 0, 1), (1, 0, 0.42), 0.17, 0.095, 0.014, dark)      # 정수리의 볏
    B.col = mul(iron, 1.9)
    for y in (1, -1):        # 관자놀이에서 솟아 뒤로 젖혀지는 쇠뿔
        B.path('head', [c(-0.01, 0.08 * y, 0.075), c(-0.025, 0.14 * y, 0.115), c(-0.055, 0.182 * y, 0.185), c(-0.09, 0.19 * y, 0.27), c(-0.105, 0.17 * y, 0.36)], [0.037, 0.034, 0.028, 0.018, 0.002], k=0.012)
    B.build('horns', cell=0.0078, mat=K.flesh_mat('hornskin', noise=14, mix=0.4, bump=0.4, rough=0.36, spec=0.6), ao=(0.014, 0.8), ridge=(0.012, 1.6))


# ───────────── 자세 ─────────────
FT = {'L': (0.14, 0.21, 0.09), 'R': (-0.1, -0.23, 0.09)}
F1 = {'L': (0.3, 0.2, 0.09), 'R': (-0.24, -0.24, 0.09)}
F2 = {'L': (0.48, 0.19, 0.09), 'R': (-0.36, -0.23, 0.09)}
KN = {'L': (0.26, 0.22, 0.09), 'R': (-0.32, -0.19, 0.105)}
Q0 = dict(root=(-0.02, 0, -0.03), pelvis=(0, 5, 0), belly=(-3, 0, 0), chest=(-9, 6, 0), neck=(0, 0, 0), head=(5, -10, 0), jaw=0, L=(0.14, 0.56, 0.84), R=(0.46, -0.52, 1.64), eL=(-0.7, 0.8, 0.0), eR=(-0.3, -1, -0.6),
          wL=(-10, 0, 0), aim=(0.13, -0.16, -1), edge=(0.35, 1, 0), two=0.0, slide=-0.17, feet=FT, toes=(0, 0), cape=(13, 26, 0), sway=4.5)
# cape = (뒤로 들림, 옆으로 퍼짐, 바닥에 끌림)
A1_ = [(0, Q0),
       (0.34, {**Q0, 'root': (-0.1, 0, -0.1), 'pelvis': (0, -24, 0), 'belly': (0, -12, 0), 'chest': (0, -26, 0), 'head': (-4, 52, 0), 'L': (0.56, 0.12, 1.3), 'eL': (0, 1, -0.4), 'wL': (-30, 0, 0), 'R': (-0.12, -0.46, 1.1), 'eR': (-1, -0.7, 0.2), 'aim': (1, 0.12, -0.05), 'edge': (0, 0, -1), 'feet': F1, 'cape': (14, 6, 0)}),
       (0.48, {**Q0, 'root': (-0.15, 0, -0.13), 'pelvis': (0, -28, 0), 'belly': (0, -15, 0), 'chest': (0, -30, 0), 'head': (-4, 60, 0), 'L': (0.6, 0.16, 1.32), 'eL': (0, 1, -0.4), 'wL': (-34, 0, 0), 'R': (-0.22, -0.48, 1.12), 'eR': (-1, -0.7, 0.2), 'aim': (1, 0.1, -0.04), 'edge': (0, 0, -1), 'feet': F1, 'cape': (18, 8, 0)}),
       (0.58, {**Q0, 'root': (0.26, 0, -0.2), 'pelvis': (9, 8, 0), 'belly': (10, 8, 0), 'chest': (12, 20, 0), 'neck': (0, 0, 0), 'head': (-26, -30, 0), 'L': (-0.16, 0.62, 1.0), 'eL': (-1, 0.5, 0.2), 'R': (0.92, -0.08, 1.14), 'eR': (0, -1, -0.2), 'aim': (1, 0, -0.09), 'edge': (0, 0, -1), 'feet': F2, 'cape': (52, 16, 0)}),
       (0.74, {**Q0, 'root': (0.26, 0, -0.2), 'pelvis': (8, 8, 0), 'belly': (9, 8, 0), 'chest': (11, 18, 0), 'neck': (0, 0, 0), 'head': (-24, -28, 0), 'L': (-0.12, 0.62, 0.98), 'eL': (-1, 0.5, 0.2), 'R': (0.9, -0.08, 1.12), 'eR': (0, -1, -0.2), 'aim': (1, 0, -0.1), 'edge': (0, 0, -1), 'feet': F2, 'cape': (30, 12, 0)}),
       (0.88, {**Q0, 'root': (0.12, 0, -0.12), 'pelvis': (5, 6, 0), 'belly': (6, 4, 0), 'chest': (8, 8, 0), 'head': (-14, -16, 0), 'R': (0.44, -0.46, 1.2), 'aim': (0.7, -0.45, -0.6), 'edge': (0.1, 0.5, -0.8), 'feet': F1, 'cape': (18, 18, 0)}),
       (1, Q0)]
UP = {**Q0, 'two': 1.0, 'eL': (0.1, 1, 0.0), 'eR': (0.1, -1, 0.0), 'feet': F1}
A2_ = [(0, Q0),
       (0.16, {**UP, 'root': (-0.04, 0, -0.08), 'chest': (4, -8, 0), 'head': (-6, 6, 0), 'R': (0.34, -0.34, 1.3), 'aim': (0.5, -0.75, 0.4), 'edge': (0.7, 0.3, -0.4), 'two': 0.6}),
       (0.32, {**UP, 'root': (-0.08, 0, -0.03), 'pelvis': (-4, -6, 0), 'belly': (-7, -4, 0), 'chest': (-11, -8, 0), 'neck': (0, 0, 0), 'head': (-4, 12, 0), 'R': (0.0, -0.15, 2.08), 'aim': (-0.3, -0.1, 1), 'edge': (1, 0, 0.3), 'cape': (4, 8, 0)}),
       (0.47, {**UP, 'root': (-0.1, 0, 0.0), 'pelvis': (-6, -6, 0), 'belly': (-9, -4, 0), 'chest': (-15, -8, 0), 'neck': (0, 0, 0), 'head': (-4, 12, 0), 'R': (-0.08, -0.15, 2.14), 'aim': (-0.92, -0.12, 0.5), 'edge': (0.5, 0, 1), 'cape': (0, 10, 0)}),
       (0.54, {**UP, 'root': (0.02, 0, -0.1), 'pelvis': (4, -4, 0), 'belly': (4, -3, 0), 'chest': (2, -5, 0), 'neck': (0, 0, 0), 'head': (-18, 8, 0), 'R': (0.36, -0.14, 1.62), 'aim': (0.25, -0.03, 1), 'edge': (1, 0, -0.2), 'cape': (24, 14, 0)}),
       (0.6, {**UP, 'root': (0.16, 0, -0.32), 'pelvis': (14, -4, 0), 'belly': (15, -4, 0), 'chest': (17, -5, 0), 'neck': (0, 0, 0), 'head': (-38, 8, 0), 'R': (0.66, -0.12, 0.66), 'eR': (0, -1, 0.5), 'aim': (0.95, 0.02, -0.33), 'edge': (-0.33, 0, -0.95), 'feet': F2, 'cape': (46, 18, 10)}),
       (0.78, {**UP, 'root': (0.16, 0, -0.32), 'pelvis': (13, -4, 0), 'belly': (14, -4, 0), 'chest': (16, -5, 0), 'neck': (0, 0, 0), 'head': (-36, 8, 0), 'R': (0.66, -0.12, 0.65), 'eR': (0, -1, 0.5), 'aim': (0.95, 0.02, -0.33), 'edge': (-0.33, 0, -0.95), 'feet': F2, 'cape': (22, 10, 22)}),
       (0.9, {**UP, 'root': (0.06, 0, -0.16), 'pelvis': (7, 0, 0), 'belly': (8, 0, 0), 'chest': (10, 0, 0), 'head': (-18, -2, 0), 'R': (0.44, -0.42, 1.1), 'aim': (0.65, -0.35, -0.75), 'edge': (0.0, 0.7, -0.6), 'two': 0.2, 'cape': (16, 16, 4)}),
       (1, Q0)]
# 왼손으로 허공을 움켜쥐고 찢는다
S1_ = [(0, Q0),
       (0.36, {**Q0, 'root': (-0.06, 0, -0.04), 'pelvis': (-2, 10, 0), 'belly': (-3, 10, 0), 'chest': (-7, 24, 0), 'head': (-4, -40, 0), 'L': (-0.02, 0.6, 1.68), 'eL': (-0.6, 1, -0.2), 'wL': (-46, 0, 0), 'cape': (6, 8, 0)}),
       (0.6, {**Q0, 'root': (0.08, 0, -0.12), 'pelvis': (6, -10, 0), 'belly': (7, -8, 0), 'chest': (9, -18, 0), 'neck': (0, 0, 0), 'head': (-24, 30, 0), 'L': (0.8, 0.16, 1.28), 'eL': (0, 1, -0.3), 'wL': (-62, 0, 0), 'feet': F1, 'cape': (34, 14, 0)}),
       (0.95, {**Q0, 'root': (0.07, 0, -0.11), 'pelvis': (5, -9, 0), 'belly': (6, -8, 0), 'chest': (8, -17, 0), 'neck': (0, 0, 0), 'head': (-22, 28, 0), 'L': (0.76, 0.2, 1.3), 'eL': (0, 1, -0.3), 'wL': (-58, 0, 0), 'feet': F1, 'cape': (16, 10, 0)}),
       (1, {**Q0, 'root': (0.03, 0, -0.08), 'chest': (7, -5, 0), 'head': (-12, 8, 0), 'L': (0.46, 0.38, 1.06), 'wL': (-34, 0, 0), 'cape': (11, 7, 0)})]
WEAK = {**Q0, 'root': (-0.02, 0, -0.33), 'pelvis': (6, 0, 0), 'belly': (7, 0, 0), 'chest': (9, 0, 0), 'neck': (6, 0, 0), 'head': (10, 4, 4), 'R': (0.5, -0.06, 0.92), 'eR': (-0.2, -1, -0.9), 'eL': (-0.2, 1, -0.9), 'aim': (0.14, 0.02, -1), 'edge': (0, 1, 0), 'two': 1.0, 'slide': -0.17,
        'feet': KN, 'toes': (0, 34), 'cape': (4, 8, 26), 'sway': 2.0}
HIGH = {**Q0, 'root': (-0.02, 0, 0.0), 'pelvis': (-2, 0, 0), 'belly': (-4, 0, 0), 'chest': (-9, -6, -4), 'head': (-2, 4, 2), 'R': (0.02, -0.5, 2.2), 'eR': (-0.2, -1, 0.1), 'L': (0.2, 0.74, 1.12), 'eL': (-0.6, 0.8, -0.2), 'wL': (-34, 0, 0), 'aim': (0.03, -0.08, 1), 'edge': (0.6, 1, 0), 'two': 0.0, 'cape': (26, 30, 0), 'sway': 8.0, 'feet': FT}
# 붕괴: 대검을 하늘로 치켜들어 힘을 모으고, 거꾸로 쥐어 땅에 꽂는다
S2_ = [(0, Q0),
       (0.06, {**Q0, 'R': (0.46, -0.42, 1.36), 'aim': (0.75, -0.6, -0.05), 'edge': (0, 0.6, -1)}),
       (0.13, {**HIGH, 'R': (0.34, -0.5, 1.7), 'aim': (0.35, -0.3, 0.9)}),
       (0.24, HIGH),
       (0.8, {**HIGH, 'root': (-0.02, 0, 0.05), 'chest': (-13, -6, -5), 'head': (-4, 4, 2), 'R': (0.0, -0.49, 2.27), 'L': (0.16, 0.8, 1.2), 'cape': (40, 32, 0), 'toes': (14, 16)}),
       (0.88, {**HIGH, 'root': (0.0, 0, 0.02), 'R': (0.38, -0.3, 1.95), 'aim': (0.9, 0, 0.5), 'two': 0.3, 'cape': (30, 22, 0)}),
       (0.92, {**HIGH, 'root': (0.02, 0, 0.0), 'chest': (-6, 0, 0), 'head': (-10, 0, 0), 'R': (0.5, -0.12, 1.84), 'aim': (0.6, 0, -0.8), 'two': 1.0, 'cape': (26, 20, 0)}),
       (0.98, {**WEAK, 'head': (-10, 0, 0), 'cape': (24, 18, 16)}),
       (1, {**WEAK, 'head': (-6, 0, 0), 'cape': (18, 14, 22)})]

def knight_mats(B, p, w):
    r, sn = B.rest, math.sin
    kw = dict(root=p['root'], pelvis=p['pelvis'], belly=p['belly'], chest=p['chest'], neck=p['neck'], head=p['head'], elbows={'L': p['eL'], 'R': p['eR']}, wrist={'L': p['wL']}, feet=p['feet'], toes=p['toes'], knees={'L': (1, 0.4, 0), 'R': (1, -0.4, 0)})
    M = K.human_pose(B, hands={'L': p['L'], 'R': p['R']}, aim={'R': p['aim']}, **kw)
    if p['two'] > 0.01:
        at = M['handR'] @ (B.grip + V((p['slide'], 0, 0)))
        sh = M['chest'] @ r['uarmL'][0]
        at = at + (sh - at).normalized() * 0.1
        L = V(p['L']).lerp(at, p['two'])
        M = K.human_pose(B, hands={'L': tuple(L), 'R': p['R']}, aim={'R': p['aim'], **({'L': p['aim']} if p['two'] > 0.5 else {})}, **kw)
    x = V(p['aim']).normalized()
    z = -V(p['edge'])
    z = (z - x * z.dot(x)).normalized()
    y = z.cross(x)
    R = Matrix((x, y, z)).transposed().to_4x4()
    S = Matrix.Translation(M['handR'] @ B.grip) @ R
    M['sword'] = S @ Matrix.Translation(-B.grip)
    for s in 'LR':
        a = r['uarm' + s][0]
        q = (M['chest'].inverted() @ M['uarm' + s]).to_quaternion()
        M['pd' + s] = M['chest'] @ K.around(a, Matrix.Identity(3).to_quaternion().slerp(q, 0.38).to_matrix().to_4x4())
        q = (M['pelvis'].inverted() @ M['thigh' + s]).to_quaternion()
        M['ts' + s] = M['pelvis'] @ K.around(r['thigh' + s][0], Matrix.Identity(3).to_quaternion().slerp(q, 0.6).to_matrix().to_4x4())
        M['grip' + s] = M['hand' + s].copy()
    hide = Matrix.Translation(M['handL'] @ r['handL'][0]) @ Matrix.Scale(0.02, 4) @ Matrix.Translation(-V(r['handL'][0]))
    M['gripL' if p['two'] < 0.5 else 'handL'] = hide
    fw = max((M['thigh' + s].to_3x3() @ V((0, 0, -1))).x for s in 'LR')
    a = -math.degrees(math.asin(max(-0.2, min(0.8, fw)))) * 0.75 - p['pelvis'][0]
    M['ap0'] = M['pelvis'] @ K.around(r['ap0'][0], K.euler(min(2, a) + 2 * sn(w)))
    M['ap1'] = M['ap0'] @ K.around(r['ap1'][0], K.euler(max(0, -a) * 0.6 + 4 * sn(w - 0.8)))
    M['edge'] = S
    drape(B, M, p, w)
    return M


def drape(B, M, p, w):
    """망토: 몸이 숙여도 아래로 늘어지고, 마디마다 조금씩 늦게 물결친다"""
    r, sn = B.rest, math.sin
    back, spread, drag = p['cape']
    ch = M['chest']
    c0 = V((CX, 0, CZ))
    q = ch.to_quaternion()
    up = Matrix.Rotation(q.to_euler().z * 0.8, 3, 'Z').to_quaternion()
    base = Matrix.Translation(p.get('capeAt') or ch @ c0) @ q.slerp(up, 0.82).to_matrix().to_4x4() @ Matrix.Translation(-c0)
    for c in range(5):
        k = (c - 2) / 2
        par = base
        for j in range(4):
            qb = (0.4, 0.34, 0.2, 0.06)[j]
            pitch = back * qb * (1 + 0.12 * sn(c * 2.2)) + drag * (0.15, 0.35, 0.8, 0.7)[j] + p['sway'] * (0.25 + 0.4 * j) * sn(w - j * 0.95 - c * 0.8)
            roll = spread * k * (0.45 if k > 0 else 1) * (0.6, 0.3, 0.1, 0.0)[j] + p['sway'] * 0.35 * sn(w - j * 0.9 - c * 1.3 + 1)
            M[f'cp{c}_{j}'] = par = par @ K.around(V(r[f'cp{c}_{j}'][0]), K.euler(pitch, 0, roll))


def knight_pose(B, act, t):
    w = W2 * t
    sn, cs = math.sin, math.cos
    if act == 'idle':
        p = {**Q0, 'root': (-0.02, 0.005 * sn(w), -0.03 + 0.006 * sn(w)), 'belly': (-3 + 0.8 * sn(w - 0.4), 0, 0), 'chest': (-9 + 1.8 * sn(w - 0.6), 6 + 1.5 * cs(w - 0.3), 0), 'head': (5 + 1.5 * sn(w - 1.2), -10 + 7 * cs(w - 0.8), 0), 'L': (0.14 + 0.012 * sn(w - 0.8), 0.56, 0.84 + 0.015 * sn(w - 0.6)), 'wL': (-10 + 10 * sn(w - 1.4), 0, 0),
             'R': (0.46, -0.52 + 0.004 * sn(w), 1.64 + 0.005 * sn(w))}
    elif act == 'tired':
        b = sn(w)
        p = {**WEAK, 'root': (-0.02, 0, -0.33 + 0.012 * b), 'belly': (10 + 2 * b, 0, 0), 'chest': (13 + 4 * sn(w - 0.4), 0, 0), 'head': (8 + 6 * sn(w - 0.9), 4, 4)}
    elif act == 'walk':      # 대검을 어깨에 걸치고 뚜벅뚜벅 온다
        feet, toes = {}, {}
        for s, o, y in (('L', 0, 1), ('R', 0.5, -1)):
            x, z, a = K.step(t + o, 0.28, 0.13, duty=0.62)
            feet[s], toes[s] = (x - 0.01, 0.165 * y, 0.09 + z), a
        c = cs(w)
        p = {**Q0, 'root': (0.03, 0.034 * sn(w + 0.9), -0.075 + 0.03 * cs(2 * w + 2.4)), 'pelvis': (2, -8 * c, 3 * sn(w)), 'belly': (1, 5 * c, 0), 'chest': (0 + 1.5 * sn(2 * w), 3 + 8 * c, -4 * sn(w)), 'head': (-3, -4 - 6 * c, 2 * sn(w + 0.5)), 'feet': feet, 'toes': toes,
             'L': (0.18 - 0.26 * c, 0.5, 0.82 + 0.05 * abs(c)), 'wL': (-12 * c - 6, 0, 0), 'R': (0.4 + 0.02 * c, -0.44 + 0.015 * sn(w), 1.3 + 0.03 * cs(2 * w + 2.0)), 'eR': (-0.3, -1, -0.7), 'aim': (-0.72 + 0.02 * c, -0.1, 0.66 + 0.03 * cs(2 * w + 2.0)), 'edge': (0.1, 1, 0.1), 'cape': (15 + 2 * sn(2 * w), 13, 0), 'sway': 6}
    else:
        ks = {'a1': A1_, 'a2': A2_, 's1': S1_, 's2': S2_}[act]
        p = K.keys(ks, t)
        b = K.keys(ks, max(0, t - 0.06))
        q = 1 - max(0, (t - 0.9) / 0.1)
        p = {**p, 'cape': K.mix(p['cape'], b['cape'], q)}
        if act == 's2':
            w = W2 * t * 3
    M = knight_mats(B, p, w)
    sink(B, M['edge'])
    return M


# 죽음: 무릎을 꿇고 칼이 손에서 쓰러진다. 갑옷 속 어둠이 걷히면 빈 갑옷이 무너져 내리고, 투구의 눈빛이 마지막에 꺼진다
FALL = [(0, Q0),
        (0.1, {**Q0, 'root': (-0.08, 0, -0.04), 'pelvis': (-5, 0, 3), 'belly': (-8, 0, 0), 'chest': (-15, 6, 4), 'head': (-22, 0, 10), 'L': (0.3, 0.3, 1.36), 'eL': (0, 1, -0.2), 'wL': (-40, 0, 0), 'cape': (20, 14, 0)}),
        (0.26, {**Q0, 'root': (0.02, 0, -0.36), 'pelvis': (8, 0, 0), 'belly': (10, 0, 0), 'chest': (14, 0, 0), 'head': (-20, 0, -4), 'L': (0.36, 0.16, 1.0), 'eL': (0, 1, 0.0), 'wL': (-50, 0, 0), 'R': (0.3, -0.5, 0.6), 'aim': (0.4, -0.85, -0.3), 'feet': KN, 'toes': (0, 40), 'cape': (22, 14, 36)}),
        (0.42, {**Q0, 'root': (0.02, 0, -0.38), 'pelvis': (8, 0, 0), 'belly': (11, 0, 0), 'chest': (17, 0, 0), 'neck': (10, 0, 0), 'head': (16, 0, 6), 'L': (0.4, 0.3, 0.72), 'eL': (0, 1, 0.0), 'wL': (-20, 0, 0), 'R': (0.32, -0.42, 0.56), 'aim': (0.4, -0.85, -0.3), 'feet': KN, 'toes': (0, 40), 'cape': (12, 12, 42)}),
        (1, {**Q0, 'root': (0.02, 0, -0.39), 'pelvis': (8, 0, 0), 'belly': (12, 0, 0), 'chest': (18, 0, 0), 'neck': (10, 0, 0), 'head': (18, 0, 6), 'L': (0.4, 0.3, 0.7), 'eL': (0, 1, 0.0), 'wL': (-20, 0, 0), 'R': (0.32, -0.42, 0.54), 'aim': (0.4, -0.85, -0.3), 'feet': KN, 'toes': (0, 40), 'cape': (4, 10, 44), 'sway': 1.0})]
# 갑옷 조각이 누울 자리: (뼈들, 자리, 뼈가 눕는 방향, 무너지기 시작하는 때)
HEAP = [(('uarmL', 'pdL'), (0.12, 0.47, 0.12), (0.4, 0.9, -0.25), 0.45), (('uarmR', 'pdR'), (0.02, -0.5, 0.12), (-0.3, -0.9, -0.25), 0.47), (('farmL', 'handL', 'gripL'), (0.52, 0.42, 0.06), (0.9, 0.35, -0.08), 0.44), (('farmR', 'handR', 'gripR'), (0.42, -0.4, 0.06), (0.85, -0.5, -0.08), 0.46),
        (('chest', 'neck'), (-0.1, 0.02, 0.2), (0.35, 0.1, 0.75), 0.5), (('belly',), (0.08, 0.03, 0.14), (0.3, 0.1, 0.8), 0.51), (('pelvis', 'tsL', 'tsR', 'ap0', 'ap1'), (0.1, 0.0, 0.2), (0.25, 0.0, 1), 0.49), (('thighL',), (0.36, 0.26, 0.09), (0.8, 0.5, -0.12), 0.48), (('thighR',), (0.12, -0.3, 0.09), (0.7, -0.7, -0.12), 0.5)]


def knight_dead(P):
    B = knight(P)
    B.fade = []
    for m in {m for o in [s[0] for s in B.skins] + [q[0] for q in B.rigids] if o.type == 'MESH' for m in o.data.materials if m and m.node_tree}:
        nt = m.node_tree
        bs = nt.nodes.get('Principled BSDF')
        cap = [n for n in nt.nodes if n.type == 'MATH' and n.operation == 'MINIMUM']
        em = [n for n in nt.nodes if n.type == 'EMISSION']
        late = m.name.startswith('eye')
        for q in nt.nodes:       # 몸을 감싼 보랏빛도 같이 사그라든다
            if q.name.startswith('Rim'):
                k = q.inputs['Strength'].links[0].from_node.inputs[1]
                B.fade.append((k, k.default_value, False))
        if cap:
            B.fade.append((cap[0].inputs[1], cap[0].inputs[1].default_value, late))
        elif bs and bs.inputs['Emission Color'].is_linked:
            B.fade.append((bs.inputs['Emission Strength'], bs.inputs['Emission Strength'].default_value, late))
        elif em and not em[0].inputs['Strength'].is_linked:
            B.fade.append((em[0].inputs['Strength'], em[0].inputs['Strength'].default_value, late))
    return B


def knight_fall(B, act, t):
    for q, v, late in B.fade:
        q.default_value = v * (1 - (0.97 * ease(t, 0.82, 0.97) if late else 0.96 * ease(t, 0.2, 0.55)) + (0 if late else 0.6 * math.sin(math.pi * min(1, t / 0.2))))
    p = {**K.keys(FALL, t), 'light': 1 - ease(t, 0.12, 0.34)}
    kc = ease(t, 0.48, 0.72)
    if kc > 0:
        ch = knight_mats(B, K.keys(FALL, 0.48), W2 * 0.6)['chest'] @ V((CX, 0, CZ))
        p['capeAt'] = ch.lerp(V((-0.22, 0, 0.1)), kc)
        p['cape'] = K.mix(p['cape'], (60, 20, 14), kc)
    M = knight_mats(B, p, W2 * t * 1.3)
    r = B.rest
    # 칼: 손에서 놓여 통째로 쓰러진다
    if t > 0.2:
        A = knight_mats(B, K.keys(FALL, 0.2), W2 * 0.26)['edge']
        u = min(1.0, (t - 0.2) / 0.16)
        cx, d, n = V((BL * 0.45, 0, 0)), V((math.cos(-0.75), math.sin(-0.75), 0)), V((0, 0, 1))
        spot = V((0.72, -0.86, 0.035))
        T = Matrix.Translation(spot) @ Matrix((d, n, d.cross(n))).transposed().to_4x4() @ Matrix.Translation(-cx)
        X = blend(A, T, u ** 1.4)
        c0 = (A @ cx).lerp(spot, u)
        c0.z = (A @ cx).z * (1 - u * u) + spot.z * u * u + 0.05 * math.sin(math.pi * min(1.0, max(0.0, (t - 0.36) / 0.08)))
        X.translation += c0 - (X @ cx)
        M['edge'] = X
        M['sword'] = X @ Matrix.Translation(-B.grip)
    sink(B, M['edge'])
    for o in B.void:
        o.hide_render = t > 0.46
    # 빈 갑옷이 무너진다
    at0 = knight_mats(B, K.keys(FALL, 0.44), W2 * 0.57)
    for names, pos, d, t0 in HEAP:
        if t <= t0:
            continue
        a, b = r[names[0]]
        mid = (V(a) + V(b)) / 2
        A = at0[names[0]]
        R = (V(b) - V(a)).normalized().rotation_difference(V(d).normalized()).to_matrix().to_4x4()
        T = Matrix.Translation(V(pos)) @ R @ Matrix.Translation(-mid)
        u = min(1.0, (t - t0) / 0.16)
        X = blend(A, T, u ** 1.3)
        c0 = (A @ mid).lerp(V(pos), u)
        c0.z = (A @ mid).z * (1 - u * u) + pos[2] * u * u + 0.05 * math.sin(math.pi * min(1.0, max(0.0, (t - t0 - 0.16) / 0.1)))
        X.translation += c0 - (X @ mid)
        for n in names:
            M[n] = X @ (A.inverted() @ at0[n])
    for s in 'LR':       # 정강이는 무릎 꿇은 자리에 남는다
        if t > 0.46:
            M['shin' + s], M['foot' + s] = at0['shin' + s], at0['foot' + s]
    # 투구: 앞으로 떨어져 두 번 튀고 선다
    c = V((0.04, 0, r['head'][0].z + 0.08))
    if t > 0.47:
        A = at0['head']
        u = (t - 0.47) / 0.3
        spot = V((0.74, 0.08, 0.145))
        k = min(1.0, u / 0.5)
        T = Matrix.Translation(spot) @ K.euler(12, 16, 14) @ Matrix.Translation(-c)
        X = blend(A, T, ease(u, 0, 1))
        s = (A @ c).lerp(spot, min(1.0, u))
        s.z = (A @ c).z * (1 - k * k) + spot.z * k * k + (0.13 * math.sin(math.pi * min(1, (u - 0.5) / 0.35)) if u > 0.5 else 0) + (0.035 * math.sin(math.pi * min(1, (u - 0.85) / 0.25)) if u > 0.85 else 0)
        X.translation += s - (X @ c)
        M['head'] = X
    return M


MOBS = {
    'rift_boss': D(make=knight, pose=knight_pose, fall=(knight_dead, knight_fall), off=2.0, boss='riftLord', tall=305, frame=(1040, 920, 290), anims=KNIGHT, out=1.5,
                   pal=D(iron=(0.032, 0.031, 0.04), steel=(0.33, 0.32, 0.36), crack=(0.24, 0.025, 0.72), core=(0.52, 0.2, 1.0), void=(0.01, 0.006, 0.02), leather=(0.035, 0.025, 0.045), cape=(0.085, 0.022, 0.15), dust=(0.03, 0.01, 0.065), blade=(0.17, 0.165, 0.195), edge=(0.6, 0.59, 0.66),
                         violet=(0.36, 0.09, 0.95), eye=(0.34, 0.09, 1.0), rim=0.3)),
}
