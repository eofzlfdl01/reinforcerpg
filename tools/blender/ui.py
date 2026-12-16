# 화면 UI 그림 (유저 결정 "나": 검은 돌 + 뼈). 정면에서 찍는다.
# 모든 UI가 같은 재료로: 창 테두리·버튼·아이템 칸 (메뉴·상점·대장간 HTML) + 구슬·아래 띠·스킬 고리·벨트 칸·바로가기 (게임 화면)
# 9조각 그림(창 테두리·버튼·아래 띠)은 가운데를 늘려 쓰므로 모서리 크기를 data/art.ts UI_ART 와 맞춘다.
# blender --background --factory-startup --python tools/blender/ui.py -- <출력폴더> [이름...]

import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import style  # noqa: E402
import creatures as C  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.abspath('public/art/ui')
ONLY = set(argv[1:])
os.makedirs(OUT, exist_ok=True)


def mat(name, color, rough=0.5, metal=0.0, noise=8, mix=0.45, bump=0.5, dark=0.45):
    m = style.material(name, color, rough=rough, noise_scale=noise, noise_mix=mix, dark=dark, bump=bump)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = metal
    if 'Specular IOR Level' in b.inputs:
        b.inputs['Specular IOR Level'].default_value = 0.15  # 무광
    # 무늬를 물체 좌표로: 긴 막대에서 무늬가 늘어나 나뭇결처럼 보이지 않게
    nt = m.node_tree
    tc = nt.nodes.new('ShaderNodeTexCoord')
    for n in nt.nodes:
        if n.type == 'TEX_NOISE':
            nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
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
    b.inputs['Roughness'].default_value = 0.45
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


def front_camera(pw, ph, size):
    """정면 정사영 카메라 (화면 = X·Z 평면). size = 긴 변이 담는 단위"""
    sc = bpy.context.scene
    sc.render.resolution_x = pw
    sc.render.resolution_y = ph
    bpy.ops.object.camera_add(location=(0, -10, 0), rotation=(math.radians(90), 0, 0))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = size
    sc.camera = cam


def lights():
    # 위 왼쪽에서 낮게 비추는 빛: 돌 결·뼈 굴곡이 그림자로 드러나게
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(55), 0, math.radians(-35)))
    k = bpy.context.object
    k.data.energy = 2.4
    k.data.color = (0.95, 0.9, 0.82)
    k.data.angle = math.radians(20)
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(120), 0, math.radians(150)))
    r = bpy.context.object
    r.data.energy = 0.3
    r.data.color = (0.7, 0.72, 0.8)


def setup(pw, ph=None, size=2.0):
    style.reset()
    style.setup_render(1.0, samples=48, outline=False)
    sc = bpy.context.scene
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = 0.0
    lights()
    front_camera(pw, ph or pw, size)


def render(name):
    style.render_to(os.path.join(OUT, f'{name}.png'), border_fade=0.0)


# ───────────── 재료 ─────────────
def stone(k=1.0):
    """검은 돌: 거칠고 얼룩진, 광택 없음"""
    return mat('stone', (0.055 * k, 0.051 * k, 0.047 * k), rough=0.95, noise=5, mix=0.8, bump=2.2, dark=0.3)


def blood_stone():
    """눌러야 하는 주요 버튼: 피가 밴 검붉은 돌"""
    return mat('bloodstone', (0.13, 0.025, 0.02), rough=0.9, noise=5, mix=0.8, bump=2.0, dark=0.3)


def bone():
    """누렇게 바랜 뼈"""
    return mat('bone', (0.34, 0.29, 0.2), rough=0.8, noise=14, mix=0.6, bump=0.9, dark=0.5)


def leather():
    return mat('leather', (0.12, 0.07, 0.04), rough=0.8, noise=16, bump=0.9)


def chisel(o, strength=0.02, scale=0.08, levels=3):
    """깎아 낸 돌처럼: 잘게 나누고 울퉁불퉁하게"""
    s = o.modifiers.new('S', 'SUBSURF')
    s.subdivision_type = 'SIMPLE'
    s.levels = levels
    s.render_levels = levels
    tex = bpy.data.textures.new('rock', 'CLOUDS')
    tex.noise_scale = scale
    tex.noise_depth = 2
    d = o.modifiers.new('D', 'DISPLACE')
    d.texture = tex
    d.strength = strength


def block(loc, size, m, bevel=0.04, rough=0.03):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    b = o.modifiers.new('B', 'BEVEL')
    b.width = bevel
    b.segments = 2
    if rough:
        chisel(o, rough, 0.12, levels=4)
    o.data.materials.append(m)
    return o


def torus(R, r, m, rot=(math.radians(90), 0, 0), loc=(0, 0, 0), seg=64):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=seg, minor_segments=12, location=loc, rotation=rot)
    o = bpy.context.object
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    return o


def skull(p, s, m, eye=None):
    """작은 해골 (정면 = -Y): 좁은 턱, 움푹 꺼진 작은 눈구멍, 이빨 줄 (귀엽지 않게)"""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=s, location=p, segments=20, ring_count=12)
    h = bpy.context.object
    h.scale = (0.92, 0.95, 1.0)
    h.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    # 광대·위턱: 머리 아래 앞쪽으로 좁아지는 덩어리
    bpy.ops.mesh.primitive_uv_sphere_add(radius=s * 0.62, location=(p[0], p[1] - s * 0.42, p[2] - s * 0.62), segments=16, ring_count=10)
    j = bpy.context.object
    j.scale = (0.95, 0.75, 0.6)
    j.data.materials.append(m)
    bpy.ops.object.shade_smooth()
    sock = eye or mat('sock', (0.01, 0.008, 0.006), mix=0.0)
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=s * 0.2, location=(p[0] + sx * s * 0.34, p[1] - s * 0.84, p[2] - s * 0.08), segments=10, ring_count=6)
        e = bpy.context.object
        e.scale = (1.1, 0.6, 0.85)
        e.rotation_euler.y = sx * math.radians(-15)  # 눈구멍이 안쪽 아래로 처져 성난 인상
        e.data.materials.append(sock)
    bpy.ops.mesh.primitive_cone_add(vertices=3, radius1=s * 0.1, depth=s * 0.2, location=(p[0], p[1] - s * 0.92, p[2] - s * 0.4), rotation=(math.radians(90), 0, 0))
    bpy.context.object.data.materials.append(sock)
    # 이빨 사이 틈
    for k in range(-2, 3):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(p[0] + k * s * 0.13, p[1] - s * 0.86, p[2] - s * 0.7))
        t = bpy.context.object
        t.scale = (s * 0.025, s * 0.1, s * 0.16)
        t.data.materials.append(sock)


def stud(p, r, m):
    """뼈 마디 (작은 납작한 원)"""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=p, segments=12, ring_count=8)
    o = bpy.context.object
    o.scale = (1, 0.55, 1)
    o.data.materials.append(m)
    bpy.ops.object.shade_smooth()


def frame_bars(half_w, half_h, t, m, depth=0.25, y=0.0, rough=0.02):
    """사각 테두리 4개 막대 (안쪽 너비 = 2×(half-t))"""
    w, h = half_w * 2, half_h * 2
    block((0, y, half_h - t / 2), (w, depth, t), m, rough=rough)
    block((0, y, -half_h + t / 2), (w, depth, t), m, rough=rough)
    block((half_w - t / 2, y, 0), (t, depth, h - 2 * t), m, rough=rough)
    block((-half_w + t / 2, y, 0), (t, depth, h - 2 * t), m, rough=rough)


def bone_line(half_w, half_h, r, m, y=-0.14):
    """안쪽 가는 뼈 테 (사각)"""
    for z in (half_h, -half_h):
        C.limb(Vector((-half_w, y, z)), Vector((half_w, y, z)), r, r, m, sub=0, verts=8)
    for x in (half_w, -half_w):
        C.limb(Vector((x, y, -half_h)), Vector((x, y, half_h)), r, r, m, sub=0, verts=8)


# ───────────── HTML 창·버튼·칸 (9조각) ─────────────
def panel():
    """창 테두리: 두툼한 검은 돌 + 안쪽 가는 뼈 테 + 네 모서리 작은 해골. 256px, 모서리 조각 44px (UI_ART.panelSlice)"""
    setup(256, size=2.0)
    S = stone()
    B = bone()
    frame_bars(1.0, 1.0, 0.26, S)
    bone_line(0.7, 0.7, 0.022, B)
    for sx in (-1, 1):
        for sz in (-1, 1):
            block((sx * 0.84, -0.06, sz * 0.84), (0.34, 0.34, 0.34), stone(0.8), bevel=0.06)
            skull((sx * 0.84, -0.26, sz * 0.84), 0.095, B)
    render('ui_panel')


def button(name, main=False):
    """버튼: 돌판 + 안쪽 가는 뼈 테. 256×96, 모서리 조각 28px (UI_ART.btnSlice)"""
    setup(256, 96, size=2.0)
    S = blood_stone() if main else stone(1.25)
    block((0, 0, 0), (1.96, 0.2, 0.7), S, bevel=0.07, rough=0.012)
    bone_line(0.82, 0.21, 0.014, bone(), y=-0.12)
    for sx in (-1, 1):
        stud((sx * 0.88, -0.12, 0), 0.04, bone())
    render(name)


def cell():
    """아이템·벨트 칸: 움푹 들어간 돌 + 모서리 뼈 마디. 가운데는 비움 (색은 코드로)"""
    setup(128, size=2.0)
    S = stone(1.1)
    frame_bars(0.98, 0.98, 0.16, S, rough=0.012)
    for sx in (-1, 1):
        for sz in (-1, 1):
            stud((sx * 0.82, -0.14, sz * 0.82), 0.07, bone())
    render('ui_cell')


# ───────────── 게임 화면 (구슬·띠·고리·바로가기) ─────────────
def rib_arc(radius, a0, a1, r0, r1, m, n=7, y=-0.05):
    """원을 따라 휘어지는 뼈 (갈비뼈): a0→a1 (도), 굵기 r0→r1"""
    pts = [Vector((math.cos(math.radians(a0 + (a1 - a0) * i / n)) * radius, y, math.sin(math.radians(a0 + (a1 - a0) * i / n)) * radius)) for i in range(n + 1)]
    for i in range(n):
        C.limb(pts[i], pts[i + 1], r0 + (r1 - r0) * i / n, r0 + (r1 - r0) * (i + 1) / n, m, sub=0, verts=8)


def orb_frame():
    """HP/MP 구슬 테두리: 두툼한 검은 돌 고리 + 아래에서 갈비뼈가 감싸 받침 + 등뼈 마디 (UI_ART.orbFrameDiv 2.7)"""
    setup(320, size=2.7)
    S = stone()
    B = bone()
    t = torus(1.04, 0.14, S, seg=96)
    chisel(t, 0.03, 0.07, levels=1)
    torus(0.9, 0.018, B)
    # 아래 가운데 등뼈 마디 3개
    for i, z in enumerate((-1.13, -1.24)):
        stud((0, -0.12, z), 0.1 - i * 0.015, B)
    # 갈비뼈: 양쪽으로 3개씩 위로 감싸 올라감
    for k, (rad, span) in enumerate(((1.12, 72), (1.2, 58), (1.27, 44))):
        for sgn in (-1, 1):
            rib_arc(rad, -90 + sgn * 6, -90 + sgn * span, 0.045 - k * 0.006, 0.015, B, y=-0.12 - k * 0.02)
    # 위 가운데 작은 해골
    skull((0, -0.18, 1.14), 0.13, B)
    render('ui_orb_frame')


def orb_fill(name, color, glow):
    setup(300, size=2.0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.98, segments=48, ring_count=32)
    s = bpy.context.object
    s.data.materials.append(liquid(name, color, glow))
    bpy.ops.object.shade_smooth()
    render(name)


def ring():
    """스킬 버튼 고리: 돌 고리 + 네 군데 뼈 마디 (UI_ART.ringDiv 2.3)"""
    setup(256, size=2.3)
    S = stone()
    t = torus(1.0, 0.075, S, seg=96)
    chisel(t, 0.018, 0.06, levels=1)
    torus(0.92, 0.012, bone())
    for k in range(4):
        a = k / 4 * math.pi * 2 + math.pi / 4
        stud((math.cos(a) * 1.0, -0.08, math.sin(a) * 1.0), 0.07, bone())
    render('ui_ring')


def bar():
    """아래 띠 (HP 구슬 ↔ 벨트 ↔ MP 구슬을 한 덩어리로): 긴 돌판 + 위쪽 뼈 테 + 양 끝 등뼈 기둥.
    1024×160, 양 끝 조각 160px 은 늘리지 않음 (UI_ART.barCap)"""
    setup(1024, 160, size=6.4)
    S = stone()
    B = bone()
    block((0, 0, -0.04), (6.3, 0.3, 0.82), S, bevel=0.06, rough=0.02)
    C.limb(Vector((-2.9, -0.17, 0.36)), Vector((2.9, -0.17, 0.36)), 0.022, 0.022, B, sub=0, verts=8)
    C.limb(Vector((-2.9, -0.17, -0.42)), Vector((2.9, -0.17, -0.42)), 0.014, 0.014, B, sub=0, verts=8)
    for sx in (-1, 1):
        block((sx * 2.82, -0.06, 0), (0.62, 0.38, 0.98), stone(0.8), bevel=0.06)
        for i in range(4):
            stud((sx * 2.82, -0.27, 0.33 - i * 0.22), 0.11, B)
    render('ui_bar')


def square_button():
    """바로가기 버튼 바탕: 네모 돌판 + 모서리 뼈 마디 (아이콘은 위에 따로)"""
    setup(128, size=2.2)
    block((0, 0, 0), (1.9, 0.22, 1.9), stone(1.2), bevel=0.1, rough=0.015)
    bone_line(0.78, 0.78, 0.015, bone(), y=-0.13)
    for sx in (-1, 1):
        for sz in (-1, 1):
            stud((sx * 0.78, -0.14, sz * 0.78), 0.06, bone())
    render('ui_btn_sq')


def icon_bag():
    """가방: 낡은 가죽 주머니 + 뼈 고리"""
    setup(128, size=1.65)
    L = leather()
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.62, location=(0, 0, -0.2), segments=24, ring_count=16)
    b = bpy.context.object
    b.scale = (1.0, 0.8, 0.9)
    b.data.materials.append(L)
    bpy.ops.object.shade_smooth()
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.35, radius2=0.18, depth=0.4, location=(0, 0, 0.55))
    bpy.context.object.data.materials.append(L)
    torus(0.25, 0.05, bone(), rot=(0, 0, 0), loc=(0, 0, 0.42), seg=24)
    C.limb(Vector((-0.05, -0.55, 0.0)), Vector((0.2, -0.55, -0.35)), 0.05, 0.04, bone(), sub=0, verts=8)
    render('ui_icon_bag')


def icon_stats():
    """상태창: 뿔 달린 해골"""
    setup(128, size=1.75)
    B = bone()
    skull((0, 0, -0.1), 0.55, B)
    horn = mat('horn', (0.06, 0.05, 0.045), rough=0.7, noise=10)
    for sx in (-1, 1):
        rib_pts = [Vector((sx * (0.4 + 0.12 * i), -0.05, 0.25 + 0.2 * i - 0.04 * i * i)) for i in range(5)]
        for i in range(4):
            C.limb(rib_pts[i], rib_pts[i + 1], 0.13 - i * 0.03, 0.1 - i * 0.03, horn, sub=0, verts=8)
    render('ui_icon_stats')


def icon_skills():
    """스킬: 검은 가죽 마법서 + 뼈 모서리 + 표지 위 작은 해골 (눈만 희미하게)"""
    setup(128, size=1.9)
    cover = mat('cover', (0.06, 0.03, 0.025), rough=0.75, noise=12, bump=0.8)
    block((0, 0, 0), (1.3, 0.3, 1.6), cover, bevel=0.05, rough=0)
    block((0.05, 0.02, 0), (1.2, 0.26, 1.5), mat('page', (0.35, 0.31, 0.22), noise=20, mix=0.3), bevel=0.01, rough=0)
    B = bone()
    for x, z in ((0.55, 0.7), (-0.55, 0.7), (0.55, -0.7), (-0.55, -0.7)):
        stud((x, -0.17, z), 0.11, B)
    skull((0, -0.2, 0.05), 0.3, B, eye=emission('eyes', (0.5, 0.1, 0.03), 0.5))
    render('ui_icon_skills')


def icon_menu():
    """메뉴: 뼈 톱니 + 가운데 검은 돌"""
    setup(128, size=2.0)
    B = bone()
    torus(0.55, 0.14, B)
    for k in range(8):
        a = k / 8 * math.pi * 2
        C.limb(Vector((math.cos(a) * 0.62, 0, math.sin(a) * 0.62)), Vector((math.cos(a) * 0.9, 0, math.sin(a) * 0.9)), 0.11, 0.08, B, sub=0, verts=8)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.3, location=(0, -0.05, 0), segments=16, ring_count=10)
    bpy.context.object.data.materials.append(stone(0.7))
    render('ui_icon_menu')


# 구슬 테두리·스킬 고리·칸 액자·아래 띠는 유저가 AI로 만든 그림으로 바뀜 (art_src/ui → tools/blender/cutout.py).
# 아래 orb_frame·ring·bar·square_button 은 예전 Blender 판 (덮어쓰지 않게 목록에서 뺌)
JOBS = {
    'ui_panel': panel,
    'ui_btn': lambda: button('ui_btn'),
    'ui_btn_main': lambda: button('ui_btn_main', main=True),
    'ui_cell': cell,
    'ui_orb_hp': lambda: orb_fill('ui_orb_hp', (0.55, 0.02, 0.01), 0.35),
    'ui_orb_mp': lambda: orb_fill('ui_orb_mp', (0.03, 0.1, 0.6), 0.35),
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
