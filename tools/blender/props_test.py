# 그림체 시험: 묘비·바위·죽은 나무를 공용 틀(style.py)로 찍는다.
# blender --background --factory-startup --python tools/blender/props_test.py -- <출력폴더> <배율(1=확인용, 2=최종)>

import math
import os
import random
import sys

import bpy
import bmesh

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import style  # noqa: E402

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[0] if argv else os.path.abspath('blender_out')
SCALE = float(argv[1]) if len(argv) > 1 else 1.0
OUTLINE = len(argv) > 2 and argv[2] == 'outline'
os.makedirs(OUT, exist_ok=True)


def displace(obj, strength, size, kind='CLOUDS', seed=0):
    t = bpy.data.textures.new(f'disp{seed}', kind)
    t.noise_scale = size
    if hasattr(t, 'noise_depth'):
        t.noise_depth = 2
    m = obj.modifiers.new('Displace', 'DISPLACE')
    m.texture = t
    m.strength = strength
    m.mid_level = 0.5
    return m


def tomb():
    # 기울어진 낡은 묘비 + 받침돌
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.12 + 0.36))
    s = bpy.context.object
    s.scale = (0.42, 0.13, 0.72)
    bev = s.modifiers.new('Bevel', 'BEVEL')
    bev.width = 0.06
    bev.segments = 3
    sub = s.modifiers.new('Sub', 'SUBSURF')
    sub.levels = 2
    displace(s, 0.035, 0.18, seed=1)
    s.rotation_euler = (math.radians(4), math.radians(-3), math.radians(12))
    stone = style.material('stone', (0.24, 0.23, 0.22), noise_scale=9, noise_mix=0.55, dark=0.45, bump=0.6)
    s.data.materials.append(stone)
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.06))
    b = bpy.context.object
    b.scale = (0.6, 0.3, 0.12)
    b.rotation_euler = (0, 0, math.radians(12))
    bv = b.modifiers.new('Bevel', 'BEVEL')
    bv.width = 0.04
    bv.segments = 2
    displace(b, 0.03, 0.15, seed=2)
    moss = style.material('mossstone', (0.16, 0.19, 0.13), noise_scale=7, noise_mix=0.6, dark=0.4, bump=0.7)
    b.data.materials.append(moss)
    for o in (s, b):
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.shade_smooth()


def rock(seed=3):
    random.seed(seed)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=0.5, location=(0, 0, 0.18))
    r = bpy.context.object
    r.scale = (1.0, 0.8, 0.62)
    displace(r, 0.32, 0.45, seed=seed)
    displace(r, 0.06, 0.12, kind='VORONOI', seed=seed + 10)
    dec = r.modifiers.new('Dec', 'DECIMATE')
    dec.ratio = 0.25
    r.rotation_euler = (0, 0, math.radians(random.uniform(0, 360)))
    m = style.material('rock', (0.2, 0.19, 0.18), noise_scale=5, noise_mix=0.5, dark=0.5, bump=0.5)
    r.data.materials.append(m)


def dead_tree(seed=7):
    """가지 뼈대를 만들고 Skin 모디파이어로 굵기를 입힌다"""
    random.seed(seed)
    me = bpy.data.meshes.new('tree')
    obj = bpy.data.objects.new('DeadTree', me)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    radii = {}

    def add(p, r):
        v = bm.verts.new(p)
        radii[v] = r
        return v

    def branch(v0, pos, direction, length, r, depth):
        steps = 3
        prev, p, d = v0, pos, direction
        for i in range(steps):
            wob = 0.18 if depth == 2 else 0.4
            d = [d[0] + random.uniform(-wob, wob), d[1] + random.uniform(-wob, wob), d[2] + random.uniform(-0.05, 0.15)]
            n = math.sqrt(sum(c * c for c in d))
            d = [c / n for c in d]
            p = [p[k] + d[k] * length / steps for k in range(3)]
            rr = r * (1 - (i + 1) / (steps + 1.5))
            v = add(p, max(0.012, rr))
            bm.edges.new((prev, v))
            if depth > 0 and i >= 1:
                for _ in range(2 if depth == 2 else 1):
                    a = random.uniform(0, math.pi * 2)
                    nd = [math.cos(a) * 0.85, math.sin(a) * 0.85, 0.6]
                    branch(v, p, nd, length * 0.6, max(0.03, rr * 0.75), depth - 1)
            prev = v
        return prev

    root = add((0, 0, 0), 0.16)
    # 뿌리 몇 갈래
    for a in (0.3, 2.4, 4.3):
        v = add((math.cos(a) * 0.35, math.sin(a) * 0.35, -0.02), 0.05)
        bm.edges.new((root, v))
    branch(root, [0, 0, 0], [0.0, 0, 1], 1.9, 0.15, 2)
    bm.to_mesh(me)
    bm.free()
    skin = obj.modifiers.new('Skin', 'SKIN')
    for v, data in zip(me.vertices, obj.data.skin_vertices[0].data):
        pass
    # 반지름 적용 (bmesh 순서 = 메시 정점 순서)
    for i, r in enumerate(radii.values()):
        obj.data.skin_vertices[0].data[i].radius = (r, r)
    obj.data.skin_vertices[0].data[0].use_root = True
    sub = obj.modifiers.new('Sub', 'SUBSURF')
    sub.levels = 1
    displace(obj, 0.03, 0.08, seed=seed)
    bark = style.material('bark', (0.16, 0.12, 0.09), noise_scale=14, noise_mix=0.6, dark=0.4, bump=0.9)
    obj.data.materials.append(bark)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()


def shot(name, builder, w, h, foot, catcher=6):
    style.reset()
    style.setup_render(SCALE, samples=24 if SCALE <= 1 else 96, outline=OUTLINE)
    style.add_lights()
    style.add_shadow_catcher(catcher)
    builder()
    style.add_camera(w, h, foot)
    style.render_to(os.path.join(OUT, f'{name}.png'))


shot('tomb', tomb, 50, 60, 10)
shot('rock', rock, 64, 48, 12)
shot('deadtree', dead_tree, 100, 150, 12)
print('DONE')
