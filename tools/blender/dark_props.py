# 분위기에 안 맞던 소품 다시 만들기 (유저: 상인 앞 갑옷, 보스 제단, 상자, 다음 장으로 가는 문이 겉돈다).
# 새 몹들처럼 어둡고 낡고 모난 느낌: 모서리만 닳아 빛나는 검은 쇠, 그을린 나무, 핏자국, 뼈.
# 게임 크기의 2배로 저장 → 게임에서 절반으로.
#
# blender --background --factory-startup --python tools/blender/dark_props.py -- <출력폴더> [low] [이름...]

import math
import os
import random
import sys

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import town_props as T  # noqa: E402
from props_all import M, blob, coals, cube, cyl, demon_skull, displace, emission, give, smooth, tusk  # noqa: E402
from town_props import FACE, Group, beam, light, mesh, sheet_cloth, vortex  # noqa: E402

V = Vector


# ───────────── 재질 ─────────────
def worn(name, base, edge, rough=0.42, metal=0.75, scale=7.0, rust=0.0, wear=0.55, bump=0.35):
    """낡은 표면: 얼룩진 바탕 + 튀어나온 모서리만 닳아 밝음 + 녹"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    b = N['Principled BSDF']
    b.inputs['Metallic'].default_value = metal

    def noise(sc, det=8):
        n = N.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = sc
        n.inputs['Detail'].default_value = det
        return n.outputs['Fac']

    def ramp(x, a, c, ca=(0, 0, 0, 1), cc=(1, 1, 1, 1)):
        r = N.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = a, c
        r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = ca, cc
        L.new(x, r.inputs['Fac'])
        return r.outputs['Color']

    def mix(f, a, c):
        n = N.new('ShaderNodeMix')
        n.data_type = 'RGBA'
        L.new(f, n.inputs['Factor'])
        for i, v in ((6, a), (7, c)):
            if isinstance(v, tuple):
                n.inputs[i].default_value = (*v, 1)
            else:
                L.new(v, n.inputs[i])
        return n.outputs[2]
    col = ramp(noise(scale), 0.3, 0.7, (*(x * 0.4 for x in base), 1), (*base, 1))
    if rust > 0:
        col = mix(ramp(noise(scale * 0.7), 0.62 - rust * 0.2, 0.72), col, (0.105, 0.04, 0.016))
    geo = N.new('ShaderNodeNewGeometry')
    e = ramp(geo.outputs['Pointiness'], 0.515, 0.6)
    mu = N.new('ShaderNodeMath')
    mu.operation = 'MULTIPLY'
    L.new(e, mu.inputs[0])
    L.new(ramp(noise(scale * 2.5), 0.35, 0.62), mu.inputs[1])
    mw = N.new('ShaderNodeMath')
    mw.operation = 'MULTIPLY'
    mw.inputs[1].default_value = wear
    L.new(mu.outputs[0], mw.inputs[0])
    L.new(mix(mw.outputs[0], col, edge), b.inputs['Base Color'])
    L.new(ramp(noise(scale * 1.6), 0.2, 0.8, (rough * 0.8,) * 3 + (1,), (min(1, rough * 1.35),) * 3 + (1,)), b.inputs['Roughness'])
    bp = N.new('ShaderNodeBump')
    bp.inputs['Strength'].default_value = bump
    bp.inputs['Distance'].default_value = 0.02
    L.new(noise(scale * 4, 10), bp.inputs['Height'])
    L.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def black_iron(rust=0.35):
    return worn('biron', (0.04, 0.04, 0.047), (0.3, 0.3, 0.33), rough=0.48, metal=0.8, rust=rust)


def steel(t=1.0):
    return worn('bsteel', (0.12 * t, 0.124 * t, 0.138 * t), (0.62, 0.62, 0.64), rough=0.34, metal=0.85, rust=0.2, wear=0.8)


def old_wood(t=1.0):
    return worn('owood', (0.105 * t, 0.066 * t, 0.042 * t), (0.26, 0.18, 0.115), rough=0.85, metal=0.0, scale=9, wear=0.5, bump=0.8)


def black_stone(t=1.0):
    return worn('bstone', (0.105 * t, 0.1 * t, 0.105 * t), (0.27, 0.255, 0.25), rough=0.85, metal=0.0, scale=5, wear=0.6, bump=1.0)


def old_bone(t=1.0):
    return worn('obone', (0.3 * t, 0.245 * t, 0.175 * t), (0.5, 0.43, 0.32), rough=0.75, metal=0.0, scale=8, wear=0.55, bump=0.6)


def tarnish():
    return worn('brass', (0.2, 0.125, 0.045), (0.62, 0.42, 0.17), rough=0.4, metal=0.85, rust=0.25, wear=0.8)


def void():
    return M('void', (0.008, 0.006, 0.007), noise_mix=0.1, bump=0.0)


def blood_mat():
    return M('gore', (0.085, 0.006, 0.006), noise_scale=8, noise_mix=0.6, dark=0.4, bump=0.2, rough=0.25)


# ───────────── 모양 ─────────────
def plate(pts, th, mat, at=(0, 0, 0), rot=(0, 0, 0), ridge=0.0, bevel=0.008):
    """XZ 평면의 판 (앞 = -Y). ridge = 가운데 줄이 앞으로 솟은 정도"""
    n = len(pts)
    cx = sum(p[0] for p in pts) / n
    cz = sum(p[1] for p in pts) / n
    vs = [(p[0], -th / 2, p[1]) for p in pts] + [(p[0], th / 2, p[1]) for p in pts] + [(cx, -th / 2 - ridge, cz), (cx, th / 2, cz)]
    fs = []
    for i in range(n):
        j = (i + 1) % n
        fs += [(i, j, 2 * n), (n + j, n + i, 2 * n + 1), (j, i, n + i, n + j)]
    o = mesh('plate', vs, fs, mat)
    o.location, o.rotation_euler = at, rot
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, 2, 'ANGLE', math.radians(40)
    return o


def shell(levels, mat, n=20, at=(0, 0, 0), keel=0.0, open_top=True):
    """높이마다 (z, 반너비, 앞 깊이, 뒤 깊이)로 쌓은 갑옷 통. keel = 앞 가운데 능선"""
    vs, fs = [], []
    for z, w, f, b in levels:
        for i in range(n):
            a = i / n * math.tau
            c, s = math.cos(a), math.sin(a)
            y = s * (b if s > 0 else f)
            if s < 0:
                y -= keel * max(0, 1 - abs(c) * 2.2)
            vs.append((c * w, y, z))
    for k in range(len(levels) - 1):
        for i in range(n):
            j = (i + 1) % n
            fs.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    if not open_top:
        fs.append(tuple((len(levels) - 1) * n + i for i in range(n)))
    o = mesh('shell', vs, fs, mat)
    o.location = at
    for q in o.data.polygons:
        q.use_smooth = True
    so = o.modifiers.new('s', 'SOLIDIFY')
    so.thickness = 0.018
    return o


def skull(at, s, bone, face=0.0, tilt=0.0, jaw=True):
    """작은 사람 해골 (앞 = -Y)"""
    before = set(bpy.context.scene.objects)
    bk = void()
    o = blob((0, 0.03, 0.12), 0.2, scale=(0.82, 1.0, 0.86), sub=3, rough=0.03, seed=3)
    smooth(o)
    give(o, bone)
    give(cube((0, -0.12, -0.02), (0.2, 0.12, 0.15), bevel=0.03), bone)
    for q in (-1, 1):
        give(blob((q * 0.075, -0.165, 0.07), 0.052, scale=(1.05, 0.6, 0.95), sub=2, rough=0), bk)
        give(blob((q * 0.12, -0.1, 0.0), 0.05, scale=(1, 1, 0.6), sub=2, rough=0), bone)
    give(cyl((0, -0.18, -0.005), 0.024, 0.05, r2=0.004, verts=4), bk)
    for k in range(5):
        give(cube((-0.06 + k * 0.03, -0.182, -0.095), (0.022, 0.02, 0.05), bevel=0.004), bone)
    if jaw:
        give(cube((0, -0.12, -0.16), (0.17, 0.11, 0.05), bevel=0.02), bone)
    bpy.context.view_layer.update()
    X = Matrix.Translation(at) @ Matrix.Rotation(face, 4, 'Z') @ Matrix.Rotation(tilt, 4, 'X') @ Matrix.Scale(s, 4)
    for q in set(bpy.context.scene.objects) - before:
        q.matrix_world = X @ q.matrix_world


def chain(a, b, sag, mat, r=0.05, th=0.014):
    a, b = V(a), V(b)
    n = max(3, int((b - a).length / (r * 1.45)))
    pts = [a.lerp(b, i / n) - V((0, 0, sag * 4 * (i / n) * (1 - i / n))) for i in range(n + 1)]
    for i in range(n):
        d = pts[i + 1] - pts[i]
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=th, major_segments=12, minor_segments=6, location=(pts[i] + pts[i + 1]) / 2)
        o = bpy.context.object
        o.scale = (1.0, 0.62, 1.0)
        o.rotation_euler = (d.to_track_quat('X', 'Z').to_matrix() @ Matrix.Rotation(math.pi / 2 * (i % 2) + 0.4, 3, 'X')).to_euler()
        give(o, mat)


def candle(at, h, r=0.045, lit=True):
    wax = M('dwax', (0.3, 0.255, 0.18), noise_mix=0.3, dark=0.6, bump=0.4)
    x, y, z = at
    o = cyl((x, y, z + h / 2), r, h, r2=r * 0.85, verts=12)
    give(o, wax)
    give(blob((x, y, z + 0.01), r * 1.7, scale=(1, 1, 0.35), sub=2, rough=0.02), wax)
    if lit:
        f = blob((x, y, z + h + 0.05), 0.026, scale=(0.8, 0.8, 2.0), sub=2, rough=0)
        give(f, emission('cf', (1.0, 0.36, 0.07), 5))
        f.visible_shadow = False


def rivets(pts, r, mat, ny=-1):
    for p in pts:
        give(blob(p, r, scale=(1, 0.6, 1), sub=1, rough=0), mat)


# ───────────── 방어구상 앞 갑옷 ─────────────
def armor_stand():
    """나무 걸이에 걸린 검은 판금: 능선 선 흉갑, 겹쳐 모난 어깨, 뿔 투구, 뒤로 늘어진 해진 망토"""
    w = old_wood(1.0)
    pl = worn('plate', (0.042, 0.042, 0.052), (0.42, 0.42, 0.46), rough=0.38, metal=0.85, rust=0.22, wear=0.75)
    tr = tarnish()
    mail = worn('mail', (0.035, 0.035, 0.04), (0.2, 0.2, 0.22), rough=0.5, metal=0.7, scale=38, wear=0.4, bump=1.0)
    bk = void()
    with Group(math.radians(38)):
        # 받침
        for r in (0.5, 0.5 + math.pi / 2):
            give(cube((0, 0, 0.05), (0.78, 0.1, 0.1), rot=(0, 0, r), bevel=0.015), w)
        beam((0, 0.03, 0.05), (0, 0.03, 1.5), 0.05, w, verts=7)
        # 망토
        red = M('cloak', (0.075, 0.012, 0.014), noise_scale=5, noise_mix=0.7, dark=0.3, bump=0.5)
        rnd = random.Random(4)
        jag = [rnd.uniform(0, 0.2) for _ in range(25)]

        def cloak(u, v):
            x = (u - 0.5) * (0.62 + 0.42 * v)
            return (x, 0.2 + 0.13 * v + 0.05 * math.sin(u * 19) * (0.3 + v), 1.3 - v * (1.12 - jag[int(u * 24)] * v))
        sheet_cloth(cloak, 24, 14, red, thick=0.015)
        # 사슬 치마 + 흉갑
        smooth(shell([(0.4, 0.29, 0.2, 0.19), (0.55, 0.26, 0.18, 0.17), (0.72, 0.2, 0.15, 0.14)], mail, at=(0, 0, 0)))
        shell([(0.68, 0.2, 0.15, 0.13), (0.78, 0.195, 0.16, 0.13), (0.92, 0.245, 0.2, 0.15), (1.06, 0.285, 0.21, 0.16), (1.18, 0.26, 0.17, 0.15), (1.26, 0.15, 0.11, 0.12)], pl, keel=0.06)
        # 배의 겹판, 목가리개
        for k in range(3):
            shell([(0.66 + k * 0.075, 0.212 - k * 0.004, 0.168, 0.14), (0.735 + k * 0.075, 0.2 - k * 0.002, 0.155, 0.13)], pl, keel=0.055)
        shell([(1.2, 0.17, 0.145, 0.14), (1.31, 0.12, 0.11, 0.11)], pl, keel=0.03)
        shell([(1.19, 0.178, 0.15, 0.145), (1.21, 0.178, 0.15, 0.145)], tr, keel=0.03)
        # 허리띠와 앞치마 판
        shell([(0.62, 0.222, 0.175, 0.15), (0.67, 0.222, 0.175, 0.15)], old_wood(0.6))
        give(cube((0, -0.215, 0.645), (0.1, 0.03, 0.085), bevel=0.012), tr)
        for s in (-1, 1):
            plate([(-0.09, 0.62), (0.1, 0.62), (0.115, 0.36), (0.0, 0.25), (-0.1, 0.38)], 0.025, pl, at=(s * 0.135, -0.2, 0), rot=(0.1, 0, s * 0.35), ridge=0.03)
        # 어깨: 겹친 모난 판 3장 + 가시
        for s in (-1, 1):
            beam((0, 0.03, 1.17), (s * 0.42, 0.03, 1.17), 0.035, w, verts=6)
            for k in range(3):
                g = 1 - k * 0.13
                o = blob((s * (0.31 + k * 0.055), 0, 1.2 - k * 0.085), 0.17 * g, scale=(1.05, 1.12, 0.72), sub=2, rough=0.0)
                o.rotation_euler = (0, s * (0.35 + k * 0.28), 0)
                give(o, pl)
            beam((s * 0.33, -0.02, 1.3), (s * 0.44, -0.03, 1.56), 0.04, pl, verts=5, r2=0.003)
            beam((s * 0.43, -0.02, 1.24), (s * 0.6, -0.03, 1.4), 0.032, pl, verts=5, r2=0.003)
        # 투구: 뾰족한 앞면, 가는 눈틈, 뿔
        hz = 1.36
        shell([(hz, 0.105, 0.13, 0.12), (hz + 0.1, 0.125, 0.16, 0.135), (hz + 0.2, 0.128, 0.15, 0.14), (hz + 0.28, 0.1, 0.1, 0.11), (hz + 0.33, 0.04, 0.045, 0.05)], pl, keel=0.05, open_top=False)
        for s in (-1, 1):
            give(cube((s * 0.055, -0.158, hz + 0.155), (0.085, 0.045, 0.02), rot=(0, s * 0.28, s * 0.5)), bk)
            for k in range(3):
                give(cube((s * 0.045, -0.175 + k * 0.004, hz + 0.09 - k * 0.028), (0.012, 0.03, 0.018), rot=(0, 0, s * 0.5)), bk)
            tusk([(s * 0.11, 0.0, hz + 0.21), (s * 0.24, 0.0, hz + 0.25), (s * 0.32, -0.02, hz + 0.4), (s * 0.27, -0.05, hz + 0.56)], 0.045, old_bone(0.55))
        plate([(-0.02, 0), (0.02, 0), (0.02, 0.36), (0, 0.42), (-0.02, 0.36)], 0.02, tr, at=(0, -0.02, hz + 0.02), rot=(0, 0, math.pi / 2))
    bpy.data.objects['Root'].scale = (0.84,) * 3  # 상인보다 크지 않게
    bpy.context.view_layer.update()


# ───────────── 무기상 옆 무기 걸이 ─────────────
def blade(at, ln, wd, mat, rot=(0, 0, 0)):
    return plate([(-wd / 2, 0), (wd / 2, 0), (wd * 0.42, ln * 0.82), (0, ln), (-wd * 0.42, ln * 0.82)], 0.022, mat, at=at, rot=rot, ridge=0.02, bevel=0.004)


def weapon_rack():
    w = old_wood(1.05)
    ir = black_iron(0.4)
    st = steel(1.0)
    dk = old_wood(0.6)
    with Group(math.radians(20)):
        for s in (-1, 1):
            beam((s * 0.66, 0.26, 0), (s * 0.66, 0.0, 1.2), 0.055, w, verts=6)
            beam((s * 0.66, -0.28, 0), (s * 0.66, 0.02, 1.12), 0.05, w, verts=6)
            give(cube((s * 0.66, 0.0, 1.1), (0.15, 0.16, 0.12), bevel=0.012), ir)
            beam((s * 0.66, 0.0, 1.15), (s * 0.7, -0.01, 1.4), 0.045, ir, verts=5, r2=0.004)
        for z, y in ((0.4, -0.2), (1.0, -0.06)):
            give(cube((0, y, z), (1.42, 0.09, 0.1), bevel=0.014), w)
            for x in (-0.5, 0.0, 0.5):
                give(cube((x, y, z), (0.06, 0.11, 0.12), bevel=0.008), ir)
        lean = -0.13
        # 대검 (칼끝이 아래)
        for x, ln, wd in ((-0.46, 0.95, 0.13), (0.05, 0.82, 0.085)):
            o = blade((x, -0.145, 1.06), ln, wd, st, rot=(math.pi + lean, 0, 0))
            give(cube((x, -0.14, 1.09), (0.34 if wd > 0.1 else 0.24, 0.05, 0.05), bevel=0.012), ir)
            for s in (-1, 1):
                beam((x + s * (0.17 if wd > 0.1 else 0.12), -0.14, 1.09), (x + s * (0.2 if wd > 0.1 else 0.14), -0.14, 1.0), 0.024, ir, verts=5, r2=0.004)
            beam((x, -0.135, 1.1), (x, -0.105, 1.36), 0.027, dk, verts=8)
            give(blob((x, -0.1, 1.39), 0.045, sub=1, rough=0), tarnish())
        # 양날 도끼
        beam((-0.2, -0.27, 0.04), (-0.2, -0.1, 1.5), 0.028, dk, verts=8)
        for s in (-1, 1):
            plate([(0.0, -0.06), (0.1, -0.09), (0.24, -0.2), (0.285, 0.0), (0.24, 0.2), (0.1, 0.09), (0.0, 0.06)] if s > 0 else [(0.0, 0.06), (-0.1, 0.09), (-0.24, 0.2), (-0.285, 0.0), (-0.24, -0.2), (-0.1, -0.09), (0.0, -0.06)], 0.035, st, at=(-0.2, -0.125, 1.3), rot=(-0.12, 0, 0), ridge=0.02, bevel=0.005)
        beam((-0.2, -0.1, 1.45), (-0.2, -0.085, 1.66), 0.035, ir, verts=4, r2=0.003)
        # 창
        beam((0.36, -0.27, 0.02), (0.36, -0.08, 1.62), 0.024, dk, verts=8)
        plate([(-0.035, 0), (0.035, 0), (0.07, 0.12), (0, 0.42), (-0.07, 0.12)], 0.02, st, at=(0.36, -0.08, 1.58), rot=(lean, 0, 0), ridge=0.02, bevel=0.004)
        # 기대 둔 방패: 아래가 뾰족, 가운데 가시
        pts = [(-0.3, 0.42), (0.0, 0.47), (0.3, 0.42), (0.29, 0.05), (0.17, -0.24), (0.0, -0.42), (-0.17, -0.24), (-0.29, 0.05)]
        R = (-0.38, 0, 0.18)
        plate([(x * 1.07, z * 1.06) for x, z in pts], 0.035, ir, at=(0.86, -0.4, 0.46), rot=R, ridge=0.06)
        plate([(x * 0.86, z * 0.86) for x, z in pts], 0.05, M('sh', (0.085, 0.014, 0.014), noise_scale=7, noise_mix=0.7, dark=0.3, bump=0.5), at=(0.86, -0.408, 0.463), rot=R, ridge=0.075)
        beam((0.86, -0.44, 0.49), (0.88, -0.72, 0.56), 0.075, st, verts=6, r2=0.004)


# ───────────── 상자 ─────────────
def coffer(opened, W=0.78, D=0.48, H=0.36, stash=False):
    """검게 그을린 널빤지 + 쇠띠 + 모서리 쇠. 앞에 해골 자물쇠"""
    w = old_wood(1.1)
    ir = black_iron(0.45)
    br = tarnish()
    bk = void()
    with Group(math.radians(24)):
        rnd = random.Random(8)
        give(cube((0, 0, H / 2), (W - 0.04, D - 0.04, H - 0.02)), bk)
        # 널빤지
        for k in range(3):
            z = (k + 0.5) * H / 3
            for y in (-D / 2, D / 2):
                give(cube((0, y + rnd.uniform(-0.006, 0.006), z), (W, 0.045, H / 3 - 0.012), rot=(0, rnd.uniform(-0.012, 0.012), 0), bevel=0.01), w)
            for x in (-W / 2, W / 2):
                give(cube((x + rnd.uniform(-0.006, 0.006), 0, z), (0.045, D, H / 3 - 0.012), bevel=0.01), w)
        for z in (0.035, H - 0.025):
            for y in (-D / 2 - 0.012, D / 2 + 0.012):
                give(cube((0, y, z), (W + 0.05, 0.045, 0.06), bevel=0.008), ir)
            for x in (-W / 2 - 0.012, W / 2 + 0.012):
                give(cube((x, 0, z), (0.045, D + 0.05, 0.06), bevel=0.008), ir)
        for sx in (-1, 1):
            for sy in (-1, 1):
                give(cube((sx * W / 2, sy * D / 2, H / 2), (0.1, 0.1, H + 0.01), bevel=0.012), ir)
                give(blob((sx * W / 2, sy * D / 2, 0.02), 0.065, sub=1, rough=0), ir)
        for x in (-0.19, 0.19):
            give(cube((x, -D / 2 - 0.018, H / 2), (0.07, 0.04, H), bevel=0.008), ir)
        rivets([(x, -D / 2 - 0.045, z) for x in (-W / 2, -0.19, 0.19, W / 2) for z in (0.06, H * 0.5, H - 0.05)], 0.016, br)
        # 뚜껑: 널빤지로 두른 반원통
        before = set(bpy.context.scene.objects)
        r = D / 2
        n = 7
        for k in range(n):
            a = math.pi * (k + 0.5) / n
            give(cube((0, -math.cos(a) * r * 0.97, H + 0.02 + math.sin(a) * r * 0.86), (W, 0.045, r * math.pi / n * 0.93), rot=(math.pi / 2 - a, 0, 0), bevel=0.01), w)
        for x in (-W / 2 + 0.01, W / 2 - 0.01):
            c = cyl((x, 0, H + 0.02), r * 0.97, 0.05, rot=(0, math.pi / 2, 0), verts=24)
            c.scale = (0.86, 1, 1)
            give(c, w)
        for x, t in ((-W / 2, 0.09), (-0.19, 0.07), (0.19, 0.07), (W / 2, 0.09)):
            for k in range(n):
                a = math.pi * (k + 0.5) / n
                give(cube((x, -math.cos(a) * (r + 0.012), H + 0.02 + math.sin(a) * (r * 0.86 + 0.018)), (t, 0.04, r * math.pi / n * 1.12), rot=(math.pi / 2 - a, 0, 0), bevel=0.006), ir)
                if k % 2 and k < n - 1:
                    give(blob((x, -math.cos(a) * (r + 0.036), H + 0.02 + math.sin(a) * (r * 0.86 + 0.045)), 0.015, sub=1, rough=0), br)
        if not stash:
            for k in range(3):  # 등줄기 가시
                x = (k - 1) * 0.29
                beam((x, 0, H + r * 0.86 + 0.02), (x, 0, H + r * 0.86 + 0.13), 0.03, ir, verts=5, r2=0.003)
        lid = set(bpy.context.scene.objects) - before
        bpy.context.view_layer.update()
        if opened:
            piv = V((0, D / 2, H))
            R = Matrix.Translation(piv) @ Matrix.Rotation(math.radians(-104), 4, 'X') @ Matrix.Translation(-piv)
            for o in lid:
                o.matrix_world = R @ o.matrix_world
            give(cube((0, 0, H - 0.02), (W - 0.08, D - 0.08, 0.02)), bk)
            gold = worn('coin', (0.36, 0.2, 0.045), (0.85, 0.56, 0.18), rough=0.3, metal=0.9, rust=0.0, wear=0.9)
            for i in range(70):
                x, y = rnd.uniform(-0.31, 0.31), rnd.uniform(-0.17, 0.17)
                z = H - 0.01 + 0.09 * max(0, 1 - (x / 0.34) ** 2 - (y / 0.22) ** 2) + rnd.uniform(0, 0.02)
                give(cyl((x, y, z), 0.036, 0.011, rot=(rnd.uniform(-0.7, 0.7), rnd.uniform(-0.7, 0.7), 0), verts=12), gold)
            give(blob((0.15, -0.06, H + 0.1), 0.05, sub=1, rough=0.0), M('gem', (0.3, 0.01, 0.02), rough=0.12, noise_mix=0.2, bump=0))
            beam((-0.24, 0.02, H + 0.02), (-0.1, -0.02, H + 0.2), 0.022, tarnish(), verts=8)
            give(cyl((-0.09, -0.022, H + 0.23), 0.035, 0.08, r2=0.06, rot=(0, 0.65, 0), verts=14), tarnish())
        # 자물쇠
        if stash:
            give(cube((0, -D / 2 - 0.04, H - 0.02), (0.17, 0.05, 0.19), bevel=0.014), ir)
            give(cube((0, -D / 2 - 0.075, H - 0.03), (0.026, 0.02, 0.07)), bk)
            for s in (-1, 1):
                chain((s * W / 2, -D / 2 - 0.05, H + 0.02), (s * 0.06, -D / 2 - 0.07, H - 0.02), 0.09, ir, r=0.034, th=0.01)
        else:
            skull((0, -D / 2 - 0.02, H - 0.03 - (0.06 if opened else 0)), 0.62, worn('sk', (0.075, 0.06, 0.045), (0.36, 0.28, 0.18), rough=0.45, metal=0.6, wear=0.8), tilt=-0.3)


# ───────────── 보스 제단 ─────────────
def altar():
    """제물 바치는 검은 돌: 부서진 둥근 단, 갈비뼈처럼 감싼 큰 뿔, 피가 흘러내린 제단, 촛불과 해골"""
    rnd = random.Random(31)
    s1, s2 = black_stone(1.0), black_stone(1.45)
    gore = blood_mat()
    bone = old_bone(0.7)
    ir = black_iron(0.5)
    ember = emission('emb', (1.0, 0.09, 0.02), 2.2)
    with Group(FACE):
        # 두 단: 조각난 돌을 둥글게
        for i, (R0, R1, z, h, n) in enumerate(((0.75, 1.5, 0, 0.17, 13), (0.0, 1.08, 0.15, 0.17, 10))):
            for k in range(n):
                a0, a1 = k / n * math.tau + 0.02, (k + 1) / n * math.tau - 0.02
                r = R1 * rnd.uniform(0.93, 1.03)
                am = (a0 + a1) / 2
                pts = [(math.cos(a0) * R0, math.sin(a0) * R0), (math.cos(a0) * r, math.sin(a0) * r), (math.cos(am) * r * 1.03, math.sin(am) * r * 1.03), (math.cos(a1) * r, math.sin(a1) * r), (math.cos(a1) * R0, math.sin(a1) * R0)]
                dz = rnd.uniform(-0.035, 0.015)
                vs = [(x, y, z + dz) for x, y in pts] + [(x, y, z + h + dz) for x, y in pts]
                m = len(pts)
                o = mesh('st', vs, [tuple(reversed(range(m))), tuple(range(m, 2 * m))] + [(j, (j + 1) % m, m + (j + 1) % m, m + j) for j in range(m)], s2 if (k + i) % 3 else s1)
                b = o.modifiers.new('b', 'BEVEL')
                b.width, b.segments = 0.025, 2
        # 제단
        for z, w, d, h in ((0.4, 1.0, 0.62, 0.18), (0.62, 0.82, 0.48, 0.3), (0.86, 1.14, 0.72, 0.17)):
            o = cube((0, 0, z), (w, d, h), bevel=0.03)
            displace(o, 0.035, 0.2, seed=int(z * 100))
            give(o, s1)
        # 피: 위에 고이고 앞으로 흘러내림
        for x, y, r in ((0.1, -0.05, 0.26), (-0.16, 0.05, 0.16), (0.3, -0.14, 0.14)):
            give(blob((x, y, 0.945), r, scale=(1.2, 0.8, 0.05), sub=3, rough=0.03, seed=int(r * 90)), gore)
        for x, ln in ((-0.2, 0.2), (-0.02, 0.42), (0.1, 0.62), (0.21, 0.34), (0.34, 0.25)):
            beam((x, -0.375, 0.945), (x + rnd.uniform(-0.03, 0.03), -0.385, 0.945 - ln), 0.026, gore, verts=7, r2=0.012)
        give(blob((0.12, -0.62, 0.325), 0.24, scale=(1.3, 0.75, 0.05), sub=3, rough=0.04, seed=6), gore)
        # 꽂힌 칼
        blade((0.13, 0.04, 1.52), 0.62, 0.075, steel(1.0), rot=(math.pi - 0.1, 0.14, 0.2))
        give(cube((0.13, 0.04, 1.53), (0.22, 0.045, 0.04), rot=(0, 0.14, 0.2), bevel=0.01), ir)
        beam((0.13, 0.04, 1.54), (0.165, 0.055, 1.74), 0.02, old_wood(0.6), verts=8)
        give(blob((0.17, 0.057, 1.76), 0.032, sub=1, rough=0), tarnish())
        # 앞면 해골과 희미한 불씨 글자
        skull((0, -0.27, 0.6), 0.8, bone, tilt=-0.35)
        for s in (-1, 1):
            for k in range(2):
                x = s * (0.24 + k * 0.11)
                beam((x, -0.255, 0.54), (x + s * 0.03, -0.255, 0.68), 0.01, ember, verts=4)
                beam((x + s * 0.03, -0.255, 0.63), (x - s * 0.02, -0.255, 0.69), 0.009, ember, verts=4)
        # 갈비뼈처럼 감싸는 뿔 (뒤가 크고 앞은 낮게)
        for s in (-1, 1):
            for x, y, h, g in ((0.95, 0.62, 2.15, 0.15), (1.2, 0.18, 1.6, 0.125), (1.24, -0.34, 0.95, 0.1)):
                tusk([(s * x, y, 0.1), (s * (x + 0.28), y + 0.05, h * 0.42), (s * (x + 0.12), y + 0.02, h * 0.8), (s * (x - 0.38), y - 0.1, h)], g, bone)
                o = blob((s * x, y, 0.2), g * 1.75, scale=(1, 1, 0.7), sub=2, rough=0.12, seed=int(h * 10))
                give(o, s1)
            chain((s * 1.1, 0.6, 1.35), (s * 0.5, 0.3, 0.92), 0.16, ir, r=0.055, th=0.015)
        # 초와 해골 더미
        for x, y, z, h in ((-0.45, 0.2, 0.94, 0.17), (-0.36, 0.26, 0.94, 0.1), (0.46, 0.22, 0.94, 0.13), (-0.74, -0.5, 0.32, 0.2), (-0.64, -0.6, 0.32, 0.11), (0.72, -0.52, 0.32, 0.15), (0.83, -0.42, 0.32, 0.23), (-1.02, -0.72, 0.17, 0.12), (1.0, -0.78, 0.17, 0.1)):
            candle((x, y, z), h)
        for x, y, z, g, f in ((-0.36, -0.86, 0.29, 0.75, 0.3), (-0.62, -0.95, 0.28, 0.62, -0.5), (0.62, -0.98, 0.28, 0.7, -0.35), (-0.36, -0.06, 1.0, 0.72, 0.35)):
            skull((x, y, z), g, bone, face=f, tilt=rnd.uniform(-0.4, 0.1), jaw=False)
        light((0, -0.9, 1.25), (1.0, 0.28, 0.08), 16, 0.4)
        light((-0.6, -0.3, 1.4), (1.0, 0.42, 0.14), 9, 0.3)


# ───────────── 다음 장으로 가는 문 ─────────────
def red_vortex():
    m = vortex('hellv')
    for n in m.node_tree.nodes:
        if n.type == 'VALTORGB':
            for e, c in zip(n.color_ramp.elements, ((0.012, 0.002, 0.002), (0.14, 0.008, 0.004), (0.46, 0.035, 0.008), (0.85, 0.17, 0.02), (1.0, 0.66, 0.3))):
                e.color = (*c, 1)
        elif n.type == 'EMISSION':
            n.inputs['Strength'].default_value = 1.35
    return m


def act_gate(opened):
    """부서진 검은 돌로 쌓은 뾰족한 아치, 양옆을 감싼 큰 뿔, 꼭대기의 뿔 해골. 열리면 안에서 핏빛 소용돌이, 닫히면 쇠창살과 사슬"""
    rnd = random.Random(12)
    s1, s2 = black_stone(0.9), black_stone(1.4)
    bone = old_bone(0.62)
    ir = black_iron(0.45)
    crack = emission('gc', (1.0, 0.13, 0.02) if opened else (0.45, 0.03, 0.01), 4.0 if opened else 0.7)
    A, R, Z0, Z1 = 0.95, 1.9, 0.32, 1.45
    TH = math.radians(60)
    LEN = (Z1 - Z0) + R * TH

    def path(s, d):
        """아치를 따라 d만큼 간 곳 (자리, 바깥쪽)"""
        if d < Z1 - Z0:
            return V((s * A, 0, Z0 + d)), V((s, 0, 0))
        a = (d - (Z1 - Z0)) / R
        return V((s * (R * math.cos(a) - (R - A)), 0, Z1 + R * math.sin(a))), V((s * math.cos(a), 0, math.sin(a)))
    with Group(FACE):
        for i, (w, d) in enumerate(((3.3, 1.7), (2.7, 1.2))):
            for k in range(4):
                o = cube(((k - 1.5) * w / 4, rnd.uniform(-0.04, 0.04), 0.085 + i * 0.16 + rnd.uniform(-0.025, 0.01)), (w / 4 * 0.97, d, 0.17), rot=(0, 0, rnd.uniform(-0.03, 0.03)), bevel=0.03)
                displace(o, 0.04, 0.25, seed=500 + i * 10 + k)
                give(o, s2)
        # 아치 돌
        n = 8
        for s in (-1, 1):
            for k in range(n):
                p, out = path(s, LEN * (k + 0.5) / n)
                w = rnd.uniform(0.42, 0.56) * (1.15 if k < 2 else 1)
                a = math.atan2(out.z, out.x)
                o = cube(p + out * (w * 0.42), (w * 1.15, rnd.uniform(0.5, 0.68) + (0.1 if k < 2 else 0), LEN / n * 1.04), rot=(rnd.uniform(-0.06, 0.06), -a + rnd.uniform(-0.07, 0.07), rnd.uniform(-0.1, 0.1)), bevel=0.04)
                displace(o, 0.09, 0.28, seed=520 + k + (s > 0) * 20)
                give(o, s1 if k % 2 else s2)
                # 바깥 가시
                if k in (2, 3, 4, 5, 6):
                    b = p + out * (w * 0.9)
                    beam(b, b + (out + V((0, 0, 0.35))).normalized() * rnd.uniform(0.42, 0.62), 0.085, ir, verts=5, r2=0.004)
                # 갈라진 틈의 불씨
                q = p + out * (w * 0.4) + V((0, -0.34, -0.12))
                for _ in range(3):
                    e = q + V((rnd.uniform(-0.12, 0.12), 0, rnd.uniform(0.03, 0.14)))
                    beam(q, e, 0.013, crack, verts=5, r2=0.006)
                    q = e
            # 양옆 큰 뿔과 갈비
            tusk([(s * 1.5, -0.1, 0.25), (s * 2.0, -0.14, 1.2), (s * 1.98, -0.16, 2.5), (s * 1.42, -0.2, 3.75)], 0.2, bone)
            tusk([(s * 1.62, -0.42, 0.2), (s * 1.95, -0.52, 0.75), (s * 1.8, -0.62, 1.4), (s * 1.42, -0.7, 1.85)], 0.12, bone)
            for y in (-0.12, -0.46):
                give(blob((s * 1.55, y, 0.26), 0.27, scale=(1, 1, 0.75), sub=2, rough=0.15, seed=int(y * -20)), s1)
        # 꼭대기 해골
        eye = emission('ge', (1.0, 0.16, 0.02) if opened else (0.5, 0.03, 0.01), 7.0 if opened else 1.0)
        demon_skull((0, -0.42, Z1 + R * math.sin(TH) + 0.02), 0.82, void(), eye, old_bone(0.45))
        for nm, t in (('dsbone', 0.62), ('dsfang', 0.72)):
            for nd in bpy.data.materials[nm].node_tree.nodes:
                if nd.type == 'VALTORGB':
                    for e in nd.color_ramp.elements:
                        e.color = (*(c * t for c in e.color[:3]), 1)
                elif nd.type == 'MIX':
                    nd.inputs[6].default_value = (*(c * t for c in nd.inputs[6].default_value[:3]), 1)
        # 문 안
        N = 14
        rim = [path(1, LEN * i / N)[0] for i in range(N + 1)] + [path(-1, LEN * i / N)[0] for i in range(N - 1, -1, -1)]
        c = V((0, 0, 1.62))
        o = mesh('hole', [V((p.x * 1.05, 0.08, p.z)) - c for p in rim], [tuple(range(len(rim)))], red_vortex() if opened else void())
        o.location = c
        if opened:
            light((0, -0.9, 1.5), (1.0, 0.16, 0.04), 80, 0.6)
            light((0, -1.3, 0.5), (1.0, 0.14, 0.03), 26, 0.6)
        else:
            for k in range(6):
                x = -0.8 + k * 0.32
                top = Z1 + math.sqrt(max(0, R * R - (abs(x) + R - A) ** 2))
                beam((x, -0.06, Z0), (x, -0.06, top + 0.1), 0.042, ir, verts=6)
                beam((x, -0.06, Z0 + 0.34), (x, -0.13, Z0 + 0.12), 0.05, ir, verts=4, r2=0.004)
            for z in (0.85, 1.5, 2.15):
                hw = A if z < Z1 else R * math.cos(math.asin((z - Z1) / R)) - (R - A)
                give(cube((0, -0.09, z), (hw * 2 + 0.1, 0.06, 0.1), bevel=0.01), ir)
            for s in (-1, 1):
                chain((s * 0.98, -0.3, 2.15), (s * -0.9, -0.3, 0.75), 0.08, ir, r=0.095, th=0.026)
            give(cube((0, -0.37, 1.46), (0.34, 0.14, 0.38), bevel=0.03), tarnish())
            skull((0, -0.45, 1.47), 0.62, old_bone(0.55))
        # 발치: 해골과 초
        for x, y, g, f in ((-0.82, -0.72, 0.8, 0.4), (-1.08, -0.86, 0.68, -0.2), (0.95, -0.78, 0.76, -0.4)):
            skull((x, y, 0.27), g, bone, face=f, tilt=rnd.uniform(-0.3, 0.1), jaw=False)


# ───────────── 마을 ↔ 들판 입구 ─────────────
def town_gate():
    """그을린 들보와 이가 빠진 검은 돌기둥, 쇠띠 두른 문짝, 뾰족하게 깎은 말뚝. 가운데가 넓게 뚫려 뒤에 선 캐릭터가 보인다.
    기둥·화로·들보 자리는 게임의 불과 이름표에 맞춰 둔 값 (data/display.ts TOWN_GATE)"""
    rnd = random.Random(33)
    s1, s2 = black_stone(1.05), black_stone(1.55)
    w1, w2 = old_wood(0.95), old_wood(0.65)
    ir = black_iron(0.45)
    bone = old_bone(0.75)
    X = 1.28
    with Group(FACE):
        for k in range(9):
            t = cube((-1.0 + (k % 5) * 0.5 + (0.25 if k > 4 else 0), -0.28 if k > 4 else 0.2, 0.015), (0.45, 0.42, 0.07), rot=(rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03), rnd.uniform(-0.2, 0.2)), bevel=0.03)
            displace(t, 0.05, 0.2, seed=600 + k)
            give(t, s2 if k % 3 else s1)
        for sd in (-1, 1):
            z = 0.0
            for k in range(5):
                w = 0.66 - k * 0.035 + rnd.uniform(-0.03, 0.03)
                b = cube((sd * X + rnd.uniform(-0.04, 0.04), rnd.uniform(-0.03, 0.03), z + 0.2), (w, w, 0.395), rot=(rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03), rnd.uniform(-0.12, 0.12)), bevel=0.035)
                displace(b, 0.08, 0.22, seed=610 + k + (sd > 0) * 10)
                give(b, s1 if k % 2 else s2)
                z += 0.4
            for k in range(4):
                o = blob((sd * X + rnd.uniform(-0.36, 0.36), -0.36 + rnd.uniform(-0.1, 0.05), 0.06), rnd.uniform(0.09, 0.16), scale=(1.2, 1, 0.7), sub=2, rough=0.14, seed=630 + k + (sd > 0) * 7)
                give(o, s1 if k % 2 else s2)
            # 쇠띠와 뿔처럼 솟은 가시
            for zz in (0.62, 1.42):
                give(cube((sd * X, 0, zz), (0.7 - zz * 0.06, 0.7 - zz * 0.06, 0.07), bevel=0.01), ir)
                for k in range(3):
                    x = sd * X + (k - 1) * 0.2
                    beam((x, -0.33 + zz * 0.02, zz), (x, -0.5 + zz * 0.02, zz + 0.06), 0.04, ir, verts=5, r2=0.003)
            give(cube((sd * X, 0, 2.06), (0.76, 0.76, 0.14), bevel=0.03), s2)
            # 화로: 가시 테두리
            give(cyl((sd * X, 0, 2.27), 0.15, 0.2, r2=0.25, verts=10), ir)
            for k in range(8):
                a = k / 8 * math.tau
                beam((sd * X + math.cos(a) * 0.24, math.sin(a) * 0.24, 2.33), (sd * X + math.cos(a) * 0.33, math.sin(a) * 0.33, 2.52), 0.03, ir, verts=5, r2=0.003)
            coals(sd * X, 0, 2.37, 0.16, 9)
            bpy.ops.object.light_add(type='POINT', location=(sd * X * 0.8, -0.7, 2.55))
            l = bpy.context.object
            l.data.color, l.data.energy, l.data.use_shadow = (1.0, 0.36, 0.1), 22, False
            # 문짝: 널빤지 + 쇠띠 + 징
            ang = sd * math.radians(-62)
            hx, hy = sd * (X - 0.3), -0.18
            dx, dy = -sd * math.cos(ang), -abs(math.sin(ang))
            rz = math.atan2(dy, dx)
            for k in range(4):
                c = 0.12 + k * 0.2
                h = 1.42 + rnd.uniform(-0.1, 0.06)
                pl = cube((hx + dx * c, hy + dy * c, h / 2 + 0.05), (0.187, 0.07, h), rot=(0, rnd.uniform(-0.02, 0.02), rz), bevel=0.014)
                displace(pl, 0.03, 0.12, seed=650 + k)
                give(pl, w1 if k % 2 else w2)
                beam((hx + dx * c, hy + dy * c, h + 0.03), (hx + dx * c, hy + dy * c, h + 0.2), 0.06, w1, verts=4, r2=0.004)
            for zz in (0.36, 1.12):
                give(cube((hx + dx * 0.42, hy + dy * 0.42, zz), (0.84, 0.11, 0.09), rot=(0, 0, rz), bevel=0.01), ir)
                for k in range(4):
                    c = 0.12 + k * 0.2
                    for q in (-1, 1):
                        give(blob((hx + dx * c - dy * 0.06 * q, hy + dy * c + dx * 0.06 * q, zz), 0.022, sub=1, rough=0), ir)
            # 말뚝 울타리: 비스듬하고 끝이 뾰족하게
            for k in range(4):
                x = sd * (X + 0.44 + k * 0.19)
                h = 1.3 - k * 0.1 + rnd.uniform(-0.1, 0.1)
                t = rnd.uniform(-0.07, 0.07)
                beam((x, 0.02, 0), (x + t, 0.0, h), 0.095, w2 if k % 2 else w1, verts=7, r2=0.085)
                beam((x + t, 0.0, h - 0.01), (x + t * 1.3, -0.02, h + 0.3), 0.086, w1, verts=7, r2=0.004)
            for zz in (0.42, 0.88):
                beam((sd * (X + 0.3), -0.1, zz), (sd * (X + 1.08), -0.08, zz - 0.06), 0.035, w2, verts=5)
            give(cube((sd * (X + 0.62), -0.12, 0.88), (0.1, 0.08, 0.12), bevel=0.01), ir)
        # 들보: 그을린 통나무 둘 + 쇠띠 + 위로 솟은 쇠가시
        b = cube((0, 0, 2.24), (3.5, 0.28, 0.25), rot=(0, 0.012, 0), bevel=0.035)
        displace(b, 0.05, 0.2, seed=680)
        give(b, w2)
        b = cube((0, 0, 2.47), (2.95, 0.2, 0.17), rot=(0, -0.014, 0), bevel=0.03)
        displace(b, 0.04, 0.2, seed=681)
        give(b, w1)
        for x in (-1.62, -0.62, 0.62, 1.62):
            give(cube((x, 0, 2.24), (0.11, 0.34, 0.31), bevel=0.01), ir)
        for k in range(7):
            x = (k - 3) * 0.4
            beam((x, 0, 2.54), (x + rnd.uniform(-0.03, 0.03), 0, 2.78 + (0.1 if k % 2 else 0)), 0.035, ir, verts=5, r2=0.003)
        # 가운데 뿔 달린 짐승 머리뼈와 사슬
        skull((0, -0.3, 2.12), 1.15, bone, tilt=-0.45, jaw=False)
        for s in (-1, 1):
            tusk([(s * 0.13, -0.26, 2.3), (s * 0.42, -0.28, 2.32), (s * 0.6, -0.32, 2.52), (s * 0.54, -0.36, 2.8)], 0.075, bone)
            chain((s * 1.02, -0.17, 2.14), (s * 0.12, -0.24, 2.0), 0.14, ir, r=0.05, th=0.014)


def waypoint():
    """땅에 박힌 낡은 돌 고리: 깨진 판석 사이로 차가운 빛이 새고, 가운데 새겨진 별 무늬가 흐리게 빛난다 (밟고 서는 바닥이라 납작하게)"""
    rnd = random.Random(9)
    s1, s2 = black_stone(1.15), black_stone(1.65)
    cold = emission('wl', (0.07, 0.24, 0.62), 1.25)
    dim = emission('wd', (0.04, 0.13, 0.36), 0.75)
    give(cyl((0, 0, 0.012), 1.12, 0.024, verts=48), M('wbase', (0.02, 0.022, 0.03), noise_scale=8, noise_mix=0.5))
    # 바깥 고리: 이 빠진 판석
    n = 14
    for k in range(n):
        a0, a1 = k / n * math.tau + 0.03, (k + 1) / n * math.tau - 0.03
        r0, r1 = 0.84, 1.17 * rnd.uniform(0.94, 1.03)
        pts = [(math.cos(a) * r, math.sin(a) * r) for r, a in ((r0, a0), (r1, a0), (r1 * 1.02, (a0 + a1) / 2), (r1, a1), (r0, a1), (r0 * 0.985, (a0 + a1) / 2))]
        h = 0.1 + rnd.uniform(-0.03, 0.02)
        m = len(pts)
        o = mesh('ws', [(x, y, 0) for x, y in pts] + [(x, y, h) for x, y in pts], [tuple(reversed(range(m))), tuple(range(m, 2 * m))] + [(j, (j + 1) % m, m + (j + 1) % m, m + j) for j in range(m)], s2 if k % 3 else s1)
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments = 0.018, 2
        o.rotation_euler = (rnd.uniform(-0.02, 0.02), rnd.uniform(-0.02, 0.02), 0)
        if k % 2 == 0:  # 새긴 글자
            a = (a0 + a1) / 2
            c = V((math.cos(a) * 1.0, math.sin(a) * 1.0, h + 0.004))
            for _ in range(3):
                d = V((rnd.uniform(-0.07, 0.07), rnd.uniform(-0.07, 0.07), 0))
                beam(c + d, c - d * 0.6 + V((rnd.uniform(-0.03, 0.03), rnd.uniform(-0.03, 0.03), 0)), 0.009, dim, verts=4)
    # 안쪽 판: 갈라진 돌 + 새는 빛
    for k in range(7):
        a0, a1 = k / 7 * math.tau + 0.2 + 0.035, (k + 1) / 7 * math.tau + 0.2 - 0.035
        pts = [(math.cos(a) * r, math.sin(a) * r) for r, a in ((0.2, a0), (0.74, a0), (0.76, (a0 + a1) / 2), (0.74, a1), (0.2, a1))]
        m = len(pts)
        o = mesh('wi', [(x, y, 0) for x, y in pts] + [(x, y, 0.06) for x, y in pts], [tuple(reversed(range(m))), tuple(range(m, 2 * m))] + [(j, (j + 1) % m, m + (j + 1) % m, m + j) for j in range(m)], s1 if k % 2 else s2)
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments = 0.014, 2
    bpy.ops.mesh.primitive_torus_add(major_radius=0.795, minor_radius=0.013, major_segments=64, minor_segments=6, location=(0, 0, 0.055))
    give(bpy.context.object, cold)
    st = [(math.cos(k / 7 * math.tau + 0.2) * 0.77, math.sin(k / 7 * math.tau + 0.2) * 0.77) for k in range(7)]
    for k in range(7):
        beam((*st[k], 0.066), (*st[(k + 3) % 7], 0.066), 0.0085, dim, verts=4)
        beam((st[k][0] * 0.24, st[k][1] * 0.24, 0.045), (*st[k], 0.045), 0.009, dim, verts=4)
    give(cyl((0, 0, 0.045), 0.17, 0.02, verts=28), dim)
    for r in (0.17, 0.1):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.009, major_segments=32, minor_segments=6, location=(0, 0, 0.058))
        give(bpy.context.object, cold)
    light((0, 0, 0.45), (0.25, 0.5, 1.0), 7, 0.3)


JOBS = {
    'armor_stand': (armor_stand, 64, 106, 0.86),
    'weapon_rack': (weapon_rack, 124, 126, 0.78),
    'chest': (lambda: coffer(False, 0.84, 0.52, 0.36, stash=True), 72, 64, 0.76),
    'treasure_closed': (lambda: coffer(False), 68, 64, 0.76),
    'treasure_open': (lambda: coffer(True), 68, 72, 0.76),
    'altar': (altar, 176, 168, 0.72),
    'gate_arch': (town_gate, 246, 176, 0.84),
    'waypoint': (waypoint, 128, 76, 0.5),
    'act_gate_open': (lambda: act_gate(True), 236, 240, 0.84),
    'act_gate_closed': (lambda: act_gate(False), 236, 240, 0.84),
}

if __name__ == '__main__':
    T.run(JOBS)
