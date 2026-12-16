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
# 쓰러지기(옆으로 눕기)·5단계 도끼 내려찍기(머리 위)가 잘리지 않게 넉넉히. 빈 곳은 아틀라스에서 잘라냄
FRAME_W, FRAME_H, FOOT = 160, 170, 46  # 앞으로 쓰러지면 발보다 아래로 넘어감
# 1 단위(미터)당 픽셀: 사람 키가 마을 NPC와 비슷하게 (약 64px)
PXU = 41
# 방향: 오른쪽 아래(앞모습 3/4), 오른쪽 위(뒷모습 3/4). 오른손 무기는 앞모습일 때 화면 왼쪽에 보임
DIRS = {'f': 135, 'b': 225}
for a in argv[5:]:
    if a.startswith('dirs='):  # 각도 시험: dirs=45,315
        DIRS = {f'a{v}': int(v) for v in a[5:].split(',')}
ONLY_ANIM = next((a[5:] for a in argv[5:] if a.startswith('anim=')), None)
# portrait: 캐릭터 선택·상태창용 정면 큰 그림 (유저: 정면, 더 크게, 숨쉬기 + 고르면 공격 동작). 서기·공격만, 3배 크기
PORTRAIT = 'portrait' in argv[5:]
# eevee: 빠른 그리기 (이 컴퓨터는 그래픽카드가 없어 Cycles 가 한 장에 8~14초). 바닥 그림자는 못 그려서 그림자 받이를 숨김 (게임이 발밑 그림자를 따로 그림)
EEVEE = 'eevee' in argv[5:]
# 정면 초상화: 카메라를 눈높이 가까이(위에서 12°) 낮추고, 캐릭터가 칸을 꽉 채우게 크게
CAM_TILT = 60
if PORTRAIT:
    DIRS = {'p': 90}
    FRAME_W, FRAME_H, FOOT, PXU, CAM_TILT = 200, 240, 24, 82, 78
PORTRAIT_ANIMS = ('idle', 'attack')
# 초상화는 차렷에 가까운 편한 서기 (유저: 정면 차렷), 도끼는 오른손에만 늘어뜨려 쥠
# 장 수를 늘려 부드럽게 (유저: 선택창·상태창 캐릭터는 12~16장). 서기는 한 바퀴 도는 동작이라 처음으로 이어짐
PORTRAIT_OVERRIDE = {'idle': dict(act='Idle_Loop', ik=False, rest=True, n=16), 'attack': dict(n=12)}

# 직업별 모습·무기·동작
#   anims: name = 게임에서 부르는 이름, act = 동작 묶음 안 이름, n = 장 수, span = 동작의 일부만 (0~1), ik = 양손 IK 쓸지
#   spin: 회전베기 — 한 자세로 몸을 한 바퀴 돌려 찍음 (방향 구분 없음)
CLASSES = {
    'berserker': dict(
        # 캐릭터 특징 (유저: 우락부락한 근육질, 방어구를 걸쳐도 야생 느낌): 웃통 벗은 맨 팔·가슴, 대머리·수염 (긴 머리 모델은 정수리가 비어 보여서 — 유저 결정),
        # 짐승 털 어깨걸이, 가슴을 가로지르는 가죽 띠, 두꺼운 허리띠, 가죽 팔 보호대, 이빨 목걸이
        person=dict(g='Male', outfit='Peasant', drop=('Body', 'Arms'), bare=('spine', 'clavicle', 'upperarm', 'lowerarm'),
                    hair=None, beard=True, hair_col=(0.2, 0.1, 0.05), cloth=(0.5, 0.4, 0.32), skin=(0.78, 0.58, 0.45)),
        gear='wild',
        weapon='greataxe', twohand=True,
        anims=[
            dict(name='idle', act='Sword_Idle', n=6),
            dict(name='walk', act='Jog_Fwd_Loop', n=8),
            dict(name='attack', act='TreeChopping_Loop', n=8),
            dict(name='smash', act='Sword_Heavy_Combo', n=8, span=(0.62, 1.0)),  # 끝의 땅 내려찍기
            dict(name='leap', act='Sword_Regular_C', n=8, span=(0.0, 0.75)),  # 뛰어들며 내려찍기 (도약·도약 강타)
            dict(name='hit', act='Hit_Chest', n=3),
            dict(name='death', act='Death01', n=6, ik=False),  # 쓰러질 땐 손을 놓음
        ],
        spin=dict(act='Sword_Regular_A', at=0.55, n=8),
    ),
}
TIERS = [1, 2, 3, 4, 5]
for a in argv[5:]:
    if a.startswith('tiers='):  # 시험: tiers=1,5
        TIERS = [int(v) for v in a[6:].split(',')]


# ───────────── 무기 ─────────────
def mat(name, color, rough=0.7, metal=0.0, noise=12):
    m = style.material(name, color, rough=rough, noise_scale=noise, noise_mix=0.5, bump=0.8)
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Metallic'].default_value = metal
    if 'Specular IOR Level' in b.inputs:
        b.inputs['Specular IOR Level'].default_value = 0.35 if metal else 0.08  # 가죽·털은 번들거리지 않게 (회색으로 떠 보임)
    return m


def glow(name, color, strength):
    """은은하게 빛나는 룬 (형광처럼 번쩍이지 않게 약하게)"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Emission Color'].default_value = (*color, 1)
    b.inputs['Emission Strength'].default_value = strength
    return m


def slab(points, thick, m, name, y=0.0):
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
    o.location.y = thick / 2 + y
    o.data.materials.append(m)
    return o


def blade(points, thick, m, edge_m, name):
    """도끼날 + 날 끝의 밝은 테두리 (조금 크고 얇은 판을 겹쳐 바깥 가장자리만 드러나게 — 어두운 바닥에서도 날 모양이 보이게)"""
    rim = [(x * 1.07, z) for x, z in points]
    return [slab(points, thick, m, name), slab(rim, thick * 0.45, edge_m, name + 'e')]


def join(parts, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    w = bpy.context.object
    w.name = name
    return w


def mirror(points):
    return [(-x, z) for x, z in points]


def build_greataxe(tier):
    """양손 도끼 5단계 (자루 = +Z, 원점 = 오른손 잡는 곳, 날 = +X). 단계가 오를수록 크고·어둡고·무섭게.
    1 벌목 도끼 → 2 거대 도끼 → 3 학살자의 도끼(양날) → 4 거인 살해자(초승달 + 뼈) → 5 종말의 도끼(검은 쇠 + 붉은 룬)
    색 (유저: 너무 까매서 게임에서 날이 안 보임 → 밝히고 단계마다 확실히 다르게): 1~2 닳은 쇠 · 3 푸르스름한 강철 · 4 은빛 · 5 검은 쇠.
    빠른 그리기(EEVEE)는 비출 배경이 없어 쇠 반짝임이 거의 안 보이므로 쇠 느낌을 약하게(metal 0.3) 하고 색 자체를 밝게"""
    wood = mat(f'axewood{tier}', (0.14, 0.08, 0.04) if tier < 3 else (0.07, 0.045, 0.03))
    iron_col = {1: (0.3, 0.29, 0.28), 2: (0.34, 0.33, 0.31), 3: (0.26, 0.31, 0.38), 4: (0.5, 0.5, 0.48), 5: (0.07, 0.06, 0.06)}[tier]
    edge_col = {1: (0.55, 0.53, 0.5), 2: (0.6, 0.58, 0.55), 3: (0.55, 0.62, 0.7), 4: (0.78, 0.78, 0.75), 5: (0.42, 0.38, 0.36)}[tier]
    iron = mat(f'axeiron{tier}', iron_col, rough=0.5, metal=0.3, noise=18)
    edge = mat(f'axeedge{tier}', edge_col, rough=0.35, metal=0.3, noise=30)
    leather = mat(f'axeleather{tier}', (0.1, 0.05, 0.025), noise=16)
    bone = mat(f'axebone{tier}', (0.4, 0.35, 0.26), noise=20)
    P = []
    if tier == 1:
        P.append(C.limb(Vector((0, 0, -0.32)), Vector((0, 0, 0.86)), 0.022, 0.02, wood, sub=0, verts=8))
        P += blade([(0.015, 0.62), (0.2, 0.56), (0.3, 0.66), (0.31, 0.82), (0.22, 0.9), (0.015, 0.8)], 0.025, iron, edge, 'b1')
        P.append(C.limb(Vector((0, 0, 0.6)), Vector((0, 0, 0.82)), 0.032, 0.032, iron, sub=0, verts=8))
    elif tier == 2:
        P.append(C.limb(Vector((0, 0, -0.34)), Vector((0, 0, 0.95)), 0.024, 0.022, wood, sub=0, verts=8))
        P.append(C.limb(Vector((0, 0, -0.12)), Vector((0, 0, 0.16)), 0.029, 0.029, leather, sub=0, verts=8))
        for z in (0.32, 0.52):
            P.append(C.limb(Vector((0, 0, z)), Vector((0, 0, z + 0.03)), 0.03, 0.03, iron, sub=0, verts=8))
        P += blade([(0.02, 0.62), (0.26, 0.52), (0.38, 0.66), (0.39, 0.86), (0.28, 0.97), (0.02, 0.86)], 0.03, iron, edge, 'b2')
        P.append(C.limb(Vector((0, 0, 0.6)), Vector((0, 0, 0.9)), 0.036, 0.036, iron, sub=0, verts=8))
    elif tier == 3:
        P.append(C.limb(Vector((0, 0, -0.36)), Vector((0, 0, 1.02)), 0.025, 0.023, wood, sub=0, verts=8))
        P.append(C.limb(Vector((0, 0, -0.12)), Vector((0, 0, 0.16)), 0.03, 0.03, leather, sub=0, verts=8))
        b3 = [(0.02, 0.64), (0.3, 0.56), (0.42, 0.72), (0.42, 0.9), (0.3, 1.0), (0.02, 0.92)]
        P += blade(b3, 0.03, iron, edge, 'b3r')
        P += blade(mirror(b3), 0.03, iron, edge, 'b3l')
        P.append(C.limb(Vector((0, 0, 0.62)), Vector((0, 0, 0.98)), 0.04, 0.04, iron, sub=0, verts=8))
        P.append(C.limb(Vector((0, 0, 1.0)), Vector((0, 0, 1.16)), 0.035, 0.002, iron, sub=0, verts=6))  # 위 가시
    elif tier == 4:
        P.append(C.limb(Vector((0, 0, -0.38)), Vector((0, 0, 1.08)), 0.027, 0.024, wood, sub=0, verts=8))
        for z in (-0.3, 0.2, 0.4):  # 뼈 고리
            P.append(C.limb(Vector((0, 0, z)), Vector((0, 0, z + 0.05)), 0.034, 0.034, bone, sub=0, verts=8))
        P.append(C.ball(Vector((0, 0, -0.42)), 0.045, bone, sub=1))  # 뼈 마개
        crescent = [(0.02, 0.58), (0.18, 0.5), (0.38, 0.46), (0.52, 0.6), (0.56, 0.84), (0.48, 1.06), (0.28, 1.08), (0.14, 0.99), (0.02, 0.95)]
        P += blade(crescent, 0.032, iron, edge, 'b4')
        P += blade([(-0.02, 0.7), (-0.28, 0.78), (-0.02, 0.88)], 0.03, iron, edge, 'b4s')  # 뒤 가시
        P.append(C.limb(Vector((0, 0, 0.56)), Vector((0, 0, 1.0)), 0.042, 0.042, iron, sub=0, verts=8))
    else:
        dark = mat('axeblack5', (0.03, 0.025, 0.025), rough=0.6, noise=16)
        rune = glow('axerune5', (0.5, 0.04, 0.02), 1.1)  # 유저: 번쩍이면 촌스러움 → 가늘게 (어두워서 안 보이던 것만큼만 또렷하게)
        P.append(C.limb(Vector((0, 0, -0.4)), Vector((0, 0, 1.12)), 0.028, 0.025, dark, sub=0, verts=8))
        P.append(C.limb(Vector((0, 0, -0.14)), Vector((0, 0, 0.18)), 0.033, 0.033, mat('axered5', (0.16, 0.02, 0.015), noise=14), sub=0, verts=8))
        jag = [(0.02, 0.56), (0.2, 0.44), (0.34, 0.5), (0.5, 0.42), (0.6, 0.62), (0.56, 0.78), (0.64, 0.94), (0.5, 1.1), (0.34, 1.04), (0.2, 1.12), (0.02, 0.98)]
        P += blade(jag, 0.034, iron, edge, 'b5r')
        P += blade(mirror(jag), 0.034, iron, edge, 'b5l')
        # 날에 새긴 가는 붉은 금 두 줄 (양면)
        for crack in ([(0.14, 0.7), (0.42, 0.62), (0.43, 0.65), (0.15, 0.73)], [(0.16, 0.86), (0.44, 0.92), (0.43, 0.95), (0.15, 0.89)]):
            for sy in (-0.02, 0.02):
                P.append(slab(crack, 0.004, rune, 'r5r', y=sy))
                P.append(slab(mirror(crack), 0.004, rune, 'r5l', y=sy))
        P.append(C.limb(Vector((0, 0, 0.54)), Vector((0, 0, 1.06)), 0.046, 0.046, dark, sub=0, verts=8))
        for sx in (-1, 1):  # 위 뿔
            P.append(C.limb(Vector((sx * 0.03, 0, 1.04)), Vector((sx * 0.12, 0, 1.24)), 0.03, 0.004, bone, sub=0, verts=6))
    return join(P, f'weapon{tier}')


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


def attach_weapons(arm, ws, twohand):
    """오른손 뼈에 붙임 (단계별 무기 모두 같은 자리): 자루가 주먹을 가로지르게. 양손이면 왼손을 자루 아래쪽으로 끌어당김"""
    pb = arm.pose.bones['hand_r']
    bm = arm.matrix_world @ pb.matrix
    x, y, z = (bm.to_3x3() @ Vector((1, 0, 0))).normalized(), (bm.to_3x3() @ Vector((0, 1, 0))).normalized(), (bm.to_3x3() @ Vector((0, 0, 1))).normalized()
    # 손바닥 가운데: 손뼈 시작에서 손가락 쪽으로 조금
    grip = bm.translation + y * 0.08 + x * 0.0
    shaft = z  # 자루 방향 (손 로컬 Z = 주먹을 가로지름)
    fwd = y
    side = shaft.cross(fwd).normalized()
    rot = Matrix((side, fwd, shaft)).transposed()  # 무기 로컬 X·Y·Z → 세상
    for w in ws:
        w.matrix_world = Matrix.Translation(grip) @ rot.to_4x4()
        mw = w.matrix_world.copy()
        w.parent = arm
        w.parent_type = 'BONE'
        w.parent_bone = 'hand_r'
        w.matrix_world = mw
    w = ws[0]
    if not twohand:
        return None
    e = bpy.data.objects.new('grip_l', None)
    bpy.context.scene.collection.objects.link(e)
    ik = arm.pose.bones['lowerarm_l'].constraints.new('IK')
    ik.target = e
    ik.chain_count = 2
    ik.use_tail = True
    return (w, e, ik)


WEAPON_OBJS = []  # 단계별 무기 (자세에 맞춰 같이 옮김)


def rest_weapon(arm):
    """도끼에 기대 서기: 오른손이 자루 끝을 쥐고 도끼날은 몸 옆 바닥에 (초상화 서기 자세)"""
    hand = bone_pos(arm, 'hand_r') + (bone_pos(arm, 'hand_r', tail=True) - bone_pos(arm, 'hand_r')) * 0.5
    out = hand - bone_pos(arm, 'pelvis')
    out.z = 0
    out.normalize()
    shaft = (out * 0.22 + Vector((0, 0, -1))).normalized()  # 아래로, 살짝 바깥쪽
    side = out - shaft * out.dot(shaft)
    side.normalize()
    fwd = shaft.cross(side).normalized()
    rot = Matrix((side, fwd, shaft)).transposed()
    for w in WEAPON_OBJS:
        w.matrix_world = Matrix.Translation(hand) @ rot.to_4x4()
    bpy.context.view_layer.update()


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
    bpy.ops.object.camera_add(rotation=(math.radians(CAM_TILT), 0, math.radians(45)))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(FRAME_W, FRAME_H) / PXU
    rot = cam.matrix_world.to_3x3()
    up, fwd = rot @ Vector((0, 1, 0)), rot @ Vector((0, 0, -1))
    # 발(원점)이 그림 아래에서 FOOT 픽셀 위
    shift = FRAME_H / 2 - FOOT
    cam.location = -fwd * 30 + up * (shift / PXU)
    sc.camera = cam


def set_layer(layer, body, weapons, catcher):
    """찍을 층: 'body' = 몸(무기 숨김, 그림자 있음) / 단계 번호 = 그 무기만 (몸은 가림막 = 앞에 있으면 무기를 가리지만 찍히지 않음)"""
    for t, w in weapons.items():
        w.hide_render = layer != t
    for o in body:
        o.is_holdout = layer != 'body'
    if catcher:
        catcher.hide_render = layer != 'body'


def render_class(key):
    d = CLASSES[key]
    style.reset()
    # 최종: 2배 크기로 바로 찍음 (4배로 찍어 줄이면 한 장에 2분 — 너무 느림)
    style.setup_render(3.0 if PEEK else 2.0 if PORTRAIT else 1.0 if TEST else 2.0, samples=12 if TEST or PEEK else 16, outline=True)
    sc = bpy.context.scene
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = 0.45  # 플레이어는 배경보다 밝게
    style.add_lights()
    style.add_shadow_catcher(8)
    catcher = bpy.data.objects.get('ShadowCatcher')
    if EEVEE:
        sc.render.engine = 'BLENDER_EEVEE'
        sc.eevee.taa_render_samples = 16
        sc.render.film_transparent = True
        if catcher:
            bpy.data.objects.remove(catcher)
            catcher = None
    load_actions()
    before = set(bpy.data.objects)
    arm = build_person(d['person'])
    if d.get('gear'):
        GEAR[d['gear']](arm)
    arm.rotation_mode = 'XYZ'
    body = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']
    # 무기를 붙일 때는 기본 서기 자세에서 (단계마다 같은 자리 = 게임에서 겹쳐 그리면 손에 맞음)
    first = find_action(d['anims'][0]['act'])
    play(arm, first, first.frame_range[0])
    bpy.context.view_layer.update()
    weapons = {t: WEAPONS[d['weapon']](t) for t in TIERS}
    grip = attach_weapons(arm, list(weapons.values()), d.get('twohand', False))
    WEAPON_OBJS[:] = list(weapons.values())
    rest_mw = {t: w.matrix_basis.copy() for t, w in weapons.items()}  # 손에 쥔 기본 자리 (기대 서기 뒤 되돌림)
    camera()
    frames = {}  # (층, 동작, 방향) → 그림 경로들

    def poses():
        """찍을 장면을 차례로 (자세를 잡고 (동작, 방향, 번호)를 돌려줌)"""
        for an in d['anims']:
            if (ONLY_ANIM and an['name'] != ONLY_ANIM) or (PORTRAIT and an['name'] not in PORTRAIT_ANIMS):
                continue
            if PORTRAIT:
                an = {**an, **PORTRAIT_OVERRIDE.get(an['name'], {})}
            act = find_action(an['act'])
            f0, f1 = act.frame_range
            s0, s1 = an.get('span', (0.0, 1.0))
            n = an['n']
            use_grip = grip if an.get('ik', True) else None
            if grip and not use_grip:
                grip[2].mute = True
            for dk, turn in DIRS.items():
                arm.rotation_euler.z = C.FACE + math.radians(turn)
                for i in (range(0, n, max(1, n // 2)) if PEEK else range(n)):
                    # 마지막 장면이 동작 끝에 오게 (죽음·내려찍기가 끝까지 가도록)
                    k = s0 + (s1 - s0) * (i / max(1, n - 1) if an['name'] in ('death', 'smash', 'leap', 'hit') else i / n)
                    if not an.get('rest'):
                        for t, w in weapons.items():
                            w.matrix_basis = rest_mw[t]  # 다시 손에 쥔 자리로
                    pose_frame(arm, act, f0 + (f1 - f0) * k, use_grip)
                    if an.get('rest'):
                        rest_weapon(arm)
                    yield an['name'], dk, i
        sp = d.get('spin')
        if sp and not PORTRAIT and (not ONLY_ANIM or ONLY_ANIM == 'spin'):
            act = find_action(sp['act'])
            f0, f1 = act.frame_range
            turn0 = next(iter(DIRS.values()))
            for i in range(sp['n']):
                arm.rotation_euler.z = C.FACE + math.radians(turn0 + 360 * i / sp['n'])
                pose_frame(arm, act, f0 + (f1 - f0) * sp['at'], grip)
                yield 'spin', 'f', i

    # 층을 바꾸면(가림막 켜고 끄기) Blender 가 장면을 통째로 다시 읽어서 느림 → 층마다 한 번만 바꾸고 그 층의 장면을 다 찍음
    for layer in ['body'] + TIERS:
        set_layer(layer, body, weapons, catcher)
        tag = 'body' if layer == 'body' else f'w{layer}'
        for name, dk, i in poses():
            path = os.path.join(OUT, 'frames', tag, f'{name}_{dk}_{i}.png')
            style.render_to(path, final_scale=1.0)
            frames.setdefault((tag, name, dk), []).append(path)
    return d, frames


def sheet(key, d, frames):
    """층마다 한 장 (빈 곳을 잘라낸 장면들을 빽빽이 모음 = 아틀라스 PNG + Phaser JSON).
    장면 이름 = <동작>_<방향>_<번호> (예: attack_f_3). 원래 칸 크기·발 위치는 JSON 의 sourceSize 로 그대로 살아 있음.
    무기 층은 대부분 빈 칸이라 잘라내면 아주 작아짐 (폰 메모리 아낌)"""
    import json
    tags = sorted({t for t, _, _ in frames})
    MAXW = 2048
    for tag in tags:
        items = []
        for (t, nm, dk), paths in frames.items():
            if t != tag:
                continue
            for i, p in enumerate(paths):
                im = bpy.data.images.load(p)
                fw, fh = im.size
                px = np.array(im.pixels[:], dtype=np.float32).reshape(fh, fw, 4)[::-1].copy()  # 위가 0번 줄
                bpy.data.images.remove(im)
                a = px[..., 3]
                if max(a[0].max(), a[-1].max(), a[:, 0].max(), a[:, -1].max()) > 0.2:
                    print('CLIP', tag, nm, dk, i)  # 그림이 칸 밖으로 잘림
                ys, xs = np.where(a > 0.01)
                if len(ys):
                    y0, y1, x0, x1 = max(0, ys.min() - 1), min(fh, ys.max() + 2), max(0, xs.min() - 1), min(fw, xs.max() + 2)
                else:
                    y0, y1, x0, x1 = 0, 1, 0, 1
                items.append((f'{nm}_{dk}_{i}', px[y0:y1, x0:x1], x0, y0, fw, fh))
        # 선반 쌓기: 키 큰 것부터 왼→오, 넘치면 다음 줄
        items.sort(key=lambda it: -it[1].shape[0])
        x = y = shelf = 0
        place = []
        for it in items:
            h, w = it[1].shape[:2]
            if x + w > MAXW:
                y += shelf
                x = shelf = 0
            place.append((it, x, y))
            x += w
            shelf = max(shelf, h)
        W, H = MAXW, y + shelf
        canvas = np.zeros((H, W, 4), np.float32)
        meta = {}
        for (name, crop, ox, oy, fw, fh), px_, py_ in place:
            h, w = crop.shape[:2]
            canvas[py_:py_ + h, px_:px_ + w] = crop
            px_, py_, ox, oy, w, h, fw, fh = (int(v) for v in (px_, py_, ox, oy, w, h, fw, fh))  # numpy 정수 → JSON 용
            meta[name] = {'frame': {'x': px_, 'y': py_, 'w': w, 'h': h}, 'rotated': False, 'trimmed': True,
                          'spriteSourceSize': {'x': ox, 'y': oy, 'w': w, 'h': h}, 'sourceSize': {'w': fw, 'h': fh}}
        base = f'hero_{key}_p_{tag}' if PORTRAIT else f'hero_{key}_{tag}'
        out = bpy.data.images.new('atlas', W, H, alpha=True)
        out.pixels = canvas[::-1].ravel()
        out.filepath_raw = os.path.join(OUT, base + '.png')
        out.file_format = 'PNG'
        out.save()
        with open(os.path.join(OUT, base + '.json'), 'w') as f:
            json.dump({'frames': meta, 'meta': {'image': base + '.png', 'size': {'w': int(W), 'h': int(H)}, 'scale': '1'}}, f)
        print('ATLAS', base, W, H, len(meta))
    print('ANIMS', [(an['name'], an['n']) for an in d['anims']] + ([('spin', d['spin']['n'])] if d.get('spin') else []))


d, frames = render_class(CLS)
if not PEEK:
    sheet(CLS, d, frames)
print('DONE')
