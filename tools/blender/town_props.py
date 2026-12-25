# 마을 물건: 명예의 단상, 균열 문, 마을마다 다른 집·도구 (유저: 마을마다 너무 다 똑같이 생김).
# 게임 크기의 2배로 저장 (NPC 처럼) → 게임에서 절반으로 놓아 또렷하게.
#
# blender --background --factory-startup --python tools/blender/town_props.py -- <출력폴더> [low] [이름...]
#   low = 빠른 확인용 (1배, 거칠게). 끝나면 <출력폴더>/_sheet.png 에 모아 보기 (low 일 때만)

import math
import os
import random
import sys

import bpy
import bmesh
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import style  # noqa: E402
from props_all import M, blob, cube, cyl, displace, emission, give, smooth, tusk  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'public/art/town')  # Blender 는 짧은 위치를 C:/ 부터로 읽음
LOW = 'low' in argv[1:]
ONLY = [a for a in argv[1:] if a != 'low']
os.makedirs(OUT, exist_ok=True)

FACE = math.radians(45)  # 앞(-Y)을 화면 쪽으로


# ───────────── 재질·도우미 ─────────────
def wood(tone=1.0, warm=0.0):
    return M('tw', ((0.2 + warm * 0.05) * tone, 0.135 * tone, 0.08 * tone), noise_scale=14, noise_mix=0.65, dark=0.35, bump=0.7)


def stone(tone=1.0, tint=(1, 1, 1)):
    return M('ts', (0.2 * tone * tint[0], 0.19 * tone * tint[1], 0.185 * tone * tint[2]), noise_scale=7, noise_mix=0.65, dark=0.35, bump=0.9)


def iron():
    return M('ti', (0.13, 0.13, 0.145), noise_scale=14, noise_mix=0.5, dark=0.45, bump=0.4, rough=0.45)


def cloth(c):
    return M('tc', c, noise_scale=5, noise_mix=0.65, dark=0.42, bump=0.35)


def metal(c, rough=0.32):
    m = M('tm', c, noise_scale=10, noise_mix=0.45, dark=0.4, bump=0.25, rough=rough)
    m.node_tree.nodes['Principled BSDF'].inputs['Metallic'].default_value = 0.55
    return m


def beam(a, b, r, mat, verts=8, r2=None):
    """두 점을 잇는 막대"""
    a, b = Vector(a), Vector(b)
    d = b - a
    o = cyl((a + b) / 2, r, d.length, verts=verts, r2=r if r2 is None else r2)
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    return give(o, mat)


def mesh(name, verts, faces, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return give(o, mat)


def sheet_cloth(fn, nu, nv, mat, thick=0.02, holes=None):
    """fn(u, v) → 위치. 천 한 장 (구멍: holes(u, v) 가 참이면 뚫림)"""
    verts = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]
    faces = []
    for j in range(nv):
        for i in range(nu):
            if holes and holes((i + 0.5) / nu, (j + 0.5) / nv):
                continue
            a = j * (nu + 1) + i
            faces.append((a, a + 1, a + nu + 2, a + nu + 1))
    o = mesh('Cloth', verts, faces, mat)
    s = o.modifiers.new('Sol', 'SOLIDIFY')
    s.thickness = thick
    smooth(o)
    return o


def turn(made, ang, at=(0, 0, 0)):
    """새로 만든 것들을 통째로 돌리고 옮김"""
    root = bpy.data.objects.new('Root', None)
    bpy.context.collection.objects.link(root)
    for o in made:
        if o.parent is None:
            o.parent = root
    root.rotation_euler = (0, 0, ang)
    root.location = at
    bpy.context.view_layer.update()


class Group:
    """with Group(각도): 안에서 만든 것을 한꺼번에 돌림"""
    def __init__(self, ang=0.0, at=(0, 0, 0)):
        self.ang, self.at = ang, at

    def __enter__(self):
        self.before = set(bpy.context.scene.objects)

    def __exit__(self, *_):
        turn([o for o in bpy.context.scene.objects if o not in self.before], self.ang, self.at)


def light(at, color, energy, size=0.3):
    bpy.ops.object.light_add(type='POINT', location=at)
    l = bpy.context.object
    l.data.color = color
    l.data.energy = energy
    l.data.shadow_soft_size = size


def flame(at, s=1.0, col=None):
    """불자리의 달아오른 숯. 불길은 그리지 않는다 — 게임에서 움직이는 불을 올림 (src/data/townArt.ts 의 fire). 멈춘 고깔 불꽃은 가짜 같았음 (유저)"""
    rnd = random.Random(int(at[0] * 97 + at[1] * 61 + at[2] * 13 + s * 7))
    for k in range(4):
        a = k / 4 * math.tau + rnd.uniform(-0.4, 0.4)
        r = 0.075 * s * rnd.uniform(0.4, 1)
        o = blob((at[0] + math.cos(a) * r, at[1] + math.sin(a) * r, at[2] + 0.02), rnd.uniform(0.035, 0.055) * min(1.3, s), scale=(1.2, 1, 0.75), sub=2, rough=0.03, seed=140 + k)
        give(o, emission('tco', (1.0, rnd.uniform(0.1, 0.24), 0.02), rnd.uniform(0.3, 1.1)))
        o.visible_shadow = False


def sack(at, s=1.0, seed=0):
    o = blob((at[0], at[1], at[2] + 0.17 * s), 0.2 * s, scale=(1, 0.9, 1.0), sub=3, rough=0.05, seed=seed)
    smooth(o)
    m = cloth((0.33, 0.26, 0.17))
    give(o, m)
    give(cyl((at[0], at[1], at[2] + 0.39 * s), 0.05 * s, 0.1 * s, r2=0.09 * s, verts=8), m)


def barrel(at, s=1.0, tone=1.0):
    x, y, z = at
    prof = [(0.17, 0), (0.205, 0.14), (0.215, 0.26), (0.205, 0.38), (0.17, 0.52)]
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        give(cyl((x, y, z + (z0 + z1) / 2 * s), r0 * s, (z1 - z0) * s, r2=r1 * s, verts=18), wood(1.1 * tone))
    for zz, r in ((0.09, 0.2), (0.43, 0.2)):
        give(cyl((x, y, z + zz * s), r * s, 0.045 * s, verts=18), iron())
    give(cyl((x, y, z + 0.52 * s), 0.15 * s, 0.01, verts=18), wood(0.6))


# ───────────── 명예의 단상 ─────────────
TRIM = [(0.95, 0.6, 0.14), (0.62, 0.68, 0.78), (0.62, 0.27, 0.1)]


def podium(i):
    """어두운 팔각 돌 단. 테두리와 앞 숫자판만 금·은·동"""
    H = [1.08, 0.84, 0.68][i]
    R = [0.82, 0.76, 0.76][i]
    trim = metal(TRIM[i], 0.28)
    dark = stone(0.62, (1, 0.97, 1.02))
    with Group(FACE):
        rot = (0, 0, math.pi / 8)
        for r, z, h, m in ((R + 0.2, 0.06, 0.12, stone(0.85)), (R + 0.08, 0.17, 0.1, stone(0.7)), (R - 0.06, 0.22 + (H - 0.34) / 2, H - 0.34, dark), (R + 0.06, H - 0.06, 0.12, stone(0.8))):
            o = cyl((0, 0, z), r, h, rot=rot, verts=8)
            b = o.modifiers.new('B', 'BEVEL')
            b.width = 0.02
            b.segments = 2
            give(o, m)
        # 금·은·동 테두리: 윗단 가장자리 + 아랫단
        for r, z in ((R + 0.085, H - 0.015), (R + 0.025, 0.235)):
            o = cyl((0, 0, z), r, 0.045, rot=rot, verts=8)
            give(o, trim)
        give(cyl((0, 0, H + 0.008), R - 0.02, 0.02, rot=rot, verts=8), stone(0.55))
        # 앞 숫자판
        ap = (R - 0.06) * math.cos(math.pi / 8)
        zc = 0.2 + (H - 0.34) / 2 + 0.02
        s = [1.15, 1.05, 0.98][i]
        pl = cyl((0, -ap - 0.1, zc), 0.23 * s, 0.06, rot=(math.pi / 2, 0, 0), verts=24)
        give(pl, trim)
        give(cyl((0, -ap - 0.125, zc), 0.19 * s, 0.05, rot=(math.pi / 2, 0, 0), verts=24), stone(0.35))
        bpy.ops.object.text_add(location=(0, -ap - 0.155, zc), rotation=(math.pi / 2, 0, 0))
        t = bpy.context.object
        t.data.body = str(i + 1)
        t.data.align_x = 'CENTER'
        t.data.align_y = 'CENTER'
        t.data.size = 0.4 * s
        t.data.extrude = 0.02
        t.data.offset = 0.012
        give(t, emission('num', TRIM[i], 1.5))
        # 모서리 못
        for k in range(8):
            a = k * math.pi / 4 + math.pi / 8
            give(blob((math.cos(a) * (R + 0.02), math.sin(a) * (R + 0.02), H - 0.075), 0.035, sub=1, rough=0), trim)


def plaza():
    """단상 아래 둥근 돌바닥 (금 간 판돌)"""
    rnd = random.Random(9)
    for ring, (r0, r1, n) in enumerate([(0.05, 1.0, 5), (1.05, 2.0, 11), (2.05, 2.95, 17)]):
        for k in range(n):
            if ring == 2 and rnd.random() < 0.16:
                continue
            a0 = (k + 0.03 + ring * 0.3) / n * math.tau
            a1 = (k + 0.97 + ring * 0.3) / n * math.tau
            pts = [(math.cos(a0 + (a1 - a0) * t / 5) * r, math.sin(a0 + (a1 - a0) * t / 5) * r) for r in (r0, r1) for t in range(6)]
            z = 0.03 + rnd.uniform(-0.012, 0.014)
            v = [(x, y, z) for x, y in pts]
            f = [(t, t + 1, t + 7, t + 6)[::-1] for t in range(5)]
            o = mesh('Slab', v, f, stone(rnd.uniform(0.55, 0.85)))
            s = o.modifiers.new('S', 'SOLIDIFY')
            s.thickness = 0.06
            b = o.modifiers.new('B', 'BEVEL')
            b.width = 0.02


def brazier():
    """단상 옆 화로"""
    m = iron()
    for k in range(3):
        a = k / 3 * math.tau + 0.5
        beam((math.cos(a) * 0.26, math.sin(a) * 0.26, 0), (math.cos(a) * 0.1, math.sin(a) * 0.1, 0.8), 0.03, m)
    give(cyl((0, 0, 0.4), 0.15, 0.03, verts=12), m)
    give(cyl((0, 0, 0.9), 0.13, 0.24, r2=0.3, verts=14), m)
    for k in range(8):
        a = k / 8 * math.tau
        give(cyl((math.cos(a) * 0.3, math.sin(a) * 0.3, 1.08), 0.03, 0.16, r2=0.003, verts=6), m)
    give(cyl((0, 0, 1.01), 0.25, 0.04, verts=14), emission('coal', (1.0, 0.13, 0.02), 0.6))
    flame((0, 0, 1.0), 1.25)
    light((0, 0, 1.35), (1.0, 0.45, 0.15), 14)


# ───────────── 균열 문 ─────────────
def vortex(name):
    """깊이 빨려 드는 보랏빛 소용돌이: 가운데로 갈수록 더 감긴 연기 무늬"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    N, L = nt.nodes, nt.links
    for n in list(N):
        if n.type != 'OUTPUT_MATERIAL':
            N.remove(n)
    co = N.new('ShaderNodeTexCoord')
    ln = N.new('ShaderNodeVectorMath')
    ln.operation = 'LENGTH'
    L.new(co.outputs['Object'], ln.inputs[0])

    def math_(op, a, b):
        n = N.new('ShaderNodeMath')
        n.operation = op
        for i, x in enumerate((a, b)):
            if isinstance(x, (int, float)):
                n.inputs[i].default_value = x
            else:
                L.new(x, n.inputs[i])
        return n.outputs[0]
    r = ln.outputs['Value']
    ang = math_('DIVIDE', 2.6, math_('ADD', r, 0.35))
    vr = N.new('ShaderNodeVectorRotate')
    vr.rotation_type = 'Y_AXIS'
    L.new(co.outputs['Object'], vr.inputs['Vector'])
    L.new(ang, vr.inputs['Angle'])
    st = N.new('ShaderNodeVectorMath')  # 한쪽으로 늘여 결이 보이게
    st.operation = 'MULTIPLY'
    st.inputs[1].default_value = (3.4, 1, 0.9)
    L.new(vr.outputs[0], st.inputs[0])
    tex = N.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = 1.5
    tex.inputs['Detail'].default_value = 7
    tex.inputs['Distortion'].default_value = 0.6
    L.new(st.outputs[0], tex.inputs['Vector'])
    fall = math_('SUBTRACT', 0.95, math_('MULTIPLY', r, 0.62))
    v = math_('MULTIPLY', math_('SUBTRACT', tex.outputs['Fac'], 0.22), math_('MULTIPLY', fall, 2.0))
    v = math_('ADD', v, math_('MULTIPLY', math_('MAXIMUM', math_('SUBTRACT', 0.3, r), 0.0), 1.6))
    ramp = N.new('ShaderNodeValToRGB')
    cr = ramp.color_ramp
    cr.elements[0].position = 0.12
    cr.elements[0].color = (0.006, 0.002, 0.02, 1)
    cr.elements[1].position = 0.95
    cr.elements[1].color = (0.95, 0.82, 1.0, 1)
    for pos, c in ((0.36, (0.09, 0.015, 0.28)), (0.6, (0.38, 0.09, 0.85)), (0.78, (0.72, 0.35, 1.0))):
        cr.elements.new(pos).color = (*c, 1)
    L.new(v, ramp.inputs['Fac'])
    em = N.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = 1.7
    L.new(ramp.outputs['Color'], em.inputs['Color'])
    L.new(em.outputs[0], N['Material Output'].inputs['Surface'])
    return m


def rift_gate():
    """균열 문: 깨진 검은 돌이 떠서 이룬 문, 안에는 보랏빛 소용돌이"""
    rnd = random.Random(21)
    blk = M('rb', (0.085, 0.078, 0.1), noise_scale=6, noise_mix=0.6, dark=0.4, bump=1.0, rough=0.6)
    blk2 = M('rb2', (0.13, 0.12, 0.145), noise_scale=6, noise_mix=0.6, dark=0.4, bump=1.0, rough=0.65)
    vein = emission('vein', (0.55, 0.16, 1.0), 5.0)
    crys = M('crys', (0.36, 0.12, 0.7), noise_scale=5, noise_mix=0.4, dark=0.4, bump=0.1, rough=0.2)
    b = crys.node_tree.nodes['Principled BSDF']
    b.inputs['Emission Color'].default_value = (0.42, 0.12, 0.95, 1)
    b.inputs['Emission Strength'].default_value = 0.9
    CZ, A, B = 1.72, 1.0, 1.42  # 문 가운데 높이, 가로·세로 반지름
    with Group(FACE):
        # 깨진 계단
        for i, (w, d) in enumerate([(3.0, 1.5), (2.5, 1.1)]):
            for k in range(4):
                x = (k - 1.5) * w / 4
                st = cube((x, rnd.uniform(-0.04, 0.04), 0.08 + i * 0.15 + rnd.uniform(-0.02, 0.01)), (w / 4 * 0.97, d, 0.16), rot=(0, 0, rnd.uniform(-0.03, 0.03)), bevel=0.03)
                displace(st, 0.03, 0.25, seed=400 + i * 10 + k)
                give(st, blk2)
        # 문틀: 크기가 들쭉날쭉한 돌덩이를 타원을 따라. 오른쪽 위는 깨져서 떠 있음
        n = 17
        for k in range(n):
            t = math.radians(-62 + 304 * k / (n - 1))
            x, z = math.cos(t) * (A + 0.2), CZ + math.sin(t) * (B + 0.2)
            loose = 3 <= k <= 6
            out = (0.16 + 0.1 * (k % 2)) if loose else 0.0
            w = rnd.uniform(0.36, 0.5) * (0.8 if loose else 1.0)
            x += math.cos(t) * out
            z += math.sin(t) * out
            o = cube((x, rnd.uniform(-0.05, 0.05), z), (w * rnd.uniform(0.95, 1.25), rnd.uniform(0.42, 0.6), 0.44), rot=(rnd.uniform(-0.1, 0.1), -t + rnd.uniform(-0.12, 0.12) + (0.35 if loose else 0), rnd.uniform(-0.1, 0.1)), bevel=0.05)
            displace(o, 0.12, 0.3, seed=420 + k)
            give(o, blk if k % 2 else blk2)
            # 바깥으로 뻗은 뾰족한 조각
            if k % 2 == 0 and not loose:
                a = Vector((math.cos(t) * (A + 0.32), 0, CZ + math.sin(t) * (B + 0.32)))
                e = Vector((math.cos(t + 0.12) * (A + 0.85), 0, CZ + math.sin(t + 0.12) * (B + 0.78)))
                if e.z > 0.5:
                    beam(a, e, 0.13, blk, verts=5, r2=0.005)
        # 돌에 흐르는 빛나는 금
        for k in range(9):
            t = math.radians(100 + k * 17)
            p = Vector((math.cos(t) * (A + 0.2), -0.3, CZ + math.sin(t) * (B + 0.2)))
            for j in range(3):
                q = p + Vector((rnd.uniform(-0.13, 0.13), 0, rnd.uniform(-0.15, 0.15)))
                beam(p, q, 0.014, vein, verts=5, r2=0.006)
                p = q
        # 떠다니는 조각
        for x, z, s in ((1.62, 3.05, 0.13), (1.85, 2.55, 0.09), (1.2, 3.5, 0.1), (1.55, 3.6, 0.06), (2.0, 3.0, 0.05), (0.75, 3.62, 0.06)):
            o = blob((x, 0, z), s, scale=(1, 0.8, 1.3), sub=1, rough=0.05, seed=int(z * 10))
            give(o, blk2)
        # 발치의 수정
        for s, x0 in ((-1, -1.32), (1, 1.34)):
            for k in range(5):
                h = rnd.uniform(0.35, 0.85) * (1.15 if k == 2 else 0.8)
                x = x0 + (k - 2) * 0.13
                y = -0.35 - rnd.uniform(0, 0.2)
                beam((x, y, 0.1), (x + (k - 2) * 0.11, y - 0.05, 0.12 + h), 0.085, crys, verts=6, r2=0.012)
        light((0, -0.9, 1.7), (0.55, 0.25, 1.0), 95, 0.6)
        light((0, -1.3, 0.6), (0.5, 0.2, 1.0), 28, 0.6)


def rift_swirl():
    """균열 문 안의 소용돌이: 카메라를 똑바로 보는 둥근 판 (게임에서 돌리면서 문 구멍 모양으로 늘임, data/townArt.ts RIFT_GATE)"""
    R = 1.4
    with Group(FACE):
        verts = [(0, 0, 0)] + [(math.cos(k / 64 * math.tau) * R, 0, math.sin(k / 64 * math.tau) * R) for k in range(64)]
        disc = mesh('Vortex', verts, [(0, 1 + k, 1 + (k + 1) % 64) for k in range(64)], vortex('vx'))
        disc.rotation_euler = (math.radians(-30), 0, 0)
        disc.location = (0, 0, 2)
        disc.visible_shadow = False


# ───────────── 1장: 잿빛 야영지 (숲) ─────────────
def gable(w, d, h, z0, over, mat_fn, rows=5, seed=0, planks=9):
    """맞배지붕: 널판을 여러 줄로 겹쳐 깐다. 용마루 = X 방향"""
    rnd = random.Random(seed)
    hd = d / 2 + over
    L = math.hypot(hd, h)
    pitch = math.atan2(h, hd)
    for s in (-1, 1):
        for r in range(rows):
            u = (r + 0.5) / rows
            for k in range(planks):
                x = -w / 2 - over + (k + 0.5) * (w + over * 2) / planks
                y = s * hd * (1 - u)
                z = z0 + h * u - over * h / hd * 0.0 + 0.03 + rnd.uniform(0, 0.02)
                p = cube((x, y, z), ((w + over * 2) / planks * 0.95, L / rows * 1.35, 0.045), rot=(s * -pitch * -1 if s < 0 else -pitch, 0, rnd.uniform(-0.03, 0.03)))
                p.rotation_euler = (pitch if s < 0 else -pitch, 0, rnd.uniform(-0.04, 0.04))
                give(p, mat_fn(rnd.uniform(0.65, 1.15)))


def hut():
    """통나무 오두막: 쌓은 통나무 벽, 널지붕, 돌 굴뚝, 불 켜진 창"""
    W, D, H = 2.3, 1.9, 1.15
    n = 7
    r = H / n / 2
    for k in range(n):
        z = r + k * r * 2
        tone = 0.85 + (k * 37 % 5) * 0.07
        for s in (-1, 1):
            beam((-W / 2 - 0.13, s * D / 2, z), (W / 2 + 0.13, s * D / 2, z), r * 1.05, wood(tone), verts=10)
            beam((s * W / 2, -D / 2 - 0.13, z + r * 0.9), (s * W / 2, D / 2 + 0.13, z + r * 0.9), r * 1.05, wood(tone * 0.92), verts=10)
    # 박공 (양 옆 세모)
    gh = 0.85
    for k in range(6):
        u = (k + 0.5) / 6
        half = (D / 2) * (1 - u)
        for s in (-1, 1):
            beam((s * W / 2, -half, H + u * gh), (s * W / 2, half, H + u * gh), 0.075, wood(0.85), verts=8)
    gable(W, D, gh + 0.12, H - 0.03, 0.2, lambda t: wood(0.72 * t), seed=3)
    beam((-W / 2 - 0.25, 0, H + gh + 0.13), (W / 2 + 0.25, 0, H + gh + 0.13), 0.06, wood(0.6))
    # 이끼
    moss = M('moss', (0.055, 0.065, 0.03), noise_scale=18, noise_mix=0.6, dark=0.4, bump=0.9)
    for x, y, s in ((-0.6, -0.55, 0.24), (0.55, -0.75, 0.18), (0.1, -0.25, 0.14)):
        z = H + (gh + 0.12) * (1 - abs(y) / (D / 2 + 0.2)) + 0.03
        o = blob((x, y, z), s, scale=(1.3, 1, 0.25), sub=3, rough=0.12, seed=int(s * 100))
        give(o, moss)
    # 문 (앞 = -Y)
    give(cube((-0.35, -D / 2 - 0.09, 0.46), (0.62, 0.05, 0.92), bevel=0.01), wood(0.62))
    for x in (-0.68, -0.02):
        give(cube((x, -D / 2 - 0.11, 0.48), (0.08, 0.09, 1.0), bevel=0.01), wood(1.15))
    give(cube((-0.35, -D / 2 - 0.11, 0.99), (0.8, 0.09, 0.09), bevel=0.01), wood(1.15))
    for z in (0.22, 0.72):
        give(cube((-0.35, -D / 2 - 0.122, z), (0.56, 0.015, 0.06)), iron())
    # 창 (옆 = +X, 앞)
    warm = emission('win', (1.0, 0.48, 0.12), 2.6)
    for rot, at in ((0, (0.62, -D / 2 - 0.085, 0.66)), (math.pi / 2, (W / 2 + 0.085, 0.05, 0.68))):
        with Group(rot, at):
            give(cube((0, 0, 0), (0.42, 0.03, 0.36)), warm)
            for a, b in (((0, -0.02, 0), (0.035, 0.03, 0.4)), ((0, -0.02, 0), (0.46, 0.03, 0.035))):
                give(cube(a, b), wood(0.6))
            for x in (-0.24, 0.24):
                give(cube((x, -0.02, 0), (0.06, 0.06, 0.46)), wood(1.1))
            for z in (-0.21, 0.21):
                give(cube((0, -0.02, z), (0.54, 0.06, 0.06)), wood(1.1))
    light((0.62, -D / 2 - 0.5, 0.6), (1.0, 0.5, 0.15), 6)
    light((W / 2 + 0.5, 0.05, 0.6), (1.0, 0.5, 0.15), 6)
    # 굴뚝
    rnd = random.Random(4)
    for k in range(8):
        o = cube((-W / 2 - 0.12 + rnd.uniform(-0.02, 0.02), 0.45, 0.14 + k * 0.29), (0.42, 0.46, 0.3), rot=(0, 0, rnd.uniform(-0.06, 0.06)), bevel=0.04)
        displace(o, 0.05, 0.2, seed=450 + k)
        give(o, stone(rnd.uniform(0.8, 1.15)))


def big_tent():
    """낡은 천막: 처진 천, 기운 자국, 벌어진 입구, 밧줄"""
    L, Wd, H = 2.2, 1.9, 1.45
    main = cloth((0.34, 0.27, 0.18))
    patch = cloth((0.23, 0.15, 0.11))
    dark = M('td', (0.02, 0.016, 0.012), noise_mix=0.1, bump=0)
    for s in (-1, 1):
        def side(u, v, s=s):
            x = -L / 2 + L * u
            sag = 0.13 * math.sin(math.pi * u) * v
            y = s * (Wd / 2) * (1 - v) ** 0.86
            z = H * v - sag - 0.09 * math.sin(math.pi * v) * (0.6 + 0.4 * math.sin(u * 19 + s))
            return (x + 0.04 * math.sin(v * 9 + u * 3), y + s * 0.05 * math.sin(u * 14), max(0.01, z))
        sheet_cloth(side, 26, 14, main)
        if s < 0:
            for u0, v0, w in ((0.22, 0.3, 0.12), (0.7, 0.55, 0.1)):
                sheet_cloth(lambda u, v: (lambda p: (p[0], p[1] - 0.03, p[2] + 0.03))(side(u0 + u * w, v0 + v * w * 1.8, s)), 5, 5, patch, 0.012)
    # 뒤쪽 막음, 앞(+X) 입구: 양옆으로 젖힌 천
    mesh('Back', [(-L / 2 + 0.03, -Wd / 2, 0), (-L / 2 + 0.03, Wd / 2, 0), (-L / 2 + 0.03, 0, H)], [(0, 1, 2)], main)
    mesh('In', [(L / 2 - 0.12, -Wd / 2, 0), (L / 2 - 0.12, Wd / 2, 0), (L / 2 - 0.12, 0, H - 0.05)], [(0, 1, 2)], dark)
    for s in (-1, 1):
        def flap(u, v, s=s):
            w = (Wd / 2) * (1 - v) ** 0.86
            k = 0.42 + 0.58 * v
            return (L / 2 + 0.03 + 0.07 * math.sin(u * 9), s * w * (1 - (1 - u) * (1 - k) - 0.0) if u < 1 else s * w, max(0.01, (H - 0.03) * v))
        def flap2(u, v, s=s):
            w = (Wd / 2) * (1 - v) ** 0.86
            inner = 0.45 * (1 - v) + 0.02
            return (L / 2 + 0.02 + 0.06 * math.sin(u * 10 + s), s * (inner * w + (w - inner * w) * u), max(0.01, (H - 0.04) * v))
        sheet_cloth(flap2, 8, 12, cloth((0.29, 0.22, 0.15)))
    pole = wood(0.9)
    for x in (-L / 2 - 0.02, L / 2 + 0.06):
        for s in (-1, 1):
            beam((x, s * Wd * 0.52, 0), (x, -s * 0.13, H + 0.2), 0.035, pole)
    beam((-L / 2 - 0.1, 0, H + 0.01), (L / 2 + 0.14, 0, H + 0.01), 0.035, pole)
    rope = cloth((0.4, 0.33, 0.22))
    for x in (-0.8, 0, 0.8):
        for s in (-1, 1):
            beam((x, s * Wd * 0.3, 0.72), (x, s * (Wd / 2 + 0.42), 0.02), 0.012, rope, verts=5)
            beam((x, s * (Wd / 2 + 0.38), 0), (x, s * (Wd / 2 + 0.47), 0.16), 0.025, pole, verts=6)


def wagon():
    """짐수레: 살 달린 바퀴 두 개, 통과 자루"""
    m = wood(1.1)
    dk = wood(0.7)
    for y in (-0.4, 0, 0.4):
        give(cube((0, y, 0.52), (1.5, 0.38, 0.06), bevel=0.01), m)
    for s in (-1, 1):
        for z in (0.66, 0.82):
            give(cube((0, s * 0.6, z), (1.5, 0.045, 0.12), bevel=0.01), m)
        for x in (-0.7, 0, 0.7):
            give(cube((x, s * 0.63, 0.7), (0.07, 0.04, 0.5)), dk)
        beam((0.7, s * 0.35, 0.5), (1.65, s * 0.26, 0.06), 0.045, dk)
        # 바퀴
        cy = s * 0.74
        bpy.ops.mesh.primitive_torus_add(major_radius=0.42, minor_radius=0.05, major_segments=30, minor_segments=8, location=(-0.12, cy, 0.45), rotation=(math.pi / 2, 0, 0))
        give(bpy.context.object, dk)
        give(cyl((-0.12, cy, 0.45), 0.09, 0.14, rot=(math.pi / 2, 0, 0)), dk)
        for k in range(4):
            a = k / 4 * math.pi + 0.3
            d = Vector((math.cos(a) * 0.42, 0, math.sin(a) * 0.42))
            beam(Vector((-0.12, cy, 0.45)) - d, Vector((-0.12, cy, 0.45)) + d, 0.024, m, verts=6)
    give(cube((-0.74, 0, 0.72), (0.045, 1.2, 0.34), bevel=0.01), m)
    barrel((-0.42, -0.2, 0.55), 1.05)
    barrel((-0.38, 0.28, 0.55), 1.0, 0.85)
    sack((0.12, 0.2, 0.55), 1.1, 5)
    sack((0.1, -0.25, 0.55), 1.0, 6)
    sack((0.45, 0.02, 0.55), 0.9, 7)


def woodpile():
    """장작더미 + 도끼 꽂힌 그루터기"""
    end = M('wend', (0.42, 0.3, 0.18), noise_scale=30, noise_mix=0.6, dark=0.5, bump=0.4)
    rnd = random.Random(2)
    for row, n in enumerate((5, 4, 3, 2)):
        for k in range(n):
            y = (k - (n - 1) / 2) * 0.24
            z = 0.12 + row * 0.205
            j = rnd.uniform(-0.05, 0.05)
            beam((-0.6 + j, y, z), (0.6 + j, y, z), 0.118, wood(rnd.uniform(0.75, 1.1)), verts=12)
            for s in (-1, 1):
                give(cyl((s * 0.602 + j, y, z), 0.1, 0.01, rot=(0, math.pi / 2, 0), verts=12), end)
    for s in (-1, 1):
        beam((s * 0.35, -0.68, 0), (s * 0.35, -0.55, 0.7), 0.035, wood(0.7))
    at = (0.55, -1.0)
    give(cyl((at[0], at[1], 0.16), 0.22, 0.32, r2=0.19, verts=14), wood(0.8))
    give(cyl((at[0], at[1], 0.325), 0.18, 0.012, verts=14), end)
    beam((at[0] - 0.02, at[1], 0.42), (at[0] - 0.42, at[1] - 0.1, 0.78), 0.025, wood(1.2))
    hd = cube((at[0] + 0.02, at[1], 0.4), (0.09, 0.05, 0.26), rot=(0, 0.75, 0.2), bevel=0.01)
    give(hd, metal((0.4, 0.41, 0.44)))


def cauldron():
    """마을 가운데 모닥불: 세 발 막대에 걸린 가마솥, 둘레에 앉는 통나무"""
    rnd = random.Random(31)
    for i in range(11):
        a = i / 11 * math.tau
        give(blob((math.cos(a) * 0.5, math.sin(a) * 0.5, 0.05), 0.1, scale=(1.2, 1, 0.8), sub=2, rough=0.04, seed=120 + i), stone(rnd.uniform(0.8, 1.2)))
    ch = M('char', (0.06, 0.04, 0.03), noise_mix=0.6, dark=0.3, bump=0.6)
    for i in range(5):
        a = i / 5 * math.pi
        beam((math.cos(a) * 0.36, math.sin(a) * 0.36, 0.04), (-math.cos(a) * 0.1, -math.sin(a) * 0.1, 0.2), 0.05, ch)
    for i in range(5):
        a = i / 5 * math.tau
        flame((math.cos(a) * 0.2, math.sin(a) * 0.2, 0.06), 0.95)
    for k in range(3):
        a = k / 3 * math.tau + 0.26
        beam((math.cos(a) * 0.62, math.sin(a) * 0.62, 0), (-math.cos(a) * 0.07, -math.sin(a) * 0.07, 1.62), 0.036, wood(0.85))
    m = M('pot', (0.075, 0.073, 0.08), noise_scale=12, noise_mix=0.4, dark=0.5, bump=0.4, rough=0.45)
    beam((0, 0, 1.45), (0, 0, 1.02), 0.012, iron(), verts=5)
    prof = [(0.12, 0.5), (0.27, 0.58), (0.31, 0.72), (0.27, 0.88), (0.3, 0.94)]
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        give(cyl((0, 0, (z0 + z1) / 2), r0, z1 - z0, r2=r1, verts=20), m)
    give(cyl((0, 0, 0.93), 0.26, 0.02, verts=20), M('stew', (0.3, 0.16, 0.05), noise_scale=14, noise_mix=0.7, dark=0.4, bump=0.8, rough=0.3))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.28, minor_radius=0.012, major_segments=24, minor_segments=6, location=(0, 0, 0.94), rotation=(math.pi / 2, 0, FACE))
    give(bpy.context.object, iron())
    for a, l in ((2.6, 0.95), (4.95, 0.85), (0.4, 0.9)):
        c = Vector((math.cos(a) * 1.25, math.sin(a) * 1.25, 0.13))
        t = Vector((-math.sin(a), math.cos(a), 0)) * l / 2
        beam(c - t, c + t, 0.135, wood(0.95), verts=12)
    light((0, 0, 0.35), (1.0, 0.42, 0.12), 26)


def weapon_rack():
    """무기 걸이: 칼·도끼·창과 기대 둔 방패 (무기상 옆)"""
    m = wood(1.0)
    st = metal((0.42, 0.44, 0.48))
    for s in (-1, 1):
        beam((s * 0.62, 0.22, 0), (s * 0.62, -0.02, 1.15), 0.045, m)
        beam((s * 0.62, -0.25, 0), (s * 0.62, 0.0, 1.0), 0.04, m)
    for z in (0.45, 1.0):
        beam((-0.72, -0.02 - (1 - z) * 0.1, z), (0.72, -0.02 - (1 - z) * 0.1, z), 0.04, m)
    for k, x in enumerate((-0.45, -0.2, 0.1, 0.42)):
        y0, y1 = -0.2, -0.08
        if k in (0, 2):  # 칼
            give(cube((x, (y0 + y1) / 2, 0.62), (0.09, 0.025, 0.85), rot=(-0.12, 0, 0), bevel=0.01), st)
            give(cube((x, y1 - 0.0, 1.06), (0.28, 0.05, 0.05), bevel=0.01), metal((0.4, 0.28, 0.12)))
            beam((x, y1, 1.08), (x, y1 + 0.03, 1.3), 0.027, wood(0.5))
        elif k == 1:  # 도끼
            beam((x, y0, 0.05), (x, y1, 1.35), 0.026, wood(1.2))
            for s in (-1, 1):
                b = cyl((x + s * 0.13, y1 - 0.02, 1.18), 0.17, 0.035, rot=(math.pi / 2, 0, 0), verts=18)
                b.scale = (0.75, 1, 1)
                give(b, st)
        else:  # 창
            beam((x, y0, 0.02), (x, y1, 1.55), 0.022, wood(1.2))
            give(cyl((x, y1, 1.68), 0.055, 0.28, r2=0.002, verts=4), st)
    sh = cyl((0.86, -0.32, 0.36), 0.34, 0.06, rot=(math.radians(68), 0, 0.25), verts=26)
    give(sh, wood(0.8))
    bpy.ops.mesh.primitive_torus_add(major_radius=0.34, minor_radius=0.035, major_segments=26, minor_segments=6, location=(0.86, -0.34, 0.37), rotation=(math.radians(68), 0, 0.25))
    give(bpy.context.object, st)
    give(blob((0.87, -0.38, 0.39), 0.09, sub=2, rough=0), st)


def armor_stand():
    """갑옷 걸이 (방어구상 옆)"""
    m = wood(0.9)
    st = metal((0.36, 0.38, 0.42), 0.4)
    lea = M('lea', (0.22, 0.11, 0.05), noise_scale=12, noise_mix=0.5, dark=0.45, bump=0.4)
    with Group(math.radians(30)):
        for r in (0, math.pi / 2):
            give(cube((0, 0, 0.05), (0.62, 0.08, 0.08), rot=(0, 0, r + 0.4), bevel=0.01), m)
        beam((0, 0, 0.05), (0, 0, 1.25), 0.04, m)
        beam((-0.36, 0, 1.08), (0.36, 0, 1.08), 0.035, m)
        prof = [(0.2, 0.6), (0.2, 0.74), (0.27, 0.95), (0.22, 1.12), (0.1, 1.17)]
        for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
            o = cyl((0, 0, (z0 + z1) / 2), r0, z1 - z0, r2=r1, verts=20)
            o.scale = (1.15, 0.72, 1)
            smooth(o)
            give(o, st)
        for k in range(6):
            a = k / 6 * math.tau + 0.26
            give(cube((math.cos(a) * 0.2, math.sin(a) * 0.13, 0.5), (0.16, 0.035, 0.24), rot=(0, 0, a + math.pi / 2), bevel=0.01), lea)
        for s in (-1, 1):
            o = blob((s * 0.34, 0, 1.08), 0.15, scale=(1.1, 0.95, 0.8), sub=3, rough=0.0)
            smooth(o)
            give(o, st)
        o = blob((0, 0, 1.4), 0.15, scale=(0.9, 1, 1.1), sub=3, rough=0.0)
        smooth(o)
        give(o, st)
        give(cube((0, -0.145, 1.38), (0.2, 0.03, 0.03)), M('slit', (0.01, 0.01, 0.01), noise_mix=0))
        give(cube((0, 0.0, 1.55), (0.03, 0.26, 0.08), bevel=0.01), metal((0.4, 0.28, 0.12)))


def forge():
    """대장간 화덕: 돌 화덕, 이글거리는 숯, 갓과 굴뚝"""
    rnd = random.Random(8)
    for row in range(3):
        for k in range(4):
            for y, on in ((-0.42, True), (0.42, True)):
                o = cube(((k - 1.5) * 0.36 + (row % 2) * 0.05, y, 0.13 + row * 0.23), (0.35, 0.28, 0.225), rot=(0, 0, rnd.uniform(-0.05, 0.05)), bevel=0.03)
                displace(o, 0.03, 0.2, seed=500 + row * 10 + k)
                give(o, stone(rnd.uniform(0.75, 1.15)))
        for s in (-1, 1):
            for k in range(2):
                o = cube((s * 0.6, (k - 0.5) * 0.4, 0.13 + row * 0.23), (0.28, 0.4, 0.225), bevel=0.03)
                displace(o, 0.03, 0.2, seed=540 + row * 10 + k)
                give(o, stone(rnd.uniform(0.75, 1.15)))
    give(cube((0, 0, 0.62), (0.95, 0.6, 0.06)), M('ash', (0.05, 0.04, 0.04), noise_mix=0.4))
    for k in range(46):
        x, y = rnd.uniform(-0.42, 0.42), rnd.uniform(-0.25, 0.25)
        o = blob((x, y, 0.67 + rnd.uniform(0, 0.06)), rnd.uniform(0.04, 0.07), sub=1, rough=0.02, seed=k)
        hot = 1 - (abs(x) / 0.42) * 0.7
        give(o, emission('coal2', (1.0, 0.16 + 0.2 * hot, 0.03), 0.3 + 1.2 * hot) if rnd.random() < 0.72 else M('ck', (0.03, 0.025, 0.025), noise_mix=0.3))
    flame((0.05, 0, 0.68), 0.8)
    flame((-0.12, 0.08, 0.68), 0.6)
    # 갓: 뒤쪽 돌벽 + 비스듬한 쇠 갓 + 굴뚝
    for k in range(4):
        o = cube((0, 0.52, 0.85 + k * 0.24), (1.25 - k * 0.12, 0.26, 0.25), bevel=0.04)
        displace(o, 0.04, 0.2, seed=570 + k)
        give(o, stone(0.95))
    hood = cyl((0, 0.32, 1.55), 0.62, 0.5, rot=(0, 0, math.pi / 4), verts=4, r2=0.24)
    give(hood, iron())
    for k in range(3):
        o = cube((0, 0.36, 1.92 + k * 0.26), (0.36, 0.34, 0.27), rot=(0, 0, 0.05 * (k - 1)), bevel=0.03)
        give(o, stone(1.05))
    light((0, -0.15, 0.95), (1.0, 0.35, 0.08), 22)


def lantern_post():
    """굽은 나무 기둥에 매단 등 (숲 마을의 횃불 대신)"""
    m = wood(0.8)
    pts = [(0, 0, 0), (0.03, 0, 0.6), (-0.03, 0, 1.15), (0.06, 0, 1.6), (0.36, 0, 1.78), (0.52, 0, 1.7)]
    with Group(math.radians(20)):
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            beam(a, b, 0.065 - i * 0.008, m, r2=0.057 - i * 0.008)
        beam((0.0, 0, 1.2), (0.3, 0, 1.74), 0.025, m)
        beam((0.5, 0, 1.7), (0.5, 0, 1.52), 0.008, iron(), verts=5)
        give(cyl((0.5, 0, 1.47), 0.12, 0.1, r2=0.02, verts=8), iron())
        give(cyl((0.5, 0, 1.33), 0.075, 0.18, verts=8), emission('lamp', (1.0, 0.6, 0.2), 7))
        for k in range(4):
            a = k / 4 * math.tau
            beam((0.5 + math.cos(a) * 0.09, math.sin(a) * 0.09, 1.23), (0.5 + math.cos(a) * 0.09, math.sin(a) * 0.09, 1.43), 0.01, iron(), verts=5)
        give(cyl((0.5, 0, 1.22), 0.11, 0.04, verts=8), iron())
        for k in range(4):
            a = k / 4 * math.tau + 0.4
            give(blob((math.cos(a) * 0.12, math.sin(a) * 0.12, 0.05), 0.09, sub=2, rough=0.05, seed=k), stone(1.0))
        light((0.5, -0.25, 1.3), (1.0, 0.55, 0.2), 5)


def supplies():
    """통·상자·자루 무더기"""
    barrel((-0.35, 0.22, 0), 1.25)
    barrel((0.12, 0.38, 0), 1.2, 0.85)
    for at, s, r in (((0.42, -0.1, 0), 0.46, 0.2), ((0.36, -0.08, 0.46), 0.36, 0.6)):
        o = cube((at[0], at[1], at[2] + s / 2), (s, s, s), rot=(0, 0, r), bevel=0.015)
        give(o, wood(1.2))
        for z in (0.04, s - 0.04):
            give(cube((at[0], at[1], at[2] + z), (s + 0.03, s + 0.03, 0.05), rot=(0, 0, r)), wood(0.7))
    sack((-0.15, -0.28, 0), 1.2, 11)
    sack((-0.5, -0.22, 0), 1.0, 12)


def banner():
    """해진 깃발"""
    m = wood(0.8)
    red = cloth((0.3, 0.045, 0.035))
    with Group(FACE):
        beam((0, 0, 0), (0, 0, 2.5), 0.045, m)
        beam((-0.45, -0.03, 2.25), (0.45, -0.03, 2.25), 0.03, m)
        give(cyl((0, 0, 2.6), 0.06, 0.26, r2=0.003, verts=4), iron())

        def f(u, v):
            tear = 0.16 * abs(math.sin(u * 11 + 0.6)) * (1 if v == 0 else 0)
            return (-0.38 + 0.76 * u, -0.06 - 0.05 * math.sin(u * 7 + v * 3), 1.0 + tear + (1.24 - tear) * v)
        sheet_cloth(f, 20, 14, red, 0.015)
        gold = M('emb', (0.42, 0.3, 0.12), noise_mix=0.5, dark=0.5)
        for a, b in (((0, 1.25), (0, 1.95)), ((-0.17, 1.72), (0.17, 1.72)), ((-0.12, 1.42), (0, 1.25)), ((0.12, 1.42), (0, 1.25))):
            beam((a[0], -0.13, a[1]), (b[0], -0.13, b[1]), 0.026, gold, verts=6)
        for k in range(5):
            a = k / 5 * math.tau
            give(blob((math.cos(a) * 0.14, math.sin(a) * 0.14, 0.06), 0.1, sub=2, rough=0.05, seed=k), stone(1.0))


# 이름: (만들기, 가로, 세로, 발 위치) 게임 1배 크기
JOBS = {
    'podium_1': (lambda: podium(0), 124, 116, 0.72),
    'podium_2': (lambda: podium(1), 118, 104, 0.69),
    'podium_3': (lambda: podium(2), 118, 96, 0.67),
    'plaza': (plaza, 440, 226, 0.5),
    'brazier': (brazier, 50, 92, 0.86),
    'rift_gate': (rift_gate, 250, 240, 0.82),
    'rift_swirl': (rift_swirl, 160, 160, 1.05),
    'forest_hut': (hut, 260, 220, 0.69),
    'forest_tent': (big_tent, 220, 160, 0.66),
    'forest_wagon': (wagon, 170, 110, 0.66),
    'forest_woodpile': (woodpile, 130, 90, 0.62),
    'forest_cauldron': (cauldron, 160, 130, 0.68),
    'forest_lantern': (lantern_post, 80, 116, 0.88),
    'banner': (banner, 70, 140, 0.9),
    'weapon_rack': (weapon_rack, 120, 110, 0.76),
    'armor_stand': (armor_stand, 56, 96, 0.84),
    'forge': (forge, 130, 172, 0.79),
    'supplies': (supplies, 110, 84, 0.68),
}

def run(jobs):
    done = []
    for key, (build, w, h, oy) in jobs.items():
        if ONLY and key not in ONLY:
            continue
        style.reset()
        style.setup_render(2.0 if LOW else 4.0, samples=20 if LOW else 24, outline=True)
        bpy.context.scene.render.threads_mode = 'FIXED'
        bpy.context.scene.render.threads = 2  # 컴퓨터가 버벅이지 않게 (두 개까지 나눠 돌림)
        style.add_lights()
        style.add_shadow_catcher(14)
        build()
        style.add_camera(w, h, h * (1 - oy))
        style.render_to(os.path.join(OUT, f'{key}.png'), border_fade=0.08, final_scale=0.5)
        done.append(key)

    if LOW and len(done) > 1:
        # 모아 보기 (땅 색 바탕)
        import numpy as np
        ims = []
        for k in done:
            im = bpy.data.images.load(os.path.join(OUT, f'{k}.png'))
            w, h = im.size
            ims.append(np.array(im.pixels[:], dtype=np.float32).reshape(h, w, 4))
        cols, x, rows, row = 900, 0, [], []
        for p in ims:
            if x + p.shape[1] > cols:
                rows.append(row)
                row, x = [], 0
            row.append((x, p))
            x += p.shape[1] + 8
        rows.append(row)
        H = sum(max(p.shape[0] for _, p in r) + 8 for r in rows)
        sheet = np.ones((H, cols, 4), np.float32)
        sheet[..., :3] = (0.2, 0.19, 0.17)
        y = H
        for r in rows:
            mh = max(p.shape[0] for _, p in r)
            y -= mh + 8
            for x, p in r:
                a = p[..., 3:4]
                s = sheet[y:y + p.shape[0], x:x + p.shape[1], :3]
                s[:] = p[..., :3] * a + s * (1 - a)
        im = bpy.data.images.new('sheet', cols, H)
        im.pixels = sheet.ravel()
        im.filepath_raw = os.path.join(OUT, '_sheet.png')
        im.file_format = 'PNG'
        im.save()
    print('DONE', done)


if __name__ == '__main__':
    run(JOBS)
