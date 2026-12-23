# 사람꼴 보스 (유저: 캐릭터처럼 자연스럽고, 무섭고 음침하게). 뼈대·동작은 캐릭터와 같은 것을 쓰되 몸을 괴물로 일그러뜨린다.
# 몸: Quaternius CC0 / 동작: Universal Animation Library 1·2 (CC0). 도구는 hero.py 것을 같이 씀.
#
# blender --background --factory-startup --python tools/blender/boss_real.py -- <출력폴더> <Quaternius 폴더> <동작1.glb> <동작2.glb> <보스> [test]

import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import creatures as C  # noqa: E402
import style  # noqa: E402
import hero as H  # noqa: E402
import human  # noqa: E402

OUT, BOSS, TEST = H.OUT, H.CLS, H.TEST
V = Vector


def bone(arm, name, tail=False):
    b = arm.data.bones[name]
    return arm.matrix_world @ (b.tail_local if tail else b.head_local)


# ───────────── 몸 일그러뜨리기 (T자 자세에서 점을 옮김 → 동작은 그대로 따라옴) ─────────────
def reshape(arm, meshes, fat, head=1.0, belly=0.0, hump=0.0):
    """fat = {뼈 이름 앞부분: 굵기 배율}. belly = 배가 나온 만큼, hump = 등이 솟은 만큼 (미터)"""
    B = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm.data.bones}
    pel, sp3 = B['pelvis'][0], B['spine_03'][0]
    bz = pel.z + (sp3.z - pel.z) * 0.42
    hz = B['neck_01'][0].z - 0.06
    for o in meshes:
        names = {g.index: g.name for g in o.vertex_groups}
        for v in o.data.vertices:
            p = v.co.copy()
            off = V((0, 0, 0))
            tot = sum(g.weight for g in v.groups) or 1
            for g in v.groups:
                n, w = names.get(g.group, ''), g.weight / tot
                k = next((x for key, x in fat.items() if n.startswith(key)), 1.0)
                if n not in B:
                    continue
                a, b = B[n]
                if n.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')):
                    c = B['hand_l' if n.endswith('_l') else 'hand_r'][0]
                    off += (p - c) * (k - 1) * w
                elif n.lower().startswith('head'):
                    off += (p - a) * (head - 1) * w
                elif k != 1.0:
                    d = (b - a).normalized()
                    axis = a + d * (p - a).dot(d)
                    off += (p - axis) * (k - 1) * w
                if n.startswith(('spine', 'pelvis')):
                    f = math.exp(-((p.z - bz) / 0.17) ** 2)
                    side = 1 - min(1, abs(p.x) / 0.26) ** 2
                    front = max(0, min(1, (0.05 - p.y) / 0.12))
                    off += V((p.x * 0.7, -0.62 * side * front, -0.07 * front)) * f * belly * w
                if n.startswith(('spine', 'clavicle', 'neck')) and p.y > -0.02:
                    f = math.exp(-((p.z - hz) / 0.16) ** 2 - (p.x / 0.2) ** 2)
                    off += V((0, 1, 0.45)) * hump * f * w
            v.co = p + off


def lean(arm, bends):
    """동작 위에 늘 더해지는 굽힘 (구부정한 등, 앞으로 뺀 목). bends = {뼈: 앞으로 굽힌 각도 | (축, 각도)}"""
    for name, deg in bends.items():
        axis = V((1, 0, 0))
        if isinstance(deg, tuple):
            axis, deg = V(deg[0]), deg[1]
        e = bpy.data.objects.new('lean_' + name, None)
        bpy.context.scene.collection.objects.link(e)
        e.rotation_mode = 'QUATERNION'
        local = arm.data.bones[name].matrix_local.to_3x3().inverted() @ axis
        e.rotation_quaternion = Matrix.Rotation(math.radians(deg), 4, local.normalized()).to_quaternion()
        c = arm.pose.bones[name].constraints.new('COPY_ROTATION')
        c.target = e
        c.mix_mode = 'AFTER'
        c.owner_space = c.target_space = 'LOCAL'


def stare(arm, up=10, tilt=0, hold=0.8, yaw=-26):
    """동작이 고개를 숙여도 머리는 늘 앞을 노려봄. yaw = 보는 사람 쪽으로 고개를 돌린 각도 (hold = 고정하는 세기, 나머지는 동작 그대로 흔들림)"""
    e = bpy.data.objects.new('stare', None)
    bpy.context.scene.collection.objects.link(e)
    e.parent = arm
    turn = Matrix.Rotation(math.radians(yaw), 4, 'Z') @ Matrix.Rotation(math.radians(-up), 4, 'X') @ Matrix.Rotation(math.radians(tilt), 4, 'Y')
    e.matrix_local = turn @ arm.data.bones['Head'].matrix_local.to_3x3().to_4x4()
    c = arm.pose.bones['Head'].constraints.new('COPY_ROTATION')
    c.target = e
    c.influence = hold


# ───────────── 재질 ─────────────
def rot_skin(mat, base, vein, blood=(0.12, 0.006, 0.004)):
    """원래 피부 그림의 명암만 남기고 죽은 살색으로 + 얼룩·핏줄 + 'blood' 점 색이 칠해진 곳은 마른 피"""
    nt = mat.node_tree
    N, L = nt.nodes, nt.links
    b = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    s = b.inputs['Base Color']
    src = s.links[0].from_socket if s.links else None
    bw = N.new('ShaderNodeRGBToBW')
    if src:
        L.new(src, bw.inputs[0])
    gain = N.new('ShaderNodeMapRange')
    gain.inputs['From Min'].default_value = 0.05
    gain.inputs['From Max'].default_value = 0.6
    gain.inputs['To Min'].default_value = 0.35
    gain.inputs['To Max'].default_value = 1.15
    L.new(bw.outputs[0], gain.inputs['Value'])
    tc = N.new('ShaderNodeTexCoord')

    def noise(scale, detail, lo, hi, dist=0.0):
        t = N.new('ShaderNodeTexNoise')
        t.inputs['Scale'].default_value = scale
        t.inputs['Detail'].default_value = detail
        t.inputs['Distortion'].default_value = dist
        L.new(tc.outputs['Object'], t.inputs['Vector'])
        r = N.new('ShaderNodeMapRange')
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = lo, hi
        L.new(t.outputs['Fac'], r.inputs['Value'])
        return r.outputs['Result']

    def mix(fac, a, col):
        m = N.new('ShaderNodeMix')
        m.data_type = 'RGBA'
        L.new(fac, m.inputs['Factor'])
        if isinstance(a, tuple):
            m.inputs[6].default_value = (*a, 1)
        else:
            L.new(a, m.inputs[6])
        m.inputs[7].default_value = (*col, 1)
        return m.outputs[2]
    col = mix(noise(7, 4, 0.45, 0.75), base, vein)
    col = mix(noise(16, 6, 0.6, 0.72, 2.5), col, tuple(c * 0.45 for c in vein))
    sc = N.new('ShaderNodeVectorMath')
    sc.operation = 'SCALE'
    L.new(col, sc.inputs[0])
    L.new(gain.outputs['Result'], sc.inputs['Scale'])
    at = N.new('ShaderNodeAttribute')
    at.attribute_name = 'blood'
    ad = N.new('ShaderNodeMath')
    ad.operation = 'MULTIPLY_ADD'
    L.new(at.outputs['Fac'], ad.inputs[0])
    ad.inputs[1].default_value = 1.5
    nz = noise(11, 6, 0.35, 0.65, 1.0)
    sub = N.new('ShaderNodeMath')
    sub.operation = 'SUBTRACT'
    L.new(nz, sub.inputs[0])
    sub.inputs[1].default_value = 1.0
    L.new(sub.outputs[0], ad.inputs[2])
    cl = N.new('ShaderNodeClamp')
    L.new(ad.outputs[0], cl.inputs[0])
    out = mix(cl.outputs[0], sc.outputs[0], blood)
    L.new(out, s)
    b.inputs['Roughness'].default_value = 0.62
    if 'Specular IOR Level' in b.inputs:
        b.inputs['Specular IOR Level'].default_value = 0.3


def stained(name, base, blood=(0.13, 0.008, 0.005), amount=0.5, rough=0.7, noise=9):
    """피에 전 가죽·천 (얼룩이 번진 무늬)"""
    m = style.material(name, base, rough=rough, noise_scale=noise, noise_mix=0.6, dark=0.4, bump=0.7)
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    old = b.inputs['Base Color'].links[0].from_socket
    t = nt.nodes.new('ShaderNodeTexNoise')
    t.inputs['Scale'].default_value = 4.5
    t.inputs['Detail'].default_value = 7
    t.inputs['Distortion'].default_value = 1.2
    tc = nt.nodes.new('ShaderNodeTexCoord')
    nt.links.new(tc.outputs['Object'], t.inputs['Vector'])
    r = nt.nodes.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value = 0.72 - amount * 0.4
    r.inputs['From Max'].default_value = 0.78 - amount * 0.4
    nt.links.new(t.outputs['Fac'], r.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMix')
    mx.data_type = 'RGBA'
    nt.links.new(r.outputs['Result'], mx.inputs['Factor'])
    nt.links.new(old, mx.inputs[6])
    mx.inputs[7].default_value = (*blood, 1)
    nt.links.new(mx.outputs[2], b.inputs['Base Color'])
    if 'Specular IOR Level' in b.inputs:
        b.inputs['Specular IOR Level'].default_value = 0.2
    return m


def paint_blood(o, fn):
    ca = o.data.color_attributes.new('blood', 'FLOAT_COLOR', 'POINT')
    names = {g.index: g.name for g in o.vertex_groups}
    for v in o.data.vertices:
        top = max(((g.weight, names.get(g.group, '')) for g in v.groups), default=(0, ''))[1]
        k = fn(v.co, top)
        ca.data[v.index].color = (k, k, k, 1)


def tag(o, arm, b):
    H.to_bone(o, arm, b)
    return o


# ───────────── 피투성이 도살자 ─────────────
def shell(src, keep, push, m, name):
    """몸 표면을 떠내서 입힌 가죽 (몸을 따라 자연스럽게 휘고 같이 움직임)"""
    o = src.copy()
    o.data = src.data.copy()
    o.name = name
    bpy.context.scene.collection.objects.link(o)
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.normal_update()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median(), f.normal)], context='FACES')
    for _ in range(3):
        bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * push
    bm.to_mesh(o.data)
    bm.free()
    o.data.materials.clear()
    o.data.materials.append(m)
    sd = o.modifiers.new('Thick', 'SOLIDIFY')
    sd.thickness = 0.014
    sd.offset = 1
    return o


def skirt(arm, m, front_y, half, z0, z1):
    """앞치마 아랫자락: 골반에 매달려 허벅지를 조금 따라가는 너덜너덜한 가죽"""
    rnd = random.Random(4)
    nx, nz = 14, 12
    me = bpy.data.meshes.new('skirt')
    bm = bmesh.new()
    grid = []
    for j in range(nz + 1):
        t = j / nz
        row = []
        for i in range(nx + 1):
            u = i / nx * 2 - 1
            x = u * half * (1 - 0.12 * t)
            y = front_y + 0.13 * u * u + 0.03 * t + 0.02 * math.sin(u * 7) * t
            z = z0 + (z1 - z0) * t
            if j == nz:
                z += rnd.uniform(-0.05, 0.16)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for j in range(nz):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]))
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new('skirt', me)
    bpy.context.scene.collection.objects.link(o)
    pg, tl, tr = (o.vertex_groups.new(name=n) for n in ('pelvis', 'thigh_l', 'thigh_r'))
    for v in me.vertices:
        t = (z0 - v.co.z) / (z0 - z1)
        w = 0.8 * max(0, min(1, t * 1.4))
        s = max(0, min(1, 0.5 + v.co.x / half * 0.8))
        pg.add([v.index], 1 - w, 'REPLACE')
        tl.add([v.index], w * s, 'REPLACE')
        tr.add([v.index], w * (1 - s), 'REPLACE')
    o.parent = arm
    md = o.modifiers.new('Arm', 'ARMATURE')
    md.object = arm
    sd = o.modifiers.new('Thick', 'SOLIDIFY')
    sd.thickness = 0.016
    o.data.materials.append(m)
    for f in me.polygons:
        f.use_smooth = True
    return o


def bloody_metal(m, x0, x1):
    """쇠 위에 말라붙은 피: 날 끝(로컬 +X)으로 갈수록 짙게, 가장자리는 얼룩지게"""
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    b = N['Principled BSDF']
    tc = N.new('ShaderNodeTexCoord')
    sep = N.new('ShaderNodeSeparateXYZ')
    L.new(tc.outputs['Object'], sep.inputs[0])
    r = N.new('ShaderNodeMapRange')
    r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = x0, x1
    L.new(sep.outputs['X'], r.inputs['Value'])
    t = N.new('ShaderNodeTexNoise')
    t.inputs['Scale'].default_value = 7
    t.inputs['Detail'].default_value = 6
    t.inputs['Distortion'].default_value = 1.5
    L.new(tc.outputs['Object'], t.inputs['Vector'])
    ad = N.new('ShaderNodeMath')
    L.new(r.outputs['Result'], ad.inputs[0])
    L.new(t.outputs['Fac'], ad.inputs[1])
    th = N.new('ShaderNodeMapRange')
    th.inputs['From Min'].default_value, th.inputs['From Max'].default_value = 0.88, 1.0
    L.new(ad.outputs[0], th.inputs['Value'])
    old = b.inputs['Emission Color'].links[0].from_socket
    for sock, src, col in ((b.inputs['Emission Color'], old, (0.028, 0.002, 0.001)), (b.inputs['Base Color'], None, (0.1, 0.006, 0.004))):
        mx = N.new('ShaderNodeMix')
        mx.data_type = 'RGBA'
        L.new(th.outputs['Result'], mx.inputs['Factor'])
        if src:
            L.new(src, mx.inputs[6])
        else:
            mx.inputs[6].default_value = sock.default_value
        mx.inputs[7].default_value = (*col, 1)
        L.new(mx.outputs[2], sock)


def cleaver():
    """사람 몸통만 한 고기 식칼. 자루 = Z, 날 = +X"""
    iron = H.metal('cleaver', (0.12, 0.085, 0.065), 0.32, rough=0.7, scratch=0.0)
    edge = H.metal('cleaver_edge', (0.36, 0.32, 0.28), 0.5, rough=0.45, scratch=0.6)
    wood = H.mat('cleaver_wood', (0.07, 0.035, 0.02))
    for m, a, b in ((iron, 0.12, 0.42), (edge, 0.0, 0.3)):
        bloody_metal(m, a, b)
    P = [C.limb(V((0, 0, -0.16)), V((0, 0, 0.2)), 0.026, 0.024, wood, sub=0, verts=8)]
    P += H.wrap(-0.12, 0.12, 0.031, H.mat('cleaver_wrap', (0.1, 0.05, 0.03)), 7)
    P += H.blade([(-0.06, 0.2), (0.08, 0.17), (0.25, 0.23), (0.262, 0.36), (0.235, 0.39), (0.268, 0.43), (0.28, 0.6), (0.255, 0.625), (0.283, 0.66), (0.285, 0.76), (0.22, 0.84), (-0.07, 0.8)], 0.034, iron, edge, 'cl')
    return H.join(P, 'cleaver')


def butcher():
    arm = human.build_person(dict(g='Male', outfit='Peasant', drop=('Body', 'Arms'), bare=('spine', 'clavicle', 'upperarm', 'lowerarm', 'pelvis'),
                                  hair=None, cloth=(0.12, 0.1, 0.09), skin=(1, 1, 1)))
    arm.rotation_mode = 'XYZ'
    arm.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm]
    print('MESHES', [(o.name, len(o.data.vertices), tuple(round(v, 2) for v in o.dimensions)) for o in meshes])
    reshape(arm, meshes, {'upperarm': 1.5, 'lowerarm': 1.6, 'hand': 1.5, 'thumb': 1.5, 'index': 1.5, 'middle': 1.5, 'ring': 1.5, 'pinky': 1.5, 'spine': 1.2, 'pelvis': 1.15,
                          'thigh': 1.3, 'calf': 1.25, 'foot': 1.15, 'clavicle': 1.15, 'neck': 1.35}, head=0.92, belly=0.42, hump=0.13)
    body = max((o for o in meshes if o.name.lower().startswith('superhero')), key=lambda o: len(o.data.vertices))
    el = {s: bone(arm, 'lowerarm_' + s) for s in 'lr'}

    def blood(p, b):
        if b.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')):
            return 0.95
        if b.startswith('lowerarm'):
            s = b[-1]
            return 0.25 + 0.65 * min(1, abs(p.x - el[s].x) / 0.25)
        if b.startswith(('spine', 'pelvis', 'neck')):
            return 0.4 if p.y < 0 else 0.12
        return 0.22
    for o in meshes:
        if o.name.lower().startswith('superhero'):
            paint_blood(o, blood)
            for mt in o.data.materials:
                if 'eye' not in mt.name.lower():
                    rot_skin(mt, (0.17, 0.15, 0.1), (0.075, 0.04, 0.05))
    apron_m = stained('apron', (0.12, 0.07, 0.04), blood=(0.07, 0.006, 0.004), amount=0.6)
    sack_m = stained('sack', (0.13, 0.09, 0.05), blood=(0.07, 0.006, 0.004), amount=0.42, rough=0.9, noise=30)
    rope = H.mat('rope', (0.2, 0.15, 0.09), noise=40)
    iron = H.metal('old_iron', (0.08, 0.06, 0.05), 0.3, rough=0.7)
    dark = H.mat('hole', (0.004, 0.003, 0.003))
    eye = H.glow('eye', (1.0, 0.1, 0.015), 4.0)

    pel, sp3 = bone(arm, 'pelvis'), bone(arm, 'spine_03')
    chest_z = sp3.z + 0.1
    # 앞치마 윗부분: 배와 가슴을 따라 휜 가죽
    shell(body, lambda c, n: c.y < -0.0 and n.y < 0.15 and pel.z - 0.12 < c.z < chest_z - abs(c.x) * 0.35 and abs(c.x) < 0.27, 0.022, apron_m, 'apron')
    fy = min(v.co.y for v in body.data.vertices if abs(v.co.x) < 0.1 and abs(v.co.z - pel.z - 0.02) < 0.05)
    skirt(arm, apron_m, fy - 0.055, 0.33, pel.z + 0.06, pel.z - 0.62)
    # 배 둘레 밧줄 + 고기 갈고리
    ring = [v.co for v in body.data.vertices if abs(v.co.z - pel.z - 0.03) < 0.03]
    rx, ry0, ry1 = max(abs(p.x) for p in ring), min(p.y for p in ring), max(p.y for p in ring)
    cy = (ry0 + ry1) / 2

    def out(a):
        d = V((math.cos(a), math.sin(a)))
        return max(p.x * d.x + (p.y - cy) * d.y for p in ring if abs(p.x * d.y - (p.y - cy) * d.x) < 0.05)
    rad = [out(i / 26 * math.tau) for i in range(26)]
    pts = [V((math.cos(i / 26 * math.tau) * (rad[i % 26] + 0.03), cy + math.sin(i / 26 * math.tau) * (rad[i % 26] + 0.03), pel.z + 0.03 + 0.012 * math.sin(i))) for i in range(27)]
    for a, b in zip(pts, pts[1:]):
        tag(C.limb(a, b, 0.021, 0.021, rope, sub=0, verts=7), arm, 'pelvis')
    for a in (-0.62, -0.25, 0.3):
        i = int((a / math.tau + 0.75) % 1 * 26)
        h = pts[i]
        tag(C.limb(h, h + V((0, -0.01, -0.1)), 0.007, 0.007, iron, sub=0, verts=6), arm, 'pelvis')
        c = h + V((0.035, -0.012, -0.13))
        arc = [c + V((-math.cos(t) * 0.045, 0, -math.sin(t) * 0.05)) for t in [k / 7 * math.pi * 1.15 for k in range(8)]]
        for p, q in zip(arc, arc[1:]):
            tag(C.limb(p, q, 0.009, 0.007, iron, sub=0, verts=6), arm, 'pelvis')
    # 머리: 목에서 묶은 피 묻은 자루. 한쪽만 큰 눈구멍, 꿰맨 입
    hd, top = bone(arm, 'Head'), bone(arm, 'Head', tail=True)
    c = hd + V((0, -0.02, 0.1))
    sack = C.ball(c, 0.165, sack_m, scale=(0.84, 0.98, 1.2), sub=5)
    bpy.context.view_layer.objects.active = sack
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    rnd = random.Random(2)
    for v in sack.data.vertices:
        p = v.co
        a = math.atan2(p.y, p.x)
        t = max(0, -p.z / 0.18)
        p.xy = p.xy * (1 - 0.28 * t * t)
        u = max(0, (p.z - 0.05) / 0.14)
        p.xy = p.xy * (1 + (0.055 * math.sin(a * 13 + 0.9 * math.sin(p.z * 26)) + 0.05 * math.sin(a * 5 + p.z * 22 + 1)) * (0.45 + t + u))
        if p.y < 0:
            p.y += 0.022 * math.exp(-((p.z + 0.035) / 0.035) ** 2) * (1 if abs(p.x) < 0.09 else 0.4)  # 꺼진 입가
            p.y += 0.02 * math.exp(-((p.z - 0.032) / 0.026) ** 2 - ((abs(p.x) - 0.052) / 0.03) ** 2)  # 움푹한 눈자리
        p.xy = p.xy * (1 - 0.35 * min(1, u) ** 2)  # 정수리로 모임
        p.x += u * 0.02
        p.z += 0.012 * math.sin(a * 4 + 1)
    tag(sack, arm, 'Head')
    # 정수리 매듭과 삐져나온 자루 끝
    kn = c + V((0.02, 0.0, 0.185))
    tag(C.limb(kn + V((0, 0, -0.012)), kn + V((0.004, 0, 0.016)), 0.05, 0.045, rope, sub=0, verts=10), arm, 'Head')
    for i in range(7):
        a = i / 7 * math.tau
        tag(C.limb(kn, kn + V((math.cos(a) * 0.075 + 0.03, math.sin(a) * 0.07, 0.045 + 0.03 * math.sin(i * 2.3))), 0.03, 0.014, sack_m, sub=0, verts=6), arm, 'Head')
    for i in range(18):
        a, b = i / 18 * math.tau, (i + 1) / 18 * math.tau
        tag(C.limb(c + V((math.cos(a) * 0.115, math.sin(a) * 0.12, -0.155)), c + V((math.cos(b) * 0.115, math.sin(b) * 0.12, -0.155)), 0.015, 0.015, rope, sub=0, verts=6), arm, 'Head')

    def on_face(x, z):
        """자루 앞면 위의 점"""
        best = max(sack.data.vertices, key=lambda v: -v.co.y - 9 * math.hypot(v.co.x - x, v.co.z - z))
        return c + best.co
    for x, z, r in ((-0.05, 0.036, 0.03), (0.054, 0.028, 0.039)):
        p = on_face(x, z)
        hole = C.ball(p + V((0, 0.004, 0)), r, dark, scale=(1.15, 0.42, 0.85), sub=2)
        C.displace(hole, r * 0.5, r * 0.6, seed=int(r * 1000))
        tag(hole, arm, 'Head')
        tag(C.ball(p + V((0, -0.008, 0)), r * 0.27, eye, scale=(1, 0.6, 1), sub=2), arm, 'Head')
    mouth = [on_face(x, -0.055 - 0.016 * math.cos(x * 40)) + V((0, -0.002, 0)) for x in (-0.066, -0.044, -0.022, 0, 0.022, 0.044, 0.066)]
    for a, b in zip(mouth, mouth[1:]):
        tag(C.limb(a, b, 0.012, 0.012, dark, sub=0, verts=6), arm, 'Head')
    for a in mouth:
        tag(C.limb(a + V((0.004, -0.009, 0.026)), a + V((-0.004, -0.009, -0.026)), 0.0045, 0.0045, rope, sub=0, verts=5), arm, 'Head')
    # 왼쪽 어깨에 박힌 고기 갈고리와 늘어진 사슬
    sh = bone(arm, 'upperarm_l') + V((0.01, 0.02, 0.1))
    arc = [sh + V((0, -math.cos(t) * 0.06, math.sin(t) * 0.07)) for t in [k / 7 * math.pi for k in range(8)]]
    for p, q in zip(arc, arc[1:]):
        tag(C.limb(p, q, 0.012, 0.01, iron, sub=0, verts=6), arm, 'clavicle_l')
    # 쇠 손목 고랑
    for s, sg in (('l', 1), ('r', -1)):
        w0, w1 = bone(arm, 'lowerarm_' + s), bone(arm, 'hand_' + s)
        d = (w1 - w0).normalized()
        p = w1 - d * 0.045
        tag(C.limb(p - d * 0.03, p + d * 0.03, 0.068, 0.066, iron, sub=0, verts=14), arm, 'lowerarm_' + s)
    arm.data.pose_position = 'POSE'
    lean(arm, {'spine_02': 2, 'spine_03': 4, 'neck_01': -14, 'thigh_l': ((0, 1, 0), -7), 'thigh_r': ((0, 1, 0), 7), 'upperarm_l': ((0, 1, 0), -14), 'upperarm_r': ((0, 1, 0), 14)})
    stare(arm, up=14, tilt=-9, hold=0.85)
    return arm, cleaver(), 'down'


BOSSES = {
    'butcher': dict(make=butcher, move=[('idle', 'Zombie_Idle_Loop', 8, 0, 1, True), ('walk', 'Zombie_Walk_Fwd_Loop', 10, 0, 1, True), ('smash', 'Sword_Regular_C', 9, 0.0, 0.8, False)], anims=[('idle', 'Zombie_Idle_Loop', 0.0), ('walk', 'Zombie_Walk_Fwd_Loop', 0.25), ('smash', 'TreeChopping_Loop', 0.25), ('smash', 'TreeChopping_Loop', 0.55), ('smash', 'Sword_Regular_C', 0.25), ('smash', 'Sword_Attack', 0.3)]),
}


def hold(arm, w, along=0.8, across=0.6):
    """along = 팔을 따라 늘어뜨린 만큼, across = 앞으로 눕힌 만큼 (긴 칼은 눕혀야 끝이 땅에 안 박힘)"""
    bm = arm.matrix_world @ arm.pose.bones['hand_r'].matrix
    x, y, z = (bm.to_3x3().col[i].normalized() for i in range(3))
    shaft = (y * along + z * across).normalized()
    fwd = z - shaft * z.dot(shaft)  # 날이 앞(걷는 쪽)을 봄
    fwd.normalize()
    side = shaft.cross(fwd)
    w.matrix_world = Matrix.Translation(bm.translation + y * 0.09) @ Matrix((fwd, side, shaft)).transposed().to_4x4()
    bpy.context.view_layer.update()


def load_actions(names):
    """동작 파일 두 개(큼)를 한 번만 읽어 .blend 로 저장해 두고, 다음부터는 필요한 동작만 꺼냄"""
    cache = os.path.join(OUT, 'actions.blend')
    if not os.path.exists(cache):
        H.load_actions()
        bpy.data.libraries.write(cache, set(bpy.data.actions), fake_user=True)
        return
    with bpy.data.libraries.load(cache) as (src, dst):
        dst.actions = [a for a in src.actions if a.split('.')[0] in names]


def setup(scale):
    style.reset()
    style.setup_render(scale, samples=16, outline=True)
    sc = bpy.context.scene
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = 0.55
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 12 if TEST else 16
    sc.render.film_transparent = True
    style.add_lights()
    # 등 뒤에서 비추는 차가운 빛: 어두운 곳에서도 덩치의 윤곽이 드러나게
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(-62), 0, math.radians(20)))
    back = bpy.context.object.data
    back.color, back.energy, back.use_shadow = (0.45, 0.6, 0.85), 2.4, False


def steady():
    """무늬가 살에 붙어 있게: 얼룩·핏줄 무늬를 움직인 뒤 자리가 아니라 처음 자세의 자리로 그림 (안 그러면 움직일 때 무늬가 미끄러짐)"""
    for o in bpy.data.objects:
        if o.type == 'MESH' and 'rest' not in o.data.attributes:
            at = o.data.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
            at.data.foreach_set('vector', [c for v in o.data.vertices for c in v.co])
    for m in bpy.data.materials:
        if not m.use_nodes:
            continue
        nt = m.node_tree
        for n in list(nt.nodes):
            if n.type == 'TEX_COORD' and n.outputs['Object'].is_linked:
                a = nt.nodes.new('ShaderNodeAttribute')
                a.attribute_name = 'rest'
                for to in [k.to_socket for k in n.outputs['Object'].links]:
                    nt.links.new(a.outputs['Vector'], to)


def main(bosses):
    d = bosses[BOSS]
    H.FRAME_W, H.FRAME_H, H.FOOT, H.PXU = d.get('frame', (210, 200, 56, 62))
    probe = next((a[6:].split(',') for a in sys.argv if a.startswith('probe=')), [])
    setup(0.8 if probe else 2.0)
    load_actions({a[1] for a in d['anims'] + d.get('move', [])} | set(probe))
    arm, weapon, grip = d['make']()
    act = H.find_action(d['anims'][0][1])
    H.play(arm, act, act.frame_range[0])
    bpy.context.view_layer.update()
    if weapon:
        H.attach_weapons(arm, [weapon], False, upright=grip == 'up')
        if grip != 'up':
            hold(arm, weapon, *((0.5, 0.86) if grip == 'long' else ()))  # 팔을 따라 아래로 늘어뜨려 쥠 (손가락 쪽 + 주먹을 가로지르는 쪽 사이)
    steady()
    H.camera()
    face = d.get('face', 125)
    if probe:  # 어떤 동작이 어울리는지 작게 훑어보기
        arm.rotation_euler.z = C.FACE + math.radians(face)
        for an in probe:
            act = H.find_action(an)
            f0, f1 = act.frame_range
            for i in range(7):
                H.play(arm, act, f0 + (f1 - f0) * i / 6)
                bpy.context.view_layer.update()
                style.render_to(os.path.join(OUT, 'probe', f'{an}_{i}.png'))
            print('LEN', an, round((f1 - f0) / bpy.context.scene.render.fps, 2))
        print('DONE')
        return
    if any(a == 'move' for a in sys.argv):
        want = next((a[5:].split(',') for a in sys.argv if a.startswith('only=')), None)
        for nm, an, n, s0, s1, loop in d['move']:
            if want and nm not in want:
                continue
            act = H.find_action(an)
            f0, f1 = act.frame_range
            arm.rotation_euler.z = C.FACE + math.radians(face)
            for i in range(n):
                H.play(arm, act, f0 + (f1 - f0) * (s0 + (s1 - s0) * i / (n if loop else n - 1)))
                bpy.context.view_layer.update()
                style.render_to(os.path.join(OUT, 'move', f'{nm}_{i}.png'))
        print('DONE')
        return
    pick = next((a[5:].split(',') for a in sys.argv if a.startswith('pick=')), None)
    for i, (nm, an, k) in enumerate(d['anims']):
        act = H.find_action(an)
        f0, f1 = act.frame_range
        for dk, turn in (('f', face), ('b', 225)):
            if (pick and f'{i}{dk}' not in pick) or (not pick and i and dk == 'b'):
                continue
            arm.rotation_euler.z = C.FACE + math.radians(turn)
            H.play(arm, act, f0 + (f1 - f0) * k)
            bpy.context.view_layer.update()
            style.render_to(os.path.join(OUT, f'{BOSS}_{i}{dk}.png'))
    print('DONE')


if __name__ == '__main__':
    main(BOSSES)
