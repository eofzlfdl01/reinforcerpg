# 마을 NPC: 사람이 만든 무료(CC0) 몸·옷 모델로 (Quaternius Universal Base Characters + Modular Character Outfits - Fantasy).
# 몸 + 옷 + 머리·수염을 같은 뼈대에 붙이고, 팔을 자연스럽게 내린 뒤 우리 조명·색·외곽선으로 찍는다.
# 투구·터번·긴 옷자락·앞치마·망치 같은 소품은 간단한 도형으로 덧붙인다.
# 모델 파일은 저장소에 넣지 않는다 (용량). 경로를 인자로 준다.
#
# blender --background --factory-startup --python tools/blender/npc_real.py -- <출력폴더> <Quaternius 압축 푼 폴더> [키...]

import math
import os
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import creatures as C  # noqa: E402
import style  # noqa: E402
from human import SKIN, SKIN_DARK, add_props, build_person, relax_pose, set_root  # noqa: E402
argv = sys.argv[sys.argv.index('--') + 1:]
OUT, Q = argv[0], argv[1]
ONLY = set(argv[2:])
os.makedirs(OUT, exist_ok=True)
set_root(Q)

# 돌릴 각도: 화면 오른쪽 아래를 보게 (게임 코드는 NPC 그림이 오른쪽을 본다고 가정. -90 = 등, 90 = 정면, 180 = 오른쪽 옆)
NPC_TURN = 105

# ───────────── 마을 NPC 20명 (npc_<장>_<역할>) ─────────────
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
