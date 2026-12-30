# 얼음불: 게임의 불 그림을 푸른 냉기 빛깔로 바꾼 것 (마법사 각성기 '원소 융합': 얼음 운석).
# blender --background --python tools/blender/fx_frostfire.py
import os
import bpy
import numpy as np

FX = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'art', 'fx')
JOBS = [('fx_burn.webp', 'fx_frostburn.webp', 'fire'), ('fx_blast.webp', 'fx_frostblast.webp', 'fire'), ('fx_firecomet.webp', 'fx_frostcomet.webp', 'fire'), ('fx_meteor.png', 'fx_icemeteor.png', 'rock')]


def cool(p, kind):
    r, g, b, a = (p[:, i].copy() for i in range(4))
    lum = 0.35 * r + 0.5 * g + 0.15 * b
    warm = np.clip((r - b) * 1.6, 0, 1)            # 불일수록 1, 잿빛 연기·바위는 0
    if kind == 'fire':
        fr, fg, fb = 0.14 * r + 0.85 * g * g + 0.3 * b, 0.46 * r + 0.62 * g + 0.1 * b, np.maximum(r, g) * 1.04
        sr, sg, sb = lum * 1.35, lum * 1.6, lum * 1.9   # 연기는 찬 안개로
    else:
        fr, fg, fb = 0.2 * r + 0.55 * g * g + 0.3 * b, 0.45 * r + 0.55 * g, np.maximum(r, g) * 1.05
        sr, sg, sb = lum * 0.95 + 0.05, lum * 1.3 + 0.09, lum * 1.7 + 0.16   # 바위 = 푸른 얼음 덩어리
    p[:, 0] = np.clip(sr + (fr - sr) * warm, 0, 1)
    p[:, 1] = np.clip(sg + (fg - sg) * warm, 0, 1)
    p[:, 2] = np.clip(sb + (fb - sb) * warm, 0, 1)
    p[:, 3] = a


for src, dst, kind in JOBS:
    im = bpy.data.images.load(os.path.join(FX, src))
    im.colorspace_settings.name = 'Non-Color'
    im.alpha_mode = 'CHANNEL_PACKED'
    w, h = im.size
    p = np.empty(w * h * 4, np.float32)
    im.pixels.foreach_get(p)
    p = p.reshape(-1, 4)
    cool(p, kind)
    out = bpy.data.images.new(dst, w, h, alpha=True)
    out.colorspace_settings.name = 'Non-Color'
    out.alpha_mode = 'CHANNEL_PACKED'
    out.pixels.foreach_set(p.ravel())
    out.filepath_raw = os.path.join(FX, dst)
    out.file_format = 'WEBP' if dst.endswith('.webp') else 'PNG'
    out.save(quality=84)
    print('OK', dst, w, h)
