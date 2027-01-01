# 균열의 군주: 속이 빈 검은 갑옷의 기사. 갑옷도 뿔도 대검도 산산조각 났는데 균열의 힘이 붙들고 있어서, 깨진 틈마다 보랏빛이 새어 나온다.
# 넓은 망토 안쪽은 천이 아니라 균열 너머의 어둠(별이 떠 있다)이고, 끝은 타들어 가며 흩어진다. 조각난 대검은 한 손에 늘어뜨려 땅에 끌고 다닌다
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import necro_minions as NM
from mob_parts import W2, mul, solid
from mobs_boss3 import blend
from mobs_boss4 import paint
from mobs_boss5 import ease, glow, lit

V = Vector
D = dict
KNIGHT = [('idle', 20), ('walk', 16), ('a1', 14), ('a2', 18), ('s1', 14), ('s2', 28), ('reach', 20), ('tired', 10), ('death', 24)]
Z = 1.28
BL = 2.04                      # 쥔 곳에서 칼끝까지: 손잡이까지 더하면 키보다 길다
CZ, CX = 1.8, -0.17            # 망토가 달린 곳
CL = 1.74
LIFT, DEEP = 0.235, 1.3        # 다리 길이만큼: 손은 위로, 앉을 때는 더 깊이 (자세 숫자는 짧은 다리로 적혀 있다)
NS = 12                        # 떠다니는 조각


def cape_y(h):
    return 0.38 + 0.98 * h ** 0.85


def cape_x(h):
    return CX - 0.24 * h


def knight_rest():
    r = K.human_rest(z=Z, sh=0.3, hip=0.15, arm=1.12, torso=1.02, leg=1.42, neck=0.055, spread=0.13)
    r['sword'] = r['handR']
    r['edge'] = ((0, 0, 0), (1, 0, 0))
    for s in 'LR':
        r['pd' + s], r['ts' + s], r['grip' + s] = r['uarm' + s], r['thigh' + s], r['hand' + s]
    bz = r['belly'][0][2]
    r['ap0'], r['ap1'] = ((0.17, 0, bz), (0.21, 0, bz - 0.36)), ((0.21, 0, bz - 0.36), (0.26, 0, bz - 0.92))
    for i in range(NS):
        r[f'fs{i}'] = ((0, 0, 0), (0, 0, 0.1))
    for c in range(5):
        k = (c - 2) / 2
        for j in range(4):
            a, b = j / 4, (j + 1) / 4
            r[f'cp{c}_{j}'] = ((cape_x(a), k * cape_y(a), CZ - CL * a), (cape_x(b), k * cape_y(b), CZ - CL * b))
    return r


def noise(p, f=1.0, s=0.0):
    """값싼 얼룩 (-1~1)"""
    x, y, z = p[0] * f + s, p[1] * f + s * 1.7, p[2] * f + s * 0.6
    return (math.sin(x * 3.1 + 1.3 * math.sin(y * 2.3)) + math.sin(y * 3.7 + 1.1 * math.sin(z * 2.9)) + math.sin(z * 3.3 + 1.2 * math.sin(x * 2.7))) / 3


def plate(B, bone, f, nu, nv, col, trim, mat, seed=0, th=0.02, chip=0.12, edge=0.1, lines=(), glowc=None):
    """쇳덩이를 깨뜨려 만든 갑옷 판: 가장자리가 이 빠져 들쭉날쭉하고 닳은 모서리만 희다. f(u, v) = 자리 (u -1~1, v 0 위 ~ 1 아래)"""
    rnd = np.random.default_rng(seed)
    c0, g0 = np.array(K.rgb(col)), np.array(K.rgb(trim))
    kn = np.linspace(0, 1, 15)
    low = np.interp(np.linspace(0, 1, nu + 1), kn, rnd.uniform(0, 1, 15) ** 2 * chip)          # 아래 끝이 깨진 깊이
    sd = [np.interp(np.linspace(0, 1, nv + 1), np.linspace(0, 1, 9), rnd.uniform(0, 1, 9) ** 2 * chip * 0.6) for _ in range(2)]
    mid = (V(B.rest[bone][0]) + V(B.rest[bone][1])) / 2
    top, cs, nrm = [], [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            v = j / nv * (1 - low[i])
            u = (i / nu * 2 - 1)
            u *= 1 - sd[0 if u < 0 else 1][j]
            p, h = V(f(u, v)), 0.012
            nr = (V(f(min(1, u + h), v)) - V(f(max(-1, u - h), v))).cross(V(f(u, min(1, v + h))) - V(f(u, max(0, v - h))))
            nr = nr.normalized() if nr.length > 1e-9 else V((0, 0, 1))
            if nr.dot(p - mid) < 0:
                nr = -nr
            dent = 0.0022 * noise(p, 9, seed) + 0.0014 * noise(p, 23, seed + 3)
            e = min(1 - j / nv, i / nu, 1 - i / nu)
            bev = min(1.0, e / edge)
            top.append(p + nr * (dent + th * (bev - 1) * 0.55))
            nrm.append(nr)
            wear = max(0.0, 1 - (e / (edge * 0.6)) ** 2) * (0.75 + 0.35 * noise(p, 31, seed)) + max(0.0, noise(p, 14, seed + 9) - 0.7) * 1.2 + 0.35 * max(0.0, 1 - abs(u) / 0.035) * (0.6 + 0.4 * noise(p, 19, 2))
            cs.append(c0 * (0.5 + 0.75 * v) * (0.72 if edge * 0.6 < e < edge * 1.15 else 1) * (1 + 40 * dent) * (1 - min(1, wear)) + g0 * min(1, wear))
    n = nu + 1
    N = len(top)
    vs = [tuple(p) for p in top] + [tuple(p - q * th) for p, q in zip(top, nrm)]
    fs = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(nv) for i in range(nu)]
    fs += [tuple(N + x for x in q[::-1]) for q in fs]
    ring = [i for i in range(n)] + [j * n + nu for j in range(1, nv + 1)] + [nv * n + i for i in range(nu - 1, -1, -1)] + [j * n for j in range(nv - 1, 0, -1)]
    fs += [(a, N + a, N + b, b) for a, b in zip(ring, ring[1:] + ring[:1])]
    va = np.array(vs, np.float32)
    ca = np.array(cs + [c * 0.4 for c in cs], np.float32)
    with B.rigid(bone):
        o = NM.mesh('plate', vs, fs, mat)
        lit(o, va, ca, spill(va, lines, glowc) if lines else np.zeros((len(va), 3)))
        o.modifiers.new('E', 'EDGE_SPLIT').split_angle = math.radians(38)
    return o


def seg_dist(P, a, b):
    a, b = np.array(a, np.float32), np.array(b, np.float32)
    ab = b - a
    h = np.clip((P - a) @ ab / max(1e-9, float(ab @ ab)), 0, 1)
    return np.linalg.norm(P - a - h[:, None] * ab, axis=1)


def spill(P, lines, col, r=0.011, k=0.5):
    """틈에서 새어 나와 둘레의 쇠를 물들이는 빛"""
    d = np.full(len(P), 9.0, np.float32)
    for L in lines:
        for a, b in zip(L, L[1:]):
            d = np.minimum(d, seg_dist(P, a, b))
    return np.array(col)[None] * (k * np.exp(-(d / r) ** 1.3))[:, None]


def shard(p, d, side, L, w, th, mat, P, seed, hot=0.0):
    """깨진 흑요석 조각: 모가 나고 한쪽 끝이 뾰족하다. hot = 부러진 면(밑동)의 보랏빛"""
    rnd = random.Random(seed)
    p, d, side = V(p), V(d).normalized(), V(side)
    side = (side - d * side.dot(d)).normalized()
    nr = d.cross(side)
    vs, fs, cs, gs = [], [], [], []
    base, edge, vio = np.array(P['iron']) * 1.5, np.array(P['steel']), np.array(P['violet'])
    prof = ((0.0, 0.55), (0.12, 0.95), (0.38, 1.0), (0.7, 0.62), (1.0, 0.02))
    m = 5
    off = [rnd.uniform(0.6, 1.4) for _ in range(m)]
    for t, r in prof:
        cx = side * (rnd.uniform(-0.18, 0.18) * w if 0 < t < 1 else 0)
        for i in range(m):
            g = i / m * W2 + 0.4
            vs.append(p + d * (L * (t + (rnd.uniform(-0.04, 0.06) if t < 1 else 0))) + cx + (side * math.cos(g) * w + nr * math.sin(g) * th) * r * off[i])
            cs.append(base * rnd.uniform(0.6, 1.3) + edge * max(0, abs(math.cos(g)) - 0.72) * 1.6)
            gs.append(vio * (hot * max(0.0, 1 - t / 0.3) ** 2 + 0.12 * (i in (0, 3))))
    q = len(prof)
    fs = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in range(q - 1) for i in range(m)] + [tuple(range(m))[::-1]]
    o = NM.mesh('shard', vs, fs, mat, smooth=False)
    lit(o, np.array([tuple(v) for v in vs], np.float32), np.array(cs), np.array(gs))
    return o


def fin(p, d, side, L, w, th, mat, P, bend=0.0, n=9, seed=0, hot=0.0, cut=1.0):
    """휘어 솟은 칼날 가시: 거친 검은 쇠에 날만 닳아 희다. cut < 1 = 그 자리에서 부러졌다 (부러진 면이 보랏빛)"""
    p, d, side = V(p), V(d).normalized(), V(side)
    side = (side - d * side.dot(d)).normalized()
    nr = d.cross(side)
    rnd = random.Random(seed)
    base, edge, vio = np.array(P['iron']) * 1.6, np.array(P['steel']), np.array(P['violet'])
    vs, fs, cs, gs = [], [], [], []
    for j in range(n + 1):
        t = j / n * cut
        c = p + d * L * t + side * (bend * L * t * t)
        k = (1 - t) ** 0.7 + 0.004
        q = 1 + rnd.uniform(-0.13, 0.1) * (0 < j < n)
        for a, b, e in ((1, 0, 1), (0.25, 1, 0.12), (-0.45, 0.8, 0), (-1, 0, 0.7), (-0.45, -0.8, 0), (0.25, -1, 0.12)):
            vs.append(c + (side * a * w * q + nr * b * th) * k)
            cs.append(base * (0.7 + 0.5 * t) * rnd.uniform(0.75, 1.2) * (1 - 0.6 * e) + edge * 0.6 * e * rnd.uniform(0.5, 1.1))
            gs.append(vio * (0.9 * max(0.0, 1 - (cut - t) / 0.12) ** 2 if cut < 1 else 0) + vio * hot * max(0.0, 1 - t / 0.3) ** 2)
    m = 6
    fs = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in range(n) for i in range(m)] + [tuple(range(m))[::-1], tuple(n * m + i for i in range(m))]
    o = NM.mesh('fin', vs, fs, mat, smooth=False)
    lit(o, np.array([tuple(v) for v in vs], np.float32), np.array(cs), np.array(gs))
    return o


# ───────────── 조각난 대검 ─────────────
CUT = ((0.15, 0.1), (0.47, -0.45), (0.78, 0.55), (1.06, -0.3), (1.33, 0.6), (1.62, -0.5), (BL, 0.0))      # 갈라진 자리 (칼자루에서 거리, 기울기)
SPLIT = {1: 0.12, 3: -0.2, 4: 0.3}                                                                       # 세로로도 갈라진 토막: 갈라진 자리 (너비의 비율)
PIECE = []


def half(x, sg=1):
    """날 너비의 절반: 넓적한 통짜 날. 끝은 한쪽으로 비스듬히 잘린 칼끝"""
    w = 0.158 + 0.02 * math.sin((x - 0.15) * 2.2) - 0.012 * x
    e = BL - (0.26 if sg >= 0 else 0.62)
    return w if x < e else w * max(0.0, (BL - x) / (BL - e)) ** 0.8


def zig(q, seed):
    k = q * 5 + seed * 3.7
    i = math.floor(k)
    r = lambda n: ((math.sin(n * 127.1 + seed * 31.7) * 43758.5453) % 1 - 0.5)  # noqa: E731
    return r(i) + (r(i + 1) - r(i)) * (k - i)


def blade(P, mat):
    """깨진 칼 조각들 + 조각들을 꿰고 있는 보랏빛 힘. 자리는 blade_pose 가 장면마다 잡는다 (조각이 숨 쉬듯 벌어졌다 모인다)"""
    base, edge, vio, core = (np.array(P[k]) for k in ('blade', 'edge', 'violet', 'core'))
    vs, cs, gs, fs, ids = [], [], [], [], []
    PIECE.clear()
    na, nb = 26, 26
    for i in range(len(CUT) - 1):
        (xa, sa), (xb, sb) = CUT[i], CUT[i + 1]
        sp = SPLIT.get(i)
        for part in ((-1.0, sp), (sp, 1.0)) if sp is not None else ((-1.0, 1.0),):
            no, last = len(PIECE), i == len(CUT) - 2
            g = 0.008 + 0.005 * i
            PIECE.append(D(i=i, side=0 if sp is None else (-1 if part[0] == -1.0 else 1), mid=(xa + xb) / 2))
            for sg in (1, -1):
                b0 = len(vs)
                for a in range(na + 1):
                    for b in range(nb + 1):
                        fa, fb = a / na, b / nb
                        xm = xa + (xb - xa) * fa
                        u0 = part[0] + (0.035 / 0.16 * 0.5 + 0.16 * zig(xm * 2, i + 7) if part[0] != -1.0 else 0)
                        u1 = part[1] + (-0.035 / 0.16 * 0.5 + 0.16 * zig(xm * 2, i + 7) if part[1] != 1.0 else 0)
                        u = u0 + (u1 - u0) * fb
                        l_ = xa + 0.13 * sa * u + 0.07 * zig(u, i) + g
                        r_ = xb if last else xb + 0.13 * sb * u + 0.07 * zig(u, i + 1) - g
                        x = l_ + (r_ - l_) * fa
                        w = half(x, u)
                        y = u * w
                        d = min(fa * (r_ - l_), 9 if last else (1 - fa) * (r_ - l_), 9 if part[0] == -1.0 else (u - u0) * w, 9 if part[1] == 1.0 else (u1 - u) * w)     # 부러진 면까지
                        au = abs(u)
                        th = 0.036 * min(1.0, (1 - au) / 0.42) + 0.0015 - 0.012 * min(1.0, max(0.0, (0.24 - au) / 0.05))
                        chipd = min(1.0, 0.45 + d / 0.035)
                        rough = 0.004 * noise((x, y, i), 26) + 0.003 * noise((x, y, i), 60, 2)
                        vs.append((x, sg * max(0.001, th * chipd + (rough if au < 0.9 else 0)), y))
                        k = max(0.0, (au - 0.58) / 0.42) ** 1.2
                        c = base * (0.75 + 0.5 * noise((x, y, 1), 17) + 30 * rough) * (1 - k) + edge * k * (0.75 + 0.25 * noise((x, y, 4), 40))
                        c = np.maximum(c, 0) + edge * 0.35 * max(0.0, 1 - d / 0.012)
                        cs.append(c)
                        gs.append(vio * 0.5 * math.exp(-d / 0.03) + core * 0.35 * math.exp(-d / 0.008))
                        ids.append(no)
                m = nb + 1
                q4 = [(b0 + a * m + b, b0 + a * m + b + 1, b0 + (a + 1) * m + b + 1, b0 + (a + 1) * m + b) for a in range(na) for b in range(nb)]
                fs += q4 if sg < 0 else [q[::-1] for q in q4]
            # 부러진 면: 보랏빛으로 달아 있다
            m, N = nb + 1, (na + 1) * (nb + 1)
            f0 = b0 - N
            ring = [b for b in range(m)] + [a * m + nb for a in range(1, na + 1)] + [na * m + b for b in range(nb - 1, -1, -1)] + [a * m for a in range(na - 1, 0, -1)]
            e0 = len(vs)
            for q in ring:
                for h in (f0, b0):
                    vs.append(vs[h + q])
                    hot = gs[h + q].sum() > 0.2
                    cs.append(base * 0.5)
                    gs.append(vio * 1.1 + core * 0.5 if hot else vio * 0)
                    ids.append(no)
            R = len(ring)
            fs += [(e0 + 2 * j, e0 + 2 * j + 1, e0 + 2 * ((j + 1) % R) + 1, e0 + 2 * ((j + 1) % R)) for j in range(R)]
    ob = NM.mesh('blade', vs, fs, mat, smooth=False)
    va = np.array(vs, np.float32)
    lit(ob, va, np.clip(np.array(cs), 0, 1), np.array(gs))
    # 조각들을 꿰는 힘: 날 속을 흐르는 납작한 빛
    n, m = 120, 10
    v2, c2, f2 = [], [], []
    for j in range(n + 1):
        x = 0.12 + (BL - 0.3) * j / n
        for i in range(m + 1):
            u = i / m * 2 - 1
            w = half(x, u) * (0.66 + 0.2 * zig(x * 3, 5 if u > 0 else 9)) * min(1.0, (BL - 0.1 - x) / 0.4)
            v2.append((x, 0.0, u * w))
            q = abs(u - 0.5 * zig(x * 2.2, 3))
            c2.append(vio * (0.5 + 0.5 * (1 - abs(u))) + core * 1.3 * math.exp(-(q / 0.2) ** 2))
    f2 = [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(n) for i in range(m)]
    beam = NM.mesh('beam', v2, f2, P_.flames('glowbeam', 1.0))
    vb = np.array(v2, np.float32)
    paint(beam, vb, np.clip(np.array(c2, np.float32), 0, 1))
    return (ob, va, np.array(ids)), (beam, vb)


def blade_pose(B, A, w=0.0, burst=0.0, bare=0.0):
    """조각을 살짝 띄우고, 땅에 박힌 만큼은 자른다. bare = 칼이 부서져 밑동만 남았다 (흩어진 대검)"""
    (ob, va, ids), (beam, vb) = B.blade
    off = np.zeros((len(PIECE), 3), np.float32)
    ang = np.zeros(len(PIECE), np.float32)
    for k, q in enumerate(PIECE):
        i = q['i']
        s = math.sin(w + i * 1.3 + q['side'])
        off[k] = ((0.004 * i) * (0.6 + 0.4 * s) + burst * 0.03 * i, 0.006 * math.sin(w - i * 1.7) * min(1, i) + burst * 0.02 * math.sin(i * 2.4), q['side'] * (0.008 + 0.004 * s + burst * 0.05))
        ang[k] = math.radians((0, 1.6, -2.2, 1.8, -2.6, 2.4)[i] + 0.8 * s * min(1, i) + burst * 5 * math.sin(i * 1.9))
    mid = np.array([q['mid'] for q in PIECE], np.float32)
    p = va.copy()
    x = va[:, 0] - mid[ids]
    c, s = np.cos(ang[ids]), np.sin(ang[ids])
    p[:, 0] = mid[ids] + x * c - va[:, 2] * s + off[ids, 0]
    p[:, 2] = x * s + va[:, 2] * c + off[ids, 2]
    p[:, 1] = va[:, 1] + off[ids, 1]
    az, at = A.col[0].z, A.translation.z
    vb = vb.copy()
    if bare:
        gone = np.array([q['i'] > 0 for q in PIECE])[ids]
        p[gone] = (0.12, 0.0, 0.0)
        k = np.clip((vb[:, 0] - 0.12) / (BL - 0.42), 0, 1)      # 밑동에서 새는 힘만 짧게 흔들린다
        vb[:, 0] = 0.12 + k * (0.3 + 0.04 * math.sin(w * 2))
        vb[:, 2] *= (1 - k) ** 0.8
        vb[:, 1] = 0.02 * np.sin(k * 9 - w * 3) * k
    for o, q in ((ob, p), (beam, vb)):
        if az < -0.05:
            lim = -(at + q[:, 1] * A.col[1].z + q[:, 2] * A.col[2].z) / az
            q[:, 0] = np.minimum(q[:, 0], np.maximum(0.13, lim))
        o.data.vertices.foreach_set('co', q.astype(np.float32).ravel())
        o.data.update()


def hilt(P, mat):
    wrap = solid('grip', P['leather'], noise_scale=22)
    dark = solid('hiltiron', mul(P['iron'], 1.7), rough=0.45, noise_scale=14, bump=0.6)
    C.limb(V((-0.34, 0, 0)), V((0.1, 0, 0)), 0.021, 0.025, wrap, sub=0, verts=8)
    for x in (-0.32, -0.13, 0.05):
        C.limb(V((x - 0.012, 0, 0)), V((x + 0.012, 0, 0)), 0.032, 0.032, dark, sub=0, verts=6)
    C.limb(V((0.05, 0, 0)), V((0.16, 0, 0)), 0.045, 0.062, dark, sub=0, verts=6)
    for y in (1, -1):        # 부러진 날개처럼 날 쪽으로 뻗은 코등이
        fin((0.09, 0, 0.02 * y), (0.12, 0, y), (1, 0, 0), 0.34, 0.052, 0.034, mat, P, bend=0.42, seed=3 + y)
        fin((0.07, 0, 0.05 * y), (-0.5, 0, 0.85 * y), (-1, 0, 0), 0.17, 0.034, 0.026, mat, P, bend=0.2, seed=8 + y)
        fin((-0.34, 0, 0.0), (-0.8, 0, 0.62 * y), (1, 0, 0), 0.11, 0.03, 0.024, mat, P, seed=12 + y)
    fin((-0.33, 0, 0), (-1, 0, 0), (0, 0, 1), 0.15, 0.036, 0.03, mat, P, seed=15)
    for y in (1, -1):
        C.ball((0.115, 0.045 * y, 0), 0.026, C.emission('glowhilt', P['core'], 1.0), scale=(1.5, 0.6, 0.8), sub=1)


# ───────────── 망토: 안쪽은 균열 너머의 밤 ─────────────
def rift_cloth(name):
    """겉은 해진 검은 천, 안쪽 면만 스스로 빛난다"""
    m = glow(P_.cloth_mat(name))
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    geo, ml = nt.nodes.new('ShaderNodeNewGeometry'), nt.nodes.new('ShaderNodeMix')
    ml.data_type = 'RGBA'
    src = bs.inputs['Emission Color'].links[0].from_socket
    a2 = nt.nodes.new('ShaderNodeAttribute')
    a2.attribute_name = 'Hem'
    nt.links.new(geo.outputs['Backfacing'], ml.inputs[0])
    nt.links.new(src, ml.inputs[6])
    nt.links.new(a2.outputs['Color'], ml.inputs[7])
    nt.links.new(ml.outputs[2], bs.inputs['Emission Color'])
    return m


def cape(B, P):
    n, m = 90, 190
    rnd = np.random.default_rng(6)
    kn = 31
    kx = np.linspace(0, 1, kn) + np.append(np.append(0, rnd.uniform(-0.01, 0.01, kn - 2)), 0)
    jag = np.interp(np.linspace(0, 1, m + 1), kx, rnd.uniform(0.14, 0.46, kn) * np.where(np.arange(kn) % 2, 0.08, 1.0))
    jag = np.clip(jag + rnd.uniform(-0.014, 0.014, m + 1), 0, 0.6)
    holes = [(rnd.uniform(0.06, 0.94), rnd.uniform(0.45, 0.88), rnd.uniform(0.006, 0.02)) for _ in range(12)]
    base, low, vio, core = np.array(K.rgb(P['cape'])), np.array(K.rgb(P['dust'])), np.array(P['violet']), np.array(P['core'])
    deep = np.array(P['deep'])
    vs, cs, gs, hs, fs, keep = [], [], [], [], [], []
    W = np.zeros(((n + 1) * (m + 1), len(B.names)), np.float32)
    ids = [[B.names.index(f'cp{c}_{j}') for j in range(4)] for c in range(5)]
    star = {(int(rnd.integers(6, n - 4)), int(rnd.integers(3, m - 3))): rnd.uniform(0.35, 1.0) for _ in range(150)}
    for j in range(n + 1):
        for i in range(m + 1):
            h = j / n * (1 - jag[i] * min(1.0, j / n / 0.3))
            a = i / m
            u = a * 2 - 1
            fold = math.sin(u * 13 + 1.4 * math.sin(h * 3 + u * 2)) * (0.012 + 0.055 * h) + math.sin(u * 29 + h * 2) * 0.01 * h
            x = cape_x(h) + fold + 0.16 * u * u * (1 - 0.6 * h) - 0.05 * h * (1 - u * u)
            vs.append((x, u * cape_y(h), CZ - CL * h + 0.05 * (1 - u * u) * (1 - h)))
            near = edge_ = 1 - jag[i] - h if j / n > 0.3 else 1.0
            for ha, hh, hr in holes:
                near = min(near, max(0, math.hypot((a - ha) * 3.2 - (h - hh) * (0.5 if ha > 0.5 else -0.5), (h - hh) * 0.3) - hr))    # 둥근 구멍이 아니라 길게 찢긴 자리
            keep.append(not (near < 1 - jag[i] - h - 1e-6 and near <= 0))
            q = max(max(0.0, 1 - max(0, edge_) / 0.06), 0.7 * max(0.0, 1 - max(0, near) / 0.022))
            k = min(1.0, max(0.0, (h - 0.25) / 0.75))
            sh = max(0.2, 0.75 + 7.0 * fold)
            cs.append((base * (1 - k) + low * k) * sh * (0.85 + 0.25 * math.sin(a * 190 + h * 9)))
            # 안쪽: 소용돌이치는 보랏빛 어둠에 별
            y, z = u * (0.5 + h), h * 1.6
            neb = 0.5 + 0.5 * noise((y * 1.1, z * 1.2, 0.3), 1.5, 4)
            neb = neb ** 2 * (0.55 + 0.45 * noise((y, z, 1), 4.2, 1.5))
            gl = (deep * (0.2 + 0.75 * neb) + vio * 0.5 * max(0.0, neb - 0.3) ** 1.5) * min(1.0, 0.12 + h * 1.3) * (0.3 + 0.7 * sh)
            hem = vio * (q ** 2.2) * (0.3 + 0.55 * h) * (0.6 + 0.4 * math.sin(a * 70 + h * 5))
            if (j, i) in star:
                gl = gl + core * star[(j, i)]
            gs.append(gl + hem)
            hs.append(hem * 0.8)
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
    if (V(vs[fs[0][1]]) - V(vs[fs[0][0]])).cross(V(vs[fs[0][3]]) - V(vs[fs[0][0]])).x < 0:       # 앞면이 몸 쪽(+X)을 보게
        fs = [f[::-1] for f in fs]
    o = NM.mesh('cape', vs, fs, rift_cloth('capecloth'))
    va = np.array(vs, np.float32)
    lit(o, va, np.clip(np.array(cs), 0, 1), np.array(gs))
    at = o.data.color_attributes.new('Hem', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', np.concatenate([np.array(hs), np.ones((len(hs), 1))], 1).astype(np.float32).ravel())
    B.skins.append([o, va, W])
    # 끝에서 떨어져 나가 흩어지는 조각
    rnd = random.Random(8)
    v2, c2, g2, f2, rows = [], [], [], [], []
    for _ in range(90):
        i = rnd.randrange(2, m - 2)
        d = 0.01 + rnd.random() ** 1.6 * 0.2
        c = V(vs[n * (m + 1) + i]) + V((-0.12 * d, 0, -d * CL * 0.8)) + V((rnd.uniform(-0.09, 0.03), rnd.uniform(-0.03, 0.03), rnd.uniform(-0.02, 0.02)))
        c.z = max(0.03, c.z)
        r = rnd.uniform(0.01, 0.03) * (1 - 2.6 * d)
        a0, sq = rnd.uniform(0, W2), rnd.uniform(0.4, 0.8)
        b = len(v2)
        for z in range(3):
            a = a0 + z * W2 / 3 + rnd.uniform(-0.5, 0.5)
            v2.append(c + V((rnd.uniform(-0.3, 0.3) * r, r * math.cos(a), r * math.sin(a) / sq)))
            c2.append(low * 0.8)
            g2.append(vio * (0.15 + 1.8 * d) * rnd.uniform(0.5, 1.2))
            rows.append(W[n * (m + 1) + i])
        f2.append((b, b + 1, b + 2))
    o = NM.mesh('capebits', v2, f2, glow(P_.cloth_mat('capebits')))
    va = np.array(v2, np.float32)
    lit(o, va, np.array(c2), np.array(g2))
    B.skins.append([o, va, np.array(rows, np.float32)])


TONGUE = 11                    # 불꽃 한 갈래의 마디 수
SCAR = 22                      # 땅에 긁힌 자국의 마디 수
CAM = Matrix.Rotation(-C.FACE, 3, 'Z') @ (Matrix.Rotation(math.radians(45), 3, 'Z') @ Matrix.Rotation(math.radians(60), 3, 'X') @ V((0, 0, 1)))


def wisps(B, P):
    """땅에 끌리는 칼을 감싸고 피어오르는 보랏빛 불: 가장자리가 스러지는 얇은 갈래들. 자리는 장면마다 wisp_pose 가 잡는다"""
    import bpy
    rnd = random.Random(21)
    vio, core, deep = np.array(P['violet']), np.array(P['core']), np.array(P['crack'])
    B.wisp, cs, fd, fs = [], [], [], []
    for i in range(96):
        big = i % 3 == 0             # 크고 옅은 연기 / 작고 밝은 불
        s = 0.2 + 0.82 * rnd.random() ** 0.55
        B.wisp.append(D(s=s, e=rnd.uniform(-0.9, 0.9), ln=(rnd.uniform(0.28, 0.5) if big else rnd.uniform(0.12, 0.27)) * (0.5 + 0.6 * s), wd=rnd.uniform(0.045, 0.08) if big else rnd.uniform(0.016, 0.034), ph=rnd.random(), n=rnd.choice((2, 3)), sw=rnd.uniform(0.02, 0.055), a=rnd.uniform(0, W2), side=rnd.uniform(-1, 1)))
        b0 = len(cs)
        for j in range(TONGUE + 1):
            q = j / TONGUE
            for k in range(5):
                x = abs(k - 2) / 2
                cs.append((deep * 0.55 + vio * 0.4 * (1 - q)) if big else (core * 1.25 * (1 - q) ** 1.6 * (1 - x) + vio * (0.5 + 0.7 * (1 - q))))
                fd.append((0.42 if big else 0.8) * (1 - x) ** 1.2 * min(1.0, q / 0.16) * (1 - q) ** 0.8)
        fs += [(b0 + j * 5 + k, b0 + j * 5 + k + 1, b0 + j * 5 + k + 6, b0 + j * 5 + k + 5) for j in range(TONGUE) for k in range(4)]
    B.scar = [(rnd.uniform(-0.022, 0.022), rnd.uniform(0.7, 1.3)) for _ in range(SCAR + 1)]     # 칼끝이 땅을 긁고 간 자국
    b0 = len(cs)
    for j in range(SCAR + 1):
        q = j / SCAR
        for k in range(5):
            x = abs(k - 2) / 2
            cs.append(core * 1.5 * (1 - q) ** 1.5 * (1 - x) + vio * (1.0 - 0.45 * q))
            fd.append((1 - x) ** 0.8 * (1 - q) ** 0.9)
    fs += [(b0 + j * 5 + k, b0 + j * 5 + k + 1, b0 + j * 5 + k + 6, b0 + j * 5 + k + 5) for j in range(SCAR) for k in range(4)]
    b0 = len(cs)
    for j in range(SCAR + 1):        # 칼 그림자: 칼이 땅에 닿아 있는 게 보이게
        for k in range(5):
            cs.append(vio * 0)
            fd.append(0.47 * (0.0, 0.8, 1.0, 0.8, 0.0)[k] * min(1.0, j / 3))
    fs += [(b0 + j * 5 + k, b0 + j * 5 + k + 1, b0 + j * 5 + k + 6, b0 + j * 5 + k + 5) for j in range(SCAR) for k in range(4)]
    m = P_.flames('glowwisp', 1.0)
    nt = m.node_tree
    e, o = [n for n in nt.nodes if n.type == 'EMISSION'][0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    at, tr, mx = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader')
    at.attribute_name = 'Fade'
    for a, b in ((at.outputs['Fac'], mx.inputs[0]), (tr.outputs[0], mx.inputs[1]), (e.outputs[0], mx.inputs[2]), (mx.outputs[0], o.inputs[0])):
        nt.links.new(a, b)
    ob = NM.mesh('wisps', [(0, 0, 0.1)] * len(cs), fs, m)
    paint(ob, np.zeros((len(cs), 3), np.float32), np.array(cs, np.float32))
    f = ob.data.attributes.new('Fade', 'FLOAT', 'POINT')
    f.data.foreach_set('value', np.array(fd, np.float32))
    ob.visible_shadow = False
    B.wispo = ob
    bpy.context.scene['flame'] = True
    B.rigids.append([ob, 'world', Matrix.Identity(4)])


def wisp_pose(B, S, p, w):
    """칼(S)을 따라 불길을 세운다. burn = 세기, wind = 쓸려 가는 쪽"""
    burn, wind = p.get('burn', 1.0) * p.get('light', 1.0), V(p.get('wind', (0, 0, 0)))
    out = []
    up = V((0, 0, 1))
    for q in B.wisp:
        life = (w / W2 * q['n'] + q['ph']) % 1
        x = q['s'] * p.get('blade', BL)
        at = S @ V((x, 0, q['e'] * half(min(x, BL - 0.02), q['e'])))
        if at.z < 0.02:
            at = V((at.x, at.y, 0.02))
        grow = math.sin(math.pi * life) ** 0.7 * burn
        ln, wd = q['ln'] * grow, q['wd'] * min(1.0, 0.35 + 0.65 * grow) * (grow > 0.02)
        at = at + up * 0.16 * life * burn + wind * 0.5 * life
        P3 = []
        for j in range(TONGUE + 1):
            h = j / TONGUE
            P3.append(at + up * ln * h + wind * (ln * 2.2 * h ** 1.4) + V((math.cos(q['a']), math.sin(q['a']), 0)) * q['sw'] * math.sin(h * 6.5 - q['n'] * w + q['a']) * h * (0.4 + ln * 2.4))
        for j in range(TONGUE + 1):
            t = P3[min(j + 1, TONGUE)] - P3[max(0, j - 1)]
            sd = t.cross(CAM)
            sd = sd.normalized() if sd.length > 1e-7 else V((0, 1, 0))
            h = j / TONGUE
            r = wd * (0.3 + 0.7 * math.sin(math.pi * min(1.0, h * 0.9 + 0.12))) * (1 - h) ** 0.45
            out += [P3[j] + sd * r * (k - 2) / 2 for k in range(5)]
    tip, sc = S @ V((BL - 0.05, 0, 0)), p.get('scar', 0.0)
    for j, (dy, f) in enumerate(B.scar):
        h = j / SCAR
        r = 0.034 * f * (1 - h) ** 0.6 * sc
        out += [V((tip.x + 0.03 - 0.95 * h * sc, tip.y + dy * min(1.0, h * 6) + r * (k - 2) / 2, 0.012)) for k in range(5)]
    mid = (S @ V((BL * 0.5, 0, 0))).z
    low = max(0.0, min(1.0, 2.2 - mid * 2.4))
    low = low if low > 0.4 and 'blade' not in p else 0.0            # 칼을 높이 들면 그림자는 사라진다
    d = S.to_3x3() @ V((1, 0, 0))
    sd = V((-d.y, d.x, 0))
    sd = sd.normalized() if sd.length > 0.05 else V((0, 1, 0))
    for j in range(SCAR + 1):
        x = 0.05 + (BL - 0.06) * j / SCAR
        q = S @ V((x, 0, 0))
        r = max(half(x) * 0.8, 0.015) * low
        c = V((q.x, q.y, 0.006)) if low > 0.02 else V((0, 0, 0.006))
        out += [c + sd * r * (k - 2) / 2 for k in range(5)]
    me = B.wispo.data
    me.vertices.foreach_set('co', np.array([tuple(v) for v in out], np.float32).ravel())
    me.update()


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
        mu.inputs[1].default_value = P['rim'] * (0.12 if m.name.startswith(('cape', 'robe', 'mantle')) else 1)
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
                vs.append(((0.1 + (0.17 - 0.03 * lay) * h + fold) * math.cos(g) - 0.01, (0.13 + (0.25 - 0.05 * lay) * h + fold) * math.sin(g), nz + 0.075 + 0.015 * lay - 0.03 * r0 - (0.1 - 0.03 * lay) * h ** 1.6 * (0.55 + 0.45 * abs(math.cos(g)))))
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


def claw(B, s, col, mat, q):
    """힘을 뺀 쇠장갑: 손가락은 새끼 쪽으로 갈수록 더 말리고 끝은 갈퀴처럼 뾰족하다"""
    w, t = B.rest['hand' + s]
    y, n = (1 if s == 'L' else -1), 'hand' + s
    d = (t - w).normalized()
    sd = d.cross(V((1, 0, 0))).normalized() * y
    fw = sd.cross(d) * y
    B.col = col
    B.cone(n, w - d * 0.03 * q, w + d * 0.035 * q, 0.026 * q, 0.036 * q, k=0.02)
    B.ell(n, w + d * 0.06 * q, (0.042 * q, 0.024 * q, 0.045 * q), k=0.02)
    B.ell(n, w + d * 0.055 * q - sd * 0.018 * q, (0.039 * q, 0.015 * q, 0.044 * q), k=0.005, col=mul(col, 1.5))
    for i in range(4):
        f = 1 - i * 2 / 3
        p = w + d * 0.095 * q + fw * f * 0.033 * q
        P, a = [p], math.radians(10 + 7 * i)
        for L, turn in ((0.045, 24), (0.036, 30), (0.05, 0)):
            p = p + (d * math.cos(a) + sd * math.sin(a) + fw * f * 0.1).normalized() * L * q * (1.04 - 0.1 * abs(f - 0.33))
            P.append(p)
            a += math.radians(turn + 3 * i)
        B.path(n, P, [0.0165 * q, 0.0155 * q, 0.0125 * q, 0.0025 * q], k=0.004, col=mul(col, 1.0 + 0.25 * (i % 2)))
    a = w + d * 0.028 * q + fw * 0.034 * q + sd * 0.01 * q
    b = a + (fw * 0.55 + d * 0.8 + sd * 0.25).normalized() * 0.05 * q
    B.path(n, [a, b, b + (d + fw * 0.05 + sd * 0.35).normalized() * 0.055 * q], [0.018 * q, 0.015 * q, 0.0025 * q], k=0.006)
    B.build('hand' + s, cell=0.0078, mat=mat, ao=(0.012, 0.9), ridge=(0.012, 1.6))


# ───────────── 몸 ─────────────
def knight(P):
    B = K.Body(knight_rest())
    J = B.rest
    iron, steel, vio = P['iron'], P['steel'], P['violet']
    cast = glow(K.flesh_mat('castiron', noise=9, mix=0.45, bump=0.3, rough=0.44, spec=0.5))         # 거칠게 두드린 검은 쇠
    pl = glow(K.flesh_mat('plates', noise=12, mix=0.45, bump=0.26, rough=0.42, spec=0.5))
    rock = glow(K.flesh_mat('shards', noise=10, mix=0.35, bump=0.35, rough=0.3, spec=0.7))
    cloth = glow(P_.cloth_mat('robecloth'))
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    H = nz - cz
    # ── 가슴: 왼 어깨에서 오른 허리까지 쩍 갈라져 네 조각 난 흉갑. 속은 비었고 균열만 타고 있다
    top, bot = nz + 0.0, cz - 0.035

    def bust(u, v, off=0.0):
        g_ = u * 1.85
        w = math.sin(math.pi * min(1.0, 0.25 + v * 0.95)) ** 0.6
        k = 0.034 * max(0.0, 1 - abs(u) * 2.6) + 0.016 * math.exp(-((abs(u) - 0.42) / 0.2) ** 2) * math.sin(math.pi * min(1, v * 1.5))
        rx, ry = 0.142 + 0.05 * w + k + off, 0.19 + 0.085 * w - 0.03 * v + off
        zt = top - 0.075 * math.exp(-(u / 0.3) ** 2) + 0.02 * abs(u)
        zb = bot - 0.05 * max(0.0, 1 - abs(u) * 3) + 0.05 * abs(u)
        return V((0.005 + rx * math.cos(g_), ry * math.sin(g_), zt * (1 - v) + zb * v))

    cut = lambda v: 0.5 - 0.95 * v + 0.34 * zig(v * 1.5, 4)  # noqa: E731
    ca, cb = (lambda u: 0.52 + 0.3 * u + 0.3 * zig(u, 6)), (lambda u: 0.36 + 0.35 * u + 0.3 * zig(u, 9))
    gap = lambda v: 0.036 + 0.03 * (1 - v)  # noqa: E731
    mains = [[bust(cut(i / 14), i / 14) for i in range(15)], [bust(-1 + (cut(0.5) + 1) * i / 6, ca(-1 + (cut(0.5) + 1) * i / 6)) for i in range(2, 7)], [bust(cut(0.45) + 0.8 * i / 6, cb(cut(0.45) + 0.8 * i / 6)) for i in range(5)]]
    for i, (lo, hi, v0, v1, off) in enumerate((
            (lambda v: -1, lambda v: cut(v) - gap(v), lambda u: 0, lambda u: ca(u) - 0.02, 0.0), (lambda v: -1, lambda v: cut(v) - gap(v), lambda u: ca(u) + 0.03, lambda u: 1, 0.006),
            (lambda v: cut(v) + gap(v), lambda v: 1, lambda u: 0, lambda u: cb(u) - 0.02, 0.016), (lambda v: cut(v) + gap(v), lambda v: 1, lambda u: cb(u) + 0.03, lambda u: 1, 0.004))):
        def f(p, q, lo=lo, hi=hi, v0=v0, v1=v1, off=off):
            um = -0.4 if i < 2 else 0.4
            for _ in range(3):
                v = v0(um) + (v1(um) - v0(um)) * q
                um = lo(v) + (hi(v) - lo(v)) * (p + 1) / 2
            return bust(um, v, off)
        plate(B, 'chest', f, 34, 22, mul(iron, 1.5), steel, pl, seed=170 + i, chip=0.05, th=0.022, edge=0.11, lines=mains, glowc=vio)
    n, m, vs, cs = 26, 40, [], []
    for j in range(n + 1):
        for i in range(m + 1):
            u, v = (i / m * 2 - 1) * 0.92, 0.04 + 0.92 * j / n
            vs.append(bust(u, v, -0.034))
            q = 0.5 + 0.5 * noise(vs[-1], 16, 2)
            cs.append(np.array(P['crack']) * (0.7 + 0.5 * q) + np.array(P['core']) * 0.9 * max(0.0, 1 - abs(u - cut(v)) / 0.09))
    with B.rigid('chest'):
        o = NM.mesh('heart', vs, [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(n) for i in range(m)], P_.flames('glowheart', 1.0))
        paint(o, np.array([tuple(p) for p in vs], np.float32), np.clip(np.array(cs, np.float32), 0, 1))
    B.col = iron
    B.ell('chest', (-0.05, 0, cz + H * 0.5), (0.1, 0.21, H * 0.62), k=0.03)
    B.cone('chest', (-0.03, -0.24, nz - 0.08), (-0.03, 0.24, nz - 0.08), 0.085, 0.085, k=0.05)
    B.cone('belly', (0.0, 0, bz), (0.0, 0, cz + 0.02), 0.122, 0.135, k=0.03, col=mul(iron, 0.7))
    B.void = [B.build('cuirass', cell=0.013, mat=cast, ao=(0.026, 1.0), ridge=(0.02, 2.0))]
    # ── 배: 이 빠진 겹판
    for i in range(3):
        z0 = cz + 0.03 - i * 0.07
        f = lambda u, v, z0=z0, i=i: V((0.012 + (0.165 - 0.008 * i + 0.02 * v + 0.022 * max(0.0, 1 - abs(u) * 4)) * math.cos(u * 1.9), (0.2 - 0.01 * i + 0.02 * v) * math.sin(u * 1.9), z0 - 0.095 * v - 0.045 * v * math.exp(-(u * 1.9 / 0.45) ** 2)))  # noqa: E731
        plate(B, 'belly' if i < 2 else 'pelvis', f, 44, 7, mul(iron, 1.3), steel, pl, seed=i, chip=0.3)
    # ── 목 가리개: 턱을 묻는 높은 깃
    f = lambda u, v: V((0.0 + (0.13 + 0.04 * (1 - v)) * math.cos(u * 2.6 + math.pi), (0.15 + 0.045 * (1 - v)) * math.sin(u * 2.6 + math.pi), nz - 0.04 + (0.2 - 0.1 * abs(u) ** 1.5) * (1 - v)))  # noqa: E731
    plate(B, 'chest', lambda u, v: f(u, 1 - v), 40, 8, mul(iron, 1.2), steel, pl, seed=9, chip=0.3)
    # ── 어깨: 부러진 칼날을 쌓아 올린 듯한 견갑. 왼쪽은 산산이 부서져 떠다닌다
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        big = 1.28 if s == 'R' else 1.14
        B.cone('uarm' + s, a, b, 0.085, 0.07, k=0.02, col=mul(iron, 0.8))
        B.build('rerebrace' + s, cell=0.013, mat=pl, ao=(0.022, 1.0), ridge=(0.02, 1.8))
        dn, ow = (b - a).normalized(), V((0.3, 0.9 * y, 0.1))
        ow = (ow - dn * ow.dot(dn)).normalized()
        sw = dn.cross(ow)
        for i in range(2):
            f = lambda u, v, i=i, a=a, b=b, dn=dn, ow=ow, sw=sw: a.lerp(b, 0.36 + 0.24 * i + 0.34 * v) + (ow * math.cos(u * 2.2) + sw * math.sin(u * 2.2)) * (0.098 - 0.006 * i + 0.012 * v + 0.012 * max(0.0, 1 - abs(u) * 4)) + dn * 0.05 * (1 - abs(u)) * v  # noqa: E731
            plate(B, 'uarm' + s, f, 18, 7, mul(iron, 1.4), steel, pl, seed=50 + i + (3 if y > 0 else 0), chip=0.12)
        for i in range(4):
            p0, p1 = ((-60, 14), (-12, 44), (20, 74), (52, 104))[i]
            q = (1.26, 1.15, 1.03, 0.9)[i] * big

            def f(u, v, p0=p0, p1=p1, q=q, i=i, a=a, y=y):
                g_ = u * (1.15, 1.3, 1.3, 1.2)[i]
                pk = max(0.0, 1 - abs(u) * 1.5)
                h = math.radians(p0 + (p1 - p0 + 20 * pk) * v)
                r = q * (1 + (0.1 + 0.16 * pk) * v ** 2 + 0.06 * max(0.0, 1 - abs(u) * 3.5))
                return a + V(((0.15 if i == 0 else 0.165) * r * math.sin(g_), (0.0 + 0.175 * r * math.cos(g_) * math.sin(h)) * y, 0.005 + 0.145 * r * math.cos(g_ * 0.8) * math.cos(h)))
            ln = ([f(-0.5, 0.1), f(-0.2, 0.4), f(-0.28, 0.62), f(0.05, 0.98)],) if s == 'L' and i == 0 else ()
            plate(B, 'pd' + s, f, 36, 12, mul(iron, 1.5 - 0.12 * i), steel, pl, seed=20 + i + (5 if y > 0 else 0), th=0.02, chip=0.1 if y < 0 else 0.36, edge=0.13, lines=ln, glowc=vio)
        with B.rigid('pd' + s):
            W_ = [(0.09, 0.04, 0.11, 0.3, 0.55, 1.0, 0.27, 0.075), (0.0, 0.06, 0.13, -0.05, 0.6, 1.0, 0.44, 0.1), (-0.1, 0.06, 0.1, -0.5, 0.65, 1.0, 0.34, 0.085), (0.02, 0.17, 0.05, 0.0, 1.0, 0.5, 0.27, 0.075)]
            for i, (px, py, pz_, dx, dy, dz, ln, wd) in enumerate(W_):
                dd = V((dx, dy * y, dz)).normalized()
                fin(a + V((px * big, py * y * big, pz_ * big)), dd, dd.cross(CAM) * y, ln * big, wd, 0.026, rock, P, bend=-0.28, seed=30 + i + (9 if y > 0 else 0), cut=(0.45 if y > 0 and i == 1 else 1.0))
        # ── 팔뚝: 손목으로 벌어지는 큰 쇠장갑과 팔꿈치 칼날
        a, b = J['farm' + s]
        d = (b - a).normalized()
        B.ell('farm' + s, a, (0.08, 0.078, 0.078), k=0.012, col=mul(iron, 1.1))
        B.cone('farm' + s, a, b, 0.07, 0.056, k=0.014)
        B.cone('farm' + s, a.lerp(b, 0.3), b - d * 0.02, 0.066, 0.085, k=0.012, col=mul(iron, 1.15))
        B.build('vambrace' + s, cell=0.011, mat=pl, ao=(0.02, 1.0), ridge=(0.018, 2.2))
        od = V((-0.35, 0.9 * y, 0.05))
        od = (od - d * od.dot(d)).normalized()
        sd = d.cross(od)
        for i in range(2):
            f = lambda u, v, i=i, a=a, b=b, d=d, od=od, sd=sd: a.lerp(b, (0.08, 0.42)[i] + (0.44, 0.54)[i] * v) + (od * math.cos(u * 2.0) + sd * math.sin(u * 2.0)) * (0.086 + 0.004 * i + 0.022 * v + 0.014 * max(0.0, 1 - abs(u) * 4)) + d * (0.06 * (1 - abs(u)) * v)  # noqa: E731
            plate(B, 'farm' + s, f, 20, 8, mul(iron, 1.45), steel, pl, seed=60 + i + (3 if y > 0 else 0), chip=0.25)
        with B.rigid('farm' + s):
            fin(a + od * 0.05, od * 0.8 - d * 0.75, d, 0.24, 0.055, 0.028, rock, P, bend=-0.15, seed=71)
            fin(a.lerp(b, 0.45) + od * 0.08, od * 0.7 - d * 0.75, d, 0.15, 0.04, 0.022, rock, P, bend=-0.1, seed=72)
        # ── 다리: 무거운 정강이받이
        a, b = J['thigh' + s]
        c = J['shin' + s][1]
        B.cone('thigh' + s, a, b, 0.115, 0.085, k=0.02, col=mul(iron, 0.7))
        B.ell('shin' + s, b + V((0.03, 0, 0)), (0.085, 0.085, 0.095), k=0.01, col=mul(iron, 1.3))
        B.cone('shin' + s, b, c, 0.085, 0.066, k=0.015)
        B.ell('shin' + s, b.lerp(c, 0.34) + V((-0.03, 0, 0)), (0.075, 0.085, 0.16), k=0.02)
        B.cone('shin' + s, b + V((0.08, 0, -0.03)), c + V((0.06, 0, 0.03)), 0.022, 0.018, k=0.014, col=mul(steel, 0.45))
        B.cone('shin' + s, c.lerp(b, 0.24), c, 0.07, 0.094, k=0.012, col=mul(iron, 1.15))
        t = J['foot' + s][1]
        B.cone('foot' + s, V((c.x - 0.06, c.y, 0.045)), V((c.x + 0.05, c.y, 0.05)), 0.05, 0.062, k=0.02)
        B.cone('foot' + s, c + V((0.02, 0, -0.02)), V((t.x + 0.03, t.y, 0.036)), 0.062, 0.038, k=0.02, col=mul(iron, 1.15))
        B.cone('foot' + s, V((t.x + 0.02, t.y, 0.034)), V((t.x + 0.14, t.y, 0.03)), 0.038, 0.006, k=0.01, col=mul(iron, 1.5))
        B.build('greave' + s, cell=0.0125, mat=cast, ao=(0.024, 1.0), ridge=(0.02, 2.4))
        with B.rigid('shin' + s):
            fin(b + V((0.09, 0, 0.02)), (0.55, 0.1 * y, 1), (0, 1, 0), 0.24, 0.07, 0.03, rock, P, bend=0.0, seed=80)
            for q in (1, -1):
                fin(b + V((0.06, 0.06 * q, 0.0)), (0.25, q, 0.45), (0, 0, -1), 0.13, 0.045, 0.024, rock, P, seed=82 + q)
    # ── 허리에서 바닥까지 퍼지는 찢어진 자락
    robe(B, P, bz, cloth)
    for j in (2, 1, 0):
        for y in (1, -1):
            for i, g0 in enumerate((0.7, 1.45, 2.2)):
                def f(u, v, g0=g0, j=j, y=y):
                    g_ = (g0 + u * (0.4 - 0.12 * v)) * y
                    k = 0.075 * (j + v)
                    r_ = k * 1.1 + 0.04 * v * v + 0.024 * max(0.0, 1 - abs(u) * 2.2)
                    return V((0.012 + (0.17 + r_) * math.cos(g_), (0.205 + r_) * math.sin(g_), bz + 0.0 - 0.125 * j - (0.13 + 0.12 * (1 - abs(u))) * v))
                plate(B, ('ts' + ('L' if y > 0 else 'R')) if i < 2 else 'pelvis', f, 16, 9, mul(iron, (1.5, 1.25, 1.0)[j]), steel, pl, seed=100 + j * 7 + i + (3 if y > 0 else 0), chip=0.08, th=0.018, edge=0.15)
    B.col = iron
    for i in range(24):
        a0, a1 = i / 24 * W2, (i + 1) / 24 * W2
        B.cone('pelvis', (0.012 + 0.155 * math.cos(a0), 0.19 * math.sin(a0), bz + 0.0), (0.012 + 0.155 * math.cos(a1), 0.19 * math.sin(a1), bz + 0.0), 0.03, 0.03, k=0.008, col=mul(iron, 1.4))
    B.build('belt', cell=0.012, mat=cast, ao=(0.018, 1.0), ridge=(0.018, 2.0))
    with B.rigid('pelvis'):
        fin((0.185, 0, bz + 0.05), (0.1, 0, -1), (0, 1, 0), 0.32, 0.085, 0.035, rock, P, seed=90)
        for y in (1, -1):
            fin((0.18, 0.03 * y, bz + 0.0), (0.15, 0.9 * y, 0.42), (0, 0, -1), 0.17, 0.045, 0.024, rock, P, bend=-0.2, seed=91 + y)
    loin(B, P, bz, cloth)
    # ── 손
    g = K.fist(B, 'R', mul(iron, 1.5), pl, size=1.75, cell=0.009)
    B.grip = g
    K.fist(B, 'L', mul(iron, 1.5), pl, size=1.75, cell=0.009)
    i0, i1 = B.names.index('handL'), B.names.index('gripL')
    W = B.skins[-1][2]
    W[:, i1] += W[:, i0]
    W[:, i0] = 0
    claw(B, 'L', mul(iron, 1.5), pl, 1.75)
    # ── 대검
    with B.rigid('sword'):
        before = set(bpy.context.scene.objects)
        hilt(P, rock)
        bpy.context.view_layer.update()
        for o in set(bpy.context.scene.objects) - before:
            o.matrix_world = Matrix.Translation(g) @ o.matrix_world
    with B.rigid('edge'):
        B.blade = blade(P, glow(K.flesh_mat('bladesteel', noise=13, mix=0.45, bump=0.45, rough=0.36, spec=0.6)))
    cape(B, P)
    mantle(B, P, nz)
    wisps(B, P)
    helm(B, P, hz, cast, pl, rock)
    # ── 떠다니는 조각: 부서진 왼 어깨에서 등 뒤로 흩어져 올라간다
    rnd = random.Random(5)
    B.drift = []
    sL = J['uarmL'][0]
    for i in range(NS):
        k = i / (NS - 1)
        r_ = 0.26 + 0.6 * k
        a = -0.35 + 1.05 * rnd.random()
        pos = sL + V((-0.1 - 0.34 * k * rnd.uniform(0.5, 1.2), r_ * math.cos(a) * 0.95, 0.1 + r_ * math.sin(a) * 0.95))
        L = (0.2 - 0.12 * k) * rnd.uniform(0.75, 1.35)
        B.drift.append((pos, rnd.uniform(0, W2), rnd.choice((1, 1, 2)), rnd.uniform(5, 14)))
        with B.rigid(f'fs{i}'):
            shard((0, 0, -L * 0.4), (rnd.uniform(-0.5, 0.2), rnd.uniform(0.1, 0.9), rnd.uniform(0.3, 1)), (rnd.uniform(-1, 1), 0.4, rnd.uniform(-1, 1)), L, L * rnd.uniform(0.24, 0.36), L * 0.16, rock, P, 200 + i, hot=0.35)
    rim(P)
    return B


def robe(B, P, bz, mat):
    """찢어진 검은 자락: 앞 가운데만 트여 있고 바닥으로 갈수록 넓게 퍼진다. 끝단은 보랏빛으로 탄다"""
    n, m = 44, 200
    rnd = np.random.default_rng(31)
    base, low, vio = np.array(K.rgb(P['robe'])), np.array(K.rgb(P['dust'])), np.array(P['violet'])
    for lay in range(2):
        kn = 41
        jag = np.interp(np.linspace(0, 1, m + 1), np.linspace(0, 1, kn), rnd.uniform(0.1, 0.4, kn) * np.where((np.arange(kn) + lay) % 2, 0.1, 1.0))
        jag = np.clip(jag + rnd.uniform(-0.012, 0.012, m + 1), 0, 0.6) + (0.16 if lay else 0)
        vs, cs, gs, fs = [], [], [], []
        W = np.zeros(((n + 1) * (m + 1), len(B.names)), np.float32)
        I = B.names.index
        g0 = 0.3 if lay == 0 else 0.5
        for j in range(n + 1):
            for i in range(m + 1):
                h = j / n * (1 - jag[i] * min(1.0, j / n / 0.35))
                g = g0 + (W2 - 2 * g0) * i / m
                fold = math.sin(g * 17 + 0.8 * math.sin(h * 4) + lay * 2) * (0.01 + 0.07 * h) + math.sin(g * 37 + h * 3) * 0.01 * h
                rx, ry = 0.15 + 0.36 * h ** 1.2 + 0.03 * lay + fold, 0.185 + 0.42 * h ** 1.15 + 0.03 * lay + fold
                x, y, z = 0.0 - 0.05 * h + rx * math.cos(g), ry * math.sin(g), bz + 0.01 - (bz - 0.0) * h
                vs.append((x, y, max(0.012, z)))
                sh = max(0.25, 0.75 + 8 * fold)
                cs.append((base * (1 - 0.6 * h) + low * 0.6 * h) * sh * (0.85 + 0.25 * math.sin(g * 90 + h * 9)) * (1.25 if lay else 1))
                q = max(0.0, 1 - (1 - j / n) / 0.13)
                gs.append(vio * 0.5 * q ** 2.6 * (0.5 + 0.5 * math.sin(g * 23 + 1)))
                r = j * (m + 1) + i
                leg = max(0.0, min(1.0, (h - 0.08) / 0.8)) * 0.8
                s = 1 / (1 + math.exp(-y / 0.05))
                lw = max(0.0, min(1.0, (h - 0.4) / 0.5)) * 0.65
                W[r, I('pelvis')] = 1 - leg
                for k, side in ((s, 'L'), (1 - s, 'R')):
                    W[r, I('thigh' + side)] = leg * k * (1 - lw)
                    W[r, I('shin' + side)] = leg * k * lw
        for j in range(n):
            for i in range(m):
                q = j * (m + 1) + i
                fs.append((q, q + 1, q + m + 2, q + m + 1))
        o = NM.mesh('robe', vs, fs, mat)
        va = np.array(vs, np.float32)
        lit(o, va, np.clip(np.array(cs), 0, 1), np.array(gs))
        B.skins.append([o, va, W])


def loin(B, P, bz, mat):
    """앞에 늘어진 길고 찢어진 천"""
    n, m = 40, 24
    base, low, vio = np.array(K.rgb(P['loin'])), np.array(K.rgb(P['dust'])), np.array(P['violet'])
    rnd = np.random.default_rng(3)
    jag = np.interp(np.arange(m + 1), np.linspace(0, m, 12), rnd.uniform(0, 0.42, 12) * np.where(np.arange(12) % 2, 0.2, 1))
    vs, cs, gs, fs = [], [], [], []
    W = np.zeros(((n + 1) * (m + 1), len(B.names)), np.float32)
    ids = [B.names.index(k) for k in ('pelvis', 'ap0', 'ap1')]
    for j in range(n + 1):
        for i in range(m + 1):
            h = j / n * (1 - jag[i])
            u = i / m * 2 - 1
            fold = 0.02 * math.sin(u * 8 + h * 2) * (0.3 + h)
            vs.append((0.19 + 0.1 * h - 0.05 * u * u + fold, u * (0.1 + 0.05 * h) + 0.02 * math.sin(h * 5), bz - 1.02 * h))
            cs.append((base * (1 - 0.6 * h) + low * 0.6 * h) * (1.0 + 18 * fold) * (0.85 + 0.25 * math.sin(u * 60 + h * 7)))
            gs.append(vio * 0.5 * max(0.0, 1 - (1 - j / n) / 0.12) ** 2.4)
            r = j * (m + 1) + i
            q = h * 2.4
            k = [max(0, 1 - q * 2.5), 0, max(0.0, min(1.0, q - 0.8))]
            k[1] = 1 - k[0] - k[2]
            for a, b in zip(ids, k):
                W[r, a] = b
    fs = [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(n) for i in range(m)]
    o = NM.mesh('loin', vs, fs, mat)
    va = np.array(vs, np.float32)
    lit(o, va, np.clip(np.array(cs), 0, 1), np.array(gs))
    B.skins.append([o, va, W])


def helm(B, P, hz, cast, pl, rock):
    """얼굴 자리가 텅 빈 투구: 캄캄한 속에서 두 눈만 탄다. 초승달처럼 굽은 큰 뿔은 한쪽이 부러졌다"""
    iron, steel, vio = P['iron'], P['steel'], P['violet']
    q = 1.12
    c = lambda x, y, z: V((0.045 + x * q, y * q, hz + 0.1 + z * q))  # noqa: E731
    B.col = mul(iron, 1.35)
    B.ell('head', c(-0.015, 0, 0.03), (0.142 * q, 0.118 * q, 0.15 * q), k=0.02)
    B.cone('head', c(-0.1, 0, 0.13), c(0.1, 0, 0.085), 0.018, 0.022, k=0.03, col=mul(iron, 1.7))       # 정수리 능선
    for y in (1, -1):
        B.cone('head', c(0.05, 0.075 * y, 0.0), c(0.095, 0.03 * y, -0.15), 0.05, 0.026, k=0.014)     # 볼판: 앞으로 모여 턱 밑에서 뾰족하게 만난다
        B.cone('head', c(0.095, 0.03 * y, -0.15), c(0.1, 0.012 * y, -0.215), 0.026, 0.006, k=0.012)
        B.cone('head', c(0.12, 0.028 * y, -0.045), c(0.06, 0.1 * y, -0.02), 0.022, 0.018, k=0.008, col=mul(iron, 1.7))     # 광대 능선
        B.cone('head', c(0.13, 0.01 * y, 0.03), c(0.05, 0.1 * y, 0.075), 0.03, 0.026, k=0.01, col=mul(iron, 1.7))    # 찌푸린 눈썹
        B.cone('head', c(-0.02, 0.09 * y, -0.02), c(0.0, 0.06 * y, -0.14), 0.04, 0.034, k=0.02)
    B.cone('head', c(0.128, 0, 0.07), c(0.142, 0, -0.045), 0.018, 0.013, k=0.01, col=mul(iron, 1.8))   # 코가리개
    for y in (1, -1):        # 얼굴 자리: 눈에서 턱까지 파인 어둠
        B.cone('head', c(0.15, 0.034 * y, -0.004), c(0.1, 0.085 * y, 0.028), 0.023, 0.017, k=0.006, op='-')
        B.cone('head', c(0.09, 0.03 * y, -0.004), c(0.05, 0.06 * y, 0.02), 0.03, 0.02, k=0.006, op='-')
        B.cone('head', c(0.17, 0.012 * y, -0.05), c(0.13, 0.008 * y, -0.17), 0.014, 0.006, k=0.005, op='-')
        B.cone('head', c(0.12, 0.012 * y, -0.05), c(0.09, 0.008 * y, -0.17), 0.014, 0.006, k=0.006, op='-')
    B.ell('head', c(0.03, 0, -0.03), (0.075 * q, 0.07 * q, 0.1 * q), k=0.006, op='-')
    B.ell('head', c(0.03, 0, -0.03), (0.088 * q, 0.082 * q, 0.115 * q), k=0.008, op='paint', col=(0.002, 0.001, 0.003))
    B.build('helm', cell=0.0068, mat=cast, ao=(0.014, 1.1), ridge=(0.013, 2.8), blend=0.01)
    eye = C.emission('eyeknight', P['eye'], 1.45)
    with B.rigid('head'):
        for y in (1, -1):    # 위로 찢어져 올라간 눈
            C.chain([c(0.118, 0.02 * y, -0.012), c(0.112, 0.046 * y, 0.004), c(0.085, 0.084 * y, 0.036)], [0.005, 0.0135, 0.003], eye, joints=False)
        for i, (x, ln) in enumerate(((0.06, 0.15), (-0.03, 0.19), (-0.11, 0.16))):       # 정수리에서 뒤로 눕는 칼날 볏
            fin(c(x, 0, 0.14 - 0.02 * i), (-0.85, 0, 0.75), (1, 0, 0.8), ln, 0.045, 0.014, rock, P, bend=-0.1, seed=140 + i)
        for y in (1, -1):
            fin(c(0.0, 0.1 * y, -0.05), (-0.75, 0.75 * y, 0.15), (0, 0, -1), 0.13, 0.045, 0.016, rock, P, bend=0.2, seed=145 + y)
    B.col = mul(iron, 1.9)
    hp = lambda y: [c(-0.005, 0.085 * y, 0.075), c(-0.02, 0.17 * y, 0.105), c(-0.05, 0.245 * y, 0.18), c(-0.075, 0.275 * y, 0.285), c(-0.07, 0.25 * y, 0.4), c(-0.03, 0.18 * y, 0.5)]  # noqa: E731
    hr = [0.05, 0.05, 0.045, 0.036, 0.022, 0.002]
    B.path('head', hp(-1), hr, k=0.012)
    B.path('head', hp(1)[:4], hr[:3] + [0.034], k=0.012)
    for y in (1, -1):        # 뿔의 마디
        for i in range(3):
            a, b = hp(y)[i], hp(y)[i + 1]
            for k in (0.25, 0.7):
                p, d = a.lerp(b, k), (b - a).normalized()
                r = (hr[i] + (hr[i + 1] - hr[i]) * k) * 1.1
                B.cone('head', p - d * 0.006, p + d * 0.006, r, r, k=0.01)
    o = B.build('horns', cell=0.0085, mat=glow(K.flesh_mat('hornskin', noise=14, mix=0.5, bump=0.5, rough=0.4, spec=0.5)), ao=(0.014, 0.8), ridge=(0.012, 2.4))
    e = hp(1)[3]
    g = B.last['verts']
    at = o.data.color_attributes.new('Glow', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', np.concatenate([np.array(vio)[None] * (1.2 * np.exp(-(np.linalg.norm(g - np.array(e, np.float32), axis=1) / 0.03) ** 2))[:, None], np.ones((len(g), 1))], 1).astype(np.float32).ravel())
    with B.rigid('head'):    # 부러진 끝은 제자리에 떠 있다
        a, b = hp(1)[3], hp(1)[5]
        d = (b - a).normalized()
        fin(a + d * 0.055 + V((0, 0.012, 0.0)), d, (0, -1, 0.2), 0.24, 0.032, 0.03, rock, P, bend=0.25, seed=150, hot=0.8)


# ───────────── 자세 ─────────────
FT = {'L': (0.14, 0.21, 0.09), 'R': (-0.1, -0.23, 0.09)}
F1 = {'L': (0.3, 0.2, 0.09), 'R': (-0.24, -0.24, 0.09)}
F2 = {'L': (0.48, 0.19, 0.09), 'R': (-0.36, -0.23, 0.09)}
KN = {'L': (0.26, 0.22, 0.09), 'R': (-0.32, -0.19, 0.105)}
# fkL·fkR = 늘어뜨린 팔 (얼마나, 앞뒤 흔들림, 옆으로 벌어짐, 팔꿈치 굽힘): 어깨에 매달린 추처럼 움직여서 자연스럽다. 손 자리를 따로 정한 자세에서는 끈다
Q0 = dict(root=(-0.03, 0, -0.06), pelvis=(1, 8, 0), belly=(1, 0, 1), chest=(2, 2, 4), neck=(4, 0, 0), head=(-15, -14, -4), jaw=0, L=(0.1, 0.45, 0.76), R=(0.07, -0.5, 0.7), eL=(-1, 0.3, 0.0), eR=(-1, -0.35, 0.0), fkL=(1, 3, 13, 24), fkR=(1, -2, 13, 9), burst=0.0,
          wL=(-6, 0, 0), aim=(0.5, -1, -0.4), edge=(0.55, 0.25, -0.8), two=0.0, drag=1.0, wind=(-0.1, -0.05, 0), burn=1.0, slide=-0.17, feet=FT, toes=(0, 0), cape=(13, 24, 0), sway=4.5)
# cape = (뒤로 들림, 옆으로 퍼짐, 바닥에 끌림)


def free(p):
    """손 자리를 정한 팔은 늘어뜨리지 않는다"""
    return {**p, **{'fk' + s: (0 if p[s] != Q0[s] else p['fk' + s][0], *p['fk' + s][1:]) for s in 'LR'}}


def loose(ks):
    """칼을 들어 올린 자세는 땅에 끌지 않는다"""
    return [(t, free(p if p['aim'] == Q0['aim'] else {**p, 'drag': 0.0, 'burn': max(1.0, p['burn']) if p['burn'] > 0.5 else p['burn']})) for t, p in ks]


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
       (0.6, {**UP, 'root': (0.16, 0, -0.32), 'pelvis': (14, -4, 0), 'belly': (15, -4, 0), 'chest': (17, -5, 0), 'neck': (0, 0, 0), 'head': (-38, 8, 0), 'R': (0.66, -0.12, 0.66), 'eR': (0, -1, 0.5), 'aim': (0.92, 0.02, -0.42), 'edge': (-0.42, 0, -0.92), 'feet': F2, 'cape': (46, 18, 10)}),
       (0.78, {**UP, 'root': (0.16, 0, -0.32), 'pelvis': (13, -4, 0), 'belly': (14, -4, 0), 'chest': (16, -5, 0), 'neck': (0, 0, 0), 'head': (-36, 8, 0), 'R': (0.66, -0.12, 0.65), 'eR': (0, -1, 0.5), 'aim': (0.92, 0.02, -0.42), 'edge': (-0.42, 0, -0.92), 'feet': F2, 'cape': (22, 10, 22)}),
       (0.9, {**UP, 'root': (0.06, 0, -0.16), 'pelvis': (7, 0, 0), 'belly': (8, 0, 0), 'chest': (10, 0, 0), 'head': (-18, -2, 0), 'R': (0.44, -0.42, 1.1), 'aim': (0.65, -0.35, -0.75), 'edge': (0.0, 0.7, -0.6), 'two': 0.2, 'cape': (16, 16, 4)}),
       (1, Q0)]
A1_, A2_ = loose(A1_), loose(A2_)
# 왼손으로 허공을 움켜쥐고 찢는다
S1_ = [(0, Q0),
       (0.36, {**Q0, 'root': (-0.06, 0, -0.04), 'pelvis': (-2, 10, 0), 'belly': (-3, 10, 0), 'chest': (-7, 24, 0), 'head': (-4, -40, 0), 'L': (-0.02, 0.6, 1.68), 'eL': (-0.6, 1, -0.2), 'wL': (-46, 0, 0), 'cape': (6, 8, 0)}),
       (0.6, {**Q0, 'root': (0.08, 0, -0.12), 'pelvis': (6, -10, 0), 'belly': (7, -8, 0), 'chest': (9, -18, 0), 'neck': (0, 0, 0), 'head': (-24, 30, 0), 'L': (0.8, 0.16, 1.28), 'eL': (0, 1, -0.3), 'wL': (-62, 0, 0), 'feet': F1, 'cape': (34, 14, 0)}),
       (0.95, {**Q0, 'root': (0.07, 0, -0.11), 'pelvis': (5, -9, 0), 'belly': (6, -8, 0), 'chest': (8, -17, 0), 'neck': (0, 0, 0), 'head': (-22, 28, 0), 'L': (0.76, 0.2, 1.3), 'eL': (0, 1, -0.3), 'wL': (-58, 0, 0), 'feet': F1, 'cape': (16, 10, 0)}),
       (1, {**Q0, 'root': (0.03, 0, -0.08), 'chest': (7, -5, 0), 'head': (-12, 8, 0), 'L': (0.46, 0.38, 1.06), 'wL': (-34, 0, 0), 'cape': (11, 7, 0)})]
S1_ = [(t, free(p)) for t, p in S1_]
WEAK = {**Q0, 'root': (-0.02, 0, -0.33), 'pelvis': (6, 0, 0), 'belly': (7, 0, 0), 'chest': (9, 0, 0), 'neck': (6, 0, 0), 'head': (10, 4, 4), 'R': (0.5, -0.06, 0.92), 'eR': (-0.2, -1, -0.9), 'eL': (-0.2, 1, -0.9), 'aim': (0.14, 0.02, -1), 'edge': (0, 1, 0), 'two': 1.0, 'slide': -0.17, 'drag': 0.0, 'burn': 0.35,
        'feet': KN, 'toes': (0, 34), 'cape': (4, 8, 26), 'sway': 2.0}
HIGH = {**Q0, 'root': (-0.02, 0, 0.0), 'pelvis': (-2, 0, 0), 'belly': (-4, 0, 0), 'chest': (-9, -6, -4), 'head': (-2, 4, 2), 'R': (0.02, -0.5, 2.2), 'eR': (-0.2, -1, 0.1), 'L': (0.2, 0.74, 1.12), 'eL': (-0.6, 0.8, -0.2), 'wL': (-34, 0, 0), 'aim': (0.03, -0.08, 1), 'edge': (0.6, 1, 0), 'two': 0.0, 'cape': (26, 30, 0), 'sway': 8.0, 'feet': FT, 'burst': 1.0}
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

S2_ = [(t, {**p, 'burn': 1.5 if 0.2 < t < 0.95 else p['burn']}) for t, p in loose(S2_)]
# 흩어진 대검: 내리친 칼이 부서지고 밑동만 남았다. 일어서서 밑동을 치켜들고 왼손으로 조각들을 부른다 (0.4 부터 되풀이)
CALL = {**Q0, 'root': (-0.05, 0, -0.01), 'pelvis': (-2, 4, 0), 'belly': (-4, 4, 0), 'chest': (-9, 10, -2), 'neck': (0, 0, 0), 'head': (-6, -12, 0), 'R': (-0.06, -0.52, 2.06), 'eR': (-0.4, -1, 0.1), 'aim': (0.28, -0.18, 1), 'edge': (0.6, 1, 0), 'L': (0.72, 0.5, 1.5), 'eL': (0, 1, -0.5), 'wL': (-48, 0, 0), 'two': 0.0, 'drag': 0.0, 'cape': (24, 24, 0), 'sway': 7.0, 'burn': 1.5, 'feet': F1}
REACH_ = [(0, {**A2_[6][1], 'burn': 1.3}), (0.1, {**A2_[6][1], 'root': (0.14, 0, -0.34), 'burn': 1.4}),
          (0.26, {**CALL, 'root': (0.04, 0, -0.14), 'chest': (6, 2, 0), 'belly': (5, 0, 0), 'head': (-18, -4, 0), 'R': (0.3, -0.44, 1.5), 'aim': (0.7, -0.3, 0.5), 'L': (0.5, 0.42, 1.1), 'cape': (34, 18, 0)}),
          (0.4, CALL), (1, CALL)]
REACH_ = [(t, {**p, 'blade': 0.46}) for t, p in loose(REACH_)]                  # blade = 불길이 도는 칼의 길이


def lift(p):
    """짧은 다리로 적은 자세를 긴 다리에 맞춘다"""
    x, y, z = p['root']
    d = LIFT + z * (DEEP - 1)
    up = lambda h: (h[0], h[1], h[2] + d)  # noqa: E731
    return {**p, 'root': (x, y, z * DEEP), 'L': up(p['L']), 'R': up(p['R']), 'feet': {s: (f[0] * 1.25, f[1] * 1.02, f[2] + 0.034) for s, f in p['feet'].items()}}


def knight_mats(B, p, w):
    p = lift(p)
    r, sn = B.rest, math.sin
    kw = dict(root=p['root'], pelvis=p['pelvis'], belly=p['belly'], chest=p['chest'], neck=p['neck'], head=p['head'], elbows={'L': p['eL'], 'R': p['eR']}, wrist={'L': p['wL']}, feet=p['feet'], toes=p['toes'], knees={'L': (1, 0.4, 0), 'R': (1, -0.4, 0)})
    M = K.human_pose(B, hands={'L': p['L'], 'R': p['R']}, aim={'R': p['aim']}, **kw)
    for s, y in (('L', 1), ('R', -1)):      # 늘어뜨린 팔
        k, sw, out, bend = p['fk' + s]
        if k > 0.001:
            sh = M['chest'] @ r['uarm' + s][0]
            f = M['chest'].to_3x3() @ V((1, 0, 0))
            f = V((f.x, f.y, 0)).normalized()
            sd = V((-f.y, f.x, 0)) * y
            l1, l2 = ((V(r[n + s][1]) - V(r[n + s][0])).length for n in ('uarm', 'farm'))
            ray = lambda a, b: (V((0, 0, -1)) + f * math.tan(math.radians(a)) + sd * math.tan(math.radians(b))).normalized()  # noqa: E731
            el = sh + ray(sw, out) * l1
            wr = el + ray(sw + bend, out * 0.25) * l2
            p = {**p, s: tuple(V(p[s]).lerp(wr, k))}
            kw['elbows'][s] = tuple(V(kw['elbows'][s]).normalized().lerp((el - (sh + wr) / 2).normalized(), k))
    M = K.human_pose(B, hands={'L': p['L'], 'R': p['R']}, aim={'R': p['aim']}, **kw)
    if p['drag'] > 0.001:       # 칼끝이 땅에 닿게 늘어뜨린다
        a0 = V(p['aim']).normalized()
        for _ in range(2):
            s = max(0.0, min(0.9, ((M['handR'] @ B.grip).z + 0.03) / BL))
            f = V((a0.x, a0.y, 0)).normalized() * math.sqrt(1 - s * s)
            p = {**p, 'aim': tuple(a0.lerp(V((f.x, f.y, -s)), p['drag']).normalized())}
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
    wisp_pose(B, S, p, w)
    for i, (at, ph, n, amp) in enumerate(B.drift):       # 떠다니는 조각
        q = M['chest'] @ at + V((0.02 * sn(n * w + ph + 1), 0.02 * sn(n * w + ph * 2), 0.035 * sn(n * w + ph)))
        M[f'fs{i}'] = Matrix.Translation(q) @ K.euler(amp * sn(n * w + ph), amp * sn(n * w + ph * 3), amp * sn(n * w + ph * 2))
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
            roll = spread * k * (0.55 if k > 0 else 1) * (0.6, 0.3, 0.1, 0.0)[j] + p.get('lean', 0) * (0.5, 0.3, 0.15, 0.05)[j] + p['sway'] * 0.35 * sn(w - j * 0.9 - c * 1.3 + 1)
            M[f'cp{c}_{j}'] = par = par @ K.around(V(r[f'cp{c}_{j}'][0]), K.euler(pitch, 0, roll))


# 걸을 때 칼을 끄는 쪽: back = 칼 쥔 팔이 뒤로 젖혀진 각도, aim = 칼끝, edge = 날, cape = 망토, lean = 망토를 칼 반대쪽으로 비킴
WALK = dict(back=-17, aim=(-0.62, -0.74, -0.4), edge=(0.54, -0.1, -0.8), cape=(17, -12, 0), lean=25.0, turn=-13)


def knight_pose(B, act, t):
    w = W2 * t
    sn, cs = math.sin, math.cos
    if act == 'idle':
        p = {**Q0, 'root': (-0.02, 0.005 * sn(w), -0.03 + 0.006 * sn(w)), 'belly': (1 + 1.0 * sn(w - 0.4), 0, 1), 'chest': (2 + 2.2 * sn(w - 0.6), 2 + 1.5 * cs(w - 0.3), 4), 'head': (-15 - 1.5 * sn(w - 1.2), -14 + 7 * cs(w - 0.8), -4), 'wL': (-6 + 6 * sn(w - 1.7), 0, 0),
             'fkL': (1, 3 + 1.6 * sn(w - 1.1), 13 + 1.2 * sn(w - 0.9), 24 + 3 * sn(w - 1.4)), 'fkR': (1, -2 + 0.8 * sn(w - 1.0), 13 + 0.8 * sn(w - 0.9), 9 + 1.5 * sn(w - 1.2))}
    elif act == 'tired':
        b = sn(w)
        p = {**free(WEAK), 'root': (-0.02, 0, -0.33 + 0.012 * b), 'belly': (10 + 2 * b, 0, 0), 'chest': (13 + 4 * sn(w - 0.4), 0, 0), 'head': (8 + 6 * sn(w - 0.9), 4, 4)}
    elif act == 'walk':      # 대검을 뒤로 늘어뜨리고 칼끝을 땅에 질질 끌며 온다
        W_, feet, toes = WALK, {}, {}
        for s, o, y in (('L', 0, 1), ('R', 0.5, -1)):
            x, z, a = K.step(t + o, 0.28, 0.13, duty=0.62)
            feet[s], toes[s] = (x - 0.01, 0.165 * y, 0.09 + z), a
        c = cs(w)
        p = {**Q0, 'root': (0.0, 0.034 * sn(w + 0.9), -0.045 + 0.026 * cs(2 * w + 2.4)), 'pelvis': (0, -8 * c, 3 * sn(w)), 'belly': (3, 5 * c, 2), 'chest': (6 + 1.5 * sn(2 * w), W_['turn'] + 6 * c, 4 - 4 * sn(w)), 'head': (-18, -3 - W_['turn'] - 4 * c, -4 + 2 * sn(w + 0.5)), 'feet': feet, 'toes': toes,
             'fkL': (1, 1 - 15 * cs(w - 0.55), 12 + 2 * sn(w), 22 - 9 * cs(w - 1.0)), 'wL': (-10 * cs(w - 1.4) - 4, 0, 0), 'fkR': (1, W_['back'] + 3 * cs(w - 0.5), 13 + 1.5 * sn(w), 7 + 2 * cs(2 * w + 1.6)), 'aim': (W_['aim'][0], W_['aim'][1] + 0.04 * sn(w), W_['aim'][2]), 'edge': W_['edge'], 'cape': (W_['cape'][0] + 2 * sn(2 * w), *W_['cape'][1:]), 'lean': W_['lean'], 'scar': 1.0, 'sway': 6, 'wind': (-0.34, -0.1, 0), 'burn': 1.15}
    else:
        ks = {'a1': A1_, 'a2': A2_, 's1': S1_, 's2': S2_, 'reach': REACH_}[act]
        p = K.keys(ks, t)
        b = K.keys(ks, max(0, t - 0.06))
        q = 1 - max(0, (t - 0.9) / 0.1)
        p = {**p, 'cape': K.mix(p['cape'], b['cape'], q)}
        if act == 's2':
            w = W2 * t * 3
        if act == 'reach':       # 되풀이하는 자리(0.4~1)에서 꼭 한 바퀴
            w = W2 * (t - 0.4) / 0.6
            k = max(0.0, min(1.0, (t - 0.26) / 0.14))
            h, c_ = p['L'], p['chest']
            p = {**p, 'L': (h[0] + 0.05 * k * sn(w), h[1] + 0.03 * k * cs(w), h[2] + 0.05 * k * sn(w - 0.6)), 'chest': (c_[0] + 2.2 * k * sn(w - 0.4), c_[1], c_[2]), 'wL': (p['wL'][0] + 9 * k * sn(w - 1.2), 0, 0)}
    M = knight_mats(B, p, w)
    blade_pose(B, M['edge'], w, p['burst'], act == 'reach')
    return M


# 죽음: 무릎을 꿇고 칼이 손에서 쓰러진다. 갑옷 속 어둠이 걷히면 빈 갑옷이 무너져 내리고, 투구의 눈빛이 마지막에 꺼진다
FALL = [(0, Q0),
        (0.1, {**Q0, 'root': (-0.08, 0, -0.04), 'pelvis': (-5, 0, 3), 'belly': (-8, 0, 0), 'chest': (-15, 6, 4), 'head': (-22, 0, 10), 'L': (0.3, 0.3, 1.36), 'eL': (0, 1, -0.2), 'wL': (-40, 0, 0), 'cape': (20, 14, 0)}),
        (0.26, {**Q0, 'root': (0.02, 0, -0.36), 'pelvis': (8, 0, 0), 'belly': (10, 0, 0), 'chest': (14, 0, 0), 'head': (-20, 0, -4), 'L': (0.36, 0.16, 1.0), 'eL': (0, 1, 0.0), 'wL': (-50, 0, 0), 'R': (0.3, -0.5, 0.6), 'aim': (0.4, -0.85, -0.3), 'feet': KN, 'toes': (0, 40), 'cape': (22, 14, 36)}),
        (0.42, {**Q0, 'root': (0.02, 0, -0.38), 'pelvis': (8, 0, 0), 'belly': (11, 0, 0), 'chest': (17, 0, 0), 'neck': (10, 0, 0), 'head': (16, 0, 6), 'L': (0.4, 0.3, 0.72), 'eL': (0, 1, 0.0), 'wL': (-20, 0, 0), 'R': (0.32, -0.42, 0.56), 'aim': (0.4, -0.85, -0.3), 'feet': KN, 'toes': (0, 40), 'cape': (12, 12, 42)}),
        (1, {**Q0, 'root': (0.02, 0, -0.39), 'pelvis': (8, 0, 0), 'belly': (12, 0, 0), 'chest': (18, 0, 0), 'neck': (10, 0, 0), 'head': (18, 0, 6), 'L': (0.4, 0.3, 0.7), 'eL': (0, 1, 0.0), 'wL': (-20, 0, 0), 'R': (0.32, -0.42, 0.54), 'aim': (0.4, -0.85, -0.3), 'feet': KN, 'toes': (0, 40), 'cape': (4, 10, 44), 'sway': 1.0})]
FALL = [(t, free(p)) for t, p in FALL]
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


def ch0(B):
    """떠 있던 조각이 떨어지기 시작할 때의 가슴"""
    if not hasattr(B, 'chest0'):
        B.chest0 = knight_mats(B, K.keys(FALL, 0.2), W2 * 0.26)['chest'].copy()
    return B.chest0


def knight_fall(B, act, t):
    ch0(B)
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
    X0 = M['edge']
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
    blade_pose(B, X0, W2 * t, burst=0.35 * math.sin(math.pi * min(1.0, t / 0.2)))
    wisp_pose(B, X0, {'burn': 1 - ease(t, 0.06, 0.3)}, W2 * t * 1.3)
    for i, (at, ph, n, amp) in enumerate(B.drift):
        t0 = 0.2 + 0.02 * (i % 6)
        if t > t0:
            A = Matrix.Translation(ch0(B) @ at)
            u = (t - t0) / 0.13
            k = min(1.0, u)
            z0 = A.translation.z
            q = A.translation + V((-0.05 * k, 0.12 * k * math.cos(ph), 0))
            q.z = z0 * (1 - k * k) + 0.03 * k * k + (0.05 * math.sin(math.pi * min(1.0, (u - 1) / 0.6)) if u > 1 else 0)
            M[f'fs{i}'] = Matrix.Translation(q) @ K.euler(70 * k * math.sin(ph), 80 * k, 60 * k * math.cos(ph))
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
    'rift_boss': D(make=knight, pose=knight_pose, fall=(knight_dead, knight_fall), off=2.0, boss='riftLord', tall=290, frame=(910, 810, 240), anims=KNIGHT, out=1.2,
                   pal=D(iron=(0.024, 0.03, 0.062), steel=(0.25, 0.31, 0.55), crack=(0.3, 0.04, 0.85), core=(0.55, 0.24, 1.0), void=(0.01, 0.006, 0.02), leather=(0.035, 0.025, 0.045), cape=(0.022, 0.017, 0.05), dust=(0.03, 0.01, 0.06), robe=(0.022, 0.02, 0.056), loin=(0.045, 0.02, 0.15), deep=(0.05, 0.008, 0.2),
                         blade=(0.075, 0.08, 0.125), edge=(0.62, 0.6, 0.7), violet=(0.36, 0.09, 0.95), eye=(0.4, 0.09, 1.0), rim=0.24)),
}
