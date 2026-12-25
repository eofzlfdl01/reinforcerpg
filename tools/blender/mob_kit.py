# 몹 만들기 도구: 근육·뼈 덩어리를 녹여 붙여 한 몸으로 빚고(거리장 → 표면), 뼈대로 움직인다.
# (유저 2026-12-25: 예전 몹은 도형이 똥글똥글 붙어 있는 모양)
#
# 쓰는 법: B = Body(rest)  → B.cone(...)·B.ell(...) 로 덩어리를 붙이고 → B.build(...)
#          딱딱한 것(발톱·이빨·무기·뼈)은 with B.rigid('뼈이름'): 안에서 creatures.py 도우미로 만든다
#          pose(B, {뼈: 행렬}) 로 자세를 잡고 찍는다
# 좌표: +X 앞, +Y 왼쪽, +Z 위. 서 있는 자세(팔을 살짝 벌림)로 빚는다.
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import style

V = Vector


# ───────────── 거리장 ─────────────
def _cone(P, a, b, ra, rb):
    a, b = np.asarray(a, np.float32), np.asarray(b, np.float32)
    ba = b - a
    h = np.clip(((P - a) @ ba) / max(1e-9, float(ba @ ba)), 0, 1)
    return np.linalg.norm(P - a - h[:, None] * ba, axis=1) - (ra + (rb - ra) * h)


def _ell(P, c, r, R):
    q = (P - np.asarray(c, np.float32)) @ R
    r = np.asarray(r, np.float32)
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / (r * r), axis=1)
    return np.where(k1 < 1e-6, -r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))


def _smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def surface(f, origin, cell):
    """거리장 격자 → 네모 그물 (surface nets)"""
    s = f < 0
    n = tuple(d - 1 for d in f.shape)

    def cut(a, o):
        return a[o[0]:o[0] + n[0], o[1]:o[1] + n[1], o[2]:o[2] + n[2]]

    cs = [(i, j, k) for i in (0, 1) for j in (0, 1) for k in (0, 1)]
    cnt = sum(cut(s, o).astype(np.int8) for o in cs)
    act = (cnt > 0) & (cnt < 8)
    ids = np.nonzero(act)
    pos = np.zeros((len(ids[0]), 3), np.float32)
    num = np.zeros(len(ids[0]), np.float32)
    val = {o: cut(f, o)[ids] for o in cs}
    for a in cs:
        for ax in range(3):
            if a[ax]:
                continue
            b = tuple(1 if x == ax else a[x] for x in range(3))
            fa, fb = val[a], val[b]
            x = (fa < 0) != (fb < 0)
            t = np.where(x, fa / np.where(x, fa - fb, 1), 0)
            p = np.tile(np.array(a, np.float32), (len(t), 1))
            p[:, ax] += t
            pos += p * x[:, None]
            num += x
    verts = (np.stack(ids, 1) + pos / num[:, None]) * cell + np.asarray(origin, np.float32)
    idx = np.full(n, -1, np.int64)
    idx[ids] = np.arange(len(ids[0]))
    quads = []
    for ax in range(3):
        u, w = [x for x in range(3) if x != ax]
        lo = [slice(1, -1)] * 3
        lo[ax] = slice(0, -1)
        hi = list(lo)
        hi[ax] = slice(1, None)
        sa, sb = s[tuple(lo)], s[tuple(hi)]
        e = np.nonzero(sa != sb)
        g = [e[0] + (0 if ax == 0 else 1), e[1] + (0 if ax == 1 else 1), e[2] + (0 if ax == 2 else 1)]

        def at(du, dw):
            q = [x.copy() for x in g]
            q[u] -= du
            q[w] -= dw
            return idx[tuple(q)]

        q = np.stack([at(0, 0), at(1, 0), at(1, 1), at(0, 1)], 1)
        flip = sa[e] if ax != 1 else ~sa[e]
        q[flip] = q[flip][:, ::-1]
        quads.append(q)
    q = np.concatenate(quads)
    return verts, q[(q >= 0).all(1)][:, ::-1]


def rgb(c):
    return np.array(c, np.float32)


# ───────────── 살갗 재질 (색은 점마다 칠한 것 × 얼룩) ─────────────
def flesh_mat(name, noise=9, mix=0.45, bump=0.5, rough=0.62, spec=0.25):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bs = nt.nodes['Principled BSDF']
    bs.inputs['Roughness'].default_value = rough
    bs.inputs['Specular IOR Level'].default_value = spec
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'Col'
    rs = nt.nodes.new('ShaderNodeAttribute')
    rs.attribute_name = 'rest'

    def tex(scale, detail):
        t = nt.nodes.new('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value = scale
        t.inputs['Detail'].default_value = detail
        nt.links.new(rs.outputs['Vector'], t.inputs['Vector'])
        return t

    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = 0.36, 0.62
    lo = 1 - mix
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (lo, lo, lo, 1), (1.08, 1.05, 1.0, 1)
    nt.links.new(tex(noise, 6).outputs['Fac'], ramp.inputs['Fac'])
    mul = nt.nodes.new('ShaderNodeMix')
    mul.data_type, mul.blend_type = 'RGBA', 'MULTIPLY'
    mul.inputs['Factor'].default_value = 1
    nt.links.new(at.outputs['Color'], mul.inputs[6])
    nt.links.new(ramp.outputs['Color'], mul.inputs[7])
    nt.links.new(mul.outputs[2], bs.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = bump
    bp.inputs['Distance'].default_value = 0.02
    nt.links.new(tex(noise * 4, 8).outputs['Fac'], bp.inputs['Height'])
    nt.links.new(bp.outputs['Normal'], bs.inputs['Normal'])
    return m


class Body:
    """rest = {뼈: (머리 자리, 꼬리 자리)}"""

    def __init__(self, rest):
        self.rest = {k: (V(a), V(b)) for k, (a, b) in rest.items()}
        self.names = list(self.rest)
        self.prims = []
        self.skins = []   # 살: [물체, 쉬는 자세 점, 무게]
        self.rigids = []  # 딱딱한 것: [물체, 뼈, 쉬는 자세 행렬]
        self.col = (0.3, 0.3, 0.3)
        self.k = 0.03
        self.lie = 0.1  # 쓰러졌을 때 골반 높이

    # ── 덩어리 ──
    def cone(self, bone, a, b, ra, rb, k=None, col=None, op='+', fur=0.0):
        self.prims.append(dict(t='c', bone=bone, a=tuple(a), b=tuple(b), ra=ra, rb=rb, k=k or self.k, col=rgb(col or self.col), op=op, fur=fur))

    def ell(self, bone, c, r, rot=(0, 0, 0), k=None, col=None, op='+', fur=0.0):
        """rot = (x, y, z) 도"""
        from mathutils import Euler
        R = np.array(Euler([math.radians(x) for x in rot]).to_matrix(), np.float32)
        self.prims.append(dict(t='e', bone=bone, c=tuple(c), r=tuple(r), R=R, k=k or self.k, col=rgb(col or self.col), op=op, fur=fur))

    def path(self, bone, pts, rs, **kw):
        for i in range(len(pts) - 1):
            self.cone(bone, pts[i], pts[i + 1], rs[i], rs[i + 1], **kw)

    @staticmethod
    def _d(p, P):
        return _cone(P, p['a'], p['b'], p['ra'], p['rb']) if p['t'] == 'c' else _ell(P, p['c'], p['r'], p['R'])

    def field(self, P, prims):
        d = None
        for p in prims:
            if p['op'] == '+' and not p.get('late'):
                q = self._d(p, P)
                d = q if d is None else _smin(d, q, p['k'])
        for p in prims:
            if p['op'] == '-':
                d = -_smin(-d, self._d(p, P), p['k'])
        for p in prims:
            if p.get('late'):  # 파낸 뒤에 붙이는 것 (부러진 자리의 나뭇결)
                d = _smin(d, self._d(p, P), p['k'])
        return d

    def build(self, name, cell=0.011, mat=None, ao=(0.03, 0.75), ridge=(0.03, 0.55), blend=0.022, shade=None, keep=False):
        """지금까지 붙인 덩어리를 한 겹 살로 만든다. ao = (재는 거리, 골짜기 어둡게), ridge = (거리, 튀어나온 곳 밝게)"""
        prims, self.prims = self.prims, self.prims if keep else []
        lo, hi = np.full(3, 9e9), np.full(3, -9e9)
        for p in prims:
            if p['op'] != '+':
                continue
            if p['t'] == 'c':
                pts = [(p['a'], p['ra']), (p['b'], p['rb'])]
            else:
                pts = [(p['c'], max(p['r']))]
            for c, r in pts:
                lo, hi = np.minimum(lo, np.array(c) - r), np.maximum(hi, np.array(c) + r)
        lo -= cell * 3
        hi += cell * 3
        n = np.ceil((hi - lo) / cell).astype(int) + 1
        ax = [lo[i] + np.arange(n[i]) * cell for i in range(3)]
        f = np.empty(tuple(n), np.float32)
        for i in range(0, n[0], 16):  # 토막 내어 계산 (메모리)
            g = np.stack(np.meshgrid(ax[0][i:i + 16], ax[1], ax[2], indexing='ij'), -1).reshape(-1, 3).astype(np.float32)
            f[i:i + 16] = self.field(g, prims).reshape(-1, n[1], n[2])
        verts, quads = surface(f, lo, cell)
        me = bpy.data.meshes.new(name)
        me.vertices.add(len(verts))
        me.vertices.foreach_set('co', verts.ravel())
        me.loops.add(len(quads) * 4)
        me.loops.foreach_set('vertex_index', quads.ravel().astype(np.int32))
        me.polygons.add(len(quads))
        me.polygons.foreach_set('loop_start', np.arange(0, len(quads) * 4, 4, dtype=np.int32))
        me.update(calc_edges=True)
        me.polygons.foreach_set('use_smooth', np.ones(len(quads), bool))
        nor = np.empty(len(verts) * 3, np.float32)
        me.vertex_normals.foreach_get('vector', nor)
        nor = nor.reshape(-1, 3)
        # 점마다: 뼈 무게, 색, 털
        add = [p for p in prims if p['op'] == '+']
        D = np.stack([self._d(p, verts) for p in add], 1)
        dm = D.min(1, keepdims=True)
        w = np.exp(-(D - dm) / 0.012)
        w /= w.sum(1, keepdims=True)
        col = w @ np.stack([p['col'] for p in add])
        fur = w @ np.array([p['fur'] for p in add], np.float32)
        for p in prims:
            if p['op'] == 'paint':  # 색만 칠하기
                q = np.clip(0.5 - self._d(p, verts) / p['k'], 0, 1)[:, None]
                col = col * (1 - q) + p['col'] * q
        W = np.zeros((len(verts), len(self.names)), np.float32)
        for b in {p['bone'] for p in add}:
            db = np.min(D[:, [i for i, p in enumerate(add) if p['bone'] == b]], 1)
            W[:, self.names.index(b)] = np.exp(-(db - dm[:, 0]) / blend)
        W[W < 0.02] = 0
        W /= W.sum(1, keepdims=True)
        # 골짜기는 어둡게, 모서리는 밝게 (작게 봐도 몸의 굴곡이 읽히게)
        cav = np.clip(self.field(verts + nor * ao[0], prims) / ao[0], 0, 1)
        cav2 = np.clip(self.field(verts + nor * ao[0] * 2.6, prims) / (ao[0] * 2.6), 0, 1)
        dark = 1 - ao[1] * (1 - cav * 0.5 - cav2 * 0.5)
        rid = 1 - np.clip(-self.field(verts - nor * ridge[0], prims) / ridge[0], 0, 1)
        col = col * (dark * (1 + ridge[1] * rid))[:, None]
        if shade:
            col = shade(verts, nor, col)
        for nm, typ, data in (('Col', 'FLOAT_COLOR', np.concatenate([np.clip(col, 0, 1), np.ones((len(col), 1), np.float32)], 1)), ('rest', 'FLOAT_VECTOR', verts)):
            a = me.attributes.new(nm, typ, 'POINT')
            a.data.foreach_set('color' if typ == 'FLOAT_COLOR' else 'vector', data.astype(np.float32).ravel())
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        o.data.materials.append(mat or flesh_mat(name + '_m'))
        self.skins.append([o, verts, W])
        self.last = dict(verts=verts, nor=nor, col=col, fur=fur, W=W)
        return o

    def tufts(self, count, flow, mat, width=0.014, seed=1, dark=0.5, tip=1.5, jitter=0.35, lift=0.35, col=None):
        """방금 만든 살 위에 털 뭉치. flow(점) = 눕는 방향, 길이는 덩어리의 fur 값"""
        L = self.last
        rnd = np.random.default_rng(seed)
        p = np.clip(L['fur'], 0, None)
        if p.sum() == 0:
            return None
        pick = rnd.choice(len(p), count, p=p / p.sum())
        base, nor, ln = L['verts'][pick], L['nor'][pick], L['fur'][pick] * rnd.uniform(0.6, 1.25, count)
        d = np.array([flow(b) for b in base], np.float32) + nor * lift + rnd.normal(0, jitter, (count, 3))
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        side = np.cross(d, nor)
        side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
        wd = width * rnd.uniform(0.7, 1.3, (count, 1))
        ln = ln[:, None]
        b0 = base - nor * 0.006
        drop = np.array([0, 0, -1], np.float32) * ln * 0.18
        vs = np.stack([b0 - side * wd, b0 + side * wd, b0 + nor * wd * 0.9, b0 + d * ln * 0.55 + side * wd * 0.55, b0 + d * ln * 0.55 - side * wd * 0.55 + nor * wd * 0.4, b0 + d * ln + drop], 1).reshape(-1, 3)
        q = np.arange(count)[:, None] * 6
        tri = np.concatenate([q + np.array(t) for t in ((0, 1, 3), (0, 3, 4), (1, 2, 3), (2, 4, 3), (2, 0, 4), (4, 3, 5))])
        me = bpy.data.meshes.new('tufts')
        me.from_pydata(vs.tolist(), [], tri.tolist())
        c = (L['col'][pick] if col is None else np.tile(rgb(col), (count, 1))) * rnd.uniform(0.75, 1.25, (count, 1))
        cc = np.stack([c * dark, c * dark, c * dark, c, c, c * tip], 1).reshape(-1, 3)
        a = me.attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        a.data.foreach_set('color', np.concatenate([np.clip(cc, 0, 1), np.ones((len(cc), 1))], 1).astype(np.float32).ravel())
        a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
        a.data.foreach_set('vector', vs.astype(np.float32).ravel())
        o = bpy.data.objects.new('tufts', me)
        bpy.context.scene.collection.objects.link(o)
        o.data.materials.append(mat)
        self.skins.append([o, vs.astype(np.float32), np.repeat(L['W'][pick], 6, 0)])
        return o

    # ── 딱딱한 것 ──
    def rigid(self, bone):
        return _Rigid(self, bone)


class _Rigid:
    def __init__(self, body, bone):
        self.b, self.bone = body, bone

    def __enter__(self):
        self.before = set(bpy.context.scene.objects)

    def __exit__(self, *a):
        bpy.context.view_layer.update()
        for o in bpy.context.scene.objects:
            if o not in self.before:
                self.b.rigids.append([o, self.bone, o.matrix_world.copy()])


# ───────────── 자세 ─────────────
def rot(axis, deg):
    return Matrix.Rotation(math.radians(deg), 4, axis)


def euler(pitch=0, yaw=0, roll=0):
    """pitch + = 앞으로 숙임, yaw + = 왼쪽으로 돎, roll + = 오른쪽으로 기울임"""
    return rot('Z', yaw) @ rot('Y', pitch) @ rot('X', roll)


def around(p, R):
    return Matrix.Translation(p) @ R @ Matrix.Translation(-V(p))


def swing(parent, a, b, at, to):
    """부모를 따라 돈 뼈(a→b)를 at 에서 to 쪽을 보게 돌린다"""
    R = parent.to_3x3()
    d0 = (R @ (V(b) - V(a))).normalized()
    q = d0.rotation_difference((V(to) - V(at)).normalized())
    return Matrix.Translation(at) @ (q.to_matrix() @ R).to_4x4() @ Matrix.Translation(-V(a))


def ik(a, t, l1, l2, hint):
    """두 마디: a 에서 t 에 닿게, 가운데 관절은 hint 쪽으로 굽는다 → (가운데, 끝)"""
    a, t = V(a), V(t)
    d = t - a
    L = max(1e-4, min(d.length, (l1 + l2) * 0.998))
    L = max(L, abs(l1 - l2) * 1.02)
    d.normalize()
    x = (l1 * l1 - l2 * l2 + L * L) / (2 * L)
    h = math.sqrt(max(0, l1 * l1 - x * x))
    n = V(hint) - d * V(hint).dot(d)
    n = n.normalized() if n.length > 1e-5 else V((0, 0, 1))
    return a + d * x + n * h, a + d * L


def apply(B, M, face=None):
    """자세 행렬을 모든 살·딱딱한 것에 (face = 바라보는 각도, 라디안)"""
    F = Matrix.Rotation(C.FACE if face is None else face, 4, 'Z')
    T = np.stack([np.array(F @ M.get(n, Matrix.Identity(4)), np.float32) for n in B.names])
    for o, vs, W in B.skins:
        h = np.concatenate([vs, np.ones((len(vs), 1), np.float32)], 1)
        out = np.zeros_like(vs)
        for i in range(len(B.names)):
            w = W[:, i]
            if w.any():
                k = w > 0
                out[k] += (h[k] @ T[i, :3].T) * w[k, None]
        o.data.vertices.foreach_set('co', out.astype(np.float32).ravel())
        o.data.update()
    for o, bone, m in B.rigids:
        o.matrix_world = F @ M.get(bone, Matrix.Identity(4)) @ m


# ───────────── 사람 뼈대 ─────────────
def human_rest(z=1.0, sh=0.17, hip=0.085, arm=1.0, torso=1.0, leg=1.0, neck=0.1, spread=0.1):
    """크기 배수로 만든 서 있는 뼈대 (키 약 1.3)"""
    L = 0.64 * leg * z
    T = lambda t: L + t * torso * z  # noqa: E731
    r = {
        'pelvis': ((0, 0, L + 0.02), (0, 0, T(0.1))), 'belly': ((0, 0, T(0.1)), (0, 0, T(0.24))), 'chest': ((0, 0, T(0.24)), (0, 0, T(0.5))),
        'neck': ((0, 0, T(0.5)), (0.03, 0, T(0.5) + neck * z)), 'head': ((0.03, 0, T(0.5) + neck * z), (0.05, 0, T(0.5) + (neck + 0.18) * z)),
        'jaw': ((0.03, 0, T(0.5) + (neck + 0.02) * z), (0.13, 0, T(0.5) + (neck - 0.04) * z)),
    }
    for s, y in (('L', 1), ('R', -1)):
        S = V((0, sh * y, T(0.44)))
        E = S + V((-0.02, spread * y, -0.27 * arm * z))
        Wr = E + V((0.05, spread * 0.6 * y, -0.27 * arm * z))
        r['uarm' + s], r['farm' + s] = (S, E), (E, Wr)
        r['hand' + s] = (Wr, Wr + V((0.02, 0.02 * y, -0.12 * z)))
        Hp, K, A = V((0, hip * y, L)), V((0.02 * z, (hip + 0.015) * y, L * 0.54)), V((0, (hip + 0.02) * y, L * 0.11))
        r['thigh' + s], r['shin' + s] = (Hp, K), (K, A)
        r['foot' + s] = (A, A + V((0.14 * z, 0.012 * y, -L * 0.08)))
    return r


def human_pose(B, root=(0, 0, 0), pelvis=(0, 0, 0), belly=(0, 0, 0), chest=(0, 0, 0), neck=(0, 0, 0), head=(0, 0, 0), jaw=0,
               hands=None, elbows=None, wrist=None, feet=None, knees=None, toes=(0, 0), extra=None, aim=None):
    """각도는 (숙임, 돎, 기울임) 도. hands/feet = {'L': 자리, 'R': 자리} (발밑이 0), wrist = {'L': (숙임, 돎, 기울임)}, aim = {'R': 쥔 것이 가리킬 방향} (손목 각도 대신)"""
    r = B.rest
    M = {}
    M['pelvis'] = Matrix.Translation(V(root)) @ around(r['pelvis'][0], euler(*pelvis))
    M['belly'] = M['pelvis'] @ around(r['belly'][0], euler(*belly))
    M['chest'] = M['belly'] @ around(r['chest'][0], euler(*chest))
    M['neck'] = M['chest'] @ around(r['neck'][0], euler(*neck))
    M['head'] = M['neck'] @ around(r['head'][0], euler(*head))
    M['jaw'] = M['head'] @ around(r['jaw'][0], euler(jaw))
    for s, y in (('L', 1), ('R', -1)):
        a, b = r['uarm' + s]
        c = r['farm' + s][1]
        sh = M['chest'] @ a
        if hands and hands.get(s):
            el, wr = ik(sh, V(hands[s]), (b - a).length, (c - b).length, V((elbows or {}).get(s, (-1, 0.5 * y, -0.2))))
        else:
            el, wr = M['chest'] @ b, M['chest'] @ c
        M['uarm' + s] = swing(M['chest'], a, b, sh, el)
        M['farm' + s] = swing(M['uarm' + s], b, c, el, wr)
        M['hand' + s] = M['farm' + s] @ around(c, euler(*(wrist or {}).get(s, (0, 0, 0))))
        if aim and aim.get(s):
            R = M['farm' + s].to_3x3()
            q = (R @ V((1, 0, 0))).rotation_difference(V(aim[s]).normalized())
            M['hand' + s] = Matrix.Translation(wr) @ (q.to_matrix() @ R).to_4x4() @ Matrix.Translation(-c)
        a, b = r['thigh' + s]
        c = r['shin' + s][1]
        hp = M['pelvis'] @ a
        kn, an = ik(hp, V((feet or {}).get(s, c)), (b - a).length, (c - b).length, V((knees or {}).get(s, (1, 0.12 * y, 0))))
        M['thigh' + s] = swing(M['pelvis'], a, b, hp, kn)
        M['shin' + s] = swing(M['thigh' + s], b, c, kn, an)
        t = toes.get(s, 0) if isinstance(toes, dict) else toes[0 if s == 'L' else 1]
        M['foot' + s] = Matrix.Translation(an) @ euler(t, pelvis[1] * 0.5 + 6 * y) @ Matrix.Translation(-c)
    if extra:
        M.update(extra(M))
    return M


def anatomy(B, col, bulk=1.0, gaunt=0.0, belly=0.0, bone_col=None, shin_col=None, rib=0.0):
    """사람 몸: 갈비·가슴·등·어깨·팔다리 근육. bulk = 근육 굵기, gaunt = 말라붙음 0~1, belly = 배 나옴"""
    r, u = B.rest, bulk
    g = 1 - 0.28 * gaunt
    pz, bz, cz, nz = (r[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck'))
    sy0 = r['uarmL'][0].y
    hy = r['thighL'][0].y
    H = nz - cz
    B.col = col
    bc = bone_col or col
    # 몸통
    wd = sy0 * 0.86
    B.ell('chest', (0.005, 0, cz + H * 0.5), (0.105 * u, wd, H * 0.66), k=0.04)
    B.cone('chest', (-0.01, -wd * 0.8, nz - H * 0.16), (-0.01, wd * 0.8, nz - H * 0.16), 0.052 * u, 0.052 * u, k=0.05)
    B.cone('belly', (0, 0, bz - 0.02), (0.005, 0, cz + 0.04), 0.088 * u * g, 0.1 * u * g, k=0.05)
    if belly:
        B.ell('belly', (0.05 + belly * 0.05, 0, (bz + cz) / 2), (0.1 * u + belly * 0.08, wd * 0.8 + belly * 0.05, H * 0.45 + belly * 0.05), k=0.06)
    B.ell('pelvis', (0, 0, pz + 0.01), (0.08 * u, hy + 0.045 * u, 0.07 * u), k=0.04)
    for s, y in (('L', 1), ('R', -1)):
        B.ell('chest', (0.072 * u, wd * 0.42 * y, cz + H * 0.68), (0.042 * u, wd * 0.46, H * 0.2), rot=(18 * y, -12, 0), k=0.022)  # 가슴 근육
        B.cone('chest', (-0.045 * u, wd * 0.86 * y, cz + H * 0.6), (-0.02, wd * 0.5 * y, bz + 0.06), 0.045 * u * g, 0.026 * u * g, k=0.035)  # 옆구리
        B.cone('chest', (-0.02, 0.02 * y, nz + 0.03), (-0.01, sy0 * 0.86 * y, nz - H * 0.16), 0.036 * u, 0.036 * u, k=0.035)  # 목덜미
        B.ell('chest', (-0.078 * u, wd * 0.5 * y, cz + H * 0.56), (0.03 * u, wd * 0.34, H * 0.3), rot=(-10 * y, 6, 0), k=0.02)  # 어깨뼈
        B.cone('pelvis', (0.05 * u, hy * 0.7 * y, pz + 0.045), (-0.02, (hy + 0.045 * u) * y, pz + 0.06), 0.02, 0.022, k=0.02, col=bc)  # 골반뼈
        B.ell('pelvis', (-0.055 * u, hy * 0.7 * y, pz - 0.035), (0.055 * u * g, 0.058 * u * g, 0.062 * u), k=0.025)
        # 팔
        a, b = r['uarm' + s]
        c = r['farm' + s][1]
        m = a.lerp(b, 0.45)
        B.ell('uarm' + s, a + V((0, 0.012 * y, -0.012)), (0.052 * u, 0.046 * u, 0.068 * u), k=0.025)  # 어깨 근육
        B.cone('uarm' + s, a, b, 0.036 * u * g, 0.026 * u * g)
        B.ell('uarm' + s, m + V((0.02 * u, 0, -0.01)), (0.026 * u * g, 0.028 * u * g, 0.075 * u), k=0.016)
        B.ell('uarm' + s, m + V((-0.022 * u, 0, 0.0)), (0.024 * u * g, 0.028 * u * g, 0.085 * u), k=0.016)
        B.ell('farm' + s, b + V((-0.012, 0, 0)), (0.025 * u, 0.026 * u, 0.028 * u), k=0.015, col=bc)
        B.cone('farm' + s, b, c, 0.031 * u * g, 0.017 * u, k=0.02)
        B.ell('farm' + s, b.lerp(c, 0.3) + V((0.008, 0.01 * y, 0)), (0.032 * u * g, 0.03 * u * g, 0.075 * u), k=0.02)
        # 다리
        a, b = r['thigh' + s]
        c = r['shin' + s][1]
        ln = (b - a).length
        B.cone('thigh' + s, a + V((0, 0, 0.01)), b, 0.066 * u * g, 0.036 * u * g, k=0.035)
        B.ell('thigh' + s, a.lerp(b, 0.45) + V((0.028 * u, 0.006 * y, 0)), (0.036 * u * g, 0.042 * u * g, ln * 0.4), k=0.02)
        B.ell('thigh' + s, a.lerp(b, 0.5) + V((-0.03 * u, 0, 0)), (0.03 * u * g, 0.036 * u * g, ln * 0.36), k=0.02)
        B.ell('shin' + s, b + V((0.022 * u, 0, 0)), (0.026 * u, 0.03 * u, 0.034 * u), k=0.016, col=bc)
        B.cone('shin' + s, b, c, 0.032 * u * g, 0.021 * u, k=0.02, col=shin_col)
        B.ell('shin' + s, b.lerp(c, 0.32) + V((-0.024 * u, 0, 0)), (0.03 * u * g, 0.032 * u * g, 0.075 * u), k=0.02, col=shin_col)
        t = r['foot' + s][1]
        B.cone('foot' + s, c + V((-0.03 * u, 0, -c.z + 0.026)), c + V((0, 0, -0.01)), 0.024 * u, 0.024 * u, k=0.02, col=shin_col)
        B.cone('foot' + s, c + V((0, 0, -0.015)), V((t.x - 0.02, t.y, 0.022)), 0.028 * u, 0.022 * u, k=0.02, col=shin_col)
        B.cone('foot' + s, V((t.x - 0.02, t.y - 0.022 * u, 0.02)), V((t.x - 0.02, t.y + 0.022 * u, 0.02)), 0.02 * u, 0.02 * u, k=0.02, col=shin_col)
    # 등뼈 돌기
    for i in range(7):
        t = i / 6
        z = bz + (nz - bz) * t
        bn = 'chest' if z > cz else 'belly'
        B.ell(bn, (-0.09 * u * (0.86 + 0.22 * math.sin(t * math.pi)), 0, z), (0.02 + 0.008 * gaunt, 0.016, 0.02), k=0.016, col=bc)
    if gaunt:  # 꺼진 배
        B.ell('belly', (0.135 * u, 0, bz + (cz - bz) * 0.45), (0.075 * u, wd * 0.72, H * 0.34), k=0.04, op='-')
    if rib:  # 드러난 갈비뼈
        for i in range(5):
            z = cz + H * (0.02 + i * 0.125)
            w = wd * (0.86 + 0.1 * math.sin(i / 4 * math.pi))
            for y in (1, -1):
                pts = []
                for j in range(6):
                    a = 0.25 + j / 5 * 2.2
                    pts.append((math.cos(a) * 0.106 * u, math.sin(a) * w * y, z + 0.05 * (1 - math.cos(a)) * 0.5))
                B.path('chest', pts, [rib] * 6, k=0.009, col=bc)


def hand(B, s, flesh_col, mat, bone_mat, size=1.0, claw=0.07, curl=0.35, spread=0.32, cell=0.0065, fingers=4, thick=1.0):
    """갈퀴손: 손바닥·손가락은 살로, 손톱은 딱딱하게"""
    w, t = B.rest['hand' + s]
    y = 1 if s == 'L' else -1
    d = (t - w).normalized()
    fw = V((1, 0, 0))
    sd = d.cross(fw).normalized() * y
    fw = sd.cross(d) * y
    n = 'hand' + s
    q = size
    B.col = flesh_col
    B.cone(n, w - d * 0.03 * q, w + d * 0.03 * q, 0.018 * q * thick, 0.026 * q * thick, k=0.02)
    B.ell(n, w + d * 0.045 * q, (0.03 * q * thick, 0.018 * q * thick, 0.034 * q), k=0.02)
    tips = []
    for i in range(fingers):
        f = (i - (fingers - 1) / 2) / max(1, (fingers - 1) / 2)
        a = w + d * 0.062 * q + fw * f * 0.026 * q
        b = a + (d + fw * f * spread).normalized() * 0.05 * q
        c = b + (d + fw * f * spread * 0.6 + sd * curl).normalized() * 0.045 * q
        B.path(n, [a, b, c], [0.0135 * q * thick, 0.0125 * q * thick, 0.0095 * q * thick], k=0.008)
        tips.append((c, (c - b).normalized()))
    a = w + d * 0.02 * q + fw * 0.026 * q
    b = a + (fw * 0.9 + d * 0.6).normalized() * 0.04 * q
    c = b + (fw * 0.5 + d * 1.0).normalized() * 0.035 * q
    B.path(n, [a, b, c], [0.014 * q * thick, 0.012 * q * thick, 0.009 * q * thick], k=0.008)
    tips.append((c, (c - b).normalized()))
    B.build('hand' + s, cell=cell, mat=mat, ao=(0.012, 0.6))
    if claw:
        with B.rigid(n):
            for c, dd in tips:
                m = c + dd * claw * 0.45
                e = m + (dd + sd * 0.4).normalized() * claw * 0.6
                C.limb(c - dd * 0.012, m, 0.0115 * q * thick, 0.0085 * q * thick, bone_mat, sub=0, verts=6)
                C.limb(m, e, 0.0085 * q * thick, 0.0008, bone_mat, sub=0, verts=6)


def toes(B, s, bone_mat, n=3, size=1.0, claw=0.045):
    t = B.rest['foot' + s][1]
    with B.rigid('foot' + s):
        for i in range(n):
            f = i - (n - 1) / 2
            a = V((t.x - 0.01, t.y + f * 0.02 * size, 0.024 * size))
            C.limb(a, a + V((claw, f * 0.008, -0.018 * size)), 0.012 * size, 0.0015, bone_mat, sub=0, verts=6)


def fist(B, s, flesh_col, mat, size=1.0, cell=0.0075):
    """무언가를 쥔 주먹 → (쥔 자리, 손잡이 방향은 쉬는 자세에서 +X)"""
    w, t = B.rest['hand' + s]
    y = 1 if s == 'L' else -1
    d = (t - w).normalized()
    n, q = 'hand' + s, size
    g = w + d * 0.06 * q
    B.col = flesh_col
    B.cone(n, w - d * 0.03 * q, w + d * 0.02 * q, 0.022 * q, 0.03 * q, k=0.02)
    B.ell(n, g + V((0, 0.012 * y * q, 0)), (0.044 * q, 0.026 * q, 0.04 * q), k=0.02)
    for i in range(4):
        x = (i - 1.5) * 0.021 * q
        a = g + V((x, 0.02 * y * q, 0.0)) + d * 0.034 * q
        b = g + V((x, -0.014 * y * q, 0.0)) + d * 0.04 * q
        c = g + V((x, -0.034 * y * q, 0.0)) + d * 0.008 * q
        B.path(n, [a, b, c], [0.0145 * q] * 3, k=0.006)
    B.path(n, [g + V((0.036 * q, 0, 0)) - d * 0.02 * q, g + V((0.044 * q, -0.028 * y * q, 0)) + d * 0.004 * q], [0.016 * q, 0.013 * q], k=0.008)
    B.build('hand' + s, cell=cell, mat=mat, ao=(0.014, 0.7))
    return g


# ───────────── 네발짐승 뼈대 ─────────────
def beast_rest():
    r = {
        'belly': ((-0.16, 0, 0.57), (0.04, 0, 0.56)), 'pelvis': ((-0.16, 0, 0.57), (-0.36, 0, 0.57)), 'chest': ((0.04, 0, 0.56), (0.27, 0, 0.6)),
        'neck': ((0.25, 0, 0.6), (0.42, 0, 0.74)), 'head': ((0.42, 0, 0.74), (0.62, 0, 0.7)), 'jaw': ((0.44, 0, 0.72), (0.6, 0, 0.67)),
        'tail1': ((-0.43, 0, 0.58), (-0.58, 0, 0.5)), 'tail2': ((-0.58, 0, 0.5), (-0.76, 0, 0.4)),
    }
    for s, y in (('L', 1), ('R', -1)):
        r['fu' + s], r['ff' + s], r['fp' + s] = ((0.2, 0.085 * y, 0.5), (0.13, 0.095 * y, 0.33)), ((0.13, 0.095 * y, 0.33), (0.17, 0.09 * y, 0.11)), ((0.17, 0.09 * y, 0.11), (0.2, 0.09 * y, 0.03))
        r['hu' + s], r['hs' + s], r['hm' + s] = ((-0.33, 0.08 * y, 0.53), (-0.23, 0.1 * y, 0.35)), ((-0.23, 0.1 * y, 0.35), (-0.4, 0.09 * y, 0.19)), ((-0.4, 0.09 * y, 0.19), (-0.35, 0.09 * y, 0.03))
    return r


def beast_pose(B, root=(0, 0, 0), body=(0, 0, 0), arch=0, yaw=0, neck=(0, 0, 0), head=(0, 0, 0), jaw=0, tail=(0, 0, 0), feet=None, toes=None, limp=0.0):
    """arch + = 등을 둥글게. feet = {'FL','FR','BL','BR': 발 자리}, limp = 발이 몸을 따라감 (쓰러질 때)"""
    r = B.rest
    mid = V(getattr(B, 'mid', (-0.06, 0, 0.56)))
    hF, hB = getattr(B, 'hints', ((-1, 0, 0.1), (1, 0, 0.1)))
    M = {}
    M['belly'] = Matrix.Translation(V(root)) @ around(mid, euler(*body))
    M['pelvis'] = M['belly'] @ around(r['pelvis'][0], euler(-arch, -yaw))
    M['chest'] = M['belly'] @ around(r['chest'][0], euler(arch, yaw))
    M['neck'] = M['chest'] @ around(r['neck'][0], euler(*neck))
    M['head'] = M['neck'] @ around(r['head'][0], euler(*head))
    M['jaw'] = M['head'] @ around(r['jaw'][0], euler(jaw))
    M['tail1'] = M['pelvis'] @ around(r['tail1'][0], euler(*tail))
    M['tail2'] = M['tail1'] @ around(r['tail2'][0], euler(*(x * 0.7 for x in tail)))
    for s in 'LR':
        for leg, (u, f, p), par, hint in (('F' + s, ('fu', 'ff', 'fp'), 'chest', hF), ('B' + s, ('hu', 'hs', 'hm'), 'pelvis', hB)):
            hint = (hint[0], hint[1] * (1 if s == 'L' else -1), hint[2])
            a, b = r[u + s]
            c, e = r[p + s]
            t = V((feet or {}).get(leg, e))
            t = t.lerp(M['belly'] @ t, limp)
            R = euler((toes or {}).get(leg, 0)).to_3x3()
            Rl = R.lerp(M['belly'].to_3x3(), limp) if limp else R
            w = t + Rl @ (c - e)
            sh = M[par] @ a
            hn = M['belly'].to_3x3() @ V(hint)
            k, w2 = ik(sh, w, (b - a).length, (c - b).length, hn)
            M[u + s] = swing(M[par], a, b, sh, k)
            M[f + s] = swing(M[u + s], b, c, k, w2)
            M[p + s] = swing(M[f + s], c, e, w2, t if (t - w2).length > 1e-3 else w2 + V((0, 0, -1)))
    return M


# ───────────── 걷기·때리기 틀 ─────────────
def step(t, stride, lift, duty=0.6):
    """한 발의 길: 땅에 붙어 뒤로 밀리다가 들어 앞으로 → (앞뒤, 높이, 발끝 각도)"""
    t %= 1
    if t < duty:
        k = t / duty
        return stride * (1 - 2 * k), 0.0, (18 * (k - 0.75) / 0.25 if k > 0.75 else -10 * max(0, 1 - k * 6))
    k = (t - duty) / (1 - duty)
    e = k * k * (3 - 2 * k)
    return stride * (-1 + 2 * e), lift * math.sin(math.pi * k), 26 * (1 - k) ** 2 - 12 * k


def mix(a, b, t):
    """자세 묶음 두 개 섞기 (숫자·튜플·딕셔너리)"""
    if isinstance(a, dict):
        return {k: mix(a.get(k, b.get(k)), b.get(k, a.get(k)), t) for k in {**a, **b}}
    if isinstance(a, (tuple, list, Vector)):
        return tuple(mix(x, y, t) for x, y in zip(a, b))
    return a * (1 - t) + b * t


def keys(ks, t):
    """[(시각, 자세), ...] 에서 t 의 자세 (부드럽게)"""
    if t <= ks[0][0]:
        return ks[0][1]
    for (t0, a), (t1, b) in zip(ks, ks[1:]):
        if t <= t1:
            k = (t - t0) / max(1e-6, t1 - t0)
            return mix(a, b, k * k * (3 - 2 * k))
    return ks[-1][1]
