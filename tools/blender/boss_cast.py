# 필드 보스·균열 보스 (유저: 다섯 장 보스와 균열 보스 모두 사람 모습으로). 도구는 boss_real.py, 1장 도살자도 거기 있음.
# 2장 늪의 여왕 · 3장 무덤의 군주 · 4장 서리 여왕 · 5장 타락의 왕 · 균열의 군주
#
# blender --background --factory-startup --python tools/blender/boss_cast.py -- <출력폴더> <Quaternius 폴더> <동작1.glb> <동작2.glb> <보스> [test] [pick=0f,1f]

import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import boss_real as R  # noqa: E402
from boss_real import C, H, V, bone, human, lean, reshape, shell, stained, stare, style, tag  # noqa: E402

ALL = ('spine', 'clavicle', 'upperarm', 'lowerarm', 'pelvis', 'thigh', 'calf', 'foot', 'ball')
FINGERS = ('thumb', 'index', 'middle', 'ring', 'pinky')


# ───────────── 공용 도구 ─────────────
def person(g, hair=None, hair_col=(0.1, 0.1, 0.1)):
    """옷 없이 몸만 (옷은 따로 만들어 입힘)"""
    arm = human.build_person(dict(g=g, outfit='Peasant', drop=('Peasant',), bare=ALL, hair=hair, hair_col=hair_col, skin=(1, 1, 1)))
    arm.rotation_mode = 'XYZ'
    arm.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    ms = [o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm]
    print('MESHES', [(o.name, len(o.data.vertices), [m.name for m in o.data.materials]) for o in ms])
    body = max((o for o in ms if o.name.lower().startswith('superhero')), key=lambda o: len(o.data.vertices))
    return arm, ms, body


def top_bone(o):
    names = {g.index: g.name for g in o.vertex_groups}
    return [max(((g.weight, names.get(g.group, '')) for g in v.groups), default=(0, ''))[1] for v in o.data.vertices]


def head_box(body):
    tb = top_bone(body)
    P = [v.co for v, b in zip(body.data.vertices, tb) if b == 'Head']
    lo = V([min(p[i] for p in P) for i in range(3)])
    hi = V([max(p[i] for p in P) for i in range(3)])
    return lo, hi


def eyes(ms):
    """두 눈의 가운데 (눈 재질이 붙은 면으로 찾음). 눈 재질은 빛나는 색으로 바꿀 수 있게 돌려줌"""
    pts, slots = [], []
    for o in ms:
        for i, m in enumerate(o.data.materials):
            if m and 'eye' in m.name.lower() and 'brow' not in m.name.lower():
                slots.append((o, i))
                pts += [f.center.copy() for f in o.data.polygons if f.material_index == i]
    out = []
    for s in (1, -1):
        q = [p for p in pts if p.x * s > 0]
        front = min(p.y for p in q)
        c = sum(q, V((0, 0, 0))) / len(q)
        out.append(V((c.x, front, c.z)))
    return out, slots


def light_eyes(arm, ms, color, power=3.0, r=0.013):
    E, slots = eyes(ms)
    m = H.glow('eye', color, power)
    for o, i in slots:
        o.data.materials[i] = m
    for p in E:
        tag(C.ball(p + V((0, -0.004, 0)), r, m, scale=(1.25, 0.6, 0.8), sub=1), arm, 'Head')
    return E


def dead_skin(ms, base, vein, shade, fn):
    """죽은 살갗. fn(점, 뼈) = 그늘색(shade)을 칠할 세기 0~1"""
    for o in ms:
        if o.name.lower().startswith('superhero'):
            R.paint_blood(o, fn)
            for m in o.data.materials:
                if 'eye' not in m.name.lower():
                    R.rot_skin(m, base, vein, shade)


def tube(points, radii, m, n=7, flat=1.0, face=None):
    """점들을 잇는 매끈한 관 (머리카락·뿌리·뿔·천 가닥). flat < 1 = 납작한 띠"""
    P = [V(p) for p in points]
    bm = bmesh.new()
    rings = []
    up = V(face) if face else V((0, 0, 1))
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
        s = d.cross(up)
        s = s.normalized() if s.length > 0.05 else d.cross(V((0, 1, 0.1))).normalized()
        t = s.cross(d).normalized()
        r = radii[i] if hasattr(radii, '__len__') else radii
        rings.append([bm.verts.new(p + s * math.cos(k / n * math.tau) * r + t * math.sin(k / n * math.tau) * r * flat) for k in range(n)])
    for a, b in zip(rings, rings[1:]):
        for k in range(n):
            bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    me = bpy.data.meshes.new('tube')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = True
    me.materials.append(m)
    o = bpy.data.objects.new('tube', me)
    bpy.context.scene.collection.objects.link(o)
    return o


def rig(o, arm, fn):
    """점마다 뼈를 따라가는 세기를 정해 몸과 함께 휘게. fn(점) = {뼈: 세기}"""
    G = {}
    for v in o.data.vertices:
        for b, w in fn(v.co).items():
            if w > 0:
                if b not in G:
                    G[b] = o.vertex_groups.new(name=b)
                G[b].add([v.index], w, 'REPLACE')
    o.parent = arm
    o.modifiers.new('Arm', 'ARMATURE').object = arm
    return o


def spikes(arm, b, items, m, verts=6):
    """[(밑, 끝, 굵기)] 뾰족한 조각들"""
    return [tag(C.limb(V(p), V(q), r, r * 0.06, m, sub=0, verts=verts), arm, b) for p, q, r in items]


def outline(body, z, cy):
    """높이 z 에서 몸 둘레 반지름 (방향 → 거리). 팔은 뺌"""
    ring = [v.co for v, b in zip(body.data.vertices, top_bone(body)) if abs(v.co.z - z) < 0.035 and b.startswith(('spine', 'pelvis', 'thigh'))]

    def f(a):
        dx, dy = math.cos(a), math.sin(a)
        return max([p.x * dx + (p.y - cy) * dy for p in ring if abs(p.x * dy - (p.y - cy) * dx) < 0.05] or [0.12])
    return f


def robe(arm, body, m, z0, z1, r1, ry=0.85, ragged=0.12, folds=9, split=0.0, gap=0.025, cy=0.0, seed=1, swell=0.8):
    """허리부터 내려오는 긴 옷자락. split = 앞이 트인 각도(라디안)"""
    rnd = random.Random(seed)
    nx, nz = 60, 16
    fit = outline(body, z0, cy)
    A = [-math.pi / 2 + split / 2 + (math.tau - split) * i / nx for i in range(nx + 1)]
    bm = bmesh.new()
    G = []
    cut = [rnd.uniform(-0.3, 1) * ragged for _ in range(nx + 1)]
    cut[-1] = cut[0]
    for j in range(nz + 1):
        t = j / nz
        row = []
        for i, a in enumerate(A):
            r = (fit(a) + gap) * (1 - t ** swell) + r1 * t ** swell
            r *= 1 + (0.09 * math.sin(folds * a + 1.3 * t) + 0.04 * math.sin(folds * 2.3 * a + 2)) * min(1, t * 1.6)
            k = ry + (1 - ry) * (1 - t)
            row.append(bm.verts.new((math.cos(a) * r, cy + math.sin(a) * r * k, z0 + (z1 - z0) * t + cut[i] * max(0, t - 0.6) / 0.4)))
        G.append(row)
    for a, b in zip(G, G[1:]):
        for i in range(nx):
            bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    if not split:
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0005)
    me = bpy.data.meshes.new('robe')
    bm.to_mesh(me)
    bm.free()
    for f in me.polygons:
        f.use_smooth = True
    me.materials.append(m)
    o = bpy.data.objects.new('robe', me)
    bpy.context.scene.collection.objects.link(o)

    def w(p):
        t = max(0, min(1, (z0 - p.z) / (z0 - z1)))
        s = max(0, min(1, 0.5 + p.x / 0.3))
        th = min(0.75, t * 1.7) * (1 - 0.45 * max(0, t - 0.5) * 2)
        ca = 0.4 * max(0, t - 0.5) * 2
        return {'pelvis': 1 - th - ca, 'thigh_l': th * s, 'thigh_r': th * (1 - s), 'calf_l': ca * s, 'calf_r': ca * (1 - s)}
    rig(o, arm, w)
    sd = o.modifiers.new('Thick', 'SOLIDIFY')
    sd.thickness = 0.012
    return o


def claws(arm, m, length, r=0.011, curl=0.25):
    """손가락 끝에서 길게 자란 손톱"""
    for s in 'lr':
        for f in FINGERS:
            n = next((b for b in (f'{f}_03_{s}', f'{f}_02_{s}') if b in arm.data.bones), None)
            if not n:
                continue
            a, b = bone(arm, n), bone(arm, n, tail=True)
            d = (b - a).normalized()
            k = length * (0.7 if f == 'thumb' else 1)
            p = b - d * 0.012
            tag(tube([p, p + d * k * 0.5 + V((0, 0, -k * curl * 0.25)), p + d * k * 0.95 + V((0, 0, -k * curl))], [r, r * 0.75, r * 0.08], m, n=6), arm, n)


def hair(arm, lo, hi, m, n, length, seed, part=0.9, width=0.024, wild=0.02, front=0.0):
    """머리카락 가닥: 정수리에서 머리를 타고 내려와 어깨 앞뒤로 흘러내림. part = 얼굴 쪽을 비우는 각도, front = 얼굴을 덮는 가닥 수"""
    rnd = random.Random(seed)
    c = (lo + hi) / 2
    rx, ry = (hi.x - lo.x) / 2, (hi.y - lo.y) / 2
    nk = bone(arm, 'neck_01')
    A = [-math.pi / 2 + part + (math.tau - part * 2) * (i + 0.5) / n for i in range(n)]
    A += [-math.pi / 2 + rnd.uniform(-0.95, -0.6) * part for _ in range(int(front))]
    for a in A:
        ca, sa = math.cos(a), math.sin(a)
        L = length * rnd.uniform(0.7, 1.1)
        fwd = -1 if sa < -0.15 else 1
        side = V((ca * rx, sa * ry, 0))
        P = [V((c.x + rnd.uniform(-0.015, 0.015), c.y + 0.02 + 0.03 * max(0, -sa), hi.z + 0.006)),
             V((c.x, c.y, hi.z - 0.035)) + side * 0.8,
             V((c.x, c.y, c.z + 0.02)) + side * 1.12,
             V((c.x, c.y, lo.z + 0.02)) + side * 1.12]
        q = V((ca * (0.1 + 0.05 * abs(ca)), nk.y + fwd * (0.1 + 0.05 * rnd.random()) * (1.25 if fwd < 0 else 1.15), nk.z - 0.05))
        P.append(q)
        for k in range(1, 5):
            P.append(q + V((ca * 0.02 * k + rnd.uniform(-wild, wild) * k * 0.6, fwd * 0.012 * k + rnd.uniform(-wild, wild) * 0.5, -L * k / 4)))
        w = width * rnd.uniform(0.7, 1.2)
        o = tube(P, [w * 0.6, w, w, w, w * 0.9, w * 0.8, w * 0.65, w * 0.45, w * 0.08], m, n=6, flat=0.45, face=(ca, sa, 0.05))
        z1, z0 = nk.z + 0.05, nk.z - 0.12

        def f(p):
            k = max(0, min(1, (p.z - z0) / (z1 - z0)))
            return {'Head': k, 'spine_03': 1 - k}
        rig(o, arm, f)


def crystal(name, color, edge, power=0.5):
    """얼음·수정: 가장자리로 갈수록 밝게 빛나고 안은 짙은 색"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = 0.18
    lw = N.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.35
    mx = N.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    L.new(lw.outputs['Facing'], mx.inputs['Factor'])
    mx.inputs[6].default_value = (*[c * 0.6 for c in color], 1)
    mx.inputs[7].default_value = (*edge, 1)
    L.new(mx.outputs[2], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = power
    return m


def sockets(E, depth=0.036):
    """눈 둘레가 움푹 꺼져 보이게 칠할 세기"""
    return lambda p: max(math.exp(-(((p.x - e.x) / depth) ** 2 + ((p.z - e.z) / (depth * 0.8)) ** 2)) for e in E) if p.y < E[0].y + 0.06 else 0


# ───────────── 2장: 늪의 여왕 ─────────────
def swamp_queen():
    arm, ms, body = person('Female')
    reshape(arm, ms, {'upperarm': 0.82, 'lowerarm': 0.8, 'hand': 1.12, 'neck': 0.85, 'thigh': 0.95}, head=1.04)
    lo, hi = head_box(body)
    E = light_eyes(arm, ms, (0.45, 1.0, 0.12), 2.6)
    so = sockets(E, 0.042)
    mouth = V((0, lo.y, E[0].z - 0.075))

    def shade(p, b):
        if b == 'Head':
            m = math.exp(-((p.x / 0.03) ** 2 + ((p.z - mouth.z) / 0.012) ** 2)) if p.y < E[0].y + 0.04 else 0
            return max(0.95 * so(p), 0.9 * m, 0.12)
        if b.startswith(FINGERS + ('hand',)):
            return 0.85
        if b.startswith('lowerarm'):
            return 0.45
        return 0.2
    dead_skin(ms, (0.46, 0.52, 0.4), (0.14, 0.26, 0.15), (0.03, 0.05, 0.025), shade)
    weed = stained('weed', (0.1, 0.15, 0.065), blood=(0.045, 0.05, 0.03), amount=0.5, rough=0.5, noise=26)
    moss = stained('moss', (0.17, 0.24, 0.06), blood=(0.07, 0.11, 0.03), amount=0.5, rough=0.95, noise=60)
    root = H.mat('root', (0.17, 0.12, 0.075), noise=22)
    wet = H.mat('wethair', (0.03, 0.045, 0.03), rough=0.35, noise=40)
    nail = H.mat('nail', (0.03, 0.03, 0.02), rough=0.4)
    pel, sp3 = bone(arm, 'pelvis'), bone(arm, 'spine_03')
    # 몸에 달라붙은 물풀 옷
    shell(body, lambda c, n: pel.z - 0.18 < c.z < sp3.z + 0.13 and abs(c.x) < 0.2, 0.012, weed, 'gown')
    robe(arm, body, weed, pel.z + 0.06, 0.02, 0.36, ragged=0.16, folds=8, seed=3)
    robe(arm, body, moss, pel.z + 0.09, 0.55, 0.27, ragged=0.42, folds=13, gap=0.04, seed=8)
    rnd = random.Random(5)
    # 어깨에 얹힌 이끼 덩이와 팔·허리에 늘어진 물풀
    for s, sg in (('l', 1), ('r', -1)):
        u, e, h = bone(arm, 'upperarm_' + s), bone(arm, 'lowerarm_' + s), bone(arm, 'hand_' + s)
        for i in range(7):
            p = u.lerp(e, i / 9) + V((0, rnd.uniform(-0.03, 0.04), 0.045))
            o = C.ball(p, rnd.uniform(0.045, 0.07), moss, scale=(1.2, 1.1, 0.6), sub=2)
            C.displace(o, 0.05, 0.03, seed=i)
            tag(o, arm, ('clavicle_' if i < 2 else 'upperarm_') + s)
        # T자 자세에서 팔은 옆으로 뻗어 있고, 팔을 내리면 몸 쪽(-Z)이 안쪽이 된다 → 풀은 손끝 쪽으로 늘어뜨림
        for i in range(8):
            t = i / 8
            p = e.lerp(h, t) + V((0, rnd.uniform(-0.035, 0.035), rnd.uniform(-0.03, 0.03)))
            d = V((sg, 0, 0))
            L = rnd.uniform(0.14, 0.3)
            tag(tube([p, p + d * L * 0.5 + V((0, rnd.uniform(-0.03, 0.03), rnd.uniform(-0.04, 0))), p + d * L + V((0, 0, -0.03))], [0.012, 0.01, 0.002], weed, n=5, flat=0.4), arm, 'lowerarm_' + s)
    claws(arm, nail, 0.11, 0.009)
    # 뿌리로 엮은 관: 사슴뿔처럼 갈라져 위로 뻗음
    c = V(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, hi.z - 0.05))
    for k in range(3):
        pts = [c + V((math.cos(a) * 0.105, math.sin(a) * 0.125, 0.012 * math.sin(a * 3 + k * 2) + 0.012 * k)) for a in [i / 16 * math.tau for i in range(17)]]
        tag(tube(pts, 0.012, root, n=6), arm, 'Head')
    for sg in (1, -1):
        for a, L, w in ((0.35, 0.34, 0.017), (1.0, 0.25, 0.014), (-0.35, 0.24, 0.014)):
            b = c + V((sg * math.cos(a) * 0.1, math.sin(a) * 0.11, 0.01))
            d = V((sg * 0.62, math.sin(a) * 0.35, 1)).normalized()
            p1, p2 = b + d * L * 0.45, b + d * L + V((-sg * 0.05, 0, 0.03))
            tag(tube([b, p1, p2], [w, w * 0.75, w * 0.12], root, n=6), arm, 'Head')
            tag(tube([p1, p1 + V((sg * 0.09, -0.03, 0.05)), p1 + V((sg * 0.11, -0.03, 0.12))], [w * 0.7, w * 0.5, 0.001], root, n=5), arm, 'Head')
            for q in (p1, p1.lerp(p2, 0.6)):
                tag(tube([q, q + V((0.005, 0, -0.06)), q + V((0, 0.005, -rnd.uniform(0.1, 0.16)))], [0.009, 0.007, 0.001], moss, n=5, flat=0.5), arm, 'Head')
    hair(arm, lo, hi, wet, 46, 0.62, 4, part=1.1, front=3)
    arm.data.pose_position = 'POSE'
    lean(arm, {'spine_03': 7, 'neck_01': 4})
    stare(arm, up=20, tilt=-12, hold=0.92)
    return arm, None, ''


# ───────────── 3장: 무덤의 군주 ─────────────
def bandage(ms, base, gap):
    """붕대: 팔·다리·몸을 따라 돌돌 감긴 띠 (처음 자세의 팔 = X, 몸·다리 = Z 를 따라)"""
    m = bpy.data.materials.new('bandage')
    m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']

    def math_(op, a, c=None):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, x in enumerate((a, c)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                n.inputs[i].default_value = x
            else:
                L.new(x, n.inputs[i])
        return n.outputs[0]
    at = N.new('ShaderNodeAttribute')
    at.attribute_name = 'band'
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 5
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    x = math_('ADD', math_('MULTIPLY', at.outputs['Fac'], 24), math_('MULTIPLY', nz.outputs['Fac'], 1.6))
    cell, fr = math_('FLOOR', x), math_('FRACT', x)
    wn = N.new('ShaderNodeTexWhiteNoise')
    wn.noise_dimensions = '1D'
    L.new(cell, wn.inputs['W'])
    fine = N.new('ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value = 45
    fine.inputs['Detail'].default_value = 6
    L.new(tc.outputs['Object'], fine.inputs['Vector'])
    lum = math_('MULTIPLY', math_('ADD', 0.45, math_('MULTIPLY', wn.outputs['Value'], 0.6)), math_('ADD', 0.45, fine.outputs['Fac']))
    edge = N.new('ShaderNodeMapRange')
    edge.inputs['From Min'].default_value, edge.inputs['From Max'].default_value = 0.05, 0.3
    L.new(fr, edge.inputs['Value'])
    mx = N.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    L.new(edge.outputs['Result'], mx.inputs['Factor'])
    mx.inputs[6].default_value = (*gap, 1)
    sc = N.new('ShaderNodeVectorMath')
    sc.operation = 'SCALE'
    sc.inputs[0].default_value = base
    L.new(lum, sc.inputs['Scale'])
    L.new(sc.outputs[0], mx.inputs[7])
    # 얼굴 그늘·썩어 드러난 살
    bl = N.new('ShaderNodeAttribute')
    bl.attribute_name = 'blood'
    m2 = N.new('ShaderNodeMix')
    m2.data_type = 'RGBA'
    L.new(bl.outputs['Fac'], m2.inputs['Factor'])
    L.new(mx.outputs[2], m2.inputs[6])
    m2.inputs[7].default_value = (*[g * 0.5 for g in gap], 1)
    L.new(m2.outputs[2], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = 0.9
    bp.inputs['Distance'].default_value = 0.02
    L.new(edge.outputs['Result'], bp.inputs['Height'])
    L.new(bp.outputs['Normal'], b.inputs['Normal'])
    b.inputs['Roughness'].default_value = 0.95
    for o in ms:
        if not o.name.lower().startswith('superhero'):
            continue
        a = o.data.attributes.new('band', 'FLOAT', 'POINT')
        for v, bn in zip(o.data.vertices, top_bone(o)):
            p = v.co
            if bn.startswith(('upperarm', 'lowerarm', 'hand', 'clavicle') + FINGERS):
                k = abs(p.x) + 0.35 * p.y + 0.2 * p.z
            elif bn == 'Head':
                k = p.z * 1.3 + 0.35 * p.x
            else:
                k = p.z + 0.3 * abs(p.x) * (1 if bn.startswith(('spine', 'pelvis')) else 0) + 0.25 * p.y
            a.data[v.index].value = k
        for i, mt in enumerate(o.data.materials):
            if 'eye' not in mt.name.lower():
                o.data.materials[i] = m
    return m


def tomb_axe():
    gold = H.metal('axe_gold', (0.34, 0.2, 0.05), 0.6, rough=0.5, scratch=0.1)
    iron = H.metal('axe_iron', (0.12, 0.1, 0.075), 0.4, rough=0.6, scratch=0.1)
    edge = H.metal('axe_edge', (0.42, 0.36, 0.26), 0.55, rough=0.4, scratch=0.3)
    wood = H.mat('axe_wood', (0.05, 0.028, 0.018))
    P = [C.limb(V((0, 0, -0.42)), V((0, 0, 1.02)), 0.024, 0.022, wood, sub=0, verts=10)]
    P += H.wrap(-0.14, 0.16, 0.03, H.mat('axe_wrap', (0.2, 0.15, 0.09)), 8)
    P += [C.limb(V((0, 0, z)), V((0, 0, z + 0.04)), 0.034, 0.034, gold, sub=0, verts=12) for z in (-0.42, 0.24, 0.48, 0.98)]
    # 초승달 날
    out = [(0.02, 0.58)] + [(0.12 + 0.27 * math.cos(a), 0.76 + 0.36 * math.sin(a)) for a in [math.radians(-82 + i * 164 / 12) for i in range(13)]] + [(0.02, 0.94), (0.1, 0.84), (0.1, 0.68)]
    P += H.blade(out, 0.036, iron, edge, 'moon')
    P += [C.limb(V((-0.02, 0, 0.76)), V((-0.2, 0, 0.82)), 0.04, 0.003, iron, sub=0, verts=6)]
    P += [C.limb(V((0, 0, 1.02)), V((0, 0, 1.16)), 0.026, 0.002, gold, sub=0, verts=6)]
    return H.join(P, 'tomb_axe')


def tomb_lord():
    arm, ms, body = person('Male')
    reshape(arm, ms, {'upperarm': 0.72, 'lowerarm': 0.8, 'hand': 1.1, 'spine_01': 0.78, 'spine_02': 0.86, 'pelvis': 0.88, 'thigh': 0.72, 'calf': 0.78, 'neck': 0.8, 'clavicle': 0.95}, head=1.02, hump=0.04)
    lo, hi = head_box(body)
    E = light_eyes(arm, ms, (1.0, 0.55, 0.06), 3.0, r=0.012)
    # 해골처럼 꺼진 볼, 벌어진 입
    for v, b in zip(body.data.vertices, top_bone(body)):
        p = v.co
        if b == 'Head' and p.y < E[0].y + 0.09:
            k = math.exp(-(((abs(p.x) - 0.052) / 0.02) ** 2 + ((p.z - E[0].z + 0.06) / 0.028) ** 2))
            p.x -= math.copysign(0.02, p.x) * k
            p.y += 0.012 * k
    so = sockets(E, 0.034)
    mz = E[0].z - 0.078

    def shade(p, b):
        if b == 'Head':
            m = math.exp(-((p.x / 0.03) ** 4 + ((p.z - mz) / 0.02) ** 2)) if p.y < E[0].y + 0.03 else 0
            return min(1, max(1.2 * so(p), 1.1 * m))
        return 0.85 if noise.noise(p * 7) > 0.33 else 0
    for o in ms:
        if o.name.lower().startswith('superhero'):
            R.paint_blood(o, shade)
    bandage(ms, (0.42, 0.32, 0.19), (0.045, 0.028, 0.015))
    cloth = stained('linen', (0.21, 0.15, 0.08), blood=(0.06, 0.035, 0.02), amount=0.5, rough=0.95, noise=30)
    gold = H.metal('gold', (0.36, 0.21, 0.05), 0.65, rough=0.45, scratch=0.05)
    blue = H.metal('lapis', (0.03, 0.07, 0.14), 0.7, rough=0.4, scratch=0.0)
    gem = H.glow('gem', (1.0, 0.45, 0.05), 1.6)
    red = stained('oldred', (0.13, 0.03, 0.02), blood=(0.04, 0.02, 0.012), amount=0.5, rough=0.95, noise=30)
    pel, sp3, nk = bone(arm, 'pelvis'), bone(arm, 'spine_03'), bone(arm, 'neck_01')
    # 가슴을 덮는 넓은 황금 목걸이 (금과 청금석 줄)
    rings = [(0.105, 0.03, gold), (0.145, 0.0, blue), (0.185, -0.035, gold), (0.222, -0.075, blue), (0.255, -0.115, gold)]
    for r, dz, m in rings:
        pts = []
        for i in range(29):
            a = i / 28 * math.tau
            front = max(0, -math.sin(a))
            pts.append(V((math.cos(a) * r * 1.05, nk.y + 0.0 + math.sin(a) * (r * 0.62 + 0.03) - front * 0.02, nk.z + dz * (0.6 + 0.6 * front) + 0.01)))
        o = tube(pts, 0.021, m, n=6, flat=0.55)
        tag(o, arm, 'spine_03')
    # 허리: 황금 띠 + 앞뒤로 늘어진 낡은 천
    robe(arm, body, cloth, pel.z + 0.06, 0.42, 0.24, ragged=0.3, folds=10, seed=6, gap=0.02)
    fy = -0.17
    for back in (0, 1):
        o = R.skirt(arm, red, fy if not back else 0.12, 0.11, pel.z + 0.07, 0.3)
    fit = outline(body, pel.z + 0.06, 0)
    pts = [V((math.cos(a) * (fit(a) + 0.035), math.sin(a) * (fit(a) + 0.035), pel.z + 0.07)) for a in [i / 28 * math.tau for i in range(29)]]
    tag(tube(pts, 0.028, gold, n=8), arm, 'pelvis')
    tag(C.ball(V((0, min(p.y for p in pts) - 0.012, pel.z + 0.07)), 0.048, gold, scale=(1, 0.5, 1), sub=2), arm, 'pelvis')
    tag(C.ball(V((0, min(p.y for p in pts) - 0.032, pel.z + 0.07)), 0.024, gem, scale=(1, 0.6, 1), sub=2), arm, 'pelvis')
    # 황금 어깨판·팔찌
    for s in 'lr':
        u, e, h = bone(arm, 'upperarm_' + s), bone(arm, 'lowerarm_' + s), bone(arm, 'hand_' + s)
        d = (h - e).normalized()
        for k in range(3):
            o = C.ball(u + (e - u) * (0.02 + 0.13 * k) + V((0, 0, 0.018 - 0.006 * k)), 0.092 - 0.012 * k, gold if k % 2 == 0 else blue, scale=(0.72, 1, 0.9), sub=2)
            tag(o, arm, 'upperarm_' + s)
        tag(C.limb(h - d * 0.13, h - d * 0.02, 0.05, 0.043, gold, sub=0, verts=14), arm, 'lowerarm_' + s)
        # 풀려서 늘어진 붕대
        for i, (b, p) in enumerate((('lowerarm_', e.lerp(h, 0.3)), ('lowerarm_', e.lerp(h, 0.55)), ('upperarm_', u.lerp(e, 0.7)))):
            L = (0.36, 0.22, 0.28)[i]
            q = V((math.copysign(1, d.x), 0, 0))
            tag(tube([p, p + q * L * 0.4 + V((0, 0.03, -0.05)), p + q * L * 0.75 + V((0, 0.0, -0.07)), p + q * L + V((0, 0.03, -0.05))], [0.02, 0.02, 0.018, 0.01], cloth, n=6, flat=0.18, face=(0, 1, 0)), arm, b + s)
    # 왕관: 높은 금테 + 가시 + 이마의 보석, 뒤로 늘어진 천
    c = V(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2 + 0.004, hi.z - 0.062))
    rx, ry = (hi.x - lo.x) / 2 + 0.012, (hi.y - lo.y) / 2 + 0.008
    circ = lambda a, k=1.0, z=0.0: c + V((math.cos(a) * rx * k, math.sin(a) * ry * k, z))
    for z, r in ((0.0, 0.014), (0.05, 0.01)):
        tag(tube([circ(i / 24 * math.tau, 1 + z, z) for i in range(25)], r, gold, n=6), arm, 'Head')
    for i in range(24):
        a = i / 24 * math.tau
        tag(C.limb(circ(a, 1.0, 0), circ(a, 1.05, 0.05), 0.017, 0.017, gold, sub=0, verts=5), arm, 'Head')
    for i in range(12):
        a = i / 12 * math.tau - math.pi / 2
        L = 0.17 if i == 0 else (0.12 if i % 2 == 0 else 0.07)
        spikes(arm, 'Head', [(circ(a, 1.05, 0.045), circ(a, 1.22, 0.05 + L), 0.019)], gold, verts=5)
    tag(C.ball(circ(-math.pi / 2, 1.08, 0.028), 0.022, gem, scale=(0.8, 0.6, 1.2), sub=2), arm, 'Head')
    for x in (-0.06, -0.02, 0.02, 0.06):
        p = V((x, hi.y - 0.01, hi.z - 0.05))
        o = tube([p, p + V((x * 0.3, 0.035, -0.12)), p + V((x * 0.6, 0.06, -0.3)), p + V((x, 0.07, -0.5 - abs(x)))], [0.03, 0.036, 0.034, 0.012], cloth, n=6, flat=0.2, face=(0, 1, 0))
        rig(o, arm, lambda q: {'Head': max(0, min(1, (q.z - nk.z + 0.1) / 0.2)), 'spine_03': 1 - max(0, min(1, (q.z - nk.z + 0.1) / 0.2))})
    arm.data.pose_position = 'POSE'
    lean(arm, {'spine_03': 3, 'neck_01': -6})
    stare(arm, up=24, tilt=-6, hold=0.92)
    return arm, tomb_axe(), 'down'


# ───────────── 4장: 서리 여왕 ─────────────
def ice_staff(ice, core):
    silver = H.metal('staff', (0.2, 0.25, 0.3), 0.6, rough=0.4, scratch=0.1)
    P = [C.limb(V((0, 0, -0.95)), V((0, 0, 0.72)), 0.017, 0.02, silver, sub=0, verts=10)]
    P += [C.limb(V((0, 0, z)), V((0, 0, z + 0.03)), 0.028, 0.028, silver, sub=0, verts=10) for z in (-0.2, 0.18, 0.66)]
    P += [C.limb(V((0, 0, 0.7)), V((0, 0, 1.16)), 0.052, 0.002, core, sub=0, verts=6), C.limb(V((0, 0, 0.78)), V((0, 0, 0.66)), 0.052, 0.01, core, sub=0, verts=6)]
    for i in range(5):
        a = i / 5 * math.tau
        d = V((math.cos(a), math.sin(a), 0))
        P.append(C.limb(V((0, 0, 0.7)) + d * 0.03, V((0, 0, 0.94 + 0.06 * (i % 2))) + d * 0.17, 0.027, 0.002, ice, sub=0, verts=5))
    return H.join(P, 'ice_staff')


def frost_queen():
    arm, ms, body = person('Female')
    reshape(arm, ms, {'upperarm': 0.86, 'lowerarm': 0.86, 'neck': 0.88, 'spine_01': 0.92}, head=1.0)
    lo, hi = head_box(body)
    E = light_eyes(arm, ms, (0.2, 0.75, 1.0), 3.2)
    so = sockets(E, 0.036)
    mz = E[0].z - 0.075

    def shade(p, b):
        if b == 'Head':
            m = math.exp(-((p.x / 0.024) ** 2 + ((p.z - mz) / 0.009) ** 2)) if p.y < E[0].y + 0.04 else 0
            tear = math.exp(-((abs(p.x) - 0.034) / 0.007) ** 2) * (1 if E[0].z - 0.09 < p.z < E[0].z else 0) if p.y < E[0].y + 0.05 else 0
            return max(0.95 * so(p), 0.9 * m, 0.7 * tear)
        if b.startswith(FINGERS + ('hand',)):
            return 0.9
        return 0.4 if b.startswith('lowerarm') else 0.1
    dead_skin(ms, (0.6, 0.72, 0.82), (0.25, 0.38, 0.55), (0.035, 0.09, 0.19), shade)
    gown = stained('gown', (0.11, 0.2, 0.34), blood=(0.36, 0.48, 0.6), amount=0.35, rough=0.5, noise=24)
    veil = stained('veil', (0.36, 0.48, 0.6), blood=(0.6, 0.7, 0.8), amount=0.5, rough=0.7, noise=30)
    ice = crystal('ice', (0.12, 0.3, 0.45), (0.65, 0.9, 1.0), 0.55)
    core = crystal('icecore', (0.1, 0.45, 0.7), (0.6, 0.95, 1.0), 1.3)
    white = H.mat('whitehair', (0.8, 0.88, 0.95), rough=0.5, noise=50)
    silver = H.metal('silver', (0.22, 0.28, 0.34), 0.7, rough=0.4, scratch=0.05)
    pel, sp3, nk = bone(arm, 'pelvis'), bone(arm, 'spine_03'), bone(arm, 'neck_01')
    shell(body, lambda c, n: pel.z - 0.18 < c.z < sp3.z + 0.14 and abs(c.x) < 0.2, 0.012, gown, 'gown')
    robe(arm, body, gown, pel.z + 0.06, 0.0, 0.42, ragged=0.05, folds=11, seed=3)
    robe(arm, body, veil, pel.z + 0.08, 0.05, 0.47, ragged=0.22, folds=9, split=1.7, gap=0.03, seed=9)
    fit = outline(body, pel.z + 0.07, 0)
    pts = [V((math.cos(a) * (fit(a) + 0.03), math.sin(a) * (fit(a) + 0.03), pel.z + 0.08 - 0.05 * max(0, -math.sin(a)))) for a in [i / 28 * math.tau for i in range(29)]]
    tag(tube(pts, 0.017, silver, n=8), arm, 'pelvis')
    rnd = random.Random(7)
    # 치맛단에서 자라난 고드름
    for i in range(26):
        a = rnd.uniform(0, math.tau)
        r = 0.42 * rnd.uniform(0.92, 1.04)
        p = V((math.cos(a) * r, math.sin(a) * r * 0.85, rnd.uniform(0.0, 0.04)))
        o = C.limb(p, p + V((math.cos(a) * 0.06, math.sin(a) * 0.06, rnd.uniform(0.1, 0.24))), 0.024, 0.001, ice, sub=0, verts=5)
        tag(o, arm, 'root' if 'root' in arm.data.bones else 'pelvis')
    # 목 뒤로 부채처럼 펼쳐진 얼음 깃
    for i in range(13):
        t = i / 12 * 2 - 1
        a = t * 1.35
        L = 0.42 - 0.13 * abs(t) + (0.06 if i % 2 == 0 else -0.05)
        p = V((math.sin(a) * 0.13, nk.y + 0.075 - abs(t) * 0.04, nk.z - 0.04 + 0.03 * math.cos(a)))
        q = p + V((math.sin(a) * L, 0.13 - 0.1 * abs(t), math.cos(a) * L * 0.9 + 0.03))
        spikes(arm, 'spine_03', [(p, q, 0.034)], ice, verts=4)
    # 어깨 얼음
    for s, sg in (('l', 1), ('r', -1)):
        u = bone(arm, 'upperarm_' + s)
        for i in range(7):
            b = u + V((sg * rnd.uniform(-0.03, 0.09), rnd.uniform(-0.05, 0.05), 0.02))
            d = V((sg * rnd.uniform(0.1, 0.7), rnd.uniform(-0.35, 0.35), 1)).normalized()
            spikes(arm, 'clavicle_' + s, [(b, b + d * rnd.uniform(0.1, 0.24), 0.028)], ice, verts=5)
        e, h = bone(arm, 'lowerarm_' + s), bone(arm, 'hand_' + s)
        tag(C.limb(e.lerp(h, 0.45), h, 0.045, 0.036, silver, sub=0, verts=12), arm, 'lowerarm_' + s)
    # 얼음 왕관
    c = V(((lo.x + hi.x) / 2, (lo.y + hi.y) / 2 + 0.005, hi.z - 0.05))
    rx, ry = (hi.x - lo.x) / 2 + 0.018, (hi.y - lo.y) / 2 + 0.014
    tag(tube([c + V((math.cos(a) * rx, math.sin(a) * ry, 0)) for a in [i / 24 * math.tau for i in range(25)]], 0.013, silver, n=6), arm, 'Head')
    for i in range(14):
        a = i / 14 * math.tau - math.pi / 2
        f = max(0, -math.sin(a))
        L = (0.12 + 0.17 * f) * (1 if i % 2 == 0 else 0.55)
        p = c + V((math.cos(a) * rx, math.sin(a) * ry, 0))
        spikes(arm, 'Head', [(p, p + V((math.cos(a) * 0.07, math.sin(a) * 0.05, L)), 0.022)], core if i == 0 else ice, verts=5)
    hair(arm, lo, hi, white, 46, 0.6, 3, part=1.15, wild=0.012)
    claws(arm, ice, 0.07, 0.009)
    arm.data.pose_position = 'POSE'
    lean(arm, {'neck_01': -4, 'upperarm_r': ((0, 1, 0), 16), 'upperarm_l': ((0, 1, 0), -16)})
    stare(arm, up=22, tilt=5, hold=0.92)
    return arm, ice_staff(ice, core), 'up'


# ───────────── 5장: 타락의 왕 ─────────────
def king_sword():
    """사람 키보다 긴 곧은 장검 (유저: 톱니 말고 긴 장검 느낌): 검은 쇠, 날카로운 양날, 가운데 홈을 따라 흐르는 붉은 불"""
    iron = H.metal('ks_iron', (0.055, 0.045, 0.048), 0.55, rough=0.42, scratch=0.05)
    edge = H.metal('ks_edge', (0.42, 0.36, 0.35), 0.62, rough=0.3, scratch=0.15)
    lava = H.glow('ks_lava', (1.0, 0.1, 0.01), 1.5)
    grip = H.mat('ks_grip', (0.05, 0.02, 0.018))
    P = [C.limb(V((0, 0, -0.4)), V((0, 0, 0.16)), 0.024, 0.026, grip, sub=0, verts=10)] + H.wrap(-0.36, 0.14, 0.03, grip, 13)
    P += [C.ball(V((0, 0, -0.42)), 0.042, iron, sub=1), C.limb(V((0, 0, -0.44)), V((0, 0, -0.53)), 0.026, 0.002, iron, sub=0, verts=6)]
    P += [C.ball(V((0, 0, 0.18)), 0.05, iron, scale=(1, 0.8, 0.9), sub=2)]
    for s in (1, -1):
        # 길고 곧은 코등이, 끝만 날 쪽으로 살짝 휨
        P += [tube([V((0, 0, 0.18)), V((s * 0.14, 0, 0.175)), V((s * 0.25, 0, 0.2)), V((s * 0.3, 0, 0.27))], [0.034, 0.027, 0.019, 0.001], iron, n=8)]
        side = [(0.0, 0.2), (0.066, 0.2), (0.07, 0.3), (0.064, 0.9), (0.056, 1.5), (0.046, 1.95), (0.03, 2.14), (0.0, 2.3)]
        P += H.blade([(x * s, z) for x, z in side], 0.04, iron, edge, 'kb')
    n = 24
    core = tube([V((0.0025 * math.sin(i * 1.7), 0, 0.27 + i * 0.062)) for i in range(n)], [0.0095 * (1 - (i / n) ** 3) + 0.001 for i in range(n)], lava, n=6)
    core.scale.y = 2.4
    return H.join(P + [core], 'king_sword')


def cracked(name, base, col, power, scale=5.0, width=0.03, rough=0.7):
    """갈라진 틈으로 빛이 새는 살·쇠"""
    m = style.material(name, base, rough=rough, noise_scale=14, noise_mix=0.6, dark=0.4, bump=0.8)
    N, L = m.node_tree.nodes, m.node_tree.links
    b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 4
    nz.inputs['Detail'].default_value = 4
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    ad = N.new('ShaderNodeMix')
    ad.data_type = 'RGBA'
    ad.inputs['Factor'].default_value = 0.22
    L.new(tc.outputs['Object'], ad.inputs[6])
    L.new(nz.outputs['Color'], ad.inputs[7])
    vo = N.new('ShaderNodeTexVoronoi')
    vo.feature = 'DISTANCE_TO_EDGE'
    vo.inputs['Scale'].default_value = scale
    L.new(ad.outputs[2], vo.inputs['Vector'])
    big = N.new('ShaderNodeTexNoise')
    big.inputs['Scale'].default_value = 2.6
    L.new(tc.outputs['Object'], big.inputs['Vector'])
    wd = N.new('ShaderNodeMapRange')
    wd.inputs['From Min'].default_value, wd.inputs['From Max'].default_value = 0.42, 0.62
    wd.inputs['To Min'].default_value, wd.inputs['To Max'].default_value = 0.0005, width
    L.new(big.outputs['Fac'], wd.inputs['Value'])
    dv = N.new('ShaderNodeMath')
    dv.operation = 'DIVIDE'
    L.new(vo.outputs['Distance'], dv.inputs[0])
    L.new(wd.outputs['Result'], dv.inputs[1])
    r = N.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = 0.6, 1.3
    r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = power, 0
    L.new(dv.outputs[0], r.inputs['Value'])
    b.inputs['Emission Color'].default_value = (*col, 1)
    L.new(r.outputs['Result'], b.inputs['Emission Strength'])
    return m


def wing(arm, sg, bone_m, skin_m):
    """찢어진 박쥐 날개 (반쯤 편 채)"""
    rnd = random.Random(11 if sg > 0 else 12)
    X = lambda x, y, z: V((sg * x, y, z))
    S, E, W = X(0.1, 0.17, 1.42), X(0.36, 0.42, 1.8), X(0.56, 0.52, 2.12)
    tips = [X(1.16, 0.66, 1.62), X(1.12, 0.76, 1.06), X(0.86, 0.76, 0.66), X(0.48, 0.62, 0.5)]
    parts = [tube([S, S.lerp(E, 0.5) + X(0, 0.03, -0.03), E], [0.055, 0.045, 0.046], bone_m, n=8), tube([E, E.lerp(W, 0.5) + X(-0.02, 0, 0.02), W], [0.044, 0.034, 0.036], bone_m, n=8),
             tube([W, W + X(-0.03, -0.02, 0.09), W + X(0.03, -0.03, 0.17)], [0.024, 0.017, 0.001], bone_m, n=6)]
    mids = []
    for t in tips:
        m = W.lerp(t, 0.5) + X(0.07, 0.03, 0.05)
        mids.append(m)
        parts.append(tube([W, m, t], [0.026, 0.018, 0.003], bone_m, n=6))
    rays = [(m, t) for m, t in zip(mids, tips)] + [(E.lerp(S, 0.3) + X(0, 0, -0.1), X(0.14, 0.24, 1.0))]
    n, k = 12, 14
    for (m0, t0), (m1, t1) in zip(rays, rays[1:]):
        last = t1 is rays[-1][1]
        bm = bmesh.new()
        q = lambda a, b, c, s: a * (1 - s) ** 2 + b * 2 * s * (1 - s) + c * s * s
        ctl0, ctl1 = m0 * 2 - (W + t0) / 2, m1 * 2 - ((E if last else W) + t1) / 2
        jag = [rnd.uniform(0, 0.13) if 0 < i < n else 0 for i in range(n + 1)]
        G = []
        for i in range(n + 1):
            u = i / n
            end = 1 - 0.3 * math.sin(math.pi * u) ** 0.8 - jag[i]
            G.append([bm.verts.new(q(W, ctl0, t0, s * end).lerp(q(E if last else W, ctl1, t1, s * end), u) + V((0, 0.05 * math.sin(math.pi * u) * s, 0))) for s in [j / k for j in range(k + 1)]])
        for i in range(n):
            for j in range(k):
                c = (G[i][j].co + G[i + 1][j + 1].co) / 2
                if j > 4 and noise.noise(c * 6.5 + V((3, sg, 0))) > 0.46:
                    continue  # 찢어진 구멍
                f = bm.faces.new((G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]))
                f.smooth = True
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0005)
        me = bpy.data.meshes.new('membrane')
        bm.to_mesh(me)
        bm.free()
        me.materials.append(skin_m)
        o = bpy.data.objects.new('membrane', me)
        bpy.context.scene.collection.objects.link(o)
        o.modifiers.new('Thick', 'SOLIDIFY').thickness = 0.008
        parts.append(o)
    for o in parts:
        tag(o, arm, 'spine_03')
    return parts


def fallen_king():
    arm, ms, body = person('Male')
    reshape(arm, ms, {'upperarm': 1.42, 'lowerarm': 1.4, 'hand': 1.35, 'thumb': 1.35, 'index': 1.35, 'middle': 1.35, 'ring': 1.35, 'pinky': 1.35, 'spine': 1.24, 'pelvis': 1.12, 'thigh': 1.32, 'calf': 1.28, 'foot': 1.25, 'clavicle': 1.25, 'neck': 1.5}, head=1.0, hump=0.05)
    lo, hi = head_box(body)
    E, _ = eyes(ms)
    flesh = cracked('demonskin', (0.12, 0.035, 0.028), (1.0, 0.14, 0.015), 1.7, scale=5.5, width=0.05)
    for o in ms:
        if o.name.lower().startswith('superhero'):
            for i, m in enumerate(o.data.materials):
                if 'eye' not in m.name.lower():
                    o.data.materials[i] = flesh
    plate = H.metal('plate', (0.075, 0.062, 0.062), 0.62, rough=0.5, scratch=0.12)
    trim = H.metal('trim', (0.26, 0.13, 0.045), 0.6, rough=0.5, scratch=0.1)
    horn = H.mat('horn', (0.06, 0.045, 0.038), rough=0.5, noise=30)
    dark = H.mat('void', (0.003, 0.002, 0.002))
    cape = stained('cape', (0.13, 0.014, 0.012), blood=(0.02, 0.008, 0.008), amount=0.6, rough=0.9, noise=22)
    memb = stained('membrane', (0.3, 0.06, 0.04), blood=(0.08, 0.02, 0.018), amount=0.6, rough=0.75, noise=16)
    fire = H.glow('kfire', (1.0, 0.18, 0.02), 1.8)
    pel, sp3, nk = bone(arm, 'pelvis'), bone(arm, 'spine_03'), bone(arm, 'neck_01')
    # 깨진 가슴 갑옷 (오른쪽 옆구리가 뜯겨 나가 불타는 살이 보임)
    broken = lambda c: (c - V((-0.1, -0.15, sp3.z - 0.12))).length < 0.13 + 0.05 * noise.noise(c * 12)
    shell(body, lambda c, n: pel.z + 0.16 < c.z < nk.z - 0.005 and abs(c.x) < 0.25 and not broken(c), 0.024, plate, 'cuirass')
    o = shell(body, lambda c, n: pel.z - 0.05 < c.z < pel.z + 0.14, 0.02, plate, 'fauld')
    for s in 'lr':
        shell(body, lambda c, n, k=(1 if s == 'l' else -1): 0.12 < c.z < 0.47 and c.x * k > 0, 0.022, plate, 'greave')
        kn = bone(arm, 'calf_' + s)
        tag(C.ball(kn + V((0, -0.06, 0.0)), 0.085, plate, scale=(0.9, 0.7, 1.05), sub=2), arm, 'calf_' + s)
        spikes(arm, 'calf_' + s, [(kn + V((0, -0.1, 0)), kn + V((0, -0.21, 0.05)), 0.028)], trim)
    # 허리띠 + 해골 버클 + 앞뒤 자락
    fit = outline(body, pel.z + 0.1, 0)
    pts = [V((math.cos(a) * (fit(a) + 0.045), math.sin(a) * (fit(a) + 0.045), pel.z + 0.12)) for a in [i / 28 * math.tau for i in range(29)]]
    tag(tube(pts, 0.03, trim, n=8), arm, 'pelvis')
    fy = min(p.y for p in pts)
    sk = V((0, fy - 0.03, pel.z + 0.12))
    bone_m = H.mat('skullbone', (0.3, 0.24, 0.17), rough=0.7, noise=30)
    tag(C.ball(sk, 0.066, bone_m, scale=(0.9, 0.75, 1), sub=2), arm, 'pelvis')
    tag(C.ball(sk + V((0, -0.012, -0.055)), 0.038, bone_m, scale=(1, 0.8, 0.8), sub=2), arm, 'pelvis')
    for x in (-0.024, 0.024):
        tag(C.ball(sk + V((x, -0.045, 0.004)), 0.017, dark, sub=1), arm, 'pelvis')
    R.skirt(arm, cape, fy - 0.015, 0.17, pel.z + 0.1, 0.28)
    robe(arm, body, cape, pel.z + 0.1, 0.22, 0.4, ragged=0.35, folds=9, split=2.9, gap=0.04, seed=12)
    # 겹겹의 어깨 갑옷과 가시
    for s, sg in (('l', 1), ('r', -1)):
        u, e, h = bone(arm, 'upperarm_' + s), bone(arm, 'lowerarm_' + s), bone(arm, 'hand_' + s)
        for k in range(3):
            tag(C.ball(u + V((sg * (0.0 + 0.075 * k), 0, 0.05 - 0.022 * k)), 0.158 - 0.018 * k, plate, scale=(0.72, 1.02, 0.86), sub=2), arm, 'upperarm_' + s)
            rim = [u + V((sg * (0.055 + 0.075 * k), math.cos(a) * (0.153 - 0.018 * k), 0.05 - 0.022 * k + math.sin(a) * (0.128 - 0.015 * k))) for a in [math.radians(-25 + i * 230 / 14) for i in range(15)]]
            tag(tube(rim, 0.012, trim, n=6), arm, 'upperarm_' + s)
        for y, L in ((-0.07, 0.17), (0.0, 0.27), (0.07, 0.18)):
            b = u + V((sg * 0.02, y, 0.16))
            tag(tube([b, b + V((sg * 0.05, y * 0.4, L * 0.55)), b + V((sg * 0.02, y * 0.7, L))], [0.036, 0.024, 0.001], horn, n=7), arm, 'upperarm_' + s)
        d = (h - e).normalized()
        tag(C.limb(e + d * 0.04, h - d * 0.02, 0.092, 0.074, plate, sub=0, verts=16), arm, 'lowerarm_' + s)
        for t in (0.05, h.x * sg - e.x * sg - 0.03):
            tag(C.limb(e + d * t, e + d * (t + 0.022), 0.097 - 0.05 * t, 0.095 - 0.05 * t, trim, sub=0, verts=16), arm, 'lowerarm_' + s)
        spikes(arm, 'lowerarm_' + s, [(e + d * (0.07 + 0.06 * i) + V((0, 0.03, 0.06)), e + d * (0.03 + 0.06 * i) + V((0, 0.07, 0.17)), 0.022) for i in range(3)], horn)
    claws(arm, horn, 0.07, 0.015)
    # 투구: 각지고 길쭉한 쇠 얼굴. 치켜 올라간 가는 눈구멍과 송곳니 입, 안에서 새는 붉은 불
    c = V((0, (lo.y + hi.y) / 2, (E[0].z + hi.z) / 2 - 0.02))
    ez = E[0].z
    hw, hd = (hi.x - lo.x) / 2 + 0.026, (hi.y - lo.y) / 2 + 0.026

    def carve(o):
        """공 → 앞은 칼등처럼 서고, 턱은 좁고 길고, 정수리는 뒤로 솟은 투구"""
        for v in o.data.vertices:
            p = v.co - c
            front = max(0, -p.y / hd)
            p.y -= 0.045 * front * max(0, 1 - abs(p.x) / (hw * 0.75))
            if p.z < 0:
                t = min(1, -p.z / 0.17)
                p.x *= 1 - 0.42 * t * t
                p.z -= 0.05 * t * front
                p.y += 0.02 * t * front
            else:
                t = p.z / 0.17
                p.x *= 1 - 0.3 * t * t
                p.z += 0.055 * t * t
                p.y += 0.035 * t * t
            if front > 0.3 and 0.03 < p.z < 0.075:
                p.y -= 0.02 * (front - 0.3)  # 눈두덩이 처마처럼 튀어나옴
            v.co = c + p

    def shape(mat_, k):
        o = C.ball(c, 1.0, mat_, scale=(hw * k, hd * k, 0.17 * k), sub=3)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.ops.object.convert(target='MESH')
        bpy.ops.object.transform_apply(location=True, rotation=False, scale=True)
        carve(o)
        return o
    helm = shape(plate, 1.0)
    slit = lambda x: ez + 0.006 + (x - 0.03) * 0.62  # 바깥으로 갈수록 치켜 올라감
    bm = bmesh.new()
    bm.from_mesh(helm.data)

    def opening(p):
        x = abs(p.x)
        if p.y > c.y - 0.02:
            return False
        if 0.016 < x < 0.088 and abs(p.z - slit(x)) < 0.0125 * min(1, (0.095 - x) / 0.03):
            return True
        # 톱니처럼 벌어진 입
        tooth = 0.018 * abs(((x / 0.024) % 1) * 2 - 1)
        return x < 0.056 and ez - 0.128 + tooth < p.z < ez - 0.072 - tooth * 0.8 - x * 0.12
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if opening(f.calc_center_median())], context='FACES')
    bm.to_mesh(helm.data)
    bm.free()
    sd = helm.modifiers.new('Thick', 'SOLIDIFY')
    sd.thickness = 0.012
    sd.offset = 1
    tag(helm, arm, 'Head')
    tag(shape(dark, 0.93), arm, 'Head')
    ember = H.glow('kember', (1.0, 0.045, 0.004), 1.5)
    hot = H.glow('khot', (1.0, 0.3, 0.04), 1.6)
    probe = helm.data.vertices
    face_y = lambda x, z: min((v.co.y for v in probe if abs(v.co.x - x) < 0.014 and abs(v.co.z - z) < 0.016), default=lo.y)
    for sg in (1, -1):
        q = [V((sg * x, face_y(sg * x, slit(x)) + 0.004, slit(x))) for x in (0.018, 0.04, 0.062, 0.084)]
        tag(tube(q, [0.004, 0.0095, 0.0085, 0.002], ember, n=6), arm, 'Head')
        tag(tube([q[0].lerp(q[1], 0.5) + V((0, -0.006, 0)), q[1] + V((0, -0.008, 0)), q[2] + V((0, -0.006, 0))], [0.001, 0.0045, 0.001], hot, n=5), arm, 'Head')
        # 처마 같은 눈썹 쇠와 볼을 따라 내려오는 엄니
        b = [V((sg * x, face_y(sg * x, slit(x) + 0.02) - 0.012, slit(x) + 0.021)) for x in (0.008, 0.045, 0.09)]
        tag(tube(b + [b[-1] + V((sg * 0.05, 0.03, 0.055))], [0.013, 0.016, 0.014, 0.001], trim, n=6), arm, 'Head')
        j = V((sg * 0.066, face_y(sg * 0.06, ez - 0.1) + 0.01, ez - 0.1))
        tag(tube([j, j + V((sg * 0.025, -0.045, -0.035)), j + V((sg * 0.012, -0.085, 0.015))], [0.02, 0.015, 0.001], horn, n=7), arm, 'Head')
    tag(tube([V((x, face_y(x, ez - 0.1) + 0.012, ez - 0.1)) for x in (-0.05, -0.02, 0.02, 0.05)], [0.012, 0.019, 0.019, 0.012], ember, n=6), arm, 'Head')
    for x in (-0.042, -0.018, 0.018, 0.042):
        y = face_y(x, ez - 0.08) - 0.006
        spikes(arm, 'Head', [((x, y, ez - 0.066), (x * 0.95, y - 0.006, ez - 0.118 + 0.4 * abs(x)), 0.009)], bone_m, verts=5)
        spikes(arm, 'Head', [((x * 0.75, y, ez - 0.14), (x * 0.75, y - 0.006, ez - 0.103), 0.007)], bone_m, verts=5)
    # 이마에서 뒤로 넘어가는 볏
    for i in range(6):
        t = i / 5
        p = c + V((0, -hd * 0.8 + t * hd * 1.7, 0.12 + 0.09 * math.sin(math.pi * min(1, t * 1.25 + 0.15))))
        spikes(arm, 'Head', [(p - V((0, 0, 0.03)), p + V((0, 0.05, 0.075 + 0.05 * math.sin(math.pi * t))), 0.02)], trim, verts=4)
    # 관 모양 가시와 휘어 오른 큰 뿔
    band = [c + V((math.cos(a) * ((hi.x - lo.x) / 2 + 0.042), math.sin(a) * ((hi.y - lo.y) / 2 + 0.042), 0.062)) for a in [i / 24 * math.tau for i in range(25)]]
    tag(tube(band, 0.016, trim, n=6), arm, 'Head')
    for i in range(0, 24, 3):
        p = band[i]
        out = V((p.x, p.y - c.y, 0)).normalized()
        spikes(arm, 'Head', [(p, p + out * 0.035 + V((0, 0, 0.0 if i == 18 else 0.1 + 0.05 * (i % 2))), 0.02)], trim, verts=5)
    for sg in (1, -1):
        b = c + V((sg * 0.1, 0.0, 0.06))
        P = [b, b + V((sg * 0.13, 0.06, 0.0)), b + V((sg * 0.25, 0.05, 0.07)), b + V((sg * 0.31, -0.03, 0.22)), b + V((sg * 0.27, -0.13, 0.39)), b + V((sg * 0.2, -0.2, 0.52))]
        tag(tube(P, [0.056, 0.053, 0.046, 0.034, 0.02, 0.001], horn, n=9), arm, 'Head')
        for i in range(1, 4):  # 뿔 마디
            q = P[i].lerp(P[i + 1], 0.3)
            d = (P[i + 1] - P[i]).normalized()
            tag(C.limb(q - d * 0.009, q + d * 0.009, 0.05 - 0.006 * i, 0.049 - 0.006 * i, horn, sub=0, verts=9), arm, 'Head')
        wing(arm, sg, horn, memb)
    arm.data.pose_position = 'POSE'
    lean(arm, {'spine_03': 4, 'neck_01': -6, 'thigh_l': ((0, 1, 0), -6), 'thigh_r': ((0, 1, 0), 6), 'upperarm_l': ((0, 1, 0), -14), 'upperarm_r': ((0, 1, 0), 14)})
    stare(arm, up=22, tilt=0, hold=0.92)
    return arm, king_sword(), 'long'


# ───────────── 균열의 군주 ─────────────
def rift_lord():
    arm, ms, body = person('Male')
    reshape(arm, ms, {'upperarm': 0.66, 'lowerarm': 0.7, 'hand': 1.25, 'thumb': 1.2, 'index': 1.3, 'middle': 1.3, 'ring': 1.3, 'pinky': 1.3, 'spine_01': 0.66, 'spine_02': 0.78, 'spine_03': 0.95, 'pelvis': 0.8, 'thigh': 0.66, 'calf': 0.66, 'neck': 0.7}, head=1.0, hump=0.06)
    lo, hi = head_box(body)
    void = cracked('voidskin', (0.028, 0.02, 0.042), (0.34, 0.03, 0.9), 0.95, scale=5.5, width=0.045, rough=0.5)
    for o in ms:
        if o.name.lower().startswith('superhero'):
            for i in range(len(o.data.materials)):
                o.data.materials[i] = void
    # 얼굴을 지움: 눈·코·입을 매끈한 살로 덮고, 세로로 찢어진 틈만
    c = V((0, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2 + 0.012))
    sx, sy, sz = (hi.x - lo.x) / 2 + 0.006, (hi.y - lo.y) / 2 + 0.008, (hi.z - lo.z) / 2 + 0.02
    skinm = H.mat('voidface', (0.03, 0.022, 0.045), rough=0.35, noise=10)
    face = C.ball(c, 1.0, skinm, scale=(sx, sy, sz * 1.12), sub=3)
    tag(face, arm, 'Head')
    rift = H.glow('riftlight', (0.45, 0.06, 1.0), 1.5)
    core = H.glow('riftcore', (0.85, 0.55, 1.0), 1.4)
    surf = lambda x, z: V((x, c.y - sy * math.sqrt(max(0, 1 - (x / sx) ** 2 - ((z - c.z) / (sz * 1.12)) ** 2)) - 0.002, z))
    Z = [c.z + sz * k for k in (0.95, 0.7, 0.45, 0.2, -0.05, -0.3, -0.55, -0.8)]
    X = [0.012 * math.sin(i * 2.4) for i in range(8)]
    tag(tube([surf(x, z) for x, z in zip(X, Z)], [0.002, 0.009, 0.015, 0.021, 0.021, 0.015, 0.009, 0.002], rift, n=7), arm, 'Head')
    tag(tube([surf(x, z) + V((0, -0.012, 0)) for x, z in zip(X[2:6], Z[2:6])], [0.002, 0.009, 0.009, 0.002], core, n=6), arm, 'Head')
    for i, (dx, dz) in ((2, (0.045, 0.03)), (3, (-0.055, 0.012)), (4, (0.05, -0.028)), (5, (-0.04, -0.04))):
        tag(tube([surf(X[i], Z[i]), surf(X[i] + dx * 0.6, Z[i] + dz), surf(X[i] + dx, Z[i] + dz * 1.2)], [0.008, 0.005, 0.001], rift, n=5), arm, 'Head')
    shard = crystal('riftshard', (0.06, 0.03, 0.11), (0.6, 0.25, 1.0), 0.6)
    rag = stained('voidrag', (0.035, 0.026, 0.055), blood=(0.012, 0.008, 0.02), amount=0.6, rough=0.95, noise=26)
    pel, sp3, nk = bone(arm, 'pelvis'), bone(arm, 'spine_03'), bone(arm, 'neck_01')
    # 가슴이 찢어져 열린 틈
    fr = min(v.co.y for v in body.data.vertices if abs(v.co.x) < 0.05 and abs(v.co.z - sp3.z) < 0.06)
    tag(tube([V((0.02, fr + 0.012, sp3.z + 0.15)), V((-0.01, fr, sp3.z + 0.07)), V((0.015, fr - 0.002, sp3.z - 0.02)), V((-0.012, fr + 0.014, sp3.z - 0.12)), V((0.0, fr + 0.03, sp3.z - 0.2))], [0.003, 0.024, 0.034, 0.02, 0.002], rift, n=8), arm, 'spine_03')
    tag(tube([V((0.0, fr - 0.014, sp3.z + 0.06)), V((0.012, fr - 0.026, sp3.z - 0.01)), V((-0.006, fr - 0.008, sp3.z - 0.09))], [0.002, 0.016, 0.002], core, n=7), arm, 'spine_03')
    for s in (1, -1):  # 틈을 벌리는 갈비뼈
        for i in range(4):
            z = sp3.z + 0.09 - 0.062 * i
            tag(tube([V((s * 0.15, fr + 0.07, z + 0.02)), V((s * 0.1, fr - 0.012, z)), V((s * 0.036, fr - 0.032, z - 0.022))], [0.016, 0.014, 0.002], shard, n=6), arm, 'spine_03')
    # 누더기 망토 자락: 허리 아래는 연기처럼 갈라져 흩어짐
    robe(arm, body, rag, pel.z + 0.08, 0.12, 0.3, ragged=0.5, folds=7, seed=21, gap=0.02)
    robe(arm, body, rag, pel.z + 0.1, 0.4, 0.24, ragged=0.55, folds=12, seed=5, gap=0.035)
    rnd = random.Random(9)
    for i in range(18):  # 어깨에서 등으로 흘러내린 찢어진 자락
        t = i / 17 * 2 - 1
        p = V((t * 0.21, nk.y + 0.05 - 0.05 * abs(t), nk.z - 0.02 - 0.03 * abs(t)))
        L = rnd.uniform(0.6, 1.05)
        o = tube([p + V((0, -0.06, 0.01)), p, p + V((t * 0.05, 0.12, -L * 0.3)), p + V((t * 0.1 + rnd.uniform(-0.03, 0.03), 0.17, -L * 0.65)), p + V((t * 0.14 + rnd.uniform(-0.05, 0.05), 0.2, -L))], [0.02, 0.045, 0.048, 0.034, 0.002], rag, n=6, flat=0.25, face=(0, 1, 0.1))
        rig(o, arm, lambda q: {'spine_03': max(0, min(1, (q.z - 0.7) / 0.5)), 'pelvis': 1 - max(0, min(1, (q.z - 0.7) / 0.5))})
    claws(arm, shard, 0.2, 0.012, curl=0.3)
    # 어깨에서 솟은 조각 + 머리 뒤에 떠 있는 부서진 고리
    for s, sg in (('l', 1), ('r', -1)):
        u = bone(arm, 'upperarm_' + s)
        for i in range(5):
            b = u + V((sg * (-0.05 + 0.03 * i), rnd.uniform(-0.03, 0.05), 0.015))
            d = V((sg * (0.1 + 0.16 * i), rnd.uniform(0, 0.4), 1)).normalized()
            spikes(arm, 'clavicle_' + s, [(b, b + d * (0.32 - 0.045 * i), 0.03)], shard, verts=5)
    hc = c + V((0, 0.17, 0.05))
    for i in range(13):
        a = math.radians(-60 + i * 25)
        r = 0.31 + 0.02 * (-1) ** i
        p = hc + V((math.cos(a) * r, 0, math.sin(a) * r))
        d = V((math.cos(a), 0.1, math.sin(a)))
        L = 0.17 if i % 3 == 0 else 0.09
        m = rift if i % 4 == 2 else shard
        tag(C.limb(p - d * 0.03, p + d * L, 0.028, 0.002, m, sub=0, verts=4), arm, 'Head')
        tag(C.limb(p - d * 0.03, p - d * 0.075, 0.028, 0.002, m, sub=0, verts=4), arm, 'Head')
    arm.data.pose_position = 'POSE'
    lean(arm, {'spine_02': 4, 'spine_03': 8, 'neck_01': 6, 'upperarm_l': ((0, 1, 0), -10), 'upperarm_r': ((0, 1, 0), 10)})
    stare(arm, up=20, tilt=-10, hold=0.92)
    arm.scale = (0.94, 0.94, 1.16)  # 비정상적으로 길쭉하게
    return arm, None, ''


BOSSES = {
    'swampQueen': dict(make=swamp_queen, frame=(260, 260, 44, 112), anims=[('idle', 'Idle_Loop', 0.0), ('cast', 'Spell_Simple_Shoot', 0.35)]),
    'tombLord': dict(make=tomb_lord, frame=(260, 260, 44, 104), anims=[('idle', 'Idle_Loop', 0.0), ('smash', 'Sword_Regular_C', 0.25)]),
    'frostQueen': dict(make=frost_queen, frame=(260, 260, 44, 98), anims=[('idle', 'Idle_Loop', 0.0), ('cast', 'Spell_Simple_Shoot', 0.35)]),
    'fallenKing': dict(make=fallen_king, frame=(400, 400, 90, 100), anims=[('idle', 'Sword_Idle', 0.0), ('smash', 'Sword_Regular_C', 0.25)]),
    'riftLord': dict(make=rift_lord, frame=(260, 260, 44, 98), anims=[('idle', 'Idle_Loop', 0.0), ('claw', 'Zombie_Scratch', 0.4)]),
}

if __name__ == '__main__':
    R.main(BOSSES)
