# 플레이어 캐릭터 (사람 모델 + 무기를 손에 쥔 채 움직이는 그림 묶음). 유저 결정: 캐릭터도 NPC처럼 사람 모델로.
# 몸: Quaternius CC0 (human.py) / 동작: Quaternius Universal Animation Library 1·2 (CC0, 같은 뼈대)
# 무기는 오른손 뼈에 붙이고, 양손 무기는 왼손이 자루를 잡도록 자동으로 끌어당긴다 (IK).
# 방향 2개(오른쪽 아래 = 앞, 오른쪽 위 = 뒤)만 찍고 게임에서 좌우 뒤집기로 4방향.
#
# blender --background --factory-startup --python tools/blender/hero.py -- <출력폴더> <Quaternius 폴더> <동작1.glb> <동작2.glb> <직업> [test]

import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import creatures as C  # noqa: E402
import style  # noqa: E402
from human import bone_pos, build_person, set_root  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, Q, ANIM1, ANIM2, CLS = argv[:5]
TEST = 'test' in argv[5:]
# peek: 동작마다 첫 장면만 크게 (자세·방향 확인용)
PEEK = 'peek' in argv[5:]
os.makedirs(OUT, exist_ok=True)
set_root(Q)

# 그림 한 칸 (게임 1배 픽셀). 2배로 저장 → 게임에서 절반 크기로
FRAME_W, FRAME_H, FOOT = 112, 124, 16
# 1 단위(미터)당 픽셀: 사람 키가 마을 NPC와 비슷하게 (약 64px)
PXU = 41
# 방향: 오른쪽 아래(앞모습 3/4), 오른쪽 위(뒷모습 3/4). 오른손 무기는 앞모습일 때 화면 왼쪽에 보임
DIRS = {'f': 135, 'b': 225}
for a in argv[5:]:
    if a.startswith('dirs='):  # 각도 시험: dirs=45,315
        DIRS = {f'a{v}': int(v) for v in a[5:].split(',')}
ONLY_ANIM = next((a[5:] for a in argv[5:] if a.startswith('anim=')), None)

# 직업별 모습·무기·동작 (동작 이름: 동작 묶음 안 이름, 몇 장)
CLASSES = {
    'berserker': dict(
        # 캐릭터 특징 (유저: 우락부락한 근육질, 방어구를 걸쳐도 야생 느낌): 웃통 벗은 맨 팔·가슴, 긴 머리·수염,
        # 짐승 털 어깨걸이, 가슴을 가로지르는 가죽 띠, 두꺼운 허리띠, 가죽 팔 보호대, 이빨 목걸이
        person=dict(g='Male', outfit='Peasant', drop=('Body', 'Arms'), bare=('spine', 'clavicle', 'upperarm', 'lowerarm'),
                    hair='Hair_Long', beard=True, hair_col=(0.2, 0.1, 0.05), cloth=(0.5, 0.4, 0.32), skin=(0.78, 0.58, 0.45)),
        gear='wild',
        weapon='greataxe', tier=1, twohand=True,
        # 나중에: smash = Sword_Heavy_Combo 끝 내려찍기, leapSlam = Sword_Regular_C (UAL2)
        anims=[('idle', 'Sword_Idle', 6), ('walk', 'Jog_Fwd_Loop', 8), ('attack', 'TreeChopping_Loop', 8)],
    ),
}


# ───────────── 무기 ─────────────
def mat(name, color, rough=0.7, metal=0.0, noise=12):
    m = style.material(name, color, rough=rough, noise_scale=noise, noise_mix=0.5, bump=0.8)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = metal
    if 'Specular IOR Level' in b.inputs:
        b.inputs['Specular IOR Level'].default_value = 0.35 if metal else 0.08  # 가죽·털은 번들거리지 않게 (회색으로 떠 보임)
    return m


def slab(points, thick, m, name):
    """XZ 평면 다각형을 두께만큼 세운 판 (도끼날 등)"""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in points]
    bm.faces.new(vs)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location.y = thick / 2
    o.data.materials.append(m)
    return o


def build_greataxe(tier):
    """양손 도끼: 자루는 +Z 방향, 원점 = 오른손 잡는 곳. 단계가 오를수록 크고 무섭게 (지금은 1단계 벌목 도끼)"""
    wood = mat('axewood', (0.14, 0.08, 0.04))
    iron = mat('axeiron', (0.12, 0.12, 0.13), rough=0.55, metal=0.6, noise=18)
    parts = []
    parts.append(C.limb(Vector((0, 0, -0.32)), Vector((0, 0, 0.86)), 0.022, 0.02, wood, sub=0, verts=8))
    # 날: 자루 끝쪽 한쪽 날
    blade = [(0.015, 0.62), (0.2, 0.56), (0.3, 0.66), (0.31, 0.82), (0.22, 0.9), (0.015, 0.8)]
    parts.append(slab(blade, 0.025, iron, 'blade'))
    # 쇠 고리 (날 고정)
    parts.append(C.limb(Vector((0, 0, 0.6)), Vector((0, 0, 0.82)), 0.032, 0.032, iron, sub=0, verts=8))
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    w = bpy.context.object
    w.name = 'weapon'
    return w


WEAPONS = {'greataxe': build_greataxe}


def to_bone(o, arm, bone):
    """지금 자리 그대로 뼈에 붙임 (동작을 따라 움직임)"""
    bpy.context.view_layer.update()
    mw = o.matrix_world.copy()
    o.parent = arm
    o.parent_type = 'BONE'
    o.parent_bone = bone
    o.matrix_world = mw


def gear_wild(arm):
    """광전사 야생 장비 (차렷 T자 자세에서 만들고 뼈에 붙임). 앞 = -Y"""
    fur = mat('g_fur', (0.17, 0.1, 0.05), rough=0.95, noise=45)
    leather = mat('g_leather', (0.12, 0.065, 0.03), noise=16)
    iron = mat('g_iron', (0.1, 0.1, 0.11), rough=0.6, metal=0.5)
    tooth = mat('g_tooth', (0.42, 0.37, 0.28), noise=20)
    neck = bone_pos(arm, 'neck_01')
    chest = bone_pos(arm, 'spine_03')
    pelvis = bone_pos(arm, 'pelvis')
    for side in ('l', 'r'):
        sh = bone_pos(arm, f'upperarm_{side}')
        # 어깨 털 (둥글게 부푼 털가죽)
        o = C.ball(sh + Vector((0, 0.01, 0.06)), 0.1, fur, scale=(1.35, 1.15, 0.75), sub=2)
        C.displace(o, 0.035, 0.035)
        to_bone(o, arm, f'clavicle_{side}')
        # 가죽 팔 보호대 + 쇠 띠
        a, b = bone_pos(arm, f'lowerarm_{side}'), bone_pos(arm, f'lowerarm_{side}', tail=True)
        p0, p1 = a + (b - a) * 0.35, a + (b - a) * 0.9
        o = C.limb(p0, p1, 0.048, 0.042, leather, sub=0, verts=10)
        to_bone(o, arm, f'lowerarm_{side}')
        o = C.limb(p0 + (p1 - p0) * 0.45, p0 + (p1 - p0) * 0.55, 0.052, 0.052, iron, sub=0, verts=10)
        to_bone(o, arm, f'lowerarm_{side}')
    # 등에 늘어진 털가죽
    o = C.ball(neck + Vector((0, 0.11, -0.1)), 0.13, fur, scale=(1.45, 0.45, 0.9), sub=2)
    C.displace(o, 0.035, 0.035)
    to_bone(o, arm, 'spine_03')
    # 가슴을 가로지르는 가죽 띠 (왼 어깨 → 오른 허리)
    o = C.limb(chest + Vector((0.13, -0.14, 0.12)), pelvis + Vector((-0.12, -0.15, 0.14)), 0.03, 0.03, leather, sub=0, verts=6)
    o.scale = (1.0, 0.45, 1.0)
    to_bone(o, arm, 'spine_02')
    # 두꺼운 허리띠 (바지와 맨몸 사이를 덮음)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.045, location=pelvis + Vector((0, 0, 0.1)))
    o = bpy.context.object
    o.scale = (1.05, 0.85, 1.4)
    o.data.materials.append(leather)
    to_bone(o, arm, 'pelvis')
    # 이빨 목걸이
    for k in range(-3, 4):
        a = math.radians(k * 16)
        p = neck + Vector((math.sin(a) * 0.11, -math.cos(a) * 0.11 - 0.02, -0.1 - abs(k) * 0.008))
        o = C.limb(p, p + Vector((0, -0.01, -0.05)), 0.012, 0.002, tooth, sub=0, verts=6)
        to_bone(o, arm, 'spine_03')


GEAR = {'wild': gear_wild}


def attach_weapon(arm, w, twohand):
    """오른손 뼈에 붙임: 자루가 주먹을 가로지르게. 양손이면 왼손을 자루 아래쪽으로 끌어당김"""
    pb = arm.pose.bones['hand_r']
    bm = arm.matrix_world @ pb.matrix
    x, y, z = (bm.to_3x3() @ Vector((1, 0, 0))).normalized(), (bm.to_3x3() @ Vector((0, 1, 0))).normalized(), (bm.to_3x3() @ Vector((0, 0, 1))).normalized()
    # 손바닥 가운데: 손뼈 시작에서 손가락 쪽으로 조금
    grip = bm.translation + y * 0.08 + x * 0.0
    shaft = z  # 자루 방향 (손 로컬 Z = 주먹을 가로지름)
    fwd = y
    side = shaft.cross(fwd).normalized()
    rot = Matrix((side, fwd, shaft)).transposed()  # 무기 로컬 X·Y·Z → 세상
    w.matrix_world = Matrix.Translation(grip) @ rot.to_4x4()
    mw = w.matrix_world.copy()
    w.parent = arm
    w.parent_type = 'BONE'
    w.parent_bone = 'hand_r'
    w.matrix_world = mw
    if not twohand:
        return None
    e = bpy.data.objects.new('grip_l', None)
    bpy.context.scene.collection.objects.link(e)
    ik = arm.pose.bones['lowerarm_l'].constraints.new('IK')
    ik.target = e
    ik.chain_count = 2
    ik.use_tail = True
    return (w, e, ik)


# 왼손이 잡는 곳: 오른손에서 자루 아래쪽으로 (무기 로컬)
LEFT_GRIP = Vector((0, 0, -0.24))


def pose_frame(arm, act, frame, grip):
    """장면 하나 맞추기: 왼손 IK 를 끈 채 자세를 잡고 → 무기 위 잡을 곳을 계산 → IK 켜서 왼손을 붙인다"""
    if grip:
        grip[2].mute = True
    play(arm, act, frame)
    bpy.context.view_layer.update()
    if grip:
        w, e, ik = grip
        e.location = w.matrix_world @ LEFT_GRIP
        ik.mute = False
        bpy.context.view_layer.update()


# ───────────── 동작 ─────────────
def load_actions():
    """동작 묶음 두 개를 읽어 동작만 남기고 물체는 지운다"""
    for p in (ANIM1, ANIM2):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=p)
        for o in [o for o in bpy.data.objects if o not in before]:
            bpy.data.objects.remove(o, do_unlink=True)


def find_action(name):
    for a in bpy.data.actions:
        if a.name == name or a.name.startswith(name + '.'):
            return a
    raise KeyError(name)


def play(arm, act, frame):
    ad = arm.animation_data or arm.animation_data_create()
    if ad.action != act:
        ad.action = act
        if hasattr(ad, 'action_slot') and act.slots and ad.action_slot is None:
            ad.action_slot = act.slots[0]
    bpy.context.scene.frame_set(int(round(frame)))


def camera():
    sc = bpy.context.scene
    s = sc.get('res_scale', 1.0)
    sc.render.resolution_x = int(FRAME_W * s)
    sc.render.resolution_y = int(FRAME_H * s)
    bpy.ops.object.camera_add(rotation=(math.radians(60), 0, math.radians(45)))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(FRAME_W, FRAME_H) / PXU
    rot = cam.matrix_world.to_3x3()
    up, fwd = rot @ Vector((0, 1, 0)), rot @ Vector((0, 0, -1))
    # 발(원점)이 그림 아래에서 FOOT 픽셀 위
    shift = FRAME_H / 2 - FOOT
    cam.location = -fwd * 30 + up * (shift / PXU)
    sc.camera = cam


def render_class(key):
    d = CLASSES[key]
    style.reset()
    # 최종: 2배 크기로 바로 찍음 (4배로 찍어 줄이면 한 장에 2분 — 너무 느림)
    style.setup_render(3.0 if PEEK else 1.0 if TEST else 2.0, samples=12 if TEST or PEEK else 16, outline=True)
    sc = bpy.context.scene
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = 0.45  # 플레이어는 배경보다 밝게
    style.add_lights()
    style.add_shadow_catcher(8)
    load_actions()
    arm = build_person(d['person'])
    if d.get('gear'):
        GEAR[d['gear']](arm)
    arm.rotation_mode = 'XYZ'
    # 무기를 붙일 때는 기본 서기 자세에서
    play(arm, find_action(d['anims'][0][1]), find_action(d['anims'][0][1]).frame_range[0])
    bpy.context.view_layer.update()
    w = WEAPONS[d['weapon']](d['tier'])
    grip = attach_weapon(arm, w, d.get('twohand', False))
    camera()
    frames = {}
    for name, act_name, n in d['anims']:
        if ONLY_ANIM and name != ONLY_ANIM:
            continue
        act = find_action(act_name)
        f0, f1 = act.frame_range
        for dk, turn in DIRS.items():
            arm.rotation_euler.z = C.FACE + math.radians(turn)
            row = []
            for i in (range(0, n, max(1, n // 2)) if PEEK else range(n)):
                pose_frame(arm, act, f0 + (f1 - f0) * i / n, grip)
                path = os.path.join(OUT, 'frames', f'{key}_{name}_{dk}_{i}.png')
                style.render_to(path, final_scale=1.0)
                row.append(path)
            frames[(name, dk)] = row
    return d, frames


def sheet(key, d, frames):
    """한 장으로 모으기: 줄 = 동작×방향 (idle 앞, idle 뒤, walk 앞 …), 칸 = 장면"""
    rows = [(name, dk) for name, _, _ in d['anims'] for dk in DIRS]
    cols = max(len(v) for v in frames.values())
    first = bpy.data.images.load(frames[rows[0]][0])
    fw, fh = first.size
    canvas = np.zeros((fh * len(rows), fw * cols, 4), np.float32)
    for r, rk in enumerate(rows):
        for c, p in enumerate(frames[rk]):
            im = bpy.data.images.load(p)
            px = np.array(im.pixels[:], dtype=np.float32).reshape(fh, fw, 4)[::-1]
            canvas[r * fh:(r + 1) * fh, c * fw:(c + 1) * fw] = px
            a = px[..., 3]
            if max(a[0].max(), a[-1].max(), a[:, 0].max(), a[:, -1].max()) > 0.2:
                print('CLIP', rk, c)  # 그림이 칸 밖으로 잘림
    out = bpy.data.images.new('sheet', canvas.shape[1], canvas.shape[0], alpha=True)
    out.pixels = canvas[::-1].ravel()
    out.filepath_raw = os.path.join(OUT, f'hero_{key}.png')
    out.file_format = 'PNG'
    out.save()
    print('SHEET', out.filepath_raw, fw, fh, 'rows', [f'{a}_{b}:{len(frames[(a, b)])}' for a, b in rows])


d, frames = render_class(CLS)
if not PEEK:
    sheet(CLS, d, frames)
print('DONE')
