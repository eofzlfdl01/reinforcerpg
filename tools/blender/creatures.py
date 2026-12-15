# 몹·보스 그림 (그림체 B: 입체감 + 외곽선). 한 마리당 한 장 (게임이 좌우 뒤집기·흔들기로 움직임을 낸다).
# 2차 시도: 부위(머리·가슴·갈비·팔다리 마디·발톱·이빨)를 따로 만들어 조립, 머리는 정점을 깎아 얼굴을 만든다.
# 그림 틀에 꽉 차게 카메라를 자동으로 맞춘다 (발이 게임 발 위치에 오도록).
# blender --background --factory-startup --python tools/blender/creatures.py -- <출력폴더> [이름...]

import math
import os
import random
import sys

import bpy
import bmesh
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import style  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.abspath('blender_out')
ONLY = set(argv[1:])
os.makedirs(OUT, exist_ok=True)

# 카메라 쪽 = Blender 각도 -45°. 정면에 가깝게 살짝 화면 오른쪽으로 (게임이 좌우 뒤집기)
FACE = math.radians(-22)


# ───────────── 재질 ─────────────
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


def skin(name, base, blotch=(0.22, 0.04, 0.03), blotch_amt=0.35, scale=9, bump=0.9):
    """살갗: 얼룩진 기본색 + 군데군데 검붉은 상처·멍"""
    m = style.material(name, base, noise_scale=scale, noise_mix=0.6, dark=0.45, bump=bump)
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    old = bsdf.inputs['Base Color'].links[0].from_socket
    n = nt.nodes.new('ShaderNodeTexNoise')
    n.inputs['Scale'].default_value = scale * 0.6
    n.inputs['Detail'].default_value = 6
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 1 - blotch_amt
    ramp.color_ramp.elements[1].position = 1 - blotch_amt + 0.08
    nt.links.new(n.outputs['Fac'], ramp.inputs['Fac'])
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    nt.links.new(old, mix.inputs[6])
    mix.inputs[7].default_value = (*blotch, 1)
    nt.links.new(ramp.outputs['Color'], mix.inputs['Factor'])
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.6
    return m


# ───────────── 부위 도우미 ─────────────
def displace(obj, strength, size, kind='CLOUDS', seed=0):
    t = bpy.data.textures.new(f'd{seed}_{obj.name}', kind)
    t.noise_scale = size
    m = obj.modifiers.new('Displace', 'DISPLACE')
    m.texture = t
    m.strength = strength
    m.mid_level = 0.5
    return m


def smooth(o, sub=2):
    if sub:
        s = o.modifiers.new('Sub', 'SUBSURF')
        s.levels = sub
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.shade_smooth()
    o.select_set(False)
    return o


def ball(p, r, mat, scale=(1, 1, 1), sub=1, rough=0.0, seed=0):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=p, segments=16, ring_count=10)
    o = bpy.context.object
    o.scale = scale
    if rough:
        displace(o, rough, r * 0.6, seed=seed)
    o.data.materials.append(mat)
    return smooth(o, sub)


def limb(a, b, r1, r2, mat, sub=1, verts=10):
    """a→b 원뿔대 (팔·다리 마디·발톱·이빨)"""
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = 'QUATERNION'
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    o.data.materials.append(mat)
    return smooth(o, sub)


def chain(points, radii, mat, joints=True):
    """점들을 원뿔대로 잇고 마디에 공 (근육·관절). 마디 공이 없으면 원뿔대를 조금씩 겹쳐 끊기지 않게"""
    for i in range(len(points) - 1):
        a, b = Vector(points[i]), Vector(points[i + 1])
        ext = (b - a).normalized() * radii[i + 1] * 0.8
        limb(a - ext * 0.5, b + ext, radii[i], radii[i + 1], mat, sub=0 if not joints else 1)
        if joints:
            ball(points[i + 1], radii[i + 1] * 1.08, mat, sub=1)


def claws(hand, direction, mat, n=3, length=0.09, spread=0.035, r=0.014):
    d = Vector(direction).normalized()
    side = d.cross(Vector((0, 0, 1))).normalized()
    for k in range(n):
        off = side * ((k - (n - 1) / 2) * spread)
        tip = Vector(hand) + off + d * length + Vector((0, 0, -length * 0.5))
        limb(Vector(hand) + off, tip, r, 0.001, mat, sub=0, verts=6)


def sculpt_head(p, r, mat, jaw=0.35, brow=0.25, sockets=(0.18, 0.05), snout=0.0):
    """공 → 얼굴: 앞(+X)으로 턱을 빼고, 눈두덩을 세우고, 눈구멍을 판다"""
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=p, segments=24, ring_count=16)
    o = bpy.context.object
    for v in o.data.vertices:
        x, y, z = v.co.x / r, v.co.y / r, v.co.z / r
        # 턱: 앞쪽 아래를 앞·아래로
        if x > 0 and z < 0.1:
            v.co.x += jaw * r * x * (0.1 - z)
            v.co.z -= jaw * 0.6 * r * x * (0.1 - z)
        # 주둥이 (짐승)
        if snout and x > 0.3:
            v.co.x += snout * r * (x - 0.3) * 2
            v.co.z -= snout * 0.3 * r * (x - 0.3)
        # 눈두덩: 앞쪽 위 가로 띠를 앞으로
        if x > 0.4 and 0.15 < z < 0.45:
            v.co.x += brow * r * (x - 0.4)
        # 눈구멍: 양쪽 눈 자리를 안으로
        for sy in (1, -1):
            d = math.dist((x, y, z), (0.82, 0.38 * sy, 0.12))
            if d < 0.38:
                v.co -= v.co.normalized() * (sockets[0] * r * (1 - d / 0.38))
        # 정수리를 약간 납작하게
        if z > 0.6:
            v.co.z -= 0.15 * r * (z - 0.6)
    o.data.materials.append(mat)
    return smooth(o, 1)


def teeth(center, width, n, mat, length=0.035, down=True, r=0.009):
    c = Vector(center)
    for k in range(n):
        y = (k - (n - 1) / 2) * (width / max(1, n - 1))
        base = c + Vector((0, y, 0))
        tip = base + Vector((0.005, 0, -length if down else length))
        limb(base, tip, r, 0.0008, mat, sub=0, verts=5)


def eye(p, r, color, strength=10):
    strength = min(strength, 1.6)  # 너무 밝으면 하얗게 날아감 (색이 보이게)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=p, segments=10, ring_count=6)
    e = bpy.context.object
    e.data.materials.append(emission('eye', color, strength))
    e.visible_shadow = False
    return e


def unify(mat_name, voxel=0.012, bump=0.006, seed=0):
    """같은 재질 부위를 하나로 합쳐 녹인다 (관절 공 경계 없이 한 덩어리 몸)"""
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0].name.startswith(mat_name)]
    if len(objs) < 2:
        return
    for o in objs:
        bpy.context.view_layer.objects.active = o
        for m in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    r = o.modifiers.new('Remesh', 'REMESH')
    r.mode = 'VOXEL'
    r.voxel_size = voxel
    sm = o.modifiers.new('Smooth', 'SMOOTH')
    sm.factor = 0.6
    sm.iterations = 4
    if bump:
        displace(o, bump, 0.03, seed=seed)
    bpy.ops.object.shade_smooth()
    o.select_set(False)
    return o


def face_dir(face=None):
    """만든 것 전부 카메라 쪽(살짝 오른쪽)을 보게 돌린다"""
    FACE_ = FACE if face is None else face
    c, s = math.cos(FACE_), math.sin(FACE_)
    for o in bpy.context.scene.objects:
        if o.type == 'MESH' and o.name != 'ShadowCatcher':
            x, y = o.location.x, o.location.y
            o.location.x, o.location.y = x * c - y * s, x * s + y * c
            if o.rotation_mode == 'QUATERNION':
                from mathutils import Quaternion
                o.rotation_quaternion = Quaternion((0, 0, 1), FACE_) @ o.rotation_quaternion
            else:
                o.rotation_euler.z += FACE_


# ───────────── 생물 ─────────────
BONE = None


def ghoul():
    """구울: 구부정한 썩은 시체. 긴 팔, 갈고리 손톱, 드러난 갈비, 벌어진 입"""
    flesh = skin('gflesh', (0.17, 0.2, 0.1), blotch=(0.18, 0.04, 0.03), blotch_amt=0.32)
    bone = style.material('gbone', (0.45, 0.42, 0.34), noise_mix=0.4, dark=0.6, bump=0.3)
    dark = style.material('gmouth', (0.04, 0.01, 0.01), noise_mix=0.1)
    # 몸통: 골반 → 배(홀쭉) → 가슴(앞으로 숙임)
    ball((0, 0, 0.56), 0.13, flesh, scale=(0.9, 1.2, 0.8))
    ball((0.05, 0, 0.72), 0.12, flesh, scale=(0.75, 1.0, 1.0))
    ball((0.12, 0, 0.9), 0.17, flesh, scale=(0.85, 1.15, 0.9), rough=0.02)
    # 등뼈 돌기
    for k in range(5):
        ball((0.0 - 0.02 * k, 0, 0.98 - k * 0.09), 0.025, bone, sub=0)
    # 갈비뼈: 가슴 앞에 가로 활
    for k in range(4):
        z = 0.95 - k * 0.055
        for sy in (1, -1):
            limb((0.22, 0.02 * sy, z), (0.17, 0.14 * sy, z - 0.03), 0.012, 0.01, bone, sub=0, verts=6)
    # 머리: 앞으로 쭉 뺀 목
    limb((0.18, 0, 1.0), (0.27, 0, 1.06), 0.06, 0.05, flesh)
    sculpt_head((0.34, 0, 1.08), 0.11, flesh, jaw=0.5, brow=0.3)
    ball((0.42, 0, 1.0), 0.045, dark, scale=(0.6, 1.4, 0.8), sub=0)  # 벌린 입 안
    teeth((0.445, 0, 1.025), 0.07, 5, bone, length=0.03)
    teeth((0.44, 0, 0.975), 0.06, 4, bone, length=0.025, down=False)
    for sy in (1, -1):
        eye((0.42, 0.04 * sy, 1.1), 0.02, (1.0, 0.25, 0.05), 12)
    # 팔: 길고 앞으로 늘어짐
    for sy in (1, -1):
        sh = (0.14, 0.2 * sy, 0.96)
        el = (0.24, 0.28 * sy, 0.7)
        wr = (0.36, 0.26 * sy, 0.46)
        ball(sh, 0.07, flesh)
        chain([sh, el, wr], [0.06, 0.045, 0.035], flesh)
        claws(wr, (1, 0.1 * sy, -0.6), bone, n=3, length=0.11, spread=0.03)
    # 다리: 구부정
    for sy in (1, -1):
        hip = (0.0, 0.1 * sy, 0.52)
        kn = (0.12, 0.13 * sy, 0.3)
        an = (-0.02, 0.13 * sy, 0.07)
        chain([hip, kn, an], [0.075, 0.05, 0.035], flesh)
        limb(an, (0.12, 0.14 * sy, 0.02), 0.035, 0.02, flesh)
        claws((0.12, 0.14 * sy, 0.03), (1, 0, -0.1), bone, n=3, length=0.05, spread=0.025, r=0.01)
    unify('gflesh', 0.011, seed=1)
    face_dir()


def wolf():
    """굶주린 늑대: 앙상한 몸, 곤두선 털, 으르렁대는 주둥이"""
    fur = skin('wfur', (0.09, 0.08, 0.07), blotch=(0.04, 0.035, 0.03), blotch_amt=0.4, scale=24, bump=1.2)
    bone = style.material('wbone', (0.55, 0.52, 0.45), noise_mix=0.3)
    dark = style.material('wmouth', (0.12, 0.02, 0.02), noise_mix=0.1)
    ball((-0.3, 0, 0.48), 0.13, fur, scale=(1.1, 0.9, 0.95), rough=0.03)  # 엉덩이
    ball((-0.05, 0, 0.5), 0.13, fur, scale=(1.3, 0.8, 0.85), rough=0.03)  # 홀쭉한 배
    ball((0.2, 0, 0.53), 0.17, fur, scale=(1.0, 0.9, 1.0), rough=0.04)  # 가슴
    # 곤두선 등털
    for k in range(7):
        x = 0.25 - k * 0.08
        limb((x, 0, 0.64 - abs(x) * 0.15), (x - 0.04, 0, 0.74 - abs(x) * 0.15), 0.03, 0.002, fur, sub=0, verts=5)
    limb((0.3, 0, 0.6), (0.42, 0, 0.68), 0.09, 0.08, fur)  # 목
    sculpt_head((0.48, 0, 0.72), 0.12, fur, jaw=0.2, brow=0.3, snout=0.8)
    ball((0.6, 0, 0.64), 0.035, dark, scale=(1.3, 0.9, 0.6), sub=0)
    teeth((0.62, 0, 0.665), 0.05, 4, bone, length=0.025)
    for sy in (1, -1):
        eye((0.55, 0.04 * sy, 0.73), 0.014, (1.0, 0.7, 0.15), 12)
        limb((0.46, 0.05 * sy, 0.76), (0.44, 0.07 * sy, 0.86), 0.03, 0.002, fur, sub=0, verts=6)  # 귀
        # 다리
        chain([(0.22, 0.08 * sy, 0.42), (0.26, 0.09 * sy, 0.2), (0.27, 0.09 * sy, 0.03)], [0.055, 0.035, 0.03], fur)
        chain([(-0.32, 0.08 * sy, 0.4), (-0.2, 0.09 * sy, 0.22), (-0.3, 0.09 * sy, 0.03)], [0.07, 0.04, 0.03], fur)
    chain([(-0.42, 0, 0.52), (-0.6, 0, 0.45), (-0.72, 0, 0.32)], [0.045, 0.035, 0.015], fur, joints=False)
    unify('wfur', 0.011, bump=0.012, seed=2)
    face_dir(math.radians(30))  # 짐승은 옆모습에 가깝게


def forest_horror():
    """숲의 타락자 (1장 보스): 썩은 고목이 일어선 괴물. 갈라진 줄기 얼굴, 이빨 박힌 아가리, 가지 팔과 갈퀴, 뿌리 다리"""
    bark = skin('hbark', (0.2, 0.12, 0.06), blotch=(0.06, 0.1, 0.03), blotch_amt=0.4, scale=14, bump=1.4)
    moss = style.material('hmoss', (0.1, 0.16, 0.07), noise_scale=12, noise_mix=0.6, dark=0.4, bump=0.8)
    dark = style.material('hmaw', (0.03, 0.01, 0.0), noise_mix=0.1)
    bone = style.material('hbone', (0.5, 0.46, 0.36), noise_mix=0.4, dark=0.6, bump=0.3)
    # 줄기 몸통: 아래 넓고 위로 갈수록 비틀림
    trunk = limb((0, 0, 0.35), (0.05, 0, 1.75), 0.42, 0.3, bark, sub=2, verts=12)
    displace(trunk, 0.06, 0.25, seed=5)
    ball((0.05, 0, 1.75), 0.3, bark, scale=(1, 1.05, 0.7), rough=0.06)
    # 아가리: 줄기 앞쪽에 어두운 구멍 + 이빨
    ball((0.33, 0, 1.15), 0.17, dark, scale=(0.5, 1.2, 1.0), sub=1)
    teeth((0.4, 0, 1.3), 0.26, 7, bone, length=0.09, r=0.022)
    teeth((0.4, 0, 1.0), 0.22, 6, bone, length=0.08, down=False, r=0.02)
    # 눈: 갈라진 틈 속 초록 빛
    for sy in (1, -1):
        ball((0.33, 0.13 * sy, 1.5), 0.06, dark, scale=(0.5, 1.2, 0.7), sub=0)
        eye((0.36, 0.13 * sy, 1.5), 0.035, (0.45, 1.0, 0.25), 14)
    # 이끼
    for k in range(6):
        a = k / 6 * math.pi * 2
        ball((math.cos(a) * 0.32, math.sin(a) * 0.32, 1.85 + (k % 2) * 0.05), 0.12, moss, scale=(1, 1, 0.5), rough=0.05, seed=k)
    # 가지 팔: 위로 치켜든 갈퀴 손
    for sy in (1, -1):
        sh = (0.05, 0.32 * sy, 1.55)
        el = (0.2, 0.62 * sy, 1.85)
        hd = (0.35, 0.72 * sy, 2.25)
        chain([sh, el, hd], [0.11, 0.075, 0.05], bark)
        for k in range(4):
            a = (k - 1.5) * 0.35
            tip = (hd[0] + 0.12 + 0.05 * k, hd[1] + math.sin(a) * 0.18 * sy, hd[2] + 0.18 + math.cos(a) * 0.08)
            limb(hd, tip, 0.04, 0.025, bark, sub=0, verts=6)
    # 뿌리 다리: 여러 갈래로 땅을 움켜쥠
    for k in range(6):
        a = k / 6 * math.pi * 2 + 0.3
        mid = (math.cos(a) * 0.45, math.sin(a) * 0.45, 0.25)
        end = (math.cos(a) * 0.75, math.sin(a) * 0.75, 0.0)
        chain([(math.cos(a) * 0.25, math.sin(a) * 0.25, 0.45), mid, end], [0.15, 0.1, 0.06], bark, joints=False)
    unify('hbark', 0.022, bump=0.02, seed=5)
    face_dir()


# 키: (만들기, 가로, 세로 = 게임 1배 크기, 발 위치 originY)
JOBS = {
    'ghoul': (ghoul, 52, 60, 0.95),
    'wolf': (wolf, 64, 40, 0.92),
    'boss_forestHorror': (forest_horror, 100, 125, 0.95),
}


def fit_camera(w, h, oy, margin=2):
    """만든 물체가 그림 틀에 꽉 차게 카메라를 맞춘다 (발 = 아래에서 h*(1-oy) 픽셀)"""
    sc = bpy.context.scene
    s = sc.get('res_scale', 1.0)
    sc.render.resolution_x = int(round(w * s))
    sc.render.resolution_y = int(round(h * s))
    bpy.ops.object.camera_add(rotation=(math.radians(60), 0, math.radians(45)))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    sc.camera = cam
    rot = cam.matrix_world.to_3x3()
    right, up, fwd = rot @ Vector((1, 0, 0)), rot @ Vector((0, 1, 0)), rot @ Vector((0, 0, -1))
    dg = bpy.context.evaluated_depsgraph_get()
    us, ts = [], []
    for o in sc.objects:
        if o.type != 'MESH' or o.name == 'ShadowCatcher' or o.hide_render:
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = o.matrix_world
        for v in me.vertices:
            p = mw @ v.co
            us.append(p.dot(right))
            ts.append(p.dot(up))
        ev.to_mesh_clear()
    foot = h * (1 - oy)
    upp = max((max(ts) - min(ts)) / (h - foot - margin), (max(us) - min(us)) / (w - 2 * margin))
    cam.data.ortho_scale = upp * max(w, h)
    uc = (min(us) + max(us)) / 2
    tc = min(ts) - foot * upp + (h / 2) * upp
    cam.location = right * uc + up * tc - fwd * 30
    return cam


if __name__ == '__main__':
    for key, (build, w, h, oy) in JOBS.items():
        if ONLY and key not in ONLY:
            continue
        style.reset()
        style.setup_render(4.0, samples=48, outline=True)
        # 몹은 색이 살아 있게 (AgX는 채도를 깎아 회색이 됨) + 배경보다 조금 밝게
        bpy.context.scene.view_settings.view_transform = 'Standard'
        bpy.context.scene.view_settings.exposure = 0.25
        style.add_lights()
        style.add_shadow_catcher(8)
        build()
        fit_camera(w, h, oy)
        # 4배로 찍어 절반 → 게임 몹 그림과 같은 2배 해상도
        style.render_to(os.path.join(OUT, f'{key}.png'), final_scale=0.5)
    print('DONE')
