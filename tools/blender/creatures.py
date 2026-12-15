# 몹·보스 그림 (그림체 B: 입체감 + 외곽선). 한 마리당 한 장 (게임이 좌우 뒤집기·흔들기로 움직임을 낸다).
# 뼈대(점·선) → Skin 모디파이어로 살 → 질감. 화면 오른쪽을 바라보게 찍는다.
# blender --background --factory-startup --python tools/blender/creatures.py -- <출력폴더> [이름...]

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
ONLY = set(argv[1:])
os.makedirs(OUT, exist_ok=True)

# 카메라 쪽 = Blender 각도 -45°. 지금 게임 몹처럼 정면에 가깝게, 살짝 화면 오른쪽으로 (게임이 좌우 뒤집기)
FACE = math.radians(-25)


def emission(name, color, strength):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n)
    e = nt.nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = (*color, 1)
    e.inputs['Strength'].default_value = strength
    nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs['Surface'])
    return m


def displace(obj, strength, size, kind='CLOUDS', seed=0):
    t = bpy.data.textures.new(f'd{seed}_{obj.name}', kind)
    t.noise_scale = size
    m = obj.modifiers.new('Displace', 'DISPLACE')
    m.texture = t
    m.strength = strength
    m.mid_level = 0.5
    return m


def body(name, points, edges, mat, sub=2, bumpy=0.02, seed=0):
    """points: {이름: ((x, y, z), 반지름)}, edges: [(a, b)] → Skin 메시"""
    me = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    idx = {}
    for k, (p, r) in points.items():
        idx[k] = bm.verts.new(p)
    for a, b in edges:
        bm.edges.new((idx[a], idx[b]))
    bm.to_mesh(me)
    bm.free()
    obj.modifiers.new('Skin', 'SKIN')
    for i, (k, (p, r)) in enumerate(points.items()):
        rr = r if isinstance(r, tuple) else (r, r)
        obj.data.skin_vertices[0].data[i].radius = rr
    obj.data.skin_vertices[0].data[0].use_root = True
    s = obj.modifiers.new('Sub', 'SUBSURF')
    s.levels = sub
    if bumpy:
        displace(obj, bumpy, 0.06, seed=seed)
    obj.data.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.shade_smooth()
    obj.select_set(False)
    return obj


def mirror_pts(pts):
    """y>0 쪽 점(이름 끝 _r)을 y<0 쪽(_l)으로 복사"""
    out = dict(pts)
    for k, (p, r) in pts.items():
        if k.endswith('_r'):
            out[k[:-2] + '_l'] = ((p[0], -p[1], p[2]), r)
    return out


def mirror_edges(edges):
    out = list(edges)
    for a, b in edges:
        if a.endswith('_r') or b.endswith('_r'):
            out.append((a[:-2] + '_l' if a.endswith('_r') else a, b[:-2] + '_l' if b.endswith('_r') else b))
    return out


def eye(p, r, color, strength=6):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=p, segments=10, ring_count=6)
    e = bpy.context.object
    e.data.materials.append(emission('eye', color, strength))
    e.visible_shadow = False
    return e


def finish(objs_parent_rot=FACE):
    """만든 것 전부 화면 오른쪽을 보게 돌린다"""
    for o in bpy.context.scene.objects:
        if o.type == 'MESH' and o.name != 'ShadowCatcher':
            x, y = o.location.x, o.location.y
            c, s = math.cos(objs_parent_rot), math.sin(objs_parent_rot)
            o.location.x, o.location.y = x * c - y * s, x * s + y * c
            o.rotation_euler.z += objs_parent_rot


# ───────────── 생물들 ─────────────

def ghoul():
    flesh = style.material('ghoulflesh', (0.32, 0.34, 0.27), noise_scale=12, noise_mix=0.6, dark=0.45, bump=0.8)
    pts = {
        'pelvis': ((0, 0, 0.55), 0.13),
        'belly': ((0.04, 0, 0.7), 0.14),
        'chest': ((0.08, 0, 0.88), (0.2, 0.16)),
        'neck': ((0.13, 0, 0.98), 0.07),
        'head': ((0.18, 0, 1.04), 0.12),
        'jaw': ((0.25, 0, 0.98), 0.075),
        'sh_r': ((0.08, 0.21, 0.92), 0.075),
        'el_r': ((0.12, 0.3, 0.66), 0.05),
        'ha_r': ((0.2, 0.3, 0.42), 0.05),
        'cl_r': ((0.27, 0.31, 0.32), 0.02),
        'hip_r': ((0.0, 0.1, 0.52), 0.08),
        'kn_r': ((0.12, 0.14, 0.3), 0.06),
        'an_r': ((-0.04, 0.13, 0.06), 0.045),
        'ft_r': ((0.1, 0.13, 0.02), 0.04),
    }
    edges = [('pelvis', 'belly'), ('belly', 'chest'), ('chest', 'neck'), ('neck', 'head'), ('head', 'jaw'),
             ('chest', 'sh_r'), ('sh_r', 'el_r'), ('el_r', 'ha_r'), ('ha_r', 'cl_r'),
             ('pelvis', 'hip_r'), ('hip_r', 'kn_r'), ('kn_r', 'an_r'), ('an_r', 'ft_r')]
    body('Ghoul', mirror_pts(pts), mirror_edges(edges), flesh, seed=1)
    for y in (0.05, -0.05):
        eye((0.28, y, 1.07), 0.03, (1.0, 0.2, 0.08), 10)
    teeth = style.material('teeth', (0.6, 0.57, 0.48), noise_mix=0.3)
    for k in range(5):
        bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=0.012, depth=0.04, location=(0.31, -0.04 + k * 0.02, 0.97), rotation=(math.pi, 0, 0))
        bpy.context.object.data.materials.append(teeth)
    finish()


def wolf():
    fur = style.material('wolffur', (0.2, 0.19, 0.18), noise_scale=30, noise_mix=0.7, dark=0.35, bump=1.0)
    pts = {
        'hips': ((-0.32, 0, 0.48), (0.13, 0.12)),
        'back': ((-0.05, 0, 0.52), 0.15),
        'chest': ((0.22, 0, 0.5), (0.17, 0.14)),
        'neck': ((0.38, 0, 0.6), 0.1),
        'head': ((0.5, 0, 0.66), 0.1),
        'snout': ((0.68, 0, 0.6), 0.045),
        'tail1': ((-0.48, 0, 0.5), 0.05),
        'tail2': ((-0.7, 0, 0.38), 0.03),
        'fl_s_r': ((0.24, 0.09, 0.38), 0.06), 'fl_k_r': ((0.28, 0.1, 0.18), 0.04), 'fl_f_r': ((0.3, 0.1, 0.02), 0.035),
        'bl_s_r': ((-0.32, 0.09, 0.36), 0.07), 'bl_k_r': ((-0.22, 0.1, 0.2), 0.045), 'bl_f_r': ((-0.3, 0.1, 0.02), 0.035),
        'ear_r': ((0.48, 0.06, 0.8), 0.02),
    }
    edges = [('hips', 'back'), ('back', 'chest'), ('chest', 'neck'), ('neck', 'head'), ('head', 'snout'), ('hips', 'tail1'), ('tail1', 'tail2'),
             ('chest', 'fl_s_r'), ('fl_s_r', 'fl_k_r'), ('fl_k_r', 'fl_f_r'),
             ('hips', 'bl_s_r'), ('bl_s_r', 'bl_k_r'), ('bl_k_r', 'bl_f_r'), ('head', 'ear_r')]
    w = body('Wolf', mirror_pts(pts), mirror_edges(edges), fur, seed=2, bumpy=0.03)
    displace(w, 0.02, 0.02, kind='VORONOI', seed=3)
    for y in (0.045, -0.045):
        eye((0.6, y, 0.69), 0.016, (1.0, 0.75, 0.2))
    finish()


# 키: (만들기, 가로, 세로 = 게임 1배 크기, 발 위치 originY)
JOBS = {
    'ghoul': (ghoul, 52, 60, 0.95),
    'wolf': (wolf, 64, 40, 0.92),
}

if __name__ == '__main__':
    scale = float(os.environ.get('RES', '2'))
    for key, (build, w, h, oy) in JOBS.items():
        if ONLY and key not in ONLY:
            continue
        style.reset()
        style.setup_render(scale * 2, samples=48, outline=True)
        bpy.context.scene.view_settings.exposure = 0.5  # 몹은 배경보다 밝게 (잘 보이게)
        style.add_lights()
        style.add_shadow_catcher(6)
        build()
        style.add_camera(w, h, h * (1 - oy))
        # 2배로 찍어 절반으로 → 결과는 게임 몹 그림과 같은 2배 해상도
        style.render_to(os.path.join(OUT, f'{key}.png'), final_scale=0.5)
    print('DONE')
