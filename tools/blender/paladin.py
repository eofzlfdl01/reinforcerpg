# 수호기사: 몸에 꼭 맞는 판금 기사 (유저 12-28: 예전 갑옷 모양이 구림 → 다른 직업처럼 부드럽고 몸 선이 살게 처음부터 새로)
#   1단계 = 사슬 갑옷 + 가죽 + 코가리개 투구 / 2단계 = 닦은 강철 판금 + 남색 천 / 3단계 = 검푸른 강철 + 금테 + 은은한 빛, 눈만 빛나는 투구
# 앞 = +X, 왼쪽 = +Y (왼손 = 방패, 오른손 = 철퇴), 1칸 = 1미터. 철퇴·방패 그림은 weapon_skin.py 가 여기서 내보낸 손 자리에 그린다
# blender -t 1 --background --factory-startup --python tools/blender/paladin.py -- <출력폴더> look=3 [view=p|f|b] [pose=stand] [helm=0..3] [s=2] [n=16]
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mob_kit as K  # noqa: E402
import mob_parts as P_  # noqa: E402
import necro_minions as NM  # noqa: E402
import style  # noqa: E402

V = Vector
W2 = math.pi * 2
D2 = math.radians


# ───────────── 뼈대 (미터) ─────────────
def rest():
    r = {
        'pelvis': ((0, 0, 0.95), (0, 0, 1.05)), 'belly': ((0, 0, 1.05), (0, 0, 1.2)), 'chest': ((0, 0, 1.2), (0, 0, 1.5)),
        'neck': ((-0.005, 0, 1.5), (0.015, 0, 1.585)), 'head': ((0.015, 0, 1.585), (0.03, 0, 1.8)), 'jaw': ((0.02, 0, 1.6), (0.1, 0, 1.58)),
    }
    for s, y in (('L', 1), ('R', -1)):
        S, E, Wr = V((-0.005, 0.195 * y, 1.435)), V((-0.02, 0.245 * y, 1.145)), V((0.02, 0.275 * y, 0.885))
        r['uarm' + s], r['farm' + s], r['hand' + s] = (S, E), (E, Wr), (Wr, Wr + V((0.012, 0.008 * y, -0.1)))
        Hp, Kn, A = V((0, 0.098 * y, 0.93)), V((0.018, 0.112 * y, 0.5)), V((-0.005, 0.118 * y, 0.088))
        r['thigh' + s], r['shin' + s], r['foot' + s] = (Hp, Kn), (Kn, A), (A, A + V((0.15, 0.014 * y, -0.05)))
        r['pd' + s], r['ts' + s] = (S, E), (Hp, Kn)          # 견갑·허벅지 가리개: 팔다리를 반만 따라간다
    for n, x in (('tf', 0.15), ('tb', -0.13)):               # 앞뒤에 늘어진 천
        r[n + '0'], r[n + '1'] = ((x, 0, 1.0), (x, 0, 0.78)), ((x, 0, 0.78), (x, 0, 0.5))
    return r


# ───────────── 재질 ─────────────
def noise(p, f=1.0, s=0.0):
    x, y, z = p[..., 0] * f + s, p[..., 1] * f + s * 1.7, p[..., 2] * f + s * 0.6
    return (np.sin(x * 3.1 + 1.3 * np.sin(y * 2.3)) + np.sin(y * 3.7 + 1.1 * np.sin(z * 2.9)) + np.sin(z * 3.3 + 1.2 * np.sin(x * 2.7))) / 3


def steel_mat(name, rough=0.33, metal=0.85, bump=0.12):
    """닦은 쇠: 점마다 칠한 색으로 비친다 (둘레 풍경은 studio 의 빛띠)"""
    m = K.flesh_mat(name, noise=11, mix=0.28, bump=bump, rough=rough, spec=0.5)
    m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = metal
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    gl = nt.nodes.new('ShaderNodeAttribute')
    gl.attribute_name = 'Glow'
    nt.links.new(gl.outputs['Color'], bs.inputs['Emission Color'])
    bs.inputs['Emission Strength'].default_value = 1.0
    return m


def studio(k=1.0):
    """쇠에만 비치는 하늘: 위는 밝고 지평선은 어둡고 아래는 따뜻한 땅. 살·천의 밝기는 그대로"""
    w = bpy.context.scene.world
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc, sp, rp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sp.inputs[0])
    mp = nt.nodes.new('ShaderNodeMapRange')
    mp.inputs['From Min'].default_value, mp.inputs['From Max'].default_value = -1, 1
    nt.links.new(sp.outputs['Z'], mp.inputs['Value'])
    nt.links.new(mp.outputs[0], rp.inputs['Fac'])
    e = rp.color_ramp.elements
    e[0].position, e[0].color = 0.0, (0.05, 0.035, 0.025, 1)
    e[1].position, e[1].color = 1.0, (1.5, 1.6, 1.85, 1)
    for p, c in ((0.3, (0.16, 0.115, 0.085)), (0.46, (0.05, 0.05, 0.06)), (0.6, (0.14, 0.15, 0.19)), (0.74, (0.85, 0.92, 1.1)), (0.84, (0.4, 0.45, 0.56))):
        q = e.new(p)
        q.color = (*c, 1)
    nt.links.new(rp.outputs['Color'], bg.inputs[0])
    bg.inputs[1].default_value = k
    v = w.cycles_visibility
    v.camera = v.diffuse = v.transmission = v.scatter = False
    v.glossy = True


def paint(o, vs, col, glow=None):
    for nm, typ, data in (('Col', 'FLOAT_COLOR', np.concatenate([np.clip(col, 0, 1), np.ones((len(vs), 1))], 1)), ('rest', 'FLOAT_VECTOR', vs),
                          ('Glow', 'FLOAT_COLOR', np.concatenate([np.zeros((len(vs), 3)) if glow is None else glow, np.ones((len(vs), 1))], 1))):
        a = o.data.attributes.get(nm) or o.data.attributes.new(nm, typ, 'POINT')
        a.data.foreach_set('color' if typ == 'FLOAT_COLOR' else 'vector', np.asarray(data, np.float32).ravel())


# ───────────── 판 ─────────────
def grid(f, nu, nv):
    return np.array([[tuple(f(i / nu * 2 - 1, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)], np.float32)


def plate(B, bone, f, nu, nv, col, mat, trim=None, tw=0.012, th=0.007, sides='tblr', out=None, crest=0.0, art=None, name='plate', bevel=0.008, roll=0.0025):
    """쇠판 하나. f(u -1~1, v 0 위~1 아래) = 자리. trim = 테두리 쇠의 색(금테), tw = 테두리 너비, sides = 테두리를 두를 변,
    crest = 가운데 세로 능선을 밝게, art(P, u, v, 색, 빛) = 무늬 덧칠. out = 바깥 방향을 정하는 기준점"""
    G = grid(f, nu, nv)
    du, dv = np.gradient(G, axis=1), np.gradient(G, axis=0)
    N = np.cross(du, dv)
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    mid = np.array(out if out is not None else (V(B.rest[bone][0]) + V(B.rest[bone][1])) / 2, np.float32)
    if ((G - mid) * N).sum(2).mean() < 0:
        N = -N
    su = np.cumsum(np.concatenate([np.zeros((nv + 1, 1)), np.linalg.norm(np.diff(G, axis=1), axis=2)], 1), 1)
    sv = np.cumsum(np.concatenate([np.zeros((1, nu + 1)), np.linalg.norm(np.diff(G, axis=0), axis=2)], 0), 0)
    far = np.full(su.shape, 9.0)
    e = np.minimum(np.minimum(sv, sv[-1:] - sv), np.minimum(su, su[:, -1:] - su))          # 끝까지 거리
    t = far
    for k, d in (('t', sv), ('b', sv[-1:] - sv), ('l', su), ('r', su[:, -1:] - su)):
        if k in sides:
            t = np.minimum(t, d)
    band = np.clip((tw - t) / 0.0025, 0, 1) if trim is not None else np.zeros(su.shape)
    groove = np.exp(-((t - tw - 0.0035) / 0.0028) ** 2) if trim is not None else np.exp(-((t - 0.009) / 0.003) ** 2) * 0.5
    bev = np.clip(e / bevel, 0, 1)
    h = th * 0.55 * (np.sqrt(np.clip(1 - (1 - bev) ** 2, 0, 1)) - 1) + roll * band - 0.0012 * groove
    U, Vv = np.meshgrid(np.linspace(-1, 1, nu + 1), np.linspace(0, 1, nv + 1))
    base = np.array(col, np.float32)
    wear = np.clip(1 - e / 0.006, 0, 1) * 0.55 + np.clip(noise(G, 21, 3) - 0.62, 0, 1) * 0.9
    c = base * (0.78 + 0.34 * (1 - Vv))[..., None] * (1 + 0.12 * noise(G, 13, 1))[..., None]
    c = c * (1 + 0.9 * wear)[..., None]
    if crest:
        c = c * (1 + crest * np.clip(1 - np.abs(U) * su[:, -1:] / 2 / 0.006, 0, 1))[..., None]
    if trim is not None:
        g = np.array(trim, np.float32) * (0.85 + 0.35 * noise(G, 17, 5) + 0.35 * np.clip(1 - np.abs(t - tw * 0.5) / (tw * 0.35), 0, 1))[..., None]
        c = c * (1 - band[..., None]) + g * band[..., None]
    c = c * (1 - 0.72 * groove[..., None])
    gl = np.zeros(c.shape, np.float32)
    if art:
        r = art(G, U, Vv, c, gl)
        if r is not None:
            h = h + r
    top = (G + N * h[..., None]).reshape(-1, 3)
    bot = (G - N * th).reshape(-1, 3)
    n, M = nu + 1, len(top)
    fs = [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(nv) for i in range(nu)]
    fs += [tuple(M + x for x in q[::-1]) for q in fs]
    ring = list(range(n)) + [j * n + nu for j in range(1, nv + 1)] + [nv * n + i for i in range(nu - 1, -1, -1)] + [j * n for j in range(nv - 1, 0, -1)]
    fs += [(a, M + a, M + b, b) for a, b in zip(ring, ring[1:] + ring[:1])]
    vs = np.concatenate([top, bot])
    with B.rigid(bone):
        o = NM.mesh(name, vs.tolist(), fs, mat)
        paint(o, vs, np.concatenate([c.reshape(-1, 3), c.reshape(-1, 3) * 0.35]), np.concatenate([gl.reshape(-1, 3), gl.reshape(-1, 3) * 0]))
        o.modifiers.new('E', 'EDGE_SPLIT').split_angle = D2(44)
    return o


def skin(B, name, vs, fs, col, weights, mat, glow=None):
    """천처럼 여러 뼈를 따라 휘는 것. weights = {뼈: 점마다}"""
    vs = np.asarray(vs, np.float32)
    o = NM.mesh(name, vs.tolist(), fs, mat)
    paint(o, vs, np.asarray(col, np.float32), glow)
    W = np.zeros((len(vs), len(B.names)), np.float32)
    for k, w in weights.items():
        W[:, B.names.index(k)] = w
    W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
    B.skins.append([o, vs, W])
    return o


def quads(n, m):
    return [(j * (m + 1) + i, j * (m + 1) + i + 1, (j + 1) * (m + 1) + i + 1, (j + 1) * (m + 1) + i) for j in range(n) for i in range(m)]


def interp(z, ks):
    """[(높이, 값)…] 부드럽게 잇기"""
    k = np.array(sorted(ks), np.float32)
    x = np.clip(z, k[0, 0], k[-1, 0])
    i = int(min(len(k) - 2, max(0, np.searchsorted(k[:, 0], x) - 1)))
    t = (x - k[i, 0]) / (k[i + 1, 0] - k[i, 0])
    t = t * t * (3 - 2 * t) * 0.5 + t * 0.5
    return float(k[i, 1] * (1 - t) + k[i + 1, 1] * t)


# ───────────── 색 ─────────────
LOOK = {
    0: {},
    1: dict(steel=(0.19, 0.185, 0.18), mail=(0.12, 0.12, 0.125), leather=(0.075, 0.042, 0.026), cloth=(0.034, 0.05, 0.085), trim=None, sign=(0.34, 0.31, 0.25), hem=(0.2, 0.17, 0.12)),
    2: dict(steel=(0.2, 0.205, 0.215), mail=(0.13, 0.13, 0.145), leather=(0.1, 0.05, 0.028), cloth=(0.018, 0.036, 0.095), trim=(0.4, 0.4, 0.42), sign=(0.42, 0.39, 0.32), hem=(0.34, 0.31, 0.25)),
    3: dict(steel=(0.115, 0.13, 0.165), mail=(0.07, 0.072, 0.085), leather=(0.05, 0.03, 0.022), cloth=(0.012, 0.024, 0.085), trim=(0.86, 0.52, 0.17), sign=(0.8, 0.5, 0.17), hem=(0.8, 0.5, 0.17)),
}
LIGHT = np.array((1.0, 0.62, 0.22))


# ───────────── 몸통 ─────────────
TX = [(1.05, 0.088), (1.1, 0.092), (1.17, 0.105), (1.25, 0.128), (1.32, 0.142), (1.39, 0.133), (1.46, 0.1), (1.52, 0.075)]      # 앞
TB = [(1.05, 0.085), (1.1, 0.086), (1.17, 0.095), (1.25, 0.112), (1.33, 0.125), (1.4, 0.122), (1.46, 0.1), (1.52, 0.08)]        # 뒤
TY = [(1.05, 0.13), (1.1, 0.126), (1.17, 0.138), (1.25, 0.158), (1.33, 0.174), (1.4, 0.178), (1.46, 0.165), (1.52, 0.1)]       # 옆


def torso(g, z, off=0.0, keel=0.0):
    """몸통 겉면: 어깨는 넓고 허리는 잘록하게. g = 둘레 각도 (0 앞, 90° 왼쪽)"""
    c, s = math.cos(g), math.sin(g)
    rx = interp(z, TX if c > 0 else TB) + off
    ry = interp(z, TY) + off
    k = (abs(c) ** 1.75 + abs(s) ** 1.75) ** (-1 / 1.95)            # 살짝 네모난 둘레
    x = rx * c * k + keel * max(0.0, 1 - abs(g) / 0.42) ** 1.5
    return V((x - 0.005, ry * s * k, z))


def under(B, L, C):
    """판금 밑에 받쳐 입은 것: 사슬 셔츠와 가죽 바지·장화"""
    J, mail = B.rest, C['mail']
    mt = mail_mat('mail')
    lt = K.flesh_mat('leather', noise=10, mix=0.5, bump=0.5, rough=0.6, spec=0.3)
    B.col = mail
    B.ell('chest', (-0.004, 0, 1.345), (0.118, 0.168, 0.16), k=0.03)
    B.cone('chest', (-0.012, -0.15, 1.44), (-0.012, 0.15, 1.44), 0.062, 0.062, k=0.05)
    B.cone('belly', (0, -0.035, 1.1), (0, -0.04, 1.22), 0.088, 0.1, k=0.05)
    B.cone('belly', (0, 0.035, 1.1), (0, 0.04, 1.22), 0.088, 0.1, k=0.05)
    B.ell('pelvis', (-0.004, 0, 0.98), (0.1, 0.148, 0.09), k=0.05)
    B.cone('neck', (-0.012, 0, 1.47), (0.008, 0, 1.58), 0.075, 0.062, k=0.04)
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        c = J['farm' + s][1]
        B.ell('uarm' + s, a, (0.068, 0.062, 0.075), k=0.035)
        B.cone('uarm' + s, a, b, 0.056, 0.044, k=0.02)
        B.cone('farm' + s, b, c, 0.045, 0.032, k=0.02)
    B.build('mailshirt', cell=0.0095, mat=mt, ao=(0.022, 0.9), ridge=(0.02, 0.5))
    B.col = C['leather']
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['thigh' + s]
        c = J['shin' + s][1]
        B.cone('thigh' + s, a + V((0, 0, 0.02)), b, 0.092, 0.06, k=0.03, col=P_.mul(C['leather'], 0.55))
        B.ell('thigh' + s, a.lerp(b, 0.35) + V((0.012, 0.004 * y, 0)), (0.085, 0.082, 0.17), k=0.03, col=P_.mul(C['leather'], 0.55))
        B.cone('shin' + s, b, c, 0.058, 0.042, k=0.02)
        B.ell('shin' + s, b.lerp(c, 0.32) + V((-0.022, 0.003 * y, 0)), (0.053, 0.055, 0.115), k=0.025)
        f = J['foot' + s][1]
        B.cone('foot' + s, V((c.x - 0.035, c.y, 0.042)), V((c.x + 0.02, c.y, 0.052)), 0.04, 0.046, k=0.025)
        B.cone('foot' + s, V((c.x + 0.01, c.y, 0.05)), V((f.x - 0.01, f.y, 0.034)), 0.046, 0.036 if L < 2 else 0.03, k=0.02)
        B.cone('foot' + s, V((f.x - 0.02, f.y, 0.032)), V((f.x + (0.045 if L < 2 else 0.02), f.y + 0.004 * y, 0.028 if L < 2 else 0.024)), 0.038 if L < 2 else 0.034, 0.026 if L < 2 else 0.018, k=0.02)
    B.build('legs', cell=0.0095, mat=lt, ao=(0.02, 0.9), ridge=(0.02, 0.8))
    return lt


def mail_mat(name):
    """사슬: 작은 고리 결"""
    m = steel_mat(name, rough=0.42, metal=0.6, bump=0.1)
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'rest'
    vo = nt.nodes.new('ShaderNodeTexVoronoi')
    vo.inputs['Scale'].default_value = 150
    nt.links.new(at.outputs['Vector'], vo.inputs['Vector'])
    old = bs.inputs['Base Color'].links[0].from_socket
    mx, rp = nt.nodes.new('ShaderNodeMix'), nt.nodes.new('ShaderNodeValToRGB')
    mx.data_type, mx.blend_type = 'RGBA', 'MULTIPLY'
    mx.inputs['Factor'].default_value = 1
    rp.color_ramp.elements[0].position, rp.color_ramp.elements[0].color = 0.2, (1.35, 1.35, 1.35, 1)
    rp.color_ramp.elements[1].position, rp.color_ramp.elements[1].color = 0.7, (0.3, 0.3, 0.3, 1)
    nt.links.new(vo.outputs['Distance'], rp.inputs['Fac'])
    nt.links.new(old, mx.inputs[6])
    nt.links.new(rp.outputs['Color'], mx.inputs[7])
    nt.links.new(mx.outputs[2], bs.inputs['Base Color'])
    return m


def cross(P, c, y, z, s, thin=0.17, flare=0.55):
    """끝이 벌어지는 십자 (0~1): 가운데 (y, z), 크기 s"""
    a, b = np.abs(P[..., 1] - y) / s, (P[..., 2] - z) / s
    lo = np.where(b < 0, np.abs(b) / 1.45, np.abs(b))
    w1, w2 = thin * (1 + flare * lo * 1.6), thin * (1 + flare * a * 1.6)
    d = np.minimum(np.maximum(a - w1, lo - 1), np.maximum(np.abs(b) - w2, a - 0.8))
    return np.clip(-d * s / 0.0022 + 0.5, 0, 1)


def cuirass(B, L, C, st):
    """앞뒤 흉갑: 가운데 능선이 선 가슴판 + 배에서 뾰족하게 올라온 덧판"""
    S, T = C['steel'], C['trim']

    def chest(u, v, back=False):
        g = u * 1.62
        top = 1.5 - 0.055 * math.exp(-(g / 0.42) ** 2) - 0.13 * math.exp(-((abs(g) - 1.62) / 0.36) ** 2)
        bot = 1.11
        z = top + (bot - top) * v
        k = 0.02 * math.sin(math.pi * min(1, max(0, (1.5 - z) / 0.42))) ** 0.8
        p = torso(g, z, 0.012, 0.0 if back else k)
        if back:
            p = torso(math.pi + g, z, 0.012, 0.0)
            p.x -= -0.008 * max(0.0, 1 - abs(g) / 0.3)      # 등골
        return p

    def front(P, U, Vv, c, gl):
        if L == 3:       # 가슴 한가운데 새긴 십자: 은은한 빛
            q = cross(P, None, 0.0, 1.345, 0.062, 0.16)
            r = np.exp(-((cross(P, None, 0.0, 1.345, 0.074, 0.23) - q - 1) / 0.6) ** 2) * (q < 0.5)
            gold = np.array(T)
            c[:] = c * (1 - q[..., None]) + np.array((0.9, 0.6, 0.25)) * q[..., None]
            c[:] = c * (1 - 0.6 * r[..., None]) + gold * 0.6 * r[..., None] * 0.6
            gl[:] = LIGHT * (q * 0.55)[..., None]
            return -0.002 * q + 0.001 * r
        return None

    tb = dict(trim=T, tw=0.011 if L == 3 else 0.008)
    plate(B, 'chest', lambda u, v: chest(u, v), 84, 56, S, st, sides='tlr', crest=0.9, art=front, name='breast', **tb)
    plate(B, 'chest', lambda u, v: chest(u, v, True), 60, 40, P_.mul(S, 0.9), st, sides='tlr', name='back', **tb)

    def placard(u, v):         # 배 덧판: 가운데가 가슴까지 뾰족하게
        g = u * 1.5
        top = 1.2 + 0.085 * max(0.0, 1 - abs(u) / 0.55) ** 1.5 - 0.02 * abs(u)
        z = top + (1.075 - top) * v
        return torso(g, z, 0.02, 0.016)

    plate(B, 'belly', placard, 72, 26, P_.mul(S, 0.95), st, sides='tb', crest=0.8, name='placard', **tb)
    plate(B, 'belly', lambda u, v: torso(math.pi + u * 1.6, 1.2 - 0.12 * v, 0.018), 50, 16, P_.mul(S, 0.85), st, sides='tb', name='backlow', **tb)
    # 목 가리개: 두 겹
    for i in range(2):
        r = 0.088 + 0.03 * i
        plate(B, 'chest' if i else 'neck', lambda u, v, i=i, r=r: V((-0.012 + 0.012 * i + (r + 0.03 * v * v) * math.cos(u * math.pi * 0.999), (r + 0.004 + 0.045 * v * v * (1 + i * 0.5)) * math.sin(u * math.pi * 0.999), 1.578 - 0.05 * i - 0.058 * v - 0.012 * (1 - math.cos(u * math.pi)) * -0.5)),
              70, 12, P_.mul(S, 0.92), st, sides='t', name='gorget', **tb)


def skirtplates(B, L, C, st):
    """허리 아래 겹판과 허벅지 가리개"""
    S, T = C['steel'], C['trim']
    tb = dict(trim=T, tw=0.009 if L == 3 else 0.006)
    n = 3
    for i in range(n - 1, -1, -1):
        def lame(u, v, i=i):
            g = u * math.pi * 0.999
            q = (i + v) / n
            arch = 0.04 * math.exp(-(g / 0.5) ** 2)
            z = 1.095 - 0.045 * i - 0.062 * v + arch * q - 0.012 * math.exp(-((abs(g) - 1.57) / 0.6) ** 2) * q
            rx, ry = 0.112 + 0.05 * q, 0.142 + 0.052 * q
            return V((-0.004 + rx * math.cos(g), ry * math.sin(g), z))
        plate(B, 'pelvis', lame, 96, 10, P_.mul(S, 1.0 - 0.07 * i), st, sides='b', out=(0, 0, 1.0), name='fauld', **tb)
    for s, y in (('L', 1), ('R', -1)):
        for i in (1, 0):
            def tasset(u, v, i=i, y=y):
                g = (0.98 - 0.02 * i + u * (0.5 - 0.1 * v)) * y
                pt = 0.055 * (1 - abs(u)) ** 1.0
                z = 0.985 - 0.1 * i - (0.13 + pt) * v
                r = 0.03 * (i + v) + 0.012 * max(0.0, 1 - abs(u) * 1.6)
                return V((-0.0 + (0.152 + r * 0.7) * math.cos(g), (0.186 + r * 0.7) * math.sin(g), z))
            plate(B, 'ts' + s, tasset, 34, 18, P_.mul(S, 1.0 - 0.1 * i), st, sides='blr', out=(0, 0, 0.9), crest=0.5, name='tasset', **tb)


def pauldron(B, s, L, C, st):
    """견갑: 크고 매끈한 덮개 아래로 겹판 세 장. 방패 쪽(왼쪽)은 목을 막는 세움판이 더 높다"""
    y = 1 if s == 'L' else -1
    a = B.rest['uarm' + s][0]
    S, T = C['steel'], C['trim']
    big = (1.0, 1.0, 1.06)[L - 1] * (1.05 if s == 'L' else 1.0)
    tb = dict(trim=T, tw=0.011 if L == 3 else 0.008)

    def shell(u, v, r, h0, h1, fl, spread=1.35, point=0.0):
        g = u * spread
        h = D2(h0 + (h1 - h0) * v + point * max(0.0, 1 - abs(u) * 1.7) * v)
        rr = r * (1 + fl * v * v + 0.07 * max(0.0, 1 - abs(u) * 2.6))
        return a + V((0.128 * rr * math.sin(g) * (0.55 + 0.45 * math.cos(h * 0.5)), y * (-0.004 + 0.138 * rr * math.cos(g * 0.72) * math.sin(h)), 0.0 + 0.128 * rr * math.cos(g * 0.62) * math.cos(h)))

    if L == 2:
        for i in (3, 2, 1):
            plate(B, 'pd' + s, lambda u, v, i=i: shell(u, v, big * (1.02 - 0.075 * i), 56 + 17 * i, 90 + 17 * i, 0.05, 1.22, 10), 44, 12, P_.mul(S, 1.0 - 0.06 * i), st, sides='b', out=a, name=f'pl{i}', **tb)
        plate(B, 'pd' + s, lambda u, v: shell(u, v, big * 1.1, -52, 72, 0.08, 1.38, 14), 64, 44, P_.mul(S, 1.06), st, sides='tblr', out=a, crest=0.9, name='dome', **tb)
    else:            # 3단계: 끝이 뾰족하게 솟은 판 네 장이 비늘처럼 겹친다
        def scale(u, v, i):
            g = u * (1.3, 1.36, 1.3, 1.16)[i]
            pk = max(0.0, 1 - abs(u) * 1.25)
            h0, h1 = ((-58, 8), (-14, 42), (22, 74), (56, 103))[i]
            h = D2(h0 + (h1 - h0 + 24 * pk) * v)
            r = big * (1.2, 1.12, 1.02, 0.9)[i] * (1 + (0.1 + 0.13 * pk) * v * v + 0.075 * max(0.0, 1 - abs(u) * 3))
            return a + V((0.128 * r * math.sin(g) * (0.6 + 0.4 * math.cos(h * 0.5)), y * (-0.004 + 0.142 * r * math.cos(g * 0.8) * math.sin(h)), 0.13 * r * math.cos(g * 0.72) * math.cos(h)))

        def rune(P, U, Vv, c, gl):
            q = np.exp(-((np.abs(U) - 0.5 + 0.34 * Vv) / 0.022) ** 2) * (Vv > 0.2) * (Vv < 0.74)
            c[:] = c * (1 - 0.8 * q[..., None]) + np.array((0.9, 0.6, 0.25)) * q[..., None]
            gl[:] = LIGHT * (q * 0.4)[..., None]
            return -0.0015 * q
        for i in (3, 2, 1, 0):
            plate(B, 'pd' + s, lambda u, v, i=i: scale(u, v, i), 60, 22, P_.mul(S, 1.12 - 0.07 * i), st, sides='blr', out=a, crest=1.2, art=rune if i == 1 else None, name=f'scale{i}', **tb)
    if L >= 2:       # 목 쪽 세움판
        hh = (0.045, 0.062)[s == 'L'] * (1.25 if L == 3 else 1)

        def haute(u, v):
            p = shell(u * 0.62, 0.2, big * 1.12, -52, 72, 0.1, 1.4)
            q = 1 - v
            return p + V((0.0, -y * 0.022 * q * q, hh * q * (1 - 0.55 * u * u)))
        plate(B, 'pd' + s, haute, 36, 12, P_.mul(S, 1.0), st, sides='tlr', out=a + V((0, y * 0.2, 0)), name='haute', **tb)


def limb_frame(a, b, od):
    d = (b - a).normalized()
    od = V(od)
    od = (od - d * od.dot(d)).normalized()
    return d, od, d.cross(od)


def tube(a, b, od, r0, r1, span=2.6, t0=0.0, t1=1.0, ridge=0.0, wave=0.0, flat=1.0):
    """팔다리를 감싸는 판: od 쪽이 가운데"""
    d, od, sd = limb_frame(a, b, od)

    def f(u, v):
        g = u * span
        r = r0 + (r1 - r0) * v + ridge * max(0.0, 1 - abs(u) * 3.2)
        return a.lerp(b, t0 + (t1 - t0) * v) + (od * math.cos(g) + sd * math.sin(g) * flat) * r - d * wave * math.cos(g) * 0.5
    return f


def arm(B, s, L, C, st, lt):
    y = 1 if s == 'L' else -1
    J, S, T = B.rest, C['steel'], C['trim']
    a, b = J['uarm' + s]
    c = J['farm' + s][1]
    tb = dict(trim=T, tw=0.008 if L == 3 else 0.0055)
    out = (-0.25, y, 0.0)
    plate(B, 'uarm' + s, tube(a, b, out, 0.066, 0.055, 3.13, 0.26, 0.86), 44, 16, P_.mul(S, 0.9), st, sides='b', name='rere', **tb)
    # 팔꿈치: 둥근 덮개 + 부채꼴 날개
    d, od, sd = limb_frame(a, c, out)
    with_col = P_.mul(S, 1.08)
    B.col = with_col
    B.ell('farm' + s, b + od * 0.006, (0.058, 0.055, 0.056), k=0.01)
    B.cone('farm' + s, b + od * 0.05, b + od * 0.078, 0.022, 0.003, k=0.02)
    B.build('couter' + s, cell=0.006, mat=st, ao=(0.01, 0.7), ridge=(0.012, 1.2))
    f2 = V((1, 0.15 * y, 0))
    fan = lambda u, v: b + f2 * (0.036 + 0.056 * v * (1 - 0.35 * abs(u))) + d * (u * (0.022 + 0.045 * v)) + od * (0.045 - 0.018 * v - 0.012 * abs(u))  # noqa: E731
    plate(B, 'farm' + s, fan, 22, 14, P_.mul(S, 1.0), st, sides='blr', out=b, name='fan', **tb)
    # 팔뚝 + 손목으로 벌어지는 쇠장갑
    plate(B, 'farm' + s, tube(b, c, out, 0.052, 0.047, 3.13, 0.16, 0.62, ridge=0.004), 44, 16, P_.mul(S, 0.95), st, sides='b', name='vam', **tb)
    plate(B, 'farm' + s, tube(b, c, out, 0.063, 0.046, 3.13, 0.46, 1.04, ridge=0.006, wave=0.03), 48, 20, P_.mul(S, 1.05), st, sides='t', crest=0.6, name='cuff', **tb)
    K.fist(B, s, P_.mul(C['leather'], 1.2) if L == 1 else P_.mul(S, 0.75), lt if L == 1 else st, size=1.08, cell=0.006)
    if L > 1:        # 손등 덮개
        w, t = J['hand' + s]
        hd, ho, hs = limb_frame(w, t, (0, y, 0))
        plate(B, 'hand' + s, lambda u, v: w + hd * (-0.012 + 0.085 * v) + ho * (0.042 - 0.008 * v * v - 0.014 * u * u) + V((1, 0, 0)) * (u * 0.05), 20, 14, P_.mul(S, 1.05), st, sides='b', out=w - ho * 0.1, name='handplate', **tb)


def leg(B, s, L, C, st):
    y = 1 if s == 'L' else -1
    J, S, T = B.rest, C['steel'], C['trim']
    a, b = J['thigh' + s]
    c = J['shin' + s][1]
    tb = dict(trim=T, tw=0.009 if L == 3 else 0.006)
    fw = (1, 0.1 * y, 0)
    plate(B, 'thigh' + s, tube(a, b, fw, 0.106, 0.077, 2.25, 0.2, 0.9, ridge=0.008), 48, 30, P_.mul(S, 0.92), st, sides='b', crest=0.7, name='cuisse', **tb)
    # 무릎: 능선이 선 덮개 + 위아래 겹판 + 바깥 날개
    k = b + V((0.006, 0, 0.004))
    for i, (t0, t1, r) in enumerate(((0.80, 0.97, 0.077), )):
        plate(B, 'thigh' + s, tube(a, b, fw, r + 0.004, r, 1.9, t0, t1, ridge=0.012), 40, 10, P_.mul(S, 0.98), st, sides='t', name='knee0', **tb)
    plate(B, 'shin' + s, tube(b, c, fw, 0.079, 0.07, 1.9, 0.05, 0.2, ridge=0.012), 40, 10, P_.mul(S, 0.98), st, sides='b', name='knee1', **tb)

    def cop(u, v):
        g, h = u * 1.6, (v - 0.5) * 2.3
        r = 0.083 + 0.024 * max(0.0, 1 - abs(u) * 2.2) * max(0.0, 1 - abs(v - 0.5) * 1.7)
        return k + V((r * math.cos(g) * math.cos(h * 0.8), r * math.sin(g), -0.078 * math.sin(h)))
    plate(B, 'shin' + s, cop, 44, 28, P_.mul(S, 1.1), st, sides='tb', crest=0.9, out=k - V((0.05, 0, 0)), name='cop', **tb)
    wing = lambda u, v: k + V((0.012 - 0.052 * v + u * 0.004, y * (0.077 + 0.03 * v * (1 - 0.3 * abs(u))), u * (0.02 + 0.042 * v)))  # noqa: E731
    plate(B, 'shin' + s, wing, 20, 12, P_.mul(S, 1.02), st, sides='blr', out=k, name='kneewing', **tb)
    # 정강이: 종아리를 따라 불룩하고 발목이 가늘다
    d, od, sd = limb_frame(b, c, fw)

    def greave(u, v):
        g = u * 3.13
        q = math.sin(math.pi * min(1.0, 0.12 + v * 0.95)) ** 1.3
        back = max(0.0, -math.cos(g))
        r = 0.05 + 0.018 * q + 0.018 * back * math.exp(-((v - 0.28) / 0.22) ** 2) + 0.012 * max(0.0, 1 - abs(u) * 5) + 0.012 * max(0.0, v - 0.88) / 0.12
        return b.lerp(c, 0.17 + 0.86 * v) + (od * math.cos(g) + sd * math.sin(g)) * r + V((-0.006 * q, 0, 0))
    plate(B, 'shin' + s, greave, 60, 40, P_.mul(S, 1.0), st, sides='b', crest=1.0, name='greave', **tb)
    # 쇠신: 발등을 따라 겹친 판, 끝은 뾰족하게
    f = J['foot' + s][1]
    fd = V((f.x - c.x, f.y - c.y, 0)).normalized()
    fs = V((-fd.y, fd.x, 0))
    n = 5
    for i in range(n - 1, -1, -1):
        def sab(u, v, i=i):
            q = min(1.0, (i + v * 1.25) / n)
            g = u * 1.5
            w = 0.057 * (1 - 0.1 * q - 0.6 * max(0.0, q - 0.62) / 0.38 * min(1, max(0.0, q - 0.62) / 0.38)) + 0.002 * (n - i) * 0.5
            h = 0.104 * (1 - q) ** 1.1 + 0.066 * q ** 0.6 * (1 - 0.55 * q) + 0.004 * max(0.0, 1 - abs(u) * 3)
            p = V((c.x, c.y, 0)) + fd * (-0.008 + 0.238 * q) + fs * (w * math.sin(g))
            return V((p.x, p.y, 0.004 + h * max(0.02, math.cos(g)) ** 0.7))
        plate(B, 'foot' + s, sab, 26, 8, P_.mul(S, 1.0 - 0.03 * i), st, sides='b', out=V((c.x + 0.06, c.y, -0.05)), name='sabaton', **tb)
    plate(B, 'foot' + s, lambda u, v: V((c.x, c.y, 0)) - fd * (0.004 + 0.052 * math.cos(u * 1.6)) * (1 + 0.1 * v) + fs * (0.054 * math.sin(u * 1.6)) + V((0, 0, 0.1 - 0.096 * v)), 26, 12, P_.mul(S, 0.9), st, sides='t', out=V((c.x + 0.05, c.y, 0.05)), name='heel', **tb)


def tabard(B, L, C, front=True):
    """앞뒤로 늘어진 천: 금실 테두리와 십자"""
    n, m = 110, 46
    ln = {1: (0.4, 0.3), 2: (0.46, 0.34), 3: (0.52, 0.42)}[L][0 if front else 1]
    w0, w1 = (0.082, 0.104) if front else (0.12, 0.16)
    base, hem, sign = (np.array(C[k], np.float32) for k in ('cloth', 'hem', 'sign'))
    n0, n1 = ('tf0', 'tf1') if front else ('tb0', 'tb1')
    vs, cs, h_ = [], [], []
    sg = 1 if front else -1
    for j in range(n + 1):
        for i in range(m + 1):
            v, u = j / n, i / m * 2 - 1
            w = w0 + (w1 - w0) * v
            tip = 0.055 * (1 - abs(u)) if L > 1 else 0.012 * math.sin(u * 9)
            z = 1.03 - (ln + tip) * v
            fold = 0.011 * v * math.sin(u * 6.5 + 1.2 + v * 1.5) + 0.004 * v * math.sin(u * 15 + 2)
            r = (0.116 + 0.056 * min(1, v * 5) + 0.012 * v) if L != 1 or not front else 0.142 + 0.045 * min(1, v * 1.6) + 0.02 * v
            x = r * math.sqrt(max(0.05, 1 - (u * w / 0.215) ** 2)) + fold
            vs.append((sg * x - 0.004, u * w, z))
            e = min((1 - abs(u)) * w, (1 - v) * (ln + tip))
            q = max(0.0, min(1.0, (e - 0.006) / 0.002)) * max(0.0, min(1.0, ((0.017 if L == 3 else 0.013) - e) / 0.002))
            c = base * (0.75 + 26 * fold) * (1.05 - 0.35 * v) * (1 + 0.25 * math.sin(u * 160) * math.sin(v * 420) * 0.4)
            c = c * (1 - q) + hem * q * (0.75 + 12 * fold)
            cs.append(c)
    vs, cs = np.array(vs, np.float32), np.array(cs, np.float32)
    if front:
        q = cross(vs, None, 0.0, 1.03 - ln * 0.6, 0.066 if L > 1 else 0.058, 0.2)[:, None]
        sh = 0.75 + 14 * (vs[:, 0:1] - vs[:, 0:1].mean())
        cs = cs * (1 - q) + sign * q * np.clip(sh, 0.55, 1.2)
    v = np.repeat(np.linspace(0, 1, n + 1), m + 1)
    k = np.clip((v - 0.35) / 0.4, 0, 1)
    k = k * k * (3 - 2 * k)
    o = skin(B, 'tabard' + n0, vs, quads(n, m), cs, {n0: 1 - k, n1: k}, P_.cloth_mat('tabardcloth'))
    o.modifiers.new('S', 'SOLIDIFY').thickness = 0.004


def belt(B, L, C, st, lt):
    B.col = P_.mul(C['leather'], 1.25)
    n = 40
    for i in range(n):
        a, b = (torso(j / n * W2 - math.pi, 1.082, 0.026) for j in (i, i + 1))
        B.cone('pelvis', a, b, 0.013, 0.013, k=0.006)
        B.cone('pelvis', a - V((0, 0, 0.014)), b - V((0, 0, 0.014)), 0.013, 0.013, k=0.006)
    B.build('belt', cell=0.006, mat=lt, ao=(0.01, 0.7), ridge=(0.012, 0.9))
    T = C['trim'] or C['steel']
    x = torso(0, 1.075, 0.04).x
    plate(B, 'pelvis', lambda u, v: V((x + 0.006 - 0.01 * u * u, u * 0.034, 1.104 - 0.058 * v)), 18, 16, P_.mul(T, 0.55), st, trim=T, tw=0.008, sides='tblr', out=(0, 0, 1.075), name='buckle')


# ───────────── 투구 ─────────────
def head_at(g, z, off=0.0, keel=0.02, wide=0.42):
    """투구 겉면: g = 둘레 각도 (0 앞), z = 목뼈 위 높이"""
    if z > 0.115:
        q = math.sqrt(max(0.0, 1 - ((z - 0.115) / 0.128) ** 2))
        fx, bx, ry = 0.112 * q, 0.13 * q, 0.092 * q
    else:
        t = (0.115 - z) / 0.19
        fx, bx, ry = 0.112 - 0.006 * t - 0.03 * t * t, 0.13 - 0.03 * t, 0.092 - 0.004 * t - 0.022 * t * t
    c, s = math.cos(g), math.sin(g)
    x = ((fx if c > 0 else bx) + off) * c + keel * max(0.0, 1 - abs(g) / wide)
    return V((0.012 + x, (ry + off) * s, 1.6 + z))


def helm3(B, C, st):
    """눈만 빛나는 투구: 뱃머리처럼 모난 얼굴판, 치켜 올라간 눈구멍, 금빛 십자 능선, 뒤로 눕는 깃과 볏"""
    import creatures as C_
    S, T = C['steel'], C['trim']
    hz = 1.6
    c = lambda x, y, z: V((0.012 + x, y, hz + z))  # noqa: E731
    dark = P_.solid('void', (0.002, 0.002, 0.003), rough=1.0)
    with B.rigid('head'):
        C_.ball(c(0.004, 0, 0.07), 0.1, dark, scale=(0.98, 0.8, 1.05))
    G = P_.mul(T, 0.9)
    tb = dict(trim=T, tw=0.0065, th=0.006)
    slit = lambda g: 0.098 + 0.03 * min(1.0, abs(g) / 1.15) ** 1.1  # noqa: E731     눈구멍 가운데 높이: 바깥으로 치켜 올라간다
    W = 1.3
    # 뒤통수와 정수리
    plate(B, 'head', lambda u, v: head_at(math.pi + u * (math.pi - 1.12), 0.236 - 0.31 * v + 0.0, 0.0, 0.0), 70, 50, S, st, sides='b', out=c(0, 0, 0.08), name='skull', **tb)
    plate(B, 'head', lambda u, v: head_at(u * 1.36, 0.2425 - (0.2425 - slit(u * 1.36) - 0.011) * v, 0.004, 0.022 * min(1.0, v * 1.6)), 64, 34, P_.mul(S, 1.1), st, sides='b', out=c(0, 0, 0.08), crest=0.8, name='brow', **tb)

    def slots(P, U, Vv, col, gl):       # 숨구멍: 능선 양옆의 비스듬한 틈
        q = np.zeros(U.shape)
        for i in range(4):
            q = np.maximum(q, np.clip(1 - np.abs(np.abs(U) - 0.17 - 0.1 * i - 0.05 * Vv) / 0.016, 0, 1) * (Vv > 0.34 + 0.03 * i) * (Vv < 0.66 - 0.045 * i))
        k = np.clip(q * 2, 0, 1)[..., None]
        col[:] = col * (1 - k) + 0.003 * k
        return -0.004 * k[..., 0]

    def visor(u, v):
        g = u * W
        z0, z1 = slit(g) - 0.0075, -0.078 + 0.05 * abs(u) ** 1.6
        z = z0 + (z1 - z0) * v
        return head_at(g, z, 0.007 - 0.004 * v, 0.036 * (1 - 0.35 * v), 0.6)
    plate(B, 'head', visor, 84, 50, P_.mul(S, 1.06), st, sides='tblr', out=c(0, 0, 0.05), crest=0.6, art=slots, name='visor', **tb)
    # 금빛 세로 능선: 이마에서 턱까지. 눈썹 띠와 만나 십자가 된다
    def bar(u, v):
        z = 0.215 - 0.285 * v
        p = head_at(0, z, 0.011, 0.024 + 0.012 * min(1.0, max(0.0, (v - 0.3) / 0.15)) * (1 - 0.3 * v))
        return p + V((-0.007 * abs(u), u * (0.0075 + 0.007 * abs(v - 0.4) * 2), 0))
    plate(B, 'head', bar, 8, 60, G, st, sides='', out=c(0, 0, 0.08), th=0.012, crest=0.8, name='nasal')
    eye = P_.solid('eyeglow', (0, 0, 0))
    bs = eye.node_tree.nodes['Principled BSDF']
    bs.inputs['Emission Color'].default_value = (1.0, 0.58, 0.2, 1)
    bs.inputs['Emission Strength'].default_value = 3.2
    with B.rigid('head'):
        for y in (1, -1):
            C_.chain([head_at(g * y, slit(g) + 0.001, -0.008, 0.02) for g in (0.2, 0.42, 0.66, 0.88)], [0.003, 0.0068, 0.0062, 0.002], eye, joints=False)
    for y in (1, -1):      # 귀 옆에서 뒤로 눕는 깃 셋
        with B.rigid('head'):
            C_.ball(c(-0.01, 0.097 * y, 0.1), 0.02, st, scale=(1, 0.45, 1))
        for i in range(3):
            def fe(u, v, i=i, y=y):
                w = (0.0165 - 0.0015 * i) * (1 - 0.93 * v ** 2.4) * (0.75 + 0.5 * math.sin(math.pi * min(1, v * 1.2)))
                x = -0.002 - (0.17 - 0.028 * i) * v
                return c(x - u * w * 0.35, (0.1 + 0.012 * math.sin(v * 2.6) + 0.004 * (2 - i) - 0.0 * v) * y, 0.121 - 0.021 * i + (0.052 - 0.022 * i) * v ** 1.2 + u * w)
            plate(B, 'head', fe, 10, 26, P_.mul(S, 1.5), st, sides='lr', out=c(0, 0, 0.1), trim=T, tw=0.0042, th=0.005, name='feather')
    for y in (1, -1):       # 정수리에서 뒤로 눕는 볏
        def crest(u, v, y=y):
            g = 0.55 + 2.0 * v                # 이마 → 뒤통수로 도는 각도
            r = V((math.cos(g) * 0.122, 0, math.sin(g) * 0.13))
            h = 0.05 * math.sin(math.pi * min(1.0, 0.08 + 0.72 * v)) ** 0.9
            k = (u + 1) / 2
            return c(r.x - 0.045 * k * v, y * 0.006 * (1 - 0.8 * k), 0.113 + r.z) + V((math.cos(g), 0, math.sin(g))) * (h * k - 0.006)
        plate(B, 'head', crest, 12, 44, P_.mul(S, 1.2), st, sides='r', out=c(0, -y * 0.5, 0.2), trim=T, tw=0.008, th=0.004, name='crest')


def helm2(B, C, st):
    """강철 통투구: 가로로 길게 트인 눈, 낮은 볏, 숨구멍. 금장식 없이 닳은 쇠테만"""
    import creatures as C_
    S, T = C['steel'], C['trim']
    c = lambda x, y, z: V((0.012 + x, y, 1.6 + z))  # noqa: E731
    dark = P_.solid('void', (0.002, 0.002, 0.003), rough=1.0)
    with B.rigid('head'):
        C_.ball(c(0.004, 0, 0.07), 0.1, dark, scale=(0.98, 0.8, 1.05))
    tb = dict(trim=T, tw=0.006, th=0.006)
    slit = lambda g: 0.101 + 0.006 * min(1.0, abs(g))  # noqa: E731
    plate(B, 'head', lambda u, v: head_at(math.pi + u * (math.pi - 1.1), 0.236 - 0.33 * v, 0.02 * max(0.0, v - 0.7) / 0.3, 0.0), 70, 50, S, st, sides='b', out=c(0, 0, 0.08), name='skull', **tb)
    plate(B, 'head', lambda u, v: head_at(u * 1.36, 0.2425 - (0.2425 - slit(u) - 0.009) * v, 0.004, 0.012 * min(1.0, v * 1.6)), 64, 34, P_.mul(S, 1.08), st, sides='b', out=c(0, 0, 0.08), crest=0.7, name='brow', **tb)

    def holes(P, U, Vv, col, gl):
        q = np.zeros(U.shape)
        for i in range(5):
            for j in range(3):
                q = np.maximum(q, np.clip(1.6 - np.hypot((np.abs(U) - 0.14 - 0.1 * i) / 0.026, (Vv - 0.34 - 0.14 * j - 0.02 * i) / 0.045), 0, 1))
        k = np.clip(q * 2, 0, 1)[..., None]
        col[:] = col * (1 - k) + 0.003 * k
        return -0.004 * k[..., 0]

    def visor(u, v):
        z0, z1 = slit(u * 1.3) - 0.0065, -0.07 + 0.045 * abs(u) ** 1.6
        return head_at(u * 1.3, z0 + (z1 - z0) * v, 0.007 - 0.003 * v, 0.026 * (1 - 0.3 * v), 0.75)
    plate(B, 'head', visor, 84, 50, P_.mul(S, 1.04), st, sides='tblr', out=c(0, 0, 0.05), crest=0.5, art=holes, name='visor', **tb)
    for y in (1, -1):
        with B.rigid('head'):        # 얼굴판을 다는 큰 못
            C_.ball(c(0.028, 0.094 * y, 0.108), 0.016, st, scale=(1, 0.5, 1))

        def crest(u, v, y=y):
            g = 0.5 + 2.2 * v
            k = (u + 1) / 2
            return c(math.cos(g) * 0.122, y * 0.008 * (1 - 0.75 * k), 0.113 + math.sin(g) * 0.13) + V((math.cos(g), 0, math.sin(g))) * (0.016 * math.sin(math.pi * min(1.0, 0.06 + 0.88 * v)) * k - 0.005)
        plate(B, 'head', crest, 8, 40, P_.mul(S, 1.2), st, sides='r', out=c(0, -y * 0.5, 0.2), trim=T, tw=0.005, th=0.004, name='crest')


# ───────────── 사람 (맨몸·얼굴): 광전사와 같은 사람 (유저 12-28: "맨몸은 광전사랑 똑같이 해버려") ─────────────
# 원본 = art_src/quaternius (Quaternius CC0, 커서 저장소에는 안 올림). 몸·바지·장화를 광전사와 똑같이 입혀 우리 뼈대 자세로 옮긴다
BERSERKER = dict(g='Male', outfit='Peasant', drop=('Body', 'Arms'), bare=('spine', 'clavicle', 'upperarm', 'lowerarm'), hair=None, beard=True, hair_col=(0.2, 0.1, 0.05), cloth=(0.5, 0.4, 0.32), skin=(0.78, 0.58, 0.45))
TO_OURS = {'root': 'pelvis', 'pelvis': 'pelvis', 'spine_01': 'belly', 'spine_02': 'belly', 'spine_03': 'chest', 'clavicle': 'chest', 'neck_01': 'neck', 'Head': 'head', 'upperarm': 'uarm', 'lowerarm': 'farm', 'hand': 'hand',
           'thigh': 'thigh', 'calf': 'shin', 'foot': 'foot', 'ball': 'foot', 'ball_leaf': 'foot'}
MOVED = {'pelvis': (0.03, 0, -0.03), 'belly': (0.022, 0, -0.025), 'chest': (0.03, 0, -0.02), 'neck': (0.026, 0, -0.018), 'head': (0.03, 0, -0.012)}


def person(B, zone=None):
    """zone(우리 자세의 점, {뼈: 무게}) = 남길 곳"""
    import human as HU
    HU.set_root(os.path.join(HERE, '..', '..', 'art_src', 'quaternius'))
    before = set(bpy.data.objects)
    ar = HU.build_person(BERSERKER)
    bpy.context.view_layer.update()
    us = lambda p: V((-p[1], p[0], p[2]))  # noqa: E731      앞이 -Y → +X
    J = {b.name: us(ar.matrix_world @ b.head_local) for b in ar.data.bones}
    T = {n: Matrix.Translation(V(d)) for n, d in MOVED.items()}
    F = {}
    for s, q in (('L', 'l'), ('R', 'r')):
        y = 1 if s == 'L' else -1
        for n, a, b in (('uarm', 'upperarm', 'lowerarm'), ('farm', 'lowerarm', 'hand'), ('thigh', 'thigh', 'calf'), ('shin', 'calf', 'foot')):
            a0, b0 = J[f'{a}_{q}'], J[f'{b}_{q}']
            a1, b1 = B.rest[n + s]
            d0, d1 = b0 - a0, b1 - a1
            d, k = d0.normalized(), d1.length / d0.length
            S = Matrix.Identity(3) + (k - 1) * Matrix([[d[i] * d[j] for j in range(3)] for i in range(3)])
            R0 = T['uarm' + s].to_3x3().normalized() if n == 'farm' else Matrix.Identity(3)      # 팔뚝은 위팔을 따라 돈 다음 굽힌다 (손바닥이 안쪽을 보게)
            R = ((R0 @ d0).rotation_difference(d1).to_matrix() @ R0)
            T[n + s] = Matrix.Translation(a1) @ (R @ S).to_4x4() @ Matrix.Translation(-a0)
            T[n + s + '_r'] = R.to_4x4()
        T['hand' + s] = Matrix.Translation(B.rest['farm' + s][1]) @ T['farm' + s + '_r'] @ Matrix.Translation(-J[f'hand_{q}'])
        T['foot' + s] = Matrix.Translation(V(B.rest['shin' + s][1]) + V((0, 0, 0.0))) @ Matrix.Translation(-J[f'foot_{q}'])
        # 주먹: 손가락을 손바닥 쪽으로 만다
        for f in ('index', 'middle', 'ring', 'pinky'):
            A = Matrix.Identity(4)
            for i, deg in ((1, 66), (2, 84), (3, 60)):
                A = A @ K.around(J[f'{f}_0{i}_{q}'], K.rot('X', -deg * y))
                F[f'{f}_0{i}_{q}'] = A
            F[f'{f}_04_leaf_{q}'] = A
        A = Matrix.Identity(4)
        goal = F[f'middle_02_{q}'] @ J[f'middle_02_{q}'] + V((0.004, 0, -0.03))
        for i, lim in ((1, 30), (2, 34), (3, 40)):
            a, b = A @ J[f'thumb_0{i}_{q}'], A @ (J[f'thumb_0{i + 1}_{q}'] if i < 3 else J[f'thumb_04_leaf_{q}'])
            r = (b - a).rotation_difference(goal - a)
            ax, an = r.to_axis_angle()
            A = K.around(a, Matrix.Rotation(min(an, D2(lim)), 4, ax)) @ A
            F[f'thumb_0{i}_{q}'] = A
        F[f'thumb_04_leaf_{q}'] = A
    for o in [o for o in bpy.data.objects if o not in before]:
        if o.type != 'MESH':
            continue
        o.shape_key_clear()     # 변형 자료가 남아 있으면 점을 옮겨도 그림이 안 바뀐다
        me = o.data
        n = len(me.vertices)
        co = np.empty(n * 3, np.float32)
        me.vertices.foreach_get('co', co)
        mw = np.array(o.matrix_world, np.float32)
        co = co.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3]
        co = np.stack([-co[:, 1], co[:, 0], co[:, 2]], 1)
        h = np.concatenate([co, np.ones((n, 1), np.float32)], 1)
        out, W, tot = np.zeros((n, 3), np.float32), np.zeros((n, len(B.names)), np.float32), np.zeros(n, np.float32)
        gn = {g.index: g.name for g in o.vertex_groups}
        G = {}
        for v in me.vertices:
            for g in v.groups:
                G.setdefault(gn[g.group], []).append((v.index, g.weight))
        for b, ls in G.items():
            ix, w = np.array([i for i, _ in ls]), np.array([x for _, x in ls], np.float32)
            side = {'_l': 'L', '_r': 'R'}.get(b[-2:], '')
            c = b[:-2] if side else b
            ours = 'hand' if b in F else TO_OURS.get(c)
            if not ours:
                continue
            nm = ours + (side if ours in ('uarm', 'farm', 'hand', 'thigh', 'shin', 'foot') else '')
            M = T[nm] @ F[b] if b in F else T[nm]
            out[ix] += (h[ix] @ np.array(M, np.float32)[:3].T) * w[:, None]
            tot[ix] += w
            if c == 'clavicle':
                W[ix, B.names.index('uarm' + side)] += w * 0.3
                W[ix, B.names.index('chest')] += w * 0.7
            else:
                W[ix, B.names.index(nm)] += w
        out /= np.maximum(tot, 1e-6)[:, None]
        W /= np.maximum(W.sum(1, keepdims=True), 1e-6)
        nm = o.name            # 뼈대에 묶인 옛 물체는 버리고 점만 가진 새 물체로
        bpy.data.objects.remove(o)
        o = bpy.data.objects.new(nm, me)
        bpy.context.scene.collection.objects.link(o)
        if zone is not None:
            keep = zone(out, {k: W[:, i] for i, k in enumerate(B.names)})
            import bmesh
            bm = bmesh.new()
            bm.from_mesh(me)
            bm.verts.ensure_lookup_table()
            bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.where(~keep)[0]], context='VERTS')
            bm.to_mesh(me)
            bm.free()
            out, W = out[keep], W[keep]
        if len(out):
            B.skins.append([o, out, W])
        else:
            bpy.data.objects.remove(o)
    for o in [o for o in bpy.data.objects if o not in before and o.type in ('ARMATURE', 'EMPTY')]:
        bpy.data.objects.remove(o)


def helm1(B, C, st, mt, face):
    """코가리개 투구 + 사슬 두건"""
    S = C['steel']
    hz = 1.6
    c = lambda x, y, z: V((0.02 + x, y, hz + z))  # noqa: E731
    B.col = C['mail']
    B.ell('head', c(-0.012, 0, 0.09), (0.104, 0.086, 0.12), k=0.02)
    B.cone('neck', c(-0.03, 0, -0.07), c(-0.012, 0, 0.03), 0.1, 0.078, k=0.05)
    B.ell('head', c(0.1, 0, 0.07), (0.1, 0.051, 0.082), k=0.012, op='-')
    B.build('coif', cell=0.006, mat=mt, ao=(0.012, 0.8), ridge=(0.012, 0.5))
    B.col = S
    B.ell('head', c(-0.01, 0, 0.13), (0.116, 0.093, 0.118), k=0.02)
    B.cone('head', c(-0.012, 0, 0.21), c(-0.014, 0, 0.262), 0.045, 0.004, k=0.06)
    B.ell('head', c(0, 0, 0.0), (0.3, 0.3, 0.125), k=0.004, op='-')
    B.build('helm1', cell=0.005, mat=st, ao=(0.01, 0.7), ridge=(0.01, 1.2))
    B.col = P_.mul(S, 0.9)
    n = 36
    for i in range(n):
        a, b = ((0.117 * math.cos(j / n * W2) - 0.01, 0.095 * math.sin(j / n * W2)) for j in (i, i + 1))
        B.cone('head', c(*a, 0.13), c(*b, 0.13), 0.0085, 0.0085, k=0.004)
        B.cone('head', c(*a, 0.139), c(*b, 0.139), 0.0075, 0.0075, k=0.004)
    B.cone('head', c(0.112, 0, 0.13), c(0.122, 0, 0.055), 0.011, 0.013, k=0.008)
    for q in range(4):
        g = q * math.pi / 2
        pts = [c(-0.01 + 0.117 * math.cos(g) * math.cos(h), 0.095 * math.sin(g) * math.cos(h), 0.13 + 0.12 * math.sin(h)) for h in np.linspace(0, 1.45, 8)]
        B.path('head', pts, [0.006] * 8, k=0.006)
    B.build('band', cell=0.0045, mat=st, ao=(0.008, 0.7), ridge=(0.01, 1.2))


# ───────────── 1단계 갑옷 ─────────────
def light(B, C, st, lt, mt):
    """사슬 갑옷 자락 + 가죽 조끼·어깨받이 + 쇠 정강이받이"""
    # 사슬 자락
    n, m = 36, 120
    vs, cs = [], []
    base = np.array(C['mail'], np.float32)
    W = {k: [] for k in ('pelvis', 'thighL', 'thighR')}
    for j in range(n + 1):
        for i in range(m + 1):
            v, g = j / n, i / m * W2
            fold = 0.012 * v * math.sin(g * 9) + 0.006 * v * math.sin(g * 17 + 1)
            z = 1.09 - 0.33 * v - 0.008 * math.sin(g * 24) * (v > 0.98)
            vs.append((-0.004 + (0.112 + 0.062 * v ** 0.6 + fold) * math.cos(g), (0.15 + 0.082 * v ** 0.6 + fold) * math.sin(g), z))
            cs.append(base * (1.0 + 16 * fold) * (1.1 - 0.4 * v))
            y = vs[-1][1]
            k = min(1.0, max(0.0, v * 1.25 - 0.1)) * 0.85
            s = 1 / (1 + math.exp(-y / 0.04))
            W['pelvis'].append(1 - k)
            W['thighL'].append(k * s)
            W['thighR'].append(k * (1 - s))
    skin(B, 'hauberk', vs, quads(n, m), cs, {k: np.array(w) for k, w in W.items()}, mt)
    Lc = P_.mul(C['leather'], 1.5)
    seam = dict(trim=P_.mul(C['leather'], 2.4), tw=0.007)

    def stud(P, U, Vv, c, gl):
        s = np.zeros(U.shape)
        for q in (-0.78, -0.5, 0.5, 0.78):
            for z in (1.42, 1.36, 1.3, 1.24, 1.18):
                i = np.argmin(np.abs(U[0] - q))
                d = np.linalg.norm(P - np.array([P[0, i, 0], P[0, i, 1], 0]) * 0 - np.array([*P[np.argmin(np.abs(P[:, i, 2] - z)), i]]), axis=2)
                s = np.maximum(s, np.clip(1 - d / 0.0075, 0, 1))
        k = np.clip(s * 3, 0, 1)[..., None]
        c[:] = c * (1 - k) + np.array(C['steel']) * 1.2 * k
        return 0.004 * np.sqrt(s)
    plate(B, 'chest', lambda u, v: torso(u * 1.5, (1.485 - 0.07 * math.exp(-(u * 1.5 / 0.42) ** 2) - 0.12 * math.exp(-((abs(u * 1.5) - 1.5) / 0.36) ** 2)) * (1 - v) + 1.1 * v, 0.014, 0.006), 90, 64, Lc, lt, art=stud, sides='tlr', name='vest', **seam)
    plate(B, 'chest', lambda u, v: torso(math.pi + u * 1.62, (1.49 - 0.12 * math.exp(-((abs(u * 1.62) - 1.6) / 0.36) ** 2)) * (1 - v) + 1.1 * v, 0.014), 60, 44, Lc, lt, sides='tlr', name='vestback', **seam)
    for s, y in (('L', 1), ('R', -1)):
        a, b = B.rest['uarm' + s]
        c = B.rest['farm' + s][1]

        def shell(u, v, r, h0, h1):
            g, h = u * 1.3, D2(h0 + (h1 - h0) * v)
            rr = r * (1 + 0.06 * v * v + 0.04 * max(0.0, 1 - abs(u) * 2.6))
            return a + V((0.12 * rr * math.sin(g), y * (-0.004 + 0.13 * rr * math.cos(g * 0.72) * math.sin(h)), 0.122 * rr * math.cos(g * 0.62) * math.cos(h)))
        for i in (2, 1):
            plate(B, 'pd' + s, lambda u, v, i=i: shell(u, v, 0.98 - 0.07 * i, 48 + 20 * i, 86 + 20 * i), 40, 12, Lc, lt, sides='b', out=a, name=f'sp{i}', **seam)
        plate(B, 'pd' + s, lambda u, v: shell(u, v, 1.02, -42, 68), 50, 34, P_.mul(C['steel'], 0.95), st, sides='tblr', out=a, crest=0.5, name='spaulder')
        out = (-0.25, y, 0)
        plate(B, 'farm' + s, tube(b, c, out, 0.056, 0.043, 3.13, 0.2, 1.0, wave=0.02), 44, 22, Lc, lt, sides='tb', name='bracer', **seam)
        plate(B, 'farm' + s, tube(b, c, out, 0.063, 0.05, 0.9, 0.24, 0.94, ridge=0.004), 24, 20, P_.mul(C['steel'], 0.9), st, sides='tblr', name='splint')
        K.fist(B, s, P_.mul(C['leather'], 1.4), lt, size=0.95, cell=0.006)
        a, b = B.rest['thigh' + s]
        c = B.rest['shin' + s][1]
        plate(B, 'shin' + s, tube(b, c, (1, 0.1 * y, 0), 0.072, 0.052, 1.5, 0.12, 0.92, ridge=0.012), 34, 30, P_.mul(C['steel'], 0.9), st, sides='tblr', crest=0.8, name='shinguard')
        k = b + V((0.004, 0, 0))
        plate(B, 'shin' + s, lambda u, v: k + V((0.078 * math.cos(u * 1.4) * math.cos((v - 0.5) * 1.8) + 0.012 * max(0, 1 - abs(u) * 2.2), 0.075 * math.sin(u * 1.4), -0.07 * math.sin((v - 0.5) * 2.3))), 34, 22, P_.mul(C['steel'], 1.0), st, sides='tblr', crest=0.6, out=k - V((0.05, 0, 0)), name='kneecup')


# ───────────── 조립 ─────────────
def knight(L, helm=None):
    C = LOOK[L]
    B = K.Body(rest())
    st = steel_mat('steel', rough=(0.4, 0.4, 0.3, 0.3)[L])
    if L == 0:       # 갑옷 없는 모습 = 광전사와 같은 맨몸 (웃통 벗고 바지·장화)
        person(B)
        return B
    lt = under(B, L, C)
    mt = bpy.data.materials['mail']
    if L == 1:
        light(B, C, st, lt, mt)
    else:
        cuirass(B, L, C, st)
        tabard(B, L, C, False)
        skirtplates(B, L, C, st)
        for s in 'LR':
            pauldron(B, s, L, C, st)
            arm(B, s, L, C, st, lt)
            leg(B, s, L, C, st)
    tabard(B, L, C, True)
    belt(B, L, C, st, lt)
    h = L if helm is None else helm
    if h == 3:
        helm3(B, C, st)
    elif h == 2:
        helm2(B, C, st)
    elif h == 1:
        helm1(B, C, st, mt, None)
    if h == 1:       # 투구 속 얼굴
        person(B, lambda v, w: (w['head'] > 0.3) & (v[:, 0] > 0.05) & (v[:, 2] < 1.735))
    return B


# ───────────── 자세 ─────────────
POSES = {
    # 차렷에 가까운 편한 서기: 방패는 왼팔에 걸고, 철퇴는 오른손에 늘어뜨림
    'stand': dict(sh=((0.42, 0.9, 0.06), (0.04, -0.02, 1)), root=(0, 0, -0.012), pelvis=(0, 0, 0), chest=(-2, 0, 0), head=(4, 0, 0), L=(0.17, 0.33, 1.0), R=(0.07, -0.33, 0.9), eL=(-1, 0.55, -0.3), eR=(-0.9, -0.6, -0.1),
                  fL=(0.02, 0.15, 0.088), fR=(-0.02, -0.15, 0.088), aim=(0.42, -0.2, 0.9)),
}


def follow(M, a, b, k):
    """두 자세의 사이"""
    qa, qb = M[a].to_quaternion(), M[b].to_quaternion()
    return qa.slerp(qb, k)


def mats(B, p):
    M = K.human_pose(B, root=p['root'], pelvis=p['pelvis'], belly=p.get('belly', (0, 0, 0)), chest=p['chest'], neck=p.get('neck', (0, 0, 0)), head=p['head'],
                     hands={'L': p['L'], 'R': p['R']}, elbows={'L': p['eL'], 'R': p['eR']}, feet={'L': p['fL'], 'R': p['fR']}, aim={'R': p['aim']}, toes=p.get('toes', (0, 0)))
    r = B.rest
    for s in 'LR':
        for n, par, ch, k in (('pd', 'chest', 'uarm', 0.45), ('ts', 'pelvis', 'thigh', 0.6)):
            a = V(r[ch + s][0])
            M[n + s] = Matrix.Translation(M[par] @ a) @ follow(M, par, ch + s, k).to_matrix().to_4x4() @ Matrix.Translation(-a)
    for n in ('tf', 'tb'):
        a, b = V(r[n + '0'][0]), V(r[n + '1'][0])
        sw = p.get(n, (0, 0))
        M[n + '0'] = M['pelvis'] @ K.around(a, K.rot('Y', sw[0]))
        M[n + '1'] = M[n + '0'] @ K.around(b, K.rot('Y', sw[1]))
    return M


# ───────────── 철퇴·방패 (가방 그림을 손 자리에) ─────────────
def sockets(B, M, p):
    """{'w': 철퇴, 'off': 방패} 의 (돌림, 자리): 몸 좌표. 철퇴 자루 = 로컬 Z, 방패 앞면 = 로컬 +Y"""
    w, t = B.rest['handR']
    g = w + (t - w).normalized() * 0.06 * 1.08
    z = V(p['aim']).normalized()
    x = z.cross(V((0, 1, 0))).normalized()
    Rw = Matrix((x, z.cross(x), z)).transposed()
    n, u = (V(q).normalized() for q in p['sh'])
    u = (u - n * u.dot(n)).normalized()
    Rs = Matrix((n.cross(u), n, u)).transposed()
    a, b = M['farmL'] @ B.rest['farmL'][0], M['farmL'] @ B.rest['farmL'][1]
    hl = B.rest['handL']
    return {'arm': (np.array(a.lerp(b, 0.3)), np.array(M['handL'] @ (hl[1] + (hl[1] - hl[0]).normalized() * 0.05))), 'w': (np.array(Rw), np.array(M['handR'] @ g)), 'off': (np.array(Rs), np.array(a.lerp(b, 0.62) + n * p.get('gap', 0.085) + V(p.get('sat', (0, 0, 0.02)))))}


SPEC = {'p': ((400, 480), (200, 432), 164, 78, 2, -17), 'f': ((320, 340), (160, 248), 82, 60, 3, 0), 'b': ((320, 340), (160, 248), 82, 60, 3, 90)}
_built = {}


def arms(kind, tier, sock, view, depth=None, extra=None):
    """철퇴(w)·방패(off) 한 장면. depth = 몸의 깊이 그림 (카메라 쪽이 큼): 몸에 가린 곳은 비운다"""
    import weapon_skin as WS
    cls = 'paladin' if kind == 'w' else 'paladin_off'
    size, o, sc, tilt, ss, yaw = SPEC[view]
    if (cls, tier, view == 'p') not in _built:
        _built[cls, tier, view == 'p'] = WS.build(cls, tier, 460 if view == 'p' else 330)
    W = _built[cls, tier, view == 'p']
    C = WS.cam(tilt, yaw)
    R, T = sock
    if kind == 'w':
        R = WS.face(R, C, 0.5 if view == 'p' else 0.7)
    im, _ = WS.draw(W, (R, T), C, o, sc, size, ss, WS.GAIN[cls][tier])
    q = W[0] @ (C @ R).T + C @ T
    x, y = (o[0] + sc * q[:, 0]).astype(int), (o[1] - sc * q[:, 1]).astype(int)
    ok = (x >= 0) & (x < size[0]) & (y >= 0) & (y < size[1])
    zb = np.full(size[0] * size[1], -99.0)
    np.maximum.at(zb, (y * size[0] + x)[ok], q[ok, 2])
    zb = zb.reshape(size[1], size[0])
    for _ in range(3):       # 테두리까지 번지게
        zb = np.where(zb > -90, zb, np.max([np.roll(zb, 1, 0), np.roll(zb, -1, 0), np.roll(zb, 1, 1), np.roll(zb, -1, 1)], 0))
    if depth is not None:
        hold = np.zeros(depth.shape, bool)
        if extra is not None and (C @ R)[2, 1] > 0:      # 방패 앞면이 보일 때: 방패 든 팔은 늘 방패 뒤 (주먹이 뚫고 나오지 않게)
            a, b = (C @ np.asarray(e) for e in extra)
            yy, xx = np.mgrid[0:size[1], 0:size[0]]
            P = np.stack([(xx + 0.5 - o[0]) / sc, (o[1] - yy - 0.5) / sc, np.maximum(depth, -90)], -1)
            t = np.clip(((P - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[..., None]
            hold = np.linalg.norm(P - (a + t * (b - a)), axis=-1) < 0.13
        im[..., 3] *= (depth < zb + 0.004) | hold
    return im, zb


def depth_map(path):
    """몸의 깊이 (카메라에서 가까울수록 큼, 없는 곳 -99)"""
    sc, vl = bpy.context.scene, bpy.context.view_layer
    m = bpy.data.materials.get('DEPTH')
    if not m:
        m = bpy.data.materials.new('DEPTH')
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        cd, em, ou = nt.nodes.new('ShaderNodeCameraData'), nt.nodes.new('ShaderNodeEmission'), nt.nodes.new('ShaderNodeOutputMaterial')
        nt.links.new(cd.outputs['View Z Depth'], em.inputs['Color'])
        nt.links.new(em.outputs[0], ou.inputs['Surface'])
    keep = sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.exposure, sc.render.image_settings.file_format, sc.render.filter_size, sc.render.resolution_percentage
    sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.exposure = 1, False, 0
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    sc.render.filter_size = 0.01
    vl.material_override = m
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    vl.material_override = None
    sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.exposure, sc.render.image_settings.file_format, sc.render.filter_size, _ = keep
    sc.render.image_settings.color_depth = '8'
    im = bpy.data.images.load(path)
    w, h = im.size
    px = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1]
    bpy.data.images.remove(im)
    return np.where(px[..., 3] > 0.5, 30 - px[..., 0] / np.maximum(px[..., 3], 1e-3), -99)


def load_png(p):
    im = bpy.data.images.load(p)
    w, h = im.size
    px = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1].copy()
    bpy.data.images.remove(im)
    return px


def over(a, b):
    k = b[..., 3:]
    al = k + a[..., 3:] * (1 - k)
    return np.concatenate([(b[..., :3] * k + a[..., :3] * a[..., 3:] * (1 - k)) / np.maximum(al, 1e-4), al], -1)


def camera(view, s):
    """hero.py 와 같은 칸·크기: p = 정면 초상화(200x240, 82px/m, 78°), f·b = 필드 앞·뒤 (160x170, 41px/m, 60°)"""
    w, h, foot, px, tilt = (200, 240, 24, 82, 78) if view == 'p' else (160, 170, 46, 41, 60)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = int(w * s), int(h * s)
    bpy.ops.object.camera_add(rotation=(D2(tilt), 0, D2(45)))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(w, h) / px
    m = cam.matrix_world.to_3x3()
    cam.location = m @ V((0, (h / 2 - foot) / px, 30))
    sc.camera = cam


FACES = {'p': -17, 'f': 0, 'b': 90}      # p = 정면(-45)에서 28도 비스듬히


def setup(s, n):
    style.reset()
    style.setup_render(s, samples=n, outline=True)
    sc = bpy.context.scene
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = 0.45
    style.add_lights()
    studio()


TIER = {0: 1, 1: 2, 2: 4, 3: 5}

if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--') + 1:]
    opt = dict(a.split('=') for a in A[1:])
    s = float(opt.get('s', 2))
    for L in [int(v) for v in opt.get('look', '3').split(',')]:
        setup(s, int(opt.get('n', 16)))
        B = knight(L, int(opt['helm']) if 'helm' in opt else None)
        for name in opt.get('pose', 'stand').split(','):
            p = POSES[name]
            M = mats(B, p)
            for view in opt.get('view', 'p'):
                camera(view, s)
                K.apply(B, M, D2(FACES[view] + float(opt.get('turn', 0))))
                f = os.path.join(A[0], f'k{L}_{name}_{view}{opt.get("tag", "")}.png')
                style.render_to(f)
                if 'arm' in opt:       # 철퇴·방패까지 겹친 모습 (게임 그림 크기 s=2)
                    import weapon_skin as WS
                    d, im = depth_map(f[:-4] + '.exr'), load_png(f)
                    S = sockets(B, M, p)
                    a, za = arms('w', TIER[L], S['w'], view, d)
                    b, zb = arms('off', TIER[L], S['off'], view, d, S['arm'])
                    a[..., 3] *= ~((zb > za) & (b[..., 3] > 0.5))
                    WS.save(f, over(over(im, b), a))
    print('DONE')
