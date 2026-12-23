# 2~5장 마을만의 물건: 늪(나루터)·사막·눈·지옥. 도우미와 찍는 방법은 town_props.py 와 같음.
#
# blender --background --factory-startup --python tools/blender/town_acts.py -- <출력폴더> [low] [이름...]

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from town_props import *  # noqa: E402,F401,F403
from props_all import snowy  # noqa: E402


def ring(at, R, r, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=26, minor_segments=7, location=at, rotation=rot)
    return give(bpy.context.object, mat)


def rocks(n, R, tone=1.0, tint=(1, 1, 1), size=0.1, seed=0):
    rnd = random.Random(seed)
    for i in range(n):
        a = i / n * math.tau
        give(blob((math.cos(a) * R, math.sin(a) * R, size * 0.5), size, scale=(1.2, 1, 0.8), sub=2, rough=0.04, seed=200 + i), stone(tone * rnd.uniform(0.8, 1.2), tint))


def skull(at, s, rot=0.0):
    b = M('sk', (0.52, 0.47, 0.37), noise_scale=10, noise_mix=0.5, dark=0.45, bump=0.4)
    dk = M('skd', (0.015, 0.012, 0.01), noise_mix=0)
    with Group(rot, at):
        smooth(give(blob((0, 0, 0), 0.13 * s, scale=(0.9, 1.05, 0.95), sub=3, rough=0.01), b))
        give(cube((0, -0.09 * s, -0.11 * s), (0.13 * s, 0.1 * s, 0.09 * s), bevel=0.01), b)
        for x in (-1, 1):
            give(blob((x * 0.05 * s, -0.115 * s, 0.0), 0.036 * s, sub=2, rough=0), dk)
        give(blob((0, -0.135 * s, -0.05 * s), 0.017 * s, sub=1, rough=0), dk)


# ───────────── 2장: 썩은 나루터 ─────────────
def rotten(t=1.0):
    return M('rw', (0.15 * t, 0.135 * t, 0.085 * t), noise_scale=12, noise_mix=0.7, dark=0.35, bump=0.9)


def murk():
    return M('water', (0.035, 0.06, 0.035), noise_scale=5, noise_mix=0.6, dark=0.45, bump=0.12, rough=0.12)


def reed():
    return M('reed', (0.26, 0.23, 0.1), noise_scale=30, noise_mix=0.7, dark=0.35, bump=1.0)


def glow_green(e=5):
    return emission('gg', (0.45, 1.0, 0.25), e)


def swamp_hut():
    """물가 위로 띄운 기둥집: 갈대 지붕, 사다리, 초록 등불"""
    rnd = random.Random(5)
    W, D, Z = 2.0, 1.7, 0.72
    for x in (-0.9, 0, 0.9):
        for y in (-0.75, 0.75):
            beam((x + rnd.uniform(-0.08, 0.08), y, 0), (x, y, Z + 0.05), 0.075, rotten(0.8))
    beam((-0.9, -0.75, 0.1), (0, -0.75, 0.65), 0.03, rotten(0.7))
    beam((0.9, 0.75, 0.1), (0.9, -0.75, 0.62), 0.03, rotten(0.7))
    for k in range(9):
        give(cube(((k - 4) * 0.27, 0, Z), (0.25, D + 0.5, 0.06), rot=(0, 0, rnd.uniform(-0.02, 0.02))), rotten(rnd.uniform(0.75, 1.2)))
    H = 0.95
    for s in (-1, 1):  # 널벽
        for k in range(9):
            h = H * rnd.uniform(0.94, 1.0)
            give(cube(((k - 4) * W / 9, s * D / 2, Z + h / 2), (W / 9 * 0.93, 0.05, h), rot=(0, rnd.uniform(-0.03, 0.03), 0)), rotten(rnd.uniform(0.75, 1.25)))
        for k in range(8):
            y = (k - 3.5) * D / 8
            h = H + (1 - abs(y) / (D / 2)) * 0.62
            give(cube((s * W / 2, y, Z + h / 2), (0.05, D / 8 * 0.93, h)), rotten(rnd.uniform(0.75, 1.25)))
    # 갈대 지붕: 처진 두 면 + 끝에 늘어진 갈대
    for s in (-1, 1):
        def f(u, v, s=s):
            return ((u - 0.5) * (W + 0.7), s * (D / 2 + 0.38) * (1 - v), Z + H - 0.16 + 0.86 * v - 0.08 * math.sin(math.pi * v) + 0.03 * math.sin(u * 23))
        sheet_cloth(f, 30, 12, reed(), 0.11)
        for k in range(34):
            x = (k / 33 - 0.5) * (W + 0.7)
            y = s * (D / 2 + 0.38)
            beam((x, y, Z + H - 0.13), (x + rnd.uniform(-0.05, 0.05), y + s * 0.03, Z + H - 0.32 - rnd.uniform(0, 0.12)), 0.024, reed(), verts=5, r2=0.004)
    beam((-W / 2 - 0.4, 0, Z + H + 0.74), (W / 2 + 0.4, 0, Z + H + 0.74), 0.07, reed())
    # 문·창·사다리
    give(cube((-0.4, -D / 2 - 0.035, Z + 0.4), (0.5, 0.03, 0.78)), M('dd', (0.02, 0.018, 0.012), noise_mix=0.2))
    sheet_cloth(lambda u, v: (-0.64 + 0.3 * u, -D / 2 - 0.07 - 0.03 * math.sin(u * 12), Z + 0.06 + 0.76 * v), 8, 6, cloth((0.16, 0.17, 0.1)))
    for rot, at in ((0, (0.5, -D / 2 - 0.04, Z + 0.55)), (math.pi / 2, (W / 2 + 0.04, 0, Z + 0.6))):
        with Group(rot, at):
            give(cube((0, 0, 0), (0.34, 0.03, 0.3)), emission('gw', (0.55, 0.9, 0.25), 1.8))
            give(cube((0, -0.02, 0), (0.03, 0.03, 0.34)), rotten(0.6))
            for z in (-0.17, 0.17):
                give(cube((0, -0.02, z), (0.44, 0.05, 0.05)), rotten(1.1))
    for s in (-1, 1):
        beam((-0.4 + s * 0.17, -D / 2 - 0.7, 0), (-0.4 + s * 0.17, -D / 2 - 0.24, Z + 0.12), 0.03, rotten(1.1))
    for k in range(4):
        q = (k + 0.7) / 4.4
        beam((-0.6, -D / 2 - 0.7 + 0.46 * q, Z * q), (-0.2, -D / 2 - 0.7 + 0.46 * q, Z * q), 0.025, rotten(1.2))
    beam((0.98, -1.05, Z), (0.98, -1.05, Z + 0.95), 0.03, rotten())
    give(blob((0.98, -1.15, Z + 0.8), 0.075, sub=2, rough=0), glow_green(6))
    light((0.98, -1.35, Z + 0.75), (0.5, 1.0, 0.3), 5)


def swamp_dock():
    """썩은 널다리: 검은 물웅덩이 위로 놓인 널판과 말뚝"""
    rnd = random.Random(7)
    pts = []
    for k in range(40):
        a = k / 40 * math.tau
        r = 1 + 0.1 * math.sin(a * 3 + 1) + 0.06 * math.sin(a * 7)
        pts.append((math.cos(a) * 1.75 * r, math.sin(a) * 1.15 * r, 0.012))
    mesh('Water', [(0, 0, 0.012)] + pts, [(0, 1 + k, 1 + (k + 1) % 40) for k in range(40)], murk())
    for k in range(13):
        if k in (4, 9):
            continue
        x = (k - 6) * 0.25
        give(cube((x, rnd.uniform(-0.04, 0.04), 0.27 + rnd.uniform(-0.015, 0.015)), (0.21, 0.95, 0.05), rot=(rnd.uniform(-0.03, 0.03), rnd.uniform(-0.04, 0.04), rnd.uniform(-0.07, 0.07)), bevel=0.01), rotten(rnd.uniform(0.8, 1.4)))
    for y in (-0.36, 0.36):
        beam((-1.65, y, 0.21), (1.65, y, 0.21), 0.04, rotten(0.7))
    for x in (-1.45, -0.1, 1.45):
        for y in (-0.52, 0.52):
            h = rnd.uniform(0.55, 0.85)
            beam((x, y, 0), (x + rnd.uniform(-0.05, 0.05), y, h), 0.06, rotten(0.9))
    rope = cloth((0.3, 0.27, 0.16))
    for y in (-0.52, 0.52):
        for a, b in ((-1.45, -0.1), (-0.1, 1.45)):
            prev = None
            for j in range(9):
                q = j / 8
                p = (a + (b - a) * q, y, 0.52 - 0.17 * math.sin(math.pi * q))
                if prev:
                    beam(prev, p, 0.014, rope, verts=5)
                prev = p
    for k in range(16):
        a = rnd.uniform(0, math.tau)
        x, y = math.cos(a) * 1.65, math.sin(a) * 1.08
        for j in range(4):
            beam((x + j * 0.03, y, 0), (x + j * 0.05 + rnd.uniform(-0.08, 0.08), y + rnd.uniform(-0.05, 0.05), rnd.uniform(0.3, 0.6)), 0.013, M('rd', (0.12, 0.16, 0.06), noise_mix=0.5), verts=4, r2=0.002)


def swamp_boat():
    """작은 나룻배: 노와 물고기 바구니"""
    L, W, H = 2.3, 0.85, 0.42

    def hull(u, v):
        x = (u - 0.5) * L
        w = W / 2 * max(0.02, 1 - abs(2 * u - 1) ** 2.6)
        a = (v - 0.5) * math.pi
        lift = 0.2 * abs(2 * u - 1) ** 2.5
        return (x, math.sin(a) * w, 0.04 + (1 - math.cos(a)) * H * 0.95 + lift)
    with Group(0.12):
        sheet_cloth(hull, 34, 16, rotten(1.25), 0.045)
        for s in (-1, 1):
            prev = None
            for k in range(25):
                p = hull(k / 24, 0.5 + s * 0.5)
                if prev:
                    beam(prev, p, 0.028, rotten(0.7), verts=6)
                prev = p
        for x in (-0.55, 0.1, 0.65):
            give(cube((x, 0, 0.36), (0.17, 0.7, 0.04), bevel=0.01), rotten(1.0))
        beam((-0.8, -0.3, 0.5), (0.85, 0.35, 0.44), 0.024, rotten(1.4))
        give(cube((-0.93, -0.35, 0.5), (0.34, 0.13, 0.025), rot=(0.2, 0, 0.37)), rotten(1.4))
        give(cyl((0.38, -0.05, 0.42), 0.17, 0.24, r2=0.21, verts=14), reed())
        for k in range(5):
            o = blob((0.38 + (k - 2) * 0.055, -0.05 + (k % 2) * 0.08, 0.56), 0.055, scale=(0.7, 2.2, 0.6), sub=2, rough=0.0, seed=k)
            give(o, M('fish', (0.3, 0.36, 0.34), noise_mix=0.5, dark=0.5, bump=0.2, rough=0.3))


def fish(at, s=1.0, rot=0):
    m = M('fish', (0.26, 0.3, 0.26), noise_scale=20, noise_mix=0.6, dark=0.45, bump=0.3, rough=0.35)
    with Group(rot, at):
        smooth(give(blob((0, 0, -0.17 * s), 0.07 * s, scale=(0.55, 0.9, 2.3), sub=3, rough=0), m))
        give(cyl((0, 0, -0.37 * s), 0.01, 0.12 * s, r2=0.0, verts=4), m)
        mesh('Tail', [(0, 0, -0.29 * s), (0, -0.075 * s, -0.42 * s), (0, 0.075 * s, -0.42 * s)], [(0, 1, 2)], m)


def swamp_nets():
    """그물 널이: 막대에 건 그물과 말리는 물고기"""
    for s in (-1, 1):
        beam((s * 0.95, -0.28, 0), (s * 0.95, 0.03, 1.5), 0.045, rotten())
        beam((s * 0.95, 0.28, 0), (s * 0.95, -0.03, 1.5), 0.045, rotten(0.85))
    beam((-1.12, 0, 1.4), (1.12, 0, 1.4), 0.04, rotten(1.2))
    m = cloth((0.34, 0.32, 0.2))
    N, V = 15, 11

    def p(i, j):
        u, v = i / N, j / V
        return (-0.88 + 1.05 * u, -0.05 - 0.28 * v - 0.05 * math.sin(u * 9), 1.4 - 1.0 * v * (0.82 + 0.18 * math.cos(u * 8)))
    for i in range(N + 1):
        for j in range(V + 1):
            if i < N and j < V:
                beam(p(i, j), p(i + 1, j + 1), 0.007, m, verts=4)
                beam(p(i + 1, j), p(i, j + 1), 0.007, m, verts=4)
    for i in range(0, N, 2):
        give(blob(p(i, 0), 0.035, sub=1, rough=0), wood(1.6))
    for k in range(4):
        beam((0.34 + k * 0.17, 0, 1.4), (0.34 + k * 0.17, 0, 1.24), 0.006, m, verts=4)
        fish((0.34 + k * 0.17, 0, 1.26), 1.25 - 0.1 * (k % 2), 0.4 + k * 0.2)
    give(cyl((0.65, -0.42, 0.15), 0.19, 0.3, r2=0.24, verts=14), reed())


def swamp_stakes():
    """뾰족한 썩은 말뚝과 해골"""
    rnd = random.Random(3)
    for k in range(7):
        x = (k - 3) * 0.2
        h = 0.7 + rnd.uniform(0, 0.55)
        lean = rnd.uniform(-0.14, 0.14)
        a, b = (x, rnd.uniform(-0.12, 0.12), 0), (x + lean, 0, h)
        beam(a, b, 0.07, rotten(rnd.uniform(0.75, 1.2)))
        beam(b, (b[0] + lean * 0.2, 0, h + 0.2), 0.07, rotten(1.3), r2=0.004)
        if k in (1, 5):
            skull((b[0], -0.02, h + 0.1), 1.05, rnd.uniform(-0.3, 0.8))
    beam((-0.75, -0.08, 0.4), (0.72, -0.08, 0.5), 0.03, cloth((0.3, 0.27, 0.16)))


def swamp_lantern():
    """굽은 말뚝에 매단 반딧불 유리병"""
    with Group(math.radians(25)):
        pts = [(0, 0, 0), (-0.05, 0, 0.55), (0.06, 0, 1.05), (-0.02, 0, 1.5), (0.18, 0, 1.75), (0.42, 0, 1.68)]
        for i, (a, b) in enumerate(zip(pts, pts[1:])):
            beam(a, b, 0.062 - i * 0.007, rotten(0.9), r2=0.055 - i * 0.007)
        beam((0.41, 0, 1.68), (0.41, 0, 1.48), 0.007, cloth((0.3, 0.27, 0.16)), verts=4)
        give(cyl((0.41, 0, 1.46), 0.07, 0.05, verts=10), rotten(1.3))
        give(blob((0.41, 0, 1.33), 0.115, scale=(1, 1, 1.15), sub=3, rough=0), glow_green(4.5))
        for k in range(4):
            a = k / 4 * math.tau
            beam((0.41 + math.cos(a) * 0.07, math.sin(a) * 0.07, 1.45), (0.41 + math.cos(a) * 0.1, math.sin(a) * 0.1, 1.24), 0.007, iron(), verts=4)
        for k in range(6):
            beam((0.02 + k * 0.03, 0.02, 1.62), (0.02 + k * 0.03, 0.04, 1.36 - (k % 3) * 0.08), 0.012, M('mossh', (0.09, 0.12, 0.05), noise_mix=0.6), verts=4, r2=0.002)
        light((0.41, -0.25, 1.33), (0.5, 1.0, 0.3), 5)


def swamp_fire():
    """물고기 굽는 모닥불: 꼬챙이에 낀 생선, 앉는 통나무"""
    rocks(11, 0.5, 0.85, (0.92, 1.05, 0.85), seed=4)
    ch = M('char', (0.06, 0.05, 0.03), noise_mix=0.6, dark=0.3, bump=0.6)
    for i in range(5):
        a = i / 5 * math.pi
        beam((math.cos(a) * 0.36, math.sin(a) * 0.36, 0.04), (-math.cos(a) * 0.1, -math.sin(a) * 0.1, 0.22), 0.05, ch)
    for i in range(5):
        a = i / 5 * math.tau
        flame((math.cos(a) * 0.17, math.sin(a) * 0.17, 0.08), 1.15)
    for a in (0.2, 1.3, 2.5, 3.9, 5.2):
        x, y = math.cos(a), math.sin(a)
        beam((x * 0.72, y * 0.72, 0), (x * 0.36, y * 0.36, 0.78), 0.016, rotten(1.3), verts=5)
        fish((x * 0.41, y * 0.41, 0.78), 1.2, a)
    for a, l in ((2.6, 0.95), (4.95, 0.9)):
        c = Vector((math.cos(a) * 1.25, math.sin(a) * 1.25, 0.13))
        t = Vector((-math.sin(a), math.cos(a), 0)) * l / 2
        beam(c - t, c + t, 0.135, rotten(1.0), verts=12)
    light((0, 0, 0.4), (1.0, 0.45, 0.14), 26)


def swamp_fence():
    """삐뚤빼뚤한 썩은 말뚝 울타리, 밧줄로 묶음"""
    rnd = random.Random(12)
    for i in range(5):
        x = -0.5 + (i + 0.5) / 5
        h = rnd.choice((0.38, 0.52, 0.62)) + rnd.uniform(-0.04, 0.04)
        dx = rnd.uniform(-0.06, 0.06)
        beam((x, 0, 0), (x + dx, 0, h), 0.052, rotten(rnd.uniform(0.75, 1.25)))
        beam((x + dx, 0, h), (x + dx * 1.2, 0, h + 0.1), 0.052, rotten(1.2), r2=0.006)
    beam((-0.51, -0.055, 0.26), (0.51, -0.055, 0.26), 0.018, cloth((0.3, 0.27, 0.16)), verts=5)


# ───────────── 3장: 모래 무덤 마을 ─────────────
SAND = (1.75, 1.42, 1.0)


def mud(t=1.0):
    return M('mud', (0.4 * t, 0.29 * t, 0.17 * t), noise_scale=5, noise_mix=0.55, dark=0.55, bump=0.6)


def clay(t=1.0):
    return M('clay', (0.4 * t, 0.17 * t, 0.075 * t), noise_scale=9, noise_mix=0.5, dark=0.5, bump=0.35)


def brass():
    return metal((0.6, 0.38, 0.12), 0.3)


def stripes(at_fn, nu, nv, cols, n):
    """줄무늬 천: u 방향으로 n 줄"""
    for k in range(n):
        sheet_cloth(lambda u, v, k=k: at_fn((k + u) / n, v), max(2, nu // n), nv, cloth(cols[k % len(cols)]), 0.018)


def jar(at, s=1.0, t=1.0):
    x, y, z = at
    prof = [(0.1, 0), (0.2, 0.14), (0.235, 0.28), (0.18, 0.43), (0.095, 0.5), (0.12, 0.56)]
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        smooth(give(cyl((x, y, z + (z0 + z1) / 2 * s), r0 * s, (z1 - z0) * s, r2=r1 * s, verts=22), clay(t)))
    give(cyl((x, y, z + 0.563 * s), 0.09 * s, 0.01, verts=18), M('jd', (0.02, 0.015, 0.01), noise_mix=0))
    ring((x, y, z + 0.33 * s), 0.225 * s, 0.013 * s, cloth((0.55, 0.42, 0.24)))


def desert_house():
    """흙벽돌집: 평평한 지붕, 튀어나온 서까래, 아치 문, 파란 줄무늬 차양"""
    rnd = random.Random(6)
    W, D, H = 2.2, 1.8, 1.45
    b = cube((0, 0, H / 2), (W, D, H), bevel=0.09)
    displace(b, 0.05, 0.6, seed=61)
    give(b, mud())
    for x, y, w, d in ((0, -D / 2 + 0.07, W, 0.16), (0, D / 2 - 0.07, W, 0.16), (W / 2 - 0.07, 0, 0.16, D), (-W / 2 + 0.07, 0, 0.16, D)):
        give(cube((x, y, H + 0.09), (w, d, 0.22), bevel=0.05), mud(1.08))
    t = cube((-0.5, 0.35, H + 0.38), (0.95, 0.85, 0.75), bevel=0.07)
    displace(t, 0.04, 0.5, seed=62)
    give(t, mud(0.95))
    give(cube((-0.5, -0.082, H + 0.42), (0.26, 0.03, 0.3)), emission('win3', (1.0, 0.5, 0.14), 2.2))
    for k in range(6):
        beam((-0.92 + k * 0.37, -D / 2 - 0.2, H - 0.12), (-0.92 + k * 0.37, -D / 2 + 0.1, H - 0.12), 0.045, wood(1.0))
    for k in range(5):
        beam((W / 2 - 0.1, -0.68 + k * 0.34, H - 0.12), (W / 2 + 0.2, -0.68 + k * 0.34, H - 0.12), 0.045, wood(1.0))
    dk = M('dk', (0.025, 0.017, 0.012), noise_mix=0.2)
    give(cube((-0.45, -D / 2 - 0.02, 0.38), (0.5, 0.05, 0.76)), dk)
    give(cyl((-0.45, -D / 2 - 0.02, 0.76), 0.25, 0.05, rot=(math.pi / 2, 0, 0), verts=24), dk)
    for k in range(9):  # 문틀 돌
        a = k / 8 * math.pi
        give(cube((-0.45 + math.cos(a) * 0.31, -D / 2 - 0.05, 0.76 + math.sin(a) * 0.31), (0.12, 0.1, 0.11), rot=(0, -a, 0), bevel=0.015), stone(1.2, SAND))
    for s in (-1, 1):
        for k in range(4):
            give(cube((-0.45 + s * 0.31, -D / 2 - 0.05, 0.1 + k * 0.19), (0.12, 0.1, 0.17), bevel=0.015), stone(rnd.uniform(1.0, 1.25), SAND))
    sheet_cloth(lambda u, v: (-0.68 + 0.26 * u, -D / 2 - 0.08 - 0.03 * math.sin(u * 14), 0.05 + 0.88 * v), 9, 6, cloth((0.33, 0.06, 0.05)))
    for rot, at in ((0, (0.6, -D / 2 - 0.02, 0.75)), (math.pi / 2, (W / 2 + 0.02, 0.1, 0.8))):
        with Group(rot, at):
            give(cube((0, 0, 0), (0.36, 0.05, 0.4)), emission('win3', (1.0, 0.5, 0.14), 2.2))
            for k in range(3):
                give(cube(((k - 1) * 0.11, -0.03, 0), (0.03, 0.03, 0.42)), wood(0.7))
            give(cube((0, -0.03, 0), (0.38, 0.03, 0.03)), wood(0.7))
    # 차양
    stripes(lambda u, v: (0.18 + 0.86 * u, -D / 2 - 0.62 * v, 1.12 - 0.2 * v - 0.05 * math.sin(math.pi * v)), 20, 8, [(0.09, 0.17, 0.3), (0.5, 0.42, 0.28)], 5)
    for x in (0.2, 1.02):
        beam((x, -D / 2 - 0.6, 0), (x, -D / 2 - 0.6, 0.94), 0.025, wood(1.0))
    # 흙이 벗겨져 보이는 벽돌
    for x, z in ((0.2, 0.3), (0.34, 0.3), (0.27, 0.4), (-0.95, 1.1), (-0.82, 1.1), (-0.9, 1.0)):
        give(cube((x, -D / 2 - 0.005, z), (0.125, 0.07, 0.08), bevel=0.01), clay(0.85))
    light((0.6, -D / 2 - 0.35, 0.7), (1.0, 0.5, 0.15), 5)


def desert_stall():
    """그늘막 노점: 줄무늬 천 아래 양탄자, 항아리, 향신료 자루"""
    for x, y, h in ((-0.95, -0.7, 1.3), (0.95, -0.7, 1.25), (-0.95, 0.7, 1.75), (0.95, 0.7, 1.7)):
        beam((x, y, 0), (x, y, h), 0.035, wood(1.1))

    def top(u, v):
        return ((u - 0.5) * 2.15, -0.85 + 1.65 * v, 1.24 + 0.46 * v - 0.17 * math.sin(math.pi * u) * math.sin(math.pi * v) + 0.02 * math.sin(u * 20))
    stripes(top, 28, 14, [(0.42, 0.07, 0.045), (0.52, 0.42, 0.26)], 7)
    for k in range(14):  # 앞에 늘어진 자락
        u = (k + 0.5) / 14
        p = top(u, 0)
        mesh('Fr', [(p[0] - 0.075, p[1], p[2]), (p[0] + 0.075, p[1], p[2]), (p[0], p[1] - 0.02, p[2] - 0.16)], [(0, 1, 2)], cloth((0.42, 0.07, 0.045) if k // 2 % 2 == 0 else (0.52, 0.42, 0.26)))
    rug((0, -0.1, 0.0), 1.75, 1.15, 0.0)
    jar((-0.72, 0.42, 0), 1.25)
    jar((-0.3, 0.52, 0), 1.0, 1.25)
    give(cube((0.45, 0.35, 0.17), (0.95, 0.42, 0.34), bevel=0.02), wood(1.0))
    for k, c in enumerate(((0.6, 0.2, 0.04), (0.55, 0.4, 0.06), (0.4, 0.06, 0.04))):
        x = 0.14 + k * 0.31
        give(cyl((x, 0.35, 0.39), 0.12, 0.12, r2=0.145, verts=14), cloth((0.42, 0.33, 0.2)))
        give(cyl((x, 0.35, 0.51), 0.13, 0.13, r2=0.0, verts=14), M('spice', c, noise_scale=30, noise_mix=0.4, dark=0.6, bump=0.5))


def rug(at, w, d, ang):
    with Group(ang, at):
        give(cube((0, 0, 0.012), (w, d, 0.02)), cloth((0.32, 0.05, 0.04)))
        give(cube((0, 0, 0.017), (w * 0.88, d * 0.8, 0.02)), cloth((0.5, 0.36, 0.14)))
        give(cube((0, 0, 0.022), (w * 0.8, d * 0.68, 0.02)), cloth((0.1, 0.13, 0.22)))
        for k in range(4):
            o = cube(((k - 1.5) * w * 0.19, 0, 0.028), (d * 0.24, d * 0.24, 0.02), rot=(0, 0, math.pi / 4))
            give(o, cloth((0.52, 0.38, 0.16) if k % 2 else (0.42, 0.07, 0.05)))
        for s in (-1, 1):
            for k in range(14):
                y = (k / 13 - 0.5) * d * 0.95
                beam((s * w / 2, y, 0.012), (s * (w / 2 + 0.08), y, 0.008), 0.009, cloth((0.55, 0.46, 0.3)), verts=4)


def desert_rug():
    rug((0, 0, 0), 1.9, 1.15, 0.0)


def desert_well():
    """돌우물: 도르래와 두레박"""
    rnd = random.Random(8)
    for row in range(3):
        for k in range(12):
            a = (k + row * 0.5) / 12 * math.tau
            o = cube((math.cos(a) * 0.56, math.sin(a) * 0.56, 0.11 + row * 0.2), (0.2, 0.3, 0.19), rot=(0, 0, a), bevel=0.03)
            give(o, stone(rnd.uniform(0.95, 1.3), SAND))
    give(cyl((0, 0, 0.5), 0.47, 0.02, verts=24), M('ww', (0.02, 0.035, 0.05), noise_mix=0.3, rough=0.1))
    for s in (-1, 1):
        beam((s * 0.66, 0, 0), (s * 0.6, 0, 1.6), 0.05, wood(1.05))
        beam((s * 0.6, 0, 1.2), (s * 0.3, 0, 1.55), 0.03, wood(0.8))
    beam((-0.75, 0, 1.55), (0.75, 0, 1.55), 0.055, wood(1.05))
    give(cyl((0, 0, 1.42), 0.12, 0.07, rot=(math.pi / 2, 0, 0), verts=18), wood(0.7))
    beam((0.11, 0, 1.42), (0.11, 0, 0.92), 0.011, cloth((0.5, 0.42, 0.28)), verts=5)
    give(cyl((0.11, 0, 0.8), 0.1, 0.2, r2=0.13, verts=14), wood(1.2))
    for z in (0.74, 0.86):
        ring((0.11, 0, z), 0.12, 0.01, iron())
    jar((0.82, -0.42, 0), 0.8)


def desert_jars():
    jar((-0.32, 0.12, 0), 1.7)
    jar((0.22, 0.3, 0), 1.35, 1.25)
    jar((0.45, -0.18, 0), 1.0, 0.8)
    with Group(0.5, (-0.1, -0.5, 0)):  # 넘어져 깨진 항아리
        before = set(bpy.context.scene.objects)
        jar((0, 0, 0), 0.9, 1.1)
        root = bpy.data.objects.new('R', None)
        bpy.context.collection.objects.link(root)
        for o in set(bpy.context.scene.objects) - before - {root}:
            o.parent = root
        root.rotation_euler = (0, math.radians(94), 0)
        root.location = (0, 0, 0.2)


def desert_ruin():
    """모래에 묻힌 무너진 돌벽과 기둥"""
    rnd = random.Random(10)
    tops = [4, 5, 5, 3, 2, 1]
    for i, n in enumerate(tops):
        for r in range(n):
            o = cube(((i - 2.5) * 0.4 + (r % 2) * 0.09, rnd.uniform(-0.03, 0.03), 0.13 + r * 0.26), (0.39, 0.36, 0.255), rot=(0, 0, rnd.uniform(-0.05, 0.05)), bevel=0.035)
            displace(o, 0.05, 0.25, seed=620 + i * 10 + r)
            give(o, stone(rnd.uniform(0.95, 1.3), SAND))
    for r in range(3):
        o = cyl((1.05, -0.45, 0.2 + r * 0.33), 0.2, 0.32, verts=16)
        o.location.x += rnd.uniform(-0.02, 0.02)
        displace(o, 0.03, 0.2, seed=650 + r)
        give(o, stone(1.25, SAND))
    give(cube((1.05, -0.45, 1.06), (0.52, 0.52, 0.12), rot=(0.05, 0.08, 0.2), bevel=0.03), stone(1.15, SAND))
    o = cyl((0.1, -0.62, 0.17), 0.19, 0.6, rot=(math.pi / 2, 0, 1.0), verts=16)
    give(o, stone(1.15, SAND))


def desert_lamp():
    """놋쇠 등잔대"""
    give(cyl((0, 0, 0.03), 0.19, 0.06, verts=18), brass())
    beam((0, 0, 0.05), (0, 0, 1.35), 0.028, brass())
    for z in (0.35, 0.8, 1.2):
        give(blob((0, 0, z), 0.055, sub=2, rough=0), brass())
    give(cyl((0, 0, 1.4), 0.07, 0.12, r2=0.2, verts=18), brass())
    ring((0, 0, 1.46), 0.2, 0.018, brass())
    flame((0, 0, 1.42), 0.95)
    for k in range(3):
        a = k / 3 * math.tau + 0.5
        beam((math.cos(a) * 0.2, math.sin(a) * 0.2, 1.46), (math.cos(a) * 0.2, math.sin(a) * 0.2, 1.22), 0.007, brass(), verts=4)
        give(blob((math.cos(a) * 0.2, math.sin(a) * 0.2, 1.2), 0.026, sub=1, rough=0), clay(1.2))
    light((0, -0.2, 1.6), (1.0, 0.5, 0.17), 7)


def desert_fire():
    """커다란 진흙 화덕 그릇과 둘레 방석"""
    prof = [(0.32, 0.0), (0.46, 0.1), (0.52, 0.24), (0.46, 0.27)]
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        give(cyl((0, 0, (z0 + z1) / 2), r0, max(0.01, z1 - z0), r2=r1, verts=28), clay(0.85))
    give(cyl((0, 0, 0.25), 0.43, 0.03, verts=24), emission('coal', (1.0, 0.2, 0.03), 2.0))
    rnd = random.Random(2)
    for k in range(18):
        a, r = rnd.uniform(0, math.tau), rnd.uniform(0, 0.36)
        give(blob((math.cos(a) * r, math.sin(a) * r, 0.28), 0.06, sub=1, rough=0.02, seed=k), M('ck', (0.03, 0.025, 0.025), noise_mix=0.3))
    for i in range(6):
        a = i / 6 * math.tau
        flame((math.cos(a) * 0.2, math.sin(a) * 0.2, 0.26), 1.0)
    flame((0, 0, 0.26), 1.4)
    for a, c in ((2.6, (0.36, 0.06, 0.045)), (3.75, (0.1, 0.15, 0.28)), (4.95, (0.5, 0.35, 0.12)), (0.4, (0.36, 0.06, 0.045))):
        o = cube((math.cos(a) * 1.2, math.sin(a) * 1.2, 0.09), (0.5, 0.5, 0.17), rot=(0, 0, a), bevel=0.08)
        give(o, cloth(c))
        give(blob((math.cos(a) * 1.2, math.sin(a) * 1.2, 0.18), 0.03, sub=1, rough=0), brass())
    # 찻주전자
    with Group(0.3, (0.72, -0.75, 0)):
        smooth(give(blob((0, 0, 0.13), 0.12, sub=3, rough=0), brass()))
        give(cyl((0, 0, 0.27), 0.05, 0.08, r2=0.01, verts=12), brass())
        beam((0.09, 0, 0.12), (0.23, 0, 0.25), 0.025, brass(), r2=0.012)
    light((0, 0, 0.45), (1.0, 0.45, 0.14), 26)


def desert_fence():
    """낮은 흙벽돌 담 (군데군데 무너짐)"""
    rnd = random.Random(14)
    for r in range(3):
        for k in range(4):
            if r == 2 and k == 2:
                continue
            x = -0.5 + (k + 0.5) / 4 + (0.06 if r % 2 else 0) - 0.03
            o = cube((x, rnd.uniform(-0.01, 0.01), 0.075 + r * 0.145), (0.24, 0.2, 0.138), rot=(0, 0, rnd.uniform(-0.04, 0.04)), bevel=0.02)
            give(o, mud(rnd.uniform(0.8, 1.12)))


# ───────────── 4장: 눈보라 요새 ─────────────
def swood(t=1.0):
    return snowy('sw', (0.17 * t, 0.115 * t, 0.075 * t), amount=0.6)


SNOW = (0.72, 0.77, 0.85)


def snow_mat():
    return M('snow', SNOW, noise_scale=4, noise_mix=0.35, dark=0.8, bump=0.25)


def drift(x, y, s, sx=1.4):
    smooth(give(blob((x, y, -0.02), s, scale=(sx, 1, 0.35), sub=3, rough=0.08, seed=int(abs(x * 31 + y * 17) * 10)), snow_mat()))


def icicles(a, b, n, seed=0):
    rnd = random.Random(seed)
    ice = M('ice', (0.45, 0.62, 0.75), noise_mix=0.2, dark=0.8, bump=0.05, rough=0.1)
    for k in range(n):
        q = (k + rnd.uniform(0.2, 0.8)) / n
        p = Vector(a).lerp(Vector(b), q)
        h = rnd.uniform(0.08, 0.24)
        give(cyl((p.x, p.y, p.z - h / 2), 0.004, h, r2=0.026, verts=6), ice)


def snow_cabin():
    """눈 덮인 통나무 산장: 두꺼운 눈 지붕, 고드름, 뿔 장식"""
    W, D, H = 2.2, 1.8, 1.0
    n = 6
    r = H / n / 2
    for k in range(n):
        z = r + k * r * 2
        for s in (-1, 1):
            beam((-W / 2 - 0.14, s * D / 2, z), (W / 2 + 0.14, s * D / 2, z), r * 1.06, wood(0.75 + (k % 3) * 0.1), verts=10)
            beam((s * W / 2, -D / 2 - 0.14, z + r * 0.9), (s * W / 2, D / 2 + 0.14, z + r * 0.9), r * 1.06, wood(0.7 + (k % 3) * 0.1), verts=10)
    gh = 1.05
    for k in range(7):
        u = (k + 0.5) / 7
        half = D / 2 * (1 - u)
        for s in (-1, 1):
            beam((s * W / 2, -half, H + u * gh), (s * W / 2, half, H + u * gh), 0.078, wood(0.75), verts=8)
    for s in (-1, 1):
        def f(u, v, s=s, up=0.0):
            return ((u - 0.5) * (W + 0.62), s * (D / 2 + 0.3) * (1 - v), H - 0.18 + (gh + 0.24) * v + up)
        sheet_cloth(f, 12, 6, wood(0.6), 0.07)

        def g(u, v, s=s):
            p = f(u, v, s)
            edge = min(1, 7 * min(u, 1 - u)) * min(1, 6 * (v + 0.05))
            return (p[0], p[1], p[2] + 0.05 + 0.13 * edge + 0.03 * math.sin(u * 13 + v * 5))
        sheet_cloth(g, 34, 16, snow_mat(), 0.07)
        icicles((-W / 2 - 0.28, s * (D / 2 + 0.3), H - 0.2), (W / 2 + 0.28, s * (D / 2 + 0.3), H - 0.2), 17, seed=s + 5)
    # 용마루 끝 엇갈린 나무 (용머리)
    for x in (-W / 2 - 0.3, W / 2 + 0.3):
        for s in (-1, 1):
            beam((x, s * 0.4, H + gh * 0.72), (x, -s * 0.32, H + gh + 0.45), 0.04, wood(0.9), r2=0.02)
    give(cube((-0.35, -D / 2 - 0.09, 0.42), (0.6, 0.05, 0.84), bevel=0.01), wood(0.55))
    for x in (-0.68, -0.02):
        give(cube((x, -D / 2 - 0.11, 0.45), (0.08, 0.09, 0.9), bevel=0.01), wood(1.1))
    give(cube((-0.35, -D / 2 - 0.11, 0.9), (0.8, 0.09, 0.09), bevel=0.01), wood(1.1))
    bone = M('bone', (0.55, 0.5, 0.4), noise_mix=0.4, dark=0.6, bump=0.3)
    for s in (-1, 1):  # 문 위 사슴뿔... 옆 박공에
        tusk([(W / 2 + 0.1, 0, H + 0.3), (W / 2 + 0.16, s * 0.28, H + 0.36), (W / 2 + 0.14, s * 0.36, H + 0.7)], 0.035, bone)
        tusk([(W / 2 + 0.13, s * 0.2, H + 0.34), (W / 2 + 0.14, s * 0.18, H + 0.52)], 0.022, bone)
    warm = emission('win', (1.0, 0.48, 0.12), 2.8)
    for rot, at in ((0, (0.6, -D / 2 - 0.09, 0.55)), (math.pi / 2, (W / 2 + 0.09, 0.0, 0.58))):
        with Group(rot, at):
            give(cube((0, 0, 0), (0.4, 0.03, 0.34)), warm)
            give(cube((0, -0.02, 0), (0.03, 0.03, 0.36)), wood(0.6))
            give(cube((0, -0.02, 0), (0.42, 0.03, 0.03)), wood(0.6))
            for z in (-0.2, 0.2):
                give(cube((0, -0.02, z), (0.52, 0.07, 0.06)), swood(1.0))
    light((0.6, -D / 2 - 0.5, 0.5), (1.0, 0.5, 0.15), 7)
    light((W / 2 + 0.5, 0, 0.5), (1.0, 0.5, 0.15), 7)
    for k in range(8):
        o = cube((-W / 2 - 0.12, 0.42, 0.14 + k * 0.29), (0.4, 0.44, 0.3), rot=(0, 0, 0.05 * (k % 3 - 1)), bevel=0.04)
        give(o, stone(0.95 + 0.1 * (k % 2)))
    drift(-0.95, -1.05, 0.38)
    drift(1.15, -0.95, 0.42)
    drift(1.3, 0.6, 0.35, 1.0)


def snow_tent():
    """가죽 원뿔 천막: 털 두른 입구, 눈"""
    hide = [(0.3, 0.2, 0.13), (0.25, 0.165, 0.105)]
    n, R, H = 10, 1.05, 1.85
    for k in range(n):
        a0, a1 = k / n * math.tau, (k + 1) / n * math.tau
        if k == 7:
            continue

        def f(u, v):
            a = a0 + (a1 - a0) * u
            r = R * (1 - v * 0.93) * (1 - 0.06 * math.sin(math.pi * u))
            return (math.cos(a) * r, math.sin(a) * r, H * v)
        sheet_cloth(f, 6, 14, snowy('hd', hide[k % 2], amount=0.62) if k in (1, 2, 3) else cloth(hide[k % 2]), 0.02)
    for k in range(n):
        a = k / n * math.tau
        beam((math.cos(a) * R * 1.02, math.sin(a) * R * 1.02, 0), (-math.cos(a) * 0.1, -math.sin(a) * 0.1, H + 0.3), 0.024, wood(0.95), verts=6)
    a0, a1 = 7 / n * math.tau, 8 / n * math.tau
    mesh('In', [(math.cos(a0) * R * 0.93, math.sin(a0) * R * 0.93, 0), (math.cos(a1) * R * 0.93, math.sin(a1) * R * 0.93, 0), (0, 0, H * 0.93)], [(0, 1, 2)], M('td', (0.02, 0.016, 0.012), noise_mix=0.1))
    fur = M('fur', (0.33, 0.28, 0.22), noise_scale=30, noise_mix=0.6, dark=0.5, bump=1.2)
    for a in (a0, a1):
        for k in range(34):
            q = k / 36
            r = R * (1 - q * 0.93)
            smooth(give(blob((math.cos(a) * r, math.sin(a) * r, 0.05 + H * q), 0.07 - 0.03 * q, sub=2, rough=0.05, seed=k), fur))
    for k in range(20):
        a = k / 20 * math.tau
        if 0.68 < k / 20 < 0.82:
            continue
        smooth(give(blob((math.cos(a) * R * 1.03, math.sin(a) * R * 1.03, 0), 0.19, scale=(1.2, 1.2, 0.55), sub=2, rough=0.04, seed=k), snow_mat()))
    for a in (4.1, 5.6):  # 무늬
        for z in (0.55, 0.75):
            r = R * (1 - z / H * 0.93) + 0.02
            give(blob((math.cos(a) * r, math.sin(a) * r, z), 0.055, scale=(1, 1, 1.3), sub=1, rough=0), cloth((0.36, 0.06, 0.05)))


def snow_furs():
    """모피 널이: 팽팽히 당긴 가죽 두 장"""
    for x, w, c in ((-0.55, 0.78, (0.3, 0.19, 0.11)), (0.5, 0.86, (0.5, 0.47, 0.44))):
        for s in (-1, 1):
            beam((x + s * w / 2, 0.22, 0), (x + s * w / 2 * 0.92, 0, 1.5), 0.035, swood(1.0))
        for z in (0.18, 1.42):
            beam((x - w / 2 - 0.06, 0.2 - z * 0.13, z), (x + w / 2 + 0.06, 0.2 - z * 0.13, z), 0.03, swood(1.0))

        def f(u, v, x=x, w=w):
            nx = (u - 0.5) * 2
            e = 1 - 0.26 * math.sin(math.pi * v) + 0.1 * math.sin(v * 12)
            return (x + nx * w * 0.42 * e, 0.17 - (0.3 + 1.0 * v) * 0.13 - 0.03, 0.3 + 1.0 * v + 0.07 * abs(nx) * (1 if v > 0.5 else -1))
        o = sheet_cloth(f, 18, 22, M('fur2', c, noise_scale=34, noise_mix=0.7, dark=0.4, bump=1.6), 0.03)
        for u, v in ((0, 0), (1, 0), (0, 1), (1, 1), (0, 0.5), (1, 0.5)):
            p = f(u, v)
            beam(p, (x + (u - 0.5) * 2 * w / 2, 0.2 - p[2] * 0.13, p[2] + (v - 0.5) * 0.14), 0.007, cloth((0.4, 0.33, 0.22)), verts=4)
    drift(-0.9, 0.1, 0.24)
    drift(0.95, 0.15, 0.26)


def snow_sled():
    """짐 실은 썰매"""
    m = wood(1.1)
    for s in (-1, 1):
        prev = None
        for k in range(14):
            q = k / 13
            p = (-0.85 + 1.75 * q, s * 0.33, 0.04 + 0.42 * max(0, (q - 0.72) / 0.28) ** 1.8)
            if prev:
                beam(prev, p, 0.032, m, verts=6)
            prev = p
        for x in (-0.65, -0.1, 0.4):
            beam((x, s * 0.33, 0.05), (x, s * 0.3, 0.3), 0.025, m)
        beam((-0.8, s * 0.3, 0.31), (0.62, s * 0.3, 0.31), 0.03, m)
        beam((-0.78, s * 0.3, 0.3), (-0.95, s * 0.28, 0.95), 0.027, m)
    beam((-0.95, -0.3, 0.94), (-0.95, 0.3, 0.94), 0.028, m)
    beam((0.9, -0.33, 0.46), (0.9, 0.33, 0.46), 0.028, m)
    for k in range(6):
        give(cube((-0.7 + k * 0.25, 0, 0.33), (0.2, 0.68, 0.03)), swood(1.1))
    barrel((-0.5, 0.0, 0.35), 0.95)
    o = cube((0.0, 0.03, 0.53), (0.48, 0.5, 0.36), rot=(0, 0, 0.1), bevel=0.02)
    give(o, swood(1.2))
    sack((0.42, -0.08, 0.35), 0.95, 21)
    fur = M('fur', (0.4, 0.34, 0.28), noise_scale=30, noise_mix=0.6, dark=0.5, bump=1.2)
    beam((-0.18, -0.25, 0.79), (0.2, 0.28, 0.79), 0.11, fur, verts=12)
    drift(-0.2, -0.45, 0.24)


def snow_wall():
    """뾰족한 통나무 방벽 한 토막 + 눈"""
    rnd = random.Random(15)
    for k in range(9):
        x = (k - 4) * 0.215
        h = 1.35 + rnd.uniform(-0.1, 0.12)
        t = rnd.uniform(0.75, 1.1)
        beam((x, 0, 0), (x + rnd.uniform(-0.02, 0.02), 0, h), 0.108, wood(t), verts=10)
        give(cyl((x, 0, h + 0.14), 0.108, 0.28, r2=0.0, verts=10), swood(t * 1.2))
    for z in (0.42, 1.0):
        beam((-1.0, -0.13, z), (1.0, -0.13, z), 0.05, swood(0.9))
    for x in (-0.6, 0.6):
        beam((x, 0.75, 0), (x, 0.08, 1.05), 0.05, wood(0.8))
    for x, s in ((-0.75, 0.34), (0.0, 0.3), (0.8, 0.36)):
        drift(x, -0.18, s)
    sh = cyl((0.35, -0.2, 0.75), 0.25, 0.05, rot=(math.pi / 2, 0, 0), verts=22)
    give(sh, cloth((0.1, 0.16, 0.26)))
    ring((0.35, -0.22, 0.75), 0.25, 0.025, iron(), (math.pi / 2, 0, 0))
    give(blob((0.35, -0.24, 0.75), 0.07, sub=2, rough=0), iron())


def snow_torch():
    """뿔 달린 해골 횃불대"""
    beam((0, 0, 0), (0, 0, 1.4), 0.045, swood(0.9))
    for k in range(3):
        a = k / 3 * math.tau + 0.4
        beam((math.cos(a) * 0.22, math.sin(a) * 0.22, 0), (0, 0, 0.5), 0.025, wood(0.9))
    ring((0, 0, 1.42), 0.14, 0.018, iron())
    ring((0, 0, 1.58), 0.18, 0.018, iron())
    for k in range(7):
        a = k / 7 * math.tau
        beam((math.cos(a) * 0.07, math.sin(a) * 0.07, 1.36), (math.cos(a) * 0.19, math.sin(a) * 0.19, 1.62), 0.013, iron(), verts=5)
    flame((0, 0, 1.42), 1.25)
    with Group(FACE):
        skull((0, -0.09, 1.12), 1.05)
        bone = M('bone', (0.55, 0.5, 0.4), noise_mix=0.4, dark=0.6, bump=0.3)
        for s in (-1, 1):
            tusk([(s * 0.08, -0.08, 1.2), (s * 0.3, -0.1, 1.24), (s * 0.32, -0.12, 1.46)], 0.032, bone)
    drift(0.05, -0.1, 0.2, 1.1)
    light((0, -0.25, 1.6), (1.0, 0.48, 0.16), 7)


def snow_fire():
    """커다란 장작 화톳불, 둘레 털가죽 자리"""
    rocks(12, 0.6, 1.0, (0.95, 1.0, 1.1), 0.11, 6)
    for k in range(8):
        a = k / 8 * math.tau
        beam((math.cos(a) * 0.5, math.sin(a) * 0.5, 0.0), (-math.cos(a) * 0.05, -math.sin(a) * 0.05, 0.85), 0.055, M('char', (0.09, 0.055, 0.035), noise_mix=0.6, dark=0.3, bump=0.6))
    for i in range(7):
        a = i / 7 * math.tau
        flame((math.cos(a) * 0.23, math.sin(a) * 0.23, 0.1), 1.4)
    flame((0, 0, 0.25), 2.2)
    for a, c in ((2.6, (0.3, 0.2, 0.12)), (4.95, (0.5, 0.47, 0.43)), (0.4, (0.24, 0.15, 0.1))):
        c0 = Vector((math.cos(a) * 1.3, math.sin(a) * 1.3, 0.14))
        t = Vector((-math.sin(a), math.cos(a), 0)) * 0.45
        beam(c0 - t, c0 + t, 0.14, swood(1.0), verts=12)
        o = blob((c0.x, c0.y, 0.2), 0.24, scale=(1, 1, 0.5), sub=3, rough=0.08, seed=int(a * 10))
        give(o, M('fur3', c, noise_scale=34, noise_mix=0.7, dark=0.45, bump=1.4))
    light((0, 0, 0.6), (1.0, 0.45, 0.14), 34)


def snow_fence():
    """눈 쌓인 뾰족한 통나무 울타리"""
    rnd = random.Random(16)
    for i in range(4):
        x = -0.5 + (i + 0.5) / 4
        h = 0.62 + rnd.uniform(-0.05, 0.07)
        beam((x, 0, 0), (x, 0, h), 0.105, wood(rnd.uniform(0.75, 1.1)), verts=9)
        give(cyl((x, 0, h + 0.1), 0.105, 0.2, r2=0.0, verts=9), swood(1.15))
    beam((-0.51, -0.11, 0.36), (0.51, -0.11, 0.36), 0.035, swood(0.9))
    smooth(give(blob((0, -0.08, 0), 0.32, scale=(1.7, 0.6, 0.35), sub=3, rough=0.05, seed=3), snow_mat()))


# ───────────── 5장: 최후의 보루 ─────────────
def basalt(t=1.0):
    return M('bas', (0.13 * t, 0.095 * t, 0.09 * t), noise_scale=7, noise_mix=0.65, dark=0.35, bump=0.9)


def lava(e=5):
    return emission('lava', (1.0, 0.2, 0.03), e)


def hell_church():
    """무너진 성당 벽: 높은 뾰족 창에 붉은 빛, 부서진 버팀벽"""
    rnd = random.Random(18)
    N = 11
    for i in range(N):
        x = (i - (N - 1) / 2) * 0.27
        top = [2.0, 2.35, 2.55, 2.85, 3.05, 3.0, 2.7, 2.3, 1.6, 1.05, 0.6][i]
        z, r = 0.0, 0
        while z < top:
            h = 0.27
            inside = abs(x - 0.0) < 0.5 and 0.62 < z + h / 2 < 2.35 - abs(x) * 1.15
            if not inside:
                o = cube((x + (r % 2) * 0.05, rnd.uniform(-0.02, 0.02), z + h / 2), (0.275, 0.36, h * 0.98), rot=(0, 0, rnd.uniform(-0.04, 0.04)), bevel=0.025)
                give(o, basalt(rnd.uniform(0.95, 1.5)))
            z += h
            r += 1
    # 뾰족 창틀 + 붉은 유리
    give(mesh('Glass', [(-0.46, 0.05, 0.62), (0.46, 0.05, 0.62), (0.46, 0.05, 1.7), (0.0, 0.05, 2.4), (-0.46, 0.05, 1.7)], [(0, 1, 2, 3, 4)], emission('gl', (0.9, 0.07, 0.02), 1.1)), emission('gl', (0.9, 0.07, 0.02), 1.1))
    tr = basalt(2.0)
    pts = [(-0.46, 0.62), (-0.46, 1.7), (0.0, 2.42), (0.46, 1.7), (0.46, 0.62)]
    for a, b in zip(pts, pts[1:] + pts[:1]):
        beam((a[0], -0.17, a[1]), (b[0], -0.17, b[1]), 0.05, tr)
    beam((0, -0.13, 0.62), (0, -0.13, 1.55), 0.032, tr)
    for s in (-1, 1):
        beam((0, -0.13, 1.5), (s * 0.3, -0.13, 1.95), 0.028, tr)
    ring((0, -0.13, 1.83), 0.15, 0.025, tr, (math.pi / 2, 0, 0))
    for z in (0.95, 1.28):
        beam((-0.45, -0.13, z), (0.45, -0.13, z), 0.014, iron())
    for x, h in ((-1.3, 1.9), (1.05, 1.1)):
        for r in range(int(h / 0.27)):
            w = 0.62 - r * 0.045
            give(cube((x, -0.2 - w / 4, 0.135 + r * 0.27), (0.32, w, 0.265), bevel=0.025), basalt(rnd.uniform(1.0, 1.5)))
    for x, y, s in ((1.35, -0.45, 0.2), (0.75, -0.6, 0.15), (1.65, -0.1, 0.17), (-0.7, -0.6, 0.13), (1.15, -0.8, 0.1)):
        o = cube((x, y, s * 0.7), (s * 1.6, s * 1.4, s * 1.4), rot=(rnd.uniform(-0.4, 0.4), rnd.uniform(-0.4, 0.4), rnd.uniform(0, 3)), bevel=0.02)
        give(o, basalt(1.3))
    light((0, -0.7, 1.5), (1.0, 0.14, 0.05), 22, 0.5)


def hell_tent():
    """검붉은 지휘관 천막: 금색 술, 문장"""
    W, D, H, P = 2.0, 1.8, 1.15, 2.05
    red, blk = cloth((0.22, 0.03, 0.028)), cloth((0.05, 0.042, 0.046))
    cs = [(-W / 2, -D / 2), (W / 2, -D / 2), (W / 2, D / 2), (-W / 2, D / 2)]
    for i in range(4):
        a, b = cs[i], cs[(i + 1) % 4]
        n = 6
        for k in range(n):
            if i == 0 and k in (2, 3):
                continue

            def f(u, v, k=k):
                q = (k + u) / n
                x, y = a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q
                w = 0.035 * math.sin(q * 40)
                return (x + (w if i % 2 else 0), y + (0 if i % 2 else w), 0.01 + H * v)
            sheet_cloth(f, 6, 6, red if k % 2 else blk, 0.02)

        def roof(u, v, a=a, b=b):
            x, y = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u
            e = 1.13 * (1 - v)
            return (x * e, y * e, H - 0.07 + (P - H) * v ** 1.35)
        sheet_cloth(roof, 14, 14, red if i % 2 == 0 else blk, 0.02)
        for k in range(12):  # 술 장식
            q = (k + 0.5) / 12
            x, y = (a[0] + (b[0] - a[0]) * q) * 1.13, (a[1] + (b[1] - a[1]) * q) * 1.13
            give(cyl((x, y, H - 0.13), 0.004, 0.13, r2=0.055, verts=4), brass())
        beam((a[0] * 1.02, a[1] * 1.02, 0), (a[0] * 1.02, a[1] * 1.02, H), 0.035, iron())
    give(cube((0, -D / 2 + 0.12, 0.52), (0.72, 0.02, 1.04)), M('td', (0.02, 0.01, 0.01), noise_mix=0.1))
    give(cyl((0, 0, P + 0.12), 0.05, 0.34, r2=0.003, verts=6), iron())
    give(blob((0, 0, P + 0.0), 0.07, sub=2, rough=0), brass())
    skull((0, -D / 2 - 0.16, H + 0.08), 1.5)
    bone = M('bone', (0.45, 0.38, 0.3), noise_mix=0.4, dark=0.6, bump=0.3)
    for s in (-1, 1):
        tusk([(s * 0.13, -D / 2 - 0.15, H + 0.16), (s * 0.38, -D / 2 - 0.16, H + 0.18), (s * 0.42, -D / 2 - 0.17, H + 0.48)], 0.045, bone)
    light((0, -D / 2 + 0.35, 0.4), (1.0, 0.3, 0.08), 4)


def hell_cage():
    """매달린 쇠 우리와 해골"""
    with Group(math.radians(25)):
        for s in (-1, 1):
            beam((-0.55, s * 0.28, 0), (-0.55, 0, 0.75), 0.05, wood(0.5))
        beam((-0.55, 0, 0), (-0.55, 0, 2.25), 0.075, wood(0.45))
        beam((-0.7, 0, 2.15), (0.55, 0, 2.15), 0.06, wood(0.5))
        beam((-0.55, 0, 1.6), (-0.08, 0, 2.12), 0.04, wood(0.45))
        m = iron()
        for k in range(4):
            ring((0.36, 0, 2.05 - k * 0.075), 0.035, 0.011, m, (math.pi / 2, 0, (k % 2) * math.pi / 2))
        z0, z1, R = 0.72, 1.55, 0.31
        for z in (z0, (z0 + z1) / 2, z1):
            ring((0.36, 0, z), R, 0.018, m)
        give(cyl((0.36, 0, z0), R, 0.03, verts=20), m)
        for k in range(10):
            a = k / 10 * math.tau
            x, y = 0.36 + math.cos(a) * R, math.sin(a) * R
            beam((x, y, z0), (x, y, z1), 0.013, m, verts=5)
            beam((x, y, z1), (0.36, 0, 1.8), 0.013, m, verts=5)
        b = M('bone', (0.5, 0.45, 0.35), noise_mix=0.4, dark=0.6, bump=0.3)
        skull((0.36, -0.06, 1.2), 1.25, 0.4)
        beam((0.36, 0.04, 0.78), (0.36, 0.02, 1.1), 0.025, b)
        for z in (0.88, 0.95, 1.02):
            ring((0.36, 0.01, z), 0.09, 0.012, b)
        beam((0.42, -0.1, 0.9), (0.62, -0.2, 0.78), 0.018, b)
        beam((0.3, -0.05, 0.78), (0.2, -0.22, 0.78), 0.022, b)


def hell_chains():
    """쇠사슬을 감은 검은 비석: 붉은 글자"""
    o = cube((0, 0, 0.12), (0.95, 0.8, 0.24), bevel=0.04)
    give(o, basalt(1.4))
    s = cyl((0, 0, 1.15), 0.36, 1.9, r2=0.2, rot=(0, 0, math.pi / 4), verts=4)
    displace(s, 0.03, 0.3, seed=71)
    give(s, basalt(1.1))
    give(cyl((0, 0, 2.23), 0.2, 0.28, r2=0.0, rot=(0, 0, math.pi / 4), verts=4), basalt(1.2))
    for z, w in ((1.75, 0.1), (1.5, 0.13), (0.62, 0.15)):
        y = -0.262 + (z - 0.2) * 0.06
        for a, b in (((-w, z - 0.08), (0, z + 0.08)), ((0, z + 0.08), (w, z - 0.08)), ((0, z + 0.08), (0, z - 0.1))):
            beam((a[0], y - 0.005, a[1]), (b[0], y - 0.005, b[1]), 0.013, lava(5), verts=5)
            beam((-y + 0.005, a[0], a[1]), (-y + 0.005, b[0], b[1]), 0.013, lava(5), verts=5)
    m = iron()
    for turn_z, tilt in ((1.05, 0.25), (1.2, -0.22)):
        for k in range(22):
            a = k / 22 * math.tau
            r = 0.34
            ring((math.cos(a) * r, math.sin(a) * r, turn_z + math.cos(a) * tilt * 0.4), 0.05, 0.014, m, (0 if k % 2 else math.pi / 2, 0, a + math.pi / 2))
    for sx in (-1, 1):
        for k in range(9):
            q = k / 8
            ring((sx * (0.32 + 0.5 * q), -0.3 - 0.25 * q, 0.95 * (1 - q) + 0.03 - 0.12 * math.sin(math.pi * q)), 0.05, 0.014, m, (0 if k % 2 else math.pi / 2, 0.7 * sx, 0.4))
    light((0, -0.6, 1.4), (1.0, 0.2, 0.05), 5)


def hell_brazier():
    """용암이 담긴 뿔 화로"""
    give(cyl((0, 0, 0.06), 0.24, 0.12, verts=6), basalt(1.3))
    give(cyl((0, 0, 0.45), 0.11, 0.7, r2=0.08, verts=6), basalt(1.1))
    give(cyl((0, 0, 0.9), 0.11, 0.24, r2=0.3, verts=10), basalt(1.3))
    give(cyl((0, 0, 1.015), 0.26, 0.02, verts=18), lava(4))
    for k in range(5):
        a = k / 5 * math.tau + 0.3
        x, y = math.cos(a), math.sin(a)
        tusk([(x * 0.24, y * 0.24, 0.85), (x * 0.42, y * 0.42, 1.0), (x * 0.34, y * 0.34, 1.32)], 0.045, basalt(0.8))
    flame((0, 0, 1.0), 1.5, ((1.0, 0.12, 0.02), (1.0, 0.3, 0.04), (1.0, 0.7, 0.25)))
    for dx, dy in ((0.12, -0.08), (-0.1, 0.05)):
        flame((dx, dy, 1.0), 0.9, ((1.0, 0.12, 0.02), (1.0, 0.3, 0.04), (1.0, 0.7, 0.25)))
    for z in (0.3, 0.45, 0.6):
        beam((-0.03, -0.105, z), (0.04, -0.105, z + 0.09), 0.011, lava(4), verts=4)
    light((0, -0.2, 1.25), (1.0, 0.28, 0.07), 12)


def hell_crack():
    """땅의 용암 틈 (바닥 그림)"""
    rnd = random.Random(23)

    def branch(p, ang, n, w):
        for k in range(n):
            q = (p[0] + math.cos(ang) * 0.24, p[1] + math.sin(ang) * 0.24)
            ww = w * (1 - k / n * 0.85)
            nx, ny = -math.sin(ang), math.cos(ang)
            w2 = w * (1 - (k + 1) / n * 0.85)
            for m, g, z in ((M('burn', (0.03, 0.015, 0.012), noise_mix=0.5), 2.3, 0.006), (emission('l1', (0.9, 0.1, 0.01), 2.5), 1.0, 0.012), (emission('l2', (1.0, 0.5, 0.1), 5), 0.4, 0.016)):
                mesh('C', [(p[0] + nx * ww * g, p[1] + ny * ww * g, z), (p[0] - nx * ww * g, p[1] - ny * ww * g, z), (q[0] - nx * w2 * g, q[1] - ny * w2 * g, z), (q[0] + nx * w2 * g, q[1] + ny * w2 * g, z)], [(0, 1, 2, 3)], m)
            if k in (2, 4) and w > 0.05:
                branch(q, ang + rnd.choice((-1, 1)) * rnd.uniform(0.7, 1.1), 4, w * 0.6)
            p = q
            ang += rnd.uniform(-0.5, 0.5)
    branch((0, 0), 0.25, 7, 0.075)
    branch((0, 0), 3.3, 7, 0.075)


def hell_fire():
    """용암 구덩이: 뾰족한 검은 돌이 둘러섬"""
    give(cyl((0, 0, 0.05), 0.62, 0.04, verts=30), emission('lp', (1.0, 0.18, 0.02), 3))
    rnd = random.Random(24)
    for k in range(10):  # 식은 껍질
        a, r = rnd.uniform(0, math.tau), rnd.uniform(0.1, 0.5)
        give(blob((math.cos(a) * r, math.sin(a) * r, 0.065), 0.1, scale=(1.3, 0.9, 0.25), sub=2, rough=0.05, seed=k), basalt(0.6))
    for k in range(13):
        a = k / 13 * math.tau
        h = rnd.uniform(0.28, 0.62) * (0.65 if 3.3 < a < 5.9 else 1)
        beam((math.cos(a) * 0.7, math.sin(a) * 0.7, 0), (math.cos(a) * 0.8, math.sin(a) * 0.8, h), 0.16, basalt(rnd.uniform(0.9, 1.5)), verts=5, r2=0.015)
    fl = ((1.0, 0.12, 0.02), (1.0, 0.3, 0.04), (1.0, 0.7, 0.25))
    for i in range(6):
        a = i / 6 * math.tau
        flame((math.cos(a) * 0.3, math.sin(a) * 0.3, 0.07), rnd.uniform(1.1, 1.7), fl)
    flame((0, 0, 0.07), 2.4, fl)
    for a in (2.6, 4.95, 0.4):  # 앉는 돌
        o = cube((math.cos(a) * 1.35, math.sin(a) * 1.35, 0.14), (0.38, 0.8, 0.27), rot=(0, 0, a), bevel=0.04)
        displace(o, 0.04, 0.25, seed=int(a * 10))
        give(o, basalt(1.5))
    light((0, 0, 0.5), (1.0, 0.25, 0.06), 34)


def hell_fence():
    """검은 쇠창살 울타리"""
    m = iron()
    for i in range(6):
        x = -0.5 + (i + 0.5) / 6
        h = 0.72 if i % 2 else 0.62
        beam((x, 0, 0), (x, 0, h), 0.02, m, verts=6)
        give(cyl((x, 0, h + 0.08), 0.045, 0.17, r2=0.0, verts=4), m)
        give(blob((x, 0, h - 0.02), 0.032, sub=1, rough=0), m)
    for z in (0.16, 0.5):
        beam((-0.51, 0, z), (0.51, 0, z), 0.02, m, verts=6)
    give(cube((-0.5, 0, 0.12), (0.16, 0.18, 0.24), bevel=0.02), basalt(1.4))


def side(fn):
    """울타리 1 = 월드 y 방향"""
    def go():
        with Group(math.pi / 2):
            fn()
    return go


JOBS = {
    'swamp_hut': (swamp_hut, 250, 240, 0.72),
    'swamp_dock': (swamp_dock, 230, 140, 0.6),
    'swamp_boat': (swamp_boat, 180, 110, 0.62),
    'swamp_nets': (swamp_nets, 160, 130, 0.72),
    'swamp_stakes': (swamp_stakes, 100, 100, 0.74),
    'swamp_lantern': (swamp_lantern, 76, 112, 0.88),
    'swamp_fire': (swamp_fire, 160, 110, 0.62),
    'desert_house': (desert_house, 240, 220, 0.7),
    'desert_stall': (desert_stall, 200, 170, 0.7),
    'desert_rug': (desert_rug, 150, 80, 0.5),
    'desert_well': (desert_well, 130, 130, 0.72),
    'desert_jars': (desert_jars, 100, 90, 0.68),
    'desert_ruin': (desert_ruin, 200, 140, 0.68),
    'desert_lamp': (desert_lamp, 44, 104, 0.88),
    'desert_fire': (desert_fire, 160, 110, 0.62),
    'snow_cabin': (snow_cabin, 260, 220, 0.7),
    'snow_tent': (snow_tent, 160, 160, 0.72),
    'snow_furs': (snow_furs, 150, 120, 0.72),
    'snow_sled': (snow_sled, 150, 110, 0.66),
    'snow_wall': (snow_wall, 160, 150, 0.72),
    'snow_torch': (snow_torch, 60, 116, 0.88),
    'snow_fire': (snow_fire, 170, 140, 0.66),
    'hell_church': (hell_church, 240, 240, 0.78),
    'hell_tent': (hell_tent, 200, 190, 0.7),
    'hell_cage': (hell_cage, 110, 140, 0.84),
    'hell_chains': (hell_chains, 110, 150, 0.8),
    'hell_brazier': (hell_brazier, 60, 100, 0.86),
    'hell_crack': (hell_crack, 230, 110, 0.5),
    'hell_fire': (hell_fire, 180, 130, 0.65),
}
for name, fn in (('swamp', swamp_fence), ('desert', desert_fence), ('snow', snow_fence), ('hell', hell_fence)):
    JOBS[f'{name}_fence_0'] = (fn, 60, 64, 0.76)
    JOBS[f'{name}_fence_1'] = (side(fn), 60, 64, 0.76)

if __name__ == '__main__':
    run(JOBS)
