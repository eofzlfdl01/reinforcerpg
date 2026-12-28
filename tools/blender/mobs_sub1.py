# 1장 준보스 (2026-12-28 새로): 피투성이 도살자, 늑대 군주 스콜, 썩은 마녀 모르가
# 원칙(유저): 준보스는 필드 보스보다 약해 보여야 한다 → 특징은 하나만 또렷하게, 뿔·해골·불꽃·왕관 같은 보스 장식은 쓰지 않는다.
#   도살자 = 커다란 식칼 / 늑대 = 한쪽 눈을 잃고 화살이 박힌 늙은 우두머리 / 마녀 = 등에 진 독솥과 긴 국자
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import mobs_act1 as A1
import mobs_boss1 as B1
import necro_minions as NM
import style
from mob_parts import biped, mul, solid

V = Vector
D = dict
W2 = 2 * math.pi
ANIMS = [('idle', 1), ('walk', 8), ('a1', 5), ('a2', 5), ('death', 6)]


def smooth01(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)


def blot(p, seed=0, f=11.0):
    """얼룩 무늬 0~1 (큰 물결 여러 겹)"""
    s = seed * 1.7
    n = np.sin(p[:, 0] * f + s) * np.sin(p[:, 1] * f * 1.13 + s * 2.1) + np.sin(p[:, 2] * f * 0.8 + p[:, 1] * f * 0.6 + s * 0.7) * 0.7
    n = n + 0.5 * np.sin(p[:, 0] * f * 2.3 + s) * np.sin(p[:, 2] * f * 2.1 + p[:, 1] * f * 1.9 + s * 3)
    return np.clip(n / 3.2 + 0.5, 0, 1)


def stain(o, col, k, seed=0, f=11.0, lo=0.52, hi=0.64):
    """만들어 둔 살·천에 얼룩을 묻힌다. k(점들) = 그 자리에 묻는 정도 0~1"""
    me = o.data
    n = len(me.vertices)
    c, p = np.empty(n * 4, np.float32), np.empty(n * 3, np.float32)
    me.attributes['Col'].data.foreach_get('color', c)
    me.attributes['rest'].data.foreach_get('vector', p)
    c, p = c.reshape(-1, 4), p.reshape(-1, 3)
    q = (smooth01((blot(p, seed, f) * 0.6 + k(p) * 0.55 - lo) / (hi - lo)) * np.clip(k(p) * 3, 0, 1))[:, None]
    c[:, :3] = c[:, :3] * (1 - q) + np.array(col, np.float32) * (0.75 + 0.5 * blot(p, seed + 5, f * 3))[:, None] * q
    me.attributes['Col'].data.foreach_set('color', c.ravel())


def bloody(m, col, lo=0.52, hi=0.58, scale=6.5):
    """쇠에 번진 피 (물체 좌표 얼룩)"""
    nt = m.node_tree
    bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    co, tx, rp, mx = (nt.nodes.new('ShaderNode' + k) for k in ('TexCoord', 'TexNoise', 'ValToRGB', 'Mix'))
    tx.inputs['Scale'].default_value, tx.inputs['Detail'].default_value = scale, 5
    rp.color_ramp.elements[0].position, rp.color_ramp.elements[1].position = lo, hi
    mx.data_type = 'RGBA'
    nt.links.new(co.outputs['Object'], tx.inputs['Vector'])
    nt.links.new(tx.outputs['Fac'], rp.inputs['Fac'])
    nt.links.new(rp.outputs['Color'], mx.inputs['Factor'])
    old = bs.inputs['Base Color'].links
    if old:
        nt.links.new(old[0].from_socket, mx.inputs[6])
    else:
        mx.inputs[6].default_value = bs.inputs['Base Color'].default_value
    mx.inputs[7].default_value = (*col, 1)
    nt.links.new(mx.outputs[2], bs.inputs['Base Color'])
    return m


def vial(p, L, r, fluid, glass, cork, d=(0, 0, -1)):
    """매달린 작은 약병: p = 목, d = 바닥 쪽"""
    p, d = V(p), V(d).normalized()
    C.limb(p - d * L * 0.14, p + d * L * 0.06, r * 0.5, r * 0.44, cork, sub=0, verts=8)
    C.limb(p, p + d * L * 0.3, r * 0.42, r * 0.46, glass, sub=0, verts=10)
    C.limb(p + d * L * 0.28, p + d * L * 0.48, r * 0.46, r, glass, sub=0, verts=12)
    C.limb(p + d * L * 0.46, p + d * L, r, r * 0.9, fluid, sub=0, verts=12)


def links(pts, size, th, mat, verts=12):
    """점들을 따라 이어지는 쇠사슬"""
    pts = [V(p) for p in pts]
    L = [(b - a).length for a, b in zip(pts, pts[1:])]
    n = max(2, round(sum(L) / (size * 1.5)))
    for i in range(n):
        s, k = (i + 0.5) / n * sum(L), 0
        while k < len(L) - 1 and s > L[k]:
            s, k = s - L[k], k + 1
        d = (pts[k + 1] - pts[k]).normalized()
        bpy.ops.mesh.primitive_torus_add(major_radius=size, minor_radius=th, major_segments=verts, minor_segments=6, location=pts[k] + d * s)
        o = bpy.context.object
        o.data.materials.append(mat)
        o.scale = (1.35, 1, 1)
        o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = V((1, 0, 0)).rotation_difference(d) @ Quaternion((1, 0, 0), math.pi / 2 * (i % 2) + 0.4)


# ───────────── 피투성이 도살자 ─────────────
def butcher(P):
    """자루를 뒤집어쓴 뚱뚱한 사내: 처진 배, 피 묻은 가죽 앞치마, 제 다리만 한 식칼"""
    B = K.Body(K.human_rest(sh=0.255, hip=0.125, arm=1.12, torso=1.06, leg=0.8, neck=0.03, spread=0.14))
    B.lie = 0.24
    skin = K.flesh_mat('skin', noise=7, mix=0.45, bump=0.7)
    hide = K.flesh_mat('hide', noise=8, mix=0.5, bump=0.9, rough=0.6, spec=0.25)
    f = P['flesh']
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    K.anatomy(B, f, bulk=1.55, belly=1.3)
    B.ell('chest', (-0.09, 0, nz - 0.07), (0.15, 0.225, 0.15), k=0.07)               # 굽은 등
    B.cone('chest', (-0.05, -0.18, nz - 0.03), (-0.05, 0.18, nz - 0.03), 0.09, 0.09, k=0.06)
    bc, br = V((0.12, 0, (bz + cz) / 2 - 0.03)), (0.2, 0.245, 0.2)
    B.ell('belly', bc, br, k=0.07)
    B.ell('belly', bc + V((0.02, 0, -0.1)), (0.17, 0.22, 0.12), k=0.06)               # 허리띠 위로 처진 뱃살
    for s, y in (('L', 1), ('R', -1)):
        a, b = J['uarm' + s]
        B.ell('uarm' + s, a.lerp(b, 0.4), (0.082, 0.078, 0.14), k=0.04)
        a, b = J['farm' + s]
        B.ell('farm' + s, a.lerp(b, 0.4), (0.07, 0.066, 0.12), k=0.035)
        B.ell('chest', (0.12, 0.1 * y, cz + 0.12), (0.07, 0.09, 0.07), k=0.04)        # 처진 가슴
        a, b = J['shin' + s]
        B.cone('shin' + s, a.lerp(b, 0.15), b, 0.07, 0.062, k=0.03)
        t = J['foot' + s][1]
        B.ell('foot' + s, (t.x - 0.045, t.y, 0.045), (0.105, 0.062, 0.05), k=0.03)
    knee = J['shinL'][0].z

    def wear(v, n, c):
        lum = c.sum(1, keepdims=True) / sum(f)
        k = smooth01((pz + 0.05 - v[:, 2]) / 0.02)[:, None] * (np.abs(v[:, 1]) < 0.27)[:, None]
        c = c * (1 - k) + lum * np.array(P['pants']) * k
        k = smooth01((knee - 0.05 - v[:, 2]) / 0.015)[:, None] * k
        return c * (1 - k) + lum * np.array(P['boots']) * k
    o = B.build('body', cell=0.0135, mat=skin, ao=(0.045, 0.85), ridge=(0.045, 0.45), shade=wear, keep=True)
    stain(o, mul(f, 0.55), lambda p: 0.45 * (p[:, 2] > pz) + 0.0 * p[:, 0], seed=12, f=8, lo=0.5, hi=0.75)   # 얼룩덜룩한 살
    stain(o, (0.27, 0.1, 0.085), lambda p: 0.42 * (p[:, 2] > pz) + 0.0 * p[:, 0], seed=17, f=13, lo=0.52, hi=0.72)
    wr = J['farmL'][1].z
    stain(o, P['blood'], lambda p: (np.abs(p[:, 1]) > 0.27) * np.clip(1.15 - (p[:, 2] - wr) / 0.3, 0, 1), seed=3)
    # 앞치마: 배를 따라 불룩한 가죽 + 무릎까지 늘어진 자락
    B.prims = [p for p in B.prims if p['bone'] in ('chest', 'belly', 'pelvis') and p['op'] == '+']
    for p in B.prims:
        p['col'] = K.rgb(P['apron'])
        if p['t'] == 'c':
            p['ra'], p['rb'] = p['ra'] + 0.013, p['rb'] + 0.013
        else:
            p['r'] = tuple(x + 0.013 for x in p['r'])
    B.ell('belly', (-0.93, 0, bc.z), (1.0, 3, 3), k=0.004, op='-')                    # 등 쪽
    B.ell('belly', (0.1, 0, cz + 1.17), (1.2, 1.2, 1.0), k=0.004, op='-')              # 목 쪽
    B.ell('belly', (0.1, 0, pz - 1.02), (1.5, 1.5, 1.0), k=0.004, op='-')
    for y in (1, -1):
        B.ell('belly', (0.1, 0.37 * y, cz + 0.17), (0.5, 0.24, 0.19), k=0.004, op='-')  # 가슴받이는 좁게
    o1 = B.build('apron', cell=0.0125, mat=hide, ao=(0.04, 0.5), ridge=(0.03, 0.35))
    z = bc.z - 0.13
    o2 = P_.skirt(B, [(z + 0.03, 0.225, 0.262, 0.125), (z - 0.1, 0.225, 0.265, 0.12), (z - 0.22, 0.215, 0.26, 0.1), (0.2, 0.2, 0.255, 0.1)], P['apron'], hide, folds=4, depth=0.08, jag=0.09, seed=5, arc=(-1.25, 1.25), legs=0.55, dirt=mul(P['apron'], 0.6), n=48)
    for o, s in ((o1, 4), (o2, 4)):
        stain(o, P['blood'], lambda p: 0.66 * np.clip(1.5 - np.abs(p[:, 2] - (bc.z - 0.1)) / 0.36, 0, 1) * np.clip(1.5 - np.abs(p[:, 1] + 0.03) / 0.22, 0, 1), seed=s, f=14)
    strap = solid('strap', mul(P['apron'], 0.55), noise_scale=20)
    with B.rigid('chest'):
        for y in (1, -1):
            C.chain([(0.2, 0.1 * y, cz + 0.145), (0.155, 0.12 * y, nz - 0.03), (0.03, 0.115 * y, nz + 0.072), (-0.05, 0.1 * y, nz + 0.05), (-0.1, 0.08 * y, nz - 0.03)], [0.016] * 5, strap, joints=False)
    with B.rigid('belly'):
        ring = [V((0.085 + 0.262 * math.cos(a), 0.252 * math.sin(a), z + 0.012 + 0.03 * (1 - math.cos(a)))) for a in [(i / 24 - 0.5) * 3.9 for i in range(25)]]
        C.chain(ring, [0.02] * 25, strap, joints=False)
    # 자루: 매듭을 묶은 정수리, 뚫린 눈구멍, 꿰맨 입
    cl = P_.cloth_mat('sackskin')
    q = 1.5
    h = lambda x, y, u: V((0.06 + x * q, y * q, hz - 0.015 + u * q))  # noqa: E731
    B.col = P['sack']
    B.ell('head', h(0.02, 0, 0.085), (0.098 * q, 0.09 * q, 0.105 * q), k=0.03)
    B.ell('head', h(0.045, 0, 0.03), (0.085 * q, 0.082 * q, 0.07 * q), k=0.04)
    B.cone('head', h(0.0, 0, 0.16), h(-0.025, 0.004, 0.2), 0.05 * q, 0.022 * q, k=0.035)
    for i in range(7):   # 묶은 위로 벌어진 자루 끝
        a = i / 7 * W2 + 0.3
        B.cone('head', h(-0.027, 0.004, 0.2), h(-0.035 + 0.04 * math.cos(a), 0.04 * math.sin(a), 0.232 + 0.012 * math.sin(i * 2.6)), 0.014 * q, 0.0085 * q, k=0.008)
    for i in range(8):   # 매듭에서 내려오는 주름
        a = i / 8 * W2 + 0.2
        B.path('head', [h(-0.02 + 0.02 * math.cos(a), 0.02 * math.sin(a), 0.196), h(0.012 + 0.066 * math.cos(a), 0.062 * math.sin(a), 0.165), h(0.02 + 0.093 * math.cos(a), 0.088 * math.sin(a), 0.115)], [0.011 * q, 0.012 * q, 0.004 * q], k=0.016)
    for i in range(9):   # 목에서 조여진 주름
        a = i / 9 * W2
        B.cone('head', h(0.01 + 0.085 * math.cos(a), 0.08 * math.sin(a), 0.03), h(0.0 + 0.1 * math.cos(a), 0.098 * math.sin(a), -0.055), 0.02 * q, 0.02 * q, k=0.018)
    for y in (1, -1):
        B.ell('head', h(0.112, 0.036 * y, 0.092 + 0.004 * y), (0.03 * q, 0.02 * q, (0.017 if y > 0 else 0.021) * q), k=0.006, op='-')
    o = B.build('sack', cell=0.0085, mat=cl, ao=(0.022, 0.9), ridge=(0.022, 0.5), shade=P_.folds(9, 0.3, 14))
    stain(o, P['blood'], lambda p: 0.62 * np.clip(1.4 - np.hypot(p[:, 1] + 0.05, p[:, 2] - (hz + 0.0)) / 0.12, 0, 1) * (p[:, 0] > 0.08), seed=8, f=24)
    dark = style.material('hole', (0.008, 0.005, 0.004), noise_mix=0.1)
    rope = solid('rope', P['rope'], noise_scale=30, bump=1.0)
    with B.rigid('head'):
        for y in (1, -1):
            C.ball(h(0.088, 0.036 * y, 0.092), 0.024 * q, dark, sub=0)
            C.eye(h(0.107, 0.036 * y, 0.09), 0.006 * q, P['eye'], 1.2)
        for i in range(6):   # 꿰맨 입
            y = (i - 2.5) * 0.017
            C.limb(h(0.128 - abs(y) * 0.45, y - 0.004, 0.034), h(0.128 - abs(y) * 0.45, y + 0.004, 0.006), 0.0036 * q, 0.0036 * q, dark, sub=0, verts=5)
        C.chain([h(0.125 - abs(y) * 0.45, y, 0.02) for y in (-0.05, -0.025, 0, 0.025, 0.05)], [0.0034 * q] * 5, dark, joints=False)
        for (x, u), rr, th in (((0.022, -0.012), 0.082, 0.0115), ((0.018, 0.004), 0.084, 0.009), ((-0.026, 0.199), 0.024, 0.0085)):
            bpy.ops.mesh.primitive_torus_add(major_radius=rr * q, minor_radius=th * q, major_segments=32, minor_segments=8, location=h(x, 0, u))
            bpy.context.object.data.materials.append(rope)
    # 식칼: 넓은 날, 이 빠진 날끝, 걸이 구멍
    K.fist(B, 'L', f, skin, size=1.55, cell=0.0105)
    g = K.fist(B, 'R', f, skin, size=1.6, cell=0.0105)
    for s in B.skins[-2:]:
        stain(s[0], P['blood'], lambda p: np.ones(len(p)), seed=9, f=20, lo=0.62, hi=0.74)
    steel = solid('steel', P['steel'], noise_scale=7, noise_mix=0.75, dark=0.3, rough=0.5, bump=0.7)
    wood = solid('wood', (0.1, 0.055, 0.03), noise_scale=16, bump=0.8)
    blade, lipm = (bloody(solid(n, P[n], noise_scale=7, noise_mix=0.7, dark=0.35, rough=0.45, bump=0.6), mul(P['blood'], 1.2), lo, lo + 0.05) for n, lo in (('steel', 0.55), ('edge', 0.5)))
    with B.rigid('handR'):
        C.chain([g + V((-0.13, 0, 0)), g + V((0.0, 0, 0)), g + V((0.17, 0, 0))], [0.034, 0.029, 0.032], wood, joints=False)
        C.ball(g + V((-0.14, 0, 0)), 0.04, steel, sub=0)
        x0, z0 = g.x + 0.16, g.z + 0.075
        top = [(0.0, -0.02), (0.05, 0.0), (0.5, 0.02), (0.54, -0.01)]
        cut = [(0.55, -0.29), (0.47, -0.32), (0.435, -0.3), (0.4, -0.322), (0.2, -0.315), (0.17, -0.295), (0.14, -0.31), (0.03, -0.28), (0.0, -0.15)]

        def slab(pts, th, mat, dy=0.0, bev=0.0):
            n = len(pts)
            m = V((sum(p[0] for p in pts) / n, 0, sum(p[1] for p in pts) / n))
            vs = [V((x0 + p[0], g.y + dy + s * th, z0 + p[1])) for s in (1, -1) for p in pts]
            if bev:
                vs = [v if i % n < len(top) else V((v.x, g.y + dy + (v.y - g.y - dy) * bev, v.z)) for i, v in enumerate(vs)]
            fs = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[i, i + n, (i + 1) % n + n, (i + 1) % n] for i in range(n)]
            return NM.mesh('blade', vs, fs, mat, smooth=False), m
        slab(top + cut, 0.017, blade, bev=0.9)
        lip = [(p[0], p[1] + 0.05) for p in cut[:8]]
        slab(cut[:8] + lip[::-1], 0.0185, lipm)
        for y in (1, -1):
            C.limb((x0 + 0.465, g.y + 0.013 * y, z0 - 0.055), (x0 + 0.465, g.y + 0.0195 * y, z0 - 0.055), 0.026, 0.026, dark, sub=0, verts=14)
    # 허리에 건 고기 갈고리 하나
    with B.rigid('pelvis'):
        a = V((0.13, -0.265, z + 0.0))
        C.chain([a, a + V((0.005, -0.01, -0.1)), a + V((0.03, -0.012, -0.16)), a + V((0.07, -0.012, -0.165)), a + V((0.088, -0.012, -0.12))], [0.011, 0.011, 0.01, 0.008, 0.002], steel, joints=False)
        for a, L, w in ((-0.62, 0.2, 0.03), (-0.98, 0.26, 0.036)):   # 허리띠에 꽂은 작은 칼
            c = V((0.085 + 0.285 * math.cos(a), 0.278 * math.sin(a), z + 0.012 + 0.03 * (1 - math.cos(a))))
            t = V((-math.sin(a), math.cos(a), 0))
            C.limb(c + V((0, 0, 0.015)), c + t * 0.02 + V((0, 0, 0.12)), 0.0165, 0.0195, wood, sub=0, verts=8)
            C.ball(c + t * 0.021 + V((0, 0, 0.125)), 0.021, steel, scale=(1, 1, 0.6), sub=0)
            NM.mesh('knife', [c - t * w, c + t * w, c + t * w - V((0, 0, L * 0.7)), c + t * w * 0.2 - V((0, 0, L)), c - t * w - V((0, 0, L * 0.86))], [(0, 1, 2, 3, 4)], lipm, smooth=False).modifiers.new('S', 'SOLIDIFY').thickness = 0.011
    # 왼팔에 감은 쇠사슬과 오른팔의 가죽 토시
    a, b = V(J['farmL'][0]), V(J['farmL'][1])
    d = (b - a).normalized()
    u = d.orthogonal().normalized()
    with B.rigid('farmL'):
        links([a.lerp(b, 0.22 + 0.62 * i / 26) + Matrix.Rotation(i / 26 * W2 * 3.2, 3, d) @ u * (0.082 - 0.02 * i / 26) for i in range(27)], 0.0205, 0.0072, steel)
    a, b = V(J['farmR'][0]), V(J['farmR'][1])
    B.col = mul(P['apron'], 0.95)
    B.cone('farmR', a.lerp(b, 0.34), a.lerp(b, 0.92), 0.083, 0.064, k=0.01)
    for k, rr in ((0.36, 0.085), (0.62, 0.077), (0.9, 0.068)):
        B.cone('farmR', a.lerp(b, k - 0.03), a.lerp(b, k + 0.03), rr, rr, k=0.008, col=mul(P['apron'], 0.3))
    stain(B.build('bracer', cell=0.0098, mat=hide, ao=(0.02, 0.8), ridge=(0.02, 0.6)), P['blood'], lambda p: 0.36 + 0.0 * p[:, 0], seed=2, f=16)
    with B.rigid('farmR'):
        for k, rr in ((0.38, 0.087), (0.66, 0.078), (0.9, 0.069)):
            bpy.ops.mesh.primitive_torus_add(major_radius=rr, minor_radius=0.0095, major_segments=28, minor_segments=6, location=a.lerp(b, k))
            o = bpy.context.object
            o.data.materials.append(strap)
            o.rotation_mode = 'QUATERNION'
            o.rotation_quaternion = V((0, 0, 1)).rotation_difference((b - a).normalized())
    # 자루를 기운 자국
    with B.rigid('head'):
        S = lambda uu, v, k=1.02: h(0.02 + 0.098 * k * math.cos(uu) * math.cos(v), 0.09 * k * math.sin(uu) * math.cos(v), 0.085 + 0.105 * k * math.sin(v))  # noqa: E731
        seam = [S(-1.05 + 0.08 * math.sin(i), -0.25 + i * 0.16) for i in range(9)]
        C.chain(seam, [0.0055] * 9, dark, joints=False)
        for i in range(8):
            C.limb(S(-1.23 + 0.04 * (i % 2), -0.17 + i * 0.16, 1.03), S(-0.87, -0.19 + i * 0.16, 1.03), 0.0058, 0.0058, rope, sub=0, verts=5)
    return B


BU = dict(root=(-0.03, 0, -0.03), pelvis=(6, 0, 0), belly=(6, 0, 0), chest=(16, 0, 0), neck=(4, 0, 0), head=(-30, 0, 0),
          hands={'L': (0.16, 0.34, 0.43), 'R': (0.16, -0.36, 0.54)}, elbows={'L': (-1, 0.45, 0), 'R': (-1, -0.45, 0)}, wrist={'L': (-8, 0, 0), 'R': (0, 0, 0)}, aim={'R': (0.88, -0.1, -0.2)},
          feet={'L': (0.12, 0.16, 0.057), 'R': (-0.1, -0.16, 0.057)})


def face_blade(B, M, act, t):
    """들고 있을 때는 식칼의 넓은 면이 보이게 손목을 돌리고, 내려칠 때는 날이 아래로"""
    k = 1 - min(1, t / 0.3) if act == 'a1' and t < 0.3 else max(0, (t - 0.88) / 0.12) if act == 'a1' else 1
    w, e = B.rest['handR']
    g = w + (e - w).normalized() * 0.06 * 1.6
    M['handR'] = M['handR'] @ K.around(g, K.rot('X', BLADE * k))
    return M


BLADE = 48
butcher_pose = biped(BU, [   # 내려찍기
    (0.42, dict(root=(-0.1, 0, 0.0), pelvis=(-6, -10, 0), belly=(-8, -8, 0), chest=(-4, -16, 0), head=(-4, 22, 0), hands={'L': (0.42, 0.26, 0.76), 'R': (-0.02, -0.36, 1.3)}, elbows={'L': (-0.5, 1, 0), 'R': (0.3, -1, 0.2)}, aim={'R': (-0.55, -0.1, 0.8)})),
    (0.58, dict(root=(0.0, 0, -0.02), pelvis=(6, 0, 0), belly=(4, 0, 0), chest=(8, 0, 0), head=(-20, 4, 0), hands={'L': (0.3, 0.4, 0.62), 'R': (0.36, -0.4, 1.12)}, elbows={'L': (-0.7, 1, 0), 'R': (0, -1, 0.2)}, aim={'R': (0.55, -0.08, 0.75)}, feet={'L': (0.22, 0.17, 0.057), 'R': (-0.14, -0.16, 0.057)})),
    (0.74, dict(root=(0.1, 0, -0.11), pelvis=(18, 10, 0), belly=(16, 8, 0), chest=(24, 14, 0), head=(-38, -14, 0), hands={'L': (0.04, 0.46, 0.52), 'R': (0.55, -0.16, 0.5)}, elbows={'L': (-1, 0.8, 0.2), 'R': (-0.2, -1, 0.3)}, aim={'R': (0.95, 0.02, -0.2)}, feet={'L': (0.26, 0.17, 0.057), 'R': (-0.18, -0.16, 0.057)})),
    (0.86, dict(root=(0.1, 0, -0.12), pelvis=(18, 9, 0), belly=(16, 7, 0), chest=(24, 13, 0), head=(-36, -14, 0), hands={'L': (0.04, 0.46, 0.5), 'R': (0.55, -0.16, 0.46)}, elbows={'L': (-1, 0.8, 0.2), 'R': (-0.2, -1, 0.3)}, aim={'R': (0.95, 0.02, -0.22)}, feet={'L': (0.26, 0.17, 0.057), 'R': (-0.18, -0.16, 0.057)})),
], stride=0.17, lift=0.07, width=0.15, arms=(0.12, 0.07), bob=0.022, twist=8, nod=5, fall=P_.fall_back, extra=face_blade)


# ───────────── 늑대 군주 스콜 ─────────────
def wolf(P):
    """늙은 우두머리: 산처럼 솟은 어깨, 하얗게 센 주둥이, 허옇게 먼 한쪽 눈과 흉터, 찢어진 귀, 등에 박힌 채 부러진 화살"""
    B, S, T, q = B1.dire(P)
    scar = style.material('scar', P['scar'], noise_mix=0.25)
    with B.rigid('head'):
        for a, b, r in (((0.5, -0.05, 0.835), (0.538, -0.0585, 0.793), 0.005), ((0.555, -0.0585, 0.752), (0.588, -0.052, 0.715), 0.005)):
            C.chain([T(*a), T(*b)], [r * q, r * q * 0.7], scar, joints=False)
        e = C.ball(T(0.546, -0.048, 0.767), 0.0118 * q, solid('blind', (0.42, 0.42, 0.38), rough=0.25, noise_mix=0.2), sub=1)
        e.scale = (1.25, 0.8, 0.7)
    wood, fl = solid('shaft', (0.2, 0.13, 0.07), noise_scale=30), solid('fletch', P['fletch'], noise_scale=30, rough=0.95)
    rag = solid('gore', (0.13, 0.012, 0.01), rough=0.35)
    for bn, p, d, L, whole in (('chest', (0.07, -0.085, 0.74), (-0.5, -0.5, 0.8), 0.3, True), ('chest', (-0.02, -0.06, 0.74), (-0.75, -0.2, 0.75), 0.17, False), ('pelvis', (-0.27, -0.09, 0.62), (-0.7, -0.62, 0.62), 0.27, True)):
        with B.rigid(bn):
            a, d = S(*p), V(d).normalized()
            C.limb(a - d * 0.05, a + d * L, 0.0095, 0.0085, wood, sub=0, verts=6)
            C.limb(a + d * 0.02, a + d * 0.062, 0.02, 0.0095, rag, sub=0, verts=8)
            if whole:
                u = d.orthogonal().normalized()
                for i in range(3):
                    n = Matrix.Rotation(i * W2 / 3, 3, d) @ u
                    e = a + d * L
                    NM.mesh('fletch', [e - d * 0.085, e - d * 0.065 + n * 0.032, e + d * 0.012 + n * 0.034, e], [(0, 1, 2, 3)], fl, smooth=False)
    # 옆구리를 길게 긁고 지나간 발톱 흉터
    with B.rigid('belly'):
        for i in range(3):
            x = 0.035 - i * 0.062
            C.chain([S(x + 0.02, -0.09, 0.675 - 0.01 * i), S(x - 0.01, -0.116, 0.61), S(x - 0.05, -0.119, 0.54), S(x - 0.085, -0.1, 0.475 + 0.012 * i)], [0.004, 0.0115, 0.0105, 0.002], scar, joints=False)
    # 뒷다리를 문 채 끊어진 덫
    iron = solid('trap', (0.12, 0.085, 0.066), noise_scale=18, noise_mix=0.7, dark=0.35, rough=0.5, bump=0.9)
    a, b = V(B.rest['hsR'][0]), V(B.rest['hsR'][1])
    d, c = (b - a).normalized(), a.lerp(b, 0.72)
    with B.rigid('hsR'):
        u = d.cross(V((0, 1, 0))).normalized()
        w = d.cross(u).normalized()
        for k, tilt in ((1, 0.34), (-1, -0.34)):   # 두 짝 턱
            R = Matrix.Rotation(tilt, 3, w)
            ring = [c + R @ (u * 0.092 * math.cos(t) + w * 0.075 * math.sin(t)) + d * 0.012 * k for t in [i / 18 * W2 for i in range(19)]]
            C.chain(ring, [0.0115] * 19, iron, joints=False)
            for i in range(0, 18, 2):
                C.limb(ring[i], ring[i].lerp(c, 0.42) - d * 0.03 * k, 0.0125, 0.001, iron, sub=0, verts=4)
        links([c + u * -0.09, c + V((-0.15, -0.02, -0.06)), c + V((-0.19, -0.04, -0.15)), c + V((-0.27, -0.06, -0.17))], 0.021, 0.0072, iron)
    return B


# ───────────── 썩은 마녀 모르가 ─────────────
def witch(P):
    """꼬부랑 노파: 머릿수건, 해진 누더기, 등에 끈으로 진 커다란 무쇠 독솥, 지팡이처럼 짚은 긴 국자"""
    r = K.human_rest(sh=0.155, hip=0.08, arm=1.12, torso=1.0, leg=0.9, neck=0.12, spread=0.12)
    B = K.Body(r)
    cl = P_.cloth_mat()
    skin = K.flesh_mat('skin', noise=9, mix=0.5, bump=0.8)
    nail = solid('nail', (0.12, 0.1, 0.06))
    f, sk, J = P['cloth'], P['flesh'], B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    P_.robe_top(B, f, cl, bulk=0.95, trim=P['trim'], sleeve=0.066)
    P_.skirt(B, [(bz + 0.01, 0.115, 0.135, 0), (pz - 0.06, 0.145, 0.17, 0), (0.3, 0.185, 0.215, 0.0), (0.12, 0.215, 0.245, -0.01)], f, cl, folds=7, jag=0.16, seed=13, depth=0.16, dirt=P['dirt'])
    o = P_.skirt(B, [(bz + 0.03, 0.125, 0.145, 0), (pz - 0.04, 0.165, 0.185, 0), (0.45, 0.185, 0.212, 0.0), (0.32, 0.2, 0.232, 0.0)], P['apron'], cl, folds=5, jag=0.16, seed=21, depth=0.12, legs=0.6, arc=(-1.35, 1.2), dirt=P['slime'], n=60)
    stain(o, P['slime'], lambda p: 0.5 * np.clip(1.4 - np.abs(p[:, 2] - 0.55) / 0.3, 0, 1), seed=6, f=16)   # 튄 독
    h = B1.crone(B, sk, skin, P['hair'], mul(P['eye'], 0.3), q=1.2, hl=0.12, hn=240)
    for o in [x for x in bpy.context.scene.objects if x.type == 'MESH' and x.data.materials and x.data.materials[0].name.startswith('eye')]:
        o.scale = tuple(v * 0.8 for v in o.scale)
    bpy.context.view_layer.update()
    B.rigids = [[o, b, o.matrix_world.copy()] if o.data.materials and o.data.materials[0].name.startswith('eye') else [o, b, m] for o, b, m in B.rigids]
    # 머릿수건: 이마를 덮고 턱 밑에서 묶음
    B.col = P['scarf']
    H = lambda x, y, u: V(h(x, y, u))  # noqa: E731
    B.ell('head', H(-0.005, 0, 0.125), (0.128, 0.116, 0.122), k=0.03)
    B.path('head', [H(0.055, 0.07, 0.02), H(0.082, 0.062, 0.12), H(0.08, 0.0, 0.196), H(0.082, -0.062, 0.12), H(0.055, -0.07, 0.02)], [0.02, 0.022, 0.025, 0.022, 0.02], k=0.016, col=mul(P['scarf'], 1.25))
    B.cone('head', H(-0.05, 0, 0.09), H(-0.1, 0, -0.02), 0.09, 0.055, k=0.04)
    B.cone('neck', (-0.01, 0, hz + 0.02), (0.0, 0, nz - 0.02), 0.085, 0.12, k=0.05)
    B.path('head', [H(0.05, 0.062, 0.015), H(0.075, 0.0, -0.05), H(0.05, -0.062, 0.015)], [0.017] * 3, k=0.012)
    B.path('neck', [H(0.075, 0.0, -0.05), H(0.095, 0.03, -0.115)], [0.014, 0.026], k=0.01)
    B.path('neck', [H(0.075, 0.0, -0.05), H(0.1, -0.02, -0.105)], [0.013, 0.022], k=0.01)
    B.ell('head', H(0.12, 0, 0.09), (0.095, 0.066, 0.1), k=0.012, op='-')
    B.build('scarf', cell=0.0088, mat=cl, ao=(0.022, 0.9), ridge=(0.022, 0.5), shade=P_.folds(8, 0.25, 12))
    # 독솥: 등에 끈으로 짐, 굽은 등 위에 똑바로 얹힘
    iron = solid('iron', P['iron'], noise_scale=9, noise_mix=0.6, rough=0.5, bump=0.8)
    rust = solid('rust', P['rust'], noise_scale=14, noise_mix=0.6, bump=0.9)
    goo = style.material('goo', P['slime'], rough=0.12, noise_scale=16, noise_mix=0.5, dark=0.45, bump=0.5)
    strap = solid('strap', (0.1, 0.062, 0.036), noise_scale=20)
    R = 0.2
    with B.rigid('pot'):
        c = V(J['pot'][0]) if 'pot' in J else V((-0.27, 0, nz - 0.05))
        C.ball(c, R, iron, scale=(1, 1, 0.92), sub=1, rough=0.008)
        top = c + V((0, 0, R * 0.62))
        C.limb(c + V((0, 0, R * 0.55)), top + V((0, 0, 0.05)), R * 0.83, R * 0.86, iron, sub=0, verts=28)
        for rr, z, th, m in ((R * 0.88, R * 0.62 + 0.045, 0.022, iron), (R * 1.0, 0.0, 0.011, rust)):
            bpy.ops.mesh.primitive_torus_add(major_radius=rr, minor_radius=th, major_segments=48, minor_segments=8, location=c + V((0, 0, z)))
            bpy.context.object.data.materials.append(m)
        C.limb(top + V((0, 0, 0.048)), top + V((0, 0, 0.066)), R * 0.8, R * 0.74, goo, sub=0, verts=24)
        rnd = random.Random(5)
        for i in range(9):   # 거품
            a, k = rnd.uniform(0, W2), rnd.uniform(0.1, 0.62)
            C.ball(top + V((math.cos(a) * R * k, math.sin(a) * R * k, 0.066)), rnd.uniform(0.018, 0.042), goo, scale=(1, 1, 0.75), sub=1)
        for a, L in ((-1.2, 0.2), (-0.75, 0.12), (-1.75, 0.15), (-2.5, 0.22), (0.4, 0.1), (1.7, 0.18)):   # 넘쳐흐른 독
            pts = [c + V((math.cos(a) * rr * R, math.sin(a) * rr * R, z)) for rr, z in ((0.86, R * 0.62 + 0.066), (1.0, R * 0.62 + 0.05), (0.985, R * 0.5), (1.03, R * 0.5 - L * 0.5), (1.0, R * 0.5 - L))]
            C.chain(pts, [0.02, 0.022, 0.017, 0.012, 0.016], goo)
        for y in (1, -1):    # 손잡이 고리
            bpy.ops.mesh.primitive_torus_add(major_radius=0.05, minor_radius=0.012, location=c + V((0.0, y * (R + 0.02), R * 0.32)), rotation=(0, math.pi / 2, 0))
            bpy.context.object.data.materials.append(rust)
        for a in (0.6, 2.7, 4.6):
            C.limb(c + V((math.cos(a) * 0.11, math.sin(a) * 0.11, -R * 0.78)), c + V((math.cos(a) * 0.15, math.sin(a) * 0.15, -R * 1.12)), 0.026, 0.017, iron, sub=0, verts=8)
    with B.rigid('chest'):
        for y in (1, -1):    # 어깨끈
            C.chain([(-0.12, 0.1 * y, nz - 0.0), (-0.01, 0.105 * y, nz + 0.035), (0.09, 0.09 * y, nz - 0.05), (0.115, 0.07 * y, cz + 0.08), (0.05, 0.12 * y, cz - 0.03)], [0.0155] * 5, strap, joints=False)
    # 긴 국자
    K.hand(B, 'L', sk, skin, nail, size=1.2, claw=0.06, curl=0.5)
    g = K.fist(B, 'R', sk, skin, size=1.1)
    wood = solid('wood', P['wood'], noise_scale=16, bump=1.0)
    with B.rigid('handR'):
        e = P_.staff(wood, g, up=0.4, down=0.62, r=0.0185)
        C.ball(e + V((0.085, 0, 0.0)), 0.088, wood, scale=(0.8, 1, 1), sub=1)
        C.limb(e + V((0.09, 0, 0)), e + V((0.158, 0, 0)), 0.088, 0.096, wood, sub=0, verts=16)
        C.limb(e + V((0.156, 0, 0)), e + V((0.163, 0, 0)), 0.078, 0.072, goo, sub=0, verts=14)
        for y, z, L in ((0.09, 0.02, 0.1), (-0.075, -0.05, 0.14), (-0.02, -0.092, 0.09)):
            C.limb(e + V((0.16, y, z)), e + V((0.16 - L, y * 1.06, z * 1.06)), 0.017, 0.008, goo, sub=0, verts=6)
    # 해진 숄, 허리에 찬 약병과 말린 약초
    with B.rigid('chest'):
        shawl = solid('shawl', P['shawl'], noise_scale=9, noise_mix=0.6, rough=0.95, bump=0.7)
        NM.rags([(nz + 0.035, 0.085, 0.09, 0.0), (nz - 0.02, 0.132, 0.172, 0.0), (nz - 0.12, 0.17, 0.238, 0.0), (nz - 0.19, 0.186, 0.265, 0.0)], shawl, folds=9, depth=0.07, jag=0.1, seed=17)
    glass, cork, twig = solid('glass', (0.2, 0.24, 0.17), rough=0.12), solid('cork', (0.24, 0.15, 0.08), noise_scale=30), solid('twig', (0.17, 0.12, 0.06), noise_scale=30, rough=0.95)
    leaf, red = solid('herb', (0.13, 0.14, 0.05), noise_scale=30, rough=0.95), style.material('redgoo', (0.2, 0.028, 0.02), rough=0.12)
    belt = lambda a, dz=0.0: V((0.148 * math.cos(a), 0.172 * math.sin(a), bz + 0.015 + dz))  # noqa: E731
    with B.rigid('pelvis'):
        C.chain([belt(i / 20 * W2) for i in range(21)], [0.0165] * 21, strap, joints=False)
        for a, L, rr, m in ((0.02, 0.18, 0.038, red), (-0.34, 0.15, 0.042, goo), (-1.2, 0.17, 0.036, goo)):
            p = belt(a, -0.05) + V((0.028 * math.cos(a), 0.028 * math.sin(a), 0))
            C.limb(belt(a), p, 0.005, 0.005, strap, sub=0, verts=5)
            vial(p, L, rr, m, glass, cork)
        for a in (-0.8, 0.42):
            p = belt(a) + V((0.03 * math.cos(a), 0.03 * math.sin(a), -0.03))
            C.limb(p + V((0, 0, 0.02)), p - V((0, 0, 0.02)), 0.017, 0.019, strap, sub=0, verts=8)
            for i in range(9):
                t = i / 9 * W2
                d = V((math.cos(t) * 0.05, math.sin(t) * 0.05, -0.15 - 0.03 * (i % 3)))
                C.limb(p, p + d, 0.0055, 0.003, twig, sub=0, verts=4)
                C.ball(p + d * (0.75 + 0.12 * (i % 3)), 0.02, leaf, scale=(0.7, 0.7, 1.5), sub=0)
    return B


def pot_rest(fn):
    """솥은 등에 매달려 있지만 덜 기운다 (쏟아지지 않게)"""
    def make(P):
        old = K.human_rest

        def rest(**kw):
            r = old(**kw)
            z = r['neck'][0][2] if isinstance(r['neck'][0], tuple) else r['neck'][0].z
            r['pot'] = ((-0.3, 0, z - 0.2), (-0.3, 0, z - 0.05))
            return r
        K.human_rest = rest
        try:
            return fn(P)
        finally:
            K.human_rest = old
    return make


def carry(B, M, act, t):
    c = B.rest['pot'][0]
    at = M['chest'] @ c
    R = M['chest'].to_quaternion()
    k = 0.42
    if act == 'death':   # 솥은 등에서 벗겨져 옆에 똑바로 떨어진다 (독이 쏟아지지 않게)
        q = min(1, t / 0.8)
        k = 0.42 * (1 - q)
        at = at.lerp(V((-0.42, 0.36, 0.235)), q * q * (3 - 2 * q))
    q = Quaternion((1, 0, 0, 0)).slerp(R, k)
    M['pot'] = Matrix.Translation(at) @ q.to_matrix().to_4x4() @ Matrix.Translation(-c)
    return M


WI = dict(root=(-0.02, 0, -0.05), pelvis=(14, 0, 0), belly=(20, 0, 0), chest=(22, 0, 0), neck=(10, 0, 0), head=(-46, 0, 0),
          hands={'L': (0.33, 0.13, 0.72), 'R': (0.4, -0.27, 0.64)}, elbows={'L': (-0.4, 0.5, -1), 'R': (-0.8, -0.35, -0.7)}, wrist={'L': (-50, 0, 0), 'R': (0, 0, 0)}, aim={'R': (0.05, -0.16, 1)},
          feet={'L': (0.1, 0.09, 0.063), 'R': (-0.08, -0.09, 0.063)})
witch_pose = biped(WI, [   # 솥에서 퍼서 끼얹기
    (0.42, dict(root=(-0.06, 0, -0.03), pelvis=(6, -12, 0), belly=(10, -8, 0), chest=(12, -22, 0), head=(-26, 34, 0), hands={'L': (0.34, 0.3, 0.74), 'R': (-0.02, -0.36, 1.2)}, elbows={'L': (-0.5, 1, -0.2), 'R': (0.2, -1, 0)}, aim={'R': (-0.8, 0.5, -0.12)})),
    (0.6, dict(root=(0.0, 0, -0.03), pelvis=(10, 0, 0), belly=(14, 0, 0), chest=(14, 0, 0), head=(-34, 6, 0), hands={'L': (0.3, 0.34, 0.7), 'R': (0.34, -0.4, 1.12)}, aim={'R': (0.3, -0.3, 1)})),
    (0.76, dict(root=(0.06, 0, -0.06), pelvis=(16, 12, 0), belly=(20, 6, 0), chest=(22, 18, 0), head=(-46, -20, 0), hands={'L': (0.1, 0.36, 0.62), 'R': (0.62, -0.1, 0.84)}, elbows={'L': (-0.8, 1, 0), 'R': (-0.2, -1, 0)}, aim={'R': (0.95, 0.12, 0.22)}, feet={'L': (0.2, 0.1, 0.063), 'R': (-0.12, -0.09, 0.063)})),
    (0.88, dict(root=(0.06, 0, -0.06), pelvis=(16, 10, 0), belly=(20, 5, 0), chest=(22, 16, 0), head=(-46, -18, 0), hands={'L': (0.1, 0.36, 0.6), 'R': (0.6, -0.08, 0.76)}, elbows={'L': (-0.8, 1, 0), 'R': (-0.2, -1, 0)}, aim={'R': (0.95, 0.14, 0.05)}, feet={'L': (0.2, 0.1, 0.063), 'R': (-0.12, -0.09, 0.063)})),
], stride=0.12, lift=0.05, width=0.09, arms=(0.06, 0.08), bob=0.012, twist=5, nod=4, fall=P_.fall_front, extra=carry)

MOBS = {
    'butcher_sub': D(make=butcher, pose=butcher_pose, tall=136, frame=(300, 280, 80), anims=ANIMS,
                     pal=D(flesh=(0.33, 0.235, 0.175), pants=(0.06, 0.052, 0.047), boots=(0.05, 0.034, 0.022), apron=(0.17, 0.098, 0.055), blood=(0.105, 0.008, 0.006), sack=(0.25, 0.19, 0.115), rope=(0.2, 0.14, 0.075),
                           steel=(0.1, 0.092, 0.086), edge=(0.34, 0.33, 0.31), eye=A1.E_RED)),
    'wolf_sub': D(make=wolf, pose=B1.howl_pose, tall=88, face=math.radians(14), frame=(280, 220, 70), anims=ANIMS,
                  pal=D(kind='old', fur=(0.17, 0.16, 0.155), back=(0.05, 0.046, 0.048), belly=(0.3, 0.285, 0.26), bone=(0.5, 0.42, 0.28), scar=(0.36, 0.2, 0.16), fletch=(0.36, 0.09, 0.06), eye=A1.E_YEL)),
    'witch_sub': D(make=pot_rest(witch), pose=witch_pose, tall=112, frame=(280, 250, 80), anims=ANIMS,
                   pal=D(cloth=(0.085, 0.08, 0.06), trim=(0.06, 0.052, 0.04), apron=(0.3, 0.25, 0.165), dirt=(0.032, 0.03, 0.02), slime=(0.062, 0.095, 0.022), flesh=(0.33, 0.33, 0.2), hair=(0.3, 0.3, 0.27), scarf=(0.17, 0.065, 0.045), shawl=(0.25, 0.135, 0.085),
                         iron=(0.05, 0.05, 0.052), rust=(0.17, 0.08, 0.04), wood=(0.15, 0.1, 0.06), eye=A1.E_YEL)),
}
