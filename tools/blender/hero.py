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
import hero_kit as K  # noqa: E402  성기사·강령술사·마법사·궁수 장비·무기
import hero_looks as HL  # noqa: E402  직업별 방어구 모습 3단계 + 투구 3단계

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
#   offhand: 보조 (방패·구슬·해골·화살통) — 한 가지 모습, 따로 'off' 층으로 찍음 (가지고 있을 때만 게임에서 보임)
#   portrait: 정면 초상화에서 바꿀 동작 (서기는 한 바퀴 이어지는 동작으로)
#   draw: 활 당기기 (궁수 공격) — 기본 자세 위에 왼손을 시위에서 턱까지 당기고 놓음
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
    'paladin': dict(
        # 캐릭터 특징 (유저: 남자, 철퇴 + 방패): 낡은 판금 기사 — 통투구, 겹친 어깨 갑옷, 붉은 겉옷. 묵직하고 단단하게
        person=dict(g='Male', outfit='Ranger', drop=('Hood',), hair=None, beard=False, cloth=(0.32, 0.3, 0.3), skin=(0.8, 0.66, 0.56)),
        # 갑옷 없는 모습 (0단계): 웃통 벗고 바지·장화만 (유저: 남캐는 벗겨 놓고, 여캐는 가림 — 여캐는 기본 천옷 그대로)
        naked=dict(drop=('Hood', 'Pauldron', 'Arms', 'Body', 'KneePads'), bare=('spine', 'clavicle', 'upperarm', 'lowerarm')),
        gear='plate', weapon='mace', offhand='shield',
        anims=[
            dict(name='idle', act='Sword_Idle', n=6),
            dict(name='walk', act='Jog_Fwd_Loop', n=8),
            dict(name='attack', act='Sword_Attack', n=8, span=(0.15, 0.75)),
            dict(name='cast', act='Spell_Simple_Shoot', n=6),
            dict(name='hit', act='Hit_Chest', n=3),
            dict(name='death', act='Death01', n=6),
        ],
        portrait={'idle': dict(act='Idle_Loop', n=16), 'attack': dict(n=12)},
    ),
    'necromancer': dict(
        # 캐릭터 특징 (유저: 여자, 뼈 단검 + 해골): 두건 쓴 검은 옷, 어깨에 해골, 손가락뼈 목걸이, 해골 허리띠
        person=dict(g='Female', outfit='Ranger', hair='Hair_Long', hair_col=(0.05, 0.04, 0.05), cloth=(0.24, 0.2, 0.26), skin=(0.72, 0.66, 0.64)),
        gear='necro', weapon='bonedagger', offhand='skull',
        anims=[
            dict(name='idle', act='Idle_Loop', n=6),
            dict(name='walk', act='Walk_Loop', n=8),
            dict(name='attack', act='Melee_Hook', n=6),
            dict(name='cast', act='Spell_Simple_Shoot', n=6),
            dict(name='hit', act='Hit_Chest', n=3),
            dict(name='death', act='Death01', n=6),
        ],
        portrait={'idle': dict(n=16), 'attack': dict(act='Spell_Simple_Shoot', n=12)},
    ),
    'mage': dict(
        # 캐릭터 특징 (유저: 여자, 지팡이 + 구슬): 긴 옷에 높은 깃 망토, 은 머리띠에 보랏빛 보석, 검은 긴 머리
        person=dict(g='Female', outfit='Peasant', hair='Hair_Long', hair_col=(0.1, 0.08, 0.09), cloth=(0.3, 0.22, 0.42), skin=(0.82, 0.7, 0.62)),
        gear='mage', weapon='staff', offhand='orb', upright=True,
        anims=[
            dict(name='idle', act='Idle_Loop', n=6),
            dict(name='walk', act='Walk_Loop', n=8),
            dict(name='attack', act='Spell_Simple_Shoot', n=6),
            dict(name='hit', act='Hit_Chest', n=3),
            dict(name='death', act='Death01', n=6),
        ],
        portrait={'idle': dict(n=16), 'attack': dict(n=12)},
    ),
    'archer': dict(
        # 캐릭터 특징 (유저: 여자, 활 + 화살통 / 올림머리는 두건 밖으로 튀어나와 긴 머리로): 두건 쓴 사냥꾼, 가죽 보호대, 등에 화살통. 활은 오른손 (왼손이 시위를 당김)
        person=dict(g='Female', outfit='Ranger', hair='Hair_Long', hair_col=(0.3, 0.12, 0.05), cloth=(0.32, 0.34, 0.22), skin=(0.8, 0.66, 0.56)),
        gear='archer', weapon='bow', offhand='quiver',
        anims=[
            dict(name='idle', act='Idle_Loop', n=6),
            dict(name='walk', act='Jog_Fwd_Loop', n=8),
            dict(name='attack', act='Pistol_Aim_Neutral', n=6, draw=True),
            dict(name='hit', act='Hit_Chest', n=3),
            dict(name='death', act='Death01', n=6),
        ],
        portrait={'idle': dict(n=16), 'attack': dict(n=12)},
    ),
}
TIERS = [1, 2, 3, 4, 5]
# 방어구 모습 (유저 결정: 방어구 단계 1·2 → 1, 3·4 → 2, 5 → 3) — 몸·투구 각각 3가지
LOOKS = [1, 2, 3]
# only=off (또는 only=body2,off): 그 층만 다시 찍기 (다른 층 그림은 그대로 둠)
ONLY_LAYERS = next((a[5:] for a in argv[5:] if a.startswith('only=')), None)
# 무기·투구·보조 층에서 몸 가림막으로 쓸 모습 (가운데)
HOLD_LOOK = 2
for a in argv[5:]:
    if a.startswith('looks='):  # 시험: looks=1,3
        LOOKS = [int(v) for v in a[6:].split(',')]
# looks=0: 갑옷 없는 모습만 따로 찍음 (유저: 처음엔 맨몸 → 갑옷을 입으면 외형이 바뀌는 걸 보여주기).
#   사람 모델이 달라서(남캐는 웃통 벗음) 다른 모습과 같이 못 찍음 → 몸·부위 지도 층만
NAKED = LOOKS == [0]
if NAKED:
    ONLY_LAYERS = 'body,mask'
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


# 날 깎기: 자루에서 날 끝까지 거리 비율(t)이 BEVEL_FROM 을 넘으면 점점 얇아져 날 끝은 두께의 15%
BEVEL_FROM = 0.55
EDGE_FROM = 0.82  # 여기부터는 갈아낸 날 끝 (밝은 쇠)


def blade_taper(t):
    return 1.0 if t < BEVEL_FROM else 1.0 - 0.85 * ((t - BEVEL_FROM) / (1 - BEVEL_FROM)) ** 1.2


def blade(points, thick, m, edge_m, name):
    """도끼날 (유저: 찰흙 같지 않고 진짜 날처럼): 판을 잘게 나눈 뒤 등 쪽은 두껍게, 날 끝으로 갈수록 얇게 깎고
    날 끝 띠는 갈아낸 밝은 쇠로. 깎인 면이 빛을 다르게 받아 날이 서 보인다"""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((x, 0, z)) for x, z in points]
    face = bm.faces.new(vs)
    bmesh.ops.triangulate(bm, faces=[face])
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=5, use_grid_fill=True)
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=thick)
    xmax = max(abs(x) for x, _ in points)
    mid = sum(v.co.y for v in bm.verts) / len(bm.verts)
    for v in bm.verts:
        v.co.y = mid + (v.co.y - mid) * blade_taper(abs(v.co.x) / xmax)
    for fc in bm.faces:
        t = sum(abs(v.co.x) for v in fc.verts) / len(fc.verts) / xmax
        fc.material_index = 1 if t > EDGE_FROM else 0
        fc.smooth = True
    bm.to_mesh(me)
    bm.free()
    try:
        me.set_sharp_from_angle(angle=math.radians(35))  # 깎인 곳만 각지게
    except AttributeError:
        pass
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location.y = -mid
    me.materials.append(m)
    me.materials.append(edge_m)
    return [o]


def rivets(pts, thick, m, r=0.014):
    """날을 자루에 박은 징 (양면)"""
    return [C.ball(Vector((x, sy * thick * 0.52, z)), r, m, scale=(1, 0.5, 1), sub=1) for x, z in pts for sy in (-1, 1)]


def wrap(z0, z1, r, m, n):
    """자루에 감은 가죽 끈 (도톰한 고리를 촘촘히)"""
    step = (z1 - z0) / n
    return [C.limb(Vector((0, 0, z0 + i * step)), Vector((0, 0, z0 + (i + 0.8) * step)), r, r * 0.94, m, sub=0, verts=10) for i in range(n)]


def metal(name, tint, sheen, rough=0.38, scratch=0.25):
    """쇠 재질 (유저: 찰흙 같음 → 진짜 쇠처럼). 빠른 그리기(EEVEE)는 배경이 검어서 쇠에 비칠 게 없으므로
    면이 향한 방향으로 '위는 밝은 하늘, 아래는 어두운 땅'이 비친 것처럼 직접 그려 넣는다 (그림 배경은 그대로 투명).
    + 비스듬한 가장자리는 더 밝게(프레넬), 망치 자국(울퉁불퉁), 결 따라 난 긁힘"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*tint, 1)
    b.inputs['Metallic'].default_value = 0.6
    b.inputs['Roughness'].default_value = rough
    tc = N.new('ShaderNodeTexCoord')
    # 망치 자국: 잔물결 울퉁불퉁
    ham = N.new('ShaderNodeTexNoise')
    ham.inputs['Scale'].default_value = 34
    ham.inputs['Detail'].default_value = 4
    L.new(tc.outputs['Object'], ham.inputs['Vector'])
    bump = N.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.18
    L.new(ham.outputs['Fac'], bump.inputs['Height'])
    L.new(bump.outputs['Normal'], b.inputs['Normal'])
    # 비친 하늘: (울퉁불퉁한) 면 방향의 위아래 → 밝기
    sep = N.new('ShaderNodeSeparateXYZ')
    L.new(bump.outputs['Normal'], sep.inputs[0])
    mr = N.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = -1.0
    L.new(sep.outputs['Z'], mr.inputs['Value'])
    ramp = N.new('ShaderNodeValToRGB')
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.2, (0.02, 0.02, 0.02, 1)
    el[1].position, el[1].color = 0.85, (0.75, 0.75, 0.75, 1)
    el.new(0.5).color = (0.14, 0.14, 0.14, 1)
    L.new(mr.outputs['Result'], ramp.inputs['Fac'])
    # 가장자리 빛 (비스듬히 보이는 면)
    lw = N.new('ShaderNodeLayerWeight')
    lw.inputs['Blend'].default_value = 0.2
    L.new(bump.outputs['Normal'], lw.inputs['Normal'])
    env = N.new('ShaderNodeVectorMath')
    env.operation = 'ADD'
    L.new(ramp.outputs['Color'], env.inputs[0])
    L.new(lw.outputs['Fresnel'], env.inputs[1])
    # 긁힘: 한쪽으로 길게 늘인 무늬에서 가는 줄만
    mp = N.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (90, 90, 4)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    sc = N.new('ShaderNodeTexNoise')
    sc.inputs['Scale'].default_value = 6
    sc.inputs['Detail'].default_value = 2
    L.new(mp.outputs['Vector'], sc.inputs['Vector'])
    sr = N.new('ShaderNodeMapRange')
    sr.inputs['From Min'].default_value = 0.62
    sr.inputs['From Max'].default_value = 0.7
    sr.inputs['To Min'].default_value = 1.0
    sr.inputs['To Max'].default_value = 1.0 + scratch * 4
    L.new(sc.outputs['Fac'], sr.inputs['Value'])
    sc2 = N.new('ShaderNodeVectorMath')
    sc2.operation = 'SCALE'
    L.new(env.outputs[0], sc2.inputs[0])
    L.new(sr.outputs['Result'], sc2.inputs['Scale'])
    col = N.new('ShaderNodeVectorMath')
    col.operation = 'MULTIPLY'
    L.new(sc2.outputs[0], col.inputs[0])
    col.inputs[1].default_value = tuple(c * sheen for c in tint)
    L.new(col.outputs[0], b.inputs['Emission Color'])
    b.inputs['Emission Strength'].default_value = 1.0
    return m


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
    iron_col = {1: (0.42, 0.4, 0.37), 2: (0.46, 0.44, 0.41), 3: (0.36, 0.43, 0.52), 4: (0.6, 0.6, 0.58), 5: (0.11, 0.095, 0.09)}[tier]
    edge_col = {1: (0.68, 0.66, 0.62), 2: (0.72, 0.7, 0.66), 3: (0.66, 0.75, 0.86), 4: (0.88, 0.88, 0.85), 5: (0.5, 0.46, 0.44)}[tier]
    iron = metal(f'axeiron{tier}', iron_col, 0.4 if tier < 5 else 0.8)
    edge = metal(f'axeedge{tier}', edge_col, 0.85, rough=0.25, scratch=0.5)
    dark_iron = metal(f'axecollar{tier}', (0.16, 0.15, 0.14), 0.9, rough=0.45)  # 날 잡는 쇠고리·징
    leather = mat(f'axeleather{tier}', (0.1, 0.05, 0.025), noise=16)
    bone = mat(f'axebone{tier}', (0.4, 0.35, 0.26), noise=20)
    P = []
    if tier == 1:
        P.append(C.limb(Vector((0, 0, -0.32)), Vector((0, 0, 0.86)), 0.022, 0.02, wood, sub=0, verts=8))
        P += blade([(0.015, 0.62), (0.2, 0.56), (0.3, 0.66), (0.31, 0.82), (0.22, 0.9), (0.015, 0.8)], 0.025, iron, edge, 'b1')
        P.append(C.limb(Vector((0, 0, 0.6)), Vector((0, 0, 0.82)), 0.032, 0.032, dark_iron, sub=0, verts=8))
        P += rivets([(0.06, 0.7)], 0.025, dark_iron)
    elif tier == 2:
        P.append(C.limb(Vector((0, 0, -0.34)), Vector((0, 0, 0.95)), 0.024, 0.022, wood, sub=0, verts=8))
        P += wrap(-0.12, 0.16, 0.029, leather, 8)
        for z in (0.32, 0.52):
            P.append(C.limb(Vector((0, 0, z)), Vector((0, 0, z + 0.03)), 0.03, 0.03, dark_iron, sub=0, verts=8))
        P += blade([(0.02, 0.62), (0.26, 0.52), (0.38, 0.66), (0.39, 0.86), (0.28, 0.97), (0.02, 0.86)], 0.03, iron, edge, 'b2')
        P.append(C.limb(Vector((0, 0, 0.6)), Vector((0, 0, 0.9)), 0.036, 0.036, dark_iron, sub=0, verts=8))
        P += rivets([(0.07, 0.66), (0.07, 0.82)], 0.03, dark_iron)
    elif tier == 3:
        P.append(C.limb(Vector((0, 0, -0.36)), Vector((0, 0, 1.02)), 0.025, 0.023, wood, sub=0, verts=8))
        P += wrap(-0.12, 0.16, 0.03, leather, 8)
        b3 = [(0.02, 0.64), (0.3, 0.56), (0.42, 0.72), (0.42, 0.9), (0.3, 1.0), (0.02, 0.92)]
        P += blade(b3, 0.03, iron, edge, 'b3r')
        P += blade(mirror(b3), 0.03, iron, edge, 'b3l')
        P.append(C.limb(Vector((0, 0, 0.62)), Vector((0, 0, 0.98)), 0.04, 0.04, dark_iron, sub=0, verts=8))
        P.append(C.limb(Vector((0, 0, 1.0)), Vector((0, 0, 1.16)), 0.035, 0.002, iron, sub=0, verts=6))  # 위 가시
        P += rivets([(sx * 0.08, z) for sx in (-1, 1) for z in (0.7, 0.86)], 0.03, dark_iron)
    elif tier == 4:
        P.append(C.limb(Vector((0, 0, -0.38)), Vector((0, 0, 1.08)), 0.027, 0.024, wood, sub=0, verts=8))
        for z in (-0.3, 0.2, 0.4):  # 뼈 고리
            P.append(C.limb(Vector((0, 0, z)), Vector((0, 0, z + 0.05)), 0.034, 0.034, bone, sub=0, verts=8))
        P.append(C.ball(Vector((0, 0, -0.42)), 0.045, bone, sub=1))  # 뼈 마개
        crescent = [(0.02, 0.58), (0.18, 0.5), (0.38, 0.46), (0.52, 0.6), (0.56, 0.84), (0.48, 1.06), (0.28, 1.08), (0.14, 0.99), (0.02, 0.95)]
        P += blade(crescent, 0.032, iron, edge, 'b4')
        P += blade([(-0.02, 0.7), (-0.28, 0.78), (-0.02, 0.88)], 0.03, iron, edge, 'b4s')  # 뒤 가시
        P.append(C.limb(Vector((0, 0, 0.56)), Vector((0, 0, 1.0)), 0.042, 0.042, dark_iron, sub=0, verts=8))
        P += rivets([(0.09, 0.64), (0.09, 0.8), (0.09, 0.96)], 0.032, dark_iron)
        P += wrap(-0.1, 0.12, 0.03, leather, 7)
    else:
        dark = mat('axeblack5', (0.03, 0.025, 0.025), rough=0.6, noise=16)
        rune = glow('axerune5', (0.5, 0.04, 0.02), 1.1)  # 유저: 번쩍이면 촌스러움 → 가늘게 (어두워서 안 보이던 것만큼만 또렷하게)
        P.append(C.limb(Vector((0, 0, -0.4)), Vector((0, 0, 1.12)), 0.028, 0.025, dark, sub=0, verts=8))
        P += wrap(-0.14, 0.18, 0.033, mat('axered5', (0.16, 0.02, 0.015), noise=14), 9)
        P += rivets([(sx * 0.09, z) for sx in (-1, 1) for z in (0.62, 0.8, 0.98)], 0.034, dark_iron, r=0.016)
        jag = [(0.02, 0.56), (0.2, 0.44), (0.34, 0.5), (0.5, 0.42), (0.6, 0.62), (0.56, 0.78), (0.64, 0.94), (0.5, 1.1), (0.34, 1.04), (0.2, 1.12), (0.02, 0.98)]
        P += blade(jag, 0.034, iron, edge, 'b5r')
        P += blade(mirror(jag), 0.034, iron, edge, 'b5l')
        # 날에 새긴 가는 붉은 금 두 줄 (양면)
        for crack in ([(0.14, 0.7), (0.34, 0.64), (0.35, 0.67), (0.15, 0.73)], [(0.16, 0.86), (0.35, 0.91), (0.34, 0.94), (0.15, 0.89)]):
            for sy in (-0.0175, 0.0175):
                P.append(slab(crack, 0.004, rune, 'r5r', y=sy))
                P.append(slab(mirror(crack), 0.004, rune, 'r5l', y=sy))
        P.append(C.limb(Vector((0, 0, 0.54)), Vector((0, 0, 1.06)), 0.046, 0.046, dark, sub=0, verts=8))
        for sx in (-1, 1):  # 위 뿔
            P.append(C.limb(Vector((sx * 0.03, 0, 1.04)), Vector((sx * 0.12, 0, 1.24)), 0.03, 0.004, bone, sub=0, verts=6))
    return join(P, f'weapon{tier}')


WEAPONS = {'greataxe': build_greataxe, **K.WEAPONS}


def to_bone(o, arm, bone):
    """지금 자리 그대로 뼈에 붙임 (동작을 따라 움직임)"""
    bpy.context.view_layer.update()
    mw = o.matrix_world.copy()
    o.parent = arm
    o.parent_type = 'BONE'
    o.parent_bone = bone
    o.matrix_world = mw


GEAR = HL.GEAR
K.setup(dict(mat=mat, metal=metal, glow=glow, blade=blade, slab=slab, rivets=rivets, wrap=wrap, join=join, mirror=mirror, bone_pos=bone_pos, to_bone=to_bone))


def attach_weapons(arm, ws, twohand, upright=False):
    """오른손 뼈에 붙임 (단계별 무기 모두 같은 자리): 자루가 주먹을 가로지르게. 양손이면 왼손을 자루 아래쪽으로 끌어당김"""
    pb = arm.pose.bones['hand_r']
    bm = arm.matrix_world @ pb.matrix
    x, y, z = (bm.to_3x3() @ Vector((1, 0, 0))).normalized(), (bm.to_3x3() @ Vector((0, 1, 0))).normalized(), (bm.to_3x3() @ Vector((0, 0, 1))).normalized()
    # 손바닥 가운데: 손뼈 시작에서 손가락 쪽으로 조금
    grip = bm.translation + y * 0.08 + x * 0.0
    shaft = z  # 자루 방향 (손 로컬 Z = 주먹을 가로지름)
    fwd = y
    if upright:
        # 지팡이·활: 서 있을 때 똑바로 세워 쥐게 (손을 편히 내린 서기 자세에선 주먹 방향이 앞을 향해 옆으로 눕기 때문)
        shaft = Vector((0, 0, 1))
        fwd = Vector((0, -1, 0))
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
    return left_ik(arm, w)


def left_ik(arm, w):
    """왼손을 빈 물체(목표)로 끌어당기는 IK — (무기, 목표, IK)"""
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


NOCKS = []  # 활 단계별 시위 가운데 (빈 물체)


def draw_bow(arm, grip, k):
    """활 당기기 (0~1): 0~0.6 시위를 턱까지 당김 → 0.75 까지 버팀 → 놓으면 손이 뒤로 튀고 시위는 제자리"""
    w, e, ik = grip
    bow = w.matrix_world.translation
    head = bone_pos(arm, 'Head') + Vector((0, 0, 0.06))
    sh = bone_pos(arm, 'upperarm_l')
    chin = head + (sh - head) * 0.25  # 왼쪽 볼 옆
    rest = w.matrix_world @ Vector(NOCKS[0]['rest']) if NOCKS else bow
    if k < 0.6:
        t = k / 0.6
        t = t * t * (3 - 2 * t)
        hand = rest.lerp(chin, t)
    elif k < 0.75:
        hand = chin
    else:
        hand = chin + (chin - bow).normalized() * 0.08 * min(1, (k - 0.75) / 0.1)
    e.location = hand
    ik.mute = False
    bpy.context.view_layer.update()
    pulled = k < 0.75
    for nk in NOCKS:
        if pulled:
            nk.matrix_world = Matrix.Translation(hand)
        else:
            nk.location = Vector(nk['rest'])
    bpy.context.view_layer.update()


def rest_strings():
    for nk in NOCKS:
        nk.location = Vector(nk['rest'])


def pose_frame(arm, act, frame, grip, draw=None):
    """장면 하나 맞추기: 왼손 IK 를 끈 채 자세를 잡고 → 무기 위 잡을 곳을 계산 → IK 켜서 왼손을 붙인다"""
    if grip:
        grip[2].mute = True
    play(arm, act, frame)
    bpy.context.view_layer.update()
    if draw is not None:
        draw_bow(arm, grip, draw)
        return
    rest_strings()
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


# 부위 지도 (강화 빛): 몸통·허리·위팔 = 빨강(갑옷), 아래팔·손 = 초록(장갑), 다리·발 = 파랑(신발), 머리 = 검정 (투구는 투구 층이 빛남)
PART_COLOR = (
    (('Head', 'neck', 'head'), (0.0, 0.0, 0.0)),
    (('lowerarm', 'hand', 'index', 'middle', 'pinky', 'ring', 'thumb'), (0.0, 1.0, 0.0)),
    (('thigh', 'calf', 'foot', 'ball'), (0.0, 0.0, 1.0)),
)


def part_color(bone):
    for keys, col in PART_COLOR:
        if bone.startswith(keys):
            return col
    return (1.0, 0.0, 0.0)


def paint_parts(objs):
    """부위 지도용 색을 점마다 칠해 둠 (뼈 무게가 가장 큰 뼈 → 부위). 뼈에 붙인 장비는 그 뼈 색 하나로"""
    for o in objs:
        me = o.data
        if not hasattr(me, 'color_attributes') or 'partmask' in me.color_attributes:
            continue
        ca = me.color_attributes.new('partmask', 'FLOAT_COLOR', 'POINT')
        if o.parent_type == 'BONE' and o.parent_bone:
            col = part_color(o.parent_bone)
            for i in range(len(me.vertices)):
                ca.data[i].color = (*col, 1.0)
            continue
        names = {g.index: g.name for g in o.vertex_groups}
        for v in me.vertices:
            gs = [(g.weight, names.get(g.group, '')) for g in v.groups]
            col = part_color(max(gs)[1]) if gs else (1.0, 0.0, 0.0)
            ca.data[v.index].color = (*col, 1.0)


def mask_material():
    m = bpy.data.materials.new('partmask')
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n)
    at = nt.nodes.new('ShaderNodeAttribute')
    at.attribute_name = 'partmask'
    em = nt.nodes.new('ShaderNodeEmission')
    nt.links.new(at.outputs['Color'], em.inputs['Color'])
    nt.links.new(em.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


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
    arm = build_person({**d['person'], **d.get('naked', {})} if NAKED else d['person'])
    arm.rotation_mode = 'XYZ'
    base = [o for o in bpy.data.objects if o not in before and o.type == 'MESH']  # 사람 + 옷 (모든 모습 공통)
    looks, helms = {}, {}
    for L in sorted(set(LOOKS) | {HOLD_LOOK}):
        b0 = set(bpy.data.objects)
        if d.get('gear') and L > 0:
            GEAR[d['gear']](arm, L)
        looks[L] = [o for o in bpy.data.objects if o not in b0 and o.type == 'MESH']
        b0 = set(bpy.data.objects)
        if d.get('gear') in HL.HELMS and L > 0:
            HL.HELMS[d['gear']](arm, L)
        helms[L] = [o for o in bpy.data.objects if o not in b0 and o.type == 'MESH']
    paint_parts(base + [o for L in looks for o in looks[L]])
    MASK = mask_material()
    # 무기를 붙일 때는 기본 서기 자세에서 (단계마다 같은 자리 = 게임에서 겹쳐 그리면 손에 맞음)
    first = find_action(d['anims'][0]['act'])
    play(arm, first, first.frame_range[0])
    bpy.context.view_layer.update()
    weapons = {t: WEAPONS[d['weapon']](t) for t in TIERS}
    NOCKS[:] = []
    if d['weapon'] == 'bow':
        for t, w in weapons.items():
            NOCKS.append(K.add_string(w, t)[0])
    grip = attach_weapons(arm, list(weapons.values()), d.get('twohand', False), d.get('upright', False))
    if any(an.get('draw') for an in d['anims']):
        grip = left_ik(arm, weapons[TIERS[0]])
        grip[2].mute = True
    # 보조 5단계 (유저: 보조도 무기처럼). 무기 층에선 가운데(3단계)를 가림막으로
    offs = {t: K.OFFHANDS[d['offhand']](arm, t) for t in TIERS} if d.get('offhand') else {}
    off = offs.get(3) or (next(iter(offs.values())) if offs else None)
    everything = set(base) | {o for L in looks for o in looks[L]} | {o for L in helms for o in helms[L]} | set(weapons.values())
    everything |= {ch for w in weapons.values() for ch in w.children if ch.type == 'MESH'}
    everything |= set(offs.values())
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
                an = {**an, **d.get('portrait', PORTRAIT_OVERRIDE).get(an['name'], {})}
            act = find_action(an['act'])
            f0, f1 = act.frame_range
            s0, s1 = an.get('span', (0.0, 1.0))
            n = an['n']
            use_grip = grip if an.get('ik', True) and (d.get('twohand') or an.get('draw')) else None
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
                    pose_frame(arm, act, f0 + (f1 - f0) * (0.5 if an.get('draw') else k), use_grip, draw=i / max(1, n - 1) if an.get('draw') else None)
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

    def set_layer(tag):
        """찍을 층: body<L> = 그 모습의 몸 / mask<L> = 그 몸의 부위 지도 / helm<L> = 그 투구만 / w<t> = 무기 / off = 보조.
        몸 외의 층에선 가운데 모습의 몸이 가림막 (앞에 있으면 가리지만 찍히지 않음). 무기 층에선 보조도 가림막"""
        show, hold = set(), set(base) | set(looks[HOLD_LOOK])
        if tag.startswith(('body', 'mask')):
            show, hold = set(base) | set(looks[int(tag[4:])]), set()
        elif tag.startswith('helm'):
            show = set(helms[int(tag[4:])])
        elif tag.startswith('off'):
            show = {offs[int(tag[3:])]}
        else:
            w = weapons[int(tag[1:])]
            show = {w} | {ch for ch in w.children if ch.type == 'MESH'}
            if off:
                hold.add(off)
        for o in everything:
            o.hide_render = o not in show and o not in hold
            o.is_holdout = o in hold and o not in show

    def mask_mode(on, saved={}):
        """부위 지도: 모든 몸 재질을 부위 색 빛으로 바꾸고, 외곽선·밝기 올림·여러 번 찍기를 끔 (평평한 색만)"""
        if on:
            for o in everything:
                saved[o.name] = [sl.material for sl in o.material_slots]
                for sl in o.material_slots:
                    sl.material = MASK
            sc.render.use_freestyle = False
            sc.view_settings.exposure = 0.0
            sc.eevee.taa_render_samples = 1
        else:
            for o in everything:
                for sl, mt in zip(o.material_slots, saved.get(o.name, [])):
                    sl.material = mt
            sc.render.use_freestyle = bool(sc.get('outline'))
            sc.view_settings.exposure = 0.45
            sc.eevee.taa_render_samples = 16

    # 층을 바꾸면(가림막 켜고 끄기) Blender 가 장면을 통째로 다시 읽어서 느림 → 층마다 한 번만 바꾸고 그 층의 장면을 다 찍음
    # 초상화(선택창·가방)의 강화 빛용 부위 지도는 only=mask 로 따로 찍음 (유저: 선택창·가방 캐릭터도 강화 빛)
    tags = [f'body{L}' for L in LOOKS] + [f'helm{L}' for L in LOOKS if helms.get(L)] + [f'w{t}' for t in TIERS] + [f'off{t}' for t in offs]
    if not PORTRAIT or (ONLY_LAYERS and 'mask' in ONLY_LAYERS.split(',')):
        tags += [f'mask{L}' for L in LOOKS]
    if ONLY_LAYERS:
        tags = [t for t in tags if t.startswith(tuple(ONLY_LAYERS.split(',')))]
    for tag in tags:
        set_layer(tag)
        if tag.startswith('mask') and not sc.get('mask_on'):
            mask_mode(True)
            sc['mask_on'] = True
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
    print('OFFHAND', bool(d.get('offhand')))
    print('ANIMS', [(an['name'], an['n']) for an in d['anims']] + ([('spin', d['spin']['n'])] if d.get('spin') else []))


if __name__ == '__main__':  # boss_real.py 가 도구만 가져다 쓸 때는 찍지 않음
    d, frames = render_class(CLS)
    if not PEEK:
        sheet(CLS, d, frames)
    print('DONE')
