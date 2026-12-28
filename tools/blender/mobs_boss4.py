# 4장 필드 보스: 서리 여왕. 창백한 미인이지만 심장이 얼어붙어, 가슴과 뺨의 금 사이로 푸른빛이 샌다. 갈기갈기 찢긴 검은 드레스, 속에서 빛나는 검은 얼음 왕관과 후광,
# 자락 끝의 얼음에는 얼어 죽은 기사들이 매달려 끌려다닌다. 걷지 않고 미끄러지며 지나온 땅이 언다. 죽으면 온몸이 얼어붙어 산산이 깨진다
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector, bvhtree, kdtree

import creatures as C
import mh_body as H
import mob_kit as K
import mob_parts as P_
import necro_minions as NM
import style
from mob_parts import W2, lerp, mul, solid

V = Vector
D = dict
FROST = [('idle', 20), ('walk', 16), ('a1', 14), ('a2', 18), ('s1', 24), ('s2', 14), ('tired', 10), ('death', 20)]     # s1: 앞 8장 = 창을 꽂기, 뒤 16장 = 꽂은 채 땅을 얼리는 동안 되풀이
FACE = 1.581    # 눈높이
HS = 1.05       # 머리카락·왕관을 사람 머리에 맞춘 크기


def h(x, y, z):
    """얼굴 자리: 두 눈 사이가 원점"""
    return V((0.036 + x * HS, y * HS, FACE + UP + z * HS))


UP = 0.3       # 몸통이 놓이는 높이


def polar(a, r, z):
    return V((math.cos(a) * r, math.sin(a) * r, z))


CRY = 12
DIRS = 10      # 드레스 자락의 방향 수 (0 = 앞)


def hem(k):
    """드레스 한 방향의 뼈대 점 다섯: 허리 → 바닥. 뒤쪽은 길게 끌린다"""
    a = k / DIRS * W2
    b = max(0, -math.cos(a)) ** 1.4
    return [polar(a, 0.09, 0.905 + UP), polar(a, 0.172, 0.7 + UP), polar(a, 0.262 + 0.03 * b, 0.56), polar(a, 0.4 + 0.2 * b, 0.17), polar(a, 0.56 + 0.6 * b, 0.015)]


def spline(P, t):
    """점 다섯을 지나는 부드러운 곡선 (numpy, P: (5, …, 3))"""
    E = np.concatenate([P[:1] * 2 - P[1:2], P, P[-1:] * 2 - P[-2:-1]])
    i = min(3, int(t * 4))
    u = t * 4 - i
    a, b, c, e = E[i:i + 4]
    return (b * 2 + (c - a) * u + (a * 2 - b * 5 + c * 4 - e) * u * u + (b * 3 - a - c * 3 + e) * u ** 3) * 0.5


def gown(B, name, mat, col, edge, arc=None, out=0.0, end=1.0, folds=15, depth=1.0, jag=0.05, seed=1, n=60, m=220):
    """드레스 한 겹. arc = (위, 아래) 앞이 트인 각도, out = 바깥으로 띄움, end = 어디까지 내려오나"""
    rnd = np.random.default_rng(seed)
    P0 = np.array([[tuple(v) for v in hem(k)] for k in range(DIRS)], np.float32).transpose(1, 0, 2)      # (5, 방향, 3)
    kn = 65
    tt_ = rnd.uniform(0.3, 1, kn) * np.where(np.arange(kn) % 2, 0.05, 1.0)
    tt_[-1] = tt_[0]
    tear = np.clip(np.interp(np.linspace(0, kn - 1, m + 1), np.arange(kn), tt_) + rnd.uniform(-0.03, 0.03, m + 1), 0, 1)     # 길게 찢긴 갈래
    core, gs = np.array(GLOW), []
    spots = rnd.uniform(0, 1, 47)
    base, col, edge = np.arange(m + 1) / m, np.array(K.rgb(col)), np.array(K.rgb(edge))
    N = len(B.names)
    vs, cs, Ws = [], [], []
    for j in range(n + 1):
        t = j / n
        g = 0.0 if arc is None else arc[0] + (arc[1] - arc[0]) * t ** 0.7
        a = g + base * (W2 - 2 * g)
        tt = np.minimum(1.0, t * end * (1 - jag * tear * max(0, (t - 0.42) / 0.58)))
        # 방향 섞기
        f = a / W2 * DIRS
        k0 = np.floor(f).astype(int) % DIRS
        kf = f - np.floor(f)
        kf = kf * kf * (3 - 2 * kf)
        Q = np.stack([spline(P0, float(x)) for x in tt]) if np.ptp(tt) > 1e-6 else np.repeat(spline(P0, float(tt[0]))[None], m + 1, 0)
        D_ = np.stack([spline(P0, min(1.0, float(x) + 0.02)) for x in tt]) if np.ptp(tt) > 1e-6 else np.repeat(spline(P0, min(1.0, float(tt[0]) + 0.02))[None], m + 1, 0)
        ix = np.arange(m + 1)
        R = np.linalg.norm(Q[..., :2], axis=2)
        r = R[ix, k0] * (1 - kf) + R[ix, (k0 + 1) % DIRS] * kf
        z = Q[ix, k0, 2]
        R2 = np.linalg.norm(D_[..., :2], axis=2)
        dr = R2[ix, k0] * (1 - kf) + R2[ix, (k0 + 1) % DIRS] * kf - r
        dz = D_[ix, k0, 2] - z
        L = np.maximum(np.hypot(dr, dz), 1e-5)
        nr, nz = -dz / L, dr / L           # 천의 바깥쪽
        if t >= 0.97:
            nr, nz = nr * 0 + 0.25, nz * 0 + 0.97
        ph = a * folds + 1.1 * np.sin(a * 3 + seed) + 0.7 * np.sin(t * 4.5 + a * 2 + seed)
        w = np.abs(np.sin(ph / 2)) ** 0.75                       # 둥근 등, 날카로운 골
        w2 = np.abs(np.sin(ph * 1.5 + 2 * np.sin(a * 5))) ** 0.8
        am = (0.01 + 0.085 * t ** 1.15) * depth
        d = out * (0.35 + 0.65 * t) + am * (w - 0.45) + am * 0.22 * (w2 - 0.5) * t
        x = np.stack([np.cos(a) * (r + nr * d), np.sin(a) * (r + nr * d), np.maximum(0.004 + out * 0.4, z + nz * d)], 1)
        vs.append(x)
        fr = np.clip((t - 0.66 + 0.2 * np.interp(a * 7.3 % 46, np.arange(47), spots)) / 0.4, 0, 1) ** 1.8 * 0.8       # 자락부터 얼어 올라온 서리
        c = col[None] * (1 - fr[:, None]) + edge[None] * fr[:, None]
        c = c * (0.2 + 0.95 * w + 0.12 * w2)[:, None]
        gq = max(0.0, 1 - (1 - t) / 0.15) ** 2.4
        gs.append(core[None] * (gq * (0.25 + 0.35 * np.sin(a * 23 + seed) ** 2) + 0.05 * fr * (1 - w) ** 2)[:, None])
        if arc is not None:
            e = np.minimum(ix, m - ix)
            c = np.where((e < 3)[:, None], edge[None] * 0.8, c)
        cs.append(np.clip(c, 0, 1))
        W = np.zeros((m + 1, N), np.float32)
        h = np.clip(tt * 4 - 0.5, 0, 3)
        s0 = np.minimum(3, np.floor(h).astype(int))
        s1 = np.minimum(3, s0 + 1)
        sf = h - s0
        sf = sf * sf * (3 - 2 * sf)
        for kk, kw in ((k0, 1 - kf), ((k0 + 1) % DIRS, kf)):
            for ss, sw in ((s0, 1 - sf), (s1, sf)):
                np.add.at(W, (ix, [B.names.index(f's{k}_{s}') for k, s in zip(kk, ss)]), kw * sw)
        Ws.append(W)
    va, ca, Wa = np.concatenate(vs).astype(np.float32), np.concatenate(cs).astype(np.float32), np.concatenate(Ws)
    j, o = np.meshgrid(np.arange(n), np.arange(m), indexing='ij')
    q = (j * (m + 1) + o).ravel()
    keep = np.ones(len(q), bool) if arc is None else ~((j.ravel() > n * 0.6) & (rnd.random(len(q)) < 0.004))
    q = q[keep]
    ob = NM.mesh(name, va.tolist(), np.stack([q, q + 1, q + m + 2, q + m + 1], 1).tolist(), mat)
    lit(ob, va, ca, np.concatenate(gs))
    B.skins.append([ob, va, Wa])
    return ob


GLOW = (0.015, 0.16, 0.72)      # 얼음 속의 푸른빛


def glow(m, k=1.0):
    """점마다 매긴 Glow 색을 스스로 내는 빛으로"""
    nt = m.node_tree
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'Glow'
    bs = nt.nodes['Principled BSDF']
    nt.links.new(a.outputs['Color'], bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value = k
    return m


def lit(o, vs, col, gl):
    paint(o, vs, col.astype(np.float32))
    at = o.data.color_attributes.new('Glow', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', np.concatenate([gl, np.ones((len(gl), 1))], 1).astype(np.float32).ravel())


def paint(ob, va, ca):
    c4 = np.concatenate([np.clip(ca, 0, 1), np.ones((len(va), 1), np.float32)], 1)
    for nm, typ, data in (('Col', 'FLOAT_COLOR', c4), ('rest', 'FLOAT_VECTOR', va)):
        at = ob.data.attributes.new(nm, typ, 'POINT')
        at.data.foreach_set('color' if typ == 'FLOAT_COLOR' else 'vector', data.astype(np.float32).ravel())


MAC = 'macrodetails/'
SHAPE = {MAC + 'caucasian-female-young': 0.45, MAC + 'asian-female-young': 0.55, MAC + 'universal-female-young-averagemuscle-averageweight': 0.3, MAC + 'universal-female-young-averagemuscle-minweight': 0.7,
         MAC + 'proportions/female-young-averagemuscle-averageweight-idealproportions': 1.0, 'breast/female-young-averagemuscle-averageweight-maxcup-averagefirmness': 0.42, 'breast/female-young-averagemuscle-averageweight-averagecup-maxfirmness': 0.6,
         'head/head-oval': 0.6, 'head/head-fat-decr': 0.55, 'head/head-scale-horiz-decr': 0.25, 'head/head-invertedtriangular': 0.55, 'forehead/forehead-scale-vert-decr': 0.6, 'cheek/l-cheek-volume-decr': 0.5, 'cheek/l-cheek-bones-incr': 0.2,
         'eyes/l-eye-scale-incr': 1.5, 'eyes/l-eye-height2-incr': 0.5, 'eyes/l-eye-corner2-up': 0.35, 'eyes/l-eye-bag-decr': 0.8,
         'nose/nose-scale-horiz-decr': 1.0, 'nose/nose-scale-vert-decr': 0.35, 'nose/nose-volume-decr': 0.4, 'nose/nose-nostrils-width-decr': 0.45, 'nose/nose-point-width-decr': 0.4, 'nose/nose-point-up': 0.45, 'nose/nose-width2-decr': 0.35, 'nose/nose-hump-decr': 0.5,
         'mouth/mouth-upperlip-volume-incr': 0.4, 'mouth/mouth-lowerlip-volume-incr': 0.45, 'mouth/mouth-cupidsbow-incr': 0.35, 'mouth/mouth-angles-up': 0.35, 'mouth/mouth-scale-horiz-decr': 0.55,
         'chin/chin-width-decr': 1.0, 'chin/chin-height-decr': 0.55, 'chin/chin-triangle': 0.4, 'chin/chin-bones-decr': 0.35, 'neck/neck-scale-horiz-decr': 0.2}
MOVE = np.array((-0.036, 0, 0.085), np.float32)       # 우리 뼈대 자리로
_lady = []


def lady():
    """여왕의 몸 (사람 모델). 오른손은 창을 쥐고 왼손은 가볍게 편다"""
    if _lady:
        return _lady[0]
    m = H.Human(SHAPE)
    m.v *= 1.7955 / m.joint('l-eye')[2]        # 얼굴형이 달라도 키는 같게
    m.v[:, 0] += 0.1355 - m.joint('l-eye')[0]
    m.v += MOVE
    w = m.weights()
    sides = {'L': 'l', 'R': 'r'}
    m.grip = None
    unit = lambda a: a / np.linalg.norm(a)  # noqa: E731
    for s, q in sides.items():
        # 팔은 가늘게: 뼈 둘레의 살을 줄인다
        pts = [m.joint(f'{q}-{n}') for n in ('shoulder', 'elbow', 'hand')]
        for a, b, names, thin in ((pts[0], pts[1], ('upperarm01', 'upperarm02'), 0.18), (pts[1], pts[2], ('lowerarm01', 'lowerarm02'), 0.18)):
            k = np.clip(sum(w[f'{x}.{s}'] for x in names), 0, 1)
            d = unit(b - a)
            at = (m.v - a) @ d
            at_ = at / np.linalg.norm(b - a)
            k = k * (H.step(at_, 0.05, 0.4) if 'upperarm01' in names else 1 - 0.75 * H.step(at_, 0.5, 1.0))
            m.v -= (m.v - a - at[:, None] * d) * (thin * k)[:, None]
        jt = {(k, i): m.joint(f'{q}-finger-{k}-{i}') for k in range(1, 6) for i in range(1, 5)}
        wr = pts[2]
        mid = jt[3, 1] - wr
        n = np.cross(mid, jt[2, 1] - jt[5, 1])
        n = unit(n) if n[2] < 0 else -unit(n)        # 손바닥 쪽
        out = m.v.copy()
        turn = lambda at, ax, deg: K.around(V(at.tolist()), Matrix.Rotation(math.radians(deg), 4, V(ax.tolist()).normalized()))  # noqa: E731
        posed, d3 = {}, unit(jt[3, 2] - jt[3, 1])
        for k in (2, 3, 4, 5, 1):
            T = Matrix.Identity(4)
            if k > 1:      # 벌어진 손가락을 모은다
                d = unit(jt[k, 2] - jt[k, 1])
                f = d3 - n * (d3 @ n)
                g = d - n * (d @ n)
                T = turn(jt[k, 1], n, 1.05 * math.degrees(math.atan2(np.cross(g, f) @ n, g @ f)))
            bend = (58, 74, 44) if s == 'R' else (12 + 2 * k, 14 + k, 9)
            if k == 1:     # 엄지: 창을 감싸거나 손 옆에 가지런히
                goal = (posed[2, 3] + posed[2, 2]) / 2 + n * 0.011 if s == 'R' else posed[2, 2] + n * 0.022
            for i in range(1, 4):
                a, b = jt[k, i], jt[k, i + 1]
                if k == 1:
                    A = np.array(T, np.float32)
                    pa, pb = A[:3, :3] @ a + A[:3, 3], A[:3, :3] @ b + A[:3, 3]
                    ax = np.cross(pb - pa, goal - pa)
                    deg = math.degrees(math.atan2(np.linalg.norm(ax), (pb - pa) @ (goal - pa)))
                    T = turn(pa, ax, min(deg, (26, 38, 45)[i - 1] if s == 'R' else (12, 12, 14)[i - 1])) @ T
                else:
                    T = T @ turn(a, np.cross(unit(b - a), n), bend[i - 1])
                A = np.array(T, np.float32)
                posed[k, i], posed[k, i + 1] = A[:3, :3] @ a + A[:3, 3], A[:3, :3] @ b + A[:3, 3]
                out += (m.v @ A[:3, :3].T + A[:3, 3] - m.v) * w[f'finger{k}-{i}.{s}'][:, None]
        if s == 'R':       # 말아 쥔 손가락 한가운데로 자루가 지난다
            m.axis = V(unit(jt[2, 1] - jt[5, 1]).tolist())
            m.grip = V(np.mean([posed[k, i] for k in (2, 3, 4, 5) for i in (1, 2, 3, 4)], 0).tolist())
        m.v = out
        hand = np.clip(w['wrist.' + s] + sum(a for b, a in w.items() if b.startswith(('finger', 'metacarpal')) and b.endswith(s)), 0, 1)
        m.v += (wr - m.v) * (0.08 * hand)[:, None]
        if s == 'R':
            m.grip = m.grip.lerp(V(wr.tolist()), 0.08)
    # 허리는 잘록하게, 귀는 머리카락 밑으로
    arm = sum(w[b + '.' + s] for s in 'LR' for b in ('upperarm01', 'upperarm02', 'lowerarm01', 'lowerarm02', 'wrist', 'shoulder01'))
    k = np.exp(-((m.v[:, 2] - 1.24) / 0.1) ** 2) * (arm < 0.2) * (np.abs(m.v[:, 1]) < 0.24)      # 같은 높이의 손은 건드리지 않는다
    m.v[:, :2] *= (1 - 0.2 * k)[:, None]
    e = m.joint('l-eye')
    y = np.abs(m.v[:, 1])
    ear = (y > 0.08) & (np.abs(m.v[:, 2] - e[2] + 0.02) < 0.075) & (m.v[:, 0] < e[0] - 0.02)
    m.v[ear, 1] = np.sign(m.v[ear, 1]) * (0.08 + (y[ear] - 0.08) * 0.12)
    m.w = w
    _lady.append(m)
    return m


def lady_weights(m):
    """메이크휴먼의 많은 뼈 → 우리 뼈"""
    w, z = m.w, m.v[:, 2]
    out = {n: np.zeros(len(z), np.float32) for n in ('chest', 'waist', 'g1', 'neck', 'head', 'uarmL', 'uarmR', 'farmL', 'farmR', 'handL', 'handR')}
    for b, a in w.items():
        s = b[-1] if b[-2:] in ('.L', '.R') else ''
        c = b.split('.')[0]
        if c.startswith('upperarm'):
            out['uarm' + s] += a
        elif c.startswith('lowerarm'):
            out['farm' + s] += a
        elif c == 'wrist' or c.startswith(('finger', 'metacarpal')):
            out['hand' + s] += a
        elif c.startswith('neck'):
            out['neck'] += a
        elif c.startswith(('spine', 'clavicle', 'shoulder', 'breast', 'pelvis', 'root', 'upperleg', 'lowerleg', 'foot', 'toe')):
            k = 0.35 if c.startswith('shoulder') else 0
            if k:
                out['uarm' + s] += a * k
            up = H.step(z, 1.25, 1.4)
            lo = H.step(z, 1.02, 1.2)
            out['chest'] += a * (1 - k) * up
            out['waist'] += a * (1 - k) * (1 - up) * lo
            out['g1'] += a * (1 - k) * (1 - up) * (1 - lo)
        else:
            out['head'] += a
    return out


def wear(B, name, vs, fs, col, wt, mat):
    ob = NM.mesh(name, vs.tolist(), fs, mat)
    vs = vs.astype(np.float32)
    paint(ob, vs, col.astype(np.float32))
    W = np.zeros((len(vs), len(B.names)), np.float32)
    for n, a in wt.items():
        W[:, B.names.index(n)] = a
    W[W < 0.01] = 0
    W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
    B.skins.append([ob, vs, W])
    return ob


def beauty(B, P, skin, cloth, ice):
    """살결과 화장, 눈, 몸에 붙는 드레스 윗부분"""
    m = lady()
    wt = lady_weights(m)
    names = list(wt)
    rgb = lambda c: np.array(K.rgb(c), np.float32)  # noqa: E731
    ARMS = ('uarmL', 'uarmR', 'farmL', 'farmR', 'handL', 'handR')
    arm = sum(wt[n] for n in ARMS)
    ap = m.v[m.mask('breast/nipple-size-incr') > 0.4]
    zb = float(ap[:, 2].mean())
    top = lambda v: zb + 0.062 - 0.014 * np.exp(-(v[:, 1] / 0.034) ** 2) - 0.02 * H.step(-v[:, 0], 0.0, 0.08)  # noqa: E731     드레스 윗단 높이
    at = {**wt, 'U': m.mask('mouth/mouth-upperlip-volume-incr'), 'L': m.mask('mouth/mouth-lowerlip-volume-incr')}
    # 살: 드레스 위로 보이는 곳만
    vs, nr, fs, A = m.mesh(['body'], at, keep=(m.v[:, 2] > top(m.v) - 0.03) | (arm > 0.3), sub=2)
    e = m.joint('l-eye')
    y, z = np.abs(vs[:, 1]) - e[1], vs[:, 2] - e[2]
    face = H.step(vs[:, 0], e[0] - 0.05, e[0] - 0.025) * (z > -0.12) * (z < 0.09)
    c = np.tile(rgb(P['flesh']), (len(vs), 1))
    arm_ = sum(A[n] for n in ARMS)

    def put(q, col):
        nonlocal c
        q = np.clip(q, 0, 1)[:, None]
        c = c * (1 - q) + rgb(col) * q
    put(0.5 * face * np.exp(-((y - 0.018) / 0.02) ** 2 - ((z + 0.036) / 0.016) ** 2), P['blush'])
    put(0.85 * face * np.exp(-((y - 0.005) / 0.021) ** 2 - ((z - 0.0125) / 0.0095) ** 2), P['shadow'])       # 눈두덩
    put(0.5 * face * np.exp(-((y - 0.004) / 0.017) ** 2 - ((z + 0.0125) / 0.0075) ** 2), P['shadow'])
    q2 = np.stack([y, z], 1)
    front = np.where((np.abs(vs[:, 1]) < 0.075) & (np.abs(z) < 0.07) & (vs[:, 0] > e[0] - 0.045) & (nr[:, 0] > 0.15))[0]
    brow = ([(-0.0205, 0.0205), (-0.009, 0.0228), (0.005, 0.0246), (0.0165, 0.0238), (0.0265, 0.0188)])
    d, t = H.near(q2, brow)
    put(0.45 * face * (1 - H.step(d, 0.0016, 0.0056 - 0.0018 * t)), P['brow'])       # 눈썹
    # 입술: 활 모양 윤곽을 그려 칠한다
    ft = np.where((np.abs(vs[:, 1]) < 0.035) & (np.abs(z + 0.065) < 0.05) & (vs[:, 0] > e[0] - 0.05))[0]
    mid = ft[np.abs(vs[ft, 1]) < 0.004]
    zt, zb_ = vs[mid][A['U'][mid] > 0.2][:, 2].max(), vs[mid][A['L'][mid] > 0.2][:, 2].min()
    ck = m.mask('mouth/mouth-angles-up') * (np.abs(m.v[:, 1]) > 0.008)
    co = m.v[int(np.argmax(ck))]
    wm, zc = abs(co[1]) + 0.0005, co[2]
    ay = np.abs(vs[:, 1]) / wm
    tl = np.interp(ay, [0, 0.1, 0.22, 0.32, 0.55, 0.8, 1], [zt - 0.0012, zt - 0.0008, zt, zt - 0.0002, zc + (zt - zc) * 0.72, zc + (zt - zc) * 0.33, zc])
    bl = np.interp(ay, [0, 0.25, 0.5, 0.75, 1], [zb_, zb_ + 0.0003, zc + (zb_ - zc) * 0.82, zc + (zb_ - zc) * 0.45, zc])
    lip = face * H.step(tl - vs[:, 2], -0.0006, 0.0006) * H.step(vs[:, 2] - bl, -0.0006, 0.0006) * (ay < 1)
    put(lip, P['lip'])
    # 입속과 콧구멍: 마주 보는 살이 가까운 곳은 어둡게 (빛이 새지 않게)
    tree = bvhtree.BVHTree.FromPolygons(vs.tolist(), fs)
    dark_ = np.zeros(len(vs), bool)
    for i in ft:
        n_ = V(nr[i].tolist())
        hit = tree.ray_cast(V(vs[i].tolist()) + n_ * 0.0004, n_, 0.022)
        dark_[i] = hit[0] is not None
    cav = np.where((np.abs(vs[:, 1]) < 0.036) & (np.abs(vs[:, 2] - zc) < 0.016) & (vs[:, 0] > e[0] - 0.12))[0]      # 입안: 같은 자리의 겉살보다 깊은 살
    cell = ((vs[cav, 1] + 0.036) / 0.004).astype(int) * 100 + ((vs[cav, 2] - zc + 0.036) / 0.004).astype(int)
    skin_x = np.full(10000, -9.0)
    np.maximum.at(skin_x, cell, vs[cav, 0])
    dark_[cav[vs[cav, 0] < skin_x[cell] - 0.011]] = True
    c[dark_] = np.where(vs[dark_, 2:3] > zt + 0.004, np.array((0.2, 0.1, 0.11)), np.array((0.02, 0.004, 0.008)))
    lash = []
    for s in 'lr':       # 윗속눈썹 (메이크휴먼 속눈썹 판 가운데 위쪽)
        for g in (f'helper-{s}-eyelashes-1', f'helper-{s}-eyelashes-2'):
            i = m.ids(g)
            if m.v[i, 2].mean() > e[2] - 0.001:
                lash.append(g)
    print('LASH', lash, 'top', zb)
    lv, _, lf, _ = m.mesh(lash, None, sub=1)
    sv, sf = [lv], list(lf)

    def stroke(line, w):
        """살 위에 그은 가는 선 (양쪽 눈)"""
        P2 = np.array(line, np.float32)
        t_ = np.linspace(0, len(P2) - 1, 25)
        L2 = np.stack([np.interp(t_, np.arange(len(P2)), P2[:, k]) for k in (0, 1)], 1)
        L2[1:-1] = (L2[:-2] + L2[1:-1] * 2 + L2[2:]) / 4
        g2 = np.gradient(L2, axis=0)
        n2 = np.stack([-g2[:, 1], g2[:, 0]], 1) / np.linalg.norm(g2, axis=1)[:, None]
        for side in (1, -1):
            pts = np.stack([L2 + n2 * np.array([w(i / 24) for i in range(25)])[:, None] * j for j in (-1, 0, 1)], 1).reshape(-1, 2)
            fr = front[np.sign(vs[front, 1]) == side]
            dd = np.linalg.norm(q2[fr][None] - pts[:, None], axis=2)
            ix = np.argsort(dd, 1)[:, :6]
            wi = 1 / (np.take_along_axis(dd, ix, 1) + 2e-4) ** 2
            x = (vs[fr, 0][ix] * wi).sum(1) / wi.sum(1) + 0.0011
            o = sum(len(a) for a in sv)
            sv.append(np.stack([x, side * (pts[:, 0] + e[1]), pts[:, 1] + e[2]], 1))
            for i in range(24):
                for j in (0, 1):
                    f = [o + i * 3 + j, o + i * 3 + j + 1, o + i * 3 + j + 4, o + i * 3 + j + 3]
                    sf.append(f if side == 1 else f[::-1])
    stroke(brow, lambda t: 0.0024 * min(1, 0.35 + t * 5) * (1 - 0.75 * max(0, t - 0.45) / 0.55))
    near_eye = np.where(face * (np.abs(y) < 0.04) * (np.abs(z) < 0.025) > 0)[0]
    dl = np.min(np.linalg.norm(vs[near_eye, None] - lv[None, ::3], axis=2), 1)
    q = np.zeros(len(vs))
    q[near_eye] = 1 - H.step(dl, 0.0016, 0.004)
    oc = lv[np.argmax(np.abs(lv[:, 1]))]      # 눈꼬리
    dw, tw = H.near(q2[near_eye], [(abs(oc[1]) - e[1] - 0.004, oc[2] - e[2] + 0.0005), (abs(oc[1]) - e[1] + 0.002, oc[2] - e[2] + 0.002), (abs(oc[1]) - e[1] + 0.0065, oc[2] - e[2] + 0.0052)])
    q[near_eye] = np.maximum(q[near_eye], 0.4 * (1 - H.step(dw, 0.0009, 0.0032 - 0.0014 * tw)))
    yo, zo = abs(oc[1]) - e[1], oc[2] - e[2]
    stroke([(yo - 0.003, zo + 0.0002), (yo + 0.001, zo + 0.0012), (yo + 0.0055, zo + 0.0042)], lambda t: 0.0013 * (1 - 0.85 * t))
    lv, lf = np.concatenate(sv), sf
    put(0.92 * q, P['brow'])       # 눈매
    # 금: 얼어붙은 심장에서 목으로, 그리고 한쪽 뺨으로 번진다
    veins = np.zeros(len(vs))

    def vein(P2, on, w):
        L2, rj = [], np.random.default_rng(len(on[1]) * 7 + int(on[1][-1][1] * 1e4) % 97)
        for (x0, y0), (x1, y1) in zip(on[1][:-1], on[1][1:]):      # 마디마다 꺾인다
            g_ = math.hypot(x1 - x0, y1 - y0)
            L2 += [(x0 + (x1 - x0) * q + rj.uniform(-0.2, 0.2) * g_ * (q > 0), y0 + (y1 - y0) * q + rj.uniform(-0.06, 0.06) * g_ * (q > 0)) for q in (0, 0.45)]
        d, t = H.near(P2, L2 + [on[1][-1]])
        k = on[0] * (1 - H.step(d, w * (0.35 - 0.2 * t), w * (1.0 - 0.55 * t)))
        np.maximum(veins, k, out=veins)
        put(0.75 * on[0] * (1 - H.step(d, w * 0.9, w * 2.6)), P['frostbite'])
    side = face * (vs[:, 1] < 0.004)
    for L in ([(0.003, -0.017), (0.009, -0.03), (0.003, -0.044), (0.011, -0.06), (0.004, -0.078), (0.008, -0.1)], [(0.009, -0.03), (0.022, -0.036), (0.03, -0.05)], [(0.003, -0.044), (-0.01, -0.052)]):
        vein(q2, (side, L), 0.0026)
    qc, fc = np.stack([vs[:, 1], vs[:, 2] - zb], 1), (nr[:, 0] > 0.05) * (arm_ < 0.4) * (vs[:, 2] < e[2] - 0.075)
    for L in ([(0, 0.045), (-0.02, 0.075), (-0.006, 0.105), (-0.028, 0.15), (-0.012, 0.185), (-0.034, 0.225), (-0.026, 0.28)], [(-0.02, 0.075), (-0.045, 0.082), (-0.056, 0.108)], [(-0.006, 0.105), (0.02, 0.118), (0.026, 0.146)], [(-0.028, 0.15), (-0.056, 0.158), (-0.064, 0.18)], [(0, 0.045), (0.022, 0.062), (0.048, 0.058)]):
        vein(qc, (fc, L), 0.0044)
    # 팔은 어깨 아래부터 검푸르게 얼어 있다 (긴 장갑처럼)
    tips = np.zeros(len(vs))
    rough = 0.07 * np.sin(vs @ np.array((61.0, 43.0, 97.0))) + 0.06 * np.sin(vs @ np.array((-83.0, 121.0, 37.0)) + 1.3)
    for s in 'LR':
        a, b = (np.array(m.joint(f'{s.lower()}-{n}')) for n in ('shoulder', 'elbow'))
        at = (vs - a) @ (b - a) / ((b - a) @ (b - a)) + rough * 1.3
        put(0.92 * np.clip(A['farm' + s] + A['hand' + s] + 1.3 * A['uarm' + s], 0, 1) * H.step(at, 0.25, 0.95), P['frostbite'])
        a, b = (np.array(m.joint(f'{s.lower()}-{n}')) for n in ('elbow', 'hand'))
        at = (vs - a) @ (b - a) / ((b - a) @ (b - a)) + rough
        on = np.clip(A['farm' + s] + A['hand' + s] + 0.6 * A['uarm' + s], 0, 1)
        put(0.8 * on * H.step(at, 0.1, 1.2), P['deep'])
        tips += on * H.step(at, 1.35, 1.95)
    shade = 1 + 0.08 * (nr[:, 2] > 0.3)
    ob = wear(B, 'lady', vs, fs, c * shade[:, None], {n: A[n] for n in names}, skin)
    soft = H.step(vs[:, 2], e[2] - 0.15, e[2] - 0.09)
    gl = c * np.array((0.84, 0.93, 1.0)) * (~dark_)[:, None] * (0.13 + 0.3 * soft * H.step(0.45 - nr[:, 2], 0, 0.8))[:, None]
    gl = gl * (1 - veins[:, None]) + np.array((0.1, 0.42, 1.0))[None] * 0.95 * veins[:, None] + np.array(GLOW)[None] * 0.22 * tips[:, None]
    at_ = ob.data.color_attributes.new('Glow', 'FLOAT_COLOR', 'POINT')
    at_.data.foreach_set('color', np.concatenate([gl, np.ones((len(gl), 1))], 1).astype(np.float32).ravel())
    nt = skin.node_tree
    a_ = nt.nodes.new('ShaderNodeAttribute')
    a_.attribute_name = 'Glow'
    bs = nt.nodes['Principled BSDF']
    nt.links.new(a_.outputs['Color'], bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value = 1.0
    dark = solid('lash', P['brow'], rough=0.6)
    white, iris = K.flesh_mat('eyewhites', noise=4, mix=0.02, bump=0, rough=0.2, spec=0.5), C.emission('eyeiris', P['eye'], 2.4)
    nt = iris.node_tree
    a_ = nt.nodes.new('ShaderNodeAttribute')
    a_.attribute_name = 'Col'
    nt.links.new(a_.outputs['Color'], next(n for n in nt.nodes if n.type == 'EMISSION').inputs['Color'])
    wear(B, 'lash', lv, lf, np.tile(rgb(P['brow']), (len(lv), 1)), {'head': np.ones(len(lv))}, dark)
    for s in 'lr':
        ev, _, ef, _ = m.mesh([f'helper-{s}-eye'], None, sub=2)
        o = (ev.max(0) + ev.min(0)) / 2
        d = ev - o
        ca = np.degrees(np.arccos(np.clip(d[:, 0] / np.linalg.norm(d, axis=1), -1, 1)))
        a = ca[np.array([f[0] for f in ef])]
        whites = [f for f, x in zip(ef, a) if x >= 29]
        gold = [f for f, x in zip(ef, a) if x < 29]
        one = {'head': np.ones(len(ev))}
        wear(B, 'white' + s, ev, whites, np.tile(np.array((0.42, 0.52, 0.7)), (len(ev), 1)), one, white)
        hi = np.exp(-((np.abs(ev[:, 1]) - abs(o[1]) + 0.0035) ** 2 + (ev[:, 2] - o[2] - 0.0045) ** 2) / 0.0021 ** 2)      # 눈에 맺힌 빛
        k = (np.where(ca < 12, 0.02, np.where(ca > 24, 0.22, 0.55 + 0.5 * H.step(-d[:, 2], -0.006, 0.008))) + 3.2 * hi)[:, None]
        wear(B, 'iris' + s, ev, gold, rgb(P['eye'])[None] * k, one, iris)
    # 드레스 윗부분: 몸에 붙은 옷
    keep = (m.v[:, 2] < top(m.v) + 0.012) & (m.v[:, 2] > 1.06) & (arm < 0.35)
    dv, dn, df, DA = m.mesh(['helper-tights'], wt, keep=keep, sub=2)
    lim = top(dv)
    dv = dv + dn * (0.0055 + 0.0055 * np.exp(-((lim - dv[:, 2]) / 0.014) ** 2))[:, None]      # 윗단은 살에서 살짝 띄운다
    df = [f for f in df if (dv[f, 2] < lim[f]).any()]
    dv[:, 2] = np.minimum(dv[:, 2], lim)
    a = np.arctan2(dv[:, 1], dv[:, 0] + 0.02)
    f = 0.5 + 0.5 * np.sin(np.abs(a) * 9 + dv[:, 2] * 22)
    dc = rgb(P['cloth'])[None] * (0.75 + 0.9 * f)[:, None]
    seam = np.exp(-((np.abs(a) - 0.42 - (dv[:, 2] - 1.2) * 0.6) / 0.03) ** 2) + np.exp(-((np.abs(a) - 1.15) / 0.03) ** 2)       # 코르셋 솔기
    dc = dc * (1 - 0.7 * np.clip(seam, 0, 1))[:, None] + rgb(P['trim'])[None] * (0.7 * np.clip(seam, 0, 1))[:, None]
    edge = 1 - H.step(lim - dv[:, 2], 0.009, 0.013)
    dc = dc * (1 - edge[:, None]) + rgb(P['rime'])[None] * edge[:, None]
    wear(B, 'corset', dv, df, dc, {n: DA[n] for n in names}, cloth)
    for hgt in (1.2, 1.25):
        r = dv[np.abs(dv[:, 2] - hgt) < 0.01]
        print('허리', hgt, 'x', r[:, 0].min(), r[:, 0].max(), 'y', r[:, 1].max())
    return zb, float(dv[(np.abs(dv[:, 1]) < 0.01) & (np.abs(dv[:, 2] - zb - 0.03) < 0.012)][:, 0].max())


def frost_rest():
    u = UP
    r = {'base': ((0, 0, 0.36 + u), (0, 0, 0.6 + u)), 'g1': ((0, 0, 0.6 + u), (0, 0, 0.8 + u)), 'waist': ((0, 0, 0.8 + u), (0, 0, 1.02 + u)), 'chest': ((0, 0, 1.02 + u), (0, 0, 1.36 + u)),
         'neck': ((0, 0, 1.36 + u), (0.05, 0, 1.5 + u)), 'head': ((0.05, 0, 1.5 + u), (0.06, 0, 1.7 + u)), 'jaw': ((0.06, 0, 1.54 + u), (0.15, 0, 1.47 + u)), 'crown': ((0.05, 0, 1.68 + u), (0.05, 0, 2.0 + u)),
         'h0': ((0.0, 0, 1.64 + u), (-0.08, 0, 1.36 + u)), 'h1': ((-0.08, 0, 1.36 + u), (-0.16, 0, 1.08 + u)), 'h2': ((-0.16, 0, 1.08 + u), (-0.26, 0, 0.78 + u)),
         'c0': ((-0.1, 0, 1.32 + u), (-0.2, 0, 0.98 + u)), 'c1': ((-0.2, 0, 0.98 + u), (-0.36, 0, 0.62 + u)), 'c2': ((-0.36, 0, 0.62 + u), (-0.6, 0, 0.3 + u)), 'c3': ((-0.6, 0, 0.3 + u), (-0.88, 0, 0.06 + u))}
    for s, y in (('L', 1), ('R', -1)):
        m, q = lady(), s.lower()
        a, b, c, d = (V(m.joint(f'{q}-{n}').tolist()) for n in ('shoulder', 'elbow', 'hand', 'finger-3-1'))
        r['uarm' + s], r['farm' + s], r['hand' + s] = (a, b), (b, c), (c, d)
    m = lady()
    r['spear'] = (m.grip - m.axis * 1.05, m.grip + m.axis * 1.6)
    for k in range(DIRS):
        q = hem(k)
        for j in range(4):
            r[f's{k}_{j}'] = (q[j], q[j + 1])
    for i in range(5):       # 등 뒤 얼음 부채 (깨질 때 따로 떨어진다)
        r[f'fan{i}'] = ((-0.1, 0.05 * (i - 2), 1.24 + u), (-0.3, 0.3 * (i - 2), 1.7 + u))
    for i in range(CRY):     # 땅에서 돋는 얼음
        r[f'ice{i}'] = ((0, 0, 0), (0, 0, 0.4))
    return r


def ice_mat(name='ice'):
    """서리 낀 얼음: 점 색 + 자잘한 결, 비스듬한 면은 희게 비친다"""
    m = K.flesh_mat(name, noise=10, mix=0.35, bump=0.55, rough=0.3, spec=0.5)
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    src = bs.inputs['Base Color'].links[0].from_socket
    lw = nt.nodes.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.5
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'rest'
    fr = nt.nodes.new('ShaderNodeTexNoise')      # 서리 얼룩
    fr.inputs['Scale'].default_value = 16
    fr.inputs['Detail'].default_value = 6
    nt.links.new(at.outputs['Vector'], fr.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeValToRGB')
    rp.color_ramp.elements[0].position, rp.color_ramp.elements[1].position = 0.5, 0.68
    nt.links.new(fr.outputs['Fac'], rp.inputs['Fac'])
    ad = nt.nodes.new('ShaderNodeMath')
    ad.operation = 'MULTIPLY_ADD'
    ad.inputs[1].default_value = 0.6
    pw = nt.nodes.new('ShaderNodeMath')
    pw.operation = 'POWER'
    pw.inputs[1].default_value = 3.2
    nt.links.new(lw.outputs['Facing'], pw.inputs[0])
    nt.links.new(pw.outputs[0], ad.inputs[0])
    sc = nt.nodes.new('ShaderNodeMath')
    sc.operation = 'MULTIPLY'
    sc.inputs[1].default_value = 0.13
    nt.links.new(rp.outputs['Color'], sc.inputs[0])
    vo = nt.nodes.new('ShaderNodeTexVoronoi')     # 얼음 속의 금
    vo.feature = 'DISTANCE_TO_EDGE'
    vo.inputs['Scale'].default_value = 3.6
    wp = nt.nodes.new('ShaderNodeVectorMath')
    wp.operation = 'MULTIPLY_ADD'
    wp.inputs[1].default_value = (0.22, 0.22, 0.22)
    nt.links.new(fr.outputs['Color'], wp.inputs[0])
    nt.links.new(at.outputs['Vector'], wp.inputs[2])
    nt.links.new(wp.outputs[0], vo.inputs['Vector'])
    vr = nt.nodes.new('ShaderNodeValToRGB')
    vr.color_ramp.elements[0].position, vr.color_ramp.elements[1].position = 0.004, 0.02
    vr.color_ramp.elements[0].color, vr.color_ramp.elements[1].color = (0.42, 0.42, 0.42, 1), (0, 0, 0, 1)
    nt.links.new(vo.outputs['Distance'], vr.inputs['Fac'])
    s2 = nt.nodes.new('ShaderNodeMath')
    s2.operation = 'ADD'
    nt.links.new(sc.outputs[0], s2.inputs[0])
    nt.links.new(vr.outputs['Color'], s2.inputs[1])
    nt.links.new(s2.outputs[0], ad.inputs[2])
    mx = nt.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    mx.clamp_factor = True
    mx.inputs[7].default_value = (0.045, 0.085, 0.2, 1)
    nt.links.new(ad.outputs[0], mx.inputs['Factor'])
    nt.links.new(src, mx.inputs[6])
    nt.links.new(mx.outputs[2], bs.inputs['Base Color'])
    ga, ge = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeMix')      # 속에서 배어나는 푸른빛 + 금
    ga.attribute_name = 'Glow'
    ge.data_type = 'RGBA'
    ge.inputs[7].default_value = (0.02, 0.2, 0.75, 1)
    nt.links.new(vr.outputs['Color'], ge.inputs['Factor'])
    nt.links.new(ga.outputs['Color'], ge.inputs[6])
    nt.links.new(ge.outputs[2], bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value = 1.0
    return m


SEED = random.Random(77)


def shard(a, b, w, ice, n=5, mid=0.35, hot=0.55):
    """양 끝이 뾰족한 얼음 조각: 뿌리는 짙고 끝은 희다. 모서리가 고르지 않게 깎여 있다"""
    mat, deep, body, tip = ice
    a, b = V(a), V(b)
    d = (b - a).normalized()
    s1 = d.cross(V((0.3, 0.5, 1)) if abs(d.z) < 0.85 else V((1, 0.2, 0))).normalized()
    s2 = d.cross(s1)
    ring = [(0.0, 0.3), (mid * 0.5, 0.72), (mid, 1.0), (mid + (1 - mid) * 0.35, 0.74), (mid + (1 - mid) * 0.7, 0.4), (1.0, 0.0)]
    ang = [i / n * W2 + SEED.uniform(-0.3, 0.3) for i in range(n)]
    fat = [SEED.uniform(0.75, 1.12) for _ in range(n)]
    vs, col, gl = [], [], []
    for j, (t, k) in enumerate(ring[:-1]):
        for i in range(n):
            q = w * k * fat[i] * SEED.uniform(0.88, 1.12)
            vs.append(a + (b - a) * (t + SEED.uniform(-0.03, 0.03) * (j > 0)) + s1 * math.cos(ang[i]) * q + s2 * math.sin(ang[i]) * q)
            c = lerp(deep, body, min(1, t / max(mid, 0.01))) if t < mid else lerp(body, tip, ((t - mid) / (1 - mid)) ** 1.1)
            col.append(mul(c, SEED.uniform(0.55, 1.5)))
            gl.append(mul(GLOW, hot * math.exp(-(t / 0.3) ** 2) * SEED.uniform(0.35, 1.25)))
    gl.append((0, 0, 0))
    vs.append(b)
    col.append(mul(tip, 1.15))
    e = len(vs) - 1
    fs = [tuple(range(n - 1, -1, -1))]
    for j in range(len(ring) - 2):
        for i in range(n):
            x, y = j * n + i, j * n + (i + 1) % n
            fs += [(x, y, y + n), (x, y + n, x + n)] if SEED.random() < 0.5 else [(x, y, x + n), (y, y + n, x + n)]
    j = (len(ring) - 2) * n
    fs += [(j + i, j + (i + 1) % n, e) for i in range(n)]
    o = NM.mesh('shard', vs, fs, mat, smooth=False)
    c4 = [x for c in col for x in (*(min(1, max(0, v)) for v in c), 1.0)]
    at = o.data.attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', c4)
    at = o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
    at.data.foreach_set('vector', [x for v in vs for x in v])
    at = o.data.attributes.new('Glow', 'FLOAT_COLOR', 'POINT')
    at.data.foreach_set('color', [x for c in gl for x in (*c, 1.0)])
    return o


def strands(B, G, mat, col, rnd, n=22, w=0.0052, tree=None):
    """가느다란 머리카락 다발: 길을 따라 휘는 얇은 띠"""
    vs, fs, cs, Ws = [], [], [], []
    col = np.array(K.rgb(col))
    for pts, bones in G:
        P0 = np.array([tuple(p) for p in pts], np.float32)
        E = np.concatenate([P0[:1] * 2 - P0[1:2], P0, P0[-1:] * 2 - P0[-2:-1]])
        k = len(pts) - 1
        t = np.linspace(0, k, n + 1)
        i = np.minimum(k - 1, t.astype(int))
        q = (t - i)[:, None]
        a, b, c, e = E[i], E[i + 1], E[i + 2], E[i + 3]
        X = (b * 2 + (c - a) * q + (a * 2 - b * 5 + c * 4 - e) * q * q + (b * 3 - a - c * 3 + e) * q ** 3) * 0.5
        if tree:       # 몸속으로 파고든 점은 살 밖으로 민다
            gap = 0.008 + 0.012 * rnd.random()
            for x in X:
                co, ix, far = tree[0].find(x)
                if x[2] > FACE + UP - 0.135 or far > 0.09:
                    continue
                nr = tree[1][ix]      # 가장 가까운 살의 바깥쪽
                k_ = float((V(x.tolist()) - co).dot(nr))
                if k_ < gap:
                    x += np.array(nr * (gap - k_), np.float32)
            X[1:-1] = (X[:-2] + X[1:-1] * 2 + X[2:]) / 4
        d = np.gradient(X, axis=0)
        d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
        out = X - np.array([0.02, 0, 0], np.float32)
        out[:, 2] = np.where(X[:, 2] > FACE + UP, X[:, 2] - FACE - UP - 0.03, 0)
        sd = np.cross(d, out)
        sd /= np.maximum(np.linalg.norm(sd, axis=1, keepdims=True), 1e-6)
        nr = np.cross(sd, d)
        s = t / k
        wd = (w * rnd.uniform(0.7, 1.3) * np.clip(np.minimum(0.45 + s * 4, (1.02 - s) * 3.2), 0.05, 1))[:, None]
        o = len(vs) * 3 * (n + 1)
        vs.append(np.stack([X - sd * wd, X + nr * wd * 0.55, X + sd * wd], 1).reshape(-1, 3))
        j = np.arange(n) * 3 + o
        fs += [np.stack([j, j + 1, j + 4, j + 3], 1), np.stack([j + 1, j + 2, j + 5, j + 4], 1)]
        g = rnd.uniform(0.5, 1.2) * (0.82 + 0.3 * np.sin(s * 9 + rnd.uniform(0, 1.5)) ** 2)[:, None, None]
        cs.append((col[None, None] * g * np.array([0.72, 1.12, 0.72])[None, :, None]).reshape(-1, 3))
        W = np.zeros((n + 1, len(B.names)), np.float32)
        f = q[:, 0] * q[:, 0] * (3 - 2 * q[:, 0])
        I = np.array([B.names.index(x) for x in bones])
        np.add.at(W, (np.arange(n + 1), I[i]), 1 - f)
        np.add.at(W, (np.arange(n + 1), I[i + 1]), f)
        Ws.append(np.repeat(W, 3, 0))
    va, ca = np.concatenate(vs).astype(np.float32), np.concatenate(cs).astype(np.float32)
    ob = NM.mesh('strands', va.tolist(), np.concatenate(fs).tolist(), mat)
    paint(ob, va, ca)
    B.skins.append([ob, va, np.concatenate(Ws)])


def cape(B, P):
    """얼어붙은 긴 망토: 네 마디를 따라 넘실거린다"""
    ids = [B.names.index(n) for n in ('chest', 'c0', 'c1', 'c2', 'c3')]
    pts = [B.rest['c0'][0] + V((0.02, 0, 0.06))] + [B.rest[f'c{i}'][1] for i in range(4)]
    pts = [pts[0], B.rest['c0'][1], B.rest['c1'][1], B.rest['c2'][1], B.rest['c3'][1]]
    ext = [pts[0] * 2 - pts[1], *pts, pts[4] * 2 - pts[3]]
    n, m = 52, 110
    gs = []
    rnd = np.random.default_rng(4)
    kx = np.sort(np.append(rnd.uniform(0, 1, 39), (0, 1)))
    tear = np.interp(np.linspace(0, 1, m + 1), kx, rnd.uniform(0.15, 1, 41) ** 1.3 * np.where(np.arange(41) % 2, 1.0, 0.1))
    f, frost, lin = np.array(K.rgb(mul(P['gown'], 0.62))), np.array(K.rgb(P['rime'])), np.array(K.rgb(P['lining']))
    vs, fs, col, W = [], [], [], np.zeros(((n + 1) * (m + 1), len(B.names)), np.float32)
    for j in range(n + 1):
        t = j / n
        i, u = min(3, int(t * 4)), t * 4 - min(3, int(t * 4))
        a, b, c, e = ext[i:i + 4]
        q = (b * 2 + (c - a) * u + (a * 2 - b * 5 + c * 4 - e) * u * u + (b * 3 - a - c * 3 + e) * u ** 3) * 0.5
        d = (c - b).normalized()
        out = d.cross(V((0, 1, 0))).normalized()     # 등 바깥쪽
        half = 0.235 + 0.8 * t ** 0.9
        for o in range(m + 1):
            x = o / m * 2 - 1
            fold = math.sin(x * 15 + 0.6 * math.sin(t * 5)) * (0.012 + 0.05 * t) + math.sin(x * 31 + t * 3) * 0.012 * t
            z = q + V((0, x * half, 0)) - out * fold + V((0.15 * (abs(x) ** 2) * (1 + t * 1.2), 0, 0.05 * (1 - x * x) * (1 - t) ** 3))
            if t > 0.5:
                z = z - d * tear[o] * 0.5 * (t - 0.5) / 0.5
            gs.append([x * 0.55 * max(0.0, 1 - (1 - t) / 0.12) ** 2.2 for x in GLOW])
            vs.append(z)
            k = min(1, max(0, (t - 0.6) / 0.4)) ** 1.6 * 0.4 * (0.4 + 0.6 * tear[o])
            c0 = f * (1 - k) + frost * k
            col.append(c0 * (0.55 + 0.55 * (0.5 + 0.5 * math.sin(x * 15 + 0.6 * math.sin(t * 5) + 1.2))) * (1.5 if o in (0, 1, m - 1, m) else 1))
            r = j * (m + 1) + o
            h = t * 4 + 0.35
            i0 = max(0, min(4, int(math.floor(h))))
            i1 = min(4, i0 + 1)
            v = max(0.0, min(1.0, h - i0))
            v = v * v * (3 - 2 * v)
            W[r, ids[i0]] += 1 - v
            W[r, ids[i1]] += v
    for j in range(n):
        for o in range(m):
            if j > n * 0.6 and rnd.random() < 0.02:
                continue
            a = j * (m + 1) + o
            fs.append((a, a + 1, a + m + 2, a + m + 1))
    ob = NM.mesh('cape', vs, fs, glow(P_.cloth_mat('capecloth')))
    va = np.array([tuple(v) for v in vs], np.float32)
    ob.data.color_attributes.new('Glow', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', np.concatenate([np.array(gs), np.ones((len(gs), 1))], 1).astype(np.float32).ravel())
    c4 = np.concatenate([np.clip(np.array(col, np.float32), 0, 1), np.ones((len(vs), 1), np.float32)], 1)
    for nm, typ, data in (('Col', 'FLOAT_COLOR', c4), ('rest', 'FLOAT_VECTOR', va)):
        at = ob.data.attributes.new(nm, typ, 'POINT')
        at.data.foreach_set('color' if typ == 'FLOAT_COLOR' else 'vector', data.astype(np.float32).ravel())
    B.skins.append([ob, va, W])


def frost(P):
    B = K.Body(frost_rest())
    J, u = B.rest, UP
    rnd = random.Random(21)
    ice = (ice_mat(), P['deep'], P['ice'], P['tip'])
    nail = solid('icenail', mul(P['ice'], 1.8), rough=0.25)
    skin = K.flesh_mat('skin', noise=9, mix=0.12, bump=0.06, rough=0.45, spec=0.35)      # 매끈한 살결
    bs = skin.node_tree.nodes['Principled BSDF']
    bs.inputs['Emission Color'].default_value = (0.92, 0.7, 0.74, 1)      # 그늘에서도 얼굴이 보이게
    bs.inputs['Emission Strength'].default_value = 0.17
    cloth = K.flesh_mat('bodice', noise=12, mix=0.5, bump=0.8, rough=0.8, spec=0.15)
    sk, cl = P['flesh'], P['cloth']
    # ── 겹드레스: 짙은 속치마, 앞이 트인 은빛 겉치마, 자락에 맺힌 얼음
    silk = glow(K.flesh_mat('silk', noise=14, mix=0.4, bump=0.4, rough=0.6, spec=0.3))
    gown(B, 'under', silk, P['cloth'], P['frost'], folds=19, depth=0.8, jag=0.2, seed=3)
    gown(B, 'over', silk, P['gown'], P['rime'], arc=(0.3, 0.95), out=0.05, end=0.96, folds=15, jag=0.5, seed=8)
    frozen(B, P, ice)
    fog(B, P)
    for i in range(30):      # 자락이 땅에 얼어붙은 얼음
        a = i / 30 * W2 + rnd.uniform(-0.08, 0.08)
        k = int(round(a / W2 * DIRS)) % DIRS
        b = max(0, -math.cos(a)) ** 1.4
        q = polar(a, 0.5 + 0.5 * b + rnd.uniform(-0.05, 0.03), 0.0)
        with B.rigid(f's{k}_3'):
            g = a + rnd.uniform(-0.5, 0.5)
            shard(q, q + polar(g, rnd.uniform(0.08, 0.2), rnd.uniform(0.09, 0.26) * (1.3 if i % 3 == 0 else 0.8)), rnd.uniform(0.026, 0.05), ice, mid=0.28)
    with B.rigid('g1'):      # 허리에 두른 얼음 비늘
        for i in range(22):
            a = i / 22 * W2 + rnd.uniform(-0.05, 0.05)
            lay = i % 2
            L = (0.2 + 0.1 * lay) * rnd.uniform(0.85, 1.15) + (0.16 if i == 0 else 0)
            shard(polar(a, 0.093, 0.915 + u - 0.02 * lay), polar(a, 0.093 + L * 0.5, 0.915 + u - L), 0.034 if i else 0.045, ice, mid=0.42, hot=0.12)
    for i in range(CRY):
        with B.rigid(f'ice{i}'):
            for j in range(4):
                a = rnd.uniform(0, W2)
                L = (0.4, 0.27, 0.22, 0.16)[j]
                shard(polar(a, 0.03 * (j > 0), -0.05), polar(a, (0.05, 0.13, 0.15, 0.17)[j], L), (0.05, 0.038, 0.034, 0.028)[j], ice, mid=0.3)
    # ── 몸: 사람 몸에 화장과 드레스
    zb, xb = beauty(B, P, skin, cloth, ice)
    with B.rigid('chest'):     # 가슴의 얼음 심장, 어깨와 가슴의 얼음 갑옷
        C.ball((xb + 0.004, 0, zb + 0.034), 0.0115, C.emission('glowheart', (0.12, 0.5, 1.0), 1.1), scale=(0.7, 1.2, 1.9), sub=1)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        with B.rigid('chest'):
            for i in range(5):
                shard(a + V((0.02 - 0.018 * i, -0.02 * y, 0.03)), a + V((0.05 - 0.04 * i, (0.075 - 0.01 * abs(i - 2)) * y, 0.095 + 0.03 * (i % 2))), 0.022, ice, mid=0.4)
        a, b = J['farm' + s]
        d = (b - a).normalized()
        with B.rigid('farm' + s):
            for i in range(6):
                g = i / 6 * W2
                n = (d.cross(V((1, 0, 0))).normalized() * math.sin(g) + V((1, 0, 0)) * math.cos(g))
                shard(b - d * 0.015 + n * 0.018, b - d * 0.1 + n * 0.04, 0.0125, ice, mid=0.4)
    B.grip, B.axis = lady().grip, lady().axis
    with B.rigid('spear'):
        before = set(bpy.context.scene.objects)
        lance(V((0.15, 0, 0)), ice, P)
        bpy.context.view_layer.update()
        T = Matrix.Translation(B.grip) @ V((1, 0, 0)).rotation_difference(B.axis).to_matrix().to_4x4()
        for o in set(bpy.context.scene.objects) - before:
            o.matrix_world = T @ o.matrix_world
    face(B, P, skin, ice, nail)
    hair(B, P)
    cape(B, P)
    rim(P)
    return B


def frozen(B, P, ice):
    """자락 끝의 얼음에 갇혀 끌려다니는 기사들: 살려 달라고 뻗은 손과 투구"""
    dead = K.flesh_mat('deadice', noise=11, mix=0.55, bump=0.7, rough=0.5, spec=0.45)
    rnd = random.Random(4)
    col = P['dead']
    B.col = col
    for g, L, lean, tw in ((-122, 0.36, 0.1, 0.3), (-86, 0.5, -0.12, -0.25), (-62, 0.34, 0.2, 0.25), (-20, 0.46, -0.15, 0.25), (2, 0.3, 0.3, -0.35), (38, 0.44, -0.05, 0.2), (70, 0.34, 0.1, -0.2)):
        a = math.radians(g)
        b = max(0, -math.cos(a)) ** 1.4
        k = 's%d_3' % (int(round(a / W2 * DIRS)) % DIRS)
        n, sd, up = polar(a, 1, 0), polar(a + math.pi / 2, 1, 0), V((0, 0, 1))
        p0 = n * (0.58 + 0.5 * b)
        d = (up + n * (lean + 0.2) + sd * tw).normalized()
        el = p0 + d * L * 0.52 + n * 0.02
        d2 = (up * 1.0 + n * (lean - 0.35) - sd * tw * 0.8).normalized()
        wr = el + d2 * L * 0.5
        B.cone(k, p0 - up * 0.03, el, 0.052, 0.04, k=0.02)
        B.cone(k, el, wr, 0.042, 0.027, k=0.015)
        B.cone(k, wr - d2 * 0.02, wr + d2 * 0.012, 0.036, 0.034, k=0.008, col=mul(col, 1.6))      # 손목 쇠
        pal = (d2 + n * 0.12).normalized()
        side = pal.cross(n).normalized()
        fw = side.cross(pal).normalized() * (1 if side.cross(pal).dot(n) > 0 else -1)
        B.ell(k, wr + pal * 0.055, (0.036, 0.036, 0.045), k=0.012)
        for i in range(4):       # 갈퀴처럼 벌어진 손가락
            f = i / 1.5 - 1
            q0 = wr + pal * 0.085 + side * f * 0.034
            q1 = q0 + (pal + side * f * 0.45 - fw * 0.1).normalized() * 0.055
            q2 = q1 + (pal * 0.75 + side * f * 0.3 + fw * 0.75).normalized() * 0.05
            B.path(k, [q0, q1, q2], [0.0145, 0.012, 0.005], k=0.005)
        q1 = wr + pal * 0.04 + side * 0.055 + fw * 0.02
        B.path(k, [wr + pal * 0.02 + side * 0.02, q1, q1 + (pal + fw * 0.6 + side * 0.2).normalized() * 0.045], [0.018, 0.013, 0.005], k=0.006)
    for g, z, tilt in ((-104, 0.17, 0.3), (-41, 0.2, 0.25), (20, 0.17, 0.35)):       # 얼음에 반쯤 잠긴 투구: 눈구멍만 푸르게 빈다
        a = math.radians(g)
        k = 's%d_3' % (int(round(a / W2 * DIRS)) % DIRS)
        n, sd, up = polar(a, 1, 0), polar(a + math.pi / 2, 1, 0), V((0, 0, 1))
        c = n * 0.64 + up * z
        f = (n + up * tilt).normalized()
        u2 = (up - n * tilt).normalized()
        B.ell(k, c, (0.094, 0.094, 0.108), k=0.02)
        for y in (-1, 1):       # 앞으로 모이는 얼굴판
            B.cone(k, c + f * 0.052 + sd * 0.036 * y + u2 * 0.03, c + f * 0.078 + sd * 0.016 * y - u2 * 0.125, 0.052, 0.034, k=0.012)
        B.path(k, [c - f * 0.1 + u2 * 0.03, c - f * 0.05 + u2 * 0.11, c + f * 0.03 + u2 * 0.122, c + f * 0.09 + u2 * 0.085, c + f * 0.125 + u2 * 0.02], [0.011, 0.015, 0.015, 0.012, 0.007], k=0.006, col=mul(col, 2.2))      # 볏
        for y in (-1, 1):       # 눈 위를 두른 쇠테
            B.cone(k, c + f * 0.118 + sd * 0.006 * y + u2 * 0.04, c + f * 0.055 + sd * 0.09 * y + u2 * 0.05, 0.012, 0.011, k=0.004, col=mul(col, 2.0))
        for y in (-1, 1):       # 눈구멍과 숨구멍
            B.cone(k, c + f * 0.115 + sd * 0.01 * y + u2 * 0.014, c + f * 0.09 + sd * 0.066 * y + u2 * 0.026, 0.0125, 0.009, k=0.004, op='-')
            B.cone(k, c + f * 0.115 + sd * 0.01 * y + u2 * 0.014, c + f * 0.09 + sd * 0.066 * y + u2 * 0.026, 0.017, 0.013, k=0.004, op='paint', col=(0.002, 0.004, 0.01))
        B.cone(k, c + f * 0.125 - u2 * 0.005, c + f * 0.115 - u2 * 0.11, 0.009, 0.007, k=0.004, op='-')
        B.cone(k, c + f * 0.125 - u2 * 0.005, c + f * 0.115 - u2 * 0.11, 0.013, 0.01, k=0.004, op='paint', col=(0.002, 0.004, 0.01))
        with B.rigid(k):
            for y in (-1, 1):
                C.limb(c + f * 0.094 + sd * 0.018 * y + u2 * 0.014, c + f * 0.08 + sd * 0.05 * y + u2 * 0.022, 0.009, 0.006, C.emission('eyedead', (0.04, 0.34, 1.0), 1.3), sub=0, verts=6)
    B.ell('s0_3', (0, 0, -1.0), (4, 4, 1.012), k=0.004, op='-')       # 땅 밑은 자른다
    B.build('dead', cell=0.0095, mat=dead, ao=(0.022, 1.15), ridge=(0.012, 3.0))
    for g in (-122, -104, -86, -62, -41, -20, 2, 20, 38, 70):      # 그들을 붙든 얼음
        a = math.radians(g)
        head = g in (-104, -41, 20)
        k = 's%d_3' % (int(round(a / W2 * DIRS)) % DIRS)
        with B.rigid(k):
            for j in range(3):
                h = a + rnd.uniform(-0.17, 0.17)
                q = polar(h, 0.6 + 0.5 * max(0, -math.cos(a)) ** 1.4 + rnd.uniform(-0.05, 0.07), 0.0)
                shard(q, q + polar(h + rnd.uniform(-0.6, 0.6), rnd.uniform(0.02, 0.12), rnd.uniform(0.09, 0.22) * (0.5 if head else 1)), rnd.uniform(0.045, 0.075), ice, mid=0.26, hot=0.7)


FOG = 9


def fog(B, P):
    """자락 둘레에서 피어오르는 푸른 냉기"""
    rnd = random.Random(12)
    B.fog, cs, fd, fs = [], [], [], []
    c0, c1 = np.array((0.02, 0.12, 0.5)), np.array((0.04, 0.24, 0.9))
    for i in range(52):
        big = i % 9 != 0
        B.fog.append(D(a=rnd.uniform(0, W2), r=rnd.uniform(-0.12, 0.16), ln=rnd.uniform(0.2, 0.42) if big else rnd.uniform(0.12, 0.26), wd=rnd.uniform(0.1, 0.19) if big else rnd.uniform(0.018, 0.034), ph=rnd.random(), n=1 if big else rnd.choice((1, 2)), sw=rnd.uniform(0.03, 0.08), b=rnd.uniform(0, W2)))
        b0 = len(cs)
        for j in range(FOG + 1):
            q = j / FOG
            for k in range(5):
                x = abs(k - 2) / 2
                cs.append(c0 * (1 - 0.4 * q) if big else c1 * (1 - 0.55 * q))
                fd.append((0.22 if big else 0.36) * (1 - x) ** 1.3 * min(1.0, q / 0.2) * (1 - q) ** 0.9)
        fs += [(b0 + j * 5 + k, b0 + j * 5 + k + 1, b0 + j * 5 + k + 6, b0 + j * 5 + k + 5) for j in range(FOG) for k in range(4)]
    m = P_.flames('glowfog', 1.0)
    nt = m.node_tree
    e, o = [n for n in nt.nodes if n.type == 'EMISSION'][0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    at, tr, mx = nt.nodes.new('ShaderNodeAttribute'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader')
    at.attribute_name = 'Fade'
    for a, b in ((at.outputs['Fac'], mx.inputs[0]), (tr.outputs[0], mx.inputs[1]), (e.outputs[0], mx.inputs[2]), (mx.outputs[0], o.inputs[0])):
        nt.links.new(a, b)
    ob = NM.mesh('fog', [(0, 0, 0.1)] * len(cs), fs, m)
    paint(ob, np.zeros((len(cs), 3), np.float32), np.array(cs, np.float32))
    ob.data.attributes.new('Fade', 'FLOAT', 'POINT').data.foreach_set('value', np.array(fd, np.float32))
    ob.visible_shadow = False
    B.fogo = ob
    bpy.context.scene['flame'] = True
    B.rest['world'] = ((0, 0, 0), (0, 0, 0.1))
    B.rigids.append([ob, 'world', Matrix.Identity(4)])


CAM = Matrix.Rotation(-C.FACE, 3, 'Z') @ (Matrix.Rotation(math.radians(45), 3, 'Z') @ Matrix.Rotation(math.radians(60), 3, 'X') @ V((0, 0, 1)))


def fog_pose(B, p, w, k=1.0):
    out, up = [], V((0, 0, 1))
    root = V((p['root'][0] * 0.5 - p['drag'] * 0.8, p['root'][1] * 0.5, 0))
    for q in B.fog:
        life = (w / W2 * q['n'] + q['ph']) % 1
        a = q['a'] + 0.25 * life
        b = max(0, -math.cos(a)) ** 1.4
        n = polar(a, 1, 0)
        at = root + n * ((0.56 + 0.55 * b) * (1 + p['wide'] * 0.6) + q['r'] + 0.16 * life) + up * (0.02 + 0.05 * life)
        grow = math.sin(math.pi * life) ** 0.8 * k
        ln, wd = q['ln'] * grow, q['wd'] * (0.4 + 0.6 * grow) * (grow > 0.02)
        P3 = []
        for j in range(FOG + 1):
            h = j / FOG
            P3.append(at + up * ln * h + n * ln * 0.35 * h * h + V((math.cos(q['b']), math.sin(q['b']), 0)) * q['sw'] * math.sin(h * 4.5 - q['n'] * w + q['b']) * h)
        for j in range(FOG + 1):
            t = P3[min(j + 1, FOG)] - P3[max(0, j - 1)]
            sd = t.cross(CAM)
            sd = sd.normalized() if sd.length > 1e-7 else V((0, 1, 0))
            h = j / FOG
            r = wd * (0.35 + 0.65 * math.sin(math.pi * min(1.0, h * 0.85 + 0.12))) * (1 - h) ** 0.4
            out += [P3[j] + sd * r * (i - 2) / 2 for i in range(5)]
    B.fogo.data.vertices.foreach_set('co', np.array([tuple(v) for v in out], np.float32).ravel())
    B.fogo.data.update()


def rim(P):
    """몸 가장자리에 도는 차가운 빛"""
    for m in bpy.data.materials:
        if not m.node_tree or m.name.startswith(('frosthair', 'skin', 'eye', 'lash')):
            continue
        nt = m.node_tree
        bs, out = nt.nodes.get('Principled BSDF'), nt.nodes.get('Material Output')
        if not bs or not out or not out.inputs['Surface'].is_linked:
            continue
        lw, pw, mu, em, ad = nt.nodes.new('ShaderNodeLayerWeight'), nt.nodes.new('ShaderNodeMath'), nt.nodes.new('ShaderNodeMath'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeAddShader')
        lw.inputs['Blend'].default_value = 0.5
        pw.operation, mu.operation = 'POWER', 'MULTIPLY'
        pw.inputs[1].default_value = 4.0
        mu.inputs[1].default_value = P['rim'] * (0.25 if m.name.startswith(('cape', 'silk')) else 1)
        em.name = 'Rim'
        em.inputs['Color'].default_value = (0.08, 0.36, 1.0, 1)
        src = out.inputs['Surface'].links[0].from_socket
        for a, b in ((lw.outputs['Facing'], pw.inputs[0]), (pw.outputs[0], mu.inputs[0]), (mu.outputs[0], em.inputs['Strength']), (src, ad.inputs[0]), (em.outputs[0], ad.inputs[1]), (ad.outputs[0], out.inputs['Surface'])):
            nt.links.new(a, b)


def hair(B, P):
    """은백색 긴 머리: 가느다란 가닥 수백 개"""
    J, u, rnd = B.rest, UP, random.Random(8)
    wet = K.flesh_mat('frosthair', noise=22, mix=0.22, bump=0.25, rough=0.42, spec=0.4)
    bs = wet.node_tree.nodes['Principled BSDF']
    bs.inputs['Emission Color'].default_value = (0.5, 0.68, 1.0, 1)
    bs.inputs['Emission Strength'].default_value = 0.1
    hc = P['hair']
    B.ell('head', h(-0.014, 0, 0.046), (0.101 * HS, 0.083 * HS, 0.09 * HS), k=0.02, col=mul(hc, 0.8))
    B.ell('head', h(0.1, 0, -0.026), (0.066 * HS, 0.068 * HS, 0.084 * HS), k=0.012, op='-')
    A, Bp, Cp = J['h1'][0], J['h2'][0], J['h2'][1]
    B.build('hairbase', cell=0.0075, mat=wet, ao=(0.014, 0.6), ridge=(0.014, 0.6))
    G, N1, N2, Cp = [], J['h1'][0], J['h2'][0], J['h2'][1]
    for i in range(620):      # 뒤로 넘겨 허리까지 물결치는 머리
        a = 1.1 + (W2 - 2.2) * (i * 0.618034 % 1)
        c0, c1 = math.cos(a), math.sin(a)
        f = rnd.uniform(0.75, 1.06)       # 바깥 가닥과 속 가닥
        ph = 2.2 * math.sin(a * 5) + rnd.uniform(-0.35, 0.35)
        wav = lambda q, m=0.017: m * math.sin(q * 1.9 + ph)  # noqa: E731
        end = rnd.uniform(0.15, 1.0)
        j = lambda q=0.006: V((rnd.uniform(-q, q), rnd.uniform(-q, q), rnd.uniform(-q, q)))  # noqa: E731
        G.append(([h(-0.004 + c0 * 0.025, c1 * 0.02, 0.139), h(-0.014 + c0 * 0.078, c1 * 0.068, 0.112), h(-0.02 + c0 * 0.104 * f, c1 * 0.094 * f, 0.03), h(-0.03 + c0 * 0.102 * f, c1 * 0.1 * f, -0.07) + j(),
                   N1 + V((c0 * 0.062 * f + wav(1), c1 * 0.122 * f + wav(1), 0.0)) + j(), N2 + V((c0 * 0.06 * f + wav(2.4), c1 * 0.142 * f + wav(2.4, 0.024), 0.0)) + j(0.01), N2.lerp(Cp, end) + V((c0 * 0.045 * f + wav(3.8), c1 * 0.12 * f + wav(3.8, 0.03), 0.0)) + j(0.014)],
                  ('head', 'head', 'head', 'h0', 'h1', 'h2', 'h2')))
    cap = lambda x, y: 0.05 + 0.0935 * math.sqrt(max(0.05, 1 - ((x + 0.012) / 0.104) ** 2 - (y / 0.0875) ** 2))  # noqa: E731
    for i in range(300):      # 앞가르마에서 얼굴 옆을 지나 가슴 옆으로 흐르는 머리
        y = 1 if i % 2 else -1
        q = (i * 0.618034) % 1
        f = rnd.uniform(-0.007, 0.007)
        ph = 1.2 * y + q * 1.5
        wv = lambda t, m=0.02: m * math.sin(t * 2.1 + ph)  # noqa: E731
        x0 = 0.08 - 0.12 * q
        G.append(([h(x0, 0.002 * y, cap(x0, 0.002)), h(x0 - 0.003, 0.036 * y, cap(x0 - 0.003, 0.036)), h(0.069 - 0.075 * q + f, (0.0585 + 0.027 * q) * y, 0.044), h(0.054 - 0.066 * q + f, (0.078 + 0.018 * q + f) * y, -0.045),
                   V((0.05 - 0.045 * q + f, (0.094 + 0.03 * q) * y + wv(1), 1.37 + u)), V((0.1 - 0.055 * q + f, (0.103 + 0.026 * q) * y + wv(2), 1.2 + u)), V((0.1 - 0.03 * q + f, (0.095 + 0.03 * q) * y + wv(3, 0.026), 0.93 + u + 0.14 * rnd.random()))],
                  ('head', 'head', 'head', 'head', 'neck', 'chest', 'waist')))
    # 어깨·가슴·드레스에 닿는 자리
    pv, pn = [], []
    for o, v_, _ in B.skins:
        if o.name.split('.')[0] in ('lady', 'corset', 'under'):
            nr = np.empty(len(v_) * 3, np.float32)
            o.data.vertex_normals.foreach_get('vector', nr)
            k = v_[:, 2] < FACE + UP - 0.13
            pv.append(v_[k])
            pn.append(nr.reshape(-1, 3)[k])
    pv, pn = np.concatenate(pv), np.concatenate(pn)
    kd = kdtree.KDTree(len(pv))
    for i, q in enumerate(pv):
        kd.insert(q, i)
    kd.balance()
    strands(B, G, wet, hc, rnd, tree=(kd, [V(q.tolist()) for q in pn]))


def face(B, P, skin, ice, nail):
    """고드름 왕관"""
    S = HS
    # 관: 이마 위로 솟은 고드름
    with B.rigid('crown'):
        for i in range(11):
            a = (i - 5) / 5 * 2.0
            c = math.cos(a)
            L = (0.34, 0.13, 0.25, 0.11, 0.2, 0.1)[abs(i - 5)]
            q = h(-0.008 + 0.1 * c, 0.084 * math.sin(a), 0.064)
            shard(q - V((0, 0, 0.02)), q + V((0.24 * c - 0.08, 0.4 * math.sin(a), 1.0)).normalized() * L * S, 0.021 if L > 0.15 else 0.012, ice, mid=0.22, hot=0.9)
        rim = lambda a, k=1.0: h(-0.008 + 0.1025 * k * math.cos(a), 0.0862 * k * math.sin(a), 0.056 - 0.012 * max(0, math.cos(a)) ** 6)  # noqa: E731
        band, gem = solid('iceband', mul(P['ice'], 1.6), rough=0.25), C.emission('icegem', (0.1, 0.45, 1.0), 0.9)
        for i in range(34):      # 이마를 두른 가는 띠
            C.limb(rim((i - 17) / 17 * 2.4), rim((i - 16) / 17 * 2.4), 0.0032, 0.0032, band)
        for i in range(-3, 4):
            C.ball(rim(i * 0.42, 1.02), 0.0058 - 0.0006 * abs(i), gem, scale=(0.7, 0.8, 1.3), sub=1)
        shard(rim(0, 1.03) + V((0, 0, 0.002)), rim(0, 1.045) - V((0, 0, 0.026)), 0.0062, ice, mid=0.35)       # 이마에 드리운 얼음 방울
    for o, n, _ in B.rigids:      # 왕관 그림자가 얼굴을 가리지 않게
        if n == 'crown':
            o.visible_shadow = False


def lance(g, ice, P):
    """얼음 창: 비틀린 자루와 세 갈래 날 (자루는 +X)"""
    for k in range(3):
        pts = []
        for i in range(25):
            x = -1.0 + i / 24 * 1.9
            a = i * 0.62 + k * W2 / 3
            r = (0.0068 + 0.0022 * math.sin(i * 0.9)) * (1 + 0.5 * abs(x))
            pts.append(g + V((x, math.cos(a) * r, math.sin(a) * r)))
        C.chain(pts, [0.0085] * 25, solid(f'haft{k}', mul(P['ice'], 0.35 + 0.3 * k), rough=0.3), joints=False)
    shard(g + V((-0.94, 0, 0)), g + V((-1.2, 0, 0)), 0.03, ice)
    shard(g + V((0.78, 0, 0)), g + V((1.46, 0, 0)), 0.062, ice, mid=0.3)
    for i in range(6):
        a = i / 6 * W2
        n = V((0, math.cos(a), math.sin(a)))
        L = 0.34 if i in (0, 3) else 0.2
        shard(g + V((0.8, 0, 0)), g + V((0.8 + L * (0.9 if i in (0, 3) else 0.5), 0, 0)) + n * L * 0.62, 0.032 if i in (0, 3) else 0.024, ice, mid=0.35)
        shard(g + V((0.82, 0, 0)), g + V((0.66, 0, 0)) + n * 0.075, 0.019, ice, mid=0.4)


# ───────────── 자세 ─────────────
Q0 = dict(root=(0, 0, 0), base=(0, 0, 0), g1=(1, 0, 0), waist=(-2, 0, 0), chest=(1, 0, 0), neck=(2, 0, 0), head=(-9, 0, 3), jaw=0, L=(0.05, 0.27, 1.085), R=(0.23, -0.23, 1.21), eL=(-0.8, 0.5, -0.3), eR=(-1, -0.12, -0.3), wL=(0, 0, 0),
          aim=(0.05, -0.2, 1), two=0.0, slide=-0.4, wide=0.0, drag=0.0, cape=0.0, hair=0.0, sway=6.0, ring=0.8, grow=0.0)
# wide = 자락이 퍼짐, drag = 자락이 뒤로 끌림, ring·grow = 땅에서 돋는 얼음의 거리와 크기, cape·hair = 뒤로 날림
A1_ = [(0, Q0),
       (0.34, {**Q0, 'root': (-0.14, 0, 0.02), 'base': (-3, -10, 0), 'g1': (-2, -12, 0), 'waist': (-4, -14, 0), 'chest': (-6, -20, 0), 'head': (4, 40, 0), 'R': (-0.3, -0.4, 1.42), 'eR': (-0.6, -1, 0.3), 'aim': (1, 0.24, -0.1), 'two': 1.0, 'slide': 0.42, 'cape': -12, 'drag': -0.1}),
       (0.46, {**Q0, 'root': (-0.19, 0, 0.02), 'base': (-4, -12, 0), 'g1': (-3, -14, 0), 'waist': (-5, -16, 0), 'chest': (-8, -24, 0), 'head': (5, 48, 0), 'jaw': 6, 'R': (-0.36, -0.4, 1.44), 'eR': (-0.6, -1, 0.3), 'aim': (1, 0.24, -0.12), 'two': 1.0, 'slide': 0.42, 'cape': -16, 'drag': -0.14}),
       (0.58, {**Q0, 'root': (0.32, 0, -0.05), 'base': (6, 8, 0), 'g1': (5, 8, 0), 'waist': (4, 9, 0), 'chest': (6, 14, 0), 'head': (-26, -26, 0), 'jaw': 16, 'R': (0.86, -0.18, 1.2), 'eR': (-0.3, -1, 0.1), 'aim': (1, 0.03, -0.2), 'two': 0.0, 'L': (-0.16, 0.66, 1.36), 'eL': (-0.5, 1, -0.2), 'wL': (14, 0, 0), 'cape': 34, 'hair': 34, 'drag': 0.3}),
       (0.72, {**Q0, 'root': (0.33, 0, -0.05), 'base': (6, 8, 0), 'g1': (5, 8, 0), 'waist': (4, 9, 0), 'chest': (5, 14, 0), 'head': (-25, -26, 0), 'jaw': 10, 'R': (0.85, -0.18, 1.18), 'eR': (-0.3, -1, 0.1), 'aim': (1, 0.03, -0.2), 'L': (-0.12, 0.66, 1.3), 'eL': (-0.5, 1, -0.2), 'wL': (6, 0, 0), 'cape': 14, 'hair': 14, 'drag': 0.14}), (1, Q0)]
A2_ = [(0, Q0),
       (0.32, {**Q0, 'root': (-0.04, 0, 0.12), 'base': (-4, -14, 0), 'g1': (-4, -14, 0), 'waist': (-6, -12, 0), 'chest': (-9, -16, 0), 'neck': (0, 8, 0), 'head': (2, 32, 0), 'R': (0.08, -0.3, 1.98), 'eR': (0, -1, 0.1), 'aim': (-0.3, -1, 0.3), 'two': 1.0, 'slide': 0.42, 'cape': -10, 'wide': -0.08, 'drag': -0.05}),
       (0.47, {**Q0, 'root': (-0.05, 0, 0.17), 'base': (-6, -18, 0), 'g1': (-5, -18, 0), 'waist': (-7, -16, 0), 'chest': (-10, -20, 0), 'neck': (0, 10, 0), 'head': (2, 44, 0), 'jaw': 14, 'R': (0.06, -0.3, 2.04), 'eR': (0, -1, 0.1), 'aim': (-0.45, -1, 0.34), 'two': 1.0, 'slide': 0.42, 'cape': -14, 'wide': -0.1, 'drag': -0.06}),
       (0.6, {**Q0, 'root': (0.03, 0, -0.17), 'base': (4, 6, 0), 'g1': (4, 8, 0), 'waist': (4, 8, 0), 'chest': (6, 10, 0), 'neck': (0, 0, 0), 'head': (-24, -20, 0), 'jaw': 22, 'R': (0.5, -0.32, 1.1), 'eR': (-0.2, -1, 0.3), 'aim': (0.03, -0.06, 1), 'L': (-0.08, 0.74, 1.42), 'eL': (-0.4, 1, -0.3), 'wL': (20, 0, 0), 'wide': 0.3, 'cape': 34, 'hair': 40, 'ring': 1.0, 'grow': 1.5}),
       (0.78, {**Q0, 'root': (0.03, 0, -0.16), 'base': (4, 6, 0), 'g1': (4, 8, 0), 'waist': (3, 8, 0), 'chest': (5, 10, 0), 'neck': (0, 0, 0), 'head': (-22, -20, 0), 'jaw': 12, 'R': (0.5, -0.32, 1.1), 'eR': (-0.2, -1, 0.3), 'aim': (0.03, -0.06, 1), 'L': (-0.04, 0.72, 1.34), 'eL': (-0.4, 1, -0.3), 'wL': (10, 0, 0), 'wide': 0.2, 'cape': 12, 'hair': 14, 'ring': 1.0, 'grow': 1.3}), (1, Q0)]
PLANT = {**Q0, 'root': (0.02, 0, -0.06), 'base': (2, 0, 0), 'g1': (3, 0, 0), 'waist': (0, 0, 0), 'chest': (1, -6, 0), 'head': (-14, 6, 0), 'jaw': 14, 'R': (0.44, -0.38, 1.12), 'eR': (-0.4, -1, 0.1), 'aim': (0.02, -0.04, 1), 'L': (0.3, 0.66, 1.62), 'eL': (-0.3, 1, -0.5), 'wL': (-62, 0, 0), 'wide': 0.14, 'cape': 16, 'hair': 22, 'sway': 13, 'ring': 0.9, 'grow': 1.0}
S1_ = [(0, Q0), (0.55, {**Q0, 'root': (-0.04, 0, 0.09), 'base': (-3, 0, 0), 'g1': (-3, 0, 0), 'waist': (-5, 0, 0), 'chest': (-7, -8, 0), 'head': (0, 8, 0), 'jaw': 6, 'R': (0.3, -0.42, 1.5), 'eR': (-0.2, -1, 0.1), 'aim': (0.08, -0.05, 1), 'L': (0.36, 0.5, 1.4), 'wide': -0.05, 'cape': -8}), (1, PLANT)]
S2_ = [(0, Q0),
       (0.36, {**Q0, 'root': (-0.1, 0, 0.06), 'base': (-4, 0, 0), 'g1': (-5, 0, 0), 'waist': (-8, 0, 0), 'chest': (-12, 0, 0), 'head': (-2, 0, 0), 'jaw': 6, 'L': (0.0, 0.62, 1.7), 'eL': (-0.4, 1, 0), 'wL': (-60, 0, 0), 'R': (-0.06, -0.62, 1.5), 'eR': (-0.4, -1, 0), 'aim': (0.1, -0.35, 1), 'cape': -12, 'drag': -0.08}),
       (0.6, {**Q0, 'root': (0.14, 0, -0.04), 'base': (5, 0, 0), 'g1': (4, 0, 0), 'waist': (4, 0, 0), 'chest': (6, 0, 0), 'neck': (3, 0, 0), 'head': (-28, 0, 0), 'jaw': 26, 'L': (0.76, 0.24, 1.5), 'eL': (-0.2, 1, 0.2), 'wL': (-80, 0, 0), 'R': (0.5, -0.5, 1.26), 'eR': (-0.2, -1, 0.2), 'aim': (0.1, -0.45, 1), 'wide': 0.12, 'cape': 26, 'hair': 32, 'drag': 0.12, 'grow': 0.9}),
       (0.8, {**Q0, 'root': (0.14, 0, -0.04), 'base': (5, 0, 0), 'g1': (4, 0, 0), 'waist': (4, 0, 0), 'chest': (6, 0, 0), 'neck': (3, 0, 0), 'head': (-27, 0, 0), 'jaw': 20, 'L': (0.74, 0.22, 1.46), 'eL': (-0.2, 1, 0.2), 'wL': (-74, 0, 0), 'R': (0.48, -0.5, 1.25), 'eR': (-0.2, -1, 0.2), 'aim': (0.1, -0.45, 1), 'wide': 0.1, 'cape': 14, 'hair': 16, 'drag': 0.06, 'grow': 0.8}), (1, Q0)]
WEAK = {**Q0, 'root': (0.02, 0, -0.27), 'base': (7, 0, 0), 'g1': (8, 0, 0), 'waist': (12, 0, 0), 'chest': (12, -6, -3), 'head': (-24, 8, 6), 'jaw': 12, 'L': (0.34, 0.3, 0.78), 'wL': (6, 0, 0), 'R': (0.44, -0.34, 1.12), 'eR': (-0.4, -1, -0.3), 'aim': (-0.06, 0.02, 1), 'wide': 0.22, 'cape': 6, 'sway': 4}


def span(a, b, a2, b2):
    """점 a→b 를 a2→b2 로 옮긴다 (길이도 맞춘다)"""
    d0, d1 = V(b) - V(a), V(b2) - V(a2)
    q = d0.rotation_difference(d1).to_matrix().to_4x4()
    return Matrix.Translation(a2) @ q @ Matrix.Scale(d1.length / d0.length, 4, d0.normalized()) @ Matrix.Translation(-V(a))


def sprout(a, r, s, lean=16):
    """땅에서 돋은 얼음 하나"""
    if s < 0.02:
        return Matrix.Translation((0, 0, -3)) @ Matrix.Scale(0.001, 4)
    return Matrix.Translation(polar(a, r, -0.02)) @ K.rot('Z', math.degrees(a)) @ K.rot('Y', lean) @ Matrix.Diagonal((0.55 + 0.45 * s, 0.55 + 0.45 * s, s, 1))


def frost_mats(B, p, w, ice=None):
    r, sn = B.rest, math.sin
    root = V(p['root'])
    M = {'base': Matrix.Translation(root) @ K.around(r['base'][0], K.euler(*p['base']))}
    for a, b in (('g1', 'base'), ('waist', 'g1'), ('chest', 'waist'), ('neck', 'chest'), ('head', 'neck')):
        M[a] = M[b] @ K.around(r[a][0], K.euler(*p[a]))
    M['jaw'] = M['head'] @ K.around(r['jaw'][0], K.euler(p['jaw'] * 0.45))
    M['crown'] = M['head'].copy()
    for i in range(5):
        M[f'fan{i}'] = M['chest'].copy()
    lean = -(p['base'][0] + p['g1'][0] + p['waist'][0] + p['chest'][0])
    M['h0'] = M['neck'] @ K.around(r['h0'][0], K.euler(p['head'][0] * 0.4 + p['hair'] * 0.1 + lean * 0.15 + 2.5 * sn(w - 0.6), p['head'][1] * 0.5, 2 * math.cos(w - 0.6)))
    M['h1'] = M['h0'] @ K.around(r['h1'][0], K.euler(p['hair'] * 0.12 + lean * 0.25 + p['sway'] * 0.7 * sn(w - 1.4), 0, p['sway'] * 0.5 * math.cos(w - 1.4)))
    M['h2'] = M['h1'] @ K.around(r['h2'][0], K.euler(p['hair'] * 0.12 + lean * 0.2 + p['sway'] * 0.7 * sn(w - 2.3), 0, p['sway'] * 0.8 * math.cos(w - 2.3)))
    par = M['chest']
    for i in range(4):
        q = (0.3, 0.7, 1.0, 1.2)[i]
        M[f'c{i}'] = par = par @ K.around(r[f'c{i}'][0], K.euler((lean * 0.28 if i < 3 else 0) + p['cape'] * q * 0.34 + p['sway'] * q * 0.55 * sn(w - 0.8 * i - 0.5), 0, p['sway'] * q * 0.55 * math.cos(w - 0.8 * i)))

    def arm(s, at):
        a, b = r['uarm' + s]
        c = r['farm' + s][1]
        sh = M['chest'] @ a
        el, wr = K.ik(sh, V(at), (b - a).length, (c - b).length, V(p['e' + s]))
        M['uarm' + s] = K.swing(M['chest'], a, b, sh, el)
        M['farm' + s] = K.swing(M['uarm' + s], b, c, el, wr)
        return c, wr
    c, wr = arm('R', p['R'])
    R = M['farmR'].to_3x3()
    q = (R @ B.axis).rotation_difference(V(p['aim']).normalized())
    M['handR'] = Matrix.Translation(wr) @ (q.to_matrix() @ R).to_4x4() @ Matrix.Translation(-c)
    M['spear'] = M['handR'].copy()
    L = V(p['L'])
    if p['two'] > 0.01:
        at = M['spear'] @ (B.grip + B.axis * p['slide'])
        at = at + (M['chest'] @ r['uarmL'][0] - at).normalized() * 0.08
        L = L.lerp(at, p['two'])
    c, wr = arm('L', L)
    M['handL'] = M['farmL'] @ K.around(c, K.euler(*(x * 0.35 for x in p['wL'])))
    # 드레스: 허리는 몸을, 자락은 땅을 따른다. 사이는 늦게 따라오며 물결친다
    for k in range(DIRS):
        a = k / DIRS * W2
        q0 = hem(k)
        n, sd = polar(a, 1, 0), polar(a + math.pi / 2, 1, 0)
        back = max(0, -math.cos(a))
        pts = [M['g1'] @ q0[0], M['base'] @ q0[1]]
        for j, stick in ((2, 0.42), (3, 0.8), (4, 0.93)):
            g = V((q0[j].x * (1 + p['wide'] * (0.5, 0.9, 1.0)[j - 2]), q0[j].y * (1 + p['wide'] * (0.5, 0.9, 1.0)[j - 2]), q0[j].z))
            v = (M['base'] @ g).lerp(g + V((root.x * 0.5, root.y * 0.5, 0)), stick)
            v.x -= p['drag'] * (0.35, 0.8, 1.0)[j - 2] * (0.75 + 0.5 * back)
            am = p['sway'] * (0.0016, 0.0032, 0.0042)[j - 2]
            v += n * am * sn(w - 0.9 * j + a * 2) + sd * am * 0.8 * math.cos(w - 0.9 * j + a)
            v.z = max(q0[4].z, v.z) if j < 4 else q0[4].z
            pts.append(v)
        for j in range(4):
            M[f's{k}_{j}'] = span(q0[j], q0[j + 1], pts[j], pts[j + 1])
    for i in range(CRY):
        if ice:
            a, d, s = ice[i]
        else:
            a = (i + 0.5) / CRY * W2
            d = p['ring'] * (1 + 0.3 * max(0, -math.cos(a))) * (1 + 0.1 * sn(i * 2.6))
            s = p['grow'] * (0.8 + 0.25 * sn(i * 1.9))
        M[f'ice{i}'] = sprout(a, d, s) if ice is None else Matrix.Translation((0, 0, 0)) @ sprout(a, d, s, 6)
    return M


def frost_pose(B, act, t):
    w = W2 * t
    sn, cs = math.sin, math.cos
    ice = None
    if act == 'idle':
        p = {**Q0, 'root': (0.008 * sn(w), 0.012 * cs(w), 0.022 * sn(w - 0.5)), 'g1': (1 + sn(w), 0, 1.5 * cs(w)), 'waist': (-2 + 1.5 * sn(w - 0.4), 0, 1.5 * cs(w - 0.4)), 'chest': (1 + 2.5 * sn(w - 0.8), 3 * cs(w - 0.3), 0), 'head': (-9 + 2.5 * sn(w - 1.3), 7 * cs(w - 0.9), 3 + 3 * sn(w - 0.6)),
             'L': (0.05 + 0.015 * sn(w - 1), 0.27 + 0.01 * cs(w), 1.085 + 0.012 * sn(w - 0.5)), 'wL': (16 * sn(w - 1.6), 0, 0), 'R': (0.23, -0.23, 1.21 + 0.012 * sn(w - 0.5)), 'cape': 4 + 4 * sn(w), 'hair': 5 + 5 * sn(w - 0.5), 'sway': 8}
    elif act == 'tired':
        b = sn(w)
        p = {**WEAK, 'root': (0.02, 0, -0.27 + 0.014 * b), 'waist': (12 + 2 * b, 0, 0), 'chest': (12 + 4 * sn(w - 0.4), -6, -3), 'head': (-24 + 5 * sn(w - 0.9), 8, 6), 'jaw': 12 + 6 * sn(w - 0.5), 'L': (0.34, 0.3, 0.78 + 0.02 * b), 'wL': (6 + 6 * cs(w), 0, 0)}
    elif act == 'walk':
        p = {**Q0, 'root': (0.04, 0.025 * sn(w), 0.03 + 0.02 * cs(w)), 'base': (6, 0, 2.5 * sn(w)), 'g1': (2, 0, 1.5 * sn(w - 0.4)), 'waist': (-2, 2 * cs(w), 0), 'chest': (0 + 1.5 * sn(w - 0.6), 4 * cs(w), 0), 'head': (-15, -5 * cs(w - 0.4), 3 * sn(w)),
             'L': (0.0 + 0.02 * sn(w), 0.32, 1.11 + 0.01 * cs(w)), 'wL': (14 * sn(w - 0.6), 0, 0), 'R': (0.25, -0.24, 1.23 + 0.01 * sn(w)), 'aim': (0.2, -0.2, 1), 'cape': 14 + 5 * sn(w), 'hair': 18 + 6 * sn(w - 0.5), 'sway': 13, 'drag': 0.2}
        ice = []         # 지나간 자리마다 얼음이 돋았다가 뒤로 밀려나며 사그라든다
        for i in range(CRY):
            u = (t + (i * 5 % CRY) / CRY) % 1
            y = (0.42 + 0.14 * sn(i * 2.1)) * (1 if i % 2 else -1)
            x = 0.42 - 1.75 * u
            g = min(1, u / 0.14) * min(1, (1 - u) / 0.3)
            ice.append((math.atan2(y, x), math.hypot(x, y), 0.75 * g * (0.8 + 0.3 * sn(i * 1.3))))
    elif act == 's1':
        i = t * 24
        w = (i - 8) / 16 * W2
        p = K.keys(S1_, min(1, i / 8))
        if i > 8:
            p = {**p, 'chest': (1 + 2.5 * sn(w), -6 + 2 * sn(w), 0), 'head': (-14 + 4 * sn(w), 6 + 6 * sn(w), 3 * sn(2 * w)), 'jaw': 14 + 5 * sn(2 * w), 'L': (0.3 + 0.04 * sn(w), 0.66, 1.62 + 0.06 * sn(w)), 'wL': (-62 + 14 * sn(2 * w), 0, 0), 'cape': 16 + 10 * sn(w), 'hair': 22 + 10 * sn(w), 'grow': 1.0 + 0.12 * sn(w)}
    else:
        ks = {'a1': A1_, 'a2': A2_, 's2': S2_}[act]
        p = K.keys(ks, t)
        b = K.keys(ks, max(0, t - 0.07))
        q = 1 - max(0, (t - 0.9) / 0.1)
        p = {**p, **{n: K.mix(p[n], b[n], q) for n in ('cape', 'hair', 'wL', 'drag')}}
        if act == 'a2' and 0.47 < t < 0.6:
            p['grow'] = 0.0
    fog_pose(B, p, w)
    return frost_mats(B, p, w, ice)


# 죽음: 비명을 지르며 온몸이 허옇게 얼어붙어 금이 가고, 그대로 산산조각 난다
BREAK = 0.42
FALL = [(0, Q0), (0.16, {**Q0, 'root': (-0.04, 0, 0.05), 'base': (-4, 0, 2), 'g1': (-5, 0, 2), 'waist': (-8, 0, 2), 'chest': (-13, 6, 3), 'neck': (-6, 0, 0), 'head': (-14, 0, 10), 'jaw': 26, 'L': (0.26, 0.6, 1.78), 'wL': (-40, 0, 0), 'R': (0.16, -0.6, 1.4), 'aim': (0.2, -0.3, 1), 'cape': 10, 'hair': 14, 'sway': 12}),
        (0.34, {**Q0, 'root': (0.02, 0, -0.08), 'base': (3, 0, -3), 'g1': (3, 0, -3), 'waist': (4, 0, -3), 'chest': (4, -6, -4), 'head': (-22, 6, -8), 'jaw': 30, 'L': (0.42, 0.56, 1.5), 'wL': (-60, 0, 0), 'R': (0.3, -0.52, 1.18), 'aim': (0.1, -0.16, 1), 'wide': 0.08, 'cape': 14, 'hair': 14, 'sway': 6, 'grow': 0.9}),
        (1, {**Q0, 'root': (0.02, 0, -0.08), 'base': (3, 0, -3), 'g1': (3, 0, -3), 'waist': (4, 0, -3), 'chest': (4, -6, -4), 'head': (-22, 6, -8), 'jaw': 30, 'L': (0.42, 0.56, 1.5), 'wL': (-60, 0, 0), 'R': (0.3, -0.52, 1.18), 'aim': (0.1, -0.16, 1), 'wide': 0.08, 'cape': 14, 'hair': 14, 'sway': 6, 'grow': 0.9})]
LOOSE = ['waist', 'chest', 'neck', 'g1', 'base', 'head', 'crown', 'spear', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR'] + [f'fan{i}' for i in range(5)]


def freezable(m):
    """freeze 값을 올리면 허옇게 얼고 금이 간다"""
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    link = nt.links.new
    src = bs.inputs['Base Color'].links[0].from_socket
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'rest'
    nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 7
    nz.inputs['Detail'].default_value = 6
    link(at.outputs['Vector'], nz.inputs['Vector'])
    rp = nt.nodes.new('ShaderNodeValToRGB')
    rp.color_ramp.elements[0].position, rp.color_ramp.elements[1].position = 0.35, 0.7
    rp.color_ramp.elements[0].color, rp.color_ramp.elements[1].color = (0.05, 0.1, 0.22, 1), (0.5, 0.62, 0.82, 1)
    link(nz.outputs['Fac'], rp.inputs['Fac'])
    vo = nt.nodes.new('ShaderNodeTexVoronoi')
    vo.feature = 'DISTANCE_TO_EDGE'
    vo.inputs['Scale'].default_value = 4.5
    link(at.outputs['Vector'], vo.inputs['Vector'])
    cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.elements[0].position, cr.color_ramp.elements[1].position = 0.012, 0.04
    cr.color_ramp.elements[0].color, cr.color_ramp.elements[1].color = (0.9, 0.95, 1, 1), (0, 0, 0, 1)
    link(vo.outputs['Distance'], cr.inputs['Fac'])
    ad = nt.nodes.new('ShaderNodeMix')
    ad.data_type, ad.blend_type = 'RGBA', 'ADD'
    ad.inputs['Factor'].default_value = 1
    link(rp.outputs['Color'], ad.inputs[6])
    link(cr.outputs['Color'], ad.inputs[7])
    mx = nt.nodes.new('ShaderNodeMix')
    mx.name = 'freeze'
    mx.data_type = 'RGBA'
    mx.inputs['Factor'].default_value = 0
    link(src, mx.inputs[6])
    link(ad.outputs[2], mx.inputs[7])
    link(mx.outputs[2], bs.inputs['Base Color'])


def crackable(P, count=84):
    """깨질 몸: 살과 천을 얼음 조각으로 나눈다. 깨지기 전에는 원래 몸처럼 움직인다"""
    B = frost(P)
    rng = np.random.default_rng(5)
    allv = np.concatenate([s[1] for s in B.skins])
    allw = np.concatenate([s[2] for s in B.skins])
    pick = rng.choice(len(allv), 7000, replace=False)
    pv = allv[pick] * np.array((1, 1, 0.8), np.float32)
    seeds = [0]
    d = np.linalg.norm(pv - pv[0], axis=1)
    for _ in range(count - 1):      # 서로 떨어진 점들
        i = int(np.argmax(d * rng.uniform(0.6, 1.0, len(d))))
        seeds.append(i)
        d = np.minimum(d, np.linalg.norm(pv - pv[i], axis=1))
    S = pv[seeds]
    B.bits = [(V(allv[pick[i]].tolist()), allw[pick[i]].copy()) for i in seeds]
    old = len(B.names)
    for i, (c, _) in enumerate(B.bits):
        B.rest[f'x{i}'] = (c - V((0, 0, 0.05)), c + V((0, 0, 0.05)))
        B.names.append(f'x{i}')
    mats, skins = set(), []
    for o, vs, W in B.skins:
        me = o.data
        nl, nf = len(me.loops), len(me.polygons)
        lv, st, tot = np.empty(nl, np.int32), np.empty(nf, np.int32), np.empty(nf, np.int32)
        me.loops.foreach_get('vertex_index', lv)
        me.polygons.foreach_get('loop_start', st)
        me.polygons.foreach_get('loop_total', tot)
        fi = np.repeat(np.arange(nf), tot)
        cen = np.stack([np.bincount(fi, vs[lv, x], nf) for x in range(3)], 1) / tot[:, None]
        cen = cen * np.array((1, 1, 0.8)) + 0.025 * np.sin(cen[:, [1, 2, 0]] * 41)
        ch = np.concatenate([np.argmin(((q[:, None] - S[None]) ** 2).sum(2), 1) for q in np.array_split(cen, max(1, nf // 4000))])
        key = ch[fi].astype(np.int64) * len(vs) + lv
        un, inv = np.unique(key, return_inverse=True)
        vi, vc = (un % len(vs)).astype(int), (un // len(vs)).astype(int)
        nv = vs[vi]
        ca = np.empty(len(vs) * 4, np.float32)
        me.attributes['Col'].data.foreach_get('color', ca)
        ca = ca.reshape(-1, 4)[vi, :3]
        n2 = bpy.data.meshes.new(o.name + '_x')
        n2.vertices.add(len(un))
        n2.vertices.foreach_set('co', nv.ravel())
        n2.loops.add(nl)
        n2.loops.foreach_set('vertex_index', inv.astype(np.int32).ravel())
        n2.polygons.add(nf)
        n2.polygons.foreach_set('loop_start', st)
        n2.polygons.foreach_set('use_smooth', np.ones(nf, bool))
        n2.update(calc_edges=True)
        q = bpy.data.objects.new(o.name + '_x', n2)
        bpy.context.scene.collection.objects.link(q)
        for m in me.materials:
            n2.materials.append(m)
            mats.add(m)
        paint(q, nv, ca)
        if 'Glow' in me.attributes:      # 얼굴에 밴 은은한 빛도 옮긴다
            ga = np.empty(len(vs) * 4, np.float32)
            me.attributes['Glow'].data.foreach_get('color', ga)
            n2.color_attributes.new('Glow', 'FLOAT_COLOR', 'POINT').data.foreach_set('color', ga.reshape(-1, 4)[vi].ravel())
        if o.name.split('.')[0] in ('under', 'over', 'cape'):
            sm = q.modifiers.new('S', 'SOLIDIFY')
            sm.thickness = 0.022
        w2 = np.zeros((len(un), len(B.names)), np.float32)
        w2[np.arange(len(un)), old + vc] = 1
        # 깨지기 전에는 원래 무게로 (금만 보이게) 움직인다
        w1 = np.zeros_like(w2)
        w1[:, :old] = W[vi]
        skins.append([q, nv, w1, w2])
        bpy.data.objects.remove(o)
    B.mats, B.fade = [], []
    B.cold = [(q, q.default_value) for q in {m.name: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'] for m in bpy.data.materials if m.name.split('.')[0] == 'ice' and m.node_tree}.values()]
    for m in mats:
        nt = m.node_tree
        bs = nt.nodes.get('Principled BSDF')
        if bs:
            freezable(m)
            B.mats.append(m)
        q = bs.inputs['Emission Strength'] if bs else next(n for n in nt.nodes if n.type == 'EMISSION').inputs['Strength']
        B.fade.append((q, q.default_value))
    B.two = skins
    B.skins = [[a, b, c] for a, b, c, _ in skins]
    return B


def frost_fall(B, act, t):
    k = max(0.0, min(1.0, (t - 0.06) / 0.28))
    for m in B.mats:
        m.node_tree.nodes['freeze'].inputs['Factor'].default_value = 0.92 * k * k * (3 - 2 * k)
    for q, v0 in B.fade:      # 얼어붙으며 눈빛과 살빛이 꺼진다
        q.default_value = v0 * (1 - 0.94 * k)
    p = K.keys(FALL, min(t, BREAK))
    if t < BREAK:
        j = random.Random(int(t * 1000))
        s = 1.3 * min(1, t / 0.1) * (1 - k * 0.6)
        p = {**p, 'chest': tuple(x + j.uniform(-s, s) for x in p['chest']), 'head': tuple(x + j.uniform(-s, s) for x in p['head'])}
    fog_pose(B, p, W2 * t * 1.5, max(0.0, 1 - t / 0.36))      # 냉기도 잦아든다
    for q, v0 in B.cold:       # 부서지면 얼음 속의 빛도 스러진다
        q.default_value = v0 * (1 - 0.9 * max(0.0, min(1.0, (t - BREAK) / 0.34)))
    M = frost_mats(B, p, 0.4 + 2.0 * min(t, 0.34) / 0.34)
    B.skins = [[a, b, c if t <= BREAK else e] for a, b, c, e in B.two]
    if t <= BREAK:
        return M
    # 조각마다 튀어 올랐다가 떨어진다
    T = np.stack([np.array(M.get(n, Matrix.Identity(4))) for n in B.names])
    items = [(f'x{i}', c, Matrix(np.tensordot(wt, T[:len(wt)], 1).tolist())) for i, (c, wt) in enumerate(B.bits)]
    items += [(n, B.rest[n][0].lerp(B.rest[n][1], 0.5), M[n]) for n in LOOSE]
    items += [(f's{k}_3', B.rest[f's{k}_3'][0].lerp(B.rest[f's{k}_3'][1], 0.5), M[f's{k}_3']) for k in range(DIRS)]
    sec = (t - BREAK) / (1 - BREAK) * 1.15
    rnd = random.Random(31)
    G = dict(M)
    for n, c, m0 in items:
        c0 = m0 @ c
        a = math.atan2(c0.y, c0.x) + rnd.uniform(-0.5, 0.5)
        big = n in LOOSE
        out = rnd.uniform(0.15, 0.75) * (0.55 if big else 1)
        vz = rnd.uniform(0.1, 1.1) * (0.6 if big else 1)
        lie = 0.1 if n == 'head' else 0.06 if big else rnd.uniform(0.015, 0.05)
        ax, spin, yaw = V((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-0.4, 0.4))).normalized(), rnd.uniform(-160, 160), rnd.uniform(-50, 50)
        g = 6.5
        s = max(0.0, sec - 0.12 * rnd.random() * (1 + c0.z * 0.4))
        h = max(0.0, c0.z - lie)
        land = (vz + math.sqrt(vz * vz + 2 * g * h)) / g
        q = min(1.0, s / land)
        z = max(lie, c0.z + vz * s - g * s * s / 2) if s < land else lie
        x = polar(a, out * (min(s, land) + 0.12 * (1 - math.exp(-6 * max(0, s - land)))), 0)
        R0 = m0.to_3x3().normalized()
        if big:
            d = (R0 @ (B.rest[n][1] - B.rest[n][0])).normalized()
            f = V((0.25, -0.35, 0.9)) if n == 'head' else V((0.42, 0.9, 0.03)) if n == 'spear' else V((math.cos(a + 0.7), math.sin(a + 0.7), 0.05))
            Q = d.rotation_difference(f)
        else:       # 얇은 조각은 넓은 면이 바닥에 닿는다
            d = (R0 @ V((c.x, c.y, 0.12))).normalized()
            Q = Matrix.Rotation(math.radians(yaw), 3, 'Z').to_quaternion() @ d.rotation_difference(V((0.12 * math.cos(yaw), 0.12 * math.sin(yaw), 1)))
        R = Matrix.Identity(3).to_quaternion().slerp(Q, q * q * (3 - 2 * q)).to_matrix() @ Matrix.Rotation(math.radians(spin * math.sin(q * math.pi) * 0.6), 3, ax)
        G[n] = Matrix.Translation(V((c0.x, c0.y, 0)) + x + V((0, 0, z))) @ (R @ R0).to_4x4() @ Matrix.Translation(-c)
    G['jaw'] = G['head']
    return G


MOBS = {
    'frost_boss': D(make=frost, pose=frost_pose, fall=(crackable, frost_fall), off=0.75, boss='frostQueen', tall=262, frame=(560, 460, 134), anims=FROST, out=1.5,
                    pal=D(flesh=(0.6, 0.69, 0.84), cloth=(0.006, 0.013, 0.036), gown=(0.01, 0.024, 0.07), rime=(0.09, 0.19, 0.42), lip=(0.12, 0.012, 0.05), brow=(0.02, 0.022, 0.045), shadow=(0.05, 0.07, 0.19), blush=(0.5, 0.54, 0.75), trim=(0.06, 0.1, 0.2), lining=(0.02, 0.03, 0.06), frost=(0.06, 0.14, 0.34), hair=(0.66, 0.74, 0.86), deep=(0.006, 0.011, 0.028), ice=(0.012, 0.024, 0.06), tip=(0.09, 0.18, 0.42), core=(0.12, 0.3, 1.0), frostbite=(0.022, 0.045, 0.12), eye=(0.2, 0.62, 1.0), dead=(0.15, 0.205, 0.31), rim=0.15)),
}
