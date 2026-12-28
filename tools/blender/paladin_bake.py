# 수호기사 그림 묶음 굽기: paladin.py(모습) + paladin_moves.py(동작) → public/art/heroes/hero_paladin_*
#   draw: 몸 네 벌(맨몸·1·2·3단계)과 투구 세 가지를 장면마다 찍고 깊이·부위도 같이 잰다
#   arms: 철퇴·방패 다섯 단계 (가방 그림을 손 자리에, 몸에 가린 곳은 비움)
#   pack: 게임용 묶음으로
# blender -t 2 --background --factory-startup --python tools/blender/paladin_bake.py -- draw <장면폴더> look=0,1,2,3 view=fbp [only=walk,attack] [n=12]
#                                                                                     -- arms <장면폴더> view=fbp tiers=1,2,3,4,5
#                                                                                     -- pack <장면폴더> <public/art/heroes>
import os
import sys
import time

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mob_kit as K  # noqa: E402
import paladin as PA  # noqa: E402
import paladin_moves as MV  # noqa: E402
import style  # noqa: E402

PART = {'uarm': 1, 'pd': 1, 'chest': 1, 'belly': 1, 'pelvis': 1, 'tf0': 1, 'tf1': 1, 'tb0': 1, 'tb1': 1, 'ts': 1, 'farm': 2, 'hand': 2, 'thigh': 3, 'shin': 3, 'foot': 3}      # 0 = 머리, 1 = 갑옷, 2 = 장갑, 3 = 다리
PRE = {'f': '', 'b': '', 'p': 'p_'}


def tag_parts(B):
    """면마다 부위 번호"""
    idx = np.array([PART.get(n, PART.get(n.rstrip('LR'), 0)) for n in B.names], np.float32)
    for o, vs, W in B.skins:
        me = o.data
        pv = idx[W.argmax(1)]
        first = np.empty(len(me.polygons), np.int32)
        me.polygons.foreach_get('loop_start', first)
        vi = np.empty(len(me.loops), np.int32)
        me.loops.foreach_get('vertex_index', vi)
        v = pv[vi[first]]
        if o.name.startswith('Male_Peasant_Legs'):
            v[:] = 3
        if o.name.startswith(('skirt', 'tasset', 'fauld', 'hauberk', 'mailshirt', 'tabard', 'belt')):
            v[(v == 3)] = 1
        at = me.attributes.get('Part') or me.attributes.new('Part', 'FLOAT', 'FACE')
        at.data.foreach_set('value', v)
    for o, bone, _ in B.rigids:
        me = o.data
        at = me.attributes.get('Part') or me.attributes.new('Part', 'FLOAT', 'FACE')
        at.data.foreach_set('value', np.full(len(me.polygons), PART.get(bone, PART.get(bone.rstrip('LR'), 0)), np.float32))


def data_mat():
    """깊이(R)·부위(G) 를 색으로"""
    m = bpy.data.materials.new('DATA')
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N = nt.nodes.new
    cd, at, cb, em, ou = N('ShaderNodeCameraData'), N('ShaderNodeAttribute'), N('ShaderNodeCombineColor'), N('ShaderNodeEmission'), N('ShaderNodeOutputMaterial')
    at.attribute_name = 'Part'
    nt.links.new(cd.outputs['View Z Depth'], cb.inputs[0])
    nt.links.new(at.outputs['Fac'], cb.inputs[1])
    nt.links.new(cb.outputs[0], em.inputs['Color'])
    nt.links.new(em.outputs[0], ou.inputs['Surface'])
    return m


def data_pass(path):
    """(깊이: 가까울수록 큼·없으면 -99, 부위: 없으면 -1)"""
    sc, vl = bpy.context.scene, bpy.context.view_layer
    keep = sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.exposure, sc.render.image_settings.file_format, sc.render.filter_size
    sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.exposure = 1, False, 0
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    sc.render.filter_size = 0.01
    vl.material_override = bpy.data.materials['DATA']
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    vl.material_override = None
    sc.cycles.samples, sc.cycles.use_denoising, sc.view_settings.exposure, sc.render.image_settings.file_format, sc.render.filter_size = keep
    sc.render.image_settings.color_depth = '8'
    px = PA.load_png(path)
    os.remove(path)
    on = px[..., 3] > 0.5
    a = np.maximum(px[..., 3], 1e-3)
    return np.where(on, 30 - px[..., 0] / a, -99).astype(np.float32), np.where(on, np.round(px[..., 1] / a), -1).astype(np.int8)


def window(obs, pad=9):
    """물체가 있는 네모만 계산하게 (빈 배경까지 계산하면 몇 배 느림)"""
    sc = bpy.context.scene
    cam = sc.camera
    inv = np.array(cam.matrix_world.inverted(), np.float64)
    w, h = sc.render.resolution_x, sc.render.resolution_y
    lo, hi = np.full(2, 9e9), np.full(2, -9e9)
    for o in obs:
        n = len(o.data.vertices)
        co = np.empty(n * 3, np.float32)
        o.data.vertices.foreach_get('co', co)
        M = inv @ np.array(o.matrix_world, np.float64)
        q = (co.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3])[:, :2] * max(w, h) / cam.data.ortho_scale + (w / 2, h / 2)
        lo, hi = np.minimum(lo, q.min(0)), np.maximum(hi, q.max(0))
    r = sc.render
    r.use_border, r.use_crop_to_border = True, False
    r.border_min_x, r.border_min_y = max(0, (lo[0] - pad) / w), max(0, (lo[1] - pad) / h)
    r.border_max_x, r.border_max_y = min(1, (hi[0] + pad) / w), min(1, (hi[1] + pad) / h)


def draw(out, looks, views, only, n):
    for L in looks:
        PA.setup(2, n)
        B = PA.knight(L, 0)
        if L:        # 투구를 벗었을 때의 머리 (투구는 따로 겹친다)
            PA.person(B, lambda v, w: (w['head'] + w['neck'] > 0.4) & (v[:, 2] > 1.5))
        took = set()

        def new():
            obs = [o for o in [s[0] for s in B.skins] + [r[0] for r in B.rigids] if o not in took]
            took.update(obs)
            return obs
        groups = {f'body{L}': new()}
        if L == 1:
            for h, f in ((1, None), (2, PA.helm2), (3, PA.helm3)):
                C = PA.LOOK[h]
                st = PA.steel_mat(f'steel_h{h}', rough=(0.4, 0.4, 0.3, 0.3)[h])
                if h == 1:
                    PA.helm1(B, C, st, bpy.data.materials['mail'], None)
                    PA.person(B, lambda v, w: (w['head'] > 0.3) & (v[:, 0] > 0.05) & (v[:, 2] < 1.735))
                else:
                    f(B, C, st)
                groups[f'helm{h}'] = new()
        tag_parts(B)
        data_mat()
        for view in views:
            PA.camera(view, 2)
            for name, i, p in MV.frames(view):
                if only and name not in only:
                    continue
                nm = f'{name}_{view}_{i}'
                if all(os.path.exists(os.path.join(out, f'{g}@{nm}.npz')) for g in groups):
                    continue
                t0 = time.time()
                K.apply(B, PA.mats(B, p), PA.D2(PA.FACES[view]))
                for g, obs in groups.items():
                    for q, os_ in groups.items():
                        for o in os_:
                            o.hide_render = q != g
                    bpy.context.view_layer.update()
                    window(obs)
                    f = os.path.join(out, f'{g}@{nm}')
                    style.render_to(f + '.png')
                    d, part = data_pass(f + '.exr')
                    np.savez_compressed(f + '.npz', d=d.astype(np.float16), part=part)
                print('FRAME', L, nm, round(time.time() - t0, 1), flush=True)


def arms(out, views, only, tiers):
    """철퇴·방패 층: 몸 1단계의 깊이로 가린다 (맨몸과 판금의 가운데)"""
    import weapon_skin as WS
    PA.setup(1, 1)
    B = K.Body(PA.rest())
    B.names = list(B.rest)
    for view in views:
        for name, i, p in MV.frames(view):
            if only and name not in only:
                continue
            nm = f'{name}_{view}_{i}'
            if all(os.path.exists(os.path.join(out, f'{k}{t}@{nm}.png')) for k in ('w', 'off') for t in tiers):
                continue
            d = np.maximum(*(np.load(os.path.join(out, f'{g}@{nm}.npz'))['d'].astype(np.float32) for g in ('body1', 'helm1')))
            S = PA.sockets(B, PA.mats(B, p), p)
            # 뒷모습에서는 방패가 늘 몸 뒤 → 통째로 그려 게임에서 몸 아래에 깐다 (잘라내면 강화 빛이 등 위로 번짐)
            offs = {t: PA.arms('off', t, S['off'], view, None if view == 'b' else d, S['arm']) for t in tiers}
            front = np.min([np.where(im[..., 3] > 0.5, z, -99) for im, z in offs.values()], 0)      # 어떤 방패든 앞에 있는 곳만 철퇴를 가린다
            for t in tiers:
                WS.save(os.path.join(out, f'off{t}@{nm}.png'), offs[t][0])
                a, za = PA.arms('w', t, S['w'], view, d)
                a[..., 3] *= ~(front > za)
                WS.save(os.path.join(out, f'w{t}@{nm}.png'), a)
            print('ARMS', nm, flush=True)


def pack(src, out):
    import hero_make as HM
    import weapon_skin as WS
    for port in (False, True):
        names = [f'{n}_{v}_{i}' for v in (('p',) if port else ('f', 'b')) for n, i, _ in MV.frames(v)]
        pre = 'hero_paladin_' + ('p_' if port else '')
        layer = lambda g, nm: PA.load_png(os.path.join(src, f'{g}@{nm}.png'))  # noqa: E731
        for L in range(4):
            body, mask = [], []
            for nm in names:
                im = layer(f'body{L}', nm)
                part = np.load(os.path.join(src, f'body{L}@{nm}.npz'))['part']
                m = np.zeros_like(im)
                for k in (1, 2, 3):
                    m[..., k - 1] = (part == k) & (im[..., :3].max(-1) > 0.0)
                m[..., 3] = im[..., 3] > 0.5
                body.append(WS.crop(nm, im))
                if port:
                    m = m[::2, ::2]
                mask.append(WS.crop(nm, m))
            HM.pack(f'{pre}body{L}', body, out)
            HM.pack(f'{pre}mask{L}', mask, out, 1024 if port else 2048)
        for h in (1, 2, 3):
            its = []
            for nm in names:
                im = layer(f'helm{h}', nm)
                a, b = np.load(os.path.join(src, f'helm{h}@{nm}.npz')), np.load(os.path.join(src, f'body1@{nm}.npz'))
                hide = (b['d'] > a['d'] + 0.004) & (b['part'] > 0)                     # 어깨·팔이 투구 앞에 있는 곳
                rim = (a['part'] < 0) & (b['part'] > 0) & near(b['d'], a['d'])
                im[..., 3] *= ~(hide & (a['part'] >= 0)) & ~rim
                its.append(WS.crop(nm, im))
            HM.pack(f'{pre}helm{h}', its, out)
        for g in ('w', 'off'):
            for t in range(1, 6):
                HM.pack(f'{pre}{g}{t}', [WS.crop(nm, layer(f'{g}{t}', nm)) for nm in names], out)


def near(body, helm):
    """투구 테두리 자리에서 몸이 투구보다 앞에 있나"""
    h = helm.astype(np.float32)
    for _ in range(4):
        h = np.max([h] + [np.roll(h, s, a) for s in (1, -1) for a in (0, 1)], 0)
    return body.astype(np.float32) > h + 0.004


if __name__ == '__main__':
    A = sys.argv[sys.argv.index('--') + 1:]
    opt = dict(a.split('=') for a in A[2:] if '=' in a)
    only = opt['only'].split(',') if 'only' in opt else None
    os.makedirs(A[1], exist_ok=True)
    if A[0] == 'draw':
        draw(A[1], [int(v) for v in opt.get('look', '0,1,2,3').split(',')], opt.get('view', 'fbp'), only, int(opt.get('n', 12)))
    elif A[0] == 'arms':
        arms(A[1], opt.get('view', 'fbp'), only, [int(v) for v in opt.get('tiers', '1,2,3,4,5').split(',')])
    else:
        pack(A[1], A[2])
    print('DONE')
