# 무기·보조 아이콘 시험 (유저: 블렌더로 찍은 무기 아이콘이 AI 방어구 아이콘과 얼마나 다른지 보기).
# hero.py 의 무기·보조 모델을 그대로 써서 단계별로 한 장씩 찍는다 (캐릭터 손에 든 것과 같은 모양).
#
# blender --background --factory-startup --python tools/blender/weapon_icons.py -- <출력폴더> <종류,...>
#   종류: greataxe, mace, staff, bow, bonedagger (무기)

import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[sys.argv.index('--') + 1]
KINDS = sys.argv[sys.argv.index('--') + 2].split(',')
os.makedirs(OUT, exist_ok=True)

# hero.py 의 함수·모델만 쓰고 캐릭터 그리기는 빼고 실행 (끝의 render_class 부분 제외)
src = open(os.path.join(HERE, 'hero.py'), encoding='utf-8').read()
src = src[:src.index('d, frames = render_class(CLS)')]
sys.argv = [sys.argv[0], '--', OUT, OUT, '', '', 'berserker']
g = {'__file__': os.path.join(HERE, 'hero.py'), '__name__': 'hero_icons'}
exec(compile(src, 'hero.py', 'exec'), g)
style, WEAPONS = g['style'], g['WEAPONS']

for kind in KINDS:
    for tier in range(1, 6):
        style.reset()
        style.setup_render(1.0, samples=16, outline=True)
        sc = bpy.context.scene
        sc.view_settings.view_transform = 'Standard'
        sc.view_settings.exposure = 0.45
        sc.render.engine = 'BLENDER_EEVEE'
        sc.eevee.taa_render_samples = 16
        sc.render.film_transparent = True
        sc.render.resolution_x = sc.render.resolution_y = 256
        style.add_lights()
        w = WEAPONS[kind](tier)
        # 아이콘처럼 비스듬히 (자루 아래 왼쪽 → 날 위 오른쪽)
        w.rotation_euler = (0, math.radians(-38), 0)
        bpy.context.view_layer.update()
        pts = [w.matrix_world @ Vector(c) for c in w.bound_box]
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        mid = (lo + hi) / 2
        bpy.ops.object.camera_add(rotation=(math.radians(90), 0, 0))
        cam = bpy.context.object
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = max(hi.x - lo.x, hi.z - lo.z) * 1.15
        cam.location = Vector((mid.x, mid.y - 10, mid.z))
        sc.camera = cam
        style.render_to(os.path.join(OUT, f'{kind}{tier}.png'), final_scale=0.5)
        print('ICON', kind, tier)
print('DONE')
