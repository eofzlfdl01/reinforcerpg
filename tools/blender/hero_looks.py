# 직업별 방어구 모습 3단계 + 투구 3단계 (유저 결정: 방어구 단계 1·2 / 3·4 / 5 → 모습 1 / 2 / 3, 투구도 따로 3가지,
# 단계가 오를수록 조금씩 화려해지고 5단계는 확 달라지게. 장갑·신발은 따로 안 바꿈 — 몸 모습에 포함).
# gear(arm, L) = 그 모습의 몸 장비 (L = 1, 2, 3), helm(arm, L) = 그 모습의 투구 (머리 뼈에 붙음).
# 몸 그림에는 투구가 없고 (맨머리·머리카락), 투구는 따로 층으로 찍어 게임에서 위에 겹침.

import math

import bpy
from mathutils import Vector

import creatures as C
import hero_kit as K
from hero_kit import H, arc, box, fitted, open_cone, skull, tilted_box


def torus(loc, R, r, m, scale=(1.05, 0.85, 1.2)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc)
    o = bpy.context.object
    o.scale = scale
    o.data.materials.append(m)
    return o


def belt(arm, m, R=0.16, r=0.035):
    H['to_bone'](torus(H['bone_pos'](arm, 'pelvis') + Vector((0, 0, 0.1)), R, r, m), arm, 'pelvis')


def head_top(arm):
    return H['bone_pos'](arm, 'Head') + Vector((0, 0, 0.13))


def dome(c, r, m, zscale=0.8, cut=-0.25, front_cut=None):
    """머리를 덮는 반구 (아래쪽을 잘라 냄). front_cut 이 있으면 얼굴 쪽을 터서 두건·열린 투구"""
    import bmesh
    o = C.ball(c, r, m, scale=(1, 1.05, zscale), sub=0)
    bpy.context.view_layer.update()
    bm = bmesh.new()
    bm.from_mesh(o.data)
    kill = []
    for f in bm.faces:
        p = f.calc_center_median()
        if p.z < cut * r / zscale or (front_cut is not None and p.y < -r * 0.45 and p.z < front_cut * r / zscale):
            kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context='FACES')
    bm.to_mesh(o.data)
    bm.free()
    so = o.modifiers.new('S', 'SOLIDIFY')
    so.thickness = 0.012
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def horns(base_l, base_r, m, up=0.18, out=0.12, back=0.05, r0=0.032):
    P = []
    for b, sx in ((base_l, 1), (base_r, -1)):
        P += arc([tuple(b), tuple(b + Vector((sx * out * 0.6, back * 0.5, up * 0.35))), tuple(b + Vector((sx * out, back, up * 0.75))),
                  tuple(b + Vector((sx * out * 0.85, back * 1.4, up)))], r0, 0.003, m, verts=8)
    return P


def head_geom(arm):
    """머리 겉면 범위 (차렷 자세 세상 좌표): (가운데 x, 앞 y, 뒤 y, 정수리 z, 턱 z, 반너비)"""
    xs, ys, zs = [], [], []
    for o in bpy.data.objects:
        if o.type != 'MESH' or o.parent != arm or not o.vertex_groups or 'Head' not in o.vertex_groups:
            continue
        if any(k in o.name.lower() for k in ('hair', 'eye', 'brow', 'beard')):
            continue
        hi = o.vertex_groups['Head'].index
        mw = o.matrix_world
        for v in o.data.vertices:
            if v.groups and max(v.groups, key=lambda g: g.weight).group == hi:
                p = mw @ v.co
                xs.append(p.x)
                ys.append(p.y)
                zs.append(p.z)
    return dict(cx=(min(xs) + max(xs)) / 2, front=min(ys), back=max(ys), crown=max(zs), chin=min(zs), half=(max(xs) - min(xs)) / 2)


def bone_all(objs, arm, bone):
    for o in objs:
        H['to_bone'](o, arm, bone)


# ═════════════ 광전사: 맨몸 → 짐승 털 → 쇠 가시 어깨 + 해골 ═════════════
def gear_wild(arm, L):
    mat, to_bone, bone_pos = H['mat'], H['to_bone'], H['bone_pos']
    fur = mat('g_fur', (0.17, 0.1, 0.05), rough=0.95, noise=45)
    leather = mat('g_leather', (0.12, 0.065, 0.03), noise=16)
    iron = H['metal']('g_iron', (0.11, 0.1, 0.095), 0.25, rough=0.62, scratch=0.4)
    tooth = mat('g_tooth', (0.42, 0.37, 0.28), noise=20)
    neck = bone_pos(arm, 'neck_01')
    chest = bone_pos(arm, 'spine_03')
    pelvis = bone_pos(arm, 'pelvis')
    belt(arm, leather, 0.16, 0.045 if L > 1 else 0.035)
    for side in ('l', 'r'):
        a, b = bone_pos(arm, f'lowerarm_{side}'), bone_pos(arm, f'lowerarm_{side}', tail=True)
        p0, p1 = a + (b - a) * 0.35, a + (b - a) * 0.9
        to_bone(C.limb(p0, p1, 0.048, 0.042, leather, sub=0, verts=10), arm, f'lowerarm_{side}')
        if L >= 2:
            to_bone(C.limb(p0 + (p1 - p0) * 0.45, p0 + (p1 - p0) * 0.55, 0.052, 0.052, iron, sub=0, verts=10), arm, f'lowerarm_{side}')
            sh = bone_pos(arm, f'upperarm_{side}')
            o = C.ball(sh + Vector((0, 0.01, 0.06)), 0.1, fur, scale=(1.35, 1.15, 0.75), sub=2)
            C.displace(o, 0.035, 0.035)
            to_bone(o, arm, f'clavicle_{side}')
        if L == 3:
            # (유저: 뿔 같은 가시 말고 털로, 쇠는 조금만) 팔 보호대에 쇠띠 하나 더 + 둥근 징 두 개
            sx = 1 if side == 'l' else -1
            to_bone(C.limb(p0 + (p1 - p0) * 0.12, p0 + (p1 - p0) * 0.2, 0.052, 0.052, iron, sub=0, verts=10), arm, f'lowerarm_{side}')
            for k in range(2):
                p = p0 + (p1 - p0) * (0.3 + 0.35 * k)
                to_bone(C.ball(p + Vector((sx * 0.045, 0, 0)), 0.011, iron, sub=0), arm, f'lowerarm_{side}')
    if L >= 2:
        o = C.ball(neck + Vector((0, 0.11, -0.1)), 0.13, fur, scale=(1.45, 0.45, 0.9), sub=2)
        C.displace(o, 0.035, 0.035)
        to_bone(o, arm, 'spine_03')
        o = C.limb(chest + Vector((0.13, -0.14, 0.12)), pelvis + Vector((-0.12, -0.15, 0.14)), 0.03, 0.03, leather, sub=0, verts=6)
        o.scale = (1.0, 0.45, 1.0)
        to_bone(o, arm, 'spine_02')
        for k in range(-3, 4):  # 이빨 목걸이
            a = math.radians(k * 16)
            p = neck + Vector((math.sin(a) * 0.11, -math.cos(a) * 0.11 - 0.02, -0.1 - abs(k) * 0.008))
            to_bone(C.limb(p, p + Vector((0, -0.01, -0.05)), 0.012, 0.002, tooth, sub=0, verts=6), arm, 'spine_03')
    if L == 3:
        # 검은 짐승 털 망토 (어깨·위팔을 두껍게 덮음) + 털을 여민 쇠 고리·사슬
        black = mat('g_blackfur', (0.07, 0.055, 0.045), rough=0.95, noise=45)
        sh_z = bone_pos(arm, 'upperarm_l').z
        cy3 = chest.y
        # 어깨 위·등만 덮음 (가슴은 맨살 그대로), 위팔은 어깨 쪽만
        for o in fitted(arm, ('clavicle', 'spine_03'), 0.045, 0.02, black, None, 'furmantle',  # 위팔은 빼서 어깨가 너무 넓어지지 않게
                        keep_face=lambda p: p.z > sh_z - 0.035 and (p.y > cy3 - 0.03 or p.z > sh_z + 0.03)):
            C.displace(o, 0.035, 0.02)
        # 털 망토 앞 끝을 여민 쇠 고리 두 개 + 잇는 쇠사슬 (쇄골 높이)
        cz = sh_z - 0.03
        for sx in (-1, 1):
            p = Vector((chest.x + sx * 0.11, chest.y - 0.13, cz))
            to_bone(torus(p, 0.024, 0.007, iron, scale=(1, 0.5, 1)), arm, 'spine_03')
        for k in range(7):
            p = Vector((chest.x - 0.09 + 0.03 * k, chest.y - 0.14, cz - 0.03 * math.sin(math.pi * k / 6)))
            to_bone(torus(p, 0.011, 0.004, iron, scale=(1, 0.5, 1)), arm, 'spine_03')
        # 허리띠 앞 해골 버클 + 허리에 매단 쇠사슬 고리
        bone = mat('g_bone', (0.45, 0.4, 0.31), noise=20)
        bone_all(skull(pelvis + Vector((0, -0.16, 0.1)), 0.045, bone, mat('g_dark', (0.01, 0.01, 0.01))), arm, 'pelvis')
        for k in range(4):
            to_bone(torus(pelvis + Vector((0.12, -0.12, 0.04 - 0.04 * k)), 0.018, 0.005, iron, scale=(1, 1, 1)), arm, 'pelvis')


def helm_cap(arm, push, thick, m, rim=None, brow=0.03, back=-0.1, cheek=None, name='cap'):
    """머리에 맞춘 투구 (유저: 공 모양·반짝임 말고 갑옷처럼): 머리 겉면을 복사해 부풀림.
    앞(얼굴 쪽)은 이마(brow) 위만, 뒤는 back 높이 위까지 남김. cheek 이 있으면 양옆 볼 가리개를 그 높이까지 내림"""
    top = head_top(arm)
    cy = H['bone_pos'](arm, 'Head').y

    def keep(p):
        dz = p.z - top.z
        side = abs(p.x - top.x)
        if p.y < cy - 0.03:  # 얼굴 쪽
            if cheek is not None and side > 0.065:
                return dz > cheek
            return dz > brow
        if side > 0.07 and dz < 0.015 and cheek is None:  # 귀 (덮으면 울퉁불퉁)
            return False
        return dz > back
    return fitted(arm, ('Head',), push, thick, m, rim, name, skip=('hair', 'eye', 'brow', 'beard'), keep_face=keep)


def ridged_horn(base, sx, m, length=0.16, out=0.09, up=0.11, r0=0.03, rings=4):
    """마디 주름이 있는 뿔: 휘며 가늘어지는 몸통 + 마디마다 살짝 굵은 고리"""
    pts = [base + Vector((sx * out * t, 0.02 * t, up * (t ** 0.8) + length * 0.1 * t * t)) for t in [i / 6 for i in range(7)]]
    P = arc([tuple(p) for p in pts], r0, 0.003, m, verts=8)
    for k in range(1, rings + 1):
        t = k / (rings + 1)
        i = int(t * 6)
        p = pts[i]
        r = r0 + (0.003 - r0) * (i / 6)
        P.append(C.limb(p, p + (pts[min(6, i + 1)] - p) * 0.25, r * 1.18, r * 1.1, m, sub=0, verts=8))
    return P


def wedge(tip, base, w0, h0, w1, h1, m, name='wedge', bev=0.006):
    """각진 쐐기 (주둥이·이마 뼈): base 쪽 단면 w0×h0 → tip 쪽 w1×h1 로 좁아지는 네모 기둥"""
    import bmesh
    d = (tip - base).normalized()
    side = d.cross(Vector((0, 0, 1)))
    if side.length < 1e-4:
        side = Vector((1, 0, 0))
    side.normalize()
    up = side.cross(d).normalized()
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = []
    for c, w, h in ((base, w0, h0), (tip, w1, h1)):
        for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            vs.append(bm.verts.new(c + side * sx * w / 2 + up * sz * h / 2))
    for q in ((0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)):
        bm.faces.new([vs[k] for k in q])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(m)
    o = K.bev(o, bev)
    o.modifiers[-1].segments = 2 if bev > 0.008 else 1
    return o


def ear(base, sx, m, size=0.06):
    """세모 짐승 귀 (두께 있는 판, 살짝 바깥으로 젖힘)"""
    o = H['slab']([(-size * 0.45, 0), (size * 0.45, 0), (size * 0.1, size * 1.2)], 0.012, m, 'ear')
    o.location = base
    o.rotation_euler = (0, sx * math.radians(-18), 0)
    return o


def furry(objs, amt=0.012):
    """털 겉면: 겉을 살짝 울퉁불퉁하게 (매끈한 껍데기 → 털 뭉치 느낌)"""
    for o in objs:
        C.displace(o, amt, 0.02)
    return objs


def head_band(arm, m, r=0.008, lift=0.0, grow=0.014, zs=0.6):
    """머리 둘레에 딱 맞는 가는 띠 (이마 높이, 머리카락 겉에 얹힘 — 높으면 머리 위에 뜬 고리처럼 보임)"""
    g = head_geom(arm)
    brow = g['chin'] + (g['crown'] - g['chin']) * 0.6 + lift
    cy = (g['front'] + g['back']) / 2
    return torus(Vector((g['cx'], cy, brow)), 1.0, r, m, scale=(g['half'] + grow, (g['back'] - g['front']) / 2 + grow, zs)), g, brow


def head_arc(arm, m, r=0.007, lift=0.03, grow=0.012, span=100):
    """이마를 관자놀이에서 관자놀이까지 두르는 띠 (앞쪽 반원만). 돌아가는 (띠 조각들, 머리 범위, 띠 높이)"""
    g = head_geom(arm)
    brow = g['chin'] + (g['crown'] - g['chin']) * 0.68 + lift
    cy = (g['front'] + g['back']) / 2
    rx, ry = g['half'] + grow, (cy - g['front']) + grow
    pts = []
    for k in range(9):
        a = math.radians(-span + 2 * span * k / 8)
        pts.append((g['cx'] + math.sin(a) * rx, cy - math.cos(a) * ry, brow))
    return arc(pts, r, r, m, verts=6), g, brow


def cloth_hood(arm, m, g, brow_extra, cheek):
    """천 두건 (유저: 헬멧 같다 → 천처럼): 머리에 거의 붙게 얇게 띄우고 천 두께만, 잔주름(울퉁불퉁).
    뾰족한 두건 끝은 뺌 (돌고래 지느러미처럼 보임)"""
    objs = helm_cap(arm, 0.009, 0.004, m, None, brow=brow_off(arm, g, brow_extra), back=-0.32, cheek=cheek, name='hood')
    for o in objs:
        d = C.displace(o, 0.007, 0.03)
        d.texture.noise_scale = 0.03
    return objs


def brow_off(arm, g, extra=0.0):
    """helm_cap 의 brow 인자 (머리 꼭대기 기준 높이 차)"""
    return g['chin'] + (g['crown'] - g['chin']) * 0.68 + extra - head_top(arm).z


def helm_wild(arm, L):
    """광전사 머리 장식 (유저: 쇠 투구는 머리가 무거워 보임 → 짐승·털 모양, 화려하지 않게 단계마다 티 나게)
    1 가죽 머리띠 + 늘어진 털 꼬리·깃털 → 2 늑대 가죽 두건 (귀·주둥이, 목 뒤로 늘어진 털) → 3 짐승 해골 투구 (엄니) + 검은 털 갈기"""
    mat = H['mat']
    g = head_geom(arm)
    hgt = g['crown'] - g['chin']
    brow = g['chin'] + hgt * 0.68  # 이마 높이
    cy = (g['front'] + g['back']) / 2
    cx = g['cx']
    top = head_top(arm)
    leather = mat('gh_leather', (0.11, 0.06, 0.032), noise=16)
    wolf = mat('gh_wolf', (0.2, 0.17, 0.14), rough=0.95, noise=45)
    black = mat('gh_blackfur', (0.06, 0.05, 0.045), rough=0.95, noise=45)
    bone = mat('gh_bone', (0.46, 0.41, 0.31), noise=22)
    dark = mat('gh_dark', (0.01, 0.01, 0.01))
    feather = mat('gh_feather', (0.1, 0.09, 0.08), rough=0.95, noise=30)
    P = []
    if L == 1:
        # 이마를 두른 가죽 띠 (머리 둘레에 딱 맞게) + 뒤로 늘어진 털 꼬리·깃털
        P.append(torus(Vector((cx, cy, brow)), 1.0, 0.008, leather, scale=(g['half'] + 0.004, (g['back'] - g['front']) / 2 + 0.004, 0.6)))
        back = Vector((cx + 0.02, g['back'] + 0.01, brow))
        P += arc([tuple(back), tuple(back + Vector((0.01, 0.04, -0.07))), tuple(back + Vector((0.02, 0.05, -0.17)))], 0.02, 0.006, wolf, verts=7)
        for dx, ang in ((-0.025, 12), (0.0, -6)):
            o = H['slab']([(-0.011, 0), (0.011, 0), (0.006, 0.1), (0, 0.12), (-0.006, 0.1)], 0.003, feather, 'feather')
            o.location = back + Vector((dx, 0.0, 0.0))
            o.rotation_euler = (math.radians(-155), math.radians(ang), 0)
            P.append(o)
    elif L == 2:
        # 늑대 가죽: 머리에 맞춘 털 두건 (이마까지) + 귀 + 이마 위로 내민 짧은 주둥이 + 목 뒤로 늘어진 털
        furry(helm_cap(arm, 0.018, 0.012, wolf, None, brow=brow - top.z, back=-0.13, name='wolfpelt'), 0.01)
        for sx in (-1, 1):
            P.append(ear(Vector((cx + sx * g['half'] * 0.55, cy - 0.01, g['crown'] - 0.005)), sx, wolf, size=0.075))
        # 주둥이는 얼굴을 가리지 않게 이마 위에 얹어 앞으로 살짝
        P.append(wedge(Vector((cx, g['front'] - 0.05, brow + 0.06)), Vector((cx, g['front'] + 0.03, brow + 0.075)), 0.07, 0.035, 0.03, 0.022, wolf, 'snout'))
        P.append(wedge(Vector((cx, g['front'] - 0.057, brow + 0.058)), Vector((cx, g['front'] - 0.047, brow + 0.06)), 0.022, 0.018, 0.01, 0.01, dark, 'nose'))
        furry(fitted(arm, ('neck',), 0.03, 0.012, wolf, None, 'nape', keep_face=lambda p: p.y > cy), 0.012)
    else:
        # 짐승 해골 투구: 머리 위를 덮은 이마뼈 + 앞으로 내민 주둥이뼈 + 눈구멍 + 위로 휜 엄니 + 검은 털 갈기
        furry(helm_cap(arm, 0.02, 0.012, black, None, brow=brow - top.z + 0.01, back=-0.14, name='mane'), 0.014)
        furry(fitted(arm, ('neck', 'clavicle'), 0.035, 0.015, black, None, 'manedrape', keep_face=lambda p: p.y > cy - 0.02), 0.016)
        # 해골은 머리 위에 얹음 (얼굴을 가리지 않게): 정수리 → 이마 위 이마뼈, 그 앞으로 짧은 주둥이뼈
        P.append(wedge(Vector((cx, g['front'] + 0.01, brow + 0.075)), Vector((cx, cy + 0.02, g['crown'] + 0.015)), 0.09, 0.04, 0.125, 0.045, bone, 'brow', bev=0.014))
        P.append(wedge(Vector((cx, g['front'] - 0.075, brow + 0.062)), Vector((cx, g['front'] + 0.01, brow + 0.08)), 0.075, 0.042, 0.03, 0.024, bone, 'muzzle', bev=0.012))
        for sx in (-1, 1):  # 광대뼈
            P.append(wedge(Vector((cx + sx * 0.06, g['front'] - 0.03, brow + 0.06)), Vector((cx + sx * 0.05, g['front'] + 0.03, brow + 0.08)), 0.03, 0.025, 0.018, 0.015, bone, 'cheekbone', bev=0.008))
        for sx in (-1, 1):
            P.append(wedge(Vector((cx + sx * 0.035, g['front'] + 0.005, brow + 0.1)), Vector((cx + sx * 0.035, g['front'] + 0.02, brow + 0.105)), 0.03, 0.022, 0.026, 0.018, dark, 'socket'))
            tb = Vector((cx + sx * 0.028, g['front'] - 0.07, brow + 0.06))
            P += arc([tuple(tb), tuple(tb + Vector((sx * 0.012, -0.008, 0.015))), tuple(tb + Vector((sx * 0.02, -0.004, 0.035)))], 0.008, 0.002, bone, verts=6)
            # 해골 양옆 뒤로 휘는 마디진 뿔
            P += ridged_horn(Vector((cx + sx * 0.06, cy - 0.01, g['crown'] + 0.01)), sx, mat('gh_horn', (0.16, 0.12, 0.09), rough=0.85, noise=24), out=0.09, up=0.1, r0=0.026, rings=3)
    bone_all(P, arm, 'Head')


# ═════════════ 성기사: 사슬 + 겉옷 → 판금 가슴·팔다리 → 온몸 판금 + 금빛 테 ═════════════
def gear_plate(arm, L):
    mat, metal, to_bone, bone_pos = H['mat'], H['metal'], H['to_bone'], H['bone_pos']
    steel = metal('pl_steel', (0.22, 0.21, 0.2), 0.3, rough=0.5)
    gold = metal('pl_gold', (0.5, 0.38, 0.16), 0.6, rough=0.35)
    chain = metal('pl_chain', (0.09, 0.09, 0.09), 0.2, rough=0.8, scratch=0.7)  # 어둡게 (밝으면 판금처럼 보임)
    cloth = mat('pl_tabard', (0.26, 0.05, 0.04), rough=0.9, noise=14)
    leather = mat('pl_leather', (0.1, 0.06, 0.035), noise=16)
    bead = mat('pl_bead', (0.12, 0.07, 0.04), noise=10)
    pelvis = bone_pos(arm, 'pelvis')
    # 사슬 갑옷 (모든 모습의 바탕): 몸통·위팔에 얇게
    fitted(arm, ('spine', 'clavicle', 'upperarm'), 0.008, 0.006, chain, None, 'mail')
    if L >= 2:
        rim = gold if L == 3 else None
        fitted(arm, ('spine_02', 'spine_03'), 0.018, 0.012, steel, rim, 'cuirass')
        fitted(arm, ('spine_01',), 0.012, 0.01, steel, rim, 'fauld')
        fitted(arm, ('lowerarm',), 0.012, 0.009, steel, rim, 'vambrace')
        fitted(arm, ('calf',), 0.012, 0.01, steel, rim, 'greave')
    if L == 3:
        fitted(arm, ('clavicle', 'upperarm'), 0.03, 0.012, steel, gold, 'pauldron')
        fitted(arm, ('thigh',), 0.008, 0.008, steel, None, 'cuisse')
        for side in ('l', 'r'):
            a, b = bone_pos(arm, f'lowerarm_{side}'), bone_pos(arm, f'lowerarm_{side}', tail=True)
            to_bone(K.bev(C.limb(a - (b - a) * 0.05, a + (b - a) * 0.15, 0.05, 0.03, steel, sub=0, verts=6)), arm, f'lowerarm_{side}')
            c0 = bone_pos(arm, f'calf_{side}')
            to_bone(tilted_box(c0 + Vector((0, -0.055, 0.01)), (0.09, 0.03, 0.1), steel, rx=-8, w=0.008), arm, f'calf_{side}')
    # 붉은 겉옷 (앞뒤) + 금빛 십자 (모습 2부터) + 허리띠 + 묵주
    for sy in (-1, 1):
        to_bone(box(pelvis + Vector((0, sy * 0.13, -0.1)), (0.24, 0.02, 0.36 if L > 1 else 0.3), cloth, bevel=0.004), arm, 'pelvis')
    if L >= 2:
        to_bone(box(pelvis + Vector((0, -0.142, -0.08)), (0.03, 0.008, 0.22), gold, bevel=0.002), arm, 'pelvis')
        to_bone(box(pelvis + Vector((0, -0.142, -0.03)), (0.14, 0.008, 0.03), gold, bevel=0.002), arm, 'pelvis')
    belt(arm, leather, 0.165, 0.035)
    to_bone(tilted_box(pelvis + Vector((0, -0.155, 0.1)), (0.06, 0.02, 0.05), gold if L > 1 else steel, w=0.004), arm, 'pelvis')
    for k in range(9):
        t = k / 8
        to_bone(C.ball(pelvis + Vector((0.13 + 0.02 * math.sin(t * 3), -0.11, 0.06 - 0.2 * t)), 0.011, bead, sub=0), arm, 'pelvis')
    cp = pelvis + Vector((0.15, -0.11, -0.17))
    to_bone(box(cp, (0.012, 0.008, 0.05), gold, bevel=0.001), arm, 'pelvis')
    to_bone(box(cp + Vector((0, 0, 0.01)), (0.032, 0.008, 0.012), gold, bevel=0.001), arm, 'pelvis')


def helm_plate(arm, L):
    """성기사 투구 (머리에 맞춤, 반짝임 줄임): 1 사슬 두건 → 2 철모 + 코 가리개 → 3 통투구 (금빛 십자)"""
    mat, metal = H['mat'], H['metal']
    g = head_geom(arm)
    top = head_top(arm)
    steel = metal('ph_steel', (0.2, 0.19, 0.18), 0.28, rough=0.55)
    gold = metal('ph_gold', (0.5, 0.38, 0.16), 0.5, rough=0.4)
    chain = metal('ph_chain', (0.16, 0.16, 0.16), 0.3, rough=0.75, scratch=0.6)
    dark = mat('ph_dark', (0.008, 0.008, 0.008))
    P = []
    if L == 1:  # 사슬 두건: 얼굴만 드러나고 목까지 덮음
        helm_cap(arm, 0.012, 0.008, chain, None, brow=brow_off(arm, g, 0.02), back=-0.3, cheek=-0.3, name='coif')
    elif L == 2:  # 철모 + 코 가리개 + 쇠 테
        helm_cap(arm, 0.016, 0.012, steel, steel, brow=brow_off(arm, g, 0.01), back=-0.08, name='kettle')
        front = Vector((g['cx'], g['front'] - 0.012, 0))
        bz = g['chin'] + (g['crown'] - g['chin']) * 0.68
        P.append(wedge(front + Vector((0, 0, bz - 0.07)), front + Vector((0, 0.01, bz + 0.03)), 0.022, 0.012, 0.016, 0.01, steel, 'nasal'))
    else:  # 통투구 (8각, 눈구멍·숨구멍·금빛 십자)
        P += [K.bev(C.limb(top + Vector((0, 0.005, -0.15)), top + Vector((0, 0.005, 0.07)), 0.142, 0.135, steel, sub=0, verts=8)),
              K.bev(C.limb(top + Vector((0, 0.005, 0.07)), top + Vector((0, 0.005, 0.1)), 0.135, 0.105, steel, sub=0, verts=8)),
              tilted_box(top + Vector((0, -0.13, 0.0)), (0.2, 0.03, 0.018), dark, w=0.002),
              tilted_box(top + Vector((0, -0.145, 0.06)), (0.016, 0.012, 0.1), gold, w=0.002),
              tilted_box(top + Vector((0, -0.145, 0.04)), (0.07, 0.012, 0.014), gold, w=0.002)]
        for k in range(4):
            P.append(C.ball(top + Vector((0.04 + 0.022 * (k % 2), -0.128, -0.06 - 0.025 * (k // 2))), 0.007, dark, sub=0))
    bone_all(P, arm, 'Head')


# ═════════════ 강령술사: 띠·뼈 목걸이 → 어깨 해골 → 뼈 갈비 갑옷 ═════════════
def gear_necro(arm, L):
    mat, to_bone, bone_pos = H['mat'], H['to_bone'], H['bone_pos']
    bone = mat('nc_bone', (0.44, 0.4, 0.31), noise=20)
    dark = mat('nc_dark', (0.008, 0.008, 0.008))
    sash = mat('nc_sash', (0.16, 0.025, 0.03), rough=0.9, noise=14)
    eye = H['glow']('nc_eye', (0.15, 0.6, 0.25), 1.2)
    belt(arm, sash, 0.15, 0.03)
    neck = bone_pos(arm, 'neck_01')
    for k in range(-3, 4):  # 손가락뼈 목걸이
        a = math.radians(k * 15)
        p = neck + Vector((math.sin(a) * 0.1, -math.cos(a) * 0.1 - 0.02, -0.09 - abs(k) * 0.008))
        to_bone(C.limb(p, p + Vector((0, -0.008, -0.045)), 0.009, 0.006, bone, sub=0, verts=6), arm, 'spine_03')
    if L >= 2:
        for side in ('l', 'r'):
            sh = bone_pos(arm, f'upperarm_{side}')
            bone_all(skull(sh + Vector((0, 0.0, 0.07)), 0.06, bone, dark, eye=eye), arm, f'clavicle_{side}')
            a, b = bone_pos(arm, f'lowerarm_{side}'), bone_pos(arm, f'lowerarm_{side}', tail=True)
            for k in range(3):
                p = a + (b - a) * (0.4 + 0.2 * k)
                to_bone(C.limb(p, p + Vector((0, 0.03, 0.05)), 0.012, 0.002, bone, sub=0, verts=5), arm, f'lowerarm_{side}')
        pelvis = bone_pos(arm, 'pelvis')
        for sx in (-1, 1):
            bone_all(skull(pelvis + Vector((sx * 0.11, -0.12, 0.07)), 0.035, bone, dark), arm, 'pelvis')
    if L == 3:
        # 몸에 맞춘 뼈 갈비 갑옷 (가슴·등) + 등뼈 가시
        fitted(arm, ('spine_02', 'spine_03'), 0.016, 0.01, bone, dark, 'ribcage')
        chest = bone_pos(arm, 'spine_03')
        for k in range(4):
            p = chest + Vector((0, 0.13, 0.08 - 0.08 * k))
            to_bone(C.limb(p, p + Vector((0, 0.07, 0.02)), 0.014, 0.002, bone, sub=0, verts=5), arm, 'spine_03')


def helm_necro(arm, L):
    """강령술사 머리 (둥근 해골 대신): 1 가는 뼈 머리띠 → 2 어두운 두건 + 이마 뼈 장식 → 3 두건 + 긴 뼈 가시 관 (초록 보석)"""
    mat = H['mat']
    bone = mat('nh_bone', (0.44, 0.4, 0.31), noise=20)
    cloth = mat('nh_hood', (0.07, 0.06, 0.08), rough=0.95, noise=14)
    gem = H['glow']('nh_gem', (0.15, 0.6, 0.25), 1.2)
    P = []
    band, g, brow = head_arc(arm, bone, r=0.006)
    cy = (g['front'] + g['back']) / 2
    if L == 1:
        P += band
        for k in range(-2, 3):  # 이마 위 작은 뼈 가시
            x = g['cx'] + k * 0.025
            P.append(C.limb(Vector((x, g['front'] + 0.01 + abs(k) * 0.008, brow)), Vector((x, g['front'] + abs(k) * 0.008, brow + 0.03 - abs(k) * 0.006)), 0.006, 0.001, bone, sub=0, verts=5))
    else:
        for o in band:
            bpy.data.objects.remove(o)
        # 두건: 머리에 맞춰 이마까지, 뒤·옆은 목까지 (얼굴은 그늘)
        cloth_hood(arm, cloth, g, 0.02, -0.25)
        P.append(wedge(Vector((g['cx'], g['front'] - 0.02, brow + 0.035)), Vector((g['cx'], g['front'] + 0.02, brow + 0.05)), 0.05, 0.02, 0.025, 0.012, bone, 'browbone', bev=0.006))
        if L == 3:
            for k in range(7):  # 두건 위 뼈 가시 관 (가운데가 가장 김)
                a = math.radians(-60 + 20 * k)
                base = Vector((g['cx'] + math.sin(a) * g['half'] * 0.85, cy - math.cos(a) * (cy - g['front']) * 0.85, brow + 0.05))
                h = 0.12 - abs(k - 3) * 0.022
                P.append(C.limb(base, base + Vector((math.sin(a) * 0.015, -math.cos(a) * 0.01, h)), 0.011, 0.002, bone, sub=0, verts=5))
            P.append(C.ball(Vector((g['cx'], g['front'] - 0.03, brow + 0.04)), 0.013, gem, sub=1))
    bone_all(P, arm, 'Head')


# ═════════════ 마법사: 허리띠 → 높은 깃·숄 → 은 어깨판·앞자락 ═════════════
def gear_mage(arm, L):
    mat, metal, to_bone, bone_pos = H['mat'], H['metal'], H['to_bone'], H['bone_pos']
    velvet = mat('mg_velvet', (0.14, 0.08, 0.2), rough=0.95, noise=14)
    silver = metal('mg_silver', (0.6, 0.6, 0.62), 0.6, rough=0.3)
    leather = mat('mg_leather', (0.09, 0.05, 0.03), noise=16)
    neck = bone_pos(arm, 'neck_01')
    pelvis = bone_pos(arm, 'pelvis')
    belt(arm, leather, 0.15, 0.025)
    for sx in (-1, 1):
        to_bone(box(pelvis + Vector((sx * 0.12, -0.1, 0.05)), (0.06, 0.04, 0.07), leather, bevel=0.01), arm, 'pelvis')
    if L >= 2:
        to_bone(open_cone(neck + Vector((0, 0.025, 0.045)), 0.09, 0.13, 0.14, velvet, 0.007, tilt=-12), arm, 'spine_03')
        to_bone(open_cone(neck + Vector((0, 0.04, 0.115)), 0.129, 0.132, 0.008, silver, 0.005, tilt=-12), arm, 'spine_03')
        fitted(arm, ('clavicle', 'spine_03'), 0.022, 0.008, velvet, silver, 'shawl')
        to_bone(C.ball(neck + Vector((0, -0.12, -0.07)), 0.022, H['glow']('mg_clasp', (0.4, 0.15, 0.85), 1.2), sub=1), arm, 'spine_03')
    if L == 3:
        # 은 어깨판 + 은테 두른 긴 앞자락 + 허리에 뜬 보랏빛 룬 돌
        dsilver = mat('mg_dsilver', (0.2, 0.2, 0.23), rough=0.6, noise=18)  # 몸에 맞춘 넓은 판은 쇠 반짝임 없이 (하얗게 뜸)
        fitted(arm, ('clavicle',), 0.03, 0.008, dsilver, None, 'spaulder')
        to_bone(box(pelvis + Vector((0, -0.135, -0.14)), (0.13, 0.012, 0.36), velvet, bevel=0.003), arm, 'pelvis')
        for sx in (-1, 1):
            to_bone(box(pelvis + Vector((sx * 0.065, -0.138, -0.14)), (0.008, 0.008, 0.36), dsilver, bevel=0.002), arm, 'pelvis')
        rune = H['glow']('mg_rune', (0.4, 0.15, 0.85), 1.4)
        for k in range(3):
            a = math.radians(-60 + 60 * k)
            to_bone(C.ball(pelvis + Vector((math.sin(a) * 0.24, -math.cos(a) * 0.2, 0.12)), 0.018, rune, sub=0), arm, 'pelvis')


def helm_mage(arm, L):
    """마법사 머리: 1 은 머리띠 + 이마 보석 → 2 끝이 꺾인 마녀 모자 → 3 은관 + 빛나는 수정 가시"""
    mat, metal = H['mat'], H['metal']
    silver = metal('mh_silver', (0.5, 0.5, 0.52), 0.45, rough=0.35)
    velvet = mat('mh_velvet', (0.12, 0.07, 0.18), rough=0.95, noise=14)
    gem = H['glow']('mh_gem', (0.4, 0.15, 0.85), 1.4)
    P = []
    band, g, brow = head_arc(arm, silver, r=0.006, lift=0.035)
    cy = (g['front'] + g['back']) / 2
    crown = g['crown']
    if L == 1:
        P += band
        P.append(C.ball(Vector((g['cx'], g['front'] - 0.01, brow)), 0.012, gem, sub=1))
    elif L == 2:
        for o in band:
            bpy.data.objects.remove(o)
        # 마녀 모자: 납작한 넓은 챙 + 매끈하게 좁아지는 몸통 + 뒤로 꺾인 끝 + 은 띠
        rim_z = brow + 0.03
        P.append(C.limb(Vector((g['cx'], cy, rim_z)), Vector((g['cx'], cy, rim_z + 0.008)), g['half'] + 0.075, g['half'] + 0.07, velvet, sub=0, verts=28))
        P.append(C.limb(Vector((g['cx'], cy, rim_z)), Vector((g['cx'], cy + 0.02, crown + 0.13)), g['half'] + 0.012, 0.035, velvet, sub=0, verts=20))
        P += arc([(g['cx'], cy + 0.02, crown + 0.13), (g['cx'], cy + 0.06, crown + 0.19), (g['cx'], cy + 0.13, crown + 0.2)], 0.035, 0.004, velvet, verts=12)
        P.append(C.limb(Vector((g['cx'], cy, rim_z + 0.012)), Vector((g['cx'], cy + 0.001, rim_z + 0.03)), g['half'] + 0.014, g['half'] + 0.012, silver, sub=0, verts=20))
    else:
        P += band
        for k in range(7):  # 이마 쪽 반원에 은 가시와 수정 (가운데 수정이 가장 높음)
            a = math.radians(-60 + 20 * k)
            base = Vector((g['cx'] + math.sin(a) * (g['half'] + 0.012), cy - math.cos(a) * (cy - g['front'] + 0.012), brow))
            h = 0.13 if k == 3 else 0.06 + 0.015 * (k % 2)
            P.append(C.limb(base, base + Vector((0, 0, h)), 0.012, 0.002, gem if k in (1, 3, 5) else silver, sub=0, verts=5))
    bone_all(P, arm, 'Head')


# ═════════════ 궁수: 가죽 띠 → 가죽 가슴 갑옷 → 털 망토 + 쇠 어깨 ═════════════
def gear_archer(arm, L):
    mat, metal, to_bone, bone_pos = H['mat'], H['metal'], H['to_bone'], H['bone_pos']
    leather = mat('ar_leather', (0.11, 0.06, 0.03), noise=16)
    strap = mat('ar_strap', (0.07, 0.035, 0.02), noise=16)
    chest = bone_pos(arm, 'spine_03')
    pelvis = bone_pos(arm, 'pelvis')
    belt(arm, leather, 0.15, 0.025)
    for side in ('l', 'r'):
        a, b = bone_pos(arm, f'lowerarm_{side}'), bone_pos(arm, f'lowerarm_{side}', tail=True)
        to_bone(C.limb(a + (b - a) * 0.4, a + (b - a) * 0.92, 0.043, 0.038, leather, sub=0, verts=10), arm, f'lowerarm_{side}')
    if L >= 2:
        fitted(arm, ('spine_02', 'spine_03'), 0.012, 0.009, leather, strap, 'jerkin')
        o = C.limb(chest + Vector((0.12, -0.14, 0.12)), pelvis + Vector((-0.11, -0.14, 0.15)), 0.022, 0.022, strap, sub=0, verts=6)
        o.scale = (1.0, 0.45, 1.0)
        to_bone(o, arm, 'spine_02')
    if L == 3:
        fur = mat('ar_fur', (0.07, 0.055, 0.045), rough=0.95, noise=45)
        fitted(arm, ('clavicle',), 0.045, 0.02, fur, None, 'furmantle')
        fitted(arm, ('upperarm',), 0.02, 0.009, mat('ar_iron', (0.08, 0.075, 0.07), rough=0.7, noise=18), strap, 'spaulder')


def helm_archer(arm, L):
    """궁수 머리: 1 이마 가죽 띠 → 2 사냥꾼 두건 (머리에 맞춤, 목까지) → 3 두건 + 마디진 사슴뿔"""
    mat = H['mat']
    leather = mat('ah_leather', (0.1, 0.055, 0.03), noise=16)
    hood = mat('ah_hood', (0.1, 0.085, 0.07), rough=0.95, noise=14)
    antler = mat('ah_antler', (0.3, 0.24, 0.16), rough=0.85, noise=20)
    P = []
    band, g, brow = head_arc(arm, leather, r=0.009)
    cy = (g['front'] + g['back']) / 2
    if L == 1:
        P += band
    else:
        for o in band:
            bpy.data.objects.remove(o)
        cloth_hood(arm, hood, g, 0.025, -0.22)
        if L == 3:
            for sx in (-1, 1):
                b = Vector((g['cx'] + sx * g['half'] * 0.6, cy + 0.01, g['crown'] - 0.01))
                P += arc([tuple(b), tuple(b + Vector((sx * 0.04, 0.02, 0.05))), tuple(b + Vector((sx * 0.07, 0.04, 0.1)))], 0.022, 0.008, antler, verts=7)
                P += arc([tuple(b + Vector((sx * 0.03, 0.015, 0.04))), tuple(b + Vector((sx * 0.01, -0.02, 0.075)))], 0.012, 0.005, antler, verts=6)
                P += arc([tuple(b + Vector((sx * 0.06, 0.035, 0.085))), tuple(b + Vector((sx * 0.1, 0.03, 0.11)))], 0.01, 0.004, antler, verts=6)
    bone_all(P, arm, 'Head')


GEAR = {'wild': gear_wild, 'plate': gear_plate, 'necro': gear_necro, 'mage': gear_mage, 'archer': gear_archer}
HELMS = {'wild': helm_wild, 'plate': helm_plate, 'necro': helm_necro, 'mage': helm_mage, 'archer': helm_archer}
