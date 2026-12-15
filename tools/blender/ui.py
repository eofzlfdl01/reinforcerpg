# 화면 UI 그림 (그림체 B): HP/MP 구슬 테두리·액체, 버튼 고리, 벨트 칸, 바로가기 아이콘. 정면에서 찍는다.
# blender --background --factory-startup --python tools/blender/ui.py -- <출력폴더> [이름...]

import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import style  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.abspath('public/art/ui')
ONLY = set(argv[1:])
os.makedirs(OUT, exist_ok=True)


def mat(name, color, rough=0.5, metal=0.0, noise=8, mix=0.45, bump=0.5):
    m = style.material(name, color, rough=rough, noise_scale=noise, noise_mix=mix, dark=0.45, bump=bump)
    m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = metal
    return m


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


def liquid(name, color, glow):
    """구슬 속 액체: 소용돌이 얼룩 + 살짝 스스로 빛남"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.15
    tex = nt.nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = 3.5
    tex.inputs['Detail'].default_value = 6
    tex.inputs['Distortion'].default_value = 2.5
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (color[0] * 0.25, color[1] * 0.25, color[2] * 0.25, 1)
    ramp.color_ramp.elements[1].color = (*color, 1)
    nt.links.new(tex.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = glow
    return m


def front_camera(px, size):
    """정면 정사영 카메라 (화면 = X·Z 평면), px×px 그림에 size 단위가 꽉 차게"""
    sc = bpy.context.scene
    sc.render.resolution_x = px
    sc.render.resolution_y = px
    bpy.ops.object.camera_add(location=(0, -10, 0), rotation=(math.radians(90), 0, 0))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = size
    sc.camera = cam


def lights():
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(55), 0, math.radians(-35)))
    k = bpy.context.object
    k.data.energy = 3.0
    k.data.color = (1.0, 0.92, 0.8)
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(120), 0, math.radians(150)))
    r = bpy.context.object
    r.data.energy = 1.2
    r.data.color = (0.6, 0.7, 1.0)


def setup(px, size):
    style.reset()
    style.setup_render(1.0, samples=48, outline=False)
    sc = bpy.context.scene
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = 0.0
    lights()
    front_camera(px, size)


def render(name):
    style.render_to(os.path.join(OUT, f'{name}.png'), border_fade=0.0)


def iron():
    return mat('iron', (0.09, 0.085, 0.08), rough=0.45, metal=0.8, noise=14, bump=0.7)


def bronze():
    return mat('bronze', (0.3, 0.19, 0.08), rough=0.4, metal=0.85, noise=12, bump=0.6)


def bone():
    return mat('bone', (0.5, 0.46, 0.36), rough=0.7, noise=10, bump=0.4)


def torus(R, r, m, rot=(math.radians(90), 0, 0), loc=(0, 0, 0), seg=64):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=12, location=loc, rotation=rot)
    o = bpy.context.object
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return o


def skull(p, s, m, eye=None):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=s, location=p, segments=16, ring_count=10)
    h = bpy.context.object
    h.scale = (1, 0.9, 1.05)
    h.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=s * 0.28, location=(p[0] + sx * s * 0.38, p[1] - s * 0.8, p[2] + s * 0.05), segments=10, ring_count=6)
        e = bpy.context.object
        e.data.materials.append(eye or mat('sock', (0.02, 0.01, 0.01), mix=0.0))
    bpy.ops.mesh.primitive_cube_add(size=1, location=(p[0], p[1] - s * 0.55, p[2] - s * 0.75))
    j = bpy.context.object
    j.scale = (s * 0.9, s * 0.6, s * 0.45)
    j.data.materials.append(m)


def spike(base, tip, r, m):
    a, b = Vector(base), Vector(tip)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=r, radius2=0.0, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    o.data.materials.append(m)


# ───────────── 그림들 ─────────────
def orb_frame():
    """HP/MP 구슬 테두리: 검은 쇠 고리 + 위쪽 가시 + 아래 해골 받침"""
    setup(320, 2.7)
    I, Bo = iron(), bone()
    torus(1.0, 0.11, I)
    torus(1.12, 0.04, bronze())
    for k in range(12):
        a = k / 12 * math.pi * 2
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.04, location=(math.cos(a) * 1.0, -0.1, math.sin(a) * 1.0), segments=8, ring_count=6)
        bpy.context.object.data.materials.append(bronze())
    for a in (60, 90, 120):
        r = math.radians(a)
        spike((math.cos(r) * 1.05, 0, math.sin(r) * 1.05), (math.cos(r) * 1.32, 0, math.sin(r) * 1.32), 0.07, I)
    skull((0, -0.05, -1.08), 0.16, Bo, eye=emission('seye', (1.0, 0.25, 0.05), 3))
    render('ui_orb_frame')


def orb_fill(name, color, glow):
    setup(300, 2.0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.98, segments=48, ring_count=32)
    s = bpy.context.object
    s.data.materials.append(liquid(name, color, glow))
    bpy.ops.object.shade_smooth()
    render(name)


def ring():
    """버튼 고리: 청동 테 + 룬 새김 점"""
    setup(256, 2.3)
    torus(1.0, 0.075, bronze())
    torus(0.9, 0.03, iron())
    for k in range(8):
        a = k / 8 * math.pi * 2 + math.pi / 8
        bpy.ops.mesh.primitive_cube_add(size=1, location=(math.cos(a) * 1.0, -0.07, math.sin(a) * 1.0), rotation=(0, -a, 0))
        o = bpy.context.object
        o.scale = (0.05, 0.03, 0.12)
        o.data.materials.append(iron())
    render('ui_ring')


def slot():
    """벨트 칸: 둥근 모서리 쇠 틀"""
    setup(128, 2.25)
    I = iron()
    for (x, z, sx, sz) in ((0, 0.95, 2.0, 0.12), (0, -0.95, 2.0, 0.12), (0.95, 0, 0.12, 2.0), (-0.95, 0, 0.12, 2.0)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 0, z))
        o = bpy.context.object
        o.scale = (sx, 0.12, sz)
        bev = o.modifiers.new('B', 'BEVEL')
        bev.width = 0.04
        bev.segments = 2
        o.data.materials.append(I)
    for x, z in ((0.95, 0.95), (-0.95, 0.95), (0.95, -0.95), (-0.95, -0.95)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.11, location=(x, -0.06, z), segments=10, ring_count=8)
        bpy.context.object.data.materials.append(bronze())
    render('ui_slot')


def icon_bag():
    setup(128, 2.2)
    leather = mat('leather', (0.22, 0.12, 0.06), rough=0.7, noise=16, bump=0.8)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.62, location=(0, 0, -0.2), segments=24, ring_count=16)
    b = bpy.context.object
    b.scale = (1.0, 0.8, 0.9)
    b.data.materials.append(leather)
    bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.35, radius2=0.18, depth=0.4, location=(0, 0, 0.55))
    bpy.context.object.data.materials.append(leather)
    torus(0.25, 0.05, bronze(), rot=(0, 0, 0), loc=(0, 0, 0.42), seg=24)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=(0.1, -0.5, -0.1), segments=10, ring_count=8)
    bpy.context.object.data.materials.append(bronze())
    render('ui_icon_bag')


def icon_stats():
    """상태창: 투구"""
    setup(128, 2.2)
    I = iron()
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.7, location=(0, 0, 0.05), segments=24, ring_count=16)
    h = bpy.context.object
    h.scale = (0.85, 0.85, 1.0)
    h.data.materials.append(I)
    bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.6, -0.05))
    v = bpy.context.object
    v.scale = (0.9, 0.2, 0.12)
    v.data.materials.append(mat('slot', (0.01, 0.01, 0.01), mix=0.0))
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.62, -0.35))
    n = bpy.context.object
    n.scale = (0.12, 0.15, 0.5)
    n.data.materials.append(bronze())
    for sx in (-1, 1):
        spike((sx * 0.45, 0, 0.45), (sx * 0.95, 0, 1.0), 0.12, bone())
    render('ui_icon_stats')


def icon_skills():
    """스킬: 빛나는 룬 책"""
    setup(128, 2.3)
    cover = mat('cover', (0.18, 0.03, 0.03), rough=0.6, noise=12, bump=0.7)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0))
    b = bpy.context.object
    b.scale = (1.3, 0.3, 1.6)
    bev = b.modifiers.new('B', 'BEVEL')
    bev.width = 0.05
    b.data.materials.append(cover)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.05, 0.0, 0))
    p = bpy.context.object
    p.scale = (1.2, 0.26, 1.5)
    p.data.materials.append(mat('page', (0.5, 0.45, 0.32), noise=20, mix=0.3))
    glow = emission('rune', (1.0, 0.45, 0.1), 4)
    torus(0.32, 0.04, glow, loc=(0, -0.16, 0.05), seg=32)
    for k in range(3):
        a = k / 3 * math.pi * 2 + math.pi / 2
        spike((math.cos(a) * 0.32, -0.16, math.sin(a) * 0.32 + 0.05), (0, -0.16, 0.05), 0.03, glow)
    for x, z in ((0.6, 0.75), (-0.6, 0.75), (0.6, -0.75), (-0.6, -0.75)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, -0.16, z))
        c = bpy.context.object
        c.scale = (0.12, 0.05, 0.12)
        c.data.materials.append(bronze())
    render('ui_icon_skills')


def icon_menu():
    """메뉴: 쇠 톱니 (설정)"""
    setup(128, 2.3)
    I = iron()
    torus(0.55, 0.16, I)
    for k in range(8):
        a = k / 8 * math.pi * 2
        bpy.ops.mesh.primitive_cube_add(size=1, location=(math.cos(a) * 0.8, 0, math.sin(a) * 0.8), rotation=(0, -a, 0))
        o = bpy.context.object
        o.scale = (0.22, 0.2, 0.22)
        o.data.materials.append(I)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.18, location=(0, -0.1, 0), segments=12, ring_count=8)
    bpy.context.object.data.materials.append(emission('gem', (1.0, 0.2, 0.05), 3))
    render('ui_icon_menu')


JOBS = {
    'ui_orb_frame': orb_frame,
    'ui_orb_hp': lambda: orb_fill('ui_orb_hp', (0.55, 0.02, 0.01), 0.35),
    'ui_orb_mp': lambda: orb_fill('ui_orb_mp', (0.03, 0.1, 0.6), 0.35),
    'ui_ring': ring,
    'ui_slot': slot,
    'ui_icon_bag': icon_bag,
    'ui_icon_stats': icon_stats,
    'ui_icon_skills': icon_skills,
    'ui_icon_menu': icon_menu,
}
for k, fn in JOBS.items():
    if ONLY and k not in ONLY:
        continue
    fn()
print('DONE')
