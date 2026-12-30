# PNG 여러 장을 webp 로 (투명 유지). blender --background --factory-startup --python tools/blender/to_webp.py -- <입력폴더> <출력폴더> <품질> [이름1,이름2,...]
import os
import sys

import bpy
import numpy as np

SRC, OUT, Q, *rest = sys.argv[sys.argv.index('--') + 1:]
os.makedirs(OUT, exist_ok=True)
names = rest[0].split(',') if rest else [f[:-4] for f in sorted(os.listdir(SRC)) if f.endswith('.png')]
for n in names:
    im = bpy.data.images.load(os.path.join(SRC, n + '.png'))
    # 읽은 그림을 그대로 저장하면 PNG 가 복사될 뿐이라, 새 그림에 옮겨 담아 저장한다
    w, h = im.size
    px = np.empty(w * h * 4, dtype=np.float32)
    im.pixels.foreach_get(px)
    k = bpy.data.images.new(n, w, h, alpha=True)
    k.pixels.foreach_set(px)
    k.file_format = 'WEBP'
    k.save(filepath=os.path.join(OUT, n + '.webp'), quality=int(Q))
    bpy.data.images.remove(im)
    bpy.data.images.remove(k)
print('WEBP', len(names))
