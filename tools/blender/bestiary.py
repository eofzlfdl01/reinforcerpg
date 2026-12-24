# 몹·보스 전체 그림 (그림체 B: 입체감 + 외곽선). creatures.py 의 도우미(부위·얼굴·녹이기·자동 카메라)를 쓴다.
# 몸 틀(인간형·짐승·살덩이·벌레·두꺼비·골렘·망령·나무·눈알·까마귀·거머리·정령) + 지역 색 팔레트로 만든다.
#
# blender --background --factory-startup --python tools/blender/bestiary.py -- <출력폴더> [키...]
#   출력: <키>.png (게임 텍스처와 같은 크기). 키를 주면 그것만 (예: art_ghoul_forest boss_butcher)

import math
import os
import random
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import style  # noqa: E402
import creatures as C  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.abspath('blender_out')
ONLY = set(argv[1:])
os.makedirs(OUT, exist_ok=True)

# ───────────── 지역 팔레트 (Blender 선형 색) ─────────────
PAL = {
    'forest': dict(flesh=(0.17, 0.2, 0.1), cloth=(0.16, 0.11, 0.07), bone=(0.45, 0.41, 0.3), fur=(0.1, 0.09, 0.08), metal=(0.18, 0.18, 0.2), eye=(1.0, 0.18, 0.05), magic=(0.4, 1.0, 0.15), blotch=(0.2, 0.04, 0.03)),
    'swamp': dict(flesh=(0.12, 0.17, 0.06), cloth=(0.1, 0.13, 0.06), bone=(0.38, 0.36, 0.2), fur=(0.1, 0.11, 0.05), metal=(0.15, 0.16, 0.1), eye=(0.8, 1.0, 0.1), magic=(0.5, 1.0, 0.1), blotch=(0.08, 0.12, 0.02)),
    'desert': dict(flesh=(0.32, 0.2, 0.1), cloth=(0.28, 0.17, 0.07), bone=(0.55, 0.47, 0.3), fur=(0.3, 0.19, 0.08), metal=(0.55, 0.36, 0.06), eye=(1.0, 0.55, 0.1), magic=(1.0, 0.45, 0.05), blotch=(0.15, 0.07, 0.03)),
    'snow': dict(flesh=(0.16, 0.2, 0.28), cloth=(0.1, 0.14, 0.26), bone=(0.45, 0.52, 0.6), fur=(0.5, 0.54, 0.6), metal=(0.35, 0.45, 0.6), eye=(0.3, 0.85, 1.0), magic=(0.4, 0.85, 1.0), blotch=(0.1, 0.14, 0.25)),
    'hell': dict(flesh=(0.25, 0.05, 0.03), cloth=(0.18, 0.03, 0.02), bone=(0.3, 0.22, 0.18), fur=(0.1, 0.03, 0.02), metal=(0.1, 0.07, 0.07), eye=(1.0, 0.6, 0.05), magic=(1.0, 0.3, 0.02), blotch=(0.6, 0.12, 0.0)),
    'rift': dict(flesh=(0.25, 0.1, 0.25), cloth=(0.16, 0.06, 0.2), bone=(0.45, 0.38, 0.5), fur=(0.15, 0.07, 0.17), metal=(0.2, 0.16, 0.25), eye=(0.9, 0.3, 1.0), magic=(0.8, 0.25, 1.0), blotch=(0.4, 0.05, 0.3)),
    # 마을 사람: 살색 얼굴, 눈은 빛나지 않게
    'town': dict(flesh=(0.33, 0.19, 0.12), cloth=(0.16, 0.11, 0.07), bone=(0.45, 0.4, 0.3), fur=(0.18, 0.12, 0.08), metal=(0.22, 0.22, 0.24), eye=(0.04, 0.03, 0.02), magic=(1.0, 0.45, 0.1), blotch=(0.25, 0.13, 0.09)),
    'necro': dict(flesh=(0.3, 0.33, 0.26), cloth=(0.04, 0.07, 0.05), bone=(0.55, 0.56, 0.48), fur=(0.2, 0.22, 0.18), metal=(0.15, 0.2, 0.17), eye=(0.3, 1.0, 0.55), magic=(0.25, 1.0, 0.5), blotch=(0.1, 0.2, 0.12)),
}


class Mats:
    """한 생물의 재질 묶음 (팔레트 → 재질). 같은 이름 재질은 unify 로 한 덩어리로 녹일 수 있다"""

    def __init__(self, skin_id, **over):
        p = dict(PAL[skin_id])
        p.update(over)
        self.p = p
        self.flesh = C.skin('flesh', p['flesh'], blotch=p['blotch'], blotch_amt=0.3)
        self.fur = C.skin('fur', p['fur'], blotch=tuple(c * 0.5 for c in p['fur']), blotch_amt=0.4, scale=26, bump=1.3)
        self.bone = style.material('bone', p['bone'], noise_scale=10, noise_mix=0.45, dark=0.55, bump=0.4)
        self.cloth = style.material('cloth', p['cloth'], noise_scale=7, noise_mix=0.5, dark=0.5, bump=0.4)
        self.metal = style.material('metal', p['metal'], noise_scale=12, noise_mix=0.4, dark=0.5, bump=0.3, rough=0.45)
        self.dark = style.material('dark', (0.02, 0.008, 0.005), noise_mix=0.1)
        self.wood = style.material('wood', (0.16, 0.1, 0.05), noise_scale=20, noise_mix=0.5, dark=0.5, bump=0.5)
        self.eye_c = p['eye']
        self.magic_c = p['magic']

    def glow(self, color=None, s=1.4):
        return C.emission('glow', color or self.magic_c, s)


def eyes(m, p, gap, r=0.022):
    for sy in (1, -1):
        C.eye((p[0], p[1] + gap * sy, p[2]), r, m.eye_c)


# ───────────── 무기·소품 ─────────────
def weapon(kind, m, hand, size=1.0):
    h = Vector(hand)
    if kind == 'sword':
        C.limb(h, h + Vector((0.12, 0, 0.55)) * size, 0.03 * size, 0.012 * size, m.metal, sub=0, verts=4)
        C.limb(h + Vector((0, -0.08, 0)) * size, h + Vector((0, 0.08, 0)) * size, 0.02 * size, 0.02 * size, m.metal, sub=0, verts=6)
    elif kind == 'axe' or kind == 'cleaver':
        C.limb(h + Vector((0, 0, -0.1)) * size, h + Vector((0.05, 0, 0.5)) * size, 0.02 * size, 0.02 * size, m.wood, sub=0, verts=6)
        bpy.ops.mesh.primitive_cube_add(size=1, location=h + Vector((0.13, 0, 0.42)) * size)
        b = bpy.context.object
        b.scale = (0.22 * size, 0.025 * size, 0.2 * size if kind == 'axe' else 0.26 * size)
        b.data.materials.append(m.metal)
    elif kind == 'bow':
        pts = [h + Vector((0.05, 0, z * 0.42 * size)) + Vector((-abs(z) ** 2 * 0.12 * size, 0, 0)) for z in (-1, -0.5, 0, 0.5, 1)]
        for i in range(4):
            C.limb(pts[i], pts[i + 1], 0.018 * size, 0.018 * size, m.wood, sub=0, verts=6)
        C.limb(pts[0], pts[4], 0.004, 0.004, m.bone, sub=0, verts=4)
    elif kind == 'staff':
        C.limb(h + Vector((0, 0, -0.5)) * size, h + Vector((0.02, 0, 0.45)) * size, 0.02 * size, 0.018 * size, m.wood, sub=0, verts=6)
        C.ball(h + Vector((0.02, 0, 0.5)) * size, 0.06 * size, m.glow(), sub=1)
    elif kind == 'skullstaff':
        C.limb(h + Vector((0, 0, -0.5)) * size, h + Vector((0.02, 0, 0.42)) * size, 0.02 * size, 0.018 * size, m.wood, sub=0, verts=6)
        C.ball(h + Vector((0.02, 0, 0.5)) * size, 0.07 * size, m.bone, sub=1)
        for sy in (1, -1):
            C.eye(h + Vector((0.07, 0.025 * sy, 0.51)) * size, 0.012 * size, m.magic_c)
    elif kind == 'club':
        C.limb(h + Vector((0, 0, -0.05)) * size, h + Vector((0.1, 0, 0.55)) * size, 0.03 * size, 0.08 * size, m.wood, sub=1, verts=8)
    elif kind == 'dagger':
        C.limb(h, h + Vector((0.18, 0, 0.1)) * size, 0.02 * size, 0.004, m.metal, sub=0, verts=4)
    elif kind == 'hammer':
        C.limb(h + Vector((0, 0, -0.15)) * size, h + Vector((0.04, 0, 0.42)) * size, 0.02 * size, 0.02 * size, m.wood, sub=0, verts=6)
        bpy.ops.mesh.primitive_cube_add(size=1, location=h + Vector((0.05, 0, 0.45)) * size)
        b = bpy.context.object
        b.scale = (0.2 * size, 0.1 * size, 0.1 * size)
        b.data.materials.append(m.metal)
    elif kind == 'spear':
        C.limb(h + Vector((0, 0, -0.55)) * size, h + Vector((0.03, 0, 0.55)) * size, 0.016 * size, 0.016 * size, m.wood, sub=0, verts=6)
        C.limb(h + Vector((0.03, 0, 0.55)) * size, h + Vector((0.05, 0, 0.75)) * size, 0.035 * size, 0.002, m.metal, sub=0, verts=4)
    elif kind == 'scythe':
        C.limb(h + Vector((0, 0, -0.5)) * size, h + Vector((0.02, 0, 0.6)) * size, 0.018 * size, 0.018 * size, m.wood, sub=0, verts=6)
        C.limb(h + Vector((0.02, 0, 0.6)) * size, h + Vector((0.35, 0, 0.45)) * size, 0.03 * size, 0.003, m.metal, sub=0, verts=4)


def horns(m, head, r, kind='curl', mat=None):
    mat = mat or m.bone
    for sy in (1, -1):
        base = Vector(head) + Vector((0, 0.6 * r * sy, 0.7 * r))
        if kind == 'curl':
            p1 = base + Vector((-0.2 * r, 0.5 * r * sy, 0.6 * r))
            p2 = p1 + Vector((-0.5 * r, 0.3 * r * sy, 0.1 * r))
            C.chain([base, p1, p2], [0.22 * r, 0.14 * r, 0.02 * r], mat, joints=False)
        else:  # 곧은 뿔
            C.limb(base, base + Vector((-0.1 * r, 0.25 * r * sy, 1.1 * r)), 0.2 * r, 0.01, mat, sub=0, verts=8)


def wings(m, back, span, mat=None):
    mat = mat or m.flesh
    span *= 0.6  # 막대기처럼 길어 보이지 않게
    for sy in (1, -1):
        b = Vector(back)
        tip = b + Vector((-0.15 * span, 0.7 * span * sy, 0.55 * span))
        mid = b + Vector((-0.25 * span, 0.4 * span * sy, 0.2 * span))
        C.chain([b, mid, tip], [0.025 * span, 0.018 * span, 0.006], m.bone, joints=False)
        # 막: 뼈 사이 얇은 판
        bpy.ops.mesh.primitive_plane_add(size=1, location=(b + tip + mid) / 3 + Vector((0, 0, -0.15 * span)))
        w = bpy.context.object
        w.scale = (0.3 * span, 0.55 * span, 1)
        w.rotation_euler = (math.radians(60) * sy, math.radians(-15), 0)
        sol = w.modifiers.new('Sol', 'SOLIDIFY')
        sol.thickness = 0.01
        w.data.materials.append(mat)


# ───────────── 몸 틀 ─────────────
def humanoid(m, o):
    """인간형. o: height, hunch, bulk, arm, head(ghoul/skull/hood/jackal/mummy/yeti/imp/demon/troll/crone/bare),
    legs(normal/robe/float), robe, weapon, weapon2, horns, wings, tail, body(flesh/bone/fur/cloth), armor, crown, mask"""
    H = o.get('height', 1.0)
    hunch = o.get('hunch', 0.1)
    bulk = o.get('bulk', 1.0)
    arm = o.get('arm', 1.0)
    head = o.get('head', 'ghoul')
    legs = o.get('legs', 'normal')
    # 로브·두건이면 몸 전체가 천 (얼굴·손만 살)
    robed = legs in ('robe', 'float') or head == 'hood'
    body_mat = getattr(m, o.get('body', 'cloth' if robed else 'flesh'))
    s = H
    pel = Vector((0, 0, 0.55 * s))
    chest = Vector((0.12 * hunch * s * 3, 0, 0.9 * s))
    neck = chest + Vector((0.08 * s + hunch * 0.25 * s, 0, 0.12 * s - hunch * 0.06 * s))
    hr = o.get('head_r', 0.11) * s
    hpos = neck + Vector((0.05 * s, 0, hr * 0.8))
    if legs != 'float':
        C.ball(pel, 0.13 * s * bulk, body_mat, scale=(0.9, 1.25, 0.8))
    C.ball((pel + chest) / 2, 0.13 * s * bulk, body_mat, scale=(0.8, 1.1, 1.0))
    C.ball(chest, 0.17 * s * bulk, body_mat, scale=(0.85, 1.2, 0.9), rough=0.02)
    if o.get('belly'):
        C.ball(pel + Vector((0.08 * s, 0, 0.12 * s)), 0.2 * s * bulk * o['belly'], body_mat, scale=(1, 1.1, 0.95))
    C.limb(chest + Vector((0.04 * s, 0, 0.1 * s)), neck, 0.065 * s * bulk, 0.055 * s, body_mat)
    # 머리
    hm = m.bone if head in ('skull',) else (m.fur if head in ('yeti', 'jackal') else (m.flesh if body_mat is m.cloth else body_mat))
    if head in ('human', 'helm', 'turban', 'furhood', 'veil'):
        # 사람 얼굴 (턱 덜 나오게, 이빨 없이)
        C.sculpt_head(hpos, hr, m.flesh, jaw=0.12, brow=0.15, sockets=(0.08, 0.05))
        eyes(m, hpos + Vector((hr * 0.92, 0, hr * 0.12)), hr * 0.34, r=hr * 0.1)
        if o.get('hair'):
            hair = style.material('hair', o['hair'], noise_scale=30, noise_mix=0.5, dark=0.5, bump=0.8)
            C.ball(hpos + Vector((-hr * 0.15, 0, hr * 0.25)), hr * 1.02, hair, scale=(1, 1.02, 0.95), sub=1)
        if o.get('beard'):
            beard = style.material('beard', o['beard'], noise_scale=30, noise_mix=0.5, dark=0.5, bump=0.8)
            C.ball(hpos + Vector((hr * 0.65, 0, -hr * 0.65)), hr * 0.6, beard, scale=(0.7, 1.0, 1.2), sub=1)
        if head == 'helm':
            C.ball(hpos + Vector((0, 0, hr * 0.2)), hr * 1.1, m.metal, scale=(1.05, 1.05, 0.9), sub=1)
            C.limb(hpos + Vector((hr * 1.0, 0, hr * 0.5)), hpos + Vector((hr * 1.1, 0, -hr * 0.2)), hr * 0.1, hr * 0.06, m.metal, sub=0, verts=4)
        elif head == 'turban':
            bpy.ops.mesh.primitive_torus_add(major_radius=hr * 0.85, minor_radius=hr * 0.35, location=hpos + Vector((0, 0, hr * 0.45)))
            bpy.context.object.data.materials.append(m.cloth)
            C.ball(hpos + Vector((0, 0, hr * 0.7)), hr * 0.8, m.cloth, scale=(1, 1, 0.7), sub=1)
        elif head == 'furhood':
            C.ball(hpos + Vector((-hr * 0.25, 0, hr * 0.15)), hr * 1.3, m.fur, scale=(1.0, 1.05, 1.05), sub=1)
            bpy.ops.mesh.primitive_torus_add(major_radius=hr * 0.95, minor_radius=hr * 0.25, location=hpos + Vector((hr * 0.35, 0, 0)), rotation=(0, math.radians(90), 0))
            bpy.context.object.data.materials.append(m.fur)
        elif head == 'veil':
            C.ball(hpos + Vector((-hr * 0.25, 0, hr * 0.1)), hr * 1.25, m.cloth, scale=(1.0, 1.05, 1.1), sub=1)
            C.limb(hpos + Vector((-hr * 0.3, 0, -hr * 0.4)), chest + Vector((-0.02 * s, 0, 0.05 * s)), hr * 1.0, hr * 1.5, m.cloth, sub=1, verts=12)
    elif head == 'hood':
        C.ball(hpos, hr * 1.15, m.cloth, scale=(1.05, 1.0, 1.05))
        C.limb(hpos + Vector((-hr * 0.2, 0, hr * 0.6)), hpos + Vector((-hr * 1.1, 0, hr * 1.7)), hr * 0.75, hr * 0.05, m.cloth, sub=1, verts=10)
        C.limb(hpos + Vector((0, 0, -hr * 0.6)), chest + Vector((0, 0, 0.1 * s)), hr * 0.9, hr * 1.6, m.cloth, sub=1, verts=12)
        C.ball(hpos + Vector((hr * 0.72, 0, -hr * 0.05)), hr * 0.62, m.dark, scale=(0.4, 1, 1.1), sub=0)
        eyes(m, hpos + Vector((hr * 0.95, 0, 0)), hr * 0.32, r=hr * 0.15)
    elif head == 'mummy':
        C.sculpt_head(hpos, hr, m.cloth, jaw=0.15, brow=0.2)
        eyes(m, hpos + Vector((hr * 0.95, 0, hr * 0.1)), hr * 0.35, r=hr * 0.14)
    elif head == 'jackal':
        C.sculpt_head(hpos, hr, m.fur, jaw=0.2, brow=0.25, snout=1.0)
        for sy in (1, -1):
            C.limb(hpos + Vector((-0.02, 0.06 * sy, hr * 0.7)), hpos + Vector((-0.04, 0.08 * sy, hr * 2.2)), 0.035 * s, 0.002, m.fur, sub=0, verts=6)
        eyes(m, hpos + Vector((hr * 0.85, 0, hr * 0.2)), hr * 0.35, r=hr * 0.13)
    else:
        C.sculpt_head(hpos, hr, hm, jaw=0.45 if head in ('ghoul', 'troll', 'demon', 'yeti') else 0.25, brow=0.3, snout=0.25 if head == 'yeti' else 0.0)
        if head in ('ghoul', 'troll', 'demon', 'yeti', 'imp', 'skull', 'crone'):
            C.ball(hpos + Vector((hr * 0.85, 0, -hr * 0.55)), hr * 0.42, m.dark, scale=(0.6, 1.3, 0.7), sub=0)
            C.teeth(hpos + Vector((hr * 1.08, 0, -hr * 0.35)), hr * 0.6, 5, m.bone, length=hr * 0.3)
        eyes(m, hpos + Vector((hr * 0.95, 0, hr * 0.12)), hr * 0.36, r=hr * 0.16)
        if head == 'crone':
            for k in range(6):  # 산발한 머리카락
                a = (k - 2.5) * 0.45
                C.limb(hpos + Vector((-hr * 0.3, math.sin(a) * hr * 0.8, hr * 0.6)), hpos + Vector((-hr * 0.9, math.sin(a) * hr * 1.3, -hr * 1.6)), hr * 0.12, hr * 0.03, m.fur, sub=0, verts=5)
    if o.get('horns'):
        horns(m, hpos, hr, o['horns'])
    if o.get('crown'):
        for k in range(6):
            a = k / 6 * math.pi * 2
            C.limb(hpos + Vector((math.cos(a) * hr * 0.8, math.sin(a) * hr * 0.8, hr * 0.75)), hpos + Vector((math.cos(a) * hr * 0.9, math.sin(a) * hr * 0.9, hr * 1.35)), hr * 0.12, 0.003, getattr(m, o['crown']) if isinstance(o['crown'], str) else m.metal, sub=0, verts=4)
    if o.get('mask'):
        C.ball(hpos + Vector((hr * 0.75, 0, 0)), hr * 0.75, m.bone, scale=(0.4, 1, 1.1), sub=1)
        eyes(m, hpos + Vector((hr * 1.08, 0, hr * 0.1)), hr * 0.32, r=hr * 0.14)
    # 팔
    hands = []
    for sy in (1, -1):
        sh = chest + Vector((0.0, 0.2 * s * bulk * sy, 0.06 * s))
        el = sh + Vector((0.1 * s, 0.08 * s * sy, -0.26 * s * arm))
        wr = el + Vector((0.12 * s, -0.02 * s * sy, -0.22 * s * arm))
        arm_mat = m.cloth if (legs in ('robe', 'float') or head == 'hood') else body_mat
        C.ball(sh, 0.075 * s * bulk, arm_mat)
        C.chain([sh, el], [0.07 * s * bulk, 0.06 * s * bulk], arm_mat)
        C.chain([el, wr], [0.06 * s * bulk if arm_mat is m.cloth else 0.045 * s * bulk, 0.035 * s * bulk], arm_mat)
        if arm_mat is m.cloth:
            C.ball(wr, 0.03 * s, body_mat if body_mat is not m.cloth else m.flesh)
        hands.append(wr)
        if o.get('claws', head in ('ghoul', 'troll', 'yeti', 'demon', 'imp')):
            C.claws(wr, (1, 0.1 * sy, -0.6), m.bone, n=3, length=0.09 * s, spread=0.03 * s)
    if o.get('weapon'):
        weapon(o['weapon'], m, hands[0], s * o.get('wsize', 1.0))
    if o.get('weapon2'):
        weapon(o['weapon2'], m, hands[1], s * o.get('wsize', 1.0))
    # 다리 / 로브
    if legs == 'normal':
        for sy in (1, -1):
            hip = pel + Vector((0, 0.1 * s * bulk * sy, -0.03 * s))
            kn = hip + Vector((0.1 * s, 0.03 * s * sy, -0.24 * s))
            an = Vector((-0.02 * s, hip.y + 0.03 * s * sy, 0.07 * s))
            C.chain([hip, kn, an], [0.075 * s * bulk, 0.055 * s * bulk, 0.04 * s * bulk], body_mat)
            C.limb(an, an + Vector((0.13 * s, 0.01 * sy, -0.05 * s)), 0.04 * s * bulk, 0.025 * s, body_mat)
    if legs in ('robe', 'float') or o.get('robe'):
        top = pel + Vector((0, 0, 0.15 * s))
        bot_z = 0.0 if legs != 'float' else 0.18 * s
        bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.3 * s * bulk, radius2=0.14 * s * bulk, depth=top.z - bot_z, location=(top.x - 0.02, 0, (top.z + bot_z) / 2))
        r = bpy.context.object
        C.displace(r, 0.04 * s, 0.15, seed=7)
        r.data.materials.append(m.cloth)
        C.smooth(r, 1)
    if o.get('wings'):
        wings(m, chest + Vector((-0.12 * s, 0, 0.05 * s)), o['wings'] * s)
    if o.get('tail'):
        C.chain([pel + Vector((-0.12 * s, 0, 0)), pel + Vector((-0.35 * s, 0, -0.2 * s)), pel + Vector((-0.5 * s, 0, -0.45 * s))], [0.04 * s, 0.025 * s, 0.006 * s], body_mat, joints=False)
    if o.get('armor'):
        # 가슴판은 몸에 붙게 얇게, 어깨 보호대는 작게
        C.ball(chest + Vector((0.1 * s * bulk ** 0.5, 0, 0.0)), 0.13 * s * bulk ** 0.7, m.metal, scale=(0.45, 1.15, 0.85), sub=1)
        for sy in (1, -1):
            C.ball(chest + Vector((0, 0.21 * s * bulk * sy, 0.1 * s)), 0.07 * s * bulk ** 0.7, m.metal, scale=(1, 1, 0.55), sub=1)
    if o.get('ribs'):
        for k in range(4):
            z = chest.z + 0.05 * s - k * 0.055 * s
            for sy in (1, -1):
                C.limb(Vector((chest.x + 0.1 * s, 0.02 * sy, z)), Vector((chest.x + 0.05 * s, 0.14 * s * sy, z - 0.03 * s)), 0.012 * s, 0.01 * s, m.bone, sub=0, verts=6)
    if o.get('aura'):
        for k in range(5):
            a = k / 5 * math.pi * 2
            C.ball(chest + Vector((math.cos(a) * 0.3 * s, math.sin(a) * 0.3 * s, math.sin(a * 2) * 0.2 * s)), 0.03 * s, m.glow(s=2), sub=0)
    C.unify(body_mat.name, 0.011 * s, seed=1)


def beast(m, o):
    """네발짐승. o: size, spikes, mane, horns, fur(mat), lean, crystals"""
    s = o.get('size', 1.0)
    mat = getattr(m, o.get('body', 'fur'))
    lean = o.get('lean', 1.0)
    C.ball((-0.3 * s, 0, 0.48 * s), 0.13 * s, mat, scale=(1.1, 0.9 * lean, 0.95), rough=0.03)
    C.ball((-0.05 * s, 0, 0.5 * s), 0.13 * s, mat, scale=(1.3, 0.8 * lean, 0.85), rough=0.03)
    C.ball((0.2 * s, 0, 0.53 * s), 0.17 * s, mat, scale=(1.0, 0.95, 1.0), rough=0.04)
    C.limb((0.28 * s, 0, 0.6 * s), (0.42 * s, 0, 0.68 * s), 0.12 * s, 0.1 * s, mat)
    C.sculpt_head((0.5 * s, 0, 0.72 * s), 0.14 * s, mat, jaw=0.3, brow=0.35, snout=0.45)
    C.ball((0.62 * s, 0, 0.66 * s), 0.04 * s, m.dark, scale=(1.3, 0.9, 0.6), sub=0)
    C.teeth((0.64 * s, 0, 0.685 * s), 0.06 * s, 4, m.bone, length=0.03 * s)
    for sy in (1, -1):
        C.eye((0.58 * s, 0.045 * s * sy, 0.76 * s), 0.016 * s, m.eye_c)
        C.limb((0.47 * s, 0.06 * sy * s, 0.8 * s), (0.44 * s, 0.08 * sy * s, 0.92 * s), 0.035 * s, 0.002, mat, sub=0, verts=6)
        C.chain([(0.22 * s, 0.08 * s * sy, 0.42 * s), (0.26 * s, 0.09 * s * sy, 0.2 * s), (0.27 * s, 0.09 * s * sy, 0.03)], [0.06 * s, 0.04 * s, 0.032 * s], mat)
        C.chain([(-0.32 * s, 0.08 * s * sy, 0.4 * s), (-0.2 * s, 0.09 * s * sy, 0.22 * s), (-0.3 * s, 0.09 * s * sy, 0.03)], [0.075 * s, 0.045 * s, 0.032 * s], mat)
    C.chain([(-0.42 * s, 0, 0.52 * s), (-0.6 * s, 0, 0.45 * s), (-0.72 * s, 0, 0.32 * s)], [0.05 * s, 0.035 * s, 0.015 * s], mat, joints=False)
    if o.get('spikes'):
        sm = getattr(m, o.get('spike_mat', 'bone'))
        for k in range(7):
            x = 0.25 - k * 0.08
            C.limb((x * s, 0, (0.64 - abs(x) * 0.15) * s), ((x - 0.04) * s, 0, (0.8 - abs(x) * 0.15) * s), 0.03 * s, 0.002, sm, sub=0, verts=5)
    if o.get('mane'):
        C.ball((0.3 * s, 0, 0.62 * s), 0.2 * s, mat, scale=(0.8, 1.2, 1.0), rough=0.05)
    if o.get('horns'):
        horns(m, (0.5 * s, 0, 0.72 * s), 0.12 * s, o['horns'])
    if o.get('crystals'):
        g = m.glow(s=1.2)
        for k in range(5):
            x = 0.2 - k * 0.12
            C.limb((x * s, 0, 0.6 * s), ((x - 0.03) * s, 0.02, 0.85 * s), 0.05 * s, 0.002, g, sub=0, verts=5)
    if o.get('flames'):
        g = m.glow(s=2.0)
        for k in range(6):
            x = 0.25 - k * 0.1
            C.limb((x * s, 0, 0.62 * s), ((x - 0.08) * s, 0, 0.82 * s), 0.04 * s, 0.002, g, sub=0, verts=5)
    C.unify(mat.name, 0.011 * s, bump=0.012 * s, seed=2)
    return math.radians(30)


def blob(m, o):
    """살덩이 (부푼 시체·뒤틀린 살덩이·부패의 어머니). o: size, boils, arms, legs, mouths, eggs, tentacles, eyes_n"""
    s = o.get('size', 1.0)
    rnd = random.Random(o.get('seed', 3))
    C.ball((0, 0, 0.45 * s), 0.38 * s, m.flesh, scale=(1.0, 1.0, 1.05), rough=0.05 * s)
    for k in range(o.get('boils', 8)):
        a = rnd.uniform(0, 6.28)
        z = rnd.uniform(0.25, 0.75)
        C.ball((math.cos(a) * 0.33 * s, math.sin(a) * 0.33 * s, z * s), rnd.uniform(0.05, 0.1) * s, m.flesh, sub=1)
    if o.get('head', True):
        C.sculpt_head((0.2 * s, 0, 0.88 * s), 0.11 * s, m.flesh, jaw=0.4, brow=0.3)
        C.ball((0.29 * s, 0, 0.82 * s), 0.05 * s, m.dark, scale=(0.6, 1.3, 0.7), sub=0)
        eyes(m, (0.3 * s, 0, 0.9 * s), 0.04 * s, r=0.018 * s)
    for sy in (1, -1):
        if o.get('arms', True):
            C.chain([(0.1 * s, 0.33 * s * sy, 0.6 * s), (0.2 * s, 0.42 * s * sy, 0.35 * s), (0.3 * s, 0.38 * s * sy, 0.15 * s)], [0.07 * s, 0.05 * s, 0.04 * s], m.flesh)
        if o.get('legs', True):
            C.chain([(0, 0.15 * s * sy, 0.2 * s), (0.05 * s, 0.17 * s * sy, 0.03)], [0.09 * s, 0.07 * s], m.flesh)
    for k in range(o.get('mouths', 0)):
        a = (k - (o['mouths'] - 1) / 2) * 0.6
        p = Vector((math.cos(a) * 0.36 * s, math.sin(a) * 0.36 * s, 0.5 * s))
        C.ball(p, 0.07 * s, m.dark, scale=(0.4, 1.2, 0.7), sub=0)
        C.teeth(p + Vector((0.03 * s, 0, 0.04 * s)), 0.1 * s, 4, m.bone, length=0.03 * s)
    for k in range(o.get('eyes_n', 0)):
        a = rnd.uniform(-1.2, 1.2)
        C.eye((math.cos(a) * 0.38 * s, math.sin(a) * 0.38 * s, rnd.uniform(0.4, 0.75) * s), 0.025 * s, m.eye_c)
    for k in range(o.get('eggs', 0)):
        a = rnd.uniform(0, 6.28)
        C.ball((math.cos(a) * 0.45 * s, math.sin(a) * 0.45 * s, 0.1 * s), 0.08 * s, m.bone, scale=(1, 1, 1.3), sub=1)
    for k in range(o.get('tentacles', 0)):
        a = k / o['tentacles'] * math.pi * 2
        C.chain([(math.cos(a) * 0.3 * s, math.sin(a) * 0.3 * s, 0.3 * s), (math.cos(a) * 0.6 * s, math.sin(a) * 0.6 * s, 0.25 * s), (math.cos(a + 0.4) * 0.8 * s, math.sin(a + 0.4) * 0.8 * s, 0.05 * s)], [0.07 * s, 0.045 * s, 0.015 * s], m.flesh, joints=False)
    C.unify(m.flesh.name, 0.012 * s, seed=3)


def insect(m, o):
    """벌레 (스카라브·벌레 떼·쥐 떼). o: size, n(마리), horn, shell(metal/bone/fur)"""
    s = o.get('size', 1.0)
    n = o.get('n', 1)
    shell = getattr(m, o.get('shell', 'metal'))
    rnd = random.Random(5)
    spots = [(0, 0)] if n == 1 else [(rnd.uniform(-0.32, 0.32) * s, rnd.uniform(-0.25, 0.25) * s) for _ in range(n)]
    for (ox, oy) in spots:
        k = 1.0 if n == 1 else 0.6
        C.ball((ox, oy, 0.18 * s * k), 0.22 * s * k, shell, scale=(1.3, 1.0, 0.6), sub=2)
        C.ball((ox + 0.27 * s * k, oy, 0.17 * s * k), 0.09 * s * k, shell, scale=(1, 1.1, 0.8), sub=1)
        if o.get('horn'):
            C.limb((ox + 0.33 * s * k, oy, 0.2 * s * k), (ox + 0.5 * s * k, oy, 0.38 * s * k), 0.04 * s * k, 0.003, shell, sub=0, verts=6)
        for sy in (1, -1):
            C.eye((ox + 0.34 * s * k, oy + 0.04 * s * k * sy, 0.2 * s * k), 0.016 * s * k, m.eye_c)
            for j in range(3):
                x = ox + (0.12 - j * 0.12) * s * k
                C.chain([(x, oy + 0.1 * s * k * sy, 0.15 * s * k), (x + 0.05 * s * k, oy + 0.28 * s * k * sy, 0.12 * s * k), (x + 0.02 * s * k, oy + 0.34 * s * k * sy, 0.0)], [0.022 * s * k, 0.016 * s * k, 0.008 * s * k], m.bone, joints=False)
    return math.radians(20)


def toad(m, o):
    s = o.get('size', 1.0)
    C.ball((0, 0, 0.3 * s), 0.36 * s, m.flesh, scale=(1.2, 1.1, 0.8), rough=0.03 * s)
    C.sculpt_head((0.3 * s, 0, 0.42 * s), 0.2 * s, m.flesh, jaw=0.3, brow=0.0)
    C.ball((0.45 * s, 0, 0.35 * s), 0.12 * s, m.dark, scale=(0.5, 1.6, 0.4), sub=0)
    for sy in (1, -1):
        C.ball((0.35 * s, 0.15 * s * sy, 0.58 * s), 0.07 * s, m.flesh)
        C.eye((0.4 * s, 0.17 * s * sy, 0.6 * s), 0.035 * s, m.eye_c)
        C.chain([(0.2 * s, 0.25 * s * sy, 0.25 * s), (0.35 * s, 0.32 * s * sy, 0.08 * s), (0.42 * s, 0.33 * s * sy, 0.0)], [0.07 * s, 0.05 * s, 0.04 * s], m.flesh)
        C.chain([(-0.25 * s, 0.3 * s * sy, 0.25 * s), (-0.1 * s, 0.42 * s * sy, 0.12 * s), (-0.3 * s, 0.4 * s * sy, 0.0)], [0.1 * s, 0.07 * s, 0.05 * s], m.flesh)
    rnd = random.Random(8)
    for k in range(10):
        a = rnd.uniform(-2.5, 2.5)
        C.ball((math.cos(a) * 0.38 * s - 0.05 * s, math.sin(a) * 0.36 * s, rnd.uniform(0.3, 0.55) * s), rnd.uniform(0.03, 0.05) * s, m.flesh, sub=1)
    C.unify(m.flesh.name, 0.012 * s, seed=4)
    return math.radians(10)


def golem(m, o):
    """골렘 (돌·얼음 수정·뼈). o: size, mat(metal/bone/...), core(빛나는 심장), crystal"""
    s = o.get('size', 1.0)
    mat = getattr(m, o.get('body', 'metal'))
    rnd = random.Random(9)

    def rock(p, r, sc=(1, 1, 1)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r * s, location=Vector(p) * s)
        x = bpy.context.object
        x.scale = sc
        C.displace(x, 0.25 * r * s, r * s * 0.8, seed=rnd.randint(0, 999))
        x.data.materials.append(mat)
        return x
    rock((0, 0, 0.6), 0.28, (0.9, 1.3, 0.8))
    rock((0.05, 0, 0.95), 0.32, (0.9, 1.4, 0.9))
    rock((0.18, 0, 1.25), 0.14)
    for sy in (1, -1):
        rock((0.05, 0.45 * sy, 1.05), 0.14)
        rock((0.12, 0.55 * sy, 0.78), 0.12)
        rock((0.2, 0.55 * sy, 0.5), 0.15)
        rock((0.0, 0.18 * sy, 0.32), 0.13)
        rock((0.02, 0.2 * sy, 0.1), 0.13, (1.2, 1, 0.7))
    C.eye((0.3 * s, 0.05 * s, 1.27 * s), 0.02 * s, m.eye_c)
    C.eye((0.3 * s, -0.05 * s, 1.27 * s), 0.02 * s, m.eye_c)
    if o.get('core'):
        C.ball((0.3 * s, 0, 0.95 * s), 0.09 * s, m.glow(s=2.5), sub=1)
    if o.get('crystal'):
        g = m.glow(s=1.0)
        for k in range(6):
            a = k / 6 * math.pi * 2
            C.limb(Vector((math.cos(a) * 0.15, math.sin(a) * 0.3, 1.1)) * s, Vector((math.cos(a) * 0.3, math.sin(a) * 0.6, 1.55)) * s, 0.06 * s, 0.002, g, sub=0, verts=5)
    for ob in bpy.context.scene.objects:
        if ob.type == 'MESH' and ob.data.materials and ob.data.materials[0] == mat:
            bpy.context.view_layer.objects.active = ob
            ob.select_set(True)
            bpy.ops.object.shade_flat()
            ob.select_set(False)


def bone_golem(m, o):
    """뼈 골렘 (강령술사): 갈비뼈 통에 초록 혼불, 거대한 뼈 주먹, 등에 솟은 뼈창, 해골 머리"""
    B = m.bone
    rnd = random.Random(4)
    G = m.glow(s=3.2)

    def bone(a, b, r, end=1.55):
        """양 끝이 뭉툭한 긴 뼈"""
        a, b = Vector(a), Vector(b)
        C.limb(a, b, r, r * 0.85, B, sub=0, verts=9)
        d = (b - a).normalized()
        side = d.cross(Vector((0.3, 0.2, 1))).normalized()
        for p in (a, b):
            for k in (1, -1):
                C.ball(p + side * r * 0.62 * k, r * end * 0.72, B, sub=1)

    def skull(p, r, look=(1, 0, -0.1), jaw=True, lit=True):
        p, f = Vector(p), Vector(look).normalized()
        sd = Vector((0, 0, 1)).cross(f).normalized()
        up = f.cross(sd)
        C.ball(p, r, B, scale=(1.05, 0.95, 0.98))
        C.ball(p + f * r * 0.62 - up * r * 0.38, r * 0.62, B, scale=(0.9, 1.0, 0.75))
        for k in (1, -1):
            e = p + f * r * 0.84 + sd * r * 0.38 * k + up * r * 0.02
            C.ball(e, r * 0.29, m.dark, sub=1)
            if lit:
                C.eye(e + f * r * 0.2, r * 0.15, m.eye_c)
            C.ball(p + f * r * 0.55 + sd * r * 0.66 * k - up * r * 0.22, r * 0.26, B, sub=1)
        C.ball(p + f * r * 1.12 - up * r * 0.28, r * 0.13, m.dark, sub=0)
        if jaw:
            C.ball(p + f * r * 0.62 - up * r * 1.02, r * 0.46, B, scale=(1.0, 0.95, 0.5))
            for t in range(5):
                q = p + f * r * 1.13 + sd * (t - 2) * r * 0.17 - up * r * 0.72
                C.limb(q, q - up * r * 0.2, r * 0.075, r * 0.05, B, sub=0, verts=5)

    # 골반·등뼈
    C.ball((-0.02, 0, 0.62), 0.17, B, scale=(0.8, 1.35, 0.7))
    for k in range(6):
        t = k / 5
        C.ball((-0.1 - math.sin(t * 2.4) * 0.12, 0, 0.7 + t * 0.62), 0.085, B, scale=(1, 1.15, 0.72))
    # 가슴 속 혼불 + 갈비뼈
    C.ball((0.06, 0, 1.02), 0.15, G, scale=(0.9, 1.0, 1.15), sub=1)
    for k in range(5):
        z = 0.76 + k * 0.135
        w = 0.27 + math.sin((k + 0.8) / 5.2 * math.pi) * 0.13
        for sy in (1, -1):
            pts = []
            for i in range(7):
                a = i / 6 * 2.55
                pts.append(Vector((-0.2 + (1 - math.cos(a)) * 0.24, math.sin(a) * w * sy, z + math.sin(a) * 0.05 - i * 0.012)))
            for i in range(6):
                C.limb(pts[i], pts[i + 1], 0.036 - i * 0.002, 0.034 - i * 0.002, B, sub=0, verts=7)
    C.limb((0.27, 0, 0.84), (0.24, 0, 1.3), 0.045, 0.055, B, sub=0, verts=7)
    # 어깨: 해골을 얹은 뼈 뭉치 / 팔: 겹친 긴 뼈 / 주먹: 뼈마디 덩어리
    for sy in (1, -1):
        sh = Vector((0.0, 0.47 * sy, 1.4))
        C.ball(sh, 0.18, B, scale=(1.05, 1.0, 0.85))
        skull(sh + Vector((0.12, 0.05 * sy, 0.1)), 0.12, (1, 0.35 * sy, -0.05), jaw=False, lit=False)
        bone((-0.05, 0.1 * sy, 1.4), sh, 0.05)
        el = Vector((0.1, 0.7 * sy, 0.98))
        for q in ((0.05, 0.03, 0), (-0.05, -0.02, 0.02), (0.0, 0.06, -0.03)):
            bone(sh + Vector(q), el + Vector(q), 0.052)
        C.ball(el, 0.11, B)
        C.limb(el, el + Vector((-0.2, 0.12 * sy, 0.14)), 0.05, 0.004, B, sub=0, verts=6)
        hd = Vector((0.34, 0.66 * sy, 0.46))
        for q in ((0.06, 0.05, 0), (-0.05, -0.04, 0.02), (0.0, 0.07, -0.05), (0.04, -0.05, 0.05)):
            bone(el + Vector(q), hd + Vector(q), 0.05)
        C.ball(hd + Vector((0.03, 0, -0.07)), 0.2, B, scale=(1.05, 1.0, 0.92))
        for i in range(4):
            y = (i - 1.5) * 0.105
            k0 = hd + Vector((0.13, y, 0.02))
            k1 = hd + Vector((0.27, y, -0.1))
            k2 = hd + Vector((0.2, y, -0.25))
            C.ball(k0, 0.066, B)
            bone(k0, k1, 0.045)
            C.limb(k1, k2, 0.047, 0.03, B, sub=0, verts=7)
        for i in range(3):
            y = (i - 1) * 0.12
            C.limb(hd + Vector((0.08, y, 0.08)), hd + Vector((0.2, y * 1.4, 0.25)), 0.04, 0.003, B, sub=0, verts=6)
        # 다리
        hp, kn, ft = Vector((0, 0.2 * sy, 0.58)), Vector((0.18, 0.31 * sy, 0.33)), Vector((0.02, 0.32 * sy, 0.07))
        for q in ((0.04, 0.03, 0), (-0.04, -0.03, 0)):
            bone(hp + Vector(q), kn + Vector(q), 0.058)
            bone(kn + Vector(q), ft + Vector(q), 0.052)
        C.ball(kn + Vector((0.04, 0, 0)), 0.095, B)
        C.ball(ft + Vector((0.03, 0, -0.02)), 0.095, B, scale=(1.1, 1, 0.6))
        for i in range(3):
            C.limb(ft + Vector((0.05, (i - 1) * 0.07, -0.02)), ft + Vector((0.25, (i - 1) * 0.1, -0.05)), 0.042, 0.012, B, sub=0, verts=6)
    # 등에 솟은 뼈창
    for k in range(7):
        a = (k - 3) / 3
        base = Vector((-0.24, a * 0.36, 1.32 - abs(a) * 0.1))
        C.limb(base, base + Vector((-0.26 - rnd.random() * 0.08, a * 0.26, 0.5 - abs(a) * 0.18 + rnd.uniform(-0.06, 0.06))), 0.055, 0.004, B, sub=0, verts=6)
    # 목·머리
    C.limb((-0.12, 0, 1.36), (0.16, 0, 1.5), 0.07, 0.06, B, sub=0, verts=8)
    skull((0.24, 0, 1.6), 0.185, (1, 0, -0.18))
    for sy in (1, -1):
        b0 = Vector((0.18, 0.13 * sy, 1.7))
        C.chain([b0, b0 + Vector((-0.06, 0.14 * sy, 0.1)), b0 + Vector((0.02, 0.2 * sy, 0.27))], [0.05, 0.036, 0.004], B, joints=False)


def crows(m, o):
    """시체 까마귀 떼: 날개 편 까마귀 세 마리"""
    feather = C.skin('fur', (0.03, 0.03, 0.035), blotch=(0.02, 0.02, 0.03), blotch_amt=0.4, scale=30, bump=1.0)
    for i, (x, y, z) in enumerate([(0, 0, 0.5), (-0.22, 0.18, 0.68), (-0.16, -0.2, 0.36)]):
        k = 1.0 if i == 0 else 0.8
        C.ball((x, y, z), 0.13 * k, feather, scale=(1.5, 0.9, 0.9))
        C.ball((x + 0.18 * k, y, z + 0.06), 0.075 * k, feather)
        C.limb((x + 0.2 * k, y, z + 0.03), (x + 0.3 * k, y, z), 0.02 * k, 0.002, m.bone, sub=0, verts=5)
        C.eye((x + 0.19 * k, y + 0.03, z + 0.07), 0.012, (1.0, 0.2, 0.05))
        for sy in (1, -1):
            bpy.ops.mesh.primitive_plane_add(size=1, location=(x - 0.02, y + 0.2 * k * sy, z + 0.08))
            w = bpy.context.object
            w.scale = (0.14 * k, 0.22 * k, 1)
            w.rotation_euler = (math.radians(-40 * sy), 0, math.radians(10 * sy))
            C.displace(w, 0.02, 0.05, seed=i)
            sol = w.modifiers.new('Sol', 'SOLIDIFY')
            sol.thickness = 0.015
            w.data.materials.append(feather)
        C.limb((x - 0.12 * k, y, z), (x - 0.25 * k, y, z - 0.03), 0.04 * k, 0.01, feather, sub=0, verts=5)


def leech(m, o):
    """늪 거머리: 마디진 몸통, 앞쪽에 이빨 고리"""
    s = o.get('size', 1.0)
    pts = [(-0.4, 0, 0.08), (-0.2, 0.05, 0.12), (0.0, 0, 0.16), (0.18, -0.04, 0.22), (0.3, 0, 0.32)]
    for i, p in enumerate(pts):
        C.ball(Vector(p) * s, (0.1 + 0.03 * math.sin(i)) * s, m.flesh, scale=(1.2, 1, 0.9))
    C.unify(m.flesh.name, 0.01 * s, bump=0.008, seed=6)
    mouth = Vector((0.38, 0, 0.36)) * s
    C.ball(mouth, 0.07 * s, m.dark, scale=(0.4, 1, 1), sub=0)
    for k in range(8):
        a = k / 8 * math.pi * 2
        base = mouth + Vector((0.02, math.cos(a) * 0.06, math.sin(a) * 0.06)) * s
        C.limb(base, base + Vector((0.05, -math.cos(a) * 0.02, -math.sin(a) * 0.02)) * s, 0.01 * s, 0.001, m.bone, sub=0, verts=4)
    return math.radians(25)


def spirit(m, o):
    """얼음 정령: 떠다니는 수정 핵 + 얼음 조각 고리 + 연기 꼬리"""
    s = o.get('size', 1.0)
    g = m.glow(s=1.6)
    ice = style.material('ice', (0.4, 0.6, 0.8), noise_mix=0.3, rough=0.15)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.16 * s, location=(0, 0, 0.7 * s))
    core = bpy.context.object
    core.scale = (0.8, 0.8, 1.4)
    core.data.materials.append(g)
    for k in range(7):
        a = k / 7 * math.pi * 2
        C.limb(Vector((math.cos(a) * 0.28, math.sin(a) * 0.28, 0.6 + math.sin(a * 2) * 0.1)) * s, Vector((math.cos(a) * 0.42, math.sin(a) * 0.42, 0.75 + math.sin(a * 2) * 0.1)) * s, 0.05 * s, 0.002, ice, sub=0, verts=4)
    C.chain([Vector((0, 0, 0.55)) * s, Vector((-0.1, 0, 0.35)) * s, Vector((-0.05, 0, 0.12)) * s], [0.12 * s, 0.07 * s, 0.01], ice, joints=False)
    eyes(m, (0.13 * s, 0, 0.78 * s), 0.05 * s, r=0.02 * s)


def eyestalk(m, o):
    s = o.get('size', 1.0)
    C.chain([(0, 0, 0.0), (0.03 * s, 0, 0.4 * s), (-0.02 * s, 0, 0.8 * s)], [0.14 * s, 0.1 * s, 0.09 * s], m.flesh, joints=False)
    for k in range(4):
        a = k / 4 * math.pi * 2
        C.chain([(0, 0, 0.1 * s), (math.cos(a) * 0.25 * s, math.sin(a) * 0.25 * s, 0.05), (math.cos(a) * 0.35 * s, math.sin(a) * 0.35 * s, 0.0)], [0.07 * s, 0.04 * s, 0.01], m.flesh, joints=False)
    C.unify(m.flesh.name, 0.012 * s, seed=7)
    eye_ball = style.material('eyeball', (0.6, 0.55, 0.5), noise_mix=0.3, rough=0.2)
    C.ball((0.02 * s, 0, 1.0 * s), 0.2 * s, eye_ball, sub=2)
    C.ball((0.2 * s, 0, 1.0 * s), 0.09 * s, m.glow(m.eye_c, 1.6), scale=(0.4, 1, 1), sub=1)
    C.ball((0.23 * s, 0, 1.0 * s), 0.04 * s, m.dark, scale=(0.4, 1, 1), sub=0)


# ───────────── 목록: 키 → (팔레트, 틀, 옵션, 가로, 세로(게임 1배), 발 originY) ─────────────
H = humanoid
JOBS = {}


def mob(key, skin, fn, o, w, h, oy=0.95, over=None):
    JOBS[key] = (skin, fn, o, w, h, oy, over or {})


# 일반 몹 (art_<기본>_<지역>, 크기 = monsterArt.ts BASES)
mob('art_ghoul_forest', 'forest', H, dict(head='ghoul', hunch=0.25, arm=1.25, ribs=True), 52, 60)
mob('art_ghoul_swamp', 'swamp', H, dict(head='ghoul', hunch=0.25, arm=1.25, ribs=True), 52, 60)
mob('art_ghoul_snow', 'snow', H, dict(head='ghoul', hunch=0.25, arm=1.25, ribs=True), 52, 60)
mob('art_wolf_forest', 'forest', beast, dict(spikes=True, spike_mat='fur'), 64, 40, 0.92)
mob('art_wolf_snow', 'snow', beast, dict(spikes=True, spike_mat='fur'), 64, 40, 0.92)
mob('art_skeleton_forest', 'forest', H, dict(head='skull', body='bone', hunch=0.05, bulk=0.7, weapon='sword', ribs=True, claws=False), 44, 64)
mob('art_skeleton_necro', 'necro', H, dict(head='skull', body='bone', hunch=0.05, bulk=0.7, weapon='sword', ribs=True, claws=False), 44, 64)
for sk in ('forest', 'desert', 'snow'):
    mob(f'art_archer_{sk}', sk, H, dict(head='skull', body='bone', hunch=0.05, bulk=0.7, weapon='bow', ribs=True, claws=False), 48, 64)
mob('art_archer_hell', 'hell', H, dict(head='skull', body='bone', hunch=0.05, bulk=0.75, weapon='bow', horns='straight', ribs=True, claws=False), 48, 64)
mob('art_cultist_forest', 'forest', H, dict(head='hood', legs='robe', bulk=0.85, weapon='dagger', aura=True, claws=False), 48, 68)
mob('art_cultist_hell', 'hell', H, dict(head='hood', legs='robe', bulk=0.85, weapon='staff', horns='straight', aura=True, claws=False), 48, 68)
for sk in ('forest', 'swamp', 'desert', 'snow', 'hell'):
    mob(f'art_bloater_{sk}', sk, blob, dict(size=0.9, boils=9), 60, 60)
mob('art_bloater_rift', 'rift', blob, dict(size=0.9, boils=6, mouths=3, eyes_n=5, head=False), 60, 60)
mob('art_troll_forest', 'forest', H, dict(head='troll', hunch=0.2, bulk=1.5, arm=1.3, weapon='club', wsize=1.3), 72, 84)
for sk in ('forest', 'swamp', 'desert', 'snow', 'hell'):
    mob(f'art_shaman_{sk}', sk, H, dict(head='ghoul', mask=True, hunch=0.2, bulk=0.8, height=0.85, weapon='skullstaff', legs='robe', claws=False), 48, 66)
mob('art_shaman_necro', 'necro', H, dict(head='skull', body='bone', hunch=0.1, bulk=0.75, weapon='staff', legs='robe', claws=False), 48, 66)
mob('art_insect_swamp', 'swamp', insect, dict(n=5, shell='fur'), 48, 32, 0.9)
mob('art_toad_swamp', 'swamp', toad, dict(), 64, 48, 0.9)
mob('art_hag_swamp', 'swamp', H, dict(head='crone', hunch=0.3, bulk=0.8, legs='robe', weapon='staff', claws=True), 52, 70)
mob('art_bogbeast_swamp', 'swamp', H, dict(head='troll', hunch=0.3, bulk=1.7, arm=1.4), 84, 80)
mob('art_mummy_desert', 'desert', H, dict(head='mummy', body='cloth', hunch=0.08, bulk=0.85, arm=1.1, claws=False), 44, 66)
mob('art_scarab_desert', 'desert', insect, dict(horn=True), 56, 36, 0.9)
mob('art_jackal_desert', 'desert', H, dict(head='jackal', legs='robe', bulk=0.85, weapon='staff', claws=False), 50, 72)
mob('art_golem_desert', 'desert', golem, dict(body='fur'), 80, 92)
mob('art_bonegolem_necro', 'necro', bone_golem, dict(), 108, 104, over=dict(bone=(0.62, 0.56, 0.42)))
mob('art_wraith_snow', 'snow', H, dict(head='hood', legs='float', bulk=0.85, aura=True, claws=True), 54, 76)
mob('art_yeti_snow', 'snow', H, dict(head='yeti', body='fur', hunch=0.15, bulk=1.6, arm=1.3), 76, 88)
mob('art_imp_hell', 'hell', H, dict(head='imp', height=0.75, hunch=0.15, bulk=0.8, horns='straight', wings=0.6, tail=True), 44, 50)
mob('art_hound_hell', 'hell', beast, dict(spikes=True, flames=True, horns='curl'), 64, 44, 0.92)
mob('art_demon_hell', 'hell', H, dict(head='demon', hunch=0.12, bulk=1.6, horns='curl', wings=1.0, tail=True), 84, 100)
mob('art_eye_rift', 'rift', eyestalk, dict(), 50, 80)
# 새 몹 5종
mob('art_crow_forest', 'forest', crows, dict(), 56, 48, 0.95)
mob('art_leech_swamp', 'swamp', leech, dict(), 56, 36, 0.9)
mob('art_jackalw_desert', 'desert', H, dict(head='jackal', hunch=0.12, bulk=0.9, weapon='sword', weapon2='sword', armor=True, claws=False), 50, 70)
mob('art_spirit_snow', 'snow', spirit, dict(), 44, 60)
mob('art_hellhound_hell', 'hell', beast, dict(spikes=True, spike_mat='bone', flames=True, horns='straight', size=1.0), 64, 44, 0.92)

# 준보스·보스 (boss_<id>, 크기 = bossArt.ts 의 절반 → 2배로 나옴)
def boss(key, skin, fn, o, W, Hh, oy=0.95, over=None):
    mob(key, skin, fn, o, W / 2, Hh / 2, oy, over)


# 피투성이 도살자: 자세한 전용 모습 (boss_butcher.py — 자루 가면·피 젖은 앞치마·고기 갈고리·큰 식칼)
def butcher_fn(m, o):
    import boss_butcher as BB
    BB.butcher(m, o, humanoid)


boss('boss_butcher', 'forest', butcher_fn, dict(hunch=0.15, bulk=1.3, belly=1.05, wsize=1.4, height=1.1), 130, 150, over=dict(flesh=(0.15, 0.095, 0.075), blotch=(0.16, 0.025, 0.015)))
boss('boss_wolfLord', 'forest', beast, dict(size=1.3, spikes=True, spike_mat='bone', mane=True, horns='curl'), 170, 120, 0.92)
boss('boss_witch', 'forest', H, dict(head='crone', hunch=0.25, legs='float', weapon='skullstaff', wsize=1.2, aura=True), 110, 150)
boss('boss_giantToad', 'swamp', toad, dict(size=1.3), 170, 130, 0.9)
boss('boss_plagueLord', 'swamp', H, dict(head='ghoul', mask=True, hunch=0.15, bulk=1.6, belly=1.4, weapon='scythe', aura=True), 130, 160)
boss('boss_swampQueen', 'swamp', H, dict(head='crone', legs='float', bulk=1.1, crown='bone', aura=True, wings=0.0), 130, 170)
boss('boss_rotMother', 'swamp', blob, dict(size=1.4, boils=14, mouths=2, eggs=7, tentacles=5, eyes_n=4, seed=11), 210, 230)
boss('boss_mummyKing', 'desert', H, dict(head='mummy', body='cloth', bulk=1.1, crown='metal', weapon='staff', armor=True, claws=False), 120, 160)
boss('boss_giantScarab', 'desert', insect, dict(size=1.4, horn=True), 170, 110, 0.9)
boss('boss_sandWitch', 'desert', H, dict(head='jackal', legs='float', crown='metal', weapon='staff', aura=True, claws=False), 120, 170)
boss('boss_tombLord', 'desert', H, dict(head='mummy', body='cloth', bulk=1.6, crown='metal', armor=True, weapon='axe', wsize=1.4, aura=True, claws=False), 180, 240)
boss('boss_yetiKing', 'snow', H, dict(head='yeti', body='fur', hunch=0.15, bulk=1.9, arm=1.35, crown='bone'), 160, 180)
boss('boss_frostWolf', 'snow', beast, dict(size=1.3, crystals=True, mane=True), 170, 120, 0.92)
boss('boss_frostQueen', 'snow', H, dict(head='hood', legs='float', crown='metal', aura=True, weapon='staff', claws=False), 130, 180)
boss('boss_iceHeart', 'snow', golem, dict(body='bone', core=True, crystal=True), 200, 250)
boss('boss_gatekeeper', 'hell', H, dict(head='demon', bulk=1.8, armor=True, horns='curl', weapon='axe', wsize=1.5, tail=True), 170, 200)
boss('boss_fireLord', 'hell', H, dict(head='imp', bulk=1.2, horns='straight', wings=1.3, tail=True, aura=True, weapon='staff'), 150, 180)
boss('boss_demonWitch', 'hell', H, dict(head='crone', legs='float', horns='curl', wings=0.9, aura=True, claws=True), 150, 170)
boss('boss_fallenKing', 'hell', H, dict(head='demon', bulk=1.9, armor=True, crown='metal', horns='curl', wings=1.4, weapon='sword', wsize=1.6, tail=True, aura=True), 260, 320)
boss('boss_riftLord', 'rift', blob, dict(size=1.3, boils=8, mouths=3, eyes_n=9, tentacles=7, head=False, seed=21), 180, 260)


# ───────────── 마을 NPC (npc_<장>_<역할>, 크기 = 기본 NPC 44×70) ─────────────
def npc(act, role, o, cloth, metal=None, fur=None, flesh=None):
    over = {'cloth': cloth}
    if metal:
        over['metal'] = metal
    if fur:
        over['fur'] = fur
    if flesh:
        over['flesh'] = flesh
    o = dict(o)
    o.setdefault('claws', False)
    o.setdefault('body', 'cloth')  # 마을 사람은 옷을 입는다 (얼굴·손만 살)
    mob(f'npc_{act}_{role}', 'town', H, o, 44, 70, 0.92, over)


DARK_HAIR, GREY, RED_HAIR, BLOND = (0.04, 0.03, 0.02), (0.3, 0.29, 0.27), (0.25, 0.07, 0.02), (0.45, 0.33, 0.12)
SKIN_DARK = (0.18, 0.1, 0.06)
# 1장 잿빛 야영지
npc(1, 'general', dict(head='human', hair=GREY, beard=GREY, legs='robe', bulk=1.05), (0.2, 0.16, 0.12))  # 잡화상 오른
npc(1, 'weapon', dict(head='helm', beard=DARK_HAIR, armor=True, weapon='sword'), (0.2, 0.12, 0.08))  # 무기상 브란
npc(1, 'armor', dict(head='helm', armor=True, bulk=1.15, weapon='hammer'), (0.12, 0.15, 0.12))  # 방어구상 헤일
npc(1, 'smith', dict(head='human', beard=RED_HAIR, bulk=1.45, belly=0.8, weapon='hammer', wsize=1.2, robe=True), (0.18, 0.1, 0.05))  # 대장장이 고르
# 2장 썩은 나루터
npc(2, 'general', dict(head='veil', legs='robe', bulk=0.9, weapon='staff'), (0.1, 0.16, 0.08))  # 늪지기 메라
npc(2, 'weapon', dict(head='human', hair=DARK_HAIR, beard=DARK_HAIR, weapon='spear', bulk=1.1), (0.12, 0.14, 0.08))  # 작살장이 투르
npc(2, 'armor', dict(head='furhood', legs='robe', bulk=0.95), (0.2, 0.13, 0.06), fur=(0.18, 0.13, 0.07))  # 가죽장이 올가
npc(2, 'smith', dict(head='human', beard=GREY, bulk=1.5, belly=0.9, weapon='hammer', wsize=1.2, robe=True), (0.12, 0.1, 0.06), metal=(0.2, 0.12, 0.07))  # 녹슨 망치 브롬
# 3장 모래 무덤 마을
npc(3, 'general', dict(head='turban', beard=DARK_HAIR, legs='robe', bulk=1.15), (0.4, 0.22, 0.06), flesh=SKIN_DARK)  # 향신료 상인 아잠
npc(3, 'weapon', dict(head='turban', armor=True, weapon='sword', weapon2='sword'), (0.45, 0.4, 0.32), metal=(0.5, 0.33, 0.08), flesh=SKIN_DARK)  # 검무사 카림
npc(3, 'armor', dict(head='veil', legs='robe', bulk=0.9), (0.35, 0.06, 0.05), flesh=SKIN_DARK)  # 직조공 레일라
npc(3, 'smith', dict(head='turban', beard=DARK_HAIR, bulk=1.45, weapon='hammer', wsize=1.2, robe=True), (0.3, 0.2, 0.1), metal=(0.5, 0.3, 0.08), flesh=SKIN_DARK)  # 청동장이 하산
# 4장 눈보라 요새
npc(4, 'general', dict(head='furhood', legs='robe', bulk=0.9, weapon='staff'), (0.18, 0.22, 0.2), fur=(0.45, 0.45, 0.42))  # 약초꾼 잉가
npc(4, 'weapon', dict(head='furhood', beard=BLOND, weapon='bow', bulk=1.1), (0.16, 0.12, 0.08), fur=(0.3, 0.22, 0.14))  # 사냥꾼 비요른
npc(4, 'armor', dict(head='furhood', legs='robe', bulk=1.2), (0.5, 0.5, 0.52), fur=(0.55, 0.55, 0.55))  # 모피장이 시그리드
npc(4, 'smith', dict(head='human', beard=BLOND, hair=BLOND, bulk=1.5, weapon='hammer', wsize=1.2, robe=True), (0.12, 0.16, 0.22), metal=(0.35, 0.45, 0.6))  # 서리 대장장이 울프
# 5장 최후의 보루
npc(5, 'general', dict(head='veil', legs='robe', bulk=0.9, weapon='staff'), (0.05, 0.04, 0.05))  # 타락한 수녀 엘리스
npc(5, 'weapon', dict(head='helm', armor=True, weapon='sword', wsize=1.3, bulk=1.2, crown='metal'), (0.3, 0.05, 0.04), metal=(0.4, 0.4, 0.44))  # 기사단장 발레리우스
npc(5, 'armor', dict(head='helm', armor=True, bulk=1.15, weapon='hammer'), (0.15, 0.1, 0.06), metal=(0.55, 0.38, 0.1))  # 성갑 장인 오르만
npc(5, 'smith', dict(head='human', beard=(0.1, 0.03, 0.02), bulk=1.55, belly=0.8, weapon='hammer', wsize=1.3, robe=True, aura=True), (0.15, 0.05, 0.03), metal=(0.2, 0.08, 0.05))  # 지옥불 대장장이 가르


def forest_horror(m, o):
    C.forest_horror()  # creatures.py 에서 만든 나무 괴물 (방향도 거기서 정함)
    return 'done'


boss('boss_forestHorror', 'forest', forest_horror, dict(), 200, 250)


def render_all():
    for key, (skin_id, fn, o, w, h, oy, over) in JOBS.items():
        if ONLY and key not in ONLY:
            continue
        style.reset()
        style.setup_render(4.0, samples=32, outline=True)
        sc = bpy.context.scene
        sc.view_settings.view_transform = 'Standard'
        sc.view_settings.exposure = 0.25
        style.add_lights()
        style.add_shadow_catcher(8)
        m = Mats(skin_id, **over)
        face = fn(m, o)
        if face != 'done':
            C.face_dir(face)
        C.fit_camera(w, h, oy)
        style.render_to(os.path.join(OUT, f'{key}.png'), final_scale=0.5)
    print('DONE', len(JOBS))


render_all()
