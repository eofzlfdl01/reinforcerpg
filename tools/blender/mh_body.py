# 사람 몸: 메이크휴먼(CC0) 기본 몸 + 모양 조절 파일. 앞 = +X, 왼쪽 = +Y, 위 = +Z
import json
import math
import os

import bpy
import numpy as np

SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art_src', 'makehuman')
SCALE = 0.1225       # 메이크휴먼 1칸(10cm) → 우리 칸
_cache = {}


def _base():
    if 'v' not in _cache:
        vs, groups, g = [], {}, None
        for ln in open(os.path.join(SRC, '3dobjs', 'base.obj'), encoding='utf8'):
            if ln.startswith('v '):
                vs.append([float(x) for x in ln.split()[1:4]])
            elif ln.startswith('g '):
                g = groups.setdefault(ln.split()[1], [])
            elif ln.startswith('f '):
                g.append([int(x.split('/')[0]) - 1 for x in ln.split()[1:]])
        _cache['v'], _cache['g'] = np.array(vs, np.float32), groups
    return _cache['v'], _cache['g']


def target(name):
    """모양 파일 → (점 번호, 움직임)"""
    if name not in _cache:
        ix, d = [], []
        for ln in open(os.path.join(SRC, 'targets', name + '.target'), encoding='utf8'):
            p = ln.split()
            if len(p) == 4 and p[0].isdigit():
                ix.append(int(p[0]))
                d.append([float(x) for x in p[1:]])
        _cache[name] = (np.array(ix, int), np.array(d, np.float32).reshape(-1, 3))
    return _cache[name]


class Human:
    def __init__(self, shape):
        """shape = {모양 파일: 세기}. 'l-'로 시작하는 이름은 양쪽에 같이 쓴다"""
        v, self.groups = _base()
        v = v.copy()
        for n, k in shape.items():
            d, f = n.split('/', 1) if not n.startswith('macrodetails') else ('macrodetails', n.split('/', 1)[1])
            for q in ([f, 'r-' + f[2:]] if f.startswith('l-') else [f]):
                ix, m = target(d + '/' + q)
                v[ix] += m * k
        low = v[np.unique(np.concatenate([np.array(f).ravel() for f in self.groups['body']]))][:, 1].min()
        self.v = np.stack([v[:, 2], v[:, 0], v[:, 1] - low], 1) * SCALE

    def ids(self, *groups):
        return np.unique(np.concatenate([np.array(f).ravel() for g in groups for f in self.groups[g]]))

    def joint(self, n):
        return self.v[self.ids('joint-' + n)].mean(0)

    def mask(self, *names):
        """모양 파일이 움직이는 점들 (0~1)"""
        m = np.zeros(len(self.v), np.float32)
        for n in names:
            ix, d = target(n)
            m[ix] = np.maximum(m[ix], np.linalg.norm(d, axis=1))
        return m / max(1e-6, m.max())

    def weights(self):
        """{뼈: 점마다 무게}"""
        if 'w' not in _cache:
            _cache['w'] = json.load(open(os.path.join(SRC, 'rigs', 'default_weights.mhw'), encoding='utf8'))['weights']
        out = {}
        for b, ls in _cache['w'].items():
            a = np.zeros(len(self.v), np.float32)
            for i, k in ls:
                a[i] = k
            out[b] = a
        return out

    def mesh(self, groups, attrs=None, keep=None, sub=2):
        """부드럽게 나눈 점·면과 딸린 값들. keep = 남길 점"""
        F = [f for g in groups for f in self.groups[g]]
        if keep is not None:
            F = [f for f in F if all(keep[i] for i in f)]
        used = np.unique(np.concatenate([np.array(f) for f in F]))
        re = np.full(len(self.v), -1)
        re[used] = np.arange(len(used))
        me = bpy.data.meshes.new('h')
        me.from_pydata(self.v[used].tolist(), [], [[int(re[i]) for i in f] for f in F])
        for n, a in (attrs or {}).items():
            at = me.attributes.new(n, 'FLOAT', 'POINT')
            at.data.foreach_set('value', a[used].astype(np.float32))
        o = bpy.data.objects.new('h', me)
        bpy.context.scene.collection.objects.link(o)
        if sub:
            m = o.modifiers.new('s', 'SUBSURF')
            m.levels = m.render_levels = sub
            bpy.context.view_layer.update()
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
        vs = np.empty(len(e.vertices) * 3, np.float32)
        e.vertices.foreach_get('co', vs)
        nr = np.empty(len(e.vertices) * 3, np.float32)
        e.vertex_normals.foreach_get('vector', nr)
        fs = np.empty(len(e.loops), np.int32)
        e.loops.foreach_get('vertex_index', fs)
        tot = np.empty(len(e.polygons), np.int32)
        e.polygons.foreach_get('loop_total', tot)
        faces = [x.tolist() for x in np.split(fs, np.cumsum(tot)[:-1])]
        out = {}
        for n in attrs or {}:
            a = np.empty(len(e.vertices), np.float32)
            e.attributes[n].data.foreach_get('value', a)
            out[n] = a
        o.to_mesh_clear()
        bpy.data.objects.remove(o)
        return vs.reshape(-1, 3).copy(), nr.reshape(-1, 3).copy(), faces, out


def near(vs, pts, n=40):
    """점들을 잇는 부드러운 선까지의 거리, 선 위의 자리(0~1)"""
    P = np.array(pts, np.float32)
    E = np.concatenate([P[:1] * 2 - P[1:2], P, P[-1:] * 2 - P[-2:-1]])
    k = len(P) - 1
    t = np.linspace(0, k, n)
    i = np.minimum(k - 1, t.astype(int))
    q = (t - i)[:, None]
    a, b, c, e = E[i], E[i + 1], E[i + 2], E[i + 3]
    X = (b * 2 + (c - a) * q + (a * 2 - b * 5 + c * 4 - e) * q * q + (b * 3 - a - c * 3 + e) * q ** 3) * 0.5
    d = np.linalg.norm(vs[:, None] - X[None], axis=2)
    return d.min(1), d.argmin(1) / (n - 1)


def step(x, a, b):
    q = np.clip((x - a) / (b - a), 0, 1)
    return q * q * (3 - 2 * q)
