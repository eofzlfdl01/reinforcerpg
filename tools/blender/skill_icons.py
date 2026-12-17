# 스킬 아이콘 (유저: 지금 아이콘은 귀염귀염해서 안 어울림 → 새 UI 처럼 "돌에 새긴 뼈 부조").
# 어두운 돌판 + 누런 뼈로 도드라지게 새긴 상징 + 속성 색 하나만 은은하게. 직업마다 돌 색조가 다름.
# 둥글고 반짝이는 장난감 느낌을 피하려고: 평평한 판을 오려 세운 부조(각진 깎은 모서리), 광택 없는 거친 재질, 왼쪽 위 낮은 빛.
#
# blender --background --factory-startup --python tools/blender/skill_icons.py -- <출력폴더> [아이콘 이름들, 없으면 전부]

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:]
OUT = argv[0]
ONLY = set(argv[1:])
os.makedirs(OUT, exist_ok=True)
SIZE = 256  # 찍는 크기 (게임에선 작게 줄여 씀)

# 직업별 돌 색조 (유저와 정한 방향: 광전사 갈색·붉음, 성기사 회색·금, 마법사 보라, 궁수 짙은 초록, 강령술사 검정·초록)
CLASS_STONE = {
    'berserker': (0.11, 0.07, 0.05),
    'paladin': (0.09, 0.09, 0.09),
    'mage': (0.08, 0.06, 0.11),
    'archer': (0.06, 0.08, 0.05),
    'necromancer': (0.05, 0.05, 0.05),
}
# 속성 빛 (한 가지만, 은은하게)
ELEMENT = {
    'fire': (1.0, 0.35, 0.08),
    'frost': (0.45, 0.7, 1.0),
    'poison': (0.35, 0.85, 0.3),
    'holy': (1.0, 0.8, 0.4),
    'blood': (0.7, 0.05, 0.03),
    'none': None,
}


# ───────────── 재질 ─────────────
def noise_mat(name, color, rough=0.9, bump=0.35, scale=18.0, dirt=0.45):
    """광택 없는 거친 재질: 잡티(어두운 얼룩) + 울퉁불퉁"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    b = N['Principled BSDF']
    b.inputs['Roughness'].default_value = rough
    if 'Specular IOR Level' in b.inputs:
        b.inputs['Specular IOR Level'].default_value = 0.1
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = scale
    nz.inputs['Detail'].default_value = 8
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    ramp = N.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.3
    ramp.color_ramp.elements[0].color = tuple(c * (1 - dirt) for c in color) + (1,)
    ramp.color_ramp.elements[1].position = 0.7
    ramp.color_ramp.elements[1].color = tuple(color) + (1,)
    L.new(nz.outputs['Fac'], ramp.inputs['Fac'])
    L.new(ramp.outputs['Color'], b.inputs['Base Color'])
    bp = N.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = bump
    L.new(nz.outputs['Fac'], bp.inputs['Height'])
    L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def glow_mat(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Emission Color'].default_value = (*color, 1)
    b.inputs['Emission Strength'].default_value = strength
    return m


# ───────────── 모양 (2D 다각형을 세워 부조로) ─────────────
def relief(pts, h, m, z0=0.0, bevel=0.025, name='r'):
    """2D 다각형 → 높이 h 로 세운 판 + 위 모서리를 비스듬히 깎음 (새긴 느낌)"""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, z0)) for x, y in pts]
    f = bm.faces.new(vs)
    ext = bmesh.ops.extrude_face_region(bm, geom=[f])
    top = [v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top, vec=(0, 0, h))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])  # 점 순서가 시계방향이어도 면이 바깥을 보게 (검게 나오는 것 방지)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    if bevel:
        bv = o.modifiers.new('B', 'BEVEL')
        bv.width = bevel
        bv.segments = 1  # 한 번 깎은 각진 면 (둥글지 않게)
        bv.limit_method = 'ANGLE'
    return o


def circle(cx, cy, r, n=28, a0=0.0, a1=math.tau, rx=None):
    rx = r if rx is None else rx
    return [(cx + math.cos(a0 + (a1 - a0) * i / n) * rx, cy + math.sin(a0 + (a1 - a0) * i / n) * r) for i in range(n + (0 if a1 - a0 >= math.tau - 1e-6 else 1))]


def rot(pts, a, cx=0.0, cy=0.0):
    c, s = math.cos(a), math.sin(a)
    return [(cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c) for x, y in pts]


def crescent(r_out, r_in, shift, a0, a1, n=20):
    """초승달 날: 바깥 호 + 안쪽(중심을 옮긴) 호"""
    outer = [(math.cos(a0 + (a1 - a0) * i / n) * r_out, math.sin(a0 + (a1 - a0) * i / n) * r_out) for i in range(n + 1)]
    inner = [(shift + math.cos(a1 - (a1 - a0) * i / n) * r_in, math.sin(a1 - (a1 - a0) * i / n) * r_in) for i in range(n + 1)]
    return outer + inner[1:-1]


# ───────────── 판 (돌 바탕 + 테두리 + 모서리 뼈) ─────────────
def tablet(cls):
    stone = noise_mat('stone', CLASS_STONE[cls], bump=0.6, scale=9, dirt=0.55)
    rim = noise_mat('rim', tuple(c * 0.7 for c in CLASS_STONE[cls]), bump=0.8, scale=14, dirt=0.6)
    bone = noise_mat('bone_rim', (0.42, 0.37, 0.28), bump=0.3, scale=30, dirt=0.5)
    relief([(-1, -1), (1, -1), (1, 1), (-1, 1)], 0.05, stone, z0=-0.05, bevel=0)
    # 바깥 돌 테 (안쪽이 한 단 낮은 움푹한 판)
    for side in range(4):
        a = side * math.pi / 2
        pts = rot([(-1, 0.86), (1, 0.86), (1, 1), (-1, 1)], a)
        relief(pts, 0.08, rim, bevel=0.02)
    # 안쪽 가는 뼈 선
    for side in range(4):
        a = side * math.pi / 2
        relief(rot([(-0.84, 0.82), (0.84, 0.82), (0.84, 0.85), (-0.84, 0.85)], a), 0.07, bone, bevel=0.008)
    for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)):  # 모서리 뼈 마디
        relief(circle(sx * 0.86, sy * 0.86, 0.075, n=10), 0.1, bone, bevel=0.02)


# ───────────── 아이콘마다 상징 ─────────────
def sym_whirlwind(bone, glow):
    """회전베기: 세 갈래로 휘도는 도끼날 + 가운데 자루 고리"""
    for k in range(3):
        relief(rot(crescent(0.62, 0.5, 0.16, 0.25, 1.85), k * math.tau / 3), 0.1, bone)
    relief(circle(0, 0, 0.14, n=8), 0.12, bone)
    relief(circle(0, 0, 0.06, n=8), 0.13, noise_mat('hole', (0.02, 0.02, 0.02)), bevel=0)


def sym_fireball(bone, glow):
    """화염구: 불덩이 + 뒤로 날리는 불꽃 꼬리 (불꽃 속은 불씨 빛)"""
    tail = [(-0.15, -0.35), (0.55, 0.45), (0.25, 0.2), (0.62, 0.7), (0.1, 0.25), (0.35, 0.62), (-0.35, 0.05)]
    relief(tail, 0.07, bone)
    relief(circle(-0.22, -0.22, 0.34, n=16), 0.11, bone)
    relief(circle(-0.22, -0.22, 0.2, n=12), 0.12, glow, bevel=0)
    relief([(0.0, -0.05), (0.38, 0.38), (0.12, 0.12), (0.3, 0.45), (-0.1, 0.1)], 0.08, glow, bevel=0)


def sym_skeleton(bone, glow):
    """해골 소환: 해골 얼굴 (눈에 초록빛) + 아래 손뼈 둘"""
    dark = noise_mat('hole', (0.015, 0.015, 0.015))
    skull = circle(0, 0.12, 0.46, n=24, a0=-0.35, a1=math.pi + 0.35) + [(-0.3, -0.25), (-0.22, -0.48), (0.22, -0.48), (0.3, -0.25)]
    relief(skull, 0.1, bone)
    for sx in (-1, 1):
        relief(circle(sx * 0.18, 0.06, 0.12, n=12, rx=0.1), 0.11, dark, bevel=0)
        relief(circle(sx * 0.18, 0.06, 0.045, n=8), 0.115, glow, bevel=0)
    relief([(0, -0.08), (-0.06, -0.2), (0.06, -0.2)], 0.11, dark, bevel=0)
    for k in range(-2, 3):
        relief([(k * 0.08 - 0.015, -0.3), (k * 0.08 + 0.015, -0.3), (k * 0.08 + 0.015, -0.46), (k * 0.08 - 0.015, -0.46)], 0.11, dark, bevel=0)
    for sx in (-1, 1):  # 아래에서 뻗은 손뼈
        relief(rot([(-0.04, -0.85), (0.04, -0.85), (0.04, -0.55), (-0.04, -0.55)], sx * 0.5, 0, -0.7), 0.08, bone)


def sym_hammer(bone, glow):
    """신성 망치: 망치 + 뒤의 바랜 금빛 고리"""
    ring = circle(0, 0.05, 0.62, n=36)
    inner = circle(0, 0.05, 0.54, n=36)[::-1]
    relief(ring[:19] + inner[-19:], 0.05, glow, bevel=0)
    relief(ring[18:] + [ring[0]] + inner[:19], 0.05, glow, bevel=0)
    relief([(-0.42, 0.18), (0.42, 0.18), (0.42, 0.52), (-0.42, 0.52)], 0.12, bone)
    relief([(-0.07, -0.72), (0.07, -0.72), (0.07, 0.2), (-0.07, 0.2)], 0.1, bone)
    relief([(-0.12, -0.78), (0.12, -0.78), (0.12, -0.66), (-0.12, -0.66)], 0.11, bone)


ICONS = {
    'whirlwind': ('berserker', sym_whirlwind, 'none'),
    'fireball': ('mage', sym_fireball, 'fire'),
    'raiseSkeleton': ('necromancer', sym_skeleton, 'poison'),
    'blessedHammer': ('paladin', sym_hammer, 'holy'),
}


def render(name, cls, sym, element):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 32
    sc.render.resolution_x = sc.render.resolution_y = SIZE
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('W')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.02, 0.025, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    # 왼쪽 위에서 낮게 비추는 빛 → 새긴 모서리에 그림자
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sc.collection.objects.link(sun)
    sun.data.energy = 2.2
    sun.data.angle = math.radians(8)
    sun.rotation_euler = (math.radians(50), 0, math.radians(-135))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 2.0
    cam.location = (0, 0, 5)
    sc.camera = cam
    tablet(cls)
    bone = noise_mat('bone', (0.5, 0.44, 0.33), bump=0.35, scale=26, dirt=0.5)
    col = ELEMENT[element]
    glow = glow_mat('glow', col, 0.9) if col else noise_mat('glowless', (0.3, 0.26, 0.2))
    sym(bone, glow)
    sc.render.filepath = os.path.join(OUT, f'skill_{name}.png')
    bpy.ops.render.render(write_still=True)
    print('ICON', name)


for name, (cls, sym, el) in ICONS.items():
    if ONLY and name not in ONLY:
        continue
    render(name, cls, sym, el)
