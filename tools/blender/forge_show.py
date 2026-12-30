# 강화 연출용 그림: 큰 모루와 대장장이 망치 (src/ui/forgeShow.ts 가 씀).
# 한 물건을 두 장으로 찍는다: *_base = 어두운 대장간의 찬 빛, *_glow = 달아오른 쇠에서 나온 빛만 (흑백, 게임에서 색을 입혀 더함).
#
# blender --background --factory-startup --python tools/blender/forge_show.py -- <출력폴더> [배율 0.5=확인용] [anvil,hammer]

import math
import os
import sys

import bpy

_a = sys.argv[sys.argv.index('--') + 1:]
OUT = _a[0]
SCALE = float(_a[1]) if len(_a) > 1 else 0.5
ONLY = _a[2].split(',') if len(_a) > 2 else ['anvil', 'hammer']
os.makedirs(OUT, exist_ok=True)
PX = 186  # 1단위 = 몇 px (배율 1)


def iron(name, base, rough, wear=0.5, dent=0.35, scale=5.0):
    """두드려 만든 쇠: 얼룩진 거칠기, 자잘한 자국, 닳아서 밝은 모서리"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    l = m.node_tree.links
    p = n['Principled BSDF']
    p.inputs['Metallic'].default_value = 0.85
    tc = n.new('ShaderNodeTexCoord')
    big = n.new('ShaderNodeTexNoise')
    big.inputs['Scale'].default_value = scale
    big.inputs['Detail'].default_value = 8
    big.inputs['Roughness'].default_value = 0.65
    l.new(tc.outputs['Object'], big.inputs['Vector'])
    fine = n.new('ShaderNodeTexNoise')
    fine.inputs['Scale'].default_value = scale * 9
    fine.inputs['Detail'].default_value = 5
    l.new(tc.outputs['Object'], fine.inputs['Vector'])
    geo = n.new('ShaderNodeNewGeometry')
    edge = n.new('ShaderNodeValToRGB')
    edge.color_ramp.elements[0].position = 0.52
    edge.color_ramp.elements[1].position = 0.6
    l.new(geo.outputs['Pointiness'], edge.inputs['Fac'])
    mul = n.new('ShaderNodeMath')
    mul.operation = 'MULTIPLY'
    l.new(edge.outputs['Color'], mul.inputs[0])
    l.new(fine.outputs['Fac'], mul.inputs[1])
    tone = n.new('ShaderNodeValToRGB')
    tone.color_ramp.elements[0].position = 0.3
    tone.color_ramp.elements[1].position = 0.75
    tone.color_ramp.elements[0].color = (*[c * 0.45 for c in base], 1)
    tone.color_ramp.elements[1].color = (*[min(1, c * 1.35) for c in base], 1)
    l.new(big.outputs['Fac'], tone.inputs['Fac'])
    mix = n.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    worn = n.new('ShaderNodeMath')
    worn.operation = 'MULTIPLY'
    worn.inputs[1].default_value = wear * 1.8
    worn.use_clamp = True
    l.new(mul.outputs[0], worn.inputs[0])
    l.new(worn.outputs[0], mix.inputs['Factor'])
    l.new(tone.outputs['Color'], mix.inputs['A'])
    mix.inputs['B'].default_value = (0.42, 0.41, 0.4, 1)
    l.new(mix.outputs['Result'], p.inputs['Base Color'])
    r = n.new('ShaderNodeMapRange')
    r.inputs['To Min'].default_value = rough - 0.13
    r.inputs['To Max'].default_value = rough + 0.2
    l.new(big.outputs['Fac'], r.inputs['Value'])
    l.new(r.outputs['Result'], p.inputs['Roughness'])
    b1 = n.new('ShaderNodeBump')
    b1.inputs['Strength'].default_value = dent
    b1.inputs['Distance'].default_value = 0.05
    l.new(big.outputs['Fac'], b1.inputs['Height'])
    b2 = n.new('ShaderNodeBump')
    b2.inputs['Strength'].default_value = dent * 0.6
    b2.inputs['Distance'].default_value = 0.012
    l.new(fine.outputs['Fac'], b2.inputs['Height'])
    l.new(b1.outputs['Normal'], b2.inputs['Normal'])
    l.new(b2.outputs['Normal'], p.inputs['Normal'])
    return m


def plain(name, col, rough=0.8, scale=(4, 4, 4), dent=0.4, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n = m.node_tree.nodes
    l = m.node_tree.links
    p = n['Principled BSDF']
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    tc = n.new('ShaderNodeTexCoord')
    mp = n.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = scale
    l.new(tc.outputs['Object'], mp.inputs['Vector'])
    t = n.new('ShaderNodeTexNoise')
    t.inputs['Scale'].default_value = 1
    t.inputs['Detail'].default_value = 9
    l.new(mp.outputs['Vector'], t.inputs['Vector'])
    c = n.new('ShaderNodeValToRGB')
    c.color_ramp.elements[0].position = 0.32
    c.color_ramp.elements[1].position = 0.7
    c.color_ramp.elements[0].color = (*[v * 0.35 for v in col], 1)
    c.color_ramp.elements[1].color = (*col, 1)
    l.new(t.outputs['Fac'], c.inputs['Fac'])
    l.new(c.outputs['Color'], p.inputs['Base Color'])
    b = n.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = dent
    b.inputs['Distance'].default_value = 0.03
    l.new(t.outputs['Fac'], b.inputs['Height'])
    l.new(b.outputs['Normal'], p.inputs['Normal'])
    return m


def box(loc, size, taper=1.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if taper != 1.0:
        for v in o.data.vertices:
            if v.co.z > 0:
                v.co.x *= taper
                v.co.y *= taper
    return o


def loft(levels, cx=0.0):
    """높이마다 (z, 반너비, 반깊이) 를 이어 붙인 덩어리 (잘록한 허리)"""
    vs, fs = [], []
    for z, hx, hy in levels:
        vs += [(cx - hx, -hy, z), (cx + hx, -hy, z), (cx + hx, hy, z), (cx - hx, hy, z)]
    for i in range(len(levels) - 1):
        a = i * 4
        for k in range(4):
            fs.append((a + k, a + (k + 1) % 4, a + 4 + (k + 1) % 4, a + 4 + k))
    fs += [(3, 2, 1, 0), tuple(len(vs) - 4 + k for k in range(4))]
    m = bpy.data.meshes.new('loft')
    m.from_pydata(vs, [], fs)
    o = bpy.data.objects.new('loft', m)
    bpy.context.collection.objects.link(o)
    return o


def fuse(objs, voxel=0.022, smooth=6, dent=0.018, mat=None):
    """한 덩어리로 붙이고 모서리를 무디게, 겉을 살짝 울퉁불퉁하게"""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    m = o.modifiers.new('r', 'REMESH')
    m.mode = 'VOXEL'
    m.voxel_size = voxel
    s = o.modifiers.new('s', 'SMOOTH')
    s.factor = 0.5
    s.iterations = smooth
    if dent:
        t = bpy.data.textures.new('dent', 'CLOUDS')
        t.noise_scale = 0.35
        t.noise_depth = 3
        d = o.modifiers.new('d', 'DISPLACE')
        d.texture = t
        d.texture_coords = 'GLOBAL'
        d.strength = dent * 2
        d.mid_level = 0.5
    for x in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=x.name)
    bpy.ops.object.shade_smooth()
    o.data.materials.clear()
    if mat:
        o.data.materials.append(mat)
    return o


def cut(o, loc, size):
    c = box(loc, size)
    b = o.modifiers.new('b', 'BOOLEAN')
    b.operation = 'DIFFERENCE'
    b.object = c
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier='b')
    bpy.data.objects.remove(c)


def anvil():
    # 윗면 가운데 = 원점 (z 0)
    H = 0.5
    top = box((0.12, 0, -H / 2), (3.3, 1.72, H))
    step = box((-1.62, 0, -H / 2 - 0.05), (0.42, 1.4, H - 0.1))
    bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=0.52, radius2=0.03, depth=1.5, location=(-2.5, 0, -0.42), rotation=(0, -math.pi / 2 + 0.12, 0))
    horn = bpy.context.object
    horn.scale = (1, 1.15, 1)
    waist = loft([(-2.08, 1.62, 0.98), (-1.82, 1.6, 0.96), (-1.62, 1.22, 0.74), (-1.36, 0.92, 0.56), (-1.08, 0.82, 0.5), (-0.84, 0.9, 0.55), (-0.62, 1.2, 0.7), (-0.42, 1.55, 0.82)], 0.05)
    a = fuse([top, step, horn, waist], smooth=11, mat=iron('anvil', (0.075, 0.075, 0.085), 0.42, wear=0.8))
    cut(a, (1.45, 0.42, -0.1), (0.2, 0.2, 0.6))
    bark = plain('stump', (0.09, 0.055, 0.032), 0.85, (3, 3, 0.8), 0.7)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=1.75, depth=2, location=(0.05, 0.05, -3.02))
    st = bpy.context.object
    st.data.materials.append(bark)
    bpy.ops.mesh.primitive_torus_add(major_radius=1.76, minor_radius=0.07, location=(0.05, 0.05, -2.3))
    bpy.context.object.scale = (1, 1, 2.2)
    bpy.context.object.data.materials.append(iron('band', (0.05, 0.05, 0.055), 0.5))
    return dict(w=5.4, h=3.7, cx=-0.25, cy=-0.95, elev=45, glow=(0.1, -0.15, 0.85), power=60)


def hammer():
    # 때리는 면 가운데 = 원점, 자루는 오른쪽으로
    m = iron('head', (0.085, 0.085, 0.095), 0.4, wear=0.9)
    mid = box((0, 0, 0.62), (0.52, 0.52, 0.5))
    lo = box((0, 0, 0.2), (0.66, 0.66, 0.4))
    hi = box((0, 0, 1.0), (0.6, 0.6, 0.36))
    pein = box((0, 0, 1.24), (0.58, 0.6, 0.26), taper=0.72)
    h = fuse([mid, lo, hi, pein], voxel=0.018, smooth=5, dent=0.012, mat=m)
    wood = plain('wood', (0.16, 0.085, 0.042), 0.6, (1.2, 16, 16), 0.35)
    bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=0.115, depth=3.6, location=(1.62, 0, 0.63), rotation=(0, math.pi / 2, 0))
    s = bpy.context.object
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.subdivide(number_cuts=20)
    bpy.ops.object.mode_set(mode='OBJECT')
    for v in s.data.vertices:
        k = (v.co.z + 1.8) / 3.6
        f = 0.86 + 0.5 * max(0, k - 0.72) ** 1.2 - 0.12 * math.sin(k * math.pi)
        v.co.x *= f * 1.25
        v.co.y *= f
    bpy.ops.object.shade_smooth()
    s.data.materials.append(wood)
    lea = plain('leather', (0.055, 0.03, 0.02), 0.7, (8, 8, 8), 0.5)
    for i in range(15):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.13 + i * 0.0016, minor_radius=0.034, location=(2.3 + i * 0.062, 0, 0.63), rotation=(0, math.pi / 2 + 0.14, 0))
        o = bpy.context.object
        o.scale = (1.2, 1, 1)
        bpy.ops.object.shade_smooth()
        o.data.materials.append(lea)
    for x in (0.36, -0.33):
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.17, depth=0.09, location=(x, 0, 0.63), rotation=(0, math.pi / 2, 0))
        bpy.context.object.data.materials.append(m)
    return dict(w=4.3, h=2.0, cx=1.45, cy=0.6, elev=14, glow=(-0.5, -0.7, -0.75), power=45)


def sun(rot, col, e, ang=6):
    bpy.ops.object.light_add(type='SUN', rotation=tuple(math.radians(a) for a in rot))
    o = bpy.context.object
    o.data.color = col
    o.data.energy = e
    o.data.angle = math.radians(ang)
    return o


def shoot(name, build):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 96 if SCALE >= 1 else 32
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'AgX'
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    v = build()
    sc.render.resolution_x = round(v['w'] * PX * SCALE)
    sc.render.resolution_y = round(v['h'] * PX * SCALE)
    e = math.radians(v['elev'])
    bpy.ops.object.camera_add(rotation=(math.pi / 2 - e, 0, 0))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(v['w'], v['h'])
    # cy = 화면 세로로 원점에서 얼마나 (위 +)
    up = (0, math.sin(e), math.cos(e))
    back = (0, -math.cos(e), math.sin(e))
    cam.location = tuple((v['cx'], 0, 0)[i] + up[i] * v['cy'] + back[i] * 20 for i in range(3))
    sc.camera = cam
    # 1) 찬 빛: 왼쪽 뒤 위에서 스치는 달빛 + 오른쪽 뒤 불빛 테두리
    cold = [sun((62, 0, -150), (0.6, 0.68, 0.9), 2.9), sun((70, 0, 128), (1.0, 0.5, 0.25), 2.6), sun((52, 0, -24), (0.5, 0.56, 0.72), 1.5, 25)]
    bg.inputs[0].default_value = (0.5, 0.55, 0.7, 1)
    bg.inputs[1].default_value = 0.06
    sc.view_settings.exposure = 0
    sc.render.filepath = os.path.join(OUT, f'{name}_base.png')
    bpy.ops.render.render(write_still=True)
    # 2) 달아오른 쇠의 빛만 (흑백으로 저장)
    for o in cold:
        bpy.data.objects.remove(o)
    bg.inputs[1].default_value = 0.0
    bpy.ops.object.light_add(type='AREA', location=v['glow'])
    g = bpy.context.object
    g.data.shape = 'DISK'
    g.data.size = 1.1
    g.data.energy = v['power']
    if v['glow'][2] < 0:
        g.rotation_euler = (math.pi - 0.5, 0.35, 0)
    else:
        # 앞면으로 넘쳐 흐르는 빛
        bpy.ops.object.light_add(type='AREA', location=(0.1, -2.6, 0.5), rotation=(math.radians(72), 0, 0))
        q = bpy.context.object
        q.data.size = 1.6
        q.data.energy = v['power'] * 0.5
    sc.render.image_settings.color_mode = 'BW'
    sc.view_settings.view_transform = 'Standard'
    sc.render.film_transparent = False
    sc.render.filepath = os.path.join(OUT, f'{name}_glow.png')
    bpy.ops.render.render(write_still=True)
    print('SHOT', name, sc.render.resolution_x, sc.render.resolution_y)


for k, f in (('anvil', anvil), ('hammer', hammer)):
    if k in ONLY:
        shoot(k, f)
