# 플레이어 스킬에 쓰는 물건: 심판의 망치 · 운석 · 얼음 창 · 뼈 창 · 뼈 가시 · 화살 · 덫 · 도는 뼈 · 가시덩굴 · 방패
# (유저: 스킬 이펙트가 부족함 → 전부 직접 만들기). 불꽃·폭발·눈보라처럼 흐르는 것은 fx_sheets.py
# blender --background --factory-startup --python tools/blender/skill_fx.py -- <출력폴더> [이름,...]
# 그림은 게임 표시 크기의 2배. 날아가는 것은 오른쪽을 향해 옆에서 찍고 게임에서 돌린다.
import math
import os
import random
import sys

import bpy
from mathutils import Vector as V

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import creatures as C  # noqa: E402
import style  # noqa: E402

A = sys.argv[sys.argv.index('--') + 1:]
OUT = A[0]
ONLY = A[1].split(',') if len(A) > 1 else None
JOBS = {}


def job(f):
    JOBS[f.__name__] = f
    return f


def shot(name, w, h, pxu, foot=None, side=True):
    """side = 옆에서 (X 오른쪽, Z 위), 아니면 게임 쿼터뷰. foot = 원점이 그림 아래에서 몇 px 위 (없으면 가운데)"""
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = w, h
    rot = (math.radians(90), 0, 0) if side else (math.radians(60), 0, math.radians(45))
    bpy.ops.object.camera_add(rotation=rot)
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(w, h) / pxu
    m = cam.matrix_world.to_3x3()
    up, fwd = m @ V((0, 1, 0)), m @ V((0, 0, -1))
    cam.location = -fwd * 30 + up * (((h / 2 - foot) / pxu) if foot is not None else 0)
    sc.camera = cam
    style.render_to(os.path.join(OUT, name + '.png'), border_fade=0.001)
    print('OUT', name)


def begin(outline=True, exposure=0.7, side=True):
    style.reset()
    sc = style.setup_render(1.0, samples=16, outline=outline)
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = exposure
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 24
    sc.render.film_transparent = True
    if side:
        # 옆에서 볼 때: 왼쪽 위에서 비추는 밝은 빛 + 아래에서 따뜻한 테두리 빛
        for rot, col, e in (((40, 0, -35), (0.85, 0.9, 1.0), 3.2), ((120, 0, 150), (1.0, 0.6, 0.35), 1.6), ((80, 0, 10), (0.6, 0.65, 0.8), 0.7)):
            bpy.ops.object.light_add(type='SUN', rotation=tuple(math.radians(a) for a in rot))
            l = bpy.context.object
            l.data.color, l.data.energy = col, e
    else:
        style.add_lights()


def mat(name, col, **k):
    return style.material(name, col, **k)


def glow(name, col, e):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Emission Color'].default_value = (*col, 1)
    b.inputs['Emission Strength'].default_value = e
    return m


def box(p, size, m, bevel=0.03, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=p, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True, location=False, rotation=False)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments = bevel, 3
    o.data.materials.append(m)
    return o


def crystal(a, b, w, m, sides=6):
    """한쪽 끝이 뾰족하고 가운데가 두꺼운 각진 결정"""
    a, b = V(a), V(b)
    mid = a.lerp(b, 0.62)
    o1 = C.limb(a, mid, w * 0.45, w, m, sub=0, verts=sides)
    o2 = C.limb(mid, b, w, 0.004, m, sub=0, verts=sides)
    return o1, o2


@job
def fx_hammer():
    begin()
    gold = mat('gold', (0.85, 0.52, 0.12), rough=0.32, noise_scale=14, noise_mix=0.35, dark=0.45, bump=0.25)
    dark = mat('dark', (0.16, 0.09, 0.04), rough=0.7, noise_scale=18, noise_mix=0.5, dark=0.4, bump=0.5)
    rune = glow('rune', (1.0, 0.86, 0.45), 3.0)
    z = 0.42
    box((0, 0, z), (1.0, 0.5, 0.5), gold, 0.06)
    for s in (-1, 1):
        box((s * 0.56, 0, z), (0.18, 0.62, 0.62), gold, 0.05)
        box((s * 0.36, 0, z), (0.05, 0.54, 0.56), dark, 0.01)
    # 앞면에 빛나는 십자
    box((0, -0.26, z), (0.07, 0.04, 0.34), rune, 0.005)
    box((0, -0.26, z + 0.04), (0.24, 0.04, 0.07), rune, 0.005)
    C.limb((0, 0, z - 0.2), (0, 0, -0.95), 0.075, 0.07, dark, sub=0, verts=12)
    for q in (-0.05, -0.3, -0.55):
        C.limb((0, 0, q), (0, 0, q - 0.06), 0.1, 0.1, gold, sub=0, verts=12)
    C.ball((0, 0, -1.0), 0.13, gold, sub=2)
    shot('fx_hammer', 128, 128, 58)


@job
def fx_meteor():
    """검은 바위. 떨어지는 쪽(왼쪽 아래)만 달아올라 있고 위는 식은 돌 (온통 금이 간 옛 모습은 기린 무늬 같았음)"""
    begin(outline=False, exposure=0.35)
    m = bpy.data.materials.new('lava')
    m.use_nodes = True
    nt = m.node_tree
    L = nt.links.new
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.95

    def math_(op, x, y):
        n = nt.nodes.new('ShaderNodeMath')
        n.operation = op
        for k, q in enumerate((x, y)):
            if isinstance(q, (int, float)):
                n.inputs[k].default_value = q
            else:
                L(q, n.inputs[k])
        return n.outputs[0]

    def noise(scale, detail=6):
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = detail
        L(co.outputs['Object'], n.inputs['Vector'])
        return n
    co = nt.nodes.new('ShaderNodeTexCoord')
    n1, n2 = noise(2.2), noise(5)
    # 떨어지는 쪽을 보는 정도
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    dot = nt.nodes.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = V((-0.42, -0.25, -0.87)).normalized()
    L(geo.outputs['Normal'], dot.inputs[0])
    hot = math_('ADD', math_('MULTIPLY', dot.outputs['Value'], 0.62), math_('MULTIPLY', math_('SUBTRACT', n1.outputs['Fac'], 0.5), 1.5))
    # 가는 금 (달아오른 쪽에서만 보임)
    warp = nt.nodes.new('ShaderNodeVectorMath')
    warp.operation = 'MULTIPLY_ADD'
    warp.inputs[1].default_value = (0.7, 0.7, 0.7)
    L(n1.outputs['Color'], warp.inputs[0])
    L(co.outputs['Object'], warp.inputs[2])
    vo = nt.nodes.new('ShaderNodeTexVoronoi')
    vo.feature = 'DISTANCE_TO_EDGE'
    vo.inputs['Scale'].default_value = 2.3
    L(warp.outputs[0], vo.inputs['Vector'])
    crack = math_('MAXIMUM', math_('SUBTRACT', 1.0, math_('MULTIPLY', vo.outputs['Distance'], 26.0)), 0.0)
    e = math_('ADD', math_('MULTIPLY', crack, math_('MAXIMUM', math_('ADD', hot, 0.22), 0.0)), math_('MAXIMUM', math_('SUBTRACT', hot, 0.3), 0.0))
    r1 = nt.nodes.new('ShaderNodeValToRGB')
    r1.color_ramp.elements[0].color = (0, 0, 0, 1)
    r1.color_ramp.elements[1].color = (1.0, 0.42, 0.06, 1)
    for p, c in ((0.18, (0.35, 0.02, 0.0, 1)), (0.48, (0.95, 0.13, 0.01, 1))):
        r1.color_ramp.elements.new(p).color = c
    L(e, r1.inputs['Fac'])
    L(r1.outputs['Color'], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1.7
    r2 = nt.nodes.new('ShaderNodeValToRGB')
    r2.color_ramp.elements[0].color = (0.02, 0.014, 0.012, 1)
    r2.color_ramp.elements[1].color = (0.17, 0.115, 0.09, 1)
    L(n2.outputs['Fac'], r2.inputs['Fac'])
    L(r2.outputs['Color'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = 0.9
    L(n2.outputs['Fac'], bp.inputs['Height'])
    L(bp.outputs['Normal'], b.inputs['Normal'])
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5, radius=0.95)
    o = bpy.context.object
    o.scale = (0.98, 0.95, 1.05)
    C.displace(o, 0.75, 0.8, seed=4)
    C.displace(o, 0.3, 0.32, seed=9)
    o.data.materials.append(m)
    shot('fx_meteor', 160, 160, 62)


@job
def fx_iceshard():
    begin(outline=False, exposure=1.0)
    ice = mat('ice', (0.4, 0.68, 0.95), rough=0.08, noise_scale=5, noise_mix=0.45, dark=0.4, bump=0.2)
    core = glow('core', (0.5, 0.85, 1.0), 1.3)
    crystal((-1.0, 0, 0), (1.25, 0, 0), 0.17, ice)
    crystal((-0.8, -0.16, 0.05), (0.95, -0.12, 0.03), 0.075, core, 5)
    crystal((-0.9, 0.02, 0.1), (0.35, 0.02, 0.22), 0.08, ice, 5)
    crystal((-0.95, 0.0, -0.1), (0.15, 0, -0.24), 0.075, ice, 5)
    shot('fx_iceshard', 150, 52, 60)


@job
def fx_icicle():
    """눈보라에서 떨어지는 고드름 (아래쪽이 뾰족)"""
    begin(outline=False, exposure=1.0)
    ice = mat('ice', (0.45, 0.72, 0.95), rough=0.08, noise_scale=5, noise_mix=0.45, dark=0.45, bump=0.2)
    core = glow('core', (0.6, 0.9, 1.0), 1.0)
    crystal((0, 0, 0.95), (0.03, 0, -1.0), 0.2, ice)
    crystal((0.08, -0.17, 0.8), (0.06, -0.12, -0.5), 0.07, core, 5)
    crystal((0.2, 0, 0.85), (0.24, 0, 0.0), 0.09, ice, 5)
    shot('fx_icicle', 44, 112, 54)


def bonemat(name='bone', col=(0.72, 0.66, 0.5)):
    return mat(name, col, rough=0.75, noise_scale=9, noise_mix=0.6, dark=0.4, bump=0.5)


@job
def fx_bonespear():
    begin()
    bone = bonemat()
    n = 7
    for i in range(n):
        x = -1.15 + i * 0.2
        r = 0.1 + 0.012 * i
        C.ball((x, 0, 0), r, bone, scale=(0.75, 1, 1), sub=2)
        C.limb((x - 0.02, 0, r * 0.6), (x - 0.17, 0, r + 0.13), 0.045, 0.006, bone, sub=0, verts=6)
        C.limb((x - 0.02, 0, -r * 0.6), (x - 0.15, 0, -r - 0.09), 0.04, 0.006, bone, sub=0, verts=6)
        if i:
            C.limb((x - 0.2, 0, 0), (x, 0, 0), 0.06, 0.06, bone, sub=0, verts=8)
    # 창끝: 길고 넓적한 뼈 칼날 + 뒤로 꺾인 미늘
    C.limb((0.1, 0, 0), (0.45, 0, 0), 0.12, 0.2, bone, sub=0, verts=6)
    C.limb((0.45, 0, 0), (1.45, 0, 0), 0.2, 0.004, bone, sub=0, verts=6)
    for s in (-1, 1):
        C.limb((0.5, 0, s * 0.14), (0.08, 0, s * 0.36), 0.08, 0.004, bone, sub=0, verts=6)
    shot('fx_bonespear', 176, 58, 61)


@job
def fx_bonespike():
    for v in range(3):
        begin(side=False, exposure=1.05)
        bone = bonemat()
        dirt = mat('dirt', (0.09, 0.075, 0.055), rough=1.0, noise_scale=9, noise_mix=0.6, dark=0.4, bump=0.9)
        rnd = random.Random(31 + v * 7)
        n = 5 + v
        for i in range(n):
            a = i / n * math.tau + rnd.uniform(-0.3, 0.3)
            r = 0.0 if i == 0 else rnd.uniform(0.16, 0.34)
            h = (1.95 if i == 0 else rnd.uniform(0.8, 1.45))
            base = V((math.cos(a) * r, math.sin(a) * r, -0.12))
            bend = V((math.cos(a + 0.6), math.sin(a + 0.6), 0)) * rnd.uniform(0.12, 0.34)
            pts = [base + V((0, 0, h * t)) + bend * (t * t) for t in (0, 0.3, 0.6, 0.85, 1.0)]
            w = 0.13 if i == 0 else rnd.uniform(0.07, 0.1)
            for k, (p, q) in enumerate(zip(pts, pts[1:])):
                f0, f1 = 1 - k * 0.2, (0.03 if k == 3 else 1 - (k + 1) * 0.2)
                C.limb(p, q, w * f0, w * f1, bone, sub=0, verts=8)
                if k:
                    C.ball(p, w * f0 * 1.12, bone, scale=(1, 1, 0.7), sub=1)
        for i in range(12):
            a = i / 12 * math.tau
            b = C.ball((math.cos(a) * 0.36, math.sin(a) * 0.36, -0.05), rnd.uniform(0.07, 0.13), dirt, sub=2)
            C.displace(b, 0.06, 0.1, seed=i)
        shot(f'fx_bonespike_{v}', 116, 168, 78, foot=34, side=False)


def arrow(bomb=False):
    """가늘고 어두운 화살 (예전: 하얗고 뭉툭한 깃 + 굵은 테두리라 장난감 같았음)"""
    begin(outline=False, exposure=0.55)
    wood = mat('wood', (0.2, 0.12, 0.065), rough=0.75, noise_scale=20, noise_mix=0.4, dark=0.5, bump=0.3)
    steel = mat('steel', (0.5, 0.52, 0.58), rough=0.22, noise_scale=20, noise_mix=0.35, dark=0.45, bump=0.2)
    fea = mat('fea', (0.24, 0.2, 0.17), rough=0.95, noise_scale=26, noise_mix=0.6, dark=0.35, bump=0.7)
    band = mat('band', (0.34, 0.25, 0.12), rough=0.5, noise_scale=20, noise_mix=0.4, dark=0.5, bump=0.2)
    C.limb((-1.26, 0, 0), (0.95, 0, 0), 0.021, 0.021, wood, sub=0, verts=8)

    def sheet(vs, fs, m, th=0.012):
        me = bpy.data.meshes.new('s')
        me.from_pydata(vs, [], fs)
        o = bpy.data.objects.new('s', me)
        bpy.context.scene.collection.objects.link(o)
        me.materials.append(m)
        if th:
            o.modifiers.new('s', 'SOLIDIFY').thickness = th
    # 좁고 긴 촉
    sheet([(1.32, 0, 0), (0.98, 0, 0.062), (0.86, 0, 0.085), (0.92, -0.04, 0), (0.86, 0, -0.085), (0.98, 0, -0.062), (0.92, 0.04, 0)],
          [(0, 1, 3), (1, 2, 3), (0, 3, 5), (3, 4, 5), (0, 6, 1), (1, 6, 2), (0, 5, 6), (5, 4, 6)], steel, 0)
    for q in (0.84, -0.78, -1.22):
        C.limb((q, 0, 0), (q + 0.05, 0, 0), 0.028, 0.028, band, sub=0, verts=8)
    # 뒤로 누운 좁은 깃 (끝이 해짐)
    for s in (-1, 1):
        sheet([(-0.8, 0, s * 0.015), (-0.92, 0, s * 0.075), (-1.05, 0, s * 0.088), (-1.09, 0, s * 0.07), (-1.16, 0, s * 0.1), (-1.25, 0, s * 0.085), (-1.18, 0, s * 0.015)], [(0, 1, 2, 3, 4, 5, 6)], fea)
    if bomb:
        # 촉 뒤에 묶은 작은 화약통 + 타들어가는 심지
        iron = mat('iron', (0.1, 0.085, 0.08), rough=0.45, noise_scale=14, noise_mix=0.5, dark=0.4, bump=0.5)
        hide = mat('hide', (0.3, 0.13, 0.06), rough=0.8, noise_scale=12, noise_mix=0.5, dark=0.4, bump=0.5)
        C.limb((0.3, 0, -0.02), (0.72, 0, -0.02), 0.13, 0.13, hide, sub=1, verts=16)
        for q in (0.3, 0.48, 0.67):
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.128, depth=0.05, location=(q + 0.025, 0, -0.02), rotation=(0, math.radians(90), 0))
            bpy.context.object.data.materials.append(iron)
        C.limb((0.3, 0, 0.02), (0.16, 0, 0.13), 0.018, 0.014, wood, sub=0, verts=6)
        C.ball((0.14, -0.02, 0.145), 0.045, glow('fuse', (1.0, 0.55, 0.12), 5.0), sub=2)


@job
def fx_arrow():
    arrow()
    shot('fx_arrow', 128, 32, 46)


@job
def fx_bombarrow():
    arrow(True)
    shot('fx_bombarrow', 128, 32, 46)


@job
def fx_trap():
    for shut in (0, 1):
        begin(side=False, exposure=0.95)
        iron = mat('iron', (0.34, 0.3, 0.28), rough=0.4, noise_scale=14, noise_mix=0.55, dark=0.4, bump=0.5)
        rust = mat('rust', (0.3, 0.13, 0.06), rough=0.8, noise_scale=12, noise_mix=0.6, dark=0.4, bump=0.5)
        red = glow('red', (1.0, 0.18, 0.05), 2.2)
        R = 0.62
        tilt = math.radians(68 if shut else 12)
        for s in (-1, 1):
            pts = []
            for i in range(13):
                a = math.pi * i / 12
                x, y = math.cos(a) * R, math.sin(a) * R
                pts.append(V((x, s * y * math.cos(tilt), 0.06 + y * math.sin(tilt))))
            for p, q in zip(pts, pts[1:]):
                C.limb(p, q, 0.045, 0.045, iron, sub=0, verts=8)
            for i in range(1, 12):
                p = pts[i]
                up = V((0, -s * math.sin(tilt) * 0.9, math.cos(tilt) + 0.15)).normalized()
                inward = V((-p.x, -p.y, 0)) * 0.16
                C.limb(p, p + up * 0.24 + inward, 0.045, 0.003, iron, sub=0, verts=5)
        C.limb((-0.82, 0, 0.04), (0.82, 0, 0.04), 0.05, 0.05, rust, sub=0, verts=8)
        for s in (-1, 1):
            C.ball((s * 0.68, 0, 0.07), 0.11, rust, sub=2)
        bpy.ops.mesh.primitive_cylinder_add(radius=0.2, depth=0.06, location=(0, 0, 0.09))
        bpy.context.object.data.materials.append(rust)
        C.ball((0, 0, 0.13), 0.06, red, sub=2)
        # 땅에 박은 사슬
        for i in range(5):
            bpy.ops.mesh.primitive_torus_add(major_radius=0.07, minor_radius=0.022, location=(0.86 + i * 0.1, 0.02 * (i % 2), 0.05), rotation=(math.pi / 2 * (i % 2), 0, 0))
            bpy.context.object.data.materials.append(iron)
        shot('fx_trap_shut' if shut else 'fx_trap_open', 150, 104, 72, foot=46, side=False)


@job
def fx_orbit():
    """몸 둘레를 도는 것들: 갈비뼈·정강이뼈·해골 (뼈 갑옷)"""
    begin()
    bone = bonemat()
    pts = [V((math.cos(a) * 0.5, 0, math.sin(a) * 0.5)) for a in [math.radians(20 + i * 20) for i in range(8)]]
    for i, (p, q) in enumerate(zip(pts, pts[1:])):
        C.limb(p, q, 0.075 - i * 0.004, 0.02 if i == 6 else 0.075 - (i + 1) * 0.004, bone, sub=0, verts=8)
        C.ball(p, 0.078 - i * 0.004, bone, sub=2)
    shot('fx_bone_rib', 56, 56, 44, foot=18)
    begin()
    bone = bonemat()
    C.limb((-0.42, 0, -0.1), (0.42, 0, 0.1), 0.06, 0.06, bone, verts=10)
    for s in (-1, 1):
        for d in (-1, 1):
            C.ball((s * 0.47 - d * 0.02, 0, s * 0.11 + d * 0.075), 0.095, bone, sub=2)
    shot('fx_bone_long', 60, 30, 44)
    begin()
    bone = bonemat()
    hole = mat('hole', (0.015, 0.01, 0.008), rough=1.0)
    C.ball((0, 0, 0.12), 0.4, bone, scale=(1, 1.1, 0.95), sub=3)
    C.ball((0, -0.12, -0.16), 0.27, bone, scale=(1, 1, 0.8), sub=3)
    box((0, -0.16, -0.36), (0.32, 0.36, 0.16), bone, 0.05)
    for s in (-1, 1):
        C.ball((s * 0.16, -0.36, 0.03), 0.115, hole, scale=(1, 0.7, 1.05), sub=2)
        C.ball((s * 0.29, -0.2, -0.12), 0.1, bone, sub=2)
    C.ball((0, -0.4, -0.13), 0.05, hole, scale=(1, 0.8, 1.5), sub=2)
    for i in range(5):
        box((-0.12 + i * 0.06, -0.345, -0.35), (0.016, 0.03, 0.14), hole, 0)
    shot('fx_bone_skull', 52, 56, 46)


@job
def fx_thorns():
    """가시 오라: 발밑을 두르는 가시덩굴 고리 (게임 쿼터뷰)"""
    begin(side=False, exposure=0.7)
    vine = mat('vine', (0.2, 0.13, 0.08), rough=0.8, noise_scale=14, noise_mix=0.6, dark=0.35, bump=0.7)
    tip = mat('tip', (0.62, 0.5, 0.38), rough=0.45, noise_scale=14, noise_mix=0.4, dark=0.45, bump=0.3)
    rnd = random.Random(5)
    N = 64
    for k in range(3):
        ph = k * math.tau / 3
        P = []
        for i in range(N):
            a = i / N * math.tau
            r = 1.62 + math.cos(a * 7 + ph) * 0.1 + rnd.uniform(-0.02, 0.02)
            P.append(V((math.cos(a) * r, math.sin(a) * r, 0.12 + math.sin(a * 7 + ph) * 0.09)))
        for i in range(N):
            C.limb(P[i], P[(i + 1) % N], 0.05, 0.05, vine, sub=0, verts=7)
            if (i + k) % 3 == 0:
                a = i / N * math.tau
                out = V((math.cos(a), math.sin(a), 0)) * rnd.choice((1, 1, -0.7))
                d = (out * 0.8 + V((rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), rnd.uniform(0.5, 1.2)))).normalized()
                C.limb(P[i], P[i] + d * rnd.uniform(0.26, 0.42), 0.045, 0.003, tip, sub=0, verts=5)
    shot('fx_thorns', 360, 200, 82, foot=92, side=False)


@job
def fx_shield():
    """신성 방패: 도는 황금 방패"""
    begin(exposure=0.9)
    gold = mat('gold', (0.8, 0.5, 0.14), rough=0.3, noise_scale=12, noise_mix=0.35, dark=0.45, bump=0.2)
    steel = mat('steel', (0.5, 0.47, 0.42), rough=0.35, noise_scale=12, noise_mix=0.35, dark=0.5, bump=0.2)
    rune = glow('rune', (1.0, 0.85, 0.45), 2.4)

    def plate(s, y, m, th):
        out = []
        for i in range(9):
            t = i / 8
            out.append((0.62 * s * (1 - 2 * t), 0.72 * s + 0.09 * s * math.sin(t * math.pi)))
        for i in range(1, 12):
            t = i / 12
            a = math.pi * t
            out.append((-0.62 * s * math.cos(a) * (1 - 0.12 * math.sin(a)), 0.1 * s - 0.98 * s * math.sin(a) ** 0.85))
        vs = [(x, y - 0.12 * (1 - (x / (0.62 * s)) ** 2), z) for x, z in out] + [(0, y - 0.2, 0)]
        c = len(vs) - 1
        me = bpy.data.meshes.new('p')
        me.from_pydata(vs, [], [(i, (i + 1) % c, c) for i in range(c)])
        o = bpy.data.objects.new('p', me)
        bpy.context.scene.collection.objects.link(o)
        me.materials.append(m)
        sm = o.modifiers.new('s', 'SOLIDIFY')
        sm.thickness = th
        return o
    plate(1.0, 0.0, gold, 0.1)
    plate(0.84, -0.09, steel, 0.05)
    box((0, -0.34, -0.02), (0.1, 0.06, 1.0), rune, 0.01)
    box((0, -0.34, 0.2), (0.62, 0.06, 0.1), rune, 0.01)
    shot('fx_shield', 76, 96, 54)


for k, f in JOBS.items():
    if not ONLY or k in ONLY:
        f()
print('DONE')
