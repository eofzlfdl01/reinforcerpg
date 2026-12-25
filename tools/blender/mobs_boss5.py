# 5장 필드 보스: 타락의 왕. 황금 왕관이 녹아 얼굴까지 흘러내린 거인 왕. 갈라진 검은 갑옷 틈으로 용암이 비치고,
# 불탄 큰 날개를 망토처럼 접고 있다가 하늘로 솟구칠 때 활짝 편다. 긴 장검은 땅에 짚고 선다
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import necro_minions as NM
import style
from mob_parts import W2, lerp, mul, solid
from mobs_boss4 import paint

V = Vector
D = dict
KING = [('idle', 20), ('walk', 16), ('a1', 16), ('a2', 16), ('s1', 14), ('land', 10), ('s2', 20), ('tired', 10), ('death', 22)]
Z = 1.18
NF = 14                        # 한쪽 날개의 깃 수
LU, LF, LH = 0.27, 0.6, 0.46   # 날개 뼈 길이
ROOT = (-0.13, 0.085, 1.2)
BLADE = 1.08                   # 쥔 자리에서 칼끝까지


# ───────────── 날개 ─────────────
def slerp(a, b, t):
    a, b = V(a).normalized(), V(b).normalized()
    q = a.rotation_difference(b)
    return Matrix.Identity(3).to_quaternion().slerp(q, t).to_matrix() @ a


def wing(s, o, lift, sweep):
    """날개 뼈마디와 깃: o = 편 정도 0~1, lift = 위로 치켜든 각도, sweep = 뒤로 젖힌 각도 (가슴 기준, 쉬는 자세 좌표)"""
    y = 1 if s == 'L' else -1
    R = Matrix.Rotation(math.radians(sweep * y), 3, 'Z') @ Matrix.Rotation(math.radians(lift * y), 3, 'X')
    f = lambda x, a, b: V((x, a * y, b))  # noqa: E731
    e = o * o * (3 - 2 * o)
    du = R @ slerp(f(-0.6, 0.5, -0.12), f(-0.5, 0.75, 0.42), e)
    df = R @ slerp(f(0.06, 0.2, 1), f(-0.18, 0.8, 0.7), e)
    dh = R @ slerp(f(-0.1, 0.16, -1), f(-0.22, 1, 0.06), e)
    p0 = V((ROOT[0], ROOT[1] * y, ROOT[2]))
    p1 = p0 + du * LU
    p2 = p1 + df * LF
    p3 = p2 + dh * LH
    fe = []
    for i in range(NF):
        k = i / (NF - 1)
        at = p1.lerp(p2, 0.12 + 1.76 * k) if k < 0.5 else p2.lerp(p3, (k - 0.5) * 2)
        fold = f(-0.14 - 0.06 * k, -0.02 + 0.13 * k, -1)
        full = slerp(f(-0.22, 0.12, -1), f(-0.24, 1, 0.1), k ** 0.85)
        fe.append((at, (R @ slerp(fold, full, e)).normalized()))
    return (p0, p1, p2, p3), fe


def flen(i):
    k = i / (NF - 1)
    return 0.62 + 0.42 * math.sin(min(1, k * 1.25) * math.pi / 2) - 0.12 * max(0, k - 0.8) / 0.2


def king_rest():
    r = K.human_rest(z=Z, sh=0.25, hip=0.112, arm=1.14, torso=1.04, neck=0.09, spread=0.15)
    hz = r['head'][0][2]
    r['sword'] = r['handR']
    for s in 'LR':      # pd = 어깨 갑옷 (팔을 반만 따라감), ts = 허벅지 앞 판, grip = 칼을 쥔 주먹
        r['pd' + s], r['ts' + s], r['grip' + s] = r['uarm' + s], r['thigh' + s], r['hand' + s]
    r['crown'] = ((0.05, 0, hz + 0.17), (0.04, 0, hz + 0.45))
    bz = r['belly'][0][2]
    r['ap0'], r['ap1'] = ((0.17, 0, bz), (0.21, 0, bz - 0.27)), ((0.21, 0, bz - 0.27), (0.25, 0, bz - 0.5))
    for i in range(len(FLAMES)):
        r[f'fl{i}'] = ((0, 0, 0), (0, 0, 1))
    for s in 'LR':
        p, _ = wing(s, 0.5, 0, 0)
        r['wu' + s], r['wf' + s], r['wh' + s] = (p[0], p[1]), (p[1], p[2]), (p[2], p[3])
        for i in range(NF):
            r[f'q{s}{i}'] = ((0, 0, 0), (0, 0, -flen(i)))
    return r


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


def plume(L, w, mat, P, seed, back=0.0, burn=1.0):
    """불탄 깃 하나: 아래(-Z)로 뻗고 앞(+X)을 본다. 끝은 해지고 잉걸불이 남았다"""
    rnd = np.random.default_rng(seed)
    n, m = 22, 6
    t = np.linspace(0, 1, n + 1)
    x = np.linspace(-1, 1, m + 1)
    wd = w * np.clip(np.minimum(0.32 + t * 3.2, 1), 0, 1) * (1 - np.clip((t - 0.62) / 0.38, 0, 1) ** 2.2 * 0.93)
    tear = np.ones((n + 1, m + 1))
    for _ in range(int(2 + 3 * burn)):       # 찢어진 자리
        a, side = rnd.uniform(0.35, 0.95), rnd.choice([0, m])
        k = np.exp(-((t - a) / 0.025) ** 2) * rnd.uniform(0.35, 0.8)
        tear[:, side] -= k
        tear[:, abs(side - 1)] -= k * 0.45
    X, T = np.meshgrid(x, t)
    Y = X * wd[:, None] * tear + 0.05 * L * np.sin(T * 1.7 + seed) * T
    Zz = -T * L - 0.1 * w * np.abs(X) * 2.2 * (1 - T)
    Xx = back - 0.13 * L * T ** 1.8 - 0.35 * w * X ** 2 + 0.004 * np.sin(T * 60 + np.abs(X) * 9)
    vs = np.stack([Xx, Y, Zz], 2).reshape(-1, 3).astype(np.float32)
    fs = [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(n) for i in range(m)]
    barb = 0.86 + 0.16 * np.sin(T * 60 - np.abs(X) * 6)
    quill = np.exp(-(X / 0.13) ** 2)
    base = np.array(K.rgb(P['feather']))[None, None] * (barb * (1.35 - 0.5 * T))[..., None]
    base = base * (1 - 0.7 * quill[..., None]) + np.array(K.rgb(P['quill']))[None, None] * 0.7 * quill[..., None]
    edge = np.abs(X) ** 6
    e = np.clip((T - 0.66 + 0.1 * np.sin(X * 5 + seed)) / 0.34, 0, 1)
    hot = np.clip(edge * e * 0.9 + np.clip((T - 0.93) / 0.07, 0, 1) * 0.8 + (1 - tear) * 0.8 * (T > 0.5), 0, 1) * burn * (0.55 + 0.45 * np.sin(T * 41 + seed * 2.1 + X * 3))
    gl = np.array(K.rgb(P['ember']))[None, None] * np.clip(hot, 0, 1)[..., None] * 0.8
    o = NM.mesh('plume', vs.tolist(), fs, mat)
    lit(o, vs + rnd.uniform(-2, 2, 3).astype(np.float32), base.reshape(-1, 3), gl.reshape(-1, 3))
    o.modifiers.new('S', 'SOLIDIFY').thickness = 0.006
    return o


def greatsword(P):
    """긴 장검: 쥔 자리가 (0,0,0), 날은 +X, 날 끝선은 ±Z. 이 빠진 검은 날 한가운데로 용암이 흐른다"""
    rnd = np.random.default_rng(4)
    n, m = 60, 8
    t = np.linspace(0, 1, n + 1)
    u = np.linspace(-1, 1, m + 1)
    w = 0.054 * (1 - 0.3 * t) * np.where(t > 0.86, np.sqrt(np.clip((1 - t) / 0.14, 0, 1)) * 0.92 + 0.08 * (1 - t) / 0.14, 1) + 0.02 * np.exp(-(t / 0.035) ** 2)
    U, T = np.meshgrid(u, t)
    chip = np.zeros((n + 1, 2))
    for _ in range(9):
        chip[rnd.integers(6, 54), rnd.integers(0, 2)] = rnd.uniform(0.12, 0.34)
    k = 1 - np.where(U < 0, chip[:, :1], chip[:, 1:]) * np.abs(U) ** 3
    Zz = U * w[:, None] * k
    th = 0.0135 * (1 - 0.5 * T) * (1 - np.abs(U) ** 1.6) + 0.001
    X = 0.115 + T * (BLADE - 0.115)
    wob = np.sin(T * 47) * np.sin(T * 23 + 2) * 0.12
    vein = np.exp(-((U - wob) / 0.12) ** 2) * np.clip(0.6 + 0.6 * np.sin(T * 31) * np.sin(T * 13 + 1), 0, 1) * np.clip((0.93 - T) / 0.1, 0, 1)
    hotedge = np.abs(U) ** 14 * (0.2 + 0.8 * T)
    c = np.array(K.rgb(P['blade']))[None, None] * (0.75 + 0.35 * np.sin(T * 70 + U * 6) * 0.3 + 1.1 * np.abs(U) ** 5)[..., None]
    gl = np.array(K.rgb(P['lava']))[None, None] * np.clip(vein * 1.0 + hotedge * 0.35, 0, 1.0)[..., None]
    mat = glow(K.flesh_mat('blade', noise=14, mix=0.4, bump=0.5, rough=0.35, spec=0.6))
    for sg in (1, -1):
        vs = np.stack([X, th * sg, Zz], 2).reshape(-1, 3).astype(np.float32)
        fs = [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(n) for i in range(m)]
        o = NM.mesh('blade', vs.tolist(), fs if sg < 0 else [f[::-1] for f in fs], mat)
        lit(o, vs, c.reshape(-1, 3), gl.reshape(-1, 3))
    gm, wrap = solid('gold', P['gold'], rough=0.38), solid('grip', P['leather'], noise_scale=22)
    C.limb(V((-0.27, 0, 0)), V((0.1, 0, 0)), 0.0165, 0.019, wrap, sub=0, verts=10)
    for x in (-0.26, -0.13, 0.0, 0.085):
        C.limb(V((x - 0.007, 0, 0)), V((x + 0.007, 0, 0)), 0.0215, 0.0215, gm, sub=0, verts=10)
    for y in (1, -1):      # 날 쪽으로 휜 코등이
        C.chain([V((0.1, 0, 0)), V((0.1, 0, 0.09 * y)), V((0.125, 0, 0.17 * y)), V((0.185, 0, 0.225 * y))], [0.029, 0.023, 0.019, 0.006], gm)
        C.chain([V((0.11, 0, 0.1 * y)), V((0.07, 0, 0.145 * y)), V((0.03, 0, 0.16 * y))], [0.014, 0.01, 0.003], gm)
    C.ball(V((0.112, 0, 0)), 0.034, gm, scale=(1, 0.8, 1.15), sub=1)
    for y in (1, -1):
        C.ball(V((0.114, 0.026 * y, 0)), 0.0135, C.emission('glowgem', P['ember'], 1.1), scale=(1, 0.5, 1.2), sub=1)
    C.ball(V((-0.295, 0, 0)), 0.032, gm, scale=(1.15, 1, 1), sub=1)
    C.limb(V((-0.31, 0, 0)), V((-0.365, 0, 0)), 0.016, 0.002, gm, sub=0, verts=6)


FLAMES = [(0.15 + 0.86 * i / 17, 1 if i % 2 else -1, (1.0, 0.6, 1.25, 0.75, 0.9, 1.4, 0.65)[i % 7]) for i in range(18)]     # 칼날을 따라 붙은 불꽃 (칼자루에서 거리, 어느 쪽 날, 크기)


def fire_mat():
    """가장자리가 비치는 불꽃"""
    m = P_.flames('glowfire', 1.15)
    nt = m.node_tree
    e, o = [n for n in nt.nodes if n.type == 'EMISSION'][0], [n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'][0]
    lw, tr, mx, a = nt.nodes.new('ShaderNodeLayerWeight'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeMixShader'), nt.nodes.new('ShaderNodeMath')
    lw.inputs['Blend'].default_value = 0.5
    a.operation = 'MULTIPLY_ADD'
    a.use_clamp = True
    a.inputs[1].default_value, a.inputs[2].default_value = -1.5, 1.05
    nt.links.new(lw.outputs['Facing'], a.inputs[0])
    nt.links.new(a.outputs[0], mx.inputs[0])
    nt.links.new(tr.outputs[0], mx.inputs[1])
    nt.links.new(e.outputs[0], mx.inputs[2])
    nt.links.new(mx.outputs[0], o.inputs[0])
    return m


def tongue(mat, P, seed):
    """불꽃 혀 하나: 위(+Z)로 1칸, 납작하고 끝이 휜다"""
    n, m, vs, fs, cs = 12, 6, [], [], []
    a, b = np.array(K.rgb(P['lava'])), np.array(K.rgb(P['deep']))
    for j in range(n + 1):
        t = j / n
        r = 0.2 * math.sin(math.pi * min(1, t * 1.02 + 0.04) ** 0.62) * (1 - 0.3 * t)
        cx = 0.13 * math.sin(t * 3.6 + seed) * t
        for i in range(m):
            g = i / m * W2
            vs.append((cx + r * math.cos(g), 0.45 * r * math.sin(g), t - 0.08))
            cs.append(a * (1 - t) ** 1.2 + b * (1 - (1 - t) ** 1.2) * (1 - 0.6 * t))
    fs = [(j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i) for j in range(n) for i in range(m)]
    o = NM.mesh('tongue', vs, fs, mat)
    paint(o, np.array(vs, np.float32), np.array(cs, np.float32))
    return o


def lame(B, bone, f, nu, nv, col, gold, mat, rim=(1, 1), edge=0.13, seed=0, bands=()):
    """두드려 편 갑옷 판 한 장: f(u, v) = 자리 (u -1~1, v 0 위 ~ 1 아래). 아래쪽과 옆 가장자리에 금테. rim = (아래, 옆)"""
    vs, cs, fs = [], [], []
    c0, g0 = np.array(K.rgb(col)), np.array(K.rgb(gold))
    rnd = np.random.default_rng(seed)
    k1, k2 = rnd.uniform(5, 11), rnd.uniform(0, 6)
    for j in range(nv + 1):
        v = j / nv
        for i in range(nu + 1):
            u = i / nu * 2 - 1
            vs.append(f(u, v))
            g = max((v > 1 - edge) * rim[0], (abs(u) > 1 - edge * 0.55) * rim[1])
            if any(abs(v - q) < 0.045 for q in bands) or (bands and abs(u) < 0.045):
                g = 1
            wear = 0.78 + 0.22 * math.sin(u * k1 + v * 7 + k2) * math.sin(u * 17 - v * 5)
            lip = 0.55 if g == 0 and (v > 1 - edge * 1.5 or (rim[1] and abs(u) > 1 - edge * 0.85)) else 1.0
            cs.append((g0 * g + c0 * (1 - g) * (0.7 + 0.5 * v) * lip) * wear)
    n = nu + 1
    fs = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(nv) for i in range(nu)]
    va = np.array([tuple(p) for p in vs], np.float32)
    with B.rigid(bone):
        o = NM.mesh('lame', va.tolist(), fs, mat)
        paint(o, va, np.array(cs, np.float32))
        o.modifiers.new('S', 'SOLIDIFY').thickness = 0.011
    return o


# ───────────── 몸 ─────────────
def king(P):
    B = K.Body(king_rest())
    J = B.rest
    rnd = random.Random(9)
    plate = P_.cracks(K.flesh_mat('plate', noise=8, mix=0.5, bump=0.55, rough=0.42, spec=0.55), P['lava'], strength=0.8, scale=6.5, width=0.026)
    gmat = K.flesh_mat('goldplate', noise=10, mix=0.5, bump=0.45, rough=0.36, spec=0.65)
    skin = K.flesh_mat('ashskin', noise=10, mix=0.5, bump=0.8, rough=0.75, spec=0.12)
    iron, gold, sk = P['iron'], P['gold'], P['flesh']
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    H = nz - cz
    # ── 몸통 갑옷: 가운데가 솟은 가슴판, 마디진 배 갑옷, 등판
    B.col = iron
    B.ell('chest', (0.005, 0, cz + H * 0.52), (0.158, 0.232, H * 0.66), k=0.03)
    B.cone('chest', (-0.03, -0.2, nz - 0.06), (-0.03, 0.2, nz - 0.06), 0.085, 0.085, k=0.05)
    for y in (1, -1):
        B.ell('chest', (0.095, 0.09 * y, cz + H * 0.62), (0.075, 0.115, H * 0.34), rot=(14 * y, -14, 0), k=0.014)
        B.cone('chest', (0.165, 0.02 * y, nz - 0.055), (0.15, 0.17 * y, cz + H * 0.86), 0.013, 0.011, k=0.006, col=gold)
        B.cone('chest', (0.178, 0.01 * y, cz + H * 0.32), (0.085, 0.2 * y, cz + H * 0.2), 0.013, 0.011, k=0.006, col=gold)
    B.cone('chest', (0.17, 0, nz - 0.06), (0.185, 0, cz + 0.02), 0.014, 0.016, k=0.01, col=gold)
    B.cone('belly', (0.0, 0, bz), (0.0, 0, cz + 0.04), 0.118, 0.13, k=0.03, col=mul(iron, 0.6))
    B.cone('neck', (-0.005, 0, nz - 0.03), (0.01, 0, nz + 0.035), 0.108, 0.082, k=0.02)
    B.build('cuirass', cell=0.0122, mat=plate, ao=(0.026, 1.05), ridge=(0.022, 1.7))
    for i in range(30):     # 목가리개와 허리띠의 금테
        a0, a1 = i / 30 * W2, (i + 1) / 30 * W2
        B.cone('neck', (0.01 + 0.09 * math.cos(a0), 0.09 * math.sin(a0), nz + 0.045 + 0.012 * math.cos(a0)), (0.01 + 0.09 * math.cos(a1), 0.09 * math.sin(a1), nz + 0.045 + 0.012 * math.cos(a1)), 0.0115, 0.0115, k=0.006, col=gold)
        for z, w in ((bz + 0.02, 0.022), (bz - 0.022, 0.016)):
            B.cone('pelvis', (0.012 + 0.142 * math.cos(a0), 0.175 * math.sin(a0), z), (0.012 + 0.142 * math.cos(a1), 0.175 * math.sin(a1), z), w, w, k=0.006, col=mul(gold, rnd.uniform(0.75, 1.1)))
    B.ell('pelvis', (0.165, 0, bz), (0.03, 0.058, 0.055), k=0.01, col=gold)
    B.build('trim', cell=0.0098, mat=gmat, ao=(0.018, 1.0), ridge=(0.018, 1.0))
    with B.rigid('pelvis'):
        C.ball((0.196, 0, bz), 0.018, C.emission('glowbelt', P['ember'], 1.0), scale=(0.5, 1, 1.3), sub=1)
    # ── 배: 뾰족하게 겹친 판 네 장
    for i in range(4):
        z0 = cz + 0.05 - i * 0.052
        f = lambda u, v, z0=z0, i=i: V((0.012 + (0.148 - 0.007 * i + 0.016 * v) * math.cos(u * math.pi), (0.185 - 0.008 * i + 0.016 * v) * math.sin(u * math.pi), z0 - 0.07 * v - 0.028 * v * math.exp(-(u * math.pi / 0.4) ** 2)))  # noqa: E731
        lame(B, 'chest' if i == 0 else 'belly' if i < 3 else 'pelvis', f, 40, 6, iron, gold, plate, rim=(1, 0), edge=0.17, seed=i)
    # ── 목 뒤로 높이 선 깃
    f = lambda u, v: V((-0.02 - (0.115 + 0.075 * (1 - v)) * math.cos(u * 1.75), (0.125 + 0.07 * (1 - v)) * math.sin(u * 1.75), nz - 0.05 + (0.235 - 0.1 * abs(u) ** 1.6 + 0.03 * (1 - min(1, abs(u) * 6))) * (1 - v)))  # noqa: E731
    lame(B, 'chest', lambda u, v: f(u, 1 - v), 30, 8, iron, gold, plate, edge=0.1, seed=9)
    # ── 어깨: 겹겹의 판과 위로 솟은 뿔
    horn = solid('horn', mul(iron, 1.5), rough=0.4, noise_scale=14, bump=0.7)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        big = 1.32 if s == 'L' else 1.18
        B.cone('uarm' + s, a, b, 0.066, 0.052, k=0.02)
        B.ell('uarm' + s, a.lerp(b, 0.5), (0.064, 0.064, 0.09), k=0.02)
        for i in range(4):
            p0, p1 = ((-52, 32), (4, 60), (34, 86), (60, 112))[i]
            q = (1.14, 1.05, 0.96, 0.87)[i] * big

            def f(u, v, p0=p0, p1=p1, q=q, i=i):
                g = u * (1.12, 1.3, 1.3, 1.2)[i]
                h = math.radians(p0 + (p1 - p0 + 9 * (1 - abs(u))) * v)
                r = q * (1 + 0.1 * v ** 3)
                return a + V((0.155 * r * math.sin(g), (0.012 + 0.158 * r * math.cos(g) * math.sin(h)) * y, 0.0 + 0.135 * r * math.cos(g * 0.8) * math.cos(h)))
            lame(B, 'pd' + s, f, 30, 16 if i == 0 else 9, mul(iron, 1.25 - 0.1 * i), gold, plate, edge=0.14, seed=20 + i, bands=(0.52,) if i == 0 else ())
        B.build('rerebrace' + s, cell=0.0112, mat=plate, ao=(0.022, 1.05), ridge=(0.02, 1.7))
        with B.rigid('pd' + s):
            for i, (x, L, out) in enumerate(((0.075, 0.17, 0.5), (0.0, 0.27, 0.55), (-0.08, 0.2, 0.45))):
                p = a + V((x, 0.05 * y, 0.125 * big - 0.02))
                d = V((x * 0.8, out * y, 1)).normalized()
                L *= big
                C.chain([p, p + d * L * 0.35 + V((0, 0.02 * y, 0)), p + d * L * 0.7 + V((0, 0.012 * y, 0)), p + d * L + V((0, -0.045 * y, 0.02))], [0.031, 0.024, 0.014, 0.0015], horn, joints=False)
        a, b = J['farm' + s]
        d = (b - a).normalized()
        B.ell('farm' + s, a, (0.056, 0.055, 0.052), k=0.01, col=mul(iron, 1.15))
        B.cone('farm' + s, a, b, 0.047, 0.036, k=0.012)
        B.cone('farm' + s, a.lerp(b, 0.55), b - d * 0.01, 0.041, 0.052, k=0.01, col=mul(iron, 1.1))
        for q, w in ((0.18, 0.055), (0.93, 0.056)):
            p = a.lerp(b, q)
            sd = d.cross(V((1, 0, 0))).normalized()
            fw = sd.cross(d)
            for i in range(12):
                g0, g1 = i / 12 * W2, (i + 1) / 12 * W2
                B.cone('farm' + s, p + (sd * math.cos(g0) + fw * math.sin(g0)) * w * 0.88, p + (sd * math.cos(g1) + fw * math.sin(g1)) * w * 0.88, 0.0095, 0.0095, k=0.005, col=gold)
        B.build('vambrace' + s, cell=0.0098, mat=plate, ao=(0.018, 1.0), ridge=(0.017, 1.6))
        with B.rigid('farm' + s):
            C.chain([a + V((-0.02, 0.02 * y, 0)), a + V((-0.075, 0.03 * y, 0.03)), a + V((-0.1, 0.035 * y, 0.085))], [0.026, 0.016, 0.0015], horn, joints=False)
        # ── 다리: 허벅지판, 무릎 뿔, 정강이받이, 뾰족한 쇠신
        a, b = J['thigh' + s]
        c = J['shin' + s][1]
        B.cone('thigh' + s, a, b, 0.088, 0.06, k=0.02, col=mul(iron, 0.8))
        for i in range(3):
            B.ell('thigh' + s, a.lerp(b, 0.12 + 0.24 * i) + V((0.04, 0.03 * y, 0)), (0.078 - 0.006 * i, 0.088 - 0.008 * i, 0.062), rot=(-8 * y, -8, 0), k=0.006, col=mul(iron, 1.15 - 0.08 * i))
        B.ell('shin' + s, b + V((0.022, 0, 0)), (0.056, 0.056, 0.06), k=0.008, col=mul(iron, 1.2))
        B.cone('shin' + s, b, c, 0.055, 0.042, k=0.015)
        B.cone('shin' + s, b + V((0.05, 0, -0.03)), c + V((0.036, 0, 0.02)), 0.018, 0.014, k=0.012, col=mul(iron, 1.25))
        B.cone('shin' + s, c.lerp(b, 0.22), c, 0.046, 0.058, k=0.012)
        t = J['foot' + s][1]
        B.cone('foot' + s, V((c.x - 0.04, c.y, 0.034)), V((c.x + 0.04, c.y, 0.04)), 0.036, 0.044, k=0.02)
        B.cone('foot' + s, c + V((0.02, 0, -0.02)), V((t.x + 0.02, t.y, 0.028)), 0.044, 0.026, k=0.02, col=mul(iron, 1.1))
        B.cone('foot' + s, V((t.x + 0.01, t.y, 0.026)), V((t.x + 0.085, t.y, 0.03)), 0.027, 0.006, k=0.01, col=mul(iron, 1.3))
        B.build('greave' + s, cell=0.0112, mat=plate, ao=(0.022, 1.0), ridge=(0.02, 1.6))
        with B.rigid('shin' + s):
            C.chain([b + V((0.06, 0, 0.0)), b + V((0.11, 0.01 * y, 0.05)), b + V((0.12, 0.015 * y, 0.12))], [0.022, 0.013, 0.002], horn, joints=False)
    # ── 불에 그슬린 붉은 옷자락과 허리판
    cloth = P_.cloth_mat()
    P_.skirt(B, [(bz - 0.0, 0.135, 0.165, 0), (bz - 0.12, 0.16, 0.2, 0), (bz - 0.36, 0.2, 0.245, -0.01), (bz - 0.62, 0.23, 0.28, -0.03)], P['cloth'], cloth, folds=9, jag=0.4, seed=6, depth=0.14, dirt=P['char'])
    for j in (2, 1, 0):      # 허리에서 늘어진 판: 세 겹, 앞 가운데는 비워 붉은 옷자락이 보인다
        for y in (1, -1):
            for i, g0 in enumerate((0.72, 1.45, 2.2)):
                def f(u, v, g0=g0, j=j, y=y):
                    g = (g0 + u * (0.4 - 0.05 * v)) * y
                    k = 0.05 * (j + v)
                    return V((0.012 + (0.162 + k * 1.2 + 0.03 * v * v) * math.cos(g), (0.196 + k * 1.2 + 0.03 * v * v) * math.sin(g), bz - 0.02 - 0.105 * j - (0.115 + 0.035 * (1 - abs(u))) * v))
                lame(B, ('ts' + ('L' if y > 0 else 'R')) if i < 2 else 'pelvis', f, 12, 6, mul(iron, (1.25, 1.1, 0.95)[j]), gold, plate, edge=0.13, seed=40 + j * 7 + i)
    for i in range(9):       # 앞에 늘어뜨린 금빛 가림천의 무늬 판
        z = bz - 0.05 - i * 0.05
        x = 0.182 + i * 0.0085
        B.cone('ap0' if i < 5 else 'ap1', (x, -0.036 + 0.002 * i, z), (x, 0.036 - 0.002 * i, z), 0.0165, 0.0165, k=0.004, col=mul(gold, 0.8 if i % 2 else 1.05))
        B.cone('ap0' if i < 5 else 'ap1', (x, 0, z), (x, 0, z - 0.05), 0.012, 0.012, k=0.004, col=mul(gold, 0.7))
    B.build('apron', cell=0.0098, mat=gmat, ao=(0.018, 1.0), ridge=(0.018, 1.0))
    # ── 손: 쇠장갑
    K.fist(B, 'L', mul(iron, 1.35), plate, size=1.5, cell=0.0085)
    i0, i1 = B.names.index('handL'), B.names.index('gripL')
    W = B.skins[-1][2]
    W[:, i1] += W[:, i0]
    W[:, i0] = 0
    K.hand(B, 'L', mul(iron, 1.35), plate, horn, size=1.6, claw=0.06, curl=0.5, spread=0.36, cell=0.0085, thick=1.1)
    g = K.fist(B, 'R', mul(iron, 1.35), plate, size=1.5, cell=0.0085)
    B.grip = g
    with B.rigid('sword'):
        before = set(bpy.context.scene.objects)
        greatsword(P)
        bpy.context.view_layer.update()
        for o in set(bpy.context.scene.objects) - before:
            o.matrix_world = Matrix.Translation(g) @ o.matrix_world
    fire = fire_mat()
    for i in range(len(FLAMES)):
        with B.rigid(f'fl{i}'):
            tongue(fire, P, i * 1.7)
    # ── 날개
    feather = glow(K.flesh_mat('feather', noise=9, mix=0.4, bump=0.18, rough=0.55, spec=0.35))
    for s, y in (('L', 1), ('R', -1)):
        (p0, p1, p2, p3), _ = wing(s, 0.5, 0, 0)
        B.col = mul(sk, 0.5)
        B.cone('chest', (-0.1, 0.05 * y, ROOT[2]), p0, 0.05, 0.05, k=0.03)
        B.cone('wu' + s, p0, p1, 0.05, 0.04, k=0.03)
        B.cone('wf' + s, p1, p2, 0.04, 0.032, k=0.025)
        B.cone('wh' + s, p2, p3, 0.034, 0.012, k=0.025)
        B.ell('wf' + s, p2, (0.044, 0.044, 0.044), k=0.02)
        B.build('wingarm' + s, cell=0.0105, mat=skin, ao=(0.02, 0.9), ridge=(0.018, 0.9), blend=0.04)
        with B.rigid('wf' + s):
            u = (p2 - p1).normalized()
            C.chain([p2, p2 + u * 0.07 + V((0.03, 0, 0)), p2 + u * 0.12 + V((0.1, 0, 0))], [0.026, 0.016, 0.002], horn)
        for i in range(NF):
            with B.rigid(f'q{s}{i}'):
                L = flen(i)
                plume(L, 0.062 + 0.012 * math.sin(i / (NF - 1) * math.pi), feather, P, i * 7 + (0 if y > 0 else 3), back=-0.012 * (i % 2))
                plume(L * 0.52, 0.06, feather, P, i * 11 + 50, back=0.022 + 0.008 * (i % 2), burn=0.35)
                plume(L * 0.27, 0.052, feather, P, i * 13 + 90, back=0.044 + 0.006 * (i % 2), burn=0.0)
    face(B, P, hz, skin, gmat)
    return B


def face(B, P, hz, skin, gmat):
    """잿빛 늙은 왕: 움푹 팬 눈에서 불이 타고, 녹은 황금이 이마에서 볼로 흘러 굳었다"""
    sk, ash, gold = P['flesh'], P['ash'], P['gold']
    c = lambda x, y, z: V((0.045 + x, y, hz + 0.1 + z))  # noqa: E731
    B.col = sk
    B.cone('neck', (0.005, 0, hz - 0.08), (0.03, 0, hz + 0.05), 0.056, 0.05, k=0.03)
    B.ell('head', c(-0.012, 0, 0.03), (0.098, 0.082, 0.1), k=0.02)
    B.cone('head', c(0.077, -0.045, 0.026), c(0.077, 0.045, 0.026), 0.02, 0.02, k=0.016)
    B.ell('head', c(0.05, 0, -0.045), (0.052, 0.05, 0.045), k=0.02)
    B.path('head', [c(0.088, 0, 0.022), c(0.106, 0, -0.012), c(0.114, 0, -0.034)], [0.011, 0.0125, 0.016], k=0.01)
    for y in (1, -1):
        B.cone('head', c(0.075, 0.048 * y, -0.022), c(0.012, 0.079 * y, -0.004), 0.0165, 0.015, k=0.014)
        B.cone('head', c(0.082, 0.012 * y, 0.03), c(0.07, 0.056 * y, 0.038), 0.0135, 0.0115, k=0.008, col=mul(sk, 0.8))
        B.ell('head', c(0.094, 0.033 * y, 0.002), (0.024, 0.021, 0.0155), k=0.012, op='-')
        B.ell('head', c(0.072, 0.052 * y, -0.056), (0.022, 0.016, 0.026), k=0.016, op='-')
    B.ell('jaw', c(0.042, 0, -0.088), (0.052, 0.046, 0.03), k=0.014)
    for y in (1, -1):
        B.ell('head', c(0.085, 0.033 * y, 0.0), (0.03, 0.027, 0.02), k=0.02, op='paint', col=mul(sk, 0.22))
    B.build('face', cell=0.0062, mat=skin, ao=(0.014, 1.0), ridge=(0.012, 0.8), blend=0.012)
    eye = C.emission('eyeking', P['eye'], 2.0)
    with B.rigid('head'):
        for y in (1, -1):
            C.ball(c(0.0745, 0.033 * y, 0.001), 0.0125, eye, scale=(0.7, 1.15, 0.85), sub=1)
    # 재가 된 긴 머리와 수염
    B.col = ash
    B.ell('head', c(-0.03, 0, 0.012), (0.1, 0.092, 0.105), k=0.02, fur=0.2)
    B.ell('head', c(0.075, 0, -0.02), (0.075, 0.075, 0.105), k=0.012, op='-')
    B.build('hair', cell=0.0085, mat=skin, ao=(0.014, 0.8), ridge=(0.014, 0.6))
    hm = K.flesh_mat('ashhair', noise=22, mix=0.4, bump=0.3, rough=0.75, spec=0.15)
    B.tufts(420, lambda b: (-0.22, b[1] * 2.4, -1), hm, width=0.0075, seed=4, dark=0.45, tip=0.8, jitter=0.14, lift=0.12)
    B.cone('jaw', c(0.05, 0, -0.1), c(0.085, 0, -0.2), 0.042, 0.026, k=0.02, fur=0.12)
    B.cone('jaw', c(0.085, 0, -0.2), c(0.115, 0, -0.32), 0.026, 0.008, k=0.02, fur=0.1)
    for y in (1, -1):
        B.cone('jaw', c(0.012, 0.072 * y, -0.045), c(0.055, 0.03 * y, -0.12), 0.017, 0.022, k=0.016, fur=0.1)
        B.cone('head', c(0.103, 0.006 * y, -0.055), c(0.075, 0.046 * y, -0.085), 0.0105, 0.007, k=0.008, fur=0.05)
    B.build('beard', cell=0.0075, mat=skin, ao=(0.012, 0.8), ridge=(0.012, 0.6), blend=0.012)
    B.tufts(300, lambda b: (0.22, b[1] * 0.4, -1), hm, width=0.0065, seed=7, dark=0.45, tip=0.75, jitter=0.12, lift=0.1)
    # 이마에서 흘러내린 황금
    B.col = gold
    for pts, r in (([(0.083, 0.012, 0.062), (0.1, 0.014, 0.032), (0.106, 0.012, 0.0), (0.113, 0.011, -0.03)], (0.013, 0.01, 0.0085, 0.0105)), ([(0.07, 0.05, 0.066), (0.078, 0.058, 0.03), (0.068, 0.062, -0.012), (0.066, 0.058, -0.05), (0.062, 0.05, -0.085)], (0.016, 0.012, 0.011, 0.01, 0.012)),
                   ([(0.074, -0.046, 0.066), (0.084, -0.052, 0.036), (0.074, -0.058, 0.0), (0.07, -0.055, -0.022)], (0.015, 0.0115, 0.0095, 0.012)), ([(0.03, -0.076, 0.06), (0.03, -0.084, 0.01), (0.026, -0.082, -0.05)], (0.015, 0.011, 0.012)), ([(0.02, 0.078, 0.06), (0.024, 0.086, 0.02), (0.02, 0.086, -0.02)], (0.014, 0.01, 0.012))):
        B.path('head', [c(*p) for p in pts], r, k=0.007)
    B.build('drip', cell=0.0052, mat=gmat, ao=(0.01, 0.7), ridge=(0.01, 0.8))
    # 왕관: 삐죽삐죽 높은 가시, 몇 개는 부러지고 녹았다
    q = lambda a, z, k=1.0: c(-0.006 + 0.1 * k * math.cos(a), 0.09 * k * math.sin(a), z)  # noqa: E731
    for i in range(28):
        a0, a1 = i / 28 * W2, (i + 1) / 28 * W2
        for z, w in ((0.07, 0.015), (0.092, 0.013)):
            B.cone('crown', q(a0, z), q(a1, z), w, w, k=0.006, col=mul(gold, 0.85 + 0.25 * (i % 2)))
    B.build('band', cell=0.0068, mat=gmat, ao=(0.012, 0.9), ridge=(0.012, 1.0))
    gm = solid('crowngold', gold, rough=0.36, noise_scale=16, bump=0.6)
    with B.rigid('crown'):
        for i in range(11):
            a = (i - 5) / 11 * W2
            L = (0.29, 0.17, 0.235, 0.15, 0.21, 0.13)[abs(i - 5)]
            if i in (2, 8):
                L *= 0.45
            p = q(a, 0.09)
            d = V((math.cos(a) * 0.3 - 0.06, math.sin(a) * 0.34, 1)).normalized()
            C.chain([p, p + d * L * 0.5, p + d * L + V((-0.02, 0, 0))], [0.021, 0.0135, 0.0015 if i not in (2, 8) else 0.009], gm, joints=False)
            if i % 2:
                C.ball(q(a, 0.082, 1.12), 0.0085, C.emission('glowruby', P['ember'], 1.2), scale=(0.7, 1, 1.3), sub=1)


# ───────────── 자세 ─────────────
FT = {'L': (0.09, 0.19, 0.085), 'R': (-0.08, -0.19, 0.085)}
Q0 = dict(root=(-0.02, 0, -0.03), pelvis=(0, 0, 0), belly=(1, 0, 0), chest=(3, 0, 0), neck=(4, 0, 0), head=(-6, 3, 0), jaw=2, L=(0.3, 0.3, 1.0), R=(0.37, -0.03, 1.1), eL=(-0.5, 0.8, -0.9), eR=(-0.5, -0.8, -0.9),
          wL=(0, 0, 0), aim=(0.02, 0.02, -1), edge=(0, 1, 0), two=1.0, slide=-0.16, feet=FT, toes=(0, 0), wing=(0.0, 0, 0), sway=2.0)
# aim = 칼끝 쪽, edge = 날이 향하는 쪽, two = 왼손도 쥠, wing = (편 정도, 치켜듦, 뒤로 젖힘)
F1 = {'L': (0.24, 0.2, 0.085), 'R': (-0.22, -0.2, 0.085)}
F2 = {'L': (0.46, 0.17, 0.085), 'R': (-0.34, -0.2, 0.085)}
A1_ = [(0, Q0),
       (0.32, {**Q0, 'root': (-0.08, -0.03, -0.07), 'pelvis': (2, -18, 0), 'belly': (2, -12, 0), 'chest': (2, -28, 4), 'head': (-4, 42, 0), 'jaw': 10, 'R': (-0.16, -0.5, 1.14), 'eR': (-0.6, -1, 0.1), 'aim': (-0.75, -0.75, 0.4), 'edge': (0.75, -0.75, 0), 'feet': F1, 'wing': (0.4, 6, 0)}),
       (0.46, {**Q0, 'root': (-0.1, -0.04, -0.09), 'pelvis': (2, -22, 0), 'belly': (2, -15, 0), 'chest': (1, -34, 6), 'head': (-4, 50, 0), 'jaw': 18, 'R': (-0.22, -0.48, 1.18), 'eR': (-0.6, -1, 0.1), 'aim': (-0.88, -0.55, 0.48), 'edge': (0.6, -0.85, 0), 'feet': F1, 'wing': (0.55, 14, -6)}),
       (0.52, {**Q0, 'root': (0.0, -0.02, -0.11), 'pelvis': (4, -10, 0), 'belly': (4, -6, 0), 'chest': (5, -14, 1), 'head': (-10, 22, 0), 'jaw': 28, 'R': (0.26, -0.44, 1.08), 'eR': (-0.4, -1, 0.2), 'aim': (0.3, -0.95, 0.18), 'edge': (0.95, 0.3, 0), 'feet': F1, 'wing': (0.58, 4, 10)}),
       (0.58, {**Q0, 'root': (0.12, 0, -0.12), 'pelvis': (6, 2, 0), 'belly': (6, 3, 0), 'chest': (8, 6, -4), 'head': (-16, -6, 0), 'jaw': 34, 'R': (0.55, -0.16, 1.0), 'eR': (-0.2, -1, 0.3), 'aim': (0.97, 0.12, -0.14), 'edge': (-0.1, 0.95, 0), 'feet': F1, 'wing': (0.6, -8, 26)}),
       (0.7, {**Q0, 'root': (0.13, 0.02, -0.11), 'pelvis': (6, 10, 0), 'belly': (6, 8, 0), 'chest': (7, 16, -5), 'head': (-14, -22, 0), 'jaw': 22, 'R': (0.4, 0.2, 1.02), 'eR': (0.1, -1, 0.2), 'aim': (0.12, 1, 0.1), 'edge': (-1, 0.2, 0), 'feet': F1, 'wing': (0.5, -14, 18)}),
       (0.8, {**Q0, 'root': (0.1, 0.02, -0.09), 'pelvis': (4, 9, 0), 'belly': (4, 7, 0), 'chest': (5, 14, -4), 'head': (-12, -18, 0), 'jaw': 10, 'R': (0.4, 0.17, 1.06), 'eR': (0, -1, 0.1), 'aim': (0.25, 0.95, -0.3), 'edge': (-0.8, 0.4, 0), 'feet': F1, 'wing': (0.35, -8, 8)}),
       (1, Q0)]
A2_ = [(0, Q0),
       (0.34, {**Q0, 'root': (-0.14, 0, -0.08), 'pelvis': (0, -22, 0), 'belly': (0, -14, 0), 'chest': (0, -24, 0), 'head': (-4, 52, 0), 'jaw': 8, 'R': (-0.08, -0.36, 1.2), 'eR': (-1, -0.7, 0.2), 'aim': (1, 0.1, -0.02), 'edge': (0, 0.2, 1), 'feet': F1, 'wing': (0.35, 10, 0)}),
       (0.48, {**Q0, 'root': (-0.18, 0, -0.1), 'pelvis': (0, -26, 0), 'belly': (0, -16, 0), 'chest': (0, -28, 0), 'head': (-4, 60, 0), 'jaw': 14, 'R': (-0.17, -0.38, 1.22), 'eR': (-1, -0.7, 0.2), 'aim': (1, 0.1, -0.03), 'edge': (0, 0.2, 1), 'feet': F1, 'wing': (0.5, 22, -8)}),
       (0.6, {**Q0, 'root': (0.3, 0, -0.17), 'pelvis': (8, 4, 0), 'belly': (9, 5, 0), 'chest': (12, 10, 0), 'neck': (0, 0, 0), 'head': (-26, -14, 0), 'jaw': 34, 'R': (0.92, -0.1, 1.04), 'eR': (0, -1, -0.2), 'aim': (1, 0.0, -0.07), 'edge': (0, 0.2, 1), 'feet': F2, 'wing': (0.75, -4, 48)}),
       (0.76, {**Q0, 'root': (0.3, 0, -0.165), 'pelvis': (7, 4, 0), 'belly': (8, 5, 0), 'chest': (11, 10, 0), 'neck': (0, 0, 0), 'head': (-24, -14, 0), 'jaw': 22, 'R': (0.9, -0.1, 1.03), 'eR': (0, -1, -0.2), 'aim': (1, 0.0, -0.07), 'edge': (0, 0.2, 1), 'feet': F2, 'wing': (0.6, -10, 36)}),
       (1, Q0)]
# 솟구치기·주문: 웅크렸다가 칼을 하늘로 치켜들며 날개를 활짝 편다
UPF = {'L': (0.05, 0.16, 0.24), 'R': (-0.16, -0.16, 0.18)}
S1_ = [(0, Q0),
       (0.26, {**Q0, 'root': (-0.02, 0, -0.24), 'pelvis': (10, 0, 0), 'belly': (12, 0, 0), 'chest': (16, 0, 0), 'head': (-24, 0, 0), 'jaw': 6, 'R': (0.4, -0.3, 0.78), 'aim': (0.7, -0.5, -0.4), 'two': 0.0, 'L': (0.3, 0.42, 0.72), 'wing': (0.45, -26, 6)}),
       (0.5, {**Q0, 'root': (0.0, 0, 0.02), 'pelvis': (-4, 0, 0), 'belly': (-7, 0, 0), 'chest': (-12, 0, 0), 'head': (-14, 0, 0), 'jaw': 42, 'R': (0.14, -0.4, 1.86), 'eR': (-0.2, -1, 0.0), 'aim': (0.12, -0.14, 1), 'edge': (0, 1, 0), 'two': 0.0, 'L': (0.12, 0.72, 1.12), 'eL': (-0.3, 1, -0.3), 'wing': (1.0, 26, -4)}),
       (0.66, {**Q0, 'root': (0.03, 0, 0.17), 'pelvis': (2, 0, 0), 'belly': (0, 0, 0), 'chest': (-4, 0, 0), 'head': (-20, 0, 0), 'jaw': 34, 'R': (0.18, -0.4, 1.96), 'eR': (-0.2, -1, 0.0), 'aim': (0.16, -0.14, 1), 'edge': (0, 1, 0), 'two': 0.0, 'L': (0.1, 0.66, 1.1), 'eL': (-0.3, 1, -0.3), 'feet': UPF, 'toes': (28, 30), 'wing': (1.0, -36, 10)}),
       (0.74, {**Q0, 'root': (0.02, 0, -0.02), 'pelvis': (4, 0, 0), 'belly': (4, 0, 0), 'chest': (4, 0, 0), 'head': (-18, 0, 0), 'jaw': 20, 'R': (0.42, -0.32, 1.5), 'aim': (0.92, -0.35, 0.15), 'edge': (0.1, 0.9, 0.2), 'two': 0.0, 'L': (0.22, 0.5, 0.98), 'wing': (0.8, -24, 8)}),
       (0.82, {**Q0, 'root': (0.0, 0, -0.12), 'pelvis': (6, 0, 0), 'belly': (7, 0, 0), 'chest': (9, 0, 0), 'head': (-16, 0, 0), 'jaw': 10, 'R': (0.42, -0.2, 1.3), 'aim': (0.2, -0.1, -0.9), 'two': 0.3, 'L': (0.3, 0.4, 0.9), 'wing': (0.6, -10, 6)}),
       (1, Q0)]
# 왕의 심판: 두 손으로 칼을 머리 뒤까지 치켜들고, 앞쪽 절반을 쓸어 벤다
S2_ = [(0, Q0),
       (0.12, {**Q0, 'root': (-0.04, 0, -0.02), 'pelvis': (-1, -4, 0), 'belly': (-2, -2, 0), 'chest': (-3, -5, 0), 'head': (-5, 9, 0), 'jaw': 8, 'R': (0.4, -0.18, 1.36), 'eR': (-0.2, -1, -0.4), 'eL': (-0.2, 1, -0.4), 'aim': (0.92, -0.25, 0.2), 'edge': (0.2, 0.3, -0.9), 'feet': F1, 'wing': (0.4, 5, -2)}),
       (0.26, {**Q0, 'root': (-0.05, 0, 0.0), 'pelvis': (-3, -6, 0), 'belly': (-5, -4, 0), 'chest': (-9, -8, 0), 'head': (-4, 14, 0), 'jaw': 14, 'R': (0.14, -0.2, 1.72), 'eR': (0, -1, 0.0), 'eL': (0, 1, 0.0), 'aim': (0.05, -0.05, 1), 'edge': (1, 0, 0), 'feet': F1, 'wing': (0.8, 10, -4)}),
       (0.62, {**Q0, 'root': (-0.12, -0.02, -0.02), 'pelvis': (-4, -16, 0), 'belly': (-7, -12, 0), 'chest': (-12, -24, 4), 'head': (-4, 44, 0), 'jaw': 34, 'R': (-0.1, -0.36, 1.68), 'eR': (-0.2, -1, 0.0), 'eL': (0.2, 1, 0.1), 'aim': (-0.75, -0.45, 0.65), 'edge': (0.6, -0.6, 0.3), 'feet': F1, 'wing': (1.0, 24, -8)}),
       (0.67, {**Q0, 'root': (0.02, -0.01, -0.12), 'pelvis': (3, -6, 0), 'belly': (3, -4, 0), 'chest': (2, -8, 0), 'head': (-14, 16, 0), 'jaw': 40, 'R': (0.36, -0.4, 1.3), 'eR': (-0.2, -1, 0.2), 'eL': (0.0, 1, 0.1), 'aim': (0.4, -0.75, 0.55), 'edge': (0.8, 0.5, -0.1), 'feet': F2, 'wing': (1.0, 6, 8)}),
       (0.72, {**Q0, 'root': (0.14, 0, -0.2), 'pelvis': (10, 4, 0), 'belly': (10, 5, 0), 'chest': (13, 8, -4), 'neck': (0, 0, 0), 'head': (-28, -8, 0), 'jaw': 44, 'R': (0.6, -0.12, 0.8), 'eR': (-0.2, -1, 0.4), 'aim': (0.96, 0.2, -0.16), 'edge': (-0.1, 0.95, -0.1), 'feet': F2, 'wing': (0.95, -14, 26)}),
       (0.8, {**Q0, 'root': (0.15, 0.02, -0.19), 'pelvis': (9, 14, 0), 'belly': (9, 12, 0), 'chest': (11, 22, -6), 'neck': (0, 0, 0), 'head': (-24, -32, 0), 'jaw': 34, 'R': (0.32, 0.28, 0.9), 'eR': (0.3, -1, 0.2), 'aim': (-0.12, 1, 0.12), 'edge': (-1, 0, 0), 'feet': F2, 'wing': (0.85, -20, 14)}),
       (0.9, {**Q0, 'root': (0.13, 0.02, -0.17), 'pelvis': (8, 12, 0), 'belly': (8, 10, 0), 'chest': (10, 18, -5), 'neck': (0, 0, 0), 'head': (-22, -26, 0), 'jaw': 20, 'R': (0.33, 0.25, 0.94), 'eR': (0.2, -1, 0.1), 'aim': (0.05, 0.95, -0.2), 'edge': (-1, 0.1, 0), 'feet': F2, 'wing': (0.6, -14, 8)}),
       (1, Q0)]
KN = {'L': (0.24, 0.2, 0.085), 'R': (-0.3, -0.17, 0.1)}
WEAK = {**Q0, 'root': (-0.04, 0, -0.3), 'pelvis': (8, 0, 0), 'belly': (10, 0, 0), 'chest': (14, 0, 0), 'neck': (8, 0, 0), 'head': (6, 6, 6), 'jaw': 20, 'R': (0.36, -0.04, 0.98), 'aim': (0.42, 0.02, -0.9), 'feet': KN, 'toes': (0, 34), 'wing': (0.42, -30, 4)}
# 하늘에서 내리꽂기: 0 = 떨어지는 중, 0.16 = 칼이 땅에 박힘
LAND = [(0, {**Q0, 'root': (-0.05, 0, 0.12), 'pelvis': (22, 0, 0), 'belly': (12, 0, 0), 'chest': (12, 0, 0), 'head': (-34, 0, 0), 'jaw': 44, 'R': (0.52, -0.06, 0.98), 'aim': (0.1, 0.02, -1), 'feet': {'L': (-0.3, 0.16, 0.42), 'R': (-0.42, -0.16, 0.34)}, 'toes': (50, 50), 'wing': (0.92, 48, 14)}),
        (0.16, {**WEAK, 'root': (0.02, 0, -0.34), 'pelvis': (14, 0, 0), 'chest': (20, 0, 0), 'head': (-30, 0, 0), 'jaw': 40, 'R': (0.46, -0.04, 0.96), 'aim': (0.4, 0.02, -0.92), 'wing': (1.0, -6, 6)}),
        (0.5, {**WEAK, 'root': (0.0, 0, -0.35), 'pelvis': (13, 0, 0), 'chest': (20, 0, 0), 'head': (-14, 0, 0), 'jaw': 26, 'R': (0.42, -0.04, 0.96), 'aim': (0.42, 0.02, -0.9), 'wing': (0.9, -30, 8)}),
        (1, WEAK)]


def king_mats(B, p, w):
    r, sn = B.rest, math.sin
    kw = dict(root=p['root'], pelvis=p['pelvis'], belly=p['belly'], chest=p['chest'], neck=p['neck'], head=p['head'], jaw=p['jaw'], elbows={'L': p['eL'], 'R': p['eR']}, wrist={'L': p['wL']},
              feet=p['feet'], toes=p['toes'], knees={'L': (1, 0.35, 0), 'R': (1, -0.35, 0)})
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
    M['sword'] = Matrix.Translation(M['handR'] @ B.grip) @ Matrix((x, y, z)).transposed().to_4x4() @ Matrix.Translation(-B.grip)
    M['crown'] = M['head'].copy()
    for i, (d, e, q) in enumerate(FLAMES):      # 칼이 어디를 향하든 불꽃은 위로 핀다
        at = M['sword'] @ (B.grip + V((d, 0, 0.034 * e)))
        ln = p.get('fire', 1.0) * q * (0.115 + 0.03 * sn(w * 3 + i * 2.1) + 0.02 * sn(w * 5 + i * 3.7)) * (1.15 - 0.4 * d)
        out = z * (0.5 * e * abs(x.z))      # 칼이 서 있으면 날 바깥으로 핀다
        up = (out + V((0.16 * sn(w * 2 + i * 1.3) - 0.3 * x.x * (1 - abs(x.z)), 0.16 * sn(w * 3 + i * 2.2) - 0.3 * x.y * (1 - abs(x.z)), 1))).normalized()
        R = V((0, 0, 1)).rotation_difference(up).to_matrix()
        M[f'fl{i}'] = Matrix.Translation(at) @ R.to_4x4() @ Matrix.Diagonal((max(0.001, ln), max(0.001, ln), max(0.001, ln), 1))
    for s in 'LR':
        a = r['uarm' + s][0]
        q = (M['chest'].inverted() @ M['uarm' + s]).to_quaternion()
        M['pd' + s] = M['chest'] @ K.around(a, Matrix.Identity(3).to_quaternion().slerp(q, 0.42).to_matrix().to_4x4())
        q = (M['pelvis'].inverted() @ M['thigh' + s]).to_quaternion()
        M['ts' + s] = M['pelvis'] @ K.around(r['thigh' + s][0], Matrix.Identity(3).to_quaternion().slerp(q, 0.55).to_matrix().to_4x4())
        M['grip' + s] = M['hand' + s].copy()
    hide = Matrix.Translation(M['handL'] @ r['handL'][0]) @ Matrix.Scale(0.02, 4) @ Matrix.Translation(-V(r['handL'][0]))
    M['gripL' if p['two'] < 0.5 else 'handL'] = hide      # 편 손과 쥔 주먹 가운데 하나만 보인다
    fw = max((M['thigh' + s].to_3x3() @ V((0, 0, -1))).x for s in 'LR')      # 가림천은 앞으로 나온 허벅지에 밀린다
    a = -math.degrees(math.asin(max(-0.2, min(0.8, fw)))) * 0.75 - p['pelvis'][0]
    M['ap0'] = M['pelvis'] @ K.around(r['ap0'][0], K.euler(min(2, a) + 1.5 * sn(w)))
    M['ap1'] = M['ap0'] @ K.around(r['ap1'][0], K.euler(max(0, -a) * 0.6 + 3 * sn(w - 0.8)))
    wings(B, M, p, w)
    return M


def wings(B, M, p, w):
    r, sn = B.rest, math.sin
    o, lift, sweep = p['wing']
    ch, hang = M['chest'], p.get('hang', 0.0)      # hang = 몸이 숙여도 날개는 곧게 늘어진다
    if hang > 0:
        q = ch.to_quaternion()
        up = Matrix.Rotation(q.to_euler().z, 3, 'Z').to_quaternion()
        c0 = V((ROOT[0], 0, ROOT[2]))
        ch = Matrix.Translation(ch @ c0) @ q.slerp(up, hang).to_matrix().to_4x4() @ Matrix.Translation(-c0)
    for s, y in (('L', 1), ('R', -1)):
        a = p['sway']
        pts, fe = wing(s, max(0, min(1, o + 0.012 * a * sn(w - 0.6))), lift + a * sn(w - 0.4), sweep)
        for n, i in (('wu', 0), ('wf', 1), ('wh', 2)):
            M[n + s] = ch @ K.swing(Matrix.Identity(4), r[n + s][0], r[n + s][1], pts[i], pts[i + 1])
        for i, (at, d) in enumerate(fe):
            g = sn(w - 1.0 - i * 0.16) * a * 0.5       # 깃 끝은 조금 늦게 흔들린다
            d = (Matrix.Rotation(math.radians(g * y), 3, 'X') @ d).normalized()
            ln = 1.55 - 0.63 * max(0, min(1, o)) if i < NF * 0.5 else 1.36 - 0.46 * max(0, min(1, o))     # 접으면 바닥까지 늘어지고, 펴면 짧아 보인다
            M[f'q{s}{i}'] = ch @ quill(at, d, i) @ Matrix.Diagonal((1, 1, ln * p.get('qlen', 1.0), 1))


def quill(at, d, i):
    n = V((1, 0, 0))
    n = (n - d * n.dot(d)).normalized()
    z = -d
    y = z.cross(n)
    return Matrix.Translation(V(at) + n * (0.006 * (i % 3) - 0.0035 * i)) @ Matrix((n, y, z)).transposed().to_4x4()


def king_pose(B, act, t):
    w = W2 * t
    sn, cs = math.sin, math.cos
    if act == 'idle':
        p = {**Q0, 'root': (-0.02, 0.005 * sn(w), -0.03 + 0.006 * sn(w)), 'belly': (1 + 1.2 * sn(w - 0.4), 0, 0), 'chest': (3 + 2.6 * sn(w - 0.6), 1.5 * cs(w - 0.3), 0), 'head': (-6 + 2.5 * sn(w - 1.2), 3 + 7 * cs(w - 0.8), 1.5 * sn(w)), 'jaw': 3 + 3 * sn(w - 0.5), 'wing': (0.05 + 0.045 * sn(w - 0.9), 1.5 * sn(w - 0.7), 0), 'sway': 2.4}
    elif act == 'tired':
        b = sn(w)
        p = {**WEAK, 'root': (-0.04, 0, -0.3 + 0.012 * b), 'belly': (10 + 2 * b, 0, 0), 'chest': (14 + 4 * sn(w - 0.4), 0, 0), 'head': (4 + 6 * sn(w - 0.9), 6, 6), 'jaw': 22 + 9 * sn(w - 0.5), 'wing': (0.4 + 0.04 * sn(w - 0.6), -24 + 3 * b, 4), 'sway': 2, 'hang': 0.6, 'qlen': 0.92}
    elif act == 'walk':      # 칼을 어깨에 걸치고 묵직하게 걸어온다
        feet, toes = {}, {}
        for s, o, y in (('L', 0, 1), ('R', 0.5, -1)):
            x, z, a = K.step(t + o, 0.27, 0.12, duty=0.61)
            feet[s], toes[s] = (x - 0.01, 0.15 * y, 0.085 + z), a
        c = cs(w)
        p = {**Q0, 'root': (0.02, 0.028 * sn(w + 0.9), -0.055 + 0.026 * cs(2 * w + 2.4)), 'pelvis': (4, -9 * c, 3 * sn(w)), 'belly': (4, 6 * c, 0), 'chest': (6 + 1.6 * sn(2 * w), 11 * c, -4 * sn(w)), 'head': (-14, -8 * c, 3 * sn(w + 0.5)), 'jaw': 4, 'feet': feet, 'toes': toes, 'two': 0.0,
             'L': (0.2 - 0.24 * c, 0.42, 0.78 + 0.05 * abs(c)), 'eL': (-1, 0.5, -0.2), 'wL': (-10 * c, 0, 0), 'R': (0.27 + 0.03 * c, -0.37 + 0.02 * sn(w), 1.15 + 0.02 * cs(2 * w + 2.0)), 'eR': (-0.5, -1, -0.6), 'aim': (-0.8, -0.24, 0.62), 'edge': (0.62, 0, 0.8), 'wing': (0.1 + 0.05 * sn(2 * w), 3 * sn(2 * w - 0.6), 6), 'sway': 4}
    else:
        ks = {'a1': A1_, 'a2': A2_, 's1': S1_, 's2': S2_, 'land': LAND}[act]
        p = K.keys(ks, t)
        b = K.keys(ks, max(0, t - 0.05))      # 날개는 조금 늦게 따라온다
        q = 1 - max(0, (t - 0.9) / 0.1)
        p = {**p, 'wing': K.mix(p['wing'], b['wing'], q)}
    return king_mats(B, p, w)


# 죽음: 무릎을 꿇고 칼에 매달린 채 용암이 식는다. 깃이 하나씩 떨어져 내리고, 왕관이 굴러떨어진다
DOWN = {'L': (-0.24, 0.17, 0.1), 'R': (-0.28, -0.17, 0.1)}
FALL = [(0, Q0),
        (0.13, {**Q0, 'root': (-0.07, 0, -0.03), 'pelvis': (-5, 0, 3), 'belly': (-8, 0, 0), 'chest': (-15, 6, 4), 'head': (-20, 0, 10), 'jaw': 46, 'L': (0.18, 0.66, 1.4), 'eL': (-0.3, 1, -0.3), 'two': 0.0, 'wing': (0.95, 22, -6)}),
        (0.3, {**Q0, 'root': (0.0, 0, -0.33), 'pelvis': (8, 0, 0), 'belly': (12, 0, 0), 'chest': (16, 0, 0), 'head': (-30, 0, -6), 'jaw': 38, 'L': (0.36, 0.3, 0.9), 'two': 0.6, 'feet': DOWN, 'toes': (55, 55), 'R': (0.42, -0.04, 1.0), 'aim': (0.38, 0.02, -0.92), 'wing': (0.8, -14, 6)}),
        (0.48, {**Q0, 'root': (-0.02, 0, -0.35), 'pelvis': (6, 0, 0), 'belly': (10, 0, 0), 'chest': (12, 0, 0), 'head': (-22, 0, 4), 'jaw': 30, 'feet': DOWN, 'toes': (55, 55), 'R': (0.38, -0.04, 0.92), 'aim': (0.5, 0.02, -0.85), 'wing': (0.34, -26, 4)}),
        (0.66, {**Q0, 'root': (-0.02, 0, -0.38), 'pelvis': (5, 0, 1), 'belly': (9, 0, 1), 'chest': (15, 0, 2), 'neck': (14, 0, 0), 'head': (24, 0, 5), 'jaw': 14, 'feet': DOWN, 'toes': (55, 55), 'R': (0.36, -0.04, 0.88), 'aim': (0.55, 0.02, -0.82), 'wing': (0.12, -20, 4)}),
        (1, {**Q0, 'root': (-0.02, 0, -0.385), 'pelvis': (5, 0, 1), 'belly': (10, 0, 1), 'chest': (16, 0, 2), 'neck': (16, 0, 0), 'head': (28, 0, 7), 'jaw': 16, 'feet': DOWN, 'toes': (55, 55), 'R': (0.35, -0.04, 0.86), 'aim': (0.57, 0.02, -0.81), 'wing': (0.04, -16, 2), 'sway': 0})]


def ease(t, a, b):
    k = max(0.0, min(1.0, (t - a) / (b - a)))
    return k * k * (3 - 2 * k)


def king_dead(P):
    """빛이 꺼질 수 있게 재질을 모아 둔다"""
    B = king(P)
    B.fade = []
    for m in {m for o in [s[0] for s in B.skins] + [q[0] for q in B.rigids] if o.type == 'MESH' for m in o.data.materials if m and m.node_tree}:
        bs = m.node_tree.nodes.get('Principled BSDF')
        cap = [n for n in m.node_tree.nodes if n.type == 'MATH' and n.operation == 'MINIMUM']
        if cap:
            B.fade.append((cap[0].inputs[1], cap[0].inputs[1].default_value))
        elif bs and bs.inputs['Emission Color'].is_linked:
            B.fade.append((bs.inputs['Emission Strength'], bs.inputs['Emission Strength'].default_value))
    return B


def king_fall(B, act, t):
    cool = ease(t, 0.35, 0.95)
    for q, v in B.fade:
        q.default_value = v * (1 - 0.93 * cool)
    p = {**K.keys(FALL, t), 'fire': 1 - ease(t, 0.3, 0.75), 'qlen': 1 - 0.3 * ease(t, 0.15, 0.6), 'hang': ease(t, 0.2, 0.62)}
    M = king_mats(B, p, W2 * t * 1.4)
    rnd = random.Random(12)
    for s, y in (('L', 1), ('R', -1)):
        for i in range(NF):      # 깃이 하나씩 떨어져 팔랑이며 내려앉는다
            t0 = 0.3 + 0.42 * rnd.random()
            spot = V((rnd.uniform(-0.75, 0.45), (0.3 + 1.05 * rnd.random()) * y, 0.0))
            yaw, sw, stay = rnd.uniform(0, W2), rnd.uniform(0, W2), i % 4 != (1 if y > 0 else 2)
            if t <= t0 or stay:
                continue
            m0 = M[f'q{s}{i}']
            at, L = m0.translation.copy(), flen(i)
            u = min(1.0, (t - t0) / 0.27)
            z = at.z * (1 - u ** 1.35) + (0.02 + 0.006 * i) * u
            sd = 0.12 * math.sin(u * 9 + sw) * (1 - u)
            pos = V((at.x + (spot.x - at.x) * ease(u, 0, 1) + sd, at.y + (spot.y - at.y) * ease(u, 0, 1) + sd * 0.6, z))
            d0 = (m0.to_3x3() @ V((0, 0, -1))).normalized()
            d1 = V((math.cos(yaw), math.sin(yaw), -0.02))
            n1 = V((0, 0, 1))
            z1 = -d1.normalized()
            y1 = z1.cross(n1).normalized()
            R1 = Matrix((y1.cross(z1), y1, z1)).transposed().to_quaternion()
            rock = Matrix.Rotation(0.8 * math.sin(u * 11 + sw) * (1 - u), 3, 'Y').to_quaternion()
            small = max(0.002, 1 - ease(u, 0.1, 0.92))      # 떨어지며 타서 재로 사라진다
            M[f'q{s}{i}'] = Matrix.Translation(pos) @ Matrix.Scale(small, 4) @ (m0.to_quaternion().slerp(R1, ease(u, 0, 0.9)) @ rock).to_matrix().to_4x4()
    # 왕관: 숙인 머리에서 미끄러져 앞으로 굴러간다
    u = max(0.0, (t - 0.6) / 0.4)
    if u > 0:
        c = B.rest['crown'][0]
        m0 = king_mats(B, K.keys(FALL, 0.6), W2 * 0.84)['crown']
        a = m0 @ c
        k = min(1.0, u / 0.42)
        x = a.x + (0.66 - a.x) * min(1, u * 1.15) ** 0.8
        z = a.z + (0.06 - a.z) * k ** 2 if k < 1 else 0.06 + 0.09 * abs(math.sin((u - 0.42) * 9)) * max(0, 1 - (u - 0.42) * 3.2)
        R = Matrix.Rotation(math.radians(24 * min(1, u * 1.9) + 75 * math.sin(math.pi * min(1, u * 1.35))), 3, 'Y') @ m0.to_quaternion().slerp(Matrix.Rotation(0.5, 3, 'Z').to_quaternion(), min(1, u * 1.6)).to_matrix()
        M['crown'] = Matrix.Translation(V((x, a.y + 0.42 * min(1, u * 1.2), z))) @ R.to_4x4() @ Matrix.Translation(-c)
    return M


MOBS = {
    'king_boss': D(make=king, pose=king_pose, fall=(king_dead, king_fall), off=0.84, boss='fallenKing', tall=300, frame=(820, 670, 170), anims=KING, out=1.5,
                   pal=D(iron=(0.05, 0.045, 0.05), gold=(0.52, 0.27, 0.05), flesh=(0.2, 0.15, 0.13), ash=(0.3, 0.28, 0.27), cloth=(0.17, 0.018, 0.016), char=(0.02, 0.012, 0.012), leather=(0.05, 0.025, 0.018), blade=(0.07, 0.065, 0.07),
                         feather=(0.052, 0.045, 0.05), quill=(0.16, 0.13, 0.12), ember=(1.0, 0.24, 0.03), lava=(1.0, 0.3, 0.04), deep=(0.5, 0.045, 0.01), eye=(1.0, 0.42, 0.06))),
}
