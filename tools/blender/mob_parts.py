# 여러 몹이 같이 쓰는 부품과 움직임: 로브·두건·뼈 몸·활·날개·벌레 다리·마디 몸, 두 발 몹의 걷기·때리기·쓰러지기 틀
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import necro_minions as NM
import style

V = Vector
W2 = 2 * math.pi


def solid(name, c, **kw):
    a = dict(noise_scale=12, noise_mix=0.5, dark=0.5, bump=0.4)
    a.update(kw)
    return style.material(name, c, **a)


def mul(c, k):
    return tuple(x * k for x in c)


def lerp(a, b, t):
    return tuple(x * (1 - t) + y * t for x, y in zip(a, b))


class M_:
    """necro_minions 도우미에 넘기는 재질 묶음"""

    def __init__(self, bone, eye):
        self.dark, self.eye_c, self.bone = style.material('hole', (0.012, 0.007, 0.004), noise_mix=0.1), eye, bone


def flames(name='eyefire', strength=1.5):
    """점 색을 그대로 빛으로 (불꽃 털). 이름이 eye 로 시작해 쓰러지면 같이 꺼진다"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'Col'
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Strength'].default_value = strength
    o = nt.nodes.new('ShaderNodeOutputMaterial')
    nt.links.new(a.outputs['Color'], e.inputs['Color'])
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def cracks(mat, color, strength=1.6, scale=8, width=0.05):
    """살갗이 갈라져 속이 비치는 빛"""
    nt = mat.node_tree
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'rest'
    v = nt.nodes.new('ShaderNodeTexVoronoi')
    v.feature = 'DISTANCE_TO_EDGE'
    v.inputs['Scale'].default_value = scale
    r = nt.nodes.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = width * 0.4, width
    r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = (1, 1, 1, 1), (0, 0, 0, 1)
    warp = nt.nodes.new('ShaderNodeTexNoise')  # 금이 반듯한 그물이 되지 않게 비틂
    warp.inputs['Scale'].default_value = 7
    add = nt.nodes.new('ShaderNodeVectorMath')
    add.operation = 'MULTIPLY_ADD'
    add.inputs[1].default_value = (0.16, 0.16, 0.16)
    nt.links.new(at.outputs['Vector'], warp.inputs['Vector'])
    nt.links.new(warp.outputs['Color'], add.inputs[0])
    nt.links.new(at.outputs['Vector'], add.inputs[2])
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = 4.5
    n.inputs['Detail'].default_value = 1
    mm = nt.nodes.new('ShaderNodeMath')
    mm.operation = 'MULTIPLY'
    g = nt.nodes.new('ShaderNodeMath')
    g.operation = 'MULTIPLY_ADD'
    g.inputs[1].default_value, g.inputs[2].default_value = strength * 7, -strength * 3.75
    g.use_clamp = False
    nt.links.new(add.outputs[0], v.inputs['Vector'])
    nt.links.new(at.outputs['Vector'], n.inputs['Vector'])
    nt.links.new(v.outputs['Distance'], r.inputs['Fac'])
    nt.links.new(n.outputs['Fac'], g.inputs[0])
    mx = nt.nodes.new('ShaderNodeMath')
    mx.operation = 'MAXIMUM'
    mx.inputs[1].default_value = 0.0
    nt.links.new(g.outputs[0], mx.inputs[0])
    mn = nt.nodes.new('ShaderNodeMath')
    mn.operation = 'MINIMUM'
    mn.inputs[1].default_value = strength * 0.6
    nt.links.new(mx.outputs[0], mn.inputs[0])
    nt.links.new(r.outputs['Color'], mm.inputs[0])
    nt.links.new(mn.outputs[0], mm.inputs[1])
    bs = nt.nodes['Principled BSDF']
    bs.inputs['Emission Color'].default_value = (*color, 1)
    nt.links.new(mm.outputs[0], bs.inputs['Emission Strength'])
    return mat


# ───────────── 천 ─────────────
def cloth_mat(name='clothskin'):
    return K.flesh_mat(name, noise=6, mix=0.4, bump=0.5, rough=0.92, spec=0.05)


def skirt(B, rings, col, mat, folds=7, depth=0.13, jag=0.2, seed=1, arc=None, legs=0.85, dirt=None, n=56):
    """로브 자락: 걸으면 다리를 따라 펄럭인다. rings = [(높이, 앞뒤, 옆, 중심)] 위 → 아래"""
    o = NM.rags(rings, mat, folds=folds, depth=depth, jag=jag, seed=seed, arc=arc, n=n)
    o.modifiers.clear()
    for v in list(o.modifiers):
        o.modifiers.remove(v)
    m = len(o.data.vertices)
    vs = np.empty(m * 3, np.float32)
    o.data.vertices.foreach_get('co', vs)
    vs = vs.reshape(-1, 3)
    cols = n if arc is None else n + 1
    rad = np.linalg.norm(vs[:, :2], axis=1).reshape(-1, cols)
    rel = ((rad - rad.min(1, keepdims=True)) / np.maximum(np.ptp(rad, axis=1), 1e-4)[:, None]).ravel()
    ang = np.arctan2(vs[:, 1], vs[:, 0])
    fold = 0.5 + 0.5 * np.sin(ang * folds * 2 + seed)
    z0, z1 = rings[0][0], rings[-1][0] - jag * 0.6
    t = np.clip((z0 - vs[:, 2]) / max(1e-4, z0 - z1), 0, 1)
    c = np.tile(K.rgb(col), (m, 1)) * (0.5 + 0.35 * rel + 0.45 * fold)[:, None]
    d = K.rgb(dirt or mul(col, 0.4))
    q = np.clip((t - 0.55) / 0.45, 0, 1)[:, None] * 0.75
    c = c * (1 - q) + d * q
    W = np.zeros((m, len(B.names)), np.float32)
    leg = np.clip((t - 0.1) / 0.9, 0, 1) * legs
    s = 1 / (1 + np.exp(-vs[:, 1] / 0.035))
    low = np.clip((t - 0.4) / 0.5, 0, 1) * 0.7
    I = B.names.index
    W[:, I('pelvis')] = 1 - leg
    for k, side in ((s, 'L'), (1 - s, 'R')):
        W[:, I('thigh' + side)] = leg * k * (1 - low)
        W[:, I('shin' + side)] = leg * k * low
    for nm, typ, data in (('Col', 'FLOAT_COLOR', np.concatenate([np.clip(c, 0, 1), np.ones((m, 1), np.float32)], 1)), ('rest', 'FLOAT_VECTOR', vs)):
        a = o.data.attributes.new(nm, typ, 'POINT')
        a.data.foreach_set('color' if typ == 'FLOAT_COLOR' else 'vector', data.astype(np.float32).ravel())
    B.skins.append([o, vs, W])
    return o


def folds(k=11, amt=0.22, tw=5):
    def f(v, n, c):
        a = np.arctan2(v[:, 1], v[:, 0] + 0.02)
        return c * (1 - amt * (0.5 + 0.5 * np.sin(a * k + v[:, 2] * tw)))[:, None]
    return f


def robe_top(B, col, mat, bulk=1.0, sleeve=0.072, trim=None, cell=0.0115):
    """로브 윗도리: 어깨가 처진 몸통 + 넓게 벌어진 소매"""
    r, u = B.rest, bulk
    pz, bz, cz, nz = (r[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck'))
    sy = r['uarmL'][0].y
    B.col = col
    B.ell('chest', (0, 0, (cz + nz) / 2), (0.112 * u, sy * 0.92, (nz - cz) * 0.62), k=0.05)
    B.cone('chest', (-0.015, -sy * 0.8, nz - 0.05), (-0.015, sy * 0.8, nz - 0.05), 0.062 * u, 0.062 * u, k=0.05)
    B.cone('belly', (0, 0, bz - 0.02), (0, 0, cz + 0.03), 0.105 * u, 0.112 * u, k=0.05)
    B.ell('pelvis', (0, 0, pz + 0.02), (0.112 * u, 0.135 * u, 0.08), k=0.05)
    for s, y in (('L', 1), ('R', -1)):
        a, b = r['uarm' + s]
        c = r['farm' + s][1]
        d = (c - b).normalized()
        B.cone('uarm' + s, a, b, 0.058 * u, 0.05 * u, k=0.03)
        B.cone('farm' + s, b, c, 0.048 * u, sleeve, k=0.03)
        B.cone('farm' + s, c - d * 0.02, c + V((-0.03, 0, -0.03)), sleeve * 0.95, sleeve * 0.75, k=0.02, col=trim or col)
        B.cone('farm' + s, c - d * 0.03, c + d * 0.2, sleeve * 0.55, sleeve * 1.1, k=0.012, op='-')
    B.build('robe', cell=cell, mat=mat, ao=(0.035, 0.8), ridge=(0.03, 0.45), shade=folds())


def hood(B, col, mat, q=1.0, tip=0.1, eye=None, eye_r=0.0125, look=0.0, face=True, dx=0.0, trim=None):
    """깊은 두건: 속은 어둡고 눈만 보인다"""
    h = B.rest['head'][0]
    c = V((h.x + 0.02 + dx, 0, h.z + 0.095))
    nz = B.rest['neck'][0].z
    B.col = col
    B.ell('head', c, (0.118 * q, 0.1 * q, 0.125 * q), k=0.03)
    B.path('head', [c + V((-0.03, 0, 0.07)) * q, c + V((-0.1, 0, 0.1)) * q, c + V((-0.13 - tip * 0.6, 0, 0.09 + tip * 0.2)) * q], [0.075 * q, 0.055 * q, 0.012], k=0.04)
    B.path('head', [c + V((0.09, 0.075, -0.09)) * q, c + V((0.1, 0.07, 0.03)) * q, c + V((0.085, 0, 0.115)) * q, c + V((0.1, -0.07, 0.03)) * q, c + V((0.09, -0.075, -0.09)) * q], [0.02 * q] * 5, k=0.02, col=trim or mul(col, 1.3))
    B.cone('neck', c + V((-0.02, 0, -0.08)), (0.0, 0, nz - 0.03), 0.092 * q, 0.125 * q, k=0.04)
    B.cone('chest', (0.0, -0.09, nz - 0.03), (0.0, 0.09, nz - 0.03), 0.075, 0.075, k=0.04)
    B.ell('head', c + V((0.1, 0, -0.015)) * q, (0.1 * q, 0.066 * q, 0.098 * q), k=0.012, op='-')
    B.build('hood', cell=0.0085, mat=mat, ao=(0.022, 0.85), ridge=(0.022, 0.5))
    if face:
        dark = style.material('void', (0.006, 0.004, 0.004), noise_mix=0.1)
        with B.rigid('head'):
            C.ball(c + V((0.012, 0, -0.02)) * q, 0.086 * q, dark, scale=(0.9, 0.86, 1.05), sub=1)
            if eye:
                for y in (1, -1):
                    e = C.eye(c + V((0.088, 0.033 * y, 0.0)) * q, eye_r * q, eye, 1.7)
                    e.scale = (0.6, 1.3, 0.75)
    return c


def staff(wood, p, up=0.75, down=0.6, r=0.016, ax=(1, 0, 0), knots=True):
    """지팡이: 쉬는 자세에서 앞(+X)이 위. 끝 자리를 돌려준다"""
    a = V(ax).normalized()
    pts = [p - a * down, p - a * down * 0.4 + V((0, 0.006, 0.01)), p + a * up * 0.3 + V((0, -0.006, -0.008)), p + a * up]
    C.chain(pts, [r * 0.8, r, r, r * 1.25], wood, joints=False)
    if knots:
        for k in (0.35, 0.8):
            C.ball(p + a * up * k, r * 1.5, wood, sub=0)
    return p + a * up


# ───────────── 뼈 몸 ─────────────
def skel_body(B, bone, rib=1.0, hands='LR', wide=1.0):
    J = B.rest
    pz, bz, cz, nz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck'))
    with B.rigid('pelvis'):
        C.ball((0, 0, pz + 0.02), 0.07, bone, scale=(0.7, 1.4, 0.7))
        for k in (1, -1):
            C.ball((0.01, 0.075 * k, pz + 0.05), 0.066, bone, scale=(0.45, 0.95, 1.05))
    with B.rigid('belly'):
        for i in range(4):
            C.ball((-0.03, 0, bz + i * 0.045), 0.034, bone, scale=(1, 1.2, 0.6), sub=1)
    with B.rigid('chest'):
        for i in range(6):
            C.ball((-0.055 + 0.004 * i, 0, cz + i * 0.045), 0.033, bone, scale=(1, 1.2, 0.6), sub=1)
        NM.ribs(bone, (0.03, 0, cz - 0.02), 0.25, 0.135 * wide, 0.22, n=5, r=0.0185 * rib, lean=0.0, gap=0.2)
        C.limb((0.1, 0, cz + 0.2), (0.105, 0, cz + 0.02), 0.02, 0.012, bone, sub=0)
        for k in (1, -1):
            C.limb((0.06, 0.02 * k, nz - 0.03), (0, 0.16 * k, nz - 0.04), 0.017, 0.02, bone, sub=0, verts=7)
    with B.rigid('neck'):
        for i in range(3):
            C.ball((0.005 + i * 0.01, 0, nz + 0.01 + i * 0.035), 0.03, bone, scale=(1, 1.1, 0.6), sub=1)
    for s in 'LR':
        for n, rad in (('uarm', 0.0235), ('farm', 0.021), ('thigh', 0.03), ('shin', 0.026)):
            a, b = J[n + s]
            with B.rigid(n + s):
                NM.bone(bone, a, b, rad, end=1.35)
                if n == 'farm':
                    NM.bone(bone, a + V((0.022, 0, 0)), b + V((0.014, 0, 0)), rad * 0.62, end=1.1)
        a, b = J['foot' + s]
        with B.rigid('foot' + s):
            C.ball(a + V((-0.02, 0, -0.02)), 0.028, bone)
            for i in range(3):
                C.limb(a + V((0, (i - 1) * 0.022, -0.02)), V((b.x + 0.02, b.y + (i - 1) * 0.038, 0.014)), 0.0165, 0.008, bone, sub=0, verts=6)
        if s in hands:
            w, t = J['hand' + s]
            with B.rigid('hand' + s):
                NM.hand(bone, w, (t - w), size=0.95, curl=0.5)


def bone_fist(B, s, bone):
    w, t = B.rest['hand' + s]
    y = 1 if s == 'L' else -1
    g = w + (t - w).normalized() * 0.05
    with B.rigid('hand' + s):
        C.ball(g, 0.038, bone)
        for i in range(4):
            C.ball(g + V(((i - 1.5) * 0.026, -0.02 * y, -0.022)), 0.017, bone, sub=1)
    return g


def scatter(B, M, t, seed=12, flat=None, spread=1.0, high=('chest', 'head')):
    """와르르: 조각마다 따로 떨어짐"""
    rnd = random.Random(seed)
    G = {}
    for n in B.names:
        a, b = B.rest[n]
        c0 = M[n] @ a.lerp(b, 0.5)
        ang, sp = rnd.uniform(0, 6.28), (rnd.uniform(0.05, 0.2) + max(0, c0.z) * 0.12) * spread
        lie = (flat or {}).get(n, {'chest': 0.1, 'head': 0.1, 'pelvis': 0.07}.get(n, 0.035))
        end = V((c0.x * 0.7 + math.cos(ang) * sp, c0.y * 0.9 + math.sin(ang) * sp, lie))
        late = min(1, max(0, c0.z) / 1.2) * 0.3
        k = max(0, min(1, (t - late * 0.6) / (1 - late * 0.6)))
        pos = V((c0.x + (end.x - c0.x) * k, c0.y + (end.y - c0.y) * k, c0.z + (end.z - c0.z) * k * k))
        R0 = M[n].to_3x3()
        d = (R0 @ (b - a)).normalized()
        f = V((0.1, -0.5, 0.75)) if n == 'head' else V((math.cos(ang + 0.6), math.sin(ang + 0.6), 0.04))
        Q = Matrix.Identity(3).to_quaternion().slerp(d.rotation_difference(f), k)
        G[n] = Matrix.Translation(pos) @ (Q.to_matrix() @ R0).to_4x4() @ Matrix.Translation(-a.lerp(b, 0.5))
    if 'jaw' in G:
        G['jaw'] = G['head']
    return G


# ───────────── 활 ─────────────
def bow_rest(r):
    for n in ('strA', 'strB', 'arrow'):
        r[n] = ((0, 0, 0), (0, 0, 1))
    return r


def bow(B, g, wood, wrap, string, metal, L=0.42):
    """활: 쉬는 자세에서 팔이 아래로 → 활은 앞뒤로 누워 있다 (팔을 앞으로 뻗으면 선다)"""
    pts = [(u, 0.115 * u * u - (0.05 * max(0, abs(u) - 0.75) * 4)) for u in [i / 6 - 1 for i in range(13)]]
    B.bow = [g + V((-L, 0, pts[0][1])), g + V((L, 0, pts[-1][1])), g]
    with B.rigid('handL'):
        C.chain([g + V((u * L, 0, z)) for u, z in pts], [0.009 + 0.012 * (1 - abs(u)) for u, z in pts], wood, joints=False)
        C.limb(g + V((-0.05, 0, 0)), g + V((0.05, 0, 0)), 0.023, 0.023, wrap, sub=0)
        for u in (0.55, -0.55):
            C.limb(g + V((u * L - 0.015, 0, 0.115 * u * u)), g + V((u * L + 0.015, 0, 0.115 * u * u)), 0.02, 0.02, wrap, sub=0)
    for n in ('strA', 'strB'):
        with B.rigid(n):
            C.limb((0, 0, 0), (0, 0, 1), 0.0045, 0.0045, string, sub=0, verts=5)
    with B.rigid('arrow'):
        C.limb((0, 0, 0), (0, 0, 0.6), 0.0075, 0.0075, wood, sub=0, verts=6)
        C.limb((0, 0, 0.6), (0, 0, 0.7), 0.02, 0.001, metal, sub=0, verts=5)
        for i in range(3):
            a = i / 3 * W2
            C.limb((0, 0, 0.02), (0.02 * math.cos(a), 0.02 * math.sin(a), 0.0), 0.012, 0.004, string, sub=0, verts=4)
            C.limb((0, 0, 0.1), (0.02 * math.cos(a), 0.02 * math.sin(a), 0.04), 0.012, 0.004, string, sub=0, verts=4)


def aim(a, b, scale=None):
    d = V(b) - V(a)
    m = Matrix.Translation(a) @ V((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
    return m @ Matrix.Diagonal((1, 1, d.length if scale is None else scale, 1))


def bow_string(B, M, drawn, arrow):
    """drawn = 시위를 오른손까지 당긴 정도 0~1"""
    A, D, g = (M['handL'] @ p for p in B.bow)
    w, t = B.rest['handR']
    hand = M['handR'] @ w.lerp(t, 0.6)
    n = A.lerp(D, 0.5).lerp(hand, drawn)
    M['strA'], M['strB'] = aim(A, n), aim(D, n)
    M['arrow'] = aim(n, g, 1.0) if arrow else Matrix.Translation(g) @ Matrix.Scale(0.001, 4)
    return M


# ───────────── 날개 ─────────────
def wing_rest(r, z, s=1.0, x=-0.07):
    for n, y in (('L', 1), ('R', -1)):
        p = V((x, 0.05 * y, z))
        w = p + V((-0.1, 0.24 * y, 0.22)) * s
        r['wa' + n], r['wb' + n] = (p, w), (w, w + V((-0.12, 0.3 * y, 0.02)) * s)
    return r


def wings(B, bone, skin, s=1.0, ragged=0.0, seed=1):
    """박쥐 날개: 뼈대 + 찢어진 막"""
    rnd = random.Random(seed)
    for n, y in (('L', 1), ('R', -1)):
        p, w = B.rest['wa' + n]
        T = [w + V((-0.16, 0.36 * y, 0.06)) * s, w + V((-0.15, 0.27 * y, -0.2)) * s, w + V((-0.1, 0.12 * y, -0.36)) * s]
        low = p + V((-0.05, 0.02 * y, -0.24)) * s

        def web(c, a, b, name):
            """c 에서 부채꼴, a~b 가장자리는 안으로 파임"""
            vs, fs, k = [c], [], 7
            for i in range(k + 1):
                f = i / k
                e = a.lerp(b, f)
                e = e.lerp(c, (0.24 * math.sin(f * math.pi)) + (rnd.uniform(0, ragged) if 0 < i < k else 0))
                vs.append(e)
            for i in range(k):
                fs.append((0, i + 1, i + 2))
            o = NM.mesh(name, vs, fs, skin, smooth=False)
            m = o.modifiers.new('S', 'SOLIDIFY')
            m.thickness = 0.008
        with B.rigid('wa' + n):
            C.limb(p, w, 0.024 * s, 0.018 * s, bone, sub=0)
            web(p, w, T[2], 'web')
            web(p, T[2], low, 'web')
        with B.rigid('wb' + n):
            C.ball(w, 0.026 * s, bone, sub=1)
            C.limb(w, w + V((0.05, 0.02 * y, 0.08)) * s, 0.014 * s, 0.001, bone, sub=0, verts=5)
            for t in T:
                C.limb(w, t, 0.013 * s, 0.004 * s, bone, sub=0, verts=6)
            web(w, T[0], T[1], 'web')
            web(w, T[1], T[2], 'web')


def wing_pose(B, M, up=0, back=0, fold=0):
    """up = 날갯짓 각도 (+ 위로), back = 뒤로 모음, fold = 바깥 마디 접기"""
    for n, y in (('L', 1), ('R', -1)):
        a, b = B.rest['wa' + n][0], B.rest['wb' + n][0]
        M['wa' + n] = M['chest'] @ K.around(a, K.euler(0, back * y, up * y))
        M['wb' + n] = M['wa' + n] @ K.around(b, K.euler(0, fold * y, up * 0.5 * y))
    return M


def tail_rest(r, pts):
    for i in range(len(pts) - 1):
        r[f'tail{i}'] = (V(pts[i]), V(pts[i + 1]))
    return r


def tail_pose(B, M, w, amp=14, lift=0):
    par, i = 'pelvis', 0
    while f'tail{i}' in B.rest:
        n = f'tail{i}'
        M[n] = M[par] @ K.around(B.rest[n][0], K.euler(lift, amp * math.sin(w - i * 0.9), 0))
        par, i = n, i + 1
    return M


# ───────────── 두 발 몹 움직임 ─────────────
BASE = dict(root=(-0.03, 0, -0.05), pelvis=(8, 0, 0), belly=(8, 0, 0), chest=(10, 0, 0), neck=(0, 0, 0), head=(-20, 0, 0), jaw=0,
            hands={'L': (0.28, 0.28, 0.62), 'R': (0.24, -0.28, 0.62)}, elbows={'L': (-0.7, 1, -0.1), 'R': (-0.7, -1, -0.1)}, wrist={'L': (-20, 0, 0), 'R': (-20, 0, 0)},
            feet={'L': (0.1, 0.11, 0.07), 'R': (-0.12, -0.11, 0.07)}, toes={'L': 0, 'R': 0})


def fall_back(B, base, t):
    H = B.rest['pelvis'][0].z
    fz = base['feet']['L'][2]
    a = {**base, 'root': (-0.08, 0, -0.08), 'pelvis': (-12, 10, 0), 'belly': (-12, 0, 0), 'chest': (-14, 8, 0), 'head': (-14, 0, 0), 'jaw': 24, 'hands': {'L': (0.2, 0.5, 0.95), 'R': (0.1, -0.5, 0.9)}, 'wrist': {}}
    b = {**base, 'root': (-0.2, 0, -H * 0.55), 'pelvis': (-46, 12, 0), 'belly': (-6, 0, 0), 'chest': (-4, 6, 0), 'head': (4, 0, 0), 'jaw': 24, 'hands': {'L': (-0.05, 0.55, 0.62), 'R': (-0.2, -0.55, 0.5)}, 'wrist': {}, 'feet': {'L': (0.24, 0.15, fz), 'R': (0.1, -0.15, fz)}}
    c = {**base, 'root': (-0.2, 0, -H + B.lie), 'pelvis': (-86, 14, 0), 'belly': (-2, 0, 0), 'chest': (2, 6, 0), 'neck': (0, 0, 0), 'head': (4, 22, 0), 'jaw': 20, 'hands': {'L': (-0.62, 0.5, 0.05), 'R': (-0.42, -0.52, 0.05)}, 'wrist': {},
         'feet': {'L': (0.36, 0.2, fz + 0.02), 'R': (0.22, -0.18, fz + 0.06)}, 'toes': {'L': -40, 'R': -30}}
    return K.keys([(0, base), (0.25, a), (0.65, b), (1, c)], t)


def fall_front(B, base, t):
    H = B.rest['pelvis'][0].z
    fz = base['feet']['L'][2]
    a = {**base, 'root': (-0.02, 0, -0.14), 'pelvis': (14, -8, 0), 'belly': (20, 0, 0), 'chest': (20, -6, 0), 'head': (16, 0, 0), 'hands': {'L': (0.26, 0.16, 0.66), 'R': (0.24, -0.2, 0.6)}, 'wrist': {}}
    b = {**base, 'root': (0.04, 0, -H * 0.55), 'pelvis': (44, -10, 0), 'belly': (16, 0, 0), 'chest': (12, -6, 0), 'head': (12, 0, 0), 'hands': {'L': (0.5, 0.3, 0.2), 'R': (0.4, -0.36, 0.18)}, 'wrist': {}, 'feet': {'L': (-0.1, 0.13, fz), 'R': (-0.24, -0.13, fz)}, 'toes': {'L': 40, 'R': 50}}
    c = {**base, 'root': (0.0, 0, -H + B.lie), 'pelvis': (84, -12, 0), 'belly': (4, 0, 0), 'chest': (0, -4, 0), 'neck': (0, 0, 0), 'head': (-8, 34, 0), 'hands': {'L': (0.62, 0.36, 0.04), 'R': (0.3, -0.5, 0.04)}, 'wrist': {},
         'feet': {'L': (-0.5, 0.14, fz), 'R': (-0.42, -0.18, fz)}, 'toes': {'L': 62, 'R': 62}}
    return K.keys([(0, base), (0.25, a), (0.65, b), (1, c)], t)


def breathe(b, w, k=1.0):
    """가만히 서서 숨 쉬기: 가슴이 부풀고 어깨와 손이 조금 늦게 따라 오르내리며 고개를 천천히 돌린다"""
    s, c = math.sin, math.cos
    add = lambda q, d: tuple(x + y * k for x, y in zip(q, d))  # noqa: E731
    return {**b, 'root': add(b['root'], (0, 0.006 * s(w), 0.006 * s(w))), 'belly': add(b['belly'], (1.4 * s(w - 0.4), 0, 0)), 'chest': add(b['chest'], (-2.6 * s(w - 0.6), 1.6 * c(w - 0.3), 0)),
            'head': add(b['head'], (2.4 * s(w - 1.2), 5 * c(w - 0.8), 1.4 * s(w))), 'jaw': b['jaw'] + 2 * k * (1 + s(w - 0.5)),
            'hands': {n: add(h, (0.008 * s(w - 1), 0.004 * y * s(w - 0.6), 0.014 * s(w - 0.8 - 0.3 * y))) for (n, h), y in zip(b['hands'].items(), (1, -1))}}


def biped(base, atk, stride=0.18, lift=0.09, duty=0.6, width=0.1, arms=(0.12, 0.12), bob=0.02, twist=8, nod=6, fall=fall_back, extra=None, hover=None, cast=None, acts=None, calm=None):
    """두 발 몹 자세 함수. atk = [(시각, 바꿀 자세)...], cast = 준보스 기술 동작(a2), hover = 떠다니는 높이
    acts = {동작: [(시각, 바꿀 자세)...] 또는 (base, w) → 자세}, calm = 가만히 있을 때 숨 쉬는 크기 (없으면 멈춘 그림 한 장)"""
    kw = {k: v for k, v in locals().items() if k not in ('base', 'atk')}
    raw = base
    base = {**BASE, **base}

    def pose(B, act, t):
        w = W2 * t
        p = dict(base)
        fz = base['feet']['L'][2]
        if act == 'walk' and hover is None:
            feet, toes = {}, {}
            for s, o, y in (('L', 0, 1), ('R', 0.5, -1)):
                x, z, a = K.step(t + o, stride, lift, duty)
                feet[s], toes[s] = (x, width * y, fz + z), a
            c, sn = math.cos(w), math.sin(w)
            r, hl, hr = base['root'], base['hands']['L'], base['hands']['R']
            add = lambda q, d: tuple(a + b for a, b in zip(q, d))  # noqa: E731
            p.update(root=(r[0] + 0.02, 0.02 * math.sin(w + 0.9), r[2] - 0.015 + bob * math.cos(2 * w + 2.4)), pelvis=add(base['pelvis'], (2, -twist * c, 3 * sn)), belly=add(base['belly'], (0, twist * 0.6 * c, 0)),
                     chest=add(base['chest'], (2, twist * 1.3 * c, -4 * sn)), head=add(base['head'], (-3, -twist * c, nod * math.sin(w + 0.5))),
                     hands={'L': (hl[0] - arms[0] * c, hl[1], hl[2] + 0.03 * sn), 'R': (hr[0] + arms[1] * c, hr[1], hr[2] - 0.03 * sn)}, feet=feet, toes=toes)
        elif act == 'walk' or (hover is not None and act == 'idle'):
            r = base['root']
            sn = math.sin(w)
            p['root'] = (r[0], 0.02 * math.cos(w), r[2] + 0.03 * sn)
            p['chest'] = (base['chest'][0] + 3 * math.sin(w + 1), base['chest'][1] + 5 * math.cos(w), 0)
            p['hands'] = {s: (h[0] + 0.02 * math.sin(w + 2), h[1], h[2] + 0.03 * math.sin(w + 0.8)) for s, h in base['hands'].items()}
            f = base['feet']
            p['feet'] = {'L': (f['L'][0] + 0.06 * math.sin(w - 1.2), f['L'][1] + 0.03 * math.cos(w), f['L'][2]), 'R': (f['R'][0] + 0.06 * math.sin(w - 2.2), f['R'][1] + 0.03 * math.cos(w), f['R'][2])}
        elif act in ('a1', 'a2'):
            p = K.keys([(0, base)] + [(k, {**base, **d}) for k, d in (atk if act == 'a1' or not cast else cast)] + [(1, base)], t)
        elif acts and act in acts:
            k = acts[act]
            p = k(base, w) if callable(k) else K.keys([(0, base)] + [(a, {**base, **d}) for a, d in k] + [(1, base)], t)
        elif act == 'idle' and calm:
            p = breathe(base, w, calm)
        elif act == 'death' and fall != 'scatter':
            p = fall(B, base, t)
        M = K.human_pose(B, **p)
        if fall == 'scatter' and act == 'death' and t > 0:
            if extra:
                M = extra(B, M, 'idle', 0) or M
            return scatter(B, M, t)
        return (extra(B, M, act, t) or M) if extra else M
    pose.again = lambda **new: biped(raw, new.pop('atk', atk), **{**kw, **new})   # 동작을 더해 다시 만들기
    return pose


# ───────────── 벌레 (다리 여섯) ─────────────
def bug_rest(z=0.2, L=0.3, wide=0.3, xs=(0.14, 0.0, -0.14)):
    r = {'body': ((-0.2, 0, z), (0.1, 0, z)), 'head': ((L * 0.62, 0, z), (L, 0, z * 0.9)), 'shellL': ((0.1, 0.01, z + 0.1), (-0.3, 0.1, z + 0.05)), 'shellR': ((0.1, -0.01, z + 0.1), (-0.3, -0.1, z + 0.05))}
    for i, x in enumerate(xs):
        for s, y in (('L', 1), ('R', -1)):
            fx = x * 2.0 + (0.06 if i == 0 else -0.04 if i == 2 else 0.0)
            a, k, f = V((x, 0.08 * y, z * 0.9)), V(((x + fx) / 2, wide * 0.62 * y, z * 1.45)), V((fx, wide * y, 0.012))
            r[f'l{i}{s}a'], r[f'l{i}{s}b'] = (a, k), (k, f)
    return r


def bug_legs(B, mat, r=0.018, hook=None):
    for i in range(3):
        for s in 'LR':
            a, k = B.rest[f'l{i}{s}a']
            f = B.rest[f'l{i}{s}b'][1]
            with B.rigid(f'l{i}{s}a'):
                C.limb(a, k, r * 1.25, r * 0.9, mat, sub=0, verts=7)
                C.ball(k, r * 1.05, mat, sub=0)
            with B.rigid(f'l{i}{s}b'):
                C.limb(k, k.lerp(f, 0.55), r * 0.9, r * 0.65, mat, sub=0, verts=7)
                C.limb(k.lerp(f, 0.55), f, r * 0.62, r * 0.12, mat, sub=0, verts=6)
                if hook:
                    C.limb(k.lerp(f, 0.6), k.lerp(f, 0.6) + V((0, 0.03 if s == 'L' else -0.03, 0.03)), r * 0.35, 0.001, hook, sub=0, verts=4)


def bug_pose(stride=0.1, lift=0.07, shells=0, lunge=0.16):
    def pose(B, act, t):
        w = W2 * t
        root, body, head, open_ = V((0, 0, 0)), (0, 0, 0), (0, 0, 0), shells
        curl = 0.0
        if act == 'walk':
            root, body = V((0, 0, 0.012 * math.sin(2 * w))), (2 * math.sin(2 * w), 3 * math.sin(w), 3 * math.cos(w))
        elif act == 'a1':
            p = K.keys([(0, dict(r=(0, 0, 0), b=(0, 0, 0), h=(0, 0, 0), o=0)), (0.45, dict(r=(-0.08, 0, 0.05), b=(-24, 0, 0), h=(-14, 0, 0), o=14)), (0.74, dict(r=(lunge, 0, -0.01), b=(10, 0, 0), h=(20, 0, 0), o=4)), (0.84, dict(r=(lunge, 0, -0.01), b=(8, 0, 0), h=(6, 0, 0), o=2)), (1, dict(r=(0, 0, 0), b=(0, 0, 0), h=(0, 0, 0), o=0))], t)
            root, body, head, open_ = V(p['r']), p['b'], p['h'], shells + p['o']
        c = B.rest['body'][0].lerp(B.rest['body'][1], 0.6)
        if act == 'death':  # 뒤집혀 다리를 오므림
            k = t * t * (3 - 2 * t)
            root, body, curl = V((-0.06 * k, 0, 0.16 * math.sin(min(1, t * 1.4) * math.pi) - (c.z - 0.13) * k)), (0, 20 * k, 172 * k), k
        M = {'body': Matrix.Translation(root) @ K.around(c, K.euler(*body))}
        M['head'] = M['body'] @ K.around(B.rest['head'][0], K.euler(*head))
        for s, y in (('L', 1), ('R', -1)):
            M['shell' + s] = M['body'] @ K.around(B.rest['shell' + s][0], K.euler(-open_ * 0.7, -open_ * y * 1.4, 0))
            for i in range(3):
                a, kn = B.rest[f'l{i}{s}a']
                f = B.rest[f'l{i}{s}b'][1]
                tgt = V(f)
                if act == 'walk':
                    x, z, _ = K.step(t + (0 if (i + (s == 'L')) % 2 else 0.5), stride, lift, 0.55)
                    tgt += V((x, 0, z))
                if act == 'a1' and i == 0:
                    tgt += V((root.x * 1.2, 0, max(0, -body[0]) * 0.008))
                if curl:
                    q = V((a.x * 1.2, y * (0.05 + 0.03 * i), a.z - 0.17))
                    tgt = tgt.lerp(M['body'] @ q, curl)
                A = M['body'] @ a
                hint = M['body'].to_3x3() @ V((0, 0.7 * y, 1))
                k2, e = K.ik(A, tgt, (kn - a).length, (f - kn).length, hint)
                M[f'l{i}{s}a'] = K.swing(M['body'], a, kn, A, k2)
                M[f'l{i}{s}b'] = K.swing(M[f'l{i}{s}a'], kn, f, k2, e)
        return M
    return pose


# ───────────── 마디 몸 (거머리·눈알 기둥) ─────────────
def spine_rest(pts):
    return {f's{i}': (V(pts[i]), V(pts[i + 1])) for i in range(len(pts) - 1)}


def spine_pose(B, pts):
    """쉬는 자세의 마디를 새 자리들로 (꼬임 없이)"""
    M = {}
    for i in range(len(pts) - 1):
        a, b = B.rest[f's{i}']
        A, D = V(pts[i]), V(pts[i + 1])
        q = (b - a).normalized().rotation_difference((D - A).normalized())
        M[f's{i}'] = Matrix.Translation(A) @ q.to_matrix().to_4x4() @ Matrix.Translation(-a)
    return M


# ───────────── 네 발 짐승 (늑대 뼈대를 늘이고 줄임) ─────────────
def quad_rest(h=1.0, l=1.0, w=1.0):  # noqa: E741
    return {k: tuple(V((p[0] * l, p[1] * w, p[2] * h)) for p in ab) for k, ab in K.beast_rest().items()}


def quad(base=None, h=1.0, l=1.0, w=0.075, stride=0.24, lift=0.13, duty=0.42, arch=14, pitch=7, lie=0.46, extra=None, leap=1.0):  # noqa: E741
    """네 발 짐승 달리기·물기·쓰러지기"""
    st = {'FL': (0.24 * l, 0.09, 0.03), 'FR': (0.14 * l, -0.09, 0.03), 'BL': (-0.4 * l, 0.09, 0.03), 'BR': (-0.28 * l, -0.09, 0.03)}
    B0 = {**dict(root=(0, 0, -0.05 * h), body=(3, 0, 0), arch=2, yaw=0, neck=(24, 0, 0), head=(-14, -12, 0), jaw=14, tail=(-8, 0, 0), feet=st, toes={k: 0 for k in st}, limp=0.0), **(base or {})}
    n0, h0, rz = B0['neck'][0], B0['head'][0], B0['root'][2]

    def pose(B, act, t):
        p = dict(B0)
        a = W2 * t
        if act == 'walk':
            feet, toes = {}, {}
            for leg, o, x0 in (('BL', 0.0, -0.3 * l), ('BR', 0.12, -0.3 * l), ('FL', 0.5, 0.2 * l), ('FR', 0.62, 0.2 * l)):
                x, z, k = K.step(t + o, stride, lift, duty=duty)
                feet[leg], toes[leg] = (x0 + x, w * (1 if leg[1] == 'L' else -1), 0.03 + z), k * 1.6
            p.update(root=(0, 0, rz + 0.035 * h * math.sin(2 * a + 0.6)), body=(B0['body'][0] + pitch * math.sin(a + 0.4), 0, 0), arch=B0['arch'] + 3 - arch * math.cos(a - 0.4), neck=(n0 - 6 - 8 * math.sin(a + 0.4), 0, 0), head=(h0 + 2, 0, 0),
                     jaw=B0['jaw'] + 5 * math.sin(a), tail=(B0['tail'][0] - 16 + 14 * math.sin(a + 1), 0, 0), feet=feet, toes=toes)
        elif act == 'a1':
            q = {**B0, 'root': (-0.1, 0, rz - 0.1 * h), 'body': (-3, 0, 0), 'arch': 14, 'neck': (n0 + 4, 0, 0), 'head': (h0 - 10, 0, 0), 'jaw': 6, 'tail': (-20, 0, 0)}
            b = {**B0, 'root': (0.2 * leap, 0, rz + 0.09 * h), 'body': (-14, 0, 0), 'arch': -10, 'neck': (n0 - 18, 0, 0), 'head': (h0 + 8, -8, 14), 'jaw': 44, 'tail': (-30, 0, 0),
                 'feet': {'FL': (0.6 * l, 0.08, 0.3 * h), 'FR': (0.5 * l, -0.1, 0.2 * h), 'BL': (-0.34 * l, 0.09, 0.03), 'BR': (-0.22 * l, -0.09, 0.03)}, 'toes': {'FL': -50, 'FR': -40, 'BL': 30, 'BR': 20}}
            c = {**B0, 'root': (0.16 * leap, 0, rz - 0.01 * h), 'body': (4, 0, 0), 'neck': (n0 + 6, 0, 0), 'head': (h0 + 18, 16, -16), 'jaw': 4, 'feet': {'FL': (0.44 * l, 0.09, 0.03), 'FR': (0.34 * l, -0.1, 0.03), 'BL': (-0.36 * l, 0.09, 0.03), 'BR': (-0.24 * l, -0.09, 0.03)}}
            p = K.keys([(0, B0), (0.4, q), (0.7, b), (0.85, c), (1, B0)], t)
        elif act == 'death':
            q = {**B0, 'root': (0, 0, -0.1 * h), 'body': (-6, 0, 24), 'neck': (-14, 0, 0), 'head': (-20, 0, 0), 'jaw': 34, 'limp': 0.5}
            b = {**B0, 'root': (0, -0.1, -0.33 * h), 'body': (0, 0, 66), 'neck': (0, 10, 0), 'head': (-6, 0, 0), 'jaw': 30, 'limp': 1.0}
            c = {**B0, 'root': (0, -0.16, -lie), 'body': (0, 0, 88), 'arch': 6, 'neck': (14, -10, 0), 'head': (0, -8, 0), 'jaw': 22, 'tail': (10, 0, 0), 'limp': 1.0,
                 'feet': {'FL': (0.36 * l, 0.1, 0.1 * h), 'FR': (0.28 * l, -0.06, 0.02), 'BL': (-0.5 * l, 0.1, 0.08 * h), 'BR': (-0.36 * l, -0.05, 0.02)}}
            p = K.keys([(0, B0), (0.3, q), (0.7, b), (1, c)], t)
        else:
            p['root'] = (0, 0, rz + 0.006 * math.sin(a))
        M = K.beast_pose(B, **p)
        return (extra(B, M, act, t) or M) if extra else M
    return pose
