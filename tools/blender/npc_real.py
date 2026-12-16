# 마을 NPC: 사람이 만든 무료(CC0) 몸·옷 모델로 (Quaternius Universal Base Characters + Modular Character Outfits - Fantasy).
# 몸 + 옷 + 머리·수염을 같은 뼈대에 붙이고, 팔을 자연스럽게 내린 뒤 우리 조명·색·외곽선으로 찍는다.
# 투구·터번·긴 옷자락·앞치마·망치 같은 소품은 간단한 도형으로 덧붙인다.
# 모델 파일은 저장소에 넣지 않는다 (용량). 경로를 인자로 준다.
#
# blender --background --factory-startup --python tools/blender/npc_real.py -- <출력폴더> <Quaternius 압축 푼 폴더> [키...]

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import style  # noqa: E402
import creatures as C  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:]
OUT, Q = argv[0], argv[1]
ONLY = set(argv[2:])
os.makedirs(OUT, exist_ok=True)

BASE = os.path.join(Q, 'base', 'Universal Base Characters[Standard]')
BODY = os.path.join(BASE, 'Base Characters', 'Godot - UE', 'Superhero_{g}_FullBody.gltf')
HAIR = os.path.join(BASE, 'Hairstyles', 'Rigged to Head Bone', 'glTF (Godot -Unreal)', '{h}.gltf')
OUTFIT = os.path.join(Q, 'outfits', 'Modular Character Outfits - Fantasy[Standard]', 'Exports', 'glTF (Godot-Unreal)', 'Outfits', '{g}_{o}.gltf')

# 돌릴 각도: 화면 오른쪽 아래를 보게 (게임 코드는 NPC 그림이 오른쪽을 본다고 가정. -90 = 등, 90 = 정면, 180 = 오른쪽 옆)
NPC_TURN = 105

# 모델은 -Y 를 본다 (돌리기 전)
FRONT = Vector((0, -1, 0))


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in list(new):
        if o.type == 'MESH' and o.name.startswith('Icosphere'):
            bpy.data.objects.remove(o)
            new.remove(o)
    return new


def tint_material(m, rgb, strength=1.0, sat=1.0, val=1.0):
    """이미지 색에 우리 색을 곱한다 (어둡고 탁하게). sat·val < 1 이면 원래 색을 먼저 빼고 어둡게"""
    if not m or not m.use_nodes:
        return
    nt = m.node_tree
    b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if not b:
        return
    sock = b.inputs['Base Color']
    src = sock.links[0].from_socket if sock.links else None
    if src and (sat != 1.0 or val != 1.0):
        hs = nt.nodes.new('ShaderNodeHueSaturation')
        hs.inputs['Saturation'].default_value = sat
        hs.inputs['Value'].default_value = val
        nt.links.new(src, hs.inputs['Color'])
        src = hs.outputs['Color']
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs['Factor'].default_value = strength
    if src:
        nt.links.new(src, mix.inputs[6])
    else:
        mix.inputs[6].default_value = sock.default_value
    mix.inputs[7].default_value = (*rgb, 1)
    nt.links.new(mix.outputs[2], sock)
    b.inputs['Roughness'].default_value = 0.85
    if 'Specular IOR Level' in b.inputs:
        b.inputs['Specular IOR Level'].default_value = 0.2


# 옷 그림은 원래 어두워서 곱한 뒤 밝게 (소품 단색과 밝기 맞춤)
CLOTH_GAIN = 1.7
# 소품 단색은 옷 그림보다 밝게 보여서 낮춘다
PROP_GAIN = 0.45

KEEP_BONES = ('Head', 'neck_01', 'hand_', 'index_', 'middle_', 'pinky_', 'ring_', 'thumb_')


def keep_bare(bodies, keep=KEEP_BONES):
    """옷은 더 날씬한 몸에 맞춰져 있어서 우리 몸이 뚫고 나온다 → 몸은 머리·목·손만 남기고 지운다"""
    for b in bodies:
        names = {g.index: g.name for g in b.vertex_groups}
        bm = bmesh.new()
        bm.from_mesh(b.data)
        dl = bm.verts.layers.deform.active
        dead = []
        for v in bm.verts:
            w = v[dl] if dl else {}
            if not w:
                continue
            top = names.get(max(w.items(), key=lambda kv: kv[1])[0], '')
            if not top.startswith(keep):
                dead.append(v)
        bmesh.ops.delete(bm, geom=dead, context='VERTS')
        bm.to_mesh(b.data)
        bm.free()


def build_person(d):
    g = d['g']
    body = load(BODY.format(g=g))
    arm = next(o for o in body if o.type == 'ARMATURE')
    parts = [o for o in body if o.type == 'MESH']
    extra = load(OUTFIT.format(g=g, o=d['outfit']))
    # 빼고 싶은 옷 조각 (예: 'Hood', 'Pauldrons')
    for o in list(extra):
        if o.type == 'MESH' and any(k in o.name for k in d.get('drop', ())):
            bpy.data.objects.remove(o)
            extra.remove(o)
    hairs = ([d['hair']] if d.get('hair') else []) + (['Hair_Beard'] if d.get('beard') else [])
    for name in hairs:
        extra += load(HAIR.format(h=name))
    # 옷·머리를 몸 뼈대에 붙이고 나머지 뼈대는 지운다
    for o in extra:
        if o.type == 'ARMATURE':
            continue
        for md in o.modifiers:
            if md.type == 'ARMATURE':
                md.object = arm
        o.parent = arm
    extra_meshes = [o for o in extra if o.type == 'MESH']
    keep_bare([o for o in parts if o.name.lower().startswith('superhero')])
    for o in extra:
        if o.type == 'ARMATURE':
            bpy.data.objects.remove(o)
    for o in parts + extra_meshes:
        for m in o.data.materials:
            n = m.name.lower()
            if 'eye' in n and 'brow' not in n:
                continue
            if 'hair' in n:
                tint_material(m, d.get('hair_col', (0.2, 0.15, 0.1)))
            elif 'superhero' in n:
                tint_material(m, d.get('skin', (0.85, 0.72, 0.62)))
            else:
                # 천 원래 색은 대부분 빼고 우리 색으로 (무늬·명암만 남김)
                tint_material(m, [c * CLOTH_GAIN for c in d.get('cloth', (0.6, 0.55, 0.5))], sat=0.35)
    return arm


def relax_pose(arm, spread=72):
    """T자 팔을 몸 옆으로 내린다"""
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    for side, sgn in (('l', 1), ('r', -1)):
        ub = arm.pose.bones.get(f'upperarm_{side}')
        lb = arm.pose.bones.get(f'lowerarm_{side}')
        if ub:
            ub.rotation_mode = 'XYZ'
            ub.rotation_euler = (0, 0, math.radians(-spread * sgn))
        if lb:
            lb.rotation_mode = 'XYZ'
            lb.rotation_euler = (0, 0, math.radians(-12 * sgn))
    bpy.ops.object.mode_set(mode='OBJECT')
    bpy.context.view_layer.update()


# ───────────── 소품 (돌리기 전 자세에서 만들고 뼈대에 붙임) ─────────────
def bone_pos(arm, name, tail=False):
    pb = arm.pose.bones[name]
    return arm.matrix_world @ (pb.tail if tail else pb.head)


def mats(d):
    def k(c):
        return tuple(x * PROP_GAIN for x in c)
    out = dict(
        cloth=style.material('p_cloth', k(d.get('robe_col', d.get('cloth', (0.3, 0.25, 0.2)))), noise_scale=12, noise_mix=0.4, bump=0.6),
        metal=style.material('p_metal', k(d.get('metal', (0.2, 0.2, 0.21))), rough=0.72, noise_scale=16, noise_mix=0.5, bump=0.7),
        wood=style.material('p_wood', k((0.16, 0.1, 0.06)), noise_scale=20, noise_mix=0.5, bump=0.8),
        leather=style.material('p_leather', k((0.12, 0.08, 0.05)), noise_scale=14, noise_mix=0.45, bump=0.7),
        fur=style.material('p_fur', k(d.get('fur', (0.3, 0.27, 0.24))), noise_scale=40, noise_mix=0.6, dark=0.45, bump=1.0),
    )
    # 옷 그림처럼 광택 거의 없게 (번들거리면 회색으로 떠 보임)
    for key, mt in out.items():
        b = mt.node_tree.nodes['Principled BSDF']
        if 'Specular IOR Level' in b.inputs:
            b.inputs['Specular IOR Level'].default_value = 0.3 if key == 'metal' else 0.1
    return out


def add_props(arm, d):
    before = set(bpy.data.objects)
    m = mats(d)
    head = bone_pos(arm, 'Head')
    top = head + Vector((0, 0, 0.13))  # 머리 가운데쯤
    pelvis = bone_pos(arm, 'pelvis')
    hand = bone_pos(arm, 'hand_r', tail=True)
    hat = d.get('hat')
    if hat == 'helm':
        C.ball(top + Vector((0, 0.01, 0.04)), 0.15, m['metal'], scale=(1.0, 1.05, 0.85), sub=1)
        C.limb(top + FRONT * 0.15 + Vector((0, 0, 0.06)), top + FRONT * 0.16 + Vector((0, 0, -0.08)), 0.018, 0.012, m['metal'], sub=0, verts=4)
    elif hat == 'turban':
        bpy.ops.mesh.primitive_torus_add(major_radius=0.12, minor_radius=0.05, location=top + Vector((0, 0, 0.06)))
        bpy.context.object.data.materials.append(m['cloth'])
        C.ball(top + Vector((0, 0.01, 0.09)), 0.12, m['cloth'], scale=(1, 1, 0.7), sub=1)
    if d.get('collar'):
        # 어깨 털목도리
        bpy.ops.mesh.primitive_torus_add(major_radius=0.16, minor_radius=0.07, location=head + Vector((0, 0.01, -0.06)))
        o = bpy.context.object
        o.scale = (1.25, 1.0, 0.8)
        o.data.materials.append(m['fur'])
    if d.get('robe'):
        # 허리부터 바닥까지 긴 옷자락
        C.limb(pelvis + Vector((0, 0, 0.1)), Vector((pelvis.x, pelvis.y, 0.03)), 0.17, 0.25, m['cloth'], sub=0, verts=20)
    if d.get('apron'):
        bpy.ops.mesh.primitive_cube_add(size=1, location=pelvis + FRONT * 0.15 + Vector((0, 0, 0.05)))
        o = bpy.context.object
        o.scale = (0.34, 0.03, 0.85)
        o.rotation_euler.x = math.radians(-4)
        b = o.modifiers.new('B', 'BEVEL')
        b.width = 0.01
        o.data.materials.append(m['leather'])
    w = d.get('weapon')
    if w == 'hammer':
        C.limb(hand + Vector((0, 0, 0.06)), hand + Vector((0, 0, -0.5)), 0.018, 0.018, m['wood'], sub=0, verts=6)
        bpy.ops.mesh.primitive_cube_add(size=1, location=hand + Vector((0, 0, -0.52)))
        o = bpy.context.object
        o.scale = (0.1, 0.18, 0.1)
        o.data.materials.append(m['metal'])
    elif w == 'sword':
        C.limb(hand + Vector((0, 0, 0.08)), hand + Vector((0, 0, -0.04)), 0.016, 0.016, m['leather'], sub=0, verts=6)
        bpy.ops.mesh.primitive_cube_add(size=1, location=hand + Vector((0, 0, -0.05)))
        o = bpy.context.object
        o.scale = (0.03, 0.16, 0.025)
        o.data.materials.append(m['metal'])
        C.limb(hand + Vector((0, 0, -0.06)), hand + Vector((0, 0, -0.75)), 0.03, 0.004, m['metal'], sub=0, verts=4)
    elif w in ('staff', 'spear'):
        base = Vector((hand.x, hand.y, 0.0))
        C.limb(base, hand + Vector((0, 0, 0.75)), 0.02, 0.018, m['wood'], sub=0, verts=6)
        if w == 'spear':
            C.limb(hand + Vector((0, 0, 0.75)), hand + Vector((0, 0, 0.98)), 0.035, 0.003, m['metal'], sub=0, verts=4)
        else:
            C.ball(hand + Vector((0, 0, 0.78)), 0.045, m['wood'], sub=1)
    # 새로 만든 소품을 뼈대에 붙여서 같이 돌게 (크기 바꾼 게 반영된 뒤에 위치를 읽어야 함)
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        if o not in before:
            mw = o.matrix_world.copy()
            o.parent = arm
            o.matrix_world = mw


# ───────────── 마을 NPC 20명 (npc_<장>_<역할>) ─────────────
SKIN = (0.85, 0.72, 0.62)
SKIN_DARK = (0.5, 0.36, 0.27)
DARK_HAIR, GREY, RED_HAIR, BLOND = (0.06, 0.045, 0.035), (0.42, 0.4, 0.38), (0.35, 0.1, 0.03), (0.6, 0.45, 0.2)

JOBS = {
    # 1장 잿빛 야영지
    'npc_1_general': dict(g='Male', outfit='Peasant', hair='Hair_SimpleParted', beard=True, hair_col=GREY, cloth=(0.55, 0.47, 0.38), robe=True, robe_col=(0.2, 0.16, 0.12)),  # 잡화상 오른
    'npc_1_weapon': dict(g='Male', outfit='Ranger', drop=('Hood',), hair='Hair_Buzzed', beard=True, hair_col=DARK_HAIR, cloth=(0.5, 0.4, 0.32), hat='helm', weapon='sword'),  # 무기상 브란
    'npc_1_armor': dict(g='Male', outfit='Ranger', drop=('Hood',), cloth=(0.38, 0.42, 0.38), hat='helm', weapon='hammer', metal=(0.24, 0.24, 0.25)),  # 방어구상 헤일
    'npc_1_smith': dict(g='Male', outfit='Peasant', hair='Hair_Buzzed', beard=True, hair_col=RED_HAIR, cloth=(0.5, 0.36, 0.25), apron=True, weapon='hammer'),  # 대장장이 고르
    # 2장 썩은 나루터
    'npc_2_general': dict(g='Female', outfit='Ranger', drop=('Pauldrons',), hair='Hair_Long', hair_col=DARK_HAIR, cloth=(0.32, 0.4, 0.26), robe=True, robe_col=(0.09, 0.12, 0.07), weapon='staff'),  # 늪지기 메라
    'npc_2_weapon': dict(g='Male', outfit='Peasant', hair='Hair_SimpleParted', beard=True, hair_col=DARK_HAIR, cloth=(0.36, 0.42, 0.3), weapon='spear'),  # 작살장이 투르
    'npc_2_armor': dict(g='Female', outfit='Peasant', hair='Hair_Buns', hair_col=RED_HAIR, cloth=(0.55, 0.4, 0.26), collar=True, fur=(0.2, 0.15, 0.09)),  # 가죽장이 올가
    'npc_2_smith': dict(g='Male', outfit='Peasant', hair='Hair_Buzzed', beard=True, hair_col=GREY, cloth=(0.36, 0.32, 0.26), apron=True, weapon='hammer', metal=(0.22, 0.13, 0.08)),  # 녹슨 망치 브롬
    # 3장 모래 무덤 마을
    'npc_3_general': dict(g='Male', outfit='Peasant', beard=True, hair_col=DARK_HAIR, skin=SKIN_DARK, cloth=(0.75, 0.5, 0.22), hat='turban', robe=True, robe_col=(0.38, 0.2, 0.06)),  # 향신료 상인 아잠
    'npc_3_weapon': dict(g='Male', outfit='Ranger', drop=('Hood',), skin=SKIN_DARK, cloth=(0.72, 0.62, 0.48), hat='turban', robe_col=(0.42, 0.38, 0.3), weapon='sword', metal=(0.45, 0.32, 0.1)),  # 검무사 카림
    'npc_3_armor': dict(g='Female', outfit='Ranger', drop=('Pauldrons',), skin=SKIN_DARK, hair='Hair_Long', hair_col=DARK_HAIR, cloth=(0.62, 0.22, 0.18), robe=True, robe_col=(0.3, 0.05, 0.04)),  # 직조공 레일라
    'npc_3_smith': dict(g='Male', outfit='Peasant', beard=True, hair_col=DARK_HAIR, skin=SKIN_DARK, cloth=(0.6, 0.45, 0.28), hat='turban', robe_col=(0.3, 0.2, 0.1), apron=True, weapon='hammer', metal=(0.45, 0.28, 0.08)),  # 청동장이 하산
    # 4장 눈보라 요새
    'npc_4_general': dict(g='Female', outfit='Ranger', drop=('Pauldrons',), hair='Hair_Long', hair_col=GREY, cloth=(0.42, 0.48, 0.46), collar=True, fur=(0.45, 0.45, 0.42), weapon='staff'),  # 약초꾼 잉가
    'npc_4_weapon': dict(g='Male', outfit='Ranger', drop=('Hood',), hair='Hair_SimpleParted', beard=True, hair_col=BLOND, cloth=(0.45, 0.38, 0.3), collar=True, fur=(0.3, 0.22, 0.14), weapon='spear'),  # 사냥꾼 비요른
    'npc_4_armor': dict(g='Female', outfit='Peasant', hair='Hair_Long', hair_col=BLOND, cloth=(0.6, 0.6, 0.62), collar=True, fur=(0.55, 0.55, 0.55), robe=True, robe_col=(0.3, 0.3, 0.32)),  # 모피장이 시그리드
    'npc_4_smith': dict(g='Male', outfit='Peasant', hair='Hair_SimpleParted', beard=True, hair_col=BLOND, cloth=(0.36, 0.44, 0.55), apron=True, weapon='hammer', metal=(0.35, 0.42, 0.52)),  # 서리 대장장이 울프
    # 5장 최후의 보루
    'npc_5_general': dict(g='Female', outfit='Ranger', drop=('Pauldrons',), hair='Hair_Long', hair_col=DARK_HAIR, cloth=(0.2, 0.18, 0.2), robe=True, robe_col=(0.05, 0.04, 0.05), weapon='staff'),  # 타락한 수녀 엘리스
    'npc_5_weapon': dict(g='Male', outfit='Ranger', drop=('Hood',), beard=True, hair_col=GREY, cloth=(0.6, 0.2, 0.16), hat='helm', weapon='sword', metal=(0.38, 0.38, 0.42)),  # 기사단장 발레리우스
    'npc_5_armor': dict(g='Male', outfit='Ranger', drop=('Hood',), cloth=(0.42, 0.34, 0.24), hat='helm', weapon='hammer', metal=(0.5, 0.36, 0.12)),  # 성갑 장인 오르만
    'npc_5_smith': dict(g='Male', outfit='Peasant', hair='Hair_Buzzed', beard=True, hair_col=(0.15, 0.04, 0.02), cloth=(0.45, 0.22, 0.16), apron=True, weapon='hammer', metal=(0.2, 0.09, 0.06)),  # 지옥불 대장장이 가르
}


def render_all():
    for key, d in JOBS.items():
        if ONLY and key not in ONLY:
            continue
        style.reset()
        style.setup_render(4.0, samples=32, outline=True)
        sc = bpy.context.scene
        sc.view_settings.view_transform = 'Standard'
        sc.view_settings.exposure = 0.2
        style.add_lights()
        style.add_shadow_catcher(8)
        arm = build_person(d)
        relax_pose(arm, d.get('spread', 72))
        add_props(arm, d)
        # 모델은 -Y 를 본다 → 우리 몹처럼 카메라 쪽(살짝 오른쪽)을 보게
        arm.rotation_mode = "XYZ"  # glTF 는 쿼터니언이라 그냥 두면 각도가 안 먹음
        arm.rotation_euler.z += C.FACE + math.radians(NPC_TURN)
        bpy.context.view_layer.update()
        C.fit_camera(44, 70, 0.92)
        style.render_to(os.path.join(OUT, f'{key}.png'), final_scale=0.5)
    print('DONE')


render_all()
