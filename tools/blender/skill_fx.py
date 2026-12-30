# 플레이어 스킬에 쓰는 물건: 심판의 망치 · 운석 · 얼음 창 · 뼈 창 · 뼈 조각 · 뼈 가시 · 화살 · 덫 · 도는 뼈 · 가시덩굴 · 방패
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
TEST = 'test' in A[2:]          # 모양만 몇 장 보기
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


def spin_smear(name, span=26, n=18, fall=1.6):
    """빙빙 도는 물건을 어둡고 닳은 쇠로 가라앉히고, 돌아온 쪽(시계 반대 방향)으로 span 도만큼 번지게.
    (유저: 망치가 너무 또렷해서 게임과 안 어울린다) 빛나는 문양만 은은한 금빛으로 남음"""
    import numpy as np
    path = os.path.join(OUT, name + '.png')
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    p = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1].copy()
    p[..., :3] *= p[..., 3:]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    c = (w - 1) / 2

    def rot(q, deg):
        t = math.radians(deg)
        dx, dy = xx - c, yy - c
        u, v = c + dx * math.cos(t) - dy * math.sin(t), c + dx * math.sin(t) + dy * math.cos(t)
        u0, v0 = np.floor(u).astype(int), np.floor(v).astype(int)
        fu, fv = (u - u0)[..., None], (v - v0)[..., None]

        def g(a, b):
            ok = (a >= 0) & (a < w) & (b >= 0) & (b < h)
            return np.where(ok[..., None], q[np.clip(b, 0, h - 1), np.clip(a, 0, w - 1)], 0)
        return (g(u0, v0) * (1 - fu) + g(u0 + 1, v0) * fu) * (1 - fv) + (g(u0, v0 + 1) * (1 - fu) + g(u0 + 1, v0 + 1) * fu) * fv

    def blur(q, s):
        k = np.exp(-(np.arange(-6, 7) / s) ** 2 / 2)
        k /= k.sum()
        for ax in (0, 1):
            q = np.apply_along_axis(lambda m: np.convolve(m, k, 'same'), ax, q)
        return q

    def smear(q):
        ws = [math.exp(-fall * i / n) for i in range(n)]
        return sum(rot(q, span * i / n) * a for i, a in enumerate(ws)) / sum(ws)
    lum = p[..., :3].max(2, keepdims=True)
    a = p.copy()
    a[..., :3] = (p[..., :3] * .45 + lum * np.array([.55, .47, .38]) * .55) * .8
    a = smear(blur(a, .55))
    a[..., :3] *= 1.15
    a = np.clip(a * 1.35, 0, 1)
    a[..., :3] = np.minimum(a[..., :3], a[..., 3:])
    rune = np.clip((lum - .88) / .1, 0, 1) * p[..., 3:]
    q = smear(blur(rune, .8)) * 1.5 + blur(rune, 2.6) * .7
    a[..., :3] += q * np.array([1, .66, .24])
    a[..., 3:] = np.clip(a[..., 3:] + q * .8, 0, 1)
    a = np.clip(a, 0, 1)
    a[..., :3] = np.clip(a[..., :3] / np.clip(a[..., 3:], 1e-4, 1), 0, 1)
    o = bpy.data.images.new('smear', w, h, alpha=True)
    o.colorspace_settings.name = 'Non-Color'
    o.alpha_mode = 'STRAIGHT'
    o.pixels = a[::-1].astype(np.float32).ravel()
    o.filepath_raw, o.file_format = path, 'PNG'
    o.save()


@job
def fx_hammer():
    """심판의 망치: 어두운 강철 전투 망치에 금테와 빛나는 문양 (예전: 온통 금빛이라 장난감 같았음)"""
    begin(outline=False, exposure=0.75)
    steel = mat('steel', (0.105, 0.105, 0.115), rough=0.42, noise_scale=9, noise_mix=0.7, dark=0.35, bump=0.8)
    gold = mat('gold', (0.44, 0.26, 0.07), rough=0.35, noise_scale=16, noise_mix=0.5, dark=0.35, bump=0.4)
    hide = mat('hide', (0.13, 0.07, 0.035), rough=0.8, noise_scale=20, noise_mix=0.5, dark=0.4, bump=0.7)
    rune = glow('rune', (1.0, 0.72, 0.26), 3.2)
    z = 0.5

    def ring(x, r, d, m, n=8):
        bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=d, location=(x, 0, z), rotation=(math.radians(22.5), math.radians(90), 0))
        o = bpy.context.object
        o.data.materials.append(m)
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments = 0.02, 2
        return o
    # 팔각 머리: 가운데가 잘록하고 치는 면이 넓음
    ring(0, 0.2, 0.36, steel)
    for s in (-1, 1):
        C.limb((s * 0.15, 0, z), (s * 0.4, 0, z), 0.19, 0.29, steel, sub=0, verts=8)
        ring(s * 0.4, 0.305, 0.07, gold)
        ring(s * 0.52, 0.29, 0.2, steel)
        ring(s * 0.635, 0.25, 0.05, steel)
    # 위아래 뾰족한 장식
    C.limb((0, 0, z + 0.16), (0, 0, z + 0.46), 0.09, 0.004, steel, sub=0, verts=6)
    ring(0, 0.215, 0.09, gold)
    # 앞면 문양
    box((0, -0.225, z + 0.005), (0.035, 0.03, 0.27), rune, 0.004)
    box((0, -0.225, z + 0.045), (0.15, 0.03, 0.035), rune, 0.004)
    for s in (-1, 1):
        box((s * 0.52, -0.285, z), (0.028, 0.02, 0.2), rune, 0.004)
    # 자루: 가죽을 감음
    C.limb((0, 0, z - 0.16), (0, 0, -1.0), 0.05, 0.045, steel, sub=0, verts=10)
    for i in range(9):
        q = -0.35 - i * 0.068
        C.limb((0, 0, q), (0, 0, q - 0.055), 0.066, 0.06, hide, sub=0, verts=10)
    for q in (0.27, -0.28, -0.98):
        C.limb((0, 0, q), (0, 0, q - 0.05), 0.075, 0.075, gold, sub=0, verts=10)
    C.limb((0, 0, -1.02), (0, 0, -1.14), 0.075, 0.02, steel, sub=0, verts=8)
    shot('fx_hammer', 128, 128, 58)
    spin_smear('fx_hammer')


@job
def fx_meteor():
    """검은 바위. 떨어지는 쪽(왼쪽 아래)만 달아올라 있고 위는 식은 돌 (온통 금이 간 옛 모습은 기린 무늬 같았음)"""
    begin(outline=False, exposure=-0.1)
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


def icemats():
    """짙은 얼음: 어두운 남색 → 옅은 하늘색 다섯 단계 (유저: 하얗게 떠서 너무 밝다)"""
    out = []
    for k, col in enumerate(((0.012, 0.03, 0.06), (0.03, 0.08, 0.14), (0.06, 0.17, 0.27), (0.14, 0.32, 0.45), (0.42, 0.66, 0.78))):
        m = bpy.data.materials.new(f'ice{k}')
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        e = nt.nodes.new('ShaderNodeEmission')
        e.inputs['Color'].default_value = (*col, 1)
        nt.links.new(e.outputs[0], nt.nodes.new('ShaderNodeOutputMaterial').inputs['Surface'])
        out.append(m)
    return out


def dash_smear(name, px=9, soft=.4):
    """날아가는 물건: 뒤쪽(왼쪽)으로 살짝 끌린 번짐 + 윤곽을 부드럽게"""
    import numpy as np
    path = os.path.join(OUT, name + '.png')
    im = bpy.data.images.load(path)
    im.colorspace_settings.name = 'Non-Color'
    w, h = im.size
    p = np.array(im.pixels[:], np.float32).reshape(h, w, 4)
    p[..., :3] *= p[..., 3:]
    k = np.exp(-(np.arange(-4, 5) / soft) ** 2 / 2)
    k /= k.sum()
    for ax in (0, 1):
        p = np.apply_along_axis(lambda m: np.convolve(m, k, 'same'), ax, p)
    ws = np.exp(-np.arange(px * 2) / (px * .6))
    tail = sum(np.pad(p, ((0, 0), (0, q), (0, 0)))[:, q:] * a for q, a in enumerate(ws)) / ws.sum()
    p = np.clip(p * .9 + tail * .3, 0, 1)
    p[..., :3] = np.clip(p[..., :3] / np.clip(p[..., 3:], 1e-4, 1), 0, 1)
    o = bpy.data.images.new('dash', w, h, alpha=True)
    o.colorspace_settings.name = 'Non-Color'
    o.alpha_mode = 'STRAIGHT'
    o.pixels = p.astype(np.float32).ravel()
    o.filepath_raw, o.file_format = path, 'PNG'
    o.save()


def splinter(a, b, w, mats, rnd, sides=5, flat=0.7):
    """깨져 나온 얼음 조각: 각진 면이 불규칙하고, 뒤는 부러졌고, 앞은 뾰족. 깎인 면마다 밝기를 따로 칠함"""
    a, b = V(a), V(b)
    d = b - a
    q = V((1, 0, 0)).rotation_difference(d.normalized())
    ts = (0, rnd.uniform(0.1, 0.2), rnd.uniform(0.36, 0.5), rnd.uniform(0.64, 0.76))
    rs = (0.55, 0.95, 1.0, 0.62)
    vs, fs = [], []
    for t, r in zip(ts, rs):
        for k in range(sides):
            g = k / sides * math.tau + rnd.uniform(-0.28, 0.28)
            z = w * r * rnd.uniform(0.72, 1.15)
            back = rnd.uniform(-0.09, 0.05) * d.length if t == 0 else rnd.uniform(-0.03, 0.03) * d.length
            vs.append(a + q @ V((t * d.length + back, math.cos(g) * z * flat, math.sin(g) * z)))
    n = len(ts)
    vs += [a + q @ V((d.length * 0.03, 0, 0)), b]
    for t in range(n - 1):
        for k in range(sides):
            k2 = (k + 1) % sides
            x = (t * sides + k, t * sides + k2, (t + 1) * sides + k2, (t + 1) * sides + k)
            fs += [(x[0], x[1], x[2]), (x[0], x[2], x[3])] if rnd.random() < 0.5 else [(x[0], x[1], x[3]), (x[1], x[2], x[3])]
    for k in range(sides):
        fs += [(k, n * sides, (k + 1) % sides), ((n - 1) * sides + k, (n - 1) * sides + (k + 1) % sides, n * sides + 1)]
    me = bpy.data.meshes.new('ice')
    me.from_pydata(vs, [], fs)
    for m in mats:
        me.materials.append(m)
    o = bpy.data.objects.new('ice', me)
    bpy.context.scene.collection.objects.link(o)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    L = V((0.25, -0.35, 0.9)).normalized()
    for f in bm.faces:
        v = max(0, f.normal.dot(L) * 0.5 + 0.5) ** 1.7 * 0.8 + rnd.uniform(-0.12, 0.2)
        f.material_index = min(len(mats) - 1, max(0, int(v * len(mats))))
    bm.to_mesh(me)
    return o


@job
def fx_iceshard():
    """얼음 파편: 꿰뚫고 나가는 길고 날카로운 얼음 칼날"""
    begin(outline=False, exposure=-0.1)
    ice = icemats()
    rnd = random.Random(11)
    splinter((-0.8, 0, 0), (1.25, 0, 0.0), 0.15, ice, rnd, 5)
    splinter((-0.98, -0.07, 0.09), (0.3, -0.06, 0.17), 0.07, ice, rnd, 4)
    splinter((-0.9, -0.06, -0.09), (0.55, -0.05, -0.12), 0.06, ice, rnd, 4)
    shot('fx_iceshard', 150, 52, 60)
    dash_smear('fx_iceshard', 11)


@job
def fx_frostbolt():
    """서리 화살: 거친 얼음 조각 뭉치 (예전: 파이어볼을 파랗게 칠한 것이라 파란 불처럼 보였음)"""
    begin(outline=False, exposure=-0.1)
    ice = icemats()
    rnd = random.Random(23)
    splinter((-0.4, 0, 0), (0.66, 0, 0.0), 0.19, ice, rnd, 5, 0.9)
    # 길이가 제각각인 조각들이 나란히 엉겨 붙음
    for z, y, x0, x1, lean, w in ((0.1, -0.06, -0.3, 0.3, 0.13, 0.085), (-0.1, -0.08, -0.46, 0.2, -0.12, 0.08), (0.03, 0.06, -0.62, -0.08, 0.16, 0.06)):
        splinter((x0, y, z), (x1, y, z + lean), w, ice, rnd, 5)
    shot('fx_frostbolt', 100, 56, 66)
    dash_smear('fx_frostbolt', 9)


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


def shard_mesh(prof, m, thick=0.5, ridge=0.0, y=0.0):
    """납작하게 쪼개진 뼈: prof = [(x, 위, 아래)]. 가운데가 볼록하고 가장자리는 날"""
    vs, fs = [], []
    for x, up, dn in prof:
        mid = (up + dn) / 2 + ridge * (up - dn)
        w = max(0.002, (up - dn) * thick)
        vs += [(x, y, up), (x, y - w, mid), (x, y, dn), (x, y + w * 0.6, mid)]
    for i in range(len(prof) - 1):
        for k in range(4):
            j = (k + 1) % 4
            fs.append((i * 4 + k, i * 4 + j, i * 4 + 4 + j, i * 4 + 4 + k))
    fs += [(0, 1, 2, 3), tuple(len(vs) - 1 - k for k in range(4))]
    me = bpy.data.meshes.new('shard')
    me.from_pydata(vs, [], fs)
    me.update()
    o = bpy.data.objects.new('shard', me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(m)
    return o


@job
def fx_bonespear():
    """뼈 창: 길게 쪼개진 뼈 여러 개가 겹쳐 하나의 날카로운 촉으로 모인다. 뒤쪽은 길이가 제각각인 부러진 결 (유저: 예전 등뼈 모양이 이상함)"""
    begin(exposure=0.5)
    bone = bonemat('bone', (0.62, 0.55, 0.41))
    mid = bonemat('bonemid', (0.44, 0.37, 0.26))
    dark = bonemat('bonedark', (0.23, 0.18, 0.12))
    # 뒤에 깔린 어두운 결 → 앞의 밝은 결 (y 가 작을수록 앞)
    shard_mesh([(-1.62, 0.1, 0.085), (-1.3, 0.15, 0.03), (-0.6, 0.15, -0.02), (0.3, 0.08, -0.04)], dark, y=0.1)
    shard_mesh([(-1.38, -0.115, -0.13), (-1.05, -0.03, -0.17), (-0.4, 0.0, -0.17), (0.35, 0.02, -0.1)], dark, y=0.08)
    shard_mesh([(-1.5, 0.005, -0.012), (-1.1, 0.05, -0.05), (-0.3, 0.09, -0.07), (0.5, 0.09, -0.06)], mid, y=0.02)
    shard_mesh([(-1.02, 0.175, 0.165), (-0.75, 0.16, 0.07), (-0.1, 0.13, 0.02), (0.55, 0.07, 0.0)], bone, y=-0.04)
    shard_mesh([(-0.78, -0.15, -0.16), (-0.5, -0.06, -0.15), (0.05, -0.02, -0.13), (0.55, 0.0, -0.07)], bone, y=-0.05)
    # 촉: 날이 이 빠진 긴 칼날
    shard_mesh([(0.0, 0.09, -0.07), (0.22, 0.2, -0.16), (0.36, 0.15, -0.19), (0.44, 0.175, -0.13), (0.72, 0.12, -0.13), (0.78, 0.13, -0.095), (1.15, 0.06, -0.06), (1.74, 0.002, -0.002)], bone, thick=0.42, ridge=0.08, y=-0.09)
    # 뒤로 누운 가시
    shard_mesh([(-0.2, 0.42, 0.405), (0.02, 0.3, 0.22), (0.3, 0.16, 0.05)], bone, y=-0.02)
    shard_mesh([(-0.12, -0.36, -0.375), (0.08, -0.2, -0.28), (0.36, -0.06, -0.16)], mid, y=0.0)
    shot('fx_bonespear', 216, 56, 61)


@job
def fx_boneshard():
    """뼈 조각 세 가지: 뼈 폭풍에서 내 둘레를 돌고, 뼈 창에서 떨어져 나간다"""
    P = [
        [(-0.62, 0.05, 0.03), (-0.5, 0.12, -0.05), (-0.36, 0.1, -0.09), (0.0, 0.11, -0.05), (0.35, 0.03, -0.07), (0.68, -0.09, -0.1)],
        [(-0.5, 0.13, 0.11), (-0.4, 0.1, -0.03), (-0.44, -0.08, -0.1), (-0.1, 0.09, -0.12), (0.2, 0.06, -0.07), (0.54, 0.005, -0.005)],
        [(-0.42, -0.02, -0.04), (-0.3, 0.1, -0.06), (0.0, 0.16, 0.02), (0.25, 0.09, 0.02), (0.44, -0.07, -0.08)],
    ]
    for v, prof in enumerate(P):
        begin(exposure=0.5)
        bone = bonemat('bone', (0.6, 0.53, 0.4))
        dark = bonemat('bonedark', (0.25, 0.2, 0.14))
        shard_mesh(prof, bone, thick=0.5, ridge=0.1)
        shard_mesh([(x * 0.8 - 0.06, u - 0.05, d - 0.02) for x, u, d in prof[:4]], dark, y=0.06)
        shot(f'fx_boneshard_{v}', 84, 40, 54)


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


def plate(s, y, m, th):
    """가운데가 불룩한 방패 판 (옆에서 볼 때 -Y 가 앞)"""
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


@job
def fx_shield():
    """신성 방패: 도는 황금 방패"""
    begin(exposure=0.9)
    gold = mat('gold', (0.8, 0.5, 0.14), rough=0.3, noise_scale=12, noise_mix=0.35, dark=0.45, bump=0.2)
    steel = mat('steel', (0.5, 0.47, 0.42), rough=0.35, noise_scale=12, noise_mix=0.35, dark=0.5, bump=0.2)
    rune = glow('rune', (1.0, 0.85, 0.45), 2.4)
    plate(1.0, 0.0, gold, 0.1)
    plate(0.84, -0.09, steel, 0.05)
    box((0, -0.34, -0.02), (0.1, 0.06, 1.0), rune, 0.01)
    box((0, -0.34, 0.2), (0.62, 0.06, 0.1), rune, 0.01)
    shot('fx_shield', 76, 96, 54)


# ───────────── 여러 장짜리 (게임 쿼터뷰로 찍어 한 장에 모음) ─────────────
RT, FR = V((1, 1, 0)).normalized(), V((1, -1, 0)).normalized()     # 화면 오른쪽, 보는 사람 쪽


def sheet(name, frames, cols, q=90):
    """한 장씩 찍은 그림(이름_번호)을 격자 한 장 webp 로 (왼쪽 → 오른쪽, 위 → 아래)"""
    import numpy as np
    ims = []
    for i in range(frames):
        im = bpy.data.images.load(os.path.join(OUT, f'{name}_{i}.png'), check_existing=False)
        w, h = im.size
        ims.append(np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1])
        bpy.data.images.remove(im)
    rows = math.ceil(frames / cols)
    page = np.zeros((rows * h, cols * w, 4), np.float32)
    for i, a in enumerate(ims):
        y, x = divmod(i, cols)
        page[y * h:(y + 1) * h, x * w:(x + 1) * w] = a
    o = bpy.data.images.new(name, cols * w, rows * h, alpha=True)
    o.pixels = page[::-1].ravel()
    o.file_format = 'WEBP'
    o.filepath_raw = os.path.join(OUT, name + '.webp')
    o.save(quality=q)
    print('SHEET', name, cols * w, rows * h, os.path.getsize(o.filepath_raw) // 1024, 'KB', flush=True)


def ground():
    """땅: 속에 묻힌 것을 가린다"""
    bpy.ops.mesh.primitive_plane_add(size=30)
    bpy.context.object.is_holdout = True


def turn(M):
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            o.matrix_world = M @ o.matrix_world


@job
def fx_flyshield():
    """돌아오는 방패: 비스듬히 누워 도는 강철 방패, 금테와 모난 십자"""
    from mathutils import Matrix
    n = 12
    for i in range(n):
        begin(exposure=0.75, side=False)
        gold = mat('gold', (0.5, 0.3, 0.08), rough=0.32, noise_scale=12, noise_mix=0.4, dark=0.4, bump=0.3)
        steel = mat('steel', (0.2, 0.2, 0.215), rough=0.36, noise_scale=9, noise_mix=0.6, dark=0.4, bump=0.6)
        rune = glow('rune', (1.0, 0.72, 0.28), 1.1)
        plate(0.84, 0.0, gold, 0.1)
        plate(0.72, -0.09, steel, 0.06)
        box((0, -0.3, -0.04), (0.13, 0.05, 0.92), gold, 0.02)
        box((0, -0.3, 0.17), (0.6, 0.05, 0.13), gold, 0.02)
        box((0, -0.335, -0.04), (0.05, 0.03, 0.8), rune, 0.006)
        box((0, -0.335, 0.17), (0.48, 0.03, 0.05), rune, 0.006)
        flat = Matrix.Rotation(math.radians(-90), 4, 'X')
        tip = Matrix.Rotation(math.radians(24), 4, RT)
        if (tip @ V((0, 0, 1))).dot(FR) < 0:
            tip = tip.inverted()
        turn(tip @ Matrix.Rotation(-math.tau * i / n, 4, 'Z') @ flat @ Matrix.Translation((0, 0.08, 0.06)))
        shot(f'fx_flyshield_{i}', 116, 92, 62, side=False)
    sheet('fx_flyshield', n, 6)


def bone_hand(kind, up, curl, spread, dirt):
    """땅에서 솟은 해골 팔: up = 땅 위로 나온 만큼(0 = 다), curl = 손가락을 오므린 정도"""
    from mathutils import Matrix
    rnd = random.Random(70 + kind)
    bone = bonemat('bone', (0.52, 0.47, 0.36))
    old = bonemat('boneold', (0.3, 0.25, 0.17))
    soil = mat('soil', (0.075, 0.06, 0.045), rough=1.0, noise_scale=9, noise_mix=0.6, dark=0.4, bump=0.9)
    # 손바닥이 보는 쪽(가운데 쪽이면서 앞이나 뒤로 비스듬히)과 손의 너비 방향
    N = (RT * 0.62 + FR * (0.78 if kind == 0 else -0.78)).normalized()
    W = V((0, 0, 1)).cross(N).normalized()
    Z = V((0, 0, 1))
    lean = (Z + RT * (0.26 if kind == 0 else 0.34) + W * 0.05).normalized()
    b = V((0, 0, up)) - RT * 0.16
    at = lambda h, w=0.0, n=0.0: b + lean * h + W * w + N * n
    for q, r in ((1, 0.05), (-1, 0.038)):       # 팔뚝의 두 뼈: 가운데가 벌어지고 양 끝이 굵다
        pts = [at(-0.5, 0.05 * q), at(0.0, 0.075 * q), at(0.34, 0.07 * q), at(0.66, 0.045 * q)]
        for (p, o), (r0, r1) in zip(zip(pts, pts[1:]), ((r * 1.2, r * 0.85), (r * 0.85, r * 0.8), (r * 0.8, r * 1.15))):
            C.limb(p, o, r0, r1, bone, sub=0, verts=8)
        C.ball(at(0.67, 0.05 * q), r * 1.45, bone, scale=(1, 1, 0.8), sub=2)
    for i in range(7):                          # 손목뼈
        C.ball(at(0.735 + 0.055 * (i % 2), -0.105 + i * 0.035, rnd.uniform(-0.015, 0.015)), rnd.uniform(0.036, 0.046), old if i % 3 == 1 else bone, sub=1)
    for i in range(4):                          # 손가락 넷
        w = -0.12 + i * 0.08
        fan = (i - 1.5) * spread
        d = (lean + W * fan * 0.45).normalized()
        p = at(0.8, w * 0.75)
        k = p + d * (0.27 - abs(i - 1.4) * 0.022)
        C.limb(p, k, 0.03, 0.026, bone, sub=0, verts=7)
        C.ball(k, 0.041, bone, sub=1)
        L = (0.215, 0.15, 0.135)
        base = W * fan
        a = 0.12
        for j in range(3):
            a += curl * (0.72, 0.85, 0.6)[j] * rnd.uniform(0.9, 1.1)
            v = (lean * math.cos(a) + N * math.sin(a) + base * max(0, math.cos(a)) * 0.9).normalized()
            q = k + v * L[j] * (1 - 0.1 * abs(i - 1.4))
            C.limb(k, q, 0.027 - j * 0.003, 0.021 if j < 2 else 0.004, bone if j < 2 else old, sub=0, verts=7)
            if j < 2:
                C.ball(q, 0.031 - j * 0.004, bone, sub=1)
            k = q
    k = at(0.78, 0.13)                          # 엄지
    a = 0.5
    for j, L in enumerate((0.17, 0.15, 0.13)):
        a += curl * 0.45
        v = (lean * 0.62 + W * (0.85 - curl * 0.35) * math.cos(a) + N * math.sin(a)).normalized()
        q = k + v * L
        C.limb(k, q, 0.03 - j * 0.004, 0.022 if j < 2 else 0.004, bone if j < 2 else old, sub=0, verts=7)
        if j < 2:
            C.ball(q, 0.032, bone, sub=1)
        k = q
    for i in range(13):                         # 들린 흙덩이
        a = i / 13 * math.tau + rnd.uniform(-0.2, 0.2)
        r = (0.2 + rnd.uniform(-0.03, 0.09)) * (0.6 + 0.4 * dirt)
        c = C.ball(V((math.cos(a) * r, math.sin(a) * r, -0.02)) - RT * 0.16, rnd.uniform(0.05, 0.1) * dirt, soil, sub=2)
        C.displace(c, 0.05, 0.09, seed=i)
    ground()


@job
def fx_bonehand():
    """죽음의 손아귀: 두 가지 손, 저마다 솟음 5 · 움켜쥠 2 · 가라앉음 3"""
    F = [(-1.28, 0.9, 0.1, 0.5), (-0.78, 0.55, 0.3, 0.8), (-0.3, 0.2, 0.55, 1), (-0.02, 0.06, 0.62, 1), (0.03, 0.02, 0.6, 1), (-0.03, 0.62, 0.34, 1), (-0.1, 1.12, 0.12, 1), (-0.45, 1.15, 0.1, 1), (-0.85, 1.15, 0.1, 0.9), (-1.25, 1.15, 0.1, 0.75)]
    for kind in range(2):
        for i, (up, curl, spread, dirt) in enumerate(F):
            begin(exposure=0.95, side=False)
            bone_hand(kind, up, curl, spread, dirt)
            shot(f'fx_bonehand_{kind * len(F) + i}', 104, 132, 74, foot=20, side=False)
    sheet('fx_bonehand', 2 * len(F), 5)


def blood_mat(solid):
    """앞날은 뜨겁게 붉고 뒤로 갈수록 검붉다가 찢기며 옅어진다. 색은 꼭짓점의 k (0 앞날 → 1 뒤끝), n (결)"""
    m = bpy.data.materials.new('blood' + str(solid))
    m.use_nodes = True
    m.surface_render_method = 'BLENDED' if not solid else 'DITHERED'
    nt = m.node_tree
    L = nt.links.new
    b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = 0.42
    b.inputs['Specular IOR Level'].default_value = 0.04
    if solid:
        b.inputs['Base Color'].default_value = (0.11, 0.003, 0.004, 1)
        b.inputs['Emission Color'].default_value = (0.3, 0.008, 0.006, 1)
        b.inputs['Emission Strength'].default_value = 0.25
        return m
    at = nt.nodes.new('ShaderNodeVertexColor')
    at.layer_name = 'k'
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    L(at.outputs['Color'], sep.inputs[0])

    def ramp(stops, src):
        r = nt.nodes.new('ShaderNodeValToRGB')
        e = r.color_ramp.elements
        e[0].position, e[0].color = stops[0]
        e[1].position, e[1].color = stops[-1]
        for p, c in stops[1:-1]:
            e.new(p).color = c
        L(src, r.inputs[0])
        return r
    base = ramp([(0, (0.2, 0.02, 0.01, 1)), (0.22, (0.09, 0.002, 0.003, 1)), (1, (0.012, 0.0, 0.001, 1))], sep.outputs[0])
    emi = ramp([(0, (1.0, 0.34, 0.16, 1)), (0.07, (0.7, 0.045, 0.02, 1)), (0.24, (0.26, 0.005, 0.005, 1)), (0.55, (0.09, 0.001, 0.002, 1)), (1, (0.012, 0, 0, 1))], sep.outputs[0])
    L(base.outputs[0], b.inputs['Base Color'])
    L(emi.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1.0
    L(sep.outputs[1], b.inputs['Alpha'])
    return m


def blood_blade(d, ph):
    """초승달 모양 핏물: d = 날아가는 쪽, ph = 일렁임 (0~1)"""
    m, drop = blood_mat(False), blood_mat(True)
    side = V((0, 0, 1)).cross(d).normalized()
    up = V((0, 0, 1))
    A0, R = math.radians(80), 0.9
    T = ph * math.tau
    nu, nv = 260, 22
    vs, fs, cs = [], [], []

    def tear(u):
        """뒤쪽이 얼마나 길게 찢겼나 (결마다 다름)"""
        x = (u + 1) * 0.5
        a = 0.5 + 0.5 * math.sin(x * 31 + 1.1 + math.sin(x * 9 + T) * 0.7)
        c = 0.5 + 0.5 * math.sin(x * 57 + 4.0 - T)
        e = 0.5 + 0.5 * math.sin(x * 113 + 2.0 + T * 2)
        return 0.5 + 0.75 * a ** 3 + 0.34 * c ** 2 + 0.16 * e
    # 화면에서 언제나 넓게 보이게: 멀어질 때는 앞날을, 다가올 때는 뒤끝을 들어 올린다
    away = -d.dot(FR)

    for i in range(nu + 1):
        u = -1 + 2 * i / nu
        t = max(0.0, 1 - u * u)
        w = 0.42 * t ** 0.8 * tear(u)
        a = u * A0
        for k in range(nv + 1):
            q = k / nv
            r = R - w * q
            # 살짝 세운 물결: 앞날이 위로 말려 올라가 옆으로 날 때도 얇은 선이 안 됨
            z = 0.2 * t ** 0.7 * ((1 - q) ** 1.3 * away if away > 0 else -away * q * 1.25)
            p = d * (math.cos(a) * r - 0.55) + side * math.sin(a) * r * 1.06 + up * z
            vs.append(p)
            # 날아가는 쪽으로 난 가는 결: 굵기가 다른 셋을 겹침
            n = 0.5 + 0.22 * math.sin(u * 47 + q * 2 + T) + 0.17 * math.sin(u * 83 - q * 3 - T * 2) + 0.11 * math.sin(u * 141 + 1.7)
            al = min(1, (1.12 - q) * 1.7) * min(1, t * 6)
            al *= 1 - min(1, max(0, q - 0.22) * 2.1) * (1 - min(1, n * n * 2.2)) * 0.85
            cs.append((min(1, max(0, q ** 0.85 + (n - 0.5) * 0.55 * min(1, q * 5))), max(0, al), 0, 1))
    for i in range(nu):
        for k in range(nv):
            c = i * (nv + 1) + k
            fs.append((c, c + 1, c + nv + 2, c + nv + 1))
    me = bpy.data.meshes.new('bl')
    me.from_pydata(vs, [], fs)
    ca = me.color_attributes.new('k', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(cs):
        ca.data[i].color = c
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new('bl', me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(m)
    rnd = random.Random(5)
    for i in range(12):                         # 뒤로 떨어져 나오는 방울
        u = -0.78 + 1.56 * i / 11 + rnd.uniform(-0.05, 0.05)
        t = 1 - u * u
        a = u * A0
        f = (ph + rnd.random()) % 1
        r = R - 0.42 * t ** 0.8 * tear(u) * rnd.uniform(0.75, 1.0)
        p = d * (math.cos(a) * r - 0.55 - 0.3 * f) + side * math.sin(a) * r * 1.06 + up * rnd.uniform(-0.03, 0.05)
        s = rnd.uniform(0.014, 0.034) * (1 - f * 0.6)
        C.limb(p, p - d * s * 3.2, s, s * 0.25, drop, sub=1, verts=8)


@job
def fx_blood():
    """피의 칼날: 화면에서 위(-90도) → 오른쪽 → 아래(90도) 아홉 방향, 저마다 일렁임 네 장. 왼쪽은 게임에서 뒤집음"""
    n, m = 9, 4
    for i in range(n):
        a = (i / (n - 1) - 0.5) * math.pi
        d = (RT * math.cos(a) + FR * 2 * math.sin(a)).normalized()
        for k in range(m):
            begin(outline=False, exposure=0.9, side=False)
            if TEST and (k or i % 4):
                continue
            blood_blade(d, k / m)
            shot(f'fx_blood_{i * m + k}', 170, 150, 84, side=False)
    if not TEST:
        sheet('fx_blood', n * m, m)


for k, f in JOBS.items():
    if not ONLY or k in ONLY:
        f()
print('DONE')
