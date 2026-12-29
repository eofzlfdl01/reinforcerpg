# 주간 보스 창에 쓰는 보스 그림: 큰 원본 장면(art_src/boss_frames)에서 서 있는 모습 한 장을 여백 없이 잘라 webp 로 → public/art/bosses/card_<id>.webp
#
# blender --background --factory-startup --python tools/blender/boss_card.py -- <art_src/boss_frames 전체 경로> <public/art/bosses 전체 경로>

import os
import sys

import bpy
import numpy as np

SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
CARDS = {
    'forestHorror': 'forestHorror_b/horror_boss_idle_0.png',
    'swampQueen': 'swampQueen/queen_boss_idle_0.png',
    'tombLord': 'tombLord/tomb_boss_idle_0.png',
    'frostQueen': 'frostQueen/frost_boss_idle_0.png',
    'fallenKing': 'fallenKing/king_boss_idle_0.png',
}
PAD = 4

for boss, path in CARDS.items():
    im = bpy.data.images.load(os.path.join(SRC, path))
    w, h = im.size
    px = np.array(im.pixels[:], np.float32).reshape(h, w, 4)
    ys, xs = np.where(px[..., 3] > 0.03)
    y0, y1, x0, x1 = max(0, ys.min() - PAD), min(h, ys.max() + 1 + PAD), max(0, xs.min() - PAD), min(w, xs.max() + 1 + PAD)
    c = px[y0:y1, x0:x1]
    o = bpy.data.images.new(boss, c.shape[1], c.shape[0], alpha=True)
    o.alpha_mode = 'STRAIGHT'
    o.pixels = c.ravel()
    o.file_format = 'WEBP'
    o.filepath_raw = os.path.join(OUT, f'card_{boss}.webp')
    o.save(quality=88)
    print('CARD', boss, c.shape[1], c.shape[0], os.path.getsize(o.filepath_raw))
