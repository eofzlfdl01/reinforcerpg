# 어둠의 강화 — Blender 공용 그림 틀 (카메라·조명·색감).
# 모든 Blender 그림은 이 틀을 써서 그림체를 통일한다.
# 실행은 항상 백그라운드: blender --background --factory-startup --python <스크립트> -- <인자>
#
# 게임 쿼터뷰: 타일 72×36 픽셀 (2:1). 정사영 카메라 기울기 60°, 회전 45°.
# 게임 월드 (x, y) = Blender (x, -y). 위쪽 = Blender +Z.

import math
import bpy

# 게임 1칸(월드 x축 1)이 화면에서 가로 36픽셀 → Blender 1단위 = 36 / cos45 픽셀
PX_PER_UNIT = 36 / math.cos(math.radians(45))  # 약 50.9 (게임 1배 크기)

STYLE = {
    # 어두운 판타지: 낮고 차가운 달빛 + 따뜻한 횃불 테두리 + 아주 어두운 주변광
    'key': {'color': (0.62, 0.68, 0.85), 'strength': 2.2, 'angle_deg': 8, 'rot': (32, 0, -60)},
    'rim': {'color': (1.0, 0.55, 0.3), 'strength': 1.1, 'rot': (60, 0, 150)},
    # 주변광은 그림자 없는 보조 빛으로 (세상 빛을 쓰면 그림자 받는 바닥이 네모나게 어두워짐)
    'fill': {'color': (0.55, 0.6, 0.75), 'strength': 0.35},
    'world': {'color': (0.0, 0.0, 0.0), 'strength': 0.0},
    # 외곽선 (지금 게임 그림처럼): 굵기(2배 해상도 기준 픽셀), 색
    'outline': {'thickness': 2.0, 'color': (0.03, 0.025, 0.02)},
    'exposure': -0.3,
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render(res_scale=1.0, samples=24, outline=False):
    """Cycles + 투명 배경 + 그림자 받는 바닥. res_scale 1 = 게임 1배 픽셀 (확인용은 1, 최종은 2)"""
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = STYLE['exposure']
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc['res_scale'] = res_scale
    sc['outline'] = bool(outline)
    if False:  # Freestyle는 투명 배경과 충돌 → 렌더 후 실루엣 외곽선(render_to)으로 대신
        sc.render.use_freestyle = True
        sc.render.line_thickness_mode = 'ABSOLUTE'
        sc.render.line_thickness = STYLE['outline']['thickness'] * res_scale
        fs = sc.view_layers[0].freestyle_settings
        lset = fs.linesets[0] if len(fs.linesets) else fs.linesets.new('Lines')
        lset.select_silhouette = True
        lset.select_border = True
        lset.select_crease = False
        if lset.linestyle is None:
            lset.linestyle = bpy.data.linestyles.new('Outline')
        ls = lset.linestyle
        ls.color = STYLE['outline']['color']
        ls.thickness = STYLE['outline']['thickness'] * res_scale
    # 세상 빛
    w = bpy.data.worlds.new('World')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = (*STYLE['world']['color'], 1)
    bg.inputs[1].default_value = STYLE['world']['strength']
    return sc


def add_lights():
    k = STYLE['key']
    bpy.ops.object.light_add(type='SUN', rotation=tuple(math.radians(a) for a in k['rot']))
    sun = bpy.context.object
    sun.data.color = k['color']
    sun.data.energy = k['strength']
    sun.data.angle = math.radians(k['angle_deg'])
    r = STYLE['rim']
    bpy.ops.object.light_add(type='SUN', rotation=tuple(math.radians(a) for a in r['rot']))
    rim = bpy.context.object
    rim.data.color = r['color']
    rim.data.energy = r['strength']
    rim.data.angle = math.radians(15)
    rim.data.use_shadow = False  # 바닥 그림자는 주광 하나만
    f = STYLE['fill']
    bpy.ops.object.light_add(type='SUN', rotation=(math.radians(55), 0, math.radians(45)))
    fill = bpy.context.object
    fill.data.color = f['color']
    fill.data.energy = f['strength']
    fill.data.use_shadow = False


def add_shadow_catcher(size=6):
    """바닥 그림자만 찍히는 투명 바닥"""
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0))
    p = bpy.context.object
    p.is_shadow_catcher = True
    p.name = 'ShadowCatcher'
    return p


def add_camera(width_px, height_px, foot_from_bottom_px):
    """정사영 쿼터뷰 카메라. 물체 발밑(원점)이 그림 아래쪽에서 foot_from_bottom_px 위에 오도록."""
    sc = bpy.context.scene
    s = sc.get('res_scale', 1.0)
    sc.render.resolution_x = int(round(width_px * s))
    sc.render.resolution_y = int(round(height_px * s))
    sc.render.resolution_percentage = 100
    bpy.ops.object.camera_add(rotation=(math.radians(60), 0, math.radians(45)))
    cam = bpy.context.object
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = max(width_px, height_px) / PX_PER_UNIT
    # 화면 위쪽 방향 = 카메라 로컬 Y. 원점을 그림 중심에서 아래로 내린다
    import mathutils
    up = cam.matrix_world.to_3x3() @ mathutils.Vector((0, 1, 0))
    fwd = cam.matrix_world.to_3x3() @ mathutils.Vector((0, 0, -1))
    shift_px = height_px / 2 - foot_from_bottom_px  # 원점이 중심보다 아래로 이만큼
    cam.location = -fwd * 30 + up * (shift_px / PX_PER_UNIT)
    sc.camera = cam
    return cam


def material(name, base, rough=0.85, noise_scale=6.0, noise_mix=0.35, dark=0.55, bump=0.4):
    """탁한 색 + 얼룩(노이즈) + 거친 표면 요철"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = rough
    tex = nt.nodes.new('ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = noise_scale
    tex.inputs['Detail'].default_value = 8
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = (base[0] * dark, base[1] * dark, base[2] * dark, 1)
    ramp.color_ramp.elements[1].color = (*base, 1)
    nt.links.new(tex.outputs['Fac'], ramp.inputs['Fac'])
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.inputs['Factor'].default_value = noise_mix
    mix.inputs[6].default_value = (*base, 1)
    nt.links.new(ramp.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    bmp = nt.nodes.new('ShaderNodeBump')
    bmp.inputs['Strength'].default_value = bump
    tex2 = nt.nodes.new('ShaderNodeTexNoise')
    tex2.inputs['Scale'].default_value = noise_scale * 4
    tex2.inputs['Detail'].default_value = 10
    nt.links.new(tex2.outputs['Fac'], bmp.inputs['Height'])
    nt.links.new(bmp.outputs['Normal'], bsdf.inputs['Normal'])
    return m


def render_to(path, border_fade=0.12, final_scale=1.0):
    """렌더 → 가장자리 그림자 정리 → (외곽선) → final_scale 배로 줄여 저장"""
    import numpy as np
    sc = bpy.context.scene
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.array(img.pixels[:], dtype=np.float32).reshape(h, w, 4)
    # 가장자리 그림자를 부드럽게 없앤다 (그림 경계가 네모로 보이지 않게)
    fy = np.minimum(np.arange(h), np.arange(h)[::-1]) / max(1, h * border_fade)
    fx = np.minimum(np.arange(w), np.arange(w)[::-1]) / max(1, w * border_fade)
    mask = np.clip(np.minimum.outer(fy, fx), 0, 1)
    lum = px[..., :3].max(axis=2)
    is_shadow = (lum < 0.02).astype(np.float32)
    px[..., 3] *= 1 - is_shadow * (1 - mask)
    if sc.get('outline'):
        # 실루엣 외곽선: 물체 영역을 굵기만큼 넓힌 테두리 (가장자리 넘어가지 않게 패딩)
        solid = (px[..., 3] > 0.5) & (lum >= 0.02)
        # 비치는 불길에는 테두리를 두르지 않는다 (sc['flame'] 을 켠 몹만: 균열의 군주의 보랏빛 불, 'green' = 마검사의 초록 불)
        if sc.get('flame') == 'green':
            hue = (px[..., 1] > px[..., 0] * 1.25) | (lum > 0.9)
        elif sc.get('flame') == 'blue':     # 불타는 해골 펫: 푸른 불
            hue = px[..., 2] > px[..., 0] * 1.3
        else:
            hue = px[..., 2] > px[..., 1] * 1.4
        fire = solid & (px[..., 3] < 0.93) & hue if sc.get('flame') else np.zeros_like(solid)
        if sc.get('flame') == 'blue':       # 겹쳐서 진해진 불꽃도 불꽃
            fire |= solid & (px[..., 2] > px[..., 0] * 2.2) & (lum > 0.25)
        obj = (solid & ~fire).astype(np.float32)
        r = max(1, int(round(STYLE['outline']['thickness'] * sc.get('res_scale', 1.0) / 2 + 0.5)))
        pad = np.pad(obj, r)
        grown = np.zeros_like(pad)
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy > r * r + r:
                    continue
                grown = np.maximum(grown, np.roll(np.roll(pad, dy, 0), dx, 1))
        grown = grown[r:-r, r:-r]
        ring = (grown > 0) & (obj == 0) & ~fire
        if sc.get('flame'):
            ring &= ~((px[..., 3] > 0.05) & (lum > 0.05) & hue)
        col = STYLE['outline']['color']
        px[ring, 0], px[ring, 1], px[ring, 2] = col
        px[ring, 3] = np.maximum(px[ring, 3], 0.95)
    if final_scale != 1.0:
        f = int(round(1 / final_scale))
        h2, w2 = h // f, w // f
        p = px[:h2 * f, :w2 * f]
        a = p[..., 3:4]
        rgb = (p[..., :3] * a).reshape(h2, f, w2, f, 3).sum((1, 3))
        aa = a.reshape(h2, f, w2, f, 1).sum((1, 3))
        out = np.zeros((h2, w2, 4), np.float32)
        out[..., :3] = rgb / np.maximum(aa, 1e-6)
        out[..., 3:4] = aa / (f * f)
        img2 = bpy.data.images.new('final', w2, h2, alpha=True)
        img2.pixels = out.ravel()
        img2.filepath_raw = path
        img2.file_format = 'PNG'
        img2.save()
    else:
        img.pixels = px.ravel()
        img.save()
    print('RENDERED', path)
