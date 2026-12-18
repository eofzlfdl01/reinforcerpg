# 아틀라스를 절반 크기로 (그림 + Phaser JSON 좌표). 초상화 부위 지도처럼 평평한 색이라 줄여도 티가 안 나는 것 (폰 메모리 아낌).
# 사용: blender --background --factory-startup --python half_atlas.py -- a.png b.png ...   (같은 이름 .json 도 고침, 덮어씀)
import json
import math
import os
import sys

import bpy

for path in sys.argv[sys.argv.index('--') + 1:]:
    im = bpy.data.images.load(path)
    w, h = im.size
    im.scale(math.ceil(w / 2), math.ceil(h / 2))
    im.filepath_raw = path
    im.file_format = 'PNG'
    im.save()
    jp = os.path.splitext(path)[0] + '.json'
    d = json.load(open(jp, encoding='utf-8'))

    def half_rect(r):
        x0, y0 = r['x'] // 2, r['y'] // 2
        x1, y1 = math.ceil((r['x'] + r['w']) / 2), math.ceil((r['y'] + r['h']) / 2)
        return {'x': x0, 'y': y0, 'w': x1 - x0, 'h': y1 - y0}

    for f in d['frames'].values():
        f['frame'] = half_rect(f['frame'])
        s = half_rect(f['spriteSourceSize'])
        # 잘라낸 크기는 그림 칸과 같아야 함
        s['w'], s['h'] = f['frame']['w'], f['frame']['h']
        f['spriteSourceSize'] = s
        f['sourceSize'] = {'w': math.ceil(f['sourceSize']['w'] / 2), 'h': math.ceil(f['sourceSize']['h'] / 2)}
    d['meta']['size'] = {'w': math.ceil(w / 2), 'h': math.ceil(h / 2)}
    d['meta']['scale'] = '0.5'
    json.dump(d, open(jp, 'w', encoding='utf-8'))
    print('HALF', path, w, h)
