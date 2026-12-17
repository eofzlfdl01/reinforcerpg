# 플레이어 직업별 장비·무기 (hero.py 가 씀). 성기사·강령술사·마법사·궁수.
# 무기는 손에 쥐는 곳이 원점, 자루 = +Z. 단계 1~5 = 아이템 기본 단계 (유저: 단계가 오를수록 크고·어둡고·무섭게).
# 보조(방패·구슬·해골·화살통)는 직업마다 한 가지 모습 (가지고 있으면 보임).
# 재질·날·징·가죽 감기는 hero.py 의 것을 그대로 씀 (도끼와 같은 밝기 — 유저: 어두운 바닥에서도 보이게, 찰흙 말고 진짜 쇠처럼)

import math

import bmesh
import bpy
from mathutils import Matrix, Vector

import creatures as C

H = {}  # hero.py 가 넘겨주는 함수들: mat, metal, glow, blade, slab, rivets, wrap, join, mirror, bone_pos, to_bone


def setup(funcs):
    H.update(funcs)


def joined(P, name):
    """조각을 합치고 원점을 (0,0,0) = 손에 쥐는 곳으로 (합치면 첫 조각 원점이 남아서 쥐는 자리가 어긋남)"""
    o = H['join'](P, name)
    o.data.transform(o.matrix_world)
    o.matrix_world = Matrix()
    return o


def box(center, size, m, bevel=0.008):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center)
    o = bpy.context.object
    o.scale = size
    if bevel:
        b = o.modifiers.new('B', 'BEVEL')
        b.width = bevel
        b.segments = 2
    o.data.materials.append(m)
    return o


def skull(c, r, bone, dark, eye=None):
    """해골 (앞 = -Y): 머리통 + 턱 + 눈구멍 (eye 가 있으면 눈에 은은한 빛)"""
    c = Vector(c)
    P = [C.ball(c, r, bone, scale=(0.9, 1.0, 0.92), sub=1),
         C.ball(c + Vector((0, -r * 0.5, -r * 0.62)), r * 0.55, bone, scale=(1.0, 0.85, 0.7), sub=1)]
    for sx in (-1, 1):
        P.append(C.ball(c + Vector((sx * r * 0.36, -r * 0.78, -r * 0.08)), r * 0.24, eye or dark, sub=1))
    P.append(C.ball(c + Vector((0, -r * 0.92, -r * 0.36)), r * 0.1, dark, sub=0))
    return P


def arc(pts, r0, r1, m, verts=8):
    """점들을 잇는 굽은 막대 (활 팔·휜 뼈 날) — 굵기는 r0 → r1"""
    P = []
    n = len(pts) - 1
    for i in range(n):
        a = r0 + (r1 - r0) * i / n
        b = r0 + (r1 - r0) * (i + 1) / n
        P.append(C.limb(Vector(pts[i]), Vector(pts[i + 1]), a, b, m, sub=0, verts=verts))
    return P


def spikes(c, r0, r1, rad, m, n=12, seed=0):
    """공 둘레에 고르게 박힌 가시 (모닝스타)"""
    P = []
    ga = math.pi * (3 - math.sqrt(5))
    for i in range(n):
        y = 1 - 2 * (i + 0.5) / n
        rr = math.sqrt(1 - y * y)
        t = ga * i + seed
        d = Vector((math.cos(t) * rr, y, math.sin(t) * rr))
        P.append(C.limb(Vector(c) + d * r0, Vector(c) + d * r1, rad, 0.002, m, sub=0, verts=6))
    return P


# ───────────── 성기사: 철퇴 (곤봉 → 철퇴 → 모닝스타 → 전쟁 망치 → 파멸의 망치) ─────────────
def build_mace(tier):
    mat, metal, glow, blade, rivets, wrap = H['mat'], H['metal'], H['glow'], H['blade'], H['rivets'], H['wrap']
    wood = mat(f'macewood{tier}', (0.15, 0.09, 0.045) if tier < 4 else (0.06, 0.04, 0.03))
    leather = mat(f'maceleather{tier}', (0.11, 0.055, 0.03), noise=16)
    iron = metal(f'maceiron{tier}', {1: (0.4, 0.38, 0.36), 2: (0.45, 0.43, 0.4), 3: (0.38, 0.4, 0.44), 4: (0.55, 0.55, 0.53), 5: (0.11, 0.095, 0.09)}[tier], 0.4 if tier < 5 else 0.8)
    edge = metal(f'maceedge{tier}', (0.75, 0.73, 0.7) if tier < 5 else (0.5, 0.46, 0.44), 0.85, rough=0.25, scratch=0.5)
    dark = metal(f'macecollar{tier}', (0.16, 0.15, 0.14), 0.9, rough=0.45)
    P = []
    if tier == 1:
        P.append(C.limb(Vector((0, 0, -0.12)), Vector((0, 0, 0.5)), 0.022, 0.048, wood, sub=0, verts=9))
        for z in (0.3, 0.42):
            P.append(C.limb(Vector((0, 0, z)), Vector((0, 0, z + 0.03)), 0.044, 0.046, dark, sub=0, verts=10))
        P += rivets([(0.0, 0.36)], 0.09, dark, r=0.011)
        P += wrap(-0.11, 0.06, 0.025, leather, 6)
    elif tier == 2:
        P.append(C.limb(Vector((0, 0, -0.13)), Vector((0, 0, 0.44)), 0.02, 0.02, wood, sub=0, verts=8))
        P += wrap(-0.12, 0.08, 0.024, leather, 7)
        P.append(C.limb(Vector((0, 0, 0.4)), Vector((0, 0, 0.62)), 0.034, 0.03, dark, sub=0, verts=10))
        for k in range(6):  # 날개 6장
            o = blade([(0.0, 0.42), (0.07, 0.46), (0.075, 0.58), (0.0, 0.63)], 0.012, iron, edge, f'fl{k}')[0]
            o.rotation_euler.z = math.radians(60 * k)
            P.append(o)
        P.append(C.ball(Vector((0, 0, 0.65)), 0.03, dark, sub=1))
    elif tier == 3:
        P.append(C.limb(Vector((0, 0, -0.14)), Vector((0, 0, 0.5)), 0.021, 0.021, wood, sub=0, verts=8))
        for z in (0.12, 0.3, 0.46):
            P.append(C.limb(Vector((0, 0, z)), Vector((0, 0, z + 0.025)), 0.026, 0.026, dark, sub=0, verts=8))
        P += wrap(-0.13, 0.08, 0.025, leather, 7)
        P.append(C.ball(Vector((0, 0, 0.58)), 0.075, iron, sub=2))
        P += spikes((0, 0, 0.58), 0.06, 0.15, 0.018, edge, n=14)
    elif tier == 4:
        P.append(C.limb(Vector((0, 0, -0.16)), Vector((0, 0, 0.6)), 0.022, 0.022, wood, sub=0, verts=8))
        P += wrap(-0.15, 0.1, 0.026, leather, 8)
        P.append(C.limb(Vector((0, 0, 0.36)), Vector((0, 0, 0.56)), 0.028, 0.028, dark, sub=0, verts=8))  # 쇠 덧댐
        P.append(box(Vector((0, 0, 0.62)), (0.26, 0.11, 0.11), iron, bevel=0.012))
        for sx in (-1, 1):
            P.append(box(Vector((sx * 0.135, 0, 0.62)), (0.02, 0.125, 0.125), edge, bevel=0.006))  # 때리는 면
        P.append(C.limb(Vector((0, 0, 0.67)), Vector((0, 0, 0.82)), 0.03, 0.002, edge, sub=0, verts=6))  # 위 가시
        P += rivets([(sx * 0.07, 0.62) for sx in (-1, 1)], 0.11, dark, r=0.012)
    else:
        P.append(C.limb(Vector((0, 0, -0.18)), Vector((0, 0, 0.62)), 0.024, 0.024, dark, sub=0, verts=8))
        P += wrap(-0.17, 0.1, 0.028, mat('macered5', (0.16, 0.02, 0.015), noise=14), 9)
        P.append(box(Vector((0, 0, 0.66)), (0.32, 0.15, 0.15), iron, bevel=0.015))
        for sx in (-1, 1):
            P.append(box(Vector((sx * 0.165, 0, 0.66)), (0.02, 0.17, 0.17), edge, bevel=0.006))
            # 머리 양 끝 뿔
            P += arc([(sx * 0.12, 0, 0.73), (sx * 0.16, 0, 0.82), (sx * 0.14, 0, 0.92)], 0.028, 0.003, mat('macebone5', (0.4, 0.35, 0.26), noise=20))
        rune = glow('macerune5', (0.5, 0.04, 0.02), 1.1)
        for sy in (-0.077, 0.077):  # 붉은 금 (앞뒤 면)
            P.append(H['slab']([(-0.12, 0.62), (0.1, 0.7), (0.11, 0.72), (-0.11, 0.645)], 0.004, rune, 'r5', y=sy))
        P.append(C.limb(Vector((0, 0, 0.74)), Vector((0, 0, 0.9)), 0.035, 0.002, edge, sub=0, verts=6))
    return joined(P, f'weapon{tier}')


# ───────────── 마법사: 지팡이 (참나무 → 해골 → 룬 → 별 → 공허) — 한 손, 손 아래로도 길게 ─────────────
def build_staff(tier):
    mat, metal, glow, rivets, wrap = H['mat'], H['metal'], H['glow'], H['rivets'], H['wrap']
    wood = mat(f'stwood{tier}', (0.16, 0.1, 0.05) if tier < 3 else (0.07, 0.045, 0.035))
    leather = mat(f'stleather{tier}', (0.1, 0.05, 0.03), noise=16)
    bone = mat(f'stbone{tier}', (0.42, 0.38, 0.3), noise=20)
    darkm = mat(f'stdark{tier}', (0.01, 0.01, 0.01))
    silver = metal(f'stsilver{tier}', (0.6, 0.6, 0.62), 0.6, rough=0.3)
    dark = metal(f'stiron{tier}', (0.16, 0.15, 0.14), 0.9, rough=0.45)
    P = []
    if tier == 1:
        P.append(C.limb(Vector((0, 0, -0.78)), Vector((0, 0, 0.7)), 0.02, 0.026, wood, sub=0, verts=8))
        P.append(C.ball(Vector((0, 0, 0.74)), 0.05, wood, scale=(1, 1, 1.2), sub=1))
        P += wrap(-0.08, 0.1, 0.027, leather, 6)
    elif tier == 2:
        P.append(C.limb(Vector((0, 0, -0.8)), Vector((0, 0, 0.72)), 0.02, 0.024, wood, sub=0, verts=8))
        P.append(C.limb(Vector((0, 0, 0.66)), Vector((0, 0, 0.74)), 0.032, 0.032, dark, sub=0, verts=10))
        P += skull((0, 0, 0.82), 0.06, bone, darkm)
        P += wrap(-0.08, 0.1, 0.026, leather, 6)
    elif tier == 3:
        P.append(C.limb(Vector((0, 0, -0.82)), Vector((0, 0, 0.72)), 0.021, 0.025, wood, sub=0, verts=8))
        for z in (0.2, 0.45):
            P.append(C.limb(Vector((0, 0, z)), Vector((0, 0, z + 0.03)), 0.03, 0.03, dark, sub=0, verts=10))
        P.append(C.limb(Vector((0, 0, 0.56)), Vector((0, 0, 0.6)), 0.03, 0.03, glow('strune3', (0.15, 0.35, 0.85), 1.4), sub=0, verts=10))
        for k in range(3):  # 수정 잡는 쇠 발톱
            a = math.radians(120 * k)
            d = Vector((math.cos(a), math.sin(a), 0))
            P.append(C.limb(Vector((0, 0, 0.7)) + d * 0.02, Vector((0, 0, 0.84)) + d * 0.05, 0.01, 0.004, dark, sub=0, verts=5))
        P.append(C.limb(Vector((0, 0, 0.7)), Vector((0, 0, 0.95)), 0.035, 0.002, glow('stcrys3', (0.2, 0.45, 0.95), 1.6), sub=0, verts=5))
        P += wrap(-0.08, 0.1, 0.027, leather, 6)
    elif tier == 4:
        P.append(C.limb(Vector((0, 0, -0.84)), Vector((0, 0, 0.7)), 0.021, 0.024, wood, sub=0, verts=8))
        P.append(C.limb(Vector((0, 0, 0.3)), Vector((0, 0, 0.72)), 0.026, 0.026, silver, sub=0, verts=10))
        for k in range(4):  # 별을 감싼 네 갈래
            a = math.radians(90 * k + 45)
            d = Vector((math.cos(a), math.sin(a), 0))
            P += arc([(0, 0, 0.72), tuple(Vector((0, 0, 0.8)) + d * 0.07), tuple(Vector((0, 0, 0.92)) + d * 0.05), tuple(Vector((0, 0, 0.98)) + d * 0.015)], 0.012, 0.004, silver, verts=6)
        star = C.ball(Vector((0, 0, 0.85)), 0.05, glow('ststar4', (0.75, 0.85, 1.0), 2.0), sub=0)
        P.append(star)
        P += wrap(-0.08, 0.1, 0.027, leather, 6)
    else:
        P.append(C.limb(Vector((0, 0, -0.86)), Vector((0, 0, 0.72)), 0.022, 0.026, dark, sub=0, verts=8))
        for z in (-0.5, -0.2, 0.25, 0.5):  # 뼈 고리
            P.append(C.limb(Vector((0, 0, z)), Vector((0, 0, z + 0.04)), 0.032, 0.032, bone, sub=0, verts=8))
        for k in range(5):  # 구슬 잡은 검은 발톱
            a = math.radians(72 * k)
            d = Vector((math.cos(a), math.sin(a), 0))
            P += arc([(0, 0, 0.72), tuple(Vector((0, 0, 0.78)) + d * 0.08), tuple(Vector((0, 0, 0.9)) + d * 0.08), tuple(Vector((0, 0, 0.97)) + d * 0.03)], 0.014, 0.003, dark, verts=6)
        P.append(C.ball(Vector((0, 0, 0.86)), 0.065, glow('stvoid5', (0.45, 0.1, 0.8), 1.8), sub=1))
        for k, (x, z) in enumerate(((0.13, 0.8), (-0.12, 0.92), (0.06, 1.03))):  # 떠 있는 검은 조각
            P.append(C.limb(Vector((x, 0, z - 0.03)), Vector((x, 0, z + 0.03)), 0.016, 0.002, dark, sub=0, verts=4))
        P += wrap(-0.08, 0.1, 0.028, mat('stred5', (0.12, 0.02, 0.04), noise=14), 6)
    return joined(P, f'weapon{tier}')


# ───────────── 궁수: 활 (짧은 활 → 사냥 활 → 장궁 → 뼈 활 → 악마의 활) ─────────────
# 활대는 XZ 평면, 끝이 +X 쪽으로 휨, 시위는 두 끝을 잇는 줄 (가운데를 당기는 손에 붙여 당김 — hero.py)
BOW_SIDE = 1


def bow_points(L, bend, n=8):
    return [(BOW_SIDE * bend * (abs(z) / L) ** 1.8, 0, z) for z in [L * (2 * i / n - 1) for i in range(n + 1)]]


def build_bow(tier):
    mat, metal, glow, wrap = H['mat'], H['metal'], H['glow'], H['wrap']
    L = {1: 0.42, 2: 0.52, 3: 0.68, 4: 0.6, 5: 0.66}[tier]
    bend = {1: 0.12, 2: 0.13, 3: 0.12, 4: 0.15, 5: 0.17}[tier]
    wood = mat(f'bowwood{tier}', (0.2, 0.12, 0.06) if tier < 3 else (0.09, 0.055, 0.035))
    leather = mat(f'bowleather{tier}', (0.1, 0.05, 0.03), noise=16)
    bone = mat(f'bowbone{tier}', (0.45, 0.4, 0.31), noise=20)
    edge = metal(f'bowtip{tier}', (0.7, 0.68, 0.64), 0.8, rough=0.3)
    dark = metal(f'bowdark{tier}', (0.1, 0.09, 0.09), 0.9, rough=0.45)
    pts = bow_points(L, bend)
    P = []
    limb_m = {1: wood, 2: wood, 3: wood, 4: bone, 5: dark}[tier]
    r0 = 0.024 if tier < 3 else 0.026
    half = len(pts) // 2
    # 가운데(손잡이)가 굵고 끝으로 갈수록 가늘게
    P += arc(pts[:half + 1][::-1], r0, 0.008, limb_m)
    P += arc(pts[half:], r0, 0.008, limb_m)
    P += wrap(-0.07, 0.07, r0 + 0.004, leather if tier < 5 else mat('bowred5', (0.16, 0.02, 0.015), noise=14), 5)
    tip_t, tip_b = Vector(pts[-1]), Vector(pts[0])
    if tier == 2:
        for t in (tip_t, tip_b):
            P.append(C.ball(t, 0.016, bone, sub=1))
    if tier == 3:
        for t, s in ((tip_t, 1), (tip_b, -1)):
            P.append(C.limb(t, t + Vector((BOW_SIDE * 0.02, 0, s * 0.06)), 0.012, 0.002, edge, sub=0, verts=6))
    if tier == 4:
        for p in pts[1:-1:2]:  # 뼈 마디 + 작은 가시
            P.append(C.ball(Vector(p), 0.03, bone, sub=1))
            P.append(C.limb(Vector(p), Vector(p) + Vector((-BOW_SIDE * 0.06, 0, 0)), 0.01, 0.002, bone, sub=0, verts=5))
    if tier == 5:
        vein = glow('bowvein5', (0.5, 0.04, 0.02), 1.1)
        for seg in (pts[1:half], pts[half + 1:-1]):
            P += arc([(x - BOW_SIDE * 0.022, y, z) for x, y, z in seg], 0.005, 0.005, vein, verts=5)
        hm = mat('bowhorn5', (0.3, 0.06, 0.04), noise=20)
        for t, s in ((tip_t, 1), (tip_b, -1)):
            P += arc([tuple(t), tuple(t + Vector((-BOW_SIDE * 0.04, 0, s * 0.05))), tuple(t + Vector((-BOW_SIDE * 0.1, 0, s * 0.06)))], 0.014, 0.002, hm, verts=6)
    w = joined(P, f'weapon{tier}')
    w['tip_t'], w['tip_b'] = list(tip_t), list(tip_b)
    return w


def add_string(w, tier):
    """시위: 두 끝 → 가운데(당기는 점) 두 줄. 가운데 점을 빈 물체(nock)에 걸어서 매 장면 당긴 손 자리로 옮김"""
    sm = bpy.data.materials.get('bowstring') or H['mat']('bowstring', (0.5, 0.45, 0.36), noise=8)
    tip_t, tip_b = Vector(w['tip_t']), Vector(w['tip_b'])
    mid = (tip_t + tip_b) / 2
    nock = bpy.data.objects.new(f'nock{tier}', None)
    bpy.context.scene.collection.objects.link(nock)
    nock.parent = w
    nock.location = mid
    nock['rest'] = list(mid)
    strings = []
    for tip in (tip_t, tip_b):
        o = C.limb(tip, mid, 0.0035, 0.0035, sm, sub=0, verts=5)
        bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        vg = o.vertex_groups.new(name='nock')
        vg.add([v.index for v in o.data.vertices if (v.co - mid).length < 0.01], 1.0, 'REPLACE')
        o.parent = w
        md = o.modifiers.new('H', 'HOOK')
        md.object = nock
        md.vertex_group = 'nock'
        bpy.context.view_layer.update()
        md.matrix_inverse = (o.matrix_world.inverted() @ nock.matrix_world).inverted()  # 지금 자리에선 안 움직이게
        strings.append(o)
    return nock, strings


# ───────────── 강령술사: 뼈 단검 (뼈 조각 → 갈비뼈 → 저주받은 비수 → 영혼 도려내개 → 죽음의 송곳니) ─────────────
def build_bonedagger(tier):
    mat, metal, glow, blade, wrap = H['mat'], H['metal'], H['glow'], H['blade'], H['wrap']
    bone = mat(f'dgbone{tier}', (0.46, 0.41, 0.32), noise=20)
    leather = mat(f'dgleather{tier}', (0.09, 0.05, 0.03), noise=16)
    darkm = mat(f'dgdark{tier}', (0.01, 0.01, 0.01))
    P = []
    if tier == 1:
        P += wrap(-0.1, 0.03, 0.02, leather, 5)
        P.append(C.limb(Vector((0, 0, 0.03)), Vector((0, 0, 0.27)), 0.022, 0.002, bone, sub=0, verts=5))
        P.append(C.ball(Vector((0, 0, -0.11)), 0.022, bone, sub=1))
    elif tier == 2:
        P += wrap(-0.1, 0.03, 0.02, leather, 5)
        P.append(C.limb(Vector((-0.04, 0, 0.035)), Vector((0.04, 0, 0.035)), 0.012, 0.012, bone, sub=0, verts=6))  # 손 막이
        P += arc([(0, 0, 0.04), (0.02, 0, 0.14), (0.015, 0, 0.24), (-0.02, 0, 0.32)], 0.022, 0.002, bone, verts=6)
        P.append(C.ball(Vector((0, 0, -0.11)), 0.024, bone, sub=1))
    elif tier == 3:
        steel = metal('dgsteel3', (0.2, 0.22, 0.2), 0.7)
        edge = metal('dgedge3', (0.55, 0.62, 0.55), 0.85, rough=0.25, scratch=0.5)
        P += wrap(-0.1, 0.03, 0.021, leather, 5)
        P.append(C.limb(Vector((-0.05, 0, 0.035)), Vector((0.05, 0, 0.035)), 0.013, 0.006, bone, sub=0, verts=6))
        P += blade([(0.0, 0.04), (0.032, 0.07), (0.024, 0.25), (0.0, 0.34)], 0.012, steel, edge, 'd3r')
        P += blade([(0.0, 0.04), (-0.032, 0.07), (-0.024, 0.25), (0.0, 0.34)], 0.012, steel, edge, 'd3l')
        rune = glow('dgrune3', (0.15, 0.6, 0.25), 1.2)
        for sy in (-0.0065, 0.0065):
            P.append(H['slab']([(-0.004, 0.07), (0.004, 0.07), (0.003, 0.24), (-0.003, 0.24)], 0.002, rune, 'g3', y=sy))
        P.append(C.ball(Vector((0, 0, -0.11)), 0.024, bone, sub=1))
    elif tier == 4:
        steel = metal('dgsteel4', (0.18, 0.22, 0.26), 0.7)
        edge = metal('dgedge4', (0.5, 0.7, 0.75), 0.9, rough=0.25, scratch=0.5)
        P += wrap(-0.11, 0.03, 0.022, leather, 6)
        P += arc([(-0.06, 0, 0.07), (-0.04, 0, 0.035), (0.04, 0, 0.035), (0.06, 0, 0.07)], 0.012, 0.004, bone, verts=6)
        wave = [(0.0, 0.04), (0.04, 0.08), (0.03, 0.15), (0.045, 0.22), (0.028, 0.3), (0.0, 0.4)]
        P += blade(wave, 0.013, steel, edge, 'd4r')
        P += blade(H['mirror'](wave), 0.013, steel, edge, 'd4l')
        soul = glow('dgsoul4', (0.2, 0.75, 0.65), 1.3)
        for sy in (-0.007, 0.007):
            P.append(H['slab']([(-0.005, 0.07), (0.005, 0.07), (0.003, 0.3), (-0.003, 0.3)], 0.002, soul, 's4', y=sy))
        P += skull((0, 0, -0.13), 0.028, bone, darkm)
    else:
        black = metal('dgblack5', (0.08, 0.07, 0.07), 1.0)
        P += wrap(-0.12, 0.03, 0.023, mat('dgred5', (0.16, 0.02, 0.015), noise=14), 6)
        fang = [(0, 0, 0.03), (0.02, 0, 0.12), (0.03, 0, 0.22), (0.02, 0, 0.33), (-0.015, 0, 0.44)]
        P += arc(fang, 0.03, 0.002, black, verts=8)
        P += arc([(x - 0.004, y, z) for x, y, z in fang[1:-1]], 0.009, 0.005, glow('dgcore5', (0.5, 0.04, 0.02), 1.1), verts=5)
        P.append(C.limb(Vector((-0.055, 0, 0.03)), Vector((0.055, 0, 0.03)), 0.014, 0.008, bone, sub=0, verts=6))
        P += skull((0, 0, -0.14), 0.032, bone, darkm, eye=glow('dgeye5', (0.5, 0.04, 0.02), 1.5))
    return joined(P, f'weapon{tier}')


WEAPONS = {'mace': build_mace, 'staff': build_staff, 'bow': build_bow, 'bonedagger': build_bonedagger}


# ───────────── 보조 (한 가지 모습): 방패 · 구슬 · 해골 · 화살통 ─────────────
def place(P, arm, bone, at, xa, za):
    """로컬로 만든 조각들을 (at 자리, 로컬 X → xa, 로컬 Z → za 방향으로) 옮겨 뼈에 붙임"""
    o = joined(P, 'offhand')
    za = za.normalized()
    xa = (xa - za * xa.dot(za)).normalized()
    ya = za.cross(xa)
    o.matrix_world = Matrix.Translation(at) @ Matrix((xa, ya, za)).transposed().to_4x4()
    H['to_bone'](o, arm, bone)
    return o


def off_shield(arm):
    """성기사 방패: 왼팔 바깥에 찬 카이트 방패 (쇠 테두리 + 붉은 바탕 + 빛바랜 금빛 십자)"""
    mat, metal = H['mat'], H['metal']
    face = mat('sh_face', (0.22, 0.05, 0.04), rough=0.8, noise=14)
    steel = metal('sh_gold', (0.5, 0.38, 0.16), 0.6, rough=0.35)
    rim = metal('sh_rim', (0.62, 0.6, 0.56), 0.8, rough=0.3, scratch=0.5)
    kite = [(0.0, 0.3), (0.17, 0.24), (0.19, 0.05), (0.1, -0.2), (0.0, -0.34), (-0.1, -0.2), (-0.19, 0.05), (-0.17, 0.24)]
    P = [H['slab']([(x * 1.08, z * 1.06) for x, z in kite], 0.03, rim, 'shrim'), H['slab'](kite, 0.045, face, 'shface')]
    P.append(H['slab']([(-0.025, 0.24), (0.025, 0.24), (0.025, -0.26), (-0.025, -0.26)], 0.055, steel, 'shv'))
    P.append(H['slab']([(-0.15, 0.1), (0.15, 0.1), (0.15, 0.05), (-0.15, 0.05)], 0.055, steel, 'shh'))
    P += H['rivets']([(sx * 0.14, 0.2) for sx in (-1, 1)] + [(sx * 0.12, -0.1) for sx in (-1, 1)], 0.05, steel, r=0.013)
    a, b = H['bone_pos'](arm, 'lowerarm_l'), H['bone_pos'](arm, 'lowerarm_l', tail=True)
    out = Vector((1, -0.25, 0)).normalized()  # 왼팔 바깥 (+X), 살짝 앞
    za = -(b - a).normalized()  # 방패 위쪽 = 팔꿈치 쪽
    return place(P, arm, 'lowerarm_l', a + (b - a) * 0.55 + out * 0.075, out.cross(za), za)  # 방패 면(로컬 Y) = 바깥


def off_orb(arm):
    """마법사 구슬: 왼손 위에 뜬 보랏빛 구슬 + 감싼 은 고리"""
    P = [C.ball(Vector((0, 0, 0)), 0.055, H['glow']('orb_core', (0.4, 0.15, 0.85), 1.8), sub=2)]
    bpy.ops.mesh.primitive_torus_add(major_radius=0.075, minor_radius=0.006, location=(0, 0, 0))
    t = bpy.context.object
    t.rotation_euler.x = math.radians(70)
    t.data.materials.append(H['metal']('orb_ring', (0.6, 0.6, 0.62), 0.6, rough=0.3))
    P.append(t)
    return hold(P, arm, 0.07)


def off_skull(arm):
    """강령술사 해골: 왼손에 든 해골, 눈에 초록빛"""
    P = skull((0, 0, 0), 0.07, H['mat']('sk_bone', (0.46, 0.41, 0.32), noise=20), H['mat']('sk_dark', (0.01, 0.01, 0.01)),
              eye=H['glow']('sk_eye', (0.15, 0.6, 0.25), 1.6))
    return hold(P, arm, 0.06)


def hold(P, arm, up):
    """왼손 손바닥 앞에 쥔 것처럼"""
    pb = arm.pose.bones['hand_l']
    bm = arm.matrix_world @ pb.matrix
    y = (bm.to_3x3() @ Vector((0, 1, 0))).normalized()
    at = bm.translation + y * (0.06 + up)
    o = joined(P, 'offhand')
    o.location = at
    H['to_bone'](o, arm, 'hand_l')
    return o


def off_quiver(arm):
    """궁수 화살통: 등에 비스듬히 멘 가죽 통 + 화살 깃"""
    mat = H['mat']
    leather = mat('qv_leather', (0.13, 0.07, 0.035), noise=16)
    strap = mat('qv_strap', (0.08, 0.04, 0.02), noise=16)
    wood = mat('qv_shaft', (0.25, 0.17, 0.09))
    feather = mat('qv_feather', (0.2, 0.18, 0.16), rough=0.95, noise=20)
    P = [C.limb(Vector((0, 0, -0.22)), Vector((0, 0, 0.2)), 0.055, 0.065, leather, sub=0, verts=12)]
    for z in (-0.15, 0.12):
        P.append(C.limb(Vector((0, 0, z)), Vector((0, 0, z + 0.025)), 0.068, 0.068, strap, sub=0, verts=12))
    for k in range(6):
        a = math.radians(60 * k)
        d = Vector((math.cos(a), math.sin(a), 0)) * 0.03
        P.append(C.limb(d + Vector((0, 0, 0.15)), d + Vector((0, 0, 0.33)), 0.005, 0.005, wood, sub=0, verts=5))
        P.append(H['slab']([(0, 0.24), (0.022, 0.27), (0.022, 0.33), (0, 0.31)], 0.003, feather, 'fe', y=0))
        P[-1].location += d
        P[-1].rotation_euler.z = a
    chest = H['bone_pos'](arm, 'spine_03')
    return place(P, arm, 'spine_03', chest + Vector((0.02, 0.16, -0.02)), Vector((1, 0, 0)), Vector((-0.45, 0.1, 1)))


OFFHANDS = {'shield': off_shield, 'orb': off_orb, 'skull': off_skull, 'quiver': off_quiver}


# ───────────── 몸 장비 (차렷 자세에서 만들고 뼈에 붙임, 앞 = -Y) ─────────────
def bev(o, w=0.006):
    """모서리만 살짝 깎기 (각지되 칼같이 날카롭지 않게)"""
    b = o.modifiers.new('B', 'BEVEL')
    b.width = w
    b.segments = 2
    return o


def tilted_box(center, size, m, rx=0.0, ry=0.0, rz=0.0, w=0.005):
    o = box(center, size, m, bevel=w)
    o.rotation_euler = (math.radians(rx), math.radians(ry), math.radians(rz))
    return o


def fitted(arm, groups, push, thick, m, rim=None, name='plate', skip=('hair', 'eye', 'brow', 'head', 'beard')):
    """몸에 맞춘 판 (유저: 둥글둥글·레고 말고): 입은 옷 겉면 중 groups 뼈에 붙은 곳만 복사해 바깥으로 push 만큼 부풀리고
    두께를 줌. 옷과 같은 뼈 무게를 그대로 가져서 동작을 따라 자연스럽게 휨. rim 이 있으면 판 가장자리를 그 재질로 (금빛 테)"""
    out = []
    for src in [o for o in bpy.data.objects if o.type == 'MESH' and o.parent == arm and any(md.type == 'ARMATURE' for md in o.modifiers)]:
        if any(k in src.name.lower() for k in skip):
            continue
        names = {g.index: g.name for g in src.vertex_groups}
        bm = bmesh.new()
        bm.from_mesh(src.data)
        dl = bm.verts.layers.deform.active
        if dl is None:
            bm.free()
            continue

        def dom(v):
            d = v[dl]
            return names.get(max(d.items(), key=lambda kv: kv[1])[0], '') if d else ''
        keep = {v for v in bm.verts if dom(v).startswith(groups)}
        bad = [fc for fc in bm.faces if not all(v in keep for v in fc.verts)]
        bmesh.ops.delete(bm, geom=bad, context='FACES')
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
        if not bm.faces:
            bm.free()
            continue
        bm.normal_update()
        for v in bm.verts:
            v.co += v.normal * push
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.materials.clear()
        me.materials.append(m)
        if rim:
            me.materials.append(rim)
        for p in me.polygons:
            p.material_index = 0
            p.use_smooth = True
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        o.matrix_world = src.matrix_world.copy()
        for g in src.vertex_groups:
            if g.name not in o.vertex_groups:
                o.vertex_groups.new(name=g.name)
        o.parent = arm
        o.matrix_parent_inverse = src.matrix_parent_inverse.copy()
        sol = o.modifiers.new('S', 'SOLIDIFY')
        sol.thickness = thick
        sol.offset = 1.0
        sol.use_rim = True
        if rim:
            sol.material_offset_rim = 1
        a = o.modifiers.new('A', 'ARMATURE')
        a.object = arm
        # 껍데기를 먼저 두껍게 → 뼈 따라 휨 (순서: 두께, 뼈)
        out.append(o)
    return out


def gear_plate(arm):
    """성기사 (유저: 남자, 철퇴·방패 / 둥글둥글 말고 각지게 / 성기사답게): 낡고 지친 성기사 —
    8각 통투구(뾰족한 콧날·눈구멍·숨구멍·금빛 십자) + 몸에 맞춘 판금(옷 겉면을 부풀려 만든 가슴·등·어깨·팔·다리 판, 빛바랜 금빛 테),
    빛바랜 금빛 십자 붉은 겉옷, 허리의 묵주"""
    mat, metal, to_bone, bone_pos = H['mat'], H['metal'], H['to_bone'], H['bone_pos']
    steel = metal('pl_steel', (0.22, 0.21, 0.2), 0.3, rough=0.5)
    gold = metal('pl_gold', (0.5, 0.38, 0.16), 0.6, rough=0.35)
    cloth = mat('pl_tabard', (0.26, 0.05, 0.04), rough=0.9, noise=14)
    leather = mat('pl_leather', (0.1, 0.06, 0.035), noise=16)
    dark = mat('pl_dark', (0.008, 0.008, 0.008))
    bead = mat('pl_bead', (0.12, 0.07, 0.04), noise=10)
    head = bone_pos(arm, 'Head')
    top = head + Vector((0, 0, 0.13))
    # ── 통투구: 8각 기둥 (앞이 모서리 = 콧날) + 평평한 윗면 ──
    helm = [bev(C.limb(top + Vector((0, 0.005, -0.15)), top + Vector((0, 0.005, 0.07)), 0.142, 0.135, steel, sub=0, verts=8)),
            bev(C.limb(top + Vector((0, 0.005, 0.07)), top + Vector((0, 0.005, 0.1)), 0.135, 0.105, steel, sub=0, verts=8)),
            tilted_box(top + Vector((0, -0.13, 0.0)), (0.2, 0.03, 0.018), dark, w=0.002),  # 눈구멍
            tilted_box(top + Vector((0, -0.145, 0.06)), (0.016, 0.012, 0.1), gold, w=0.002),  # 금빛 십자 (세로)
            tilted_box(top + Vector((0, -0.145, 0.04)), (0.07, 0.012, 0.014), gold, w=0.002)]  # (가로)
    for k in range(4):  # 숨구멍
        helm.append(C.ball(top + Vector((0.04 + 0.022 * (k % 2), -0.128, -0.06 - 0.025 * (k // 2))), 0.007, dark, sub=0))
    for o in helm:
        to_bone(o, arm, 'Head')
    for side, sx in (('l', 1), ('r', -1)):
        sh = bone_pos(arm, f'upperarm_{side}')
        # ── 팔·다리 갑옷: 8각 판 + 각진 팔꿈치·무릎 보호대 ──
        a, b = bone_pos(arm, f'lowerarm_{side}'), bone_pos(arm, f'lowerarm_{side}', tail=True)
        to_bone(bev(C.limb(a - (b - a) * 0.05, a + (b - a) * 0.15, 0.05, 0.03, steel, sub=0, verts=6)), arm, f'lowerarm_{side}')
        c0, c1 = bone_pos(arm, f'calf_{side}'), bone_pos(arm, f'calf_{side}', tail=True)
        to_bone(tilted_box(c0 + Vector((0, -0.055, 0.01)), (0.09, 0.03, 0.1), steel, rx=-8, w=0.008), arm, f'calf_{side}')  # 무릎판
    chest = bone_pos(arm, 'spine_03')
    # ── 몸에 맞춘 판: 가슴·등판, 배 보호판, 팔뚝·정강이·허벅지 (옷 겉면을 부풀려 만듦, 가장자리는 빛바랜 금빛 테) ──
    fitted(arm, ('spine_02', 'spine_03'), 0.018, 0.012, steel, gold, 'cuirass')
    fitted(arm, ('clavicle', 'upperarm'), 0.03, 0.012, steel, gold, 'pauldron')  # 어깨·위팔: 더 크게 부풀려 어깨 갑옷
    fitted(arm, ('spine_01',), 0.012, 0.01, steel, gold, 'fauld')
    fitted(arm, ('lowerarm',), 0.012, 0.009, steel, gold, 'vambrace')
    fitted(arm, ('calf',), 0.012, 0.01, steel, gold, 'greave')
    fitted(arm, ('thigh',), 0.008, 0.008, steel, None, 'cuisse')
    pelvis = bone_pos(arm, 'pelvis')
    # ── 붉은 겉옷 (앞뒤로 늘어뜨림) + 빛바랜 금빛 십자 + 허리띠 ──
    for sy in (-1, 1):
        to_bone(box(pelvis + Vector((0, sy * 0.13, -0.1)), (0.24, 0.02, 0.36), cloth, bevel=0.004), arm, 'pelvis')
    to_bone(box(pelvis + Vector((0, -0.142, -0.08)), (0.03, 0.008, 0.22), gold, bevel=0.002), arm, 'pelvis')
    to_bone(box(pelvis + Vector((0, -0.142, -0.03)), (0.14, 0.008, 0.03), gold, bevel=0.002), arm, 'pelvis')
    bpy.ops.mesh.primitive_torus_add(major_radius=0.165, minor_radius=0.035, location=pelvis + Vector((0, 0, 0.1)))
    o = bpy.context.object
    o.scale = (1.05, 0.85, 1.2)
    o.data.materials.append(leather)
    to_bone(o, arm, 'pelvis')
    to_bone(tilted_box(pelvis + Vector((0, -0.155, 0.1)), (0.06, 0.02, 0.05), gold, w=0.004), arm, 'pelvis')  # 버클
    # ── 묵주: 허리 왼쪽에 늘어진 구슬 줄 + 작은 금빛 십자 ──
    for k in range(9):
        t = k / 8
        p = pelvis + Vector((0.13 + 0.02 * math.sin(t * 3), -0.11, 0.06 - 0.2 * t))
        to_bone(C.ball(p, 0.011, bead, sub=0), arm, 'pelvis')
    cp = pelvis + Vector((0.15, -0.11, -0.17))
    to_bone(box(cp, (0.012, 0.008, 0.05), gold, bevel=0.001), arm, 'pelvis')
    to_bone(box(cp + Vector((0, 0, 0.01)), (0.032, 0.008, 0.012), gold, bevel=0.001), arm, 'pelvis')


def gear_necro(arm):
    """강령술사 (유저: 여자, 뼈 단검·해골): 두건 쓴 어두운 옷 + 어깨 해골 + 손가락뼈 목걸이 + 해골 달린 허리띠"""
    mat, to_bone, bone_pos = H['mat'], H['to_bone'], H['bone_pos']
    bone = mat('nc_bone', (0.44, 0.4, 0.31), noise=20)
    dark = mat('nc_dark', (0.008, 0.008, 0.008))
    sash = mat('nc_sash', (0.16, 0.025, 0.03), rough=0.9, noise=14)
    eye = H['glow']('nc_eye', (0.15, 0.6, 0.25), 1.2)
    for side in ('l', 'r'):
        sh = bone_pos(arm, f'upperarm_{side}')
        for o in skull(sh + Vector((0, 0.0, 0.07)), 0.06, bone, dark, eye=eye):
            to_bone(o, arm, f'clavicle_{side}')
        a, b = bone_pos(arm, f'lowerarm_{side}'), bone_pos(arm, f'lowerarm_{side}', tail=True)
        for k in range(3):  # 팔뚝에 박힌 뼈 가시
            p = a + (b - a) * (0.4 + 0.2 * k)
            to_bone(C.limb(p, p + Vector((0, 0.03, 0.05)), 0.012, 0.002, bone, sub=0, verts=5), arm, f'lowerarm_{side}')
    neck = bone_pos(arm, 'neck_01')
    for k in range(-3, 4):  # 손가락뼈 목걸이
        a = math.radians(k * 15)
        p = neck + Vector((math.sin(a) * 0.1, -math.cos(a) * 0.1 - 0.02, -0.09 - abs(k) * 0.008))
        to_bone(C.limb(p, p + Vector((0, -0.008, -0.045)), 0.009, 0.006, bone, sub=0, verts=6), arm, 'spine_03')
    pelvis = bone_pos(arm, 'pelvis')
    bpy.ops.mesh.primitive_torus_add(major_radius=0.15, minor_radius=0.03, location=pelvis + Vector((0, 0, 0.1)))
    o = bpy.context.object
    o.scale = (1.05, 0.85, 1.2)
    o.data.materials.append(sash)
    to_bone(o, arm, 'pelvis')
    for sx in (-1, 1):
        for o in skull(pelvis + Vector((sx * 0.11, -0.12, 0.07)), 0.035, bone, dark):
            to_bone(o, arm, 'pelvis')


def open_cone(loc, r_bottom, r_top, depth, m, thick, open_front=True, tilt=0.0, verts=24):
    """속이 빈 원뿔 천 (깃·어깨 망토). open_front 면 앞쪽을 터서 목·가슴이 보이게"""
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r_bottom, radius2=r_top, depth=depth, end_fill_type='NOTHING', location=loc)
    o = bpy.context.object
    if open_front:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y < -r_top * 0.35], context='FACES')
        bm.to_mesh(o.data)
        bm.free()
    so = o.modifiers.new('S', 'SOLIDIFY')
    so.thickness = thick
    o.rotation_euler.x = math.radians(tilt)
    o.data.materials.append(m)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def gear_mage(arm):
    """마법사 (유저: 여자, 지팡이·구슬 / 목의 동글동글한 것 → 뻣뻣하게 선 깃 + 은테): 앞이 트인 높은 깃,
    어깨를 덮어 늘어진 짧은 망토, 은 머리띠 보석, 주머니 허리띠"""
    mat, metal, to_bone, bone_pos = H['mat'], H['metal'], H['to_bone'], H['bone_pos']
    velvet = mat('mg_velvet', (0.14, 0.08, 0.2), rough=0.95, noise=14)
    silver = metal('mg_silver', (0.6, 0.6, 0.62), 0.6, rough=0.3)
    leather = mat('mg_leather', (0.09, 0.05, 0.03), noise=16)
    head = bone_pos(arm, 'Head')
    top = head + Vector((0, 0, 0.13))
    neck = bone_pos(arm, 'neck_01')
    # 뻣뻣하게 선 깃: 목 뒤로 위로 벌어진 천 (앞은 트임) + 위 가장자리 은테
    to_bone(open_cone(neck + Vector((0, 0.025, 0.05)), 0.095, 0.15, 0.17, velvet, 0.008, tilt=-12), arm, 'spine_03')
    to_bone(open_cone(neck + Vector((0, 0.025 + 0.018, 0.05 + 0.085)), 0.149, 0.153, 0.012, silver, 0.006, tilt=-12), arm, 'spine_03')
    # 어깨 망토: 어깨를 덮고 위팔 중간까지 늘어진 짧은 천 (안감은 검붉게)
    to_bone(open_cone(neck + Vector((0, -0.005, -0.13)), 0.225, 0.1, 0.19, velvet, 0.01, open_front=False, verts=28), arm, 'spine_03')
    to_bone(open_cone(neck + Vector((0, -0.005, -0.222)), 0.227, 0.225, 0.008, silver, 0.004, open_front=False, verts=28), arm, 'spine_03')
    to_bone(C.ball(neck + Vector((0, -0.12, -0.07)), 0.022, H['glow']('mg_clasp', (0.4, 0.15, 0.85), 1.2), sub=1), arm, 'spine_03')
    # 은 머리띠 + 이마 보석
    bpy.ops.mesh.primitive_torus_add(major_radius=0.105, minor_radius=0.007, location=top + Vector((0, 0.005, 0.02)))
    o = bpy.context.object
    o.scale = (1.0, 1.12, 1.0)
    o.data.materials.append(silver)
    to_bone(o, arm, 'Head')
    to_bone(C.ball(top + Vector((0, -0.112, 0.02)), 0.014, H['glow']('mg_gem', (0.4, 0.15, 0.85), 1.6), sub=1), arm, 'Head')
    pelvis = bone_pos(arm, 'pelvis')
    bpy.ops.mesh.primitive_torus_add(major_radius=0.15, minor_radius=0.025, location=pelvis + Vector((0, 0, 0.1)))
    o = bpy.context.object
    o.scale = (1.05, 0.85, 1.2)
    o.data.materials.append(leather)
    to_bone(o, arm, 'pelvis')
    for sx in (-1, 1):
        to_bone(box(pelvis + Vector((sx * 0.12, -0.1, 0.05)), (0.06, 0.04, 0.07), leather, bevel=0.01), arm, 'pelvis')


def gear_archer(arm):
    """궁수 (유저: 여자, 활·화살통): 두건 쓴 사냥꾼 + 가슴 가로지르는 화살통 끈 + 왼팔 가죽 보호대"""
    mat, to_bone, bone_pos = H['mat'], H['to_bone'], H['bone_pos']
    leather = mat('ar_leather', (0.11, 0.06, 0.03), noise=16)
    strap = mat('ar_strap', (0.07, 0.035, 0.02), noise=16)
    chest = bone_pos(arm, 'spine_03')
    pelvis = bone_pos(arm, 'pelvis')
    o = C.limb(chest + Vector((0.12, -0.13, 0.12)), pelvis + Vector((-0.11, -0.13, 0.15)), 0.022, 0.022, strap, sub=0, verts=6)
    o.scale = (1.0, 0.45, 1.0)
    to_bone(o, arm, 'spine_02')
    for side in ('l', 'r'):
        a, b = bone_pos(arm, f'lowerarm_{side}'), bone_pos(arm, f'lowerarm_{side}', tail=True)
        to_bone(C.limb(a + (b - a) * 0.4, a + (b - a) * 0.92, 0.043, 0.038, leather, sub=0, verts=10), arm, f'lowerarm_{side}')
    bpy.ops.mesh.primitive_torus_add(major_radius=0.15, minor_radius=0.025, location=pelvis + Vector((0, 0, 0.1)))
    o = bpy.context.object
    o.scale = (1.05, 0.85, 1.2)
    o.data.materials.append(leather)
    to_bone(o, arm, 'pelvis')


GEAR = {'plate': gear_plate, 'necro': gear_necro, 'mage': gear_mage, 'archer': gear_archer}
