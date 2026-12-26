# 보스 기술에 쓰는 물건: 석관(무덤의 군주) · 얼음 벽(서리 여왕) · 솟구치는 죽은 손(늪의 여왕) · 갈고리(도살자)
# blender --background --factory-startup --python tools/blender/boss_props.py -- <출력폴더> <Quaternius 폴더> <동작1.glb> <동작2.glb> x [fx_이름,...]
import math
import os
import random
import sys

import bpy
from mathutils import Vector as V

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import creatures as C  # noqa: E402
import style  # noqa: E402

OUT = sys.argv[sys.argv.index('--') + 1]
TILT = 60  # 게임과 같은 내려다보는 각도 (세로가 절반)


def shot(name, w, h, foot, pxu):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = w, h
    bpy.ops.object.camera_add(rotation=(math.radians(TILT), 0, math.radians(45)))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(w, h) / pxu
    rot = cam.matrix_world.to_3x3()
    up, fwd = rot @ V((0, 1, 0)), rot @ V((0, 0, -1))
    cam.location = -fwd * 30 + up * ((h / 2 - foot) / pxu)
    sc.camera = cam
    p = os.path.join(OUT, name + '.png')
    style.render_to(p)
    print('OUT', name)


def begin():
    style.reset()
    style.setup_render(1.0, samples=16, outline=True)
    sc = bpy.context.scene
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.exposure = 0.55
    sc.render.engine = 'BLENDER_EEVEE'
    sc.eevee.taa_render_samples = 16
    sc.render.film_transparent = True
    style.add_lights()


def mat(name, col, **k):
    return style.material(name, col, **k)


def glow(name, col, e):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1)
    b.inputs['Emission Color'].default_value = (*col, 1)
    b.inputs['Emission Strength'].default_value = e
    return m


def solid(verts, faces, m, bevel=0.02):
    me = bpy.data.meshes.new('s')
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new('s', me)
    bpy.context.scene.collection.objects.link(o)
    me.materials.append(m)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width, b.segments = bevel, 2
    return o


def coffin():
    begin()
    stone = mat('stone', (0.3, 0.23, 0.14), rough=0.9, noise_scale=9, noise_mix=0.6, dark=0.4, bump=0.7)
    dark = mat('dark', (0.12, 0.085, 0.05), rough=0.9, noise_scale=12, noise_mix=0.5, dark=0.4, bump=0.5)
    gold = mat('gold', (0.55, 0.34, 0.08), rough=0.4, noise_scale=20, noise_mix=0.4, dark=0.4, bump=0.3)
    eye = glow('eye', (0.3, 1.0, 0.45), 3)
    # 세워진 석관: 어깨가 넓고 발이 좁은 몸통, 앞면(카메라 쪽 = -Y,+X 사이)을 보게 45도 돌림
    prof = [(0.3, 0), (0.36, 0.5), (0.5, 1.35), (0.4, 1.78), (0.2, 1.98), (-0.2, 1.98), (-0.4, 1.78), (-0.5, 1.35), (-0.36, 0.5), (-0.3, 0)]
    objs = []
    for k, y0, y1, m in ((1.0, 0.0, 0.34, dark), (0.9, -0.12, 0.02, stone)):
        n = len(prof)
        vs = [(x * k, y0, z * (0.98 if k < 1 else 1) + (0.02 if k < 1 else 0)) for x, z in prof] + [(x * k, y1, z * (0.98 if k < 1 else 1)) for x, z in prof]
        fs = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
        objs.append(solid(vs, fs, m, 0.03))
    f = -0.13
    objs.append(C.ball(V((0, f, 1.55)), 0.17, gold, scale=(1, 0.6, 1.25), sub=3))
    for s in (1, -1):
        objs.append(C.ball(V((s * 0.06, f - 0.1, 1.58)), 0.026, eye, scale=(1.3, 0.6, 0.7), sub=2))
        objs.append(C.limb(V((s * 0.17, f + 0.02, 1.76)), V((s * 0.26, f + 0.02, 1.2)), 0.05, 0.075, gold, sub=0, verts=8))
        objs.append(C.limb(V((s * 0.3, f, 1.02)), V((-s * 0.16, f - 0.06, 1.22)), 0.055, 0.04, stone, sub=0, verts=8))
    for z in (0.25, 0.45, 0.65, 0.85):
        objs.append(C.limb(V((-0.36, f + 0.03, z)), V((0.36, f + 0.03, z)), 0.028, 0.028, gold, sub=0, verts=6))
    for o in objs:
        o.matrix_world = __import__('mathutils').Matrix.Rotation(math.radians(38), 4, 'Z') @ o.matrix_world
    # 모래 더미
    sand = mat('sand', (0.36, 0.26, 0.14), rough=1, noise_scale=14, noise_mix=0.4, dark=0.5, bump=0.5)
    for i in range(9):
        a = i / 9 * math.tau
        C.ball(V((math.cos(a) * 0.42, math.sin(a) * 0.36, 0.0)), 0.17, sand, scale=(1.3, 1.2, 0.55), sub=2)
    shot('fx_coffin', 200, 270, 46, 100)


def ice():
    for v in range(2):
        begin()
        ic = mat('ice', (0.3, 0.55, 0.78), rough=0.15, noise_scale=6, noise_mix=0.5, dark=0.35, bump=0.4)
        core = glow('core', (0.35, 0.75, 1.0), 0.9)
        rnd = random.Random(7 + v)
        for i in range(9):
            a = rnd.uniform(0, math.tau)
            r = rnd.uniform(0, 0.3)
            b = V((math.cos(a) * r, math.sin(a) * r, -0.1))
            h = (1.9 - r * 2.6) * rnd.uniform(0.75, 1.1)
            tip = b + V((math.cos(a) * r * 1.1 + rnd.uniform(-0.12, 0.12), math.sin(a) * r * 1.1, h))
            mid = b.lerp(tip, 0.6)
            w = 0.17 - r * 0.2
            C.limb(b, mid, w, w * 0.95, ic, sub=0, verts=6)
            C.limb(mid, tip, w * 0.95, 0.004, ic if i % 3 else core, sub=0, verts=6)
        for i in range(8):
            a = i / 8 * math.tau
            b = V((math.cos(a) * 0.34, math.sin(a) * 0.34, -0.04))
            C.limb(b, b + V((math.cos(a) * 0.18, math.sin(a) * 0.18, rnd.uniform(0.2, 0.5))), 0.08, 0.003, ic, sub=0, verts=5)
        shot(f'fx_icewall_{v}', 170, 250, 44, 96)


def hand():
    """진흙에서 솟은 죽은 팔들: 진짜 사람 몸(늪의 여왕과 같은 살)에서 팔만 잘라 세움"""
    import boss_cast as K
    import boss_real as R
    import human
    import hero as H
    begin()
    arm = human.build_person(dict(g='Male', outfit='Peasant', drop=('Body', 'Arms', 'Legs', 'Feet'), bare=('upperarm', 'lowerarm'), hair=None, cloth=(0.1, 0.1, 0.1), skin=(1, 1, 1)))
    arm.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    body = max((o for o in bpy.data.objects if o.type == 'MESH' and o.name.lower().startswith('superhero')), key=lambda o: len(o.data.vertices))
    for mt in body.data.materials:
        if 'eye' not in mt.name.lower():
            R.rot_skin(mt, (0.16, 0.22, 0.14), (0.05, 0.07, 0.05))
    el, wr = R.bone(arm, 'lowerarm_l'), R.bone(arm, 'hand_l')
    ax = (wr - el).normalized()
    names = {g.index: g.name for g in body.vertex_groups}
    pts = [body.matrix_world @ v.co for v in body.data.vertices]
    keep = [max(((g.weight, names[g.group]) for g in v.groups), default=(0, ''))[1].endswith('_l') and (p - el).dot(ax) > 0.02 for v, p in zip(body.data.vertices, pts)]
    idx = {k: n for n, k in enumerate(i for i, ok in enumerate(keep) if ok)}
    faces = [tuple(idx[i] for i in p.vertices) for p in body.data.polygons if all(i in idx for i in p.vertices)]
    from mathutils import Matrix
    up = ax.rotation_difference(V((0, 0, 1))).to_matrix().to_4x4()
    me = bpy.data.meshes.new('arm')
    fing = [n for n in idx if (pts[n] - wr).dot(ax) > 0.09]
    vs = []
    for n in idx:
        q = up @ (pts[n] - el)
        t = max(0, (q.z - (wr - el).length - 0.08) / 0.1)
        vs.append(V((q.x * 1.25, q.y * 1.25 , q.z)) + V((0.0, -0.05 * t * t, -0.02 * t * t)))
    me.from_pydata(vs, [], faces)
    for p in me.polygons:
        p.use_smooth = True
    skin = next(m for m in body.data.materials if 'eye' not in m.name.lower())
    for o in list(bpy.data.objects):
        if o.type == 'MESH' or o.type == 'ARMATURE':
            bpy.data.objects.remove(o)
    green = mat('green', (0.2, 0.26, 0.16), rough=0.55, noise_scale=11, noise_mix=0.75, dark=0.35, bump=0.7)
    me.materials.append(green)
    mud = mat('mud', (0.05, 0.055, 0.03), rough=0.35, noise_scale=8, noise_mix=0.5, dark=0.5, bump=0.8)
    rnd = random.Random(3)
    for px, py, s, tx, ty, rz in ((0, 0, 2.7, 4, -6, 70), (0.4, -0.22, 1.9, 24, 14, 20), (-0.36, 0.26, 2.0, -20, -18, 120), (0.12, 0.42, 1.7, 14, -22, 200), (-0.1, -0.42, 1.8, -16, 22, 40)):
        o = bpy.data.objects.new('arm', me)
        bpy.context.scene.collection.objects.link(o)
        o.matrix_world = Matrix.Translation((px, py, -0.12)) @ Matrix.Rotation(math.radians(tx), 4, 'Y') @ Matrix.Rotation(math.radians(ty), 4, 'X') @ Matrix.Rotation(math.radians(rz), 4, 'Z') @ Matrix.Scale(s, 4)
    for i in range(26):
        a = i / 26 * math.tau
        r = rnd.uniform(0.2, 0.62)
        b = C.ball(V((math.cos(a) * r, math.sin(a) * r, -0.05)), rnd.uniform(0.1, 0.2), mud, scale=(1.5, 1.4, 0.4), sub=2)
        C.displace(b, 0.05, 0.12, seed=i)
    shot('fx_hand', 210, 240, 56, 118)


def hook():
    begin()
    iron = mat('iron', (0.2, 0.17, 0.15), rough=0.45, noise_scale=16, noise_mix=0.5, dark=0.4, bump=0.4)
    blood = mat('blood', (0.12, 0.006, 0.004), rough=0.4)
    # 카메라를 마주 보는 판에 그린 갈고리 (오른쪽을 향함, 게임에서 날아가는 쪽으로 돌림)
    r = V((1, 1, 0)).normalized()
    u = V((-0.5, 0.5, 1)).normalized()
    pt = lambda x, y: r * x + u * y
    arc = [pt(-0.1 + math.cos(a) * 0.34, math.sin(a) * 0.34) for a in [math.radians(140 - i * 25) for i in range(11)]]
    shank = [pt(-0.9, 0.05), pt(-0.6, 0.08), arc[0]]
    pts = shank + arc[1:]
    for i, (a, b) in enumerate(zip(pts, pts[1:])):
        w0, w1 = (0.075 * (1 - i / len(pts) * 0.5), 0.075 * (1 - (i + 1) / len(pts) * 0.5))
        C.limb(a, b, w0, 0.002 if i == len(pts) - 2 else w1, blood if i > 9 else iron, sub=0, verts=10)
        C.ball(a, w0, blood if i > 9 else iron, sub=2)
    shot('fx_hook', 150, 110, 55, 74)


only = sys.argv[-1].split(',') if sys.argv[-1].startswith('fx_') else ['fx_coffin', 'fx_icewall']  # 손·갈고리는 boss_fx.py 가 새로 만든다
for k, f in (('fx_coffin', coffin), ('fx_icewall', ice), ('fx_hand', hand), ('fx_hook', hook)):
    if k in only:
        f()
print('DONE')
