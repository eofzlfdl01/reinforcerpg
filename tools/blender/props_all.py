# 모든 맵 배경 물체를 Blender로 찍는다 (그림체 B: 입체감 + 외곽선).
# 크기·발 위치는 지금 게임 그림(canvasTex)과 똑같이 → 게임은 같은 키의 그림을 바꿔 끼우기만 한다.
#
# blender --background --factory-startup --python tools/blender/props_all.py -- <출력폴더> [이름...]
#   출력: <출력폴더>/<키>.png (게임 1배 크기, 2배로 찍어서 줄임). 이름을 주면 그것만.

import math
import os
import random
import sys

import bpy
import bmesh
import mathutils
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import style  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.abspath('public/art/props')
ONLY = set(argv[1:])
os.makedirs(OUT, exist_ok=True)

# ───────────── 재질 ─────────────
def M(name, base, **kw):
    return style.material(name, base, **kw)


def emission(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n)
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*color, 1)
    e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def snowy(name, base, snow=(0.78, 0.82, 0.88), amount=0.55):
    """위를 향한 면에 눈이 쌓인 재질 (소나무·눈 바위)"""
    m = M(name, base, noise_scale=10, noise_mix=0.5, dark=0.45, bump=0.6)
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(geo.outputs['Normal'], sep.inputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = amount
    ramp.color_ramp.elements[1].position = amount + 0.12
    nt.links.new(sep.outputs['Z'], ramp.inputs['Fac'])
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    old = bsdf.inputs['Base Color'].links[0].from_socket
    nt.links.new(old, mix.inputs[6])
    mix.inputs[7].default_value = (*snow, 1)
    nt.links.new(ramp.outputs['Color'], mix.inputs['Factor'])
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    return m


# ───────────── 도우미 ─────────────
def displace(obj, strength, size, kind='CLOUDS', seed=0):
    t = bpy.data.textures.new(f'disp{seed}_{obj.name}', kind)
    t.noise_scale = size
    m = obj.modifiers.new('Displace', 'DISPLACE')
    m.texture = t
    m.strength = strength
    m.mid_level = 0.5
    return m


def smooth(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.shade_smooth()
    obj.select_set(False)


def give(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return obj


def cube(loc, scale, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale
    if bevel:
        b = o.modifiers.new('Bevel', 'BEVEL')
        b.width = bevel
        b.segments = 2
    return o


def cyl(loc, r, depth, rot=(0, 0, 0), verts=12, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot)
    return bpy.context.object


def blob(loc, r, scale=(1, 1, 1), sub=3, rough=0.25, seed=0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=loc)
    o = bpy.context.object
    o.scale = scale
    displace(o, rough, r * 0.9, seed=seed)
    return o


def skeleton(seed, root_r, height, depth, spread, twig=0.012, lean=0.15, forks=2):
    """가지 뼈대 → Skin 모디파이어 메시. 반환: (오브젝트, 가지 끝 위치들)"""
    rnd = random.Random(seed)
    me = bpy.data.meshes.new(f'skel{seed}')
    obj = bpy.data.objects.new(f'Skel{seed}', me)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    radii = []
    tips = []

    def add(p, r):
        v = bm.verts.new(p)
        radii.append(r)
        return v

    def branch(v0, pos, d, length, r, dep):
        steps = 3
        prev, p = v0, pos
        for i in range(steps):
            wob = lean if dep == depth else 0.45
            d = [d[0] + rnd.uniform(-wob, wob), d[1] + rnd.uniform(-wob, wob), d[2] + rnd.uniform(-0.05, 0.12)]
            n = math.sqrt(sum(c * c for c in d))
            d = [c / n for c in d]
            p = [p[k] + d[k] * length / steps for k in range(3)]
            rr = max(twig, r * (1 - (i + 1) / (steps + 1.2)))
            v = add(p, rr)
            bm.edges.new((prev, v))
            if dep > 0 and i >= 1:
                for _ in range(forks if dep == depth else 1):
                    a = rnd.uniform(0, math.pi * 2)
                    nd = [math.cos(a) * spread, math.sin(a) * spread, 0.65]
                    branch(v, p, nd, length * 0.58, max(twig, rr * 0.72), dep - 1)
            prev = v
        tips.append(p)

    root = add((0, 0, 0), root_r)
    for a in (0.3, 2.4, 4.3):
        a += rnd.uniform(-0.4, 0.4)
        v = add((math.cos(a) * root_r * 2.6, math.sin(a) * root_r * 2.6, -0.03), root_r * 0.35)
        bm.edges.new((root, v))
    branch(root, [0, 0, 0], [0, 0, 1], height, root_r, depth)
    bm.to_mesh(me)
    bm.free()
    obj.modifiers.new('Skin', 'SKIN')
    for i, r in enumerate(radii):
        obj.data.skin_vertices[0].data[i].radius = (r, r)
    obj.data.skin_vertices[0].data[0].use_root = True
    sub = obj.modifiers.new('Sub', 'SUBSURF')
    sub.levels = 1
    displace(obj, 0.025, 0.08, seed=seed)
    smooth(obj)
    return obj, tips


# ───────────── 물체들 ─────────────
BARK = None


def mat_bark(tone=1.0):
    return M('bark', (0.15 * tone, 0.115 * tone, 0.085 * tone), noise_scale=14, noise_mix=0.6, dark=0.4, bump=0.9)


def tree(v):
    """잎이 성긴 나무 (유저 피드백: 둥글고 빽빽하면 안 됨)"""
    trunk, tips = skeleton(100 + v, 0.15, 1.85 + v * 0.1, 2, 0.55, lean=0.1)
    give(trunk, mat_bark())
    leaf = M('leaf', (0.12, 0.17, 0.08), noise_scale=8, noise_mix=0.65, dark=0.35, bump=0.8)
    rnd = random.Random(200 + v)
    for i, t in enumerate(tips):
        # 성기게: 일부 가지 끝만, 그림 밖으로 나가지 않게
        if rnd.random() < 0.35 or t[2] < 1.0 or abs(t[0]) > 0.8 or abs(t[1]) > 0.8:
            continue
        for k in range(2):
            p = (t[0] + rnd.uniform(-0.12, 0.12), t[1] + rnd.uniform(-0.12, 0.12), t[2] + rnd.uniform(-0.1, 0.1))
            o = blob(p, rnd.uniform(0.16, 0.26), scale=(1.3, 1.1, 0.55), sub=2, rough=0.45, seed=300 + v * 50 + i * 3 + k)
            dec = o.modifiers.new('Dec', 'DECIMATE')
            dec.ratio = 0.5
            give(o, leaf)


def dead_tree(v):
    obj, _ = skeleton(10 + v * 7, 0.15, 1.85 + (v % 2) * 0.2, 2, 0.9, lean=0.14, forks=2 + (v % 2))
    give(obj, mat_bark(0.95))


def rock(v):
    rnd = random.Random(40 + v)
    o = blob((0, 0, 0.14), 0.42, scale=(1.0 + v * 0.08, 0.75 + rnd.uniform(0, 0.2), 0.55 + (v % 2) * 0.15), sub=4, rough=0.3, seed=40 + v)
    displace(o, 0.05, 0.1, kind='VORONOI', seed=60 + v)
    dec = o.modifiers.new('Dec', 'DECIMATE')
    dec.ratio = 0.22
    o.rotation_euler = (0, 0, rnd.uniform(0, 6.28))
    give(o, M('rock', (0.22, 0.21, 0.2), noise_scale=5, noise_mix=0.5, dark=0.5, bump=0.5))


def stump():
    o = cyl((0, 0, 0.14), 0.26, 0.28, verts=16, r2=None)
    displace(o, 0.04, 0.12, seed=5)
    top = cyl((0, 0, 0.285), 0.245, 0.02, verts=16)
    give(o, mat_bark())
    give(top, M('ring', (0.36, 0.27, 0.17), noise_scale=30, noise_mix=0.6, dark=0.55, bump=0.4))
    obj, _ = skeleton(77, 0.07, 0.01, 0, 0.5)
    give(obj, mat_bark())


def cactus(v):
    rnd = random.Random(500 + v)
    green = M('cactus', (0.2, 0.25, 0.15), noise_scale=12, noise_mix=0.45, dark=0.5, bump=0.5)

    def column(p, r, h, rot=(0, 0, 0)):
        o = cyl(p, r, h, rot=rot, verts=14)
        # 세로 주름: 짝수 정점을 안쪽으로
        me = o.data
        for i, vv in enumerate(me.vertices):
            if i % 2 == 0:
                vv.co.x *= 0.82
                vv.co.y *= 0.82
        sub = o.modifiers.new('Sub', 'SUBSURF')
        sub.levels = 2
        smooth(o)
        give(o, green)
        return o

    H = 1.6 + v * 0.15
    column((0, 0, H / 2), 0.2, H)
    blob((0, 0, H), 0.2, sub=2, rough=0.02)
    bpy.context.object.data.materials.append(green)
    for side in ([1, -1] if v % 2 == 0 else [1]):
        z = rnd.uniform(0.6, 0.9) * H * 0.7
        arm_out = 0.38
        column((side * arm_out * 0.55, 0, z), 0.12, arm_out, rot=(0, math.pi / 2, 0))
        column((side * arm_out, 0, z + 0.32), 0.12, 0.64)
        blob((side * arm_out, 0, z + 0.64), 0.12, sub=2, rough=0.01)
        bpy.context.object.data.materials.append(green)


def pine(v):
    rnd = random.Random(600 + v)
    trunk = cyl((0, 0, 0.5), 0.1, 1.0, r2=0.05, verts=10)
    give(trunk, mat_bark())
    needles = snowy('pine', (0.07, 0.12, 0.08), amount=0.7)
    H = 2.6 + v * 0.15
    layers = 5
    for i in range(layers):
        t = i / (layers - 1)
        z = 0.45 + t * (H - 0.9)
        r = 0.75 * (1 - t * 0.8) + 0.1
        o = cyl((0, 0, z + 0.35), r, 0.85 - t * 0.2, r2=0.02, verts=12)
        o.rotation_euler = (rnd.uniform(-0.05, 0.05), rnd.uniform(-0.05, 0.05), rnd.uniform(0, 6.28))
        displace(o, 0.12, 0.2, seed=610 + v * 10 + i)
        give(o, needles)


def tomb():
    # 윗부분이 둥근 비석 + 십자가 새김 + 받침
    me = bpy.data.meshes.new('tombm')
    obj = bpy.data.objects.new('Tomb', me)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    pts = [(-0.3, 0), (0.3, 0)]
    for i in range(0, 13):
        a = i / 12 * math.pi
        pts.append((math.cos(a) * 0.3, 0.68 + math.sin(a) * 0.3))
    pts = [pts[0], pts[1]] + pts[2:]
    vs = [bm.verts.new((x, 0, z)) for x, z in [(-0.3, 0), (0.3, 0)] + [(math.cos(i / 12 * math.pi) * 0.3, 0.68 + math.sin(i / 12 * math.pi) * 0.3) for i in range(13)]]
    face = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    for e in ext['geom']:
        if isinstance(e, bmesh.types.BMVert):
            e.co.y += 0.14
    bm.to_mesh(me)
    bm.free()
    obj.location = (0, -0.07, 0.1)
    bev = obj.modifiers.new('Bevel', 'BEVEL')
    bev.width = 0.03
    bev.segments = 2
    stone = M('stone', (0.3, 0.29, 0.27), noise_scale=9, noise_mix=0.55, dark=0.45, bump=0.7)
    give(obj, stone)
    # 십자가 새김
    for sc, loc in (((0.05, 0.06, 0.34), (0, -0.075, 0.62)), ((0.22, 0.06, 0.05), (0, -0.075, 0.68))):
        cut = cube(loc, sc)
        mod = obj.modifiers.new('Bool', 'BOOLEAN')
        mod.operation = 'DIFFERENCE'
        mod.object = cut
        cut.hide_render = True
    obj.rotation_euler = (math.radians(3), math.radians(-4), math.radians(-8))
    base = cube((0, 0, 0.05), (0.75, 0.32, 0.1), bevel=0.03)
    displace(base, 0.02, 0.15, seed=2)
    give(base, M('moss', (0.17, 0.2, 0.14), noise_scale=7, noise_mix=0.6, dark=0.4, bump=0.7))


def spike():
    """지옥·균열: 뒤틀린 가시 무더기"""
    rnd = random.Random(70)
    mat = M('spike', (0.22, 0.17, 0.15), noise_scale=10, noise_mix=0.55, dark=0.4, bump=0.8)
    for i in range(5):
        a = i / 5 * math.pi * 2 + rnd.uniform(-0.3, 0.3)
        d = 0.0 if i == 0 else rnd.uniform(0.15, 0.3)
        h = 1.9 if i == 0 else rnd.uniform(1.0, 1.5)
        o = cyl((math.cos(a) * d, math.sin(a) * d, h / 2), 0.24 if i == 0 else 0.17, h, r2=0.005, verts=8)
        o.rotation_euler = (rnd.uniform(-0.35, 0.35) * (i > 0), rnd.uniform(-0.35, 0.35) * (i > 0), 0)
        bend = o.modifiers.new('Bend', 'SIMPLE_DEFORM')
        bend.deform_method = 'BEND'
        bend.angle = rnd.uniform(-0.6, 0.6)
        bend.deform_axis = 'X'
        sub = o.modifiers.new('Sub', 'SUBSURF')
        sub.levels = 1
        displace(o, 0.03, 0.1, seed=80 + i)
        smooth(o)
        give(o, mat)
    blob((0, 0, 0.05), 0.35, scale=(1, 1, 0.35), sub=3, rough=0.12, seed=88)
    give(bpy.context.object, mat)
    # 굵고 크게 (지옥·균열의 장애물)
    for o in bpy.context.scene.objects:
        if o.type == 'MESH' and o.name != 'ShadowCatcher' and o.dimensions.z > 0.3:
            o.location.x *= 1.5
            o.location.y *= 1.5
            o.scale = (o.scale.x * 1.6, o.scale.y * 1.6, o.scale.z * 1.15)


WOOD = (0.2, 0.14, 0.09)


def mat_wood(tone=1.0):
    return M('wood', (WOOD[0] * tone, WOOD[1] * tone, WOOD[2] * tone), noise_scale=20, noise_mix=0.55, dark=0.45, bump=0.5)


def tent(v):
    cloth = M('cloth', (0.3, 0.25, 0.19) if v == 0 else (0.26, 0.2, 0.17), noise_scale=6, noise_mix=0.5, dark=0.55, bump=0.3)
    L, Wd, H = 1.5, 1.3, 1.05
    me = bpy.data.meshes.new('tent')
    o = bpy.data.objects.new('Tent', me)
    bpy.context.collection.objects.link(o)
    bm = bmesh.new()
    a = [bm.verts.new(p) for p in [(-L / 2, -Wd / 2, 0), (L / 2, -Wd / 2, 0), (L / 2, Wd / 2, 0), (-L / 2, Wd / 2, 0), (-L / 2, 0, H), (L / 2, 0, H)]]
    bm.faces.new([a[0], a[1], a[5], a[4]])
    bm.faces.new([a[2], a[3], a[4], a[5]])
    bm.faces.new([a[3], a[0], a[4]])
    bm.faces.new([a[1], a[2], a[5]])
    bm.to_mesh(me)
    bm.free()
    sub = o.modifiers.new('Sub', 'SUBSURF')
    sub.levels = 3
    sub.subdivision_type = 'SIMPLE'
    displace(o, 0.05, 0.25, seed=90 + v)
    sol = o.modifiers.new('Sol', 'SOLIDIFY')
    sol.thickness = 0.02
    give(o, cloth)
    # 입구 어둠 (앞쪽 삼각형 안)
    door = cube((L / 2 + 0.005, 0, 0.3), (0.01, 0.4, 0.6))
    give(door, M('dark', (0.02, 0.015, 0.01), noise_mix=0))
    o.rotation_euler = (0, 0, math.radians(20 + v * 40))
    o.scale = (0.78, 0.78, 0.82)
    door.parent = o
    door.matrix_parent_inverse = o.matrix_world.inverted()


def fence(v):
    """0 = 월드 x 방향(마을 위·아래 줄), 1 = 월드 y 방향(좌우 줄). 한 칸 길이"""
    rnd = random.Random(900 + v)
    grp = []
    for i in range(5):
        x = -0.5 + (i + 0.5) / 5
        h = 0.52 + rnd.uniform(-0.05, 0.06)
        p = cyl((x, 0, h / 2), 0.055, h, verts=8)
        tip = cyl((x, 0, h + 0.06), 0.055, 0.12, r2=0.0, verts=8)
        give(p, mat_wood(0.9 if i % 2 else 1.1))
        give(tip, mat_wood(0.9 if i % 2 else 1.1))
        grp += [p, tip]
    rail = cube((0, 0.05, 0.3), (1.02, 0.04, 0.05))
    give(rail, mat_wood(0.7))
    grp.append(rail)
    if v == 1:
        for o in grp:
            x, y = o.location.x, o.location.y
            o.location.x, o.location.y = -y, -x  # 게임 y축 = Blender -Y
            o.rotation_euler.z += math.pi / 2


def crate():
    o = cube((0, 0, 0.22), (0.44, 0.44, 0.44), bevel=0.03)
    give(o, M('crate', (0.26, 0.18, 0.11), noise_scale=25, noise_mix=0.6, dark=0.45, bump=0.6))
    for z in (0.05, 0.39):
        b = cube((0, 0, z), (0.46, 0.46, 0.04))
        give(b, mat_wood(0.6))
    o.rotation_euler.z = math.radians(15)


def chest():
    body = cube((0, 0, 0.18), (0.62, 0.4, 0.36), bevel=0.02)
    give(body, mat_wood(1.1))
    lid = cyl((0, 0, 0.36), 0.2, 0.62, rot=(0, math.pi / 2, 0), verts=16)
    lid.scale = (1, 1, 1)
    give(lid, mat_wood(1.1))
    iron = M('iron', (0.2, 0.2, 0.22), noise_scale=12, noise_mix=0.4, dark=0.5, bump=0.3)
    for x in (-0.2, 0.2):
        b = cube((x, 0, 0.3), (0.05, 0.43, 0.62))
        give(b, iron)
    lock = cube((0, -0.205, 0.33), (0.08, 0.03, 0.1))
    give(lock, M('gold', (0.55, 0.4, 0.12), noise_mix=0.2, rough=0.4))
    for o in (body, lid):
        o.rotation_euler.z = math.radians(-10)


def treasure_chest(opened):
    """필드에 숨은 보물 상자 (금테 + 앞을 보는 자물쇠). 2배 크기로 찍어 게임에서 절반으로 (또렷하게)"""
    S = 2.0
    W_, D_, H_ = 0.74 * S, 0.46 * S, 0.34 * S
    wood = M('twood', (0.26, 0.12, 0.05), noise_scale=9, noise_mix=0.55, dark=0.4, bump=0.5)
    dark = M('tdark', (0.03, 0.02, 0.015), noise_mix=0.2)
    gold = M('tgold', (0.62, 0.42, 0.1), noise_scale=14, noise_mix=0.3, dark=0.5, rough=0.35)
    parts = []

    def add(o, m):
        give(o, m)
        parts.append(o)
        return o
    add(cube((0, 0, H_ / 2), (W_, D_, H_), bevel=0.03), wood)
    for z in (0.05 * S, H_ - 0.02 * S):
        add(cube((0, 0, z), (W_ + 0.04 * S, D_ + 0.04 * S, 0.055 * S), bevel=0.01), gold)
    for sx in (-1, 1):
        for sy in (-1, 1):
            add(cube((sx * W_ / 2, sy * D_ / 2, H_ / 2), (0.075 * S, 0.075 * S, H_), bevel=0.012), gold)
    # 뚜껑: 반원통 + 금띠 (뒤 모서리를 축으로 열림)
    lid = []
    r = D_ / 2
    top = cyl((0, 0, H_), r, W_, rot=(0, math.pi / 2, 0), verts=28)
    lid.append(add(top, wood))
    for x in (-W_ / 2 + 0.03 * S, 0, W_ / 2 - 0.03 * S):
        lid.append(add(cyl((x, 0, H_), r + 0.022 * S, 0.075 * S, rot=(0, math.pi / 2, 0), verts=28), gold))
    lock = add(cube((0, -D_ / 2 - 0.035 * S, H_ - 0.01 * S), (0.15 * S, 0.06 * S, 0.17 * S), bevel=0.02), gold)
    hole = add(cube((0, -D_ / 2 - 0.07 * S, H_ - 0.02 * S), (0.03 * S, 0.02 * S, 0.07 * S)), dark)
    if opened:
        for o in (lock, hole):
            o.location.z -= 0.08 * S
        # 뚜껑을 뒤로 젖힘
        piv = Vector((0, D_ / 2, H_))
        rot = Matrix.Translation(piv) @ Matrix.Rotation(math.radians(-100), 4, 'X') @ Matrix.Translation(-piv)
        bpy.context.view_layer.update()
        for o in lid:
            o.matrix_world = rot @ o.matrix_world
        add(cube((0, 0, H_ + 0.012 * S), (W_ - 0.1 * S, D_ - 0.1 * S, 0.02 * S)), dark)
        rnd = random.Random(5)
        coin = emission('tcoin', (1.0, 0.62, 0.12), 0.9)
        for i in range(26):
            x, y = rnd.uniform(-0.29, 0.29) * S, rnd.uniform(-0.15, 0.15) * S
            add(cyl((x, y, H_ + 0.03 * S + rnd.uniform(0, 0.05) * S), 0.05 * S, 0.014 * S, rot=(rnd.uniform(-0.6, 0.6), rnd.uniform(-0.6, 0.6), 0), verts=12), gold if i % 2 else coin)
    bpy.context.view_layer.update()
    turn = Matrix.Rotation(math.radians(24), 4, 'Z')
    for o in parts:
        o.matrix_world = turn @ o.matrix_world


def anvil():
    iron = M('anvil', (0.13, 0.13, 0.15), noise_scale=12, noise_mix=0.4, dark=0.5, bump=0.3, rough=0.45)
    stump_ = cyl((0, 0, 0.14), 0.22, 0.28, verts=14)
    give(stump_, mat_bark())
    waist = cube((0, 0, 0.36), (0.16, 0.12, 0.16))
    top = cube((0, 0, 0.48), (0.46, 0.17, 0.1), bevel=0.015)
    horn = cyl((0.33, 0, 0.48), 0.08, 0.24, rot=(0, math.pi / 2, 0), r2=0.0, verts=12)
    for o in (waist, top, horn):
        give(o, iron)


def campfire():
    rnd = random.Random(31)
    stone = M('fstone', (0.22, 0.21, 0.2), noise_scale=6, noise_mix=0.5, dark=0.5, bump=0.5)
    for i in range(9):
        a = i / 9 * math.pi * 2
        o = blob((math.cos(a) * 0.42, math.sin(a) * 0.42, 0.05), 0.09, scale=(1.2, 1, 0.8), sub=2, rough=0.04, seed=120 + i)
        give(o, stone)
    for i in range(4):
        a = i / 4 * math.pi + rnd.uniform(-0.2, 0.2)
        log = cyl((0, 0, 0.1), 0.05, 0.6, rot=(math.radians(70), 0, a), verts=8)
        give(log, M('char', (0.08, 0.05, 0.03), noise_mix=0.6, dark=0.3, bump=0.6))
    for i, (h, r, col, s) in enumerate([(0.55, 0.14, (1.0, 0.25, 0.04), 6), (0.4, 0.09, (1.0, 0.5, 0.1), 8), (0.24, 0.05, (1.0, 0.85, 0.45), 10)]):
        f = cyl((0, 0, 0.12 + h / 2), r, h, r2=0.0, verts=10)
        displace(f, 0.03, 0.1, seed=140 + i)
        give(f, emission('flame', col, s))
        f.visible_shadow = False


def gate_arch():
    """마을 ↔ 들판 입구 (유저 목록: 밋밋한 회색 아치): 이끼 낀 돌기둥, 등불, 들보와 매달린 방패, 활짝 열린 나무 문, 통나무 울타리.
    가운데가 넓게 뚫려서 뒤에 선 캐릭터가 보인다. 앞 = -Y 로 만들고 마지막에 45도 돌림"""
    rnd = random.Random(21)
    before = set(bpy.context.scene.objects)
    stone = M('ggstone', (0.25, 0.235, 0.215), noise_scale=7, noise_mix=0.6, dark=0.4, bump=0.9)
    dark = M('ggdark', (0.16, 0.15, 0.145), noise_scale=9, noise_mix=0.5, dark=0.45, bump=0.7)
    moss = M('ggmoss', (0.09, 0.13, 0.045), noise_scale=12, noise_mix=0.6, dark=0.5, bump=1.0)
    iron = M('ggiron', (0.1, 0.095, 0.1), noise_scale=14, noise_mix=0.4, dark=0.5, bump=0.4, rough=0.5)
    wood, wood2 = mat_wood(0.95), M('gwood2', (WOOD[0] * 0.65, WOOD[1] * 0.62, WOOD[2] * 0.6), noise_scale=18, noise_mix=0.55, dark=0.45, bump=0.6)
    fire = emission('ggfire', (1.0, 0.45, 0.1), 11)
    X = 1.28
    # 바닥 디딤돌
    for k in range(9):
        t = cube((-1.0 + (k % 5) * 0.5 + (0.25 if k > 4 else 0), -0.28 if k > 4 else 0.2, 0.02), (0.44, 0.4, 0.07), rot=(0, 0, rnd.uniform(-0.15, 0.15)), bevel=0.05)
        displace(t, 0.03, 0.2, seed=400 + k)
        give(t, stone if k % 3 else dark)
    for sd in (-1, 1):
        # 기둥: 어긋나게 쌓은 돌
        z = 0.0
        for k in range(5):
            h = 0.4
            w = 0.62 - k * 0.03
            b = cube((sd * X + rnd.uniform(-0.03, 0.03), rnd.uniform(-0.02, 0.02), z + h / 2), (w, w, h * 0.96), rot=(0, 0, rnd.uniform(-0.09, 0.09)), bevel=0.05)
            displace(b, 0.05, 0.2, seed=410 + k + (sd > 0) * 10)
            give(b, dark if k % 2 else stone)
            z += h
        cap = cube((sd * X, 0, z + 0.07), (0.72, 0.72, 0.16), bevel=0.05)
        displace(cap, 0.03, 0.2, seed=430 + sd)
        give(cap, stone)
        for k in range(5):
            m = blob((sd * X + rnd.uniform(-0.3, 0.3), -0.3 + rnd.uniform(-0.04, 0.05), rnd.choice((0.1, 0.3, 1.5, 2.1))), rnd.uniform(0.08, 0.14), scale=(1.3, 0.5, 0.7), sub=2, rough=0.08, seed=440 + k)
            give(m, moss)
        # 기둥 위 화로
        bowl = cyl((sd * X, 0, z + 0.27), 0.15, 0.2, r2=0.25, verts=12)
        give(bowl, iron)
        for k, (h, r, c, st) in enumerate([(0.52, 0.17, (1.0, 0.22, 0.03), 6), (0.36, 0.11, (1.0, 0.5, 0.1), 9), (0.22, 0.06, (1.0, 0.85, 0.45), 11)]):
            f = cyl((sd * X, -0.02 * k, z + 0.36 + h / 2), r, h, r2=0.0, verts=10)
            displace(f, 0.05, 0.13, seed=450 + k)
            give(f, emission(f'ggf{k}', c, st))
            f.visible_shadow = False
        bpy.ops.object.light_add(type='POINT', location=(sd * X * 0.8, -0.7, z + 0.55))
        l = bpy.context.object
        l.data.color = (1.0, 0.45, 0.15)
        l.data.energy = 55
        l.data.use_shadow = False  # 바닥 그림자 판에 밝은 동그라미가 찍히지 않게
        # 활짝 열린 나무 문짝 (앞으로 젖혀짐)
        ang = sd * math.radians(-62)
        hx, hy = sd * (X - 0.3), -0.18
        dx, dy = -sd * math.cos(ang), -abs(math.sin(ang))
        for k in range(4):
            c = 0.12 + k * 0.2
            pl = cube((hx + dx * c, hy + dy * c, 0.78 + rnd.uniform(-0.03, 0.03)), (0.185, 0.07, 1.44), rot=(0, 0, math.atan2(dy, dx)), bevel=0.015)
            displace(pl, 0.02, 0.1, seed=460 + k)
            give(pl, wood if k % 2 else wood2)
        for zz in (0.4, 1.18):
            bd = cube((hx + dx * 0.42 , hy + dy * 0.42 , zz), (0.82, 0.1, 0.08), rot=(0, 0, math.atan2(dy, dx)))
            give(bd, iron)
        # 바깥 통나무 울타리
        for k in range(4):
            xx = sd * (X + 0.48 + k * 0.22)
            hh = 1.25 - k * 0.12 + rnd.uniform(-0.05, 0.05)
            lg = cyl((xx, 0.02, hh / 2), 0.11, hh, verts=10)
            displace(lg, 0.02, 0.1, seed=470 + k)
            give(lg, wood2 if k % 2 else wood)
            tp = cyl((xx, 0.02, hh + 0.11), 0.115, 0.24, r2=0.004, verts=10)
            give(tp, wood)
        rp = cube((sd * (X + 0.8), -0.1, 0.72), (0.9, 0.06, 0.09), rot=(0, sd * 0.1, 0))
        give(rp, wood2)
    # 들보 + 매달린 방패
    beam = cube((0, 0, 2.26), (3.5, 0.26, 0.24), rot=(0, 0.015, 0), bevel=0.03)
    displace(beam, 0.03, 0.2, seed=480)
    give(beam, wood2)
    beam2 = cube((0, 0, 2.5), (2.9, 0.18, 0.14), rot=(0, -0.02, 0), bevel=0.02)
    give(beam2, wood)
    for sx in (-0.2, 0.2):
        ch = cyl((sx, -0.14, 2.06), 0.018, 0.3, verts=6)
        give(ch, iron)
    sh = cube((0, -0.15, 1.82), (0.56, 0.07, 0.36), bevel=0.04)
    give(sh, wood)
    tipb = cyl((0, -0.15, 1.6), 0.31, 0.07, rot=(math.pi / 2, 0, 0), verts=24)
    tipb.scale = (0.9, 0.75, 1)
    give(tipb, wood)
    gold = M('gggold', (0.5, 0.33, 0.1), noise_mix=0.3, rough=0.4)
    give(cube((0, -0.2, 1.74), (0.07, 0.03, 0.5)), gold)
    give(cube((0, -0.2, 1.82), (0.34, 0.03, 0.07)), gold)
    for k in range(6):
        hg = cyl((rnd.uniform(-1.2, 1.2), -0.12, 2.08 - rnd.uniform(0, 0.08)), 0.03, 0.3, r2=0.003, rot=(math.pi, 0, 0), verts=6)
        give(hg, moss)
    # 통째로 45도
    for o in set(bpy.context.scene.objects) - before:
        o.matrix_world = Matrix.Rotation(math.radians(45), 4, 'Z') @ o.matrix_world


def swirl(name, inner, mid, strength):
    """소용돌이치는 붉은 포탈 빛 (가운데가 밝고 가장자리는 검붉음)"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n)
    co = nt.nodes.new('ShaderNodeTexCoord')
    # 중심에서 멀수록 더 돌아간 무늬
    wave = nt.nodes.new('ShaderNodeTexWave')
    wave.wave_type = 'RINGS'
    wave.rings_direction = 'Y'
    wave.inputs['Scale'].default_value = 0.7
    wave.inputs['Distortion'].default_value = 4.0
    wave.inputs['Detail'].default_value = 3.0
    wave.inputs['Detail Scale'].default_value = 1.3
    nt.links.new(co.outputs['Object'], wave.inputs['Vector'])
    ln = nt.nodes.new('ShaderNodeVectorMath')
    ln.operation = 'LENGTH'
    nt.links.new(co.outputs['Object'], ln.inputs[0])
    fall = nt.nodes.new('ShaderNodeMapRange')
    fall.inputs['From Min'].default_value = 0.0
    fall.inputs['From Max'].default_value = 1.7
    fall.inputs['To Min'].default_value = 0.62
    fall.inputs['To Max'].default_value = 0.0
    nt.links.new(ln.outputs['Value'], fall.inputs['Value'])
    mul = nt.nodes.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY_ADD'
    nt.links.new(wave.outputs['Fac'], mul.inputs[0])
    mul.inputs[1].default_value = 0.6
    nt.links.new(fall.outputs['Result'], mul.inputs[2])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.elements[0].position = 0.2
    cr.elements[0].color = (0.03, 0.0, 0.0, 1)
    cr.elements[1].position = 1.25 / 1.45
    cr.elements[1].color = (*inner, 1)
    e2 = cr.elements.new(0.55)
    e2.color = (*mid, 1)
    nt.links.new(mul.outputs[0], ramp.inputs['Fac'])
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = strength
    nt.links.new(ramp.outputs['Color'], em.inputs['Color'])
    nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def tusk(pts, r0, mat):
    """휘어진 뿔: 점을 따라 가늘어지는 막대"""
    cu = bpy.data.curves.new('tusk', 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = r0
    cu.bevel_resolution = 5
    cu.resolution_u = 10
    sp = cu.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        sp.points[i].co = (*p, 1)
        sp.points[i].radius = 1 - 0.93 * i / (len(pts) - 1)
    sp.use_endpoint_u = True
    sp.order_u = 3
    o = bpy.data.objects.new('Tusk', cu)
    bpy.context.collection.objects.link(o)
    cu.materials.append(mat)
    return o


def demon_skull(at, size, black, eye, horn):
    """무서운 악마 해골 (유저: 예전 것은 너무 귀여움): 치켜뜬 깊은 눈구멍, 튀어나온 눈썹뼈·광대, 길쭉한 턱, 긴 송곳니. 얼굴 = -Y"""
    bone = M('dsbone', (0.4, 0.33, 0.235), noise_scale=9, noise_mix=0.6, dark=0.35, bump=0.6)
    made = set(bpy.context.scene.objects)
    slant = math.radians(27)
    P = [
        blob((0, 0.12, 0.2), 0.42, scale=(0.8, 0.95, 0.66), sub=3, rough=0.0),
        cyl((0, -0.17, -0.27), 0.15, 0.6, r2=0.27, verts=10),
    ]
    for s in (-1, 1):
        P.append(cube((s * 0.2, -0.3, 0.14), (0.4, 0.2, 0.12), rot=(0, -s * slant, 0)))
        P.append(blob((s * 0.3, -0.2, -0.13), 0.15, scale=(1.0, 1.1, 0.55), sub=2, rough=0.0))
        P.append(cube((s * 0.23, 0.02, -0.5), (0.09, 0.2, 0.5), rot=(0, s * 0.12, 0)))
    P.append(cube((0, -0.2, -0.86), (0.34, 0.26, 0.13)))
    P.append(cyl((0, -0.27, -0.97), 0.12, 0.2, rot=(math.pi, 0, 0), r2=0.03, verts=8))
    bpy.ops.object.select_all(action='DESELECT')
    for o in P:
        o.select_set(True)
    bpy.context.view_layer.objects.active = P[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    head = bpy.context.object
    rm = head.modifiers.new('Remesh', 'REMESH')
    rm.mode = 'VOXEL'
    rm.voxel_size = 0.028
    sm = head.modifiers.new('Smooth', 'SMOOTH')
    sm.factor = 0.5
    sm.iterations = 2
    displace(head, 0.03, 0.12, seed=350)
    give(head, bone)
    # 벌린 입 속
    give(cube((0, -0.12, -0.68), (0.34, 0.26, 0.26)), black)
    for s in (-1, 1):
        sock = blob((s * 0.175, -0.385, -0.0), 0.135, scale=(1.2, 0.5, 0.72), sub=3, rough=0.0)
        sock.rotation_euler = (0, -s * slant, 0)
        give(sock, black)
        e = blob((s * 0.15, -0.455, -0.012), 0.042, scale=(1.5, 0.6, 0.7), sub=2, rough=0.0)
        e.rotation_euler = (0, -s * slant, 0)
        give(e, eye)
        # 콧구멍 (뒤집힌 V), 패인 볼
        give(cube((s * 0.045, -0.41, -0.24), (0.05, 0.08, 0.17), rot=(0, s * 0.35, 0)), black)
        give(blob((s * 0.235, -0.26, -0.33), 0.085, scale=(0.6, 0.8, 1.3), sub=2, rough=0.0), black)
        # 뿔
        tusk([(s * 0.26, 0.0, 0.36), (s * 0.62, -0.02, 0.5), (s * 0.84, -0.08, 0.86), (s * 0.66, -0.14, 1.2)], 0.12, horn)
    fang = M('dsfang', (0.62, 0.55, 0.42), noise_mix=0.3, dark=0.5, bump=0.2)
    for k, ln in enumerate((0.2, 0.34, 0.15, 0.13, 0.13, 0.15, 0.34, 0.2)):
        x = -0.175 + k * 0.05
        give(cyl((x, -0.31 + abs(x) * 0.4, -0.55 - ln / 2), 0.03, ln, rot=(math.pi, 0, 0), r2=0.002, verts=6), fang)
    for k, ln in enumerate((0.24, 0.1, 0.1, 0.1, 0.24)):
        x = -0.13 + k * 0.065
        give(cyl((x, -0.33 + abs(x) * 0.3, -0.81 + ln / 2), 0.03, ln, r2=0.002, verts=6), fang)
    # 위에서 내려다보는 카메라라 얼굴을 살짝 들어 이마가 덜 보이게
    T = mathutils.Matrix.Translation(at) @ mathutils.Matrix.Rotation(math.radians(-20), 4, 'X') @ mathutils.Matrix.Scale(size, 4)
    bpy.context.view_layer.update()
    for o in set(bpy.context.scene.objects) - made:
        o.matrix_basis = T @ o.matrix_basis


def act_gate(opened):
    """다음 장으로 가는 지옥문 (유저: 그 문 너무 초라함). opened = 붉은 소용돌이 포탈, 닫힘 = 쇠창살 + 쇠사슬.
    앞 = -Y 로 만들고 마지막에 통째로 45도 돌려 화면을 보게 한다"""
    rnd = random.Random(7)
    before = set(bpy.context.scene.objects)
    stone = M('agstone', (0.2, 0.185, 0.18), noise_scale=7, noise_mix=0.6, dark=0.4, bump=0.9)
    dark = M('agdark', (0.12, 0.11, 0.115), noise_scale=9, noise_mix=0.5, dark=0.45, bump=0.7)
    bone = M('agbone', (0.52, 0.46, 0.36), noise_scale=9, noise_mix=0.45, dark=0.5, bump=0.4)
    iron = M('agiron', (0.1, 0.095, 0.1), noise_scale=14, noise_mix=0.4, dark=0.5, bump=0.4, rough=0.5)
    black = M('agblack', (0.012, 0.009, 0.01), noise_mix=0.1, bump=0.0)
    glow = emission('agrune', (1.0, 0.12, 0.03) if opened else (0.35, 0.03, 0.015), 5.0 if opened else 0.8)
    # 계단
    for i, (w, d) in enumerate([(4.3, 2.0), (3.7, 1.5)]):
        st = cube((0, 0, 0.09 + i * 0.18), (w, d, 0.18), bevel=0.04)
        displace(st, 0.03, 0.25, seed=300 + i)
        give(st, stone)
    # 기둥: 어긋나게 쌓은 돌덩이, 위로 갈수록 가늘게
    for s in (-1, 1):
        z = 0.36
        for k in range(6):
            h = 0.52
            w = 0.78 - k * 0.045
            b = cube((s * 1.38 + rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03), z + h / 2), (w, w, h * 0.97), rot=(0, 0, rnd.uniform(-0.08, 0.08)), bevel=0.05)
            displace(b, 0.05, 0.22, seed=310 + k + (s > 0) * 10)
            give(b, stone if k % 2 else dark)
            z += h
        # 기둥 앞 빛나는 룬
        for k in range(4):
            zz = 0.85 + k * 0.62
            for dx, dz, rot in ((0, 0, 0.0), (0.07, 0.07, 0.7), (-0.06, -0.08, -0.8)):
                r = cube((s * 1.38 + dx, -0.41 + k * 0.03, zz + dz), (0.035, 0.03, 0.2), rot=(0, rot + k * 0.4, 0))
                give(r, glow)
        # 기둥 바깥 가시
        for k in range(4):
            sp = cyl((s * 1.85, -0.05, 1.0 + k * 0.62), 0.09, 0.5, rot=(0, s * math.radians(62), 0), r2=0.004, verts=8)
            give(sp, iron)
        # 기둥 위로 솟는 큰 뿔
        tusk([(s * 1.4, 0, 3.3), (s * 1.95, 0, 3.7), (s * 2.15, -0.02, 4.4), (s * 1.75, -0.05, 5.0), (s * 1.15, -0.08, 5.25)], 0.25, bone)
    # 위 가로돌 + 이빨
    top = cube((0, 0, 3.52), (3.5, 0.85, 0.5), bevel=0.06)
    displace(top, 0.06, 0.3, seed=340)
    give(top, dark)
    for k in range(9):
        x = -0.92 + k * 0.23
        t = cyl((x, -0.25, 3.1 - (0.07 if k % 2 else 0)), 0.075, 0.42 if k % 2 else 0.3, rot=(math.pi, 0, 0), r2=0.004, verts=8)
        give(t, bone)
    # 가운데 뿔 달린 악마 해골
    eye = emission('ageye', (1.0, 0.22, 0.03) if opened else (0.6, 0.04, 0.01), 12.0 if opened else 1.6)
    demon_skull((0, -0.55, 3.86), 1.28, black, eye, dark)
    # 문 안
    back = cube((0, 0.12, 1.85), (2.1, 0.04, 3.0))
    if opened:
        give(back, swirl('agswirl', (1.0, 0.3, 0.05), (0.5, 0.02, 0.01), 1.7))
        back.scale = (1, 1, 1)
        me = back.data
        for v in me.vertices:  # 무늬가 찌그러지지 않게 크기를 꼭짓점에 직접
            v.co.x *= 2.1
            v.co.y *= 0.04
            v.co.z *= 3.0
        for s in (-1, 1):
            bpy.ops.object.light_add(type='POINT', location=(s * 0.4, -0.9, 1.5))
            l = bpy.context.object
            l.data.color = (1.0, 0.2, 0.06)
            l.data.energy = 90
            l.data.shadow_soft_size = 0.5
        bpy.ops.object.light_add(type='POINT', location=(0, -1.6, 3.0))
        l = bpy.context.object
        l.data.color = (1.0, 0.28, 0.1)
        l.data.energy = 35
    else:
        give(back, black)
        for k in range(6):
            give(cyl((-0.85 + k * 0.34, -0.1, 1.85), 0.055, 3.0, verts=8), iron)
        for z in (1.0, 2.5):
            give(cube((0, -0.12, z), (2.1, 0.07, 0.12), bevel=0.01), iron)
        # 엇갈린 쇠사슬 + 자물쇠
        for s in (-1, 1):
            for k in range(15):
                u = k / 14
                x = s * (-0.98 + 1.96 * u)
                z = 0.75 + 2.2 * u - 0.12 * math.sin(u * math.pi)
                bpy.ops.mesh.primitive_torus_add(major_radius=0.095, minor_radius=0.028, major_segments=12, minor_segments=6, location=(x, -0.27, z), rotation=(math.pi / 2 if k % 2 else 0.4, s * -0.85, 0))
                give(bpy.context.object, iron)
        give(cube((0, -0.36, 1.78), (0.36, 0.14, 0.4), bevel=0.03), M('aglock', (0.24, 0.17, 0.09), noise_mix=0.4, rough=0.5, bump=0.3))
        give(cube((0, -0.44, 1.76), (0.05, 0.02, 0.15)), black)
    root = bpy.data.objects.new('GateRoot', None)
    bpy.context.collection.objects.link(root)
    for o in set(bpy.context.scene.objects) - before:
        if o is not root:
            o.parent = root
    root.rotation_euler = (0, 0, math.radians(45))
    bpy.context.view_layer.update()


def torch():
    pole = cyl((0, 0, 0.55), 0.04, 1.1, verts=8)
    give(pole, mat_wood())
    bowl = cyl((0, 0, 1.12), 0.09, 0.08, r2=0.05, verts=10)
    give(bowl, M('iron2', (0.15, 0.15, 0.17), noise_mix=0.3))
    for i, (h, r, col, s) in enumerate([(0.3, 0.07, (1.0, 0.3, 0.05), 7), (0.18, 0.04, (1.0, 0.75, 0.3), 10)]):
        f = cyl((0, 0, 1.16 + h / 2), r, h, r2=0.0, verts=8)
        give(f, emission('tflame', col, s))
        f.visible_shadow = False


def altar():
    """보스 제단: 계단 위 검은 돌 제단, 피 그릇과 해골, 희미하게 붉게 빛나는 룬"""
    stone = M('astone', (0.17, 0.16, 0.16), noise_scale=8, noise_mix=0.55, dark=0.45, bump=0.8)
    for i, (w, h) in enumerate([(2.2, 0.16), (1.75, 0.16), (1.35, 0.16)]):
        st = cube((0, 0, 0.08 + i * 0.16), (w, w, h), bevel=0.03)
        displace(st, 0.02, 0.2, seed=180 + i)
        give(st, stone)
    slab = cube((0, 0, 0.75), (1.1, 0.7, 0.42), bevel=0.04)
    displace(slab, 0.025, 0.15, seed=185)
    give(slab, stone)
    rune = emission('rune', (0.9, 0.08, 0.03), 1.4)
    for k in range(5):
        r = cube((-0.36 + k * 0.18, -0.352, 0.72 + (k % 2) * 0.05), (0.025, 0.01, 0.12), rot=(0, (k - 2) * 0.35, 0))
        give(r, rune)
    bowl = cyl((0.18, 0, 1.0), 0.2, 0.08, r2=0.14, verts=16)
    give(bowl, M('bronze', (0.3, 0.2, 0.1), noise_mix=0.3, rough=0.5))
    blood = cyl((0.18, 0, 1.045), 0.17, 0.01, verts=16)
    give(blood, M('blood', (0.25, 0.02, 0.02), noise_mix=0.3, rough=0.2))
    sk = blob((-0.28, 0.05, 1.05), 0.13, scale=(1, 0.9, 1.05), sub=2, rough=0.02)
    give(sk, M('skull', (0.55, 0.52, 0.45), noise_mix=0.4, dark=0.6, bump=0.3))
    for x, y in ((-0.7, -0.7), (0.7, -0.7), (-0.7, 0.7), (0.7, 0.7)):
        cd = cyl((x, y, 0.42), 0.05, 0.22, verts=8)
        give(cd, M('wax', (0.5, 0.45, 0.35), noise_mix=0.2))
        fl = cyl((x, y, 0.58), 0.03, 0.1, r2=0.0, verts=6)
        give(fl, emission('cflame', (1.0, 0.5, 0.15), 8))
        fl.visible_shadow = False
    # 그림 틀에 맞게 줄이기
    for o in bpy.context.scene.objects:
        if o.type == 'MESH' and o.name != 'ShadowCatcher':
            o.location = o.location * 0.76
            o.scale = o.scale * 0.76


def waypoint():
    """웨이포인트: 바닥에 박힌 둥근 돌 단상, 푸르게 빛나는 룬 고리"""
    stone = M('wstone', (0.2, 0.2, 0.21), noise_scale=8, noise_mix=0.55, dark=0.45, bump=0.6)
    base = cyl((0, 0, 0.04), 1.0, 0.08, verts=40)
    bev = base.modifiers.new('Bevel', 'BEVEL')
    bev.width = 0.03
    give(base, stone)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.72, minor_radius=0.045, major_segments=48, minor_segments=6, location=(0, 0, 0.085))
    give(bpy.context.object, emission('wrune', (0.3, 0.55, 1.0), 2.2))
    for k in range(8):
        a = k / 8 * math.pi * 2
        g = cube((math.cos(a) * 0.86, math.sin(a) * 0.86, 0.09), (0.12, 0.05, 0.02), rot=(0, 0, a + math.pi / 2))
        give(g, emission('wrune2', (0.3, 0.5, 1.0), 1.6))
    core = cyl((0, 0, 0.085), 0.3, 0.01, verts=24)
    give(core, emission('wcore', (0.2, 0.35, 0.8), 0.7))


# 키: (만들기, 가로, 세로, 발 위치 = 게임 originY, 그림자 받는 바닥 크기)
JOBS = {}
for v in range(4):
    JOBS[f'tree_{v}'] = (lambda v=v: tree(v), 110, 170, 0.95)
    JOBS[f'deadtree_{v}'] = (lambda v=v: dead_tree(v), 100, 150, 0.95)
    JOBS[f'rock_{v}'] = (lambda v=v: rock(v), 60, 40, 0.7)
    JOBS[f'cactus_{v}'] = (lambda v=v: cactus(v), 70, 110, 0.95)
    JOBS[f'pine_{v}'] = (lambda v=v: pine(v), 90, 160, 0.95)
JOBS['stump'] = (stump, 40, 34, 0.8)
JOBS['tomb'] = (tomb, 50, 60, 0.92)
JOBS['spike'] = (spike, 60, 90, 0.92)
for v in range(2):
    JOBS[f'tent_{v}'] = (lambda v=v: tent(v), 110, 90, 0.85)
    JOBS[f'fence_{v}'] = (lambda v=v: fence(v), 50, 40, 0.9)
JOBS['crate'] = (crate, 40, 40, 0.85)
JOBS['chest'] = (chest, 54, 44, 0.8)
JOBS['treasure_closed'] = (lambda: treasure_chest(False), 124, 108, 0.76)
JOBS['treasure_open'] = (lambda: treasure_chest(True), 124, 124, 0.79)
JOBS['anvil'] = (anvil, 60, 44, 0.8)
JOBS['campfire'] = (campfire, 70, 60, 0.75)
JOBS['gate_arch'] = (gate_arch, 246, 176, 0.84)
JOBS['act_gate_open'] = (lambda: act_gate(True), 250, 300, 0.86)
JOBS['act_gate_closed'] = (lambda: act_gate(False), 250, 300, 0.86)
JOBS['torch'] = (torch, 20, 70, 0.95)
JOBS['altar'] = (altar, 130, 100, 0.8)
JOBS['waypoint'] = (waypoint, 110, 60, 0.5)

HIRES = {'gate_arch'}  # 2배로 찍어 게임에서 0.5배로 보여 주는 것
for key, (build, w, h, origin_y) in (JOBS.items() if __name__ == '__main__' else ()):  # 다른 스크립트가 도우미만 빌려 쓸 때는 찍지 않음
    if ONLY and key not in ONLY:
        continue
    style.reset()
    style.setup_render(2.0, samples=64, outline=True)
    style.add_lights()
    style.add_shadow_catcher(8)
    build()
    style.add_camera(w, h, h * (1 - origin_y))
    style.render_to(os.path.join(OUT, f'{key}.png'), final_scale=1.0 if key in HIRES else 0.5)
if __name__ == '__main__':
    print('DONE', len(JOBS))
