# 보스 동작 시트: 보스마다 모든 동작을 두 방향으로 찍어 2048 쪽지(webp)로 묶는다 → public/art/bosses/boss_<id>.json + _<쪽>.webp
# 모습은 boss_real.py(도살자)·boss_cast.py(나머지 다섯). 게임에서는 src/data/bossArt.ts 의 BOSS_SHEETS 와 이름·장 수가 같아야 한다.
#
# blender --background --factory-startup --python tools/blender/boss_sheet.py -- <임시폴더> <Quaternius 폴더> <동작1.glb> <동작2.glb> <보스> out=<내보낼 폴더> [only=동작,...] [pack]
#   only = 그 동작만 다시 찍기 (나머지는 임시폴더에 있던 것을 씀), pack = 안 찍고 묶기만

import hashlib
import json
import math
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import boss_cast as K  # noqa: E402
import boss_real as R  # noqa: E402
import creatures as C  # noqa: E402
import hero as H  # noqa: E402
import style  # noqa: E402

BOSS = H.CLS
OUT = next(a[4:] for a in sys.argv if a.startswith('out='))
ONLY = next((a[5:].split(',') for a in sys.argv if a.startswith('only=')), None)
TMP = os.path.join(H.OUT, 'sheet', BOSS)
W, HH, FOOT = 620, 500, 150  # 칸 (게임 1배 크기와 거의 같음). 빈 곳은 묶을 때 잘라냄

DIE = ('death', [('Death01', 0, 1)], 7, 'f')
# (이름, [(동작, 시작, 끝), ...], 장 수, 방향, 반복) — 여러 토막이면 이어 붙임
SHEETS = {
    'butcher': dict(px=112, anims=[
        ('idle', [('Zombie_Idle_Loop', 0, 1)], 6, 'fb', True),
        ('walk', [('Zombie_Walk_Fwd_Loop', 0, 1)], 8, 'fb', True),
        ('a1', [('TreeChopping_Loop', 0.6, 1.0), ('TreeChopping_Loop', 0.0, 0.34)], 7, 'fb'),
        ('a2', [('Sword_Regular_B', 0, 0.72)], 6, 'fb'),
        ('s1', [('OverhandThrow', 0, 0.55)], 6, 'fb'),
        ('s2', [('Sword_Regular_C', 0, 0.8)], 6, 'fb'),
        ('tired', [('Sword_Attack', 0.34, 0.48)], 3, 'fb'), DIE]),
    'swampQueen': dict(px=104, anims=[
        ('idle', [('Idle_Loop', 0, 1)], 6, 'fb', True),
        ('walk', [('Walk_Formal_Loop', 0, 1)], 8, 'fb', True),
        ('a1', [('Zombie_Scratch', 0, 0.62)], 7, 'fb'),
        ('a2', [('Chest_Open', 0, 0.62)], 6, 'fb'),
        ('s1', [('Spell_Simple_Enter', 0, 1)], 5, 'fb'),
        ('tired', [('Crouch_Idle_Loop', 0, 0.7)], 3, 'fb'), DIE]),
    'tombLord': dict(px=106, anims=[
        ('idle', [('Idle_Loop', 0, 1)], 6, 'fb', True),
        ('walk', [('Walk_Loop', 0, 1)], 8, 'fb', True),
        ('a1', [('Sword_Regular_A', 0, 0.72)], 6, 'fb'),
        ('a2', [('Sword_Regular_C', 0, 0.8)], 6, 'fb'),
        ('s1', [('Sword_Block', 0, 0.45)], 4, 'fb'),
        ('s2', [('Sword_Attack', 0, 0.5)], 6, 'fb'),
        ('tired', [('Crouch_Idle_Loop', 0, 0.7)], 3, 'fb'), DIE]),
    'frostQueen': dict(px=100, anims=[
        ('idle', [('Idle_Loop', 0, 1)], 6, 'fb', True),
        ('walk', [('Walk_Formal_Loop', 0, 1)], 8, 'fb', True),
        ('a1', [('Punch_Cross', 0, 0.7)], 6, 'fb'),
        ('a2', [('TreeChopping_Loop', 0.6, 1.0), ('TreeChopping_Loop', 0.0, 0.34)], 7, 'fb'),
        ('s1', [('Sword_Attack', 0, 0.5)], 6, 'fb'),
        ('s2', [('Spell_Simple_Enter', 0, 1)], 5, 'fb'),
        ('tired', [('Crouch_Idle_Loop', 0, 0.7)], 3, 'fb'), DIE]),
    'fallenKing': dict(px=100, frame=(840, 700, 220), anims=[
        ('idle', [('Sword_Idle', 0, 1)], 6, 'fb', True),
        ('walk', [('Walk_Loop', 0, 1)], 8, 'fb', True),
        ('a1', [('Sword_Regular_A', 0, 0.72)], 6, 'fb'),
        ('a2', [('Sword_Dash', 0, 0.62)], 6, 'fb'),
        ('s1', [('NinjaJump_Start', 0, 0.5)], 4, 'fb'),
        ('land', [('NinjaJump_Land', 0, 0.45)], 4, 'fb'),
        ('s2', [('Sword_Heavy_Combo', 0.08, 0.66)], 9, 'fb'),
        ('tired', [('Jump_Land', 0.18, 0.4)], 3, 'fb'), DIE]),
    'riftLord': dict(px=100, anims=[
        ('idle', [('Idle_Loop', 0, 1)], 6, 'fb', True),
        ('walk', [('Zombie_Walk_Fwd_Loop', 0, 1)], 8, 'fb', True),
        ('a1', [('Punch_Cross', 0, 0.7)], 6, 'fb'),
        ('a2', [('Zombie_Scratch', 0, 0.62)], 7, 'fb'),
        ('s1', [('Spell_Simple_Enter', 0, 1)], 5, 'fb'),
        ('s2', [('Push_Loop', 0, 0.5)], 5, 'fb'),
        ('tired', [('Crouch_Idle_Loop', 0, 0.7)], 3, 'fb'), DIE]),
}


def frames():
    for a in SHEETS[BOSS]['anims']:
        for dk in a[3]:
            for i in range(a[2]):
                yield a, dk, i, os.path.join(TMP, f'{a[0]}_{dk}_{i}.png')


def shoot():
    d = {**R.BOSSES, **K.BOSSES}[BOSS]
    S = SHEETS[BOSS]
    H.FRAME_W, H.FRAME_H, H.FOOT = S.get('frame', (W, HH, FOOT))  # 장검이 긴 왕은 칸이 더 넓음 (data/bossArt.ts 의 frame 과 같아야 함)
    H.PXU = S['px']
    R.setup(1.0)
    R.load_actions({seg[0] for a in S['anims'] for seg in a[1]} | {d['anims'][0][1]})
    arm, weapon, grip = d['make']()
    act = H.find_action(d['anims'][0][1])
    H.play(arm, act, act.frame_range[0])
    bpy.context.view_layer.update()
    if weapon:
        H.attach_weapons(arm, [weapon], False, upright=grip == 'up')
        if grip != 'up':
            R.hold(arm, weapon, *((0.5, 0.86) if grip == 'long' else ()))
    R.steady()
    H.camera()
    os.makedirs(TMP, exist_ok=True)
    stare = [c for c in arm.pose.bones['Head'].constraints]
    keep = [c.influence for c in stare]
    for a, dk, i, path in frames():
        if ONLY and a[0] not in ONLY:
            continue
        loop = len(a) > 4 and a[4]
        t = i / a[2] if loop else i / max(1, a[2] - 1)
        total = sum(s[2] - s[1] for s in a[1])
        at = t * total
        for name, s0, s1 in a[1]:
            if at <= s1 - s0 + 1e-6:
                break
            at -= s1 - s0
        act = H.find_action(name)
        f0, f1 = act.frame_range
        arm.rotation_euler.z = C.FACE + math.radians(135 if dk == 'f' else 225)
        for c, k in zip(stare, keep):
            c.influence = 0.0 if a[0] == 'death' else k  # 쓰러질 때는 고개도 떨굼
        H.play(arm, act, f0 + (f1 - f0) * (s0 + at))
        bpy.context.view_layer.update()
        style.render_to(path)
        bpy.data.images.remove(bpy.data.images[os.path.basename(path)]) if os.path.basename(path) in bpy.data.images else None


def pack():
    size = 2048
    items = []
    for a, dk, i, path in frames():
        im = bpy.data.images.load(path)
        w, h = im.size
        px = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1].copy()
        bpy.data.images.remove(im)
        al = px[..., 3]
        if max(al[0].max(), al[-1].max(), al[:, 0].max(), al[:, -1].max()) > 0.2:
            print('CLIP', a[0], dk, i)
        ys, xs = np.where(al > 0.02)
        y0, y1, x0, x1 = max(0, ys.min() - 1), min(h, ys.max() + 2), max(0, xs.min() - 1), min(w, xs.max() + 2)
        items.append((f'{a[0]}_{dk}_{i}', px[y0:y1, x0:x1], x0, y0, w, h))
    items.sort(key=lambda t: -t[1].shape[0])
    pages = []  # [그림, 선반들[y, 높이, x], 장면들]
    for it in items:
        h, w = it[1].shape[:2]
        for pg in pages:
            sh = next((s for s in pg[1] if h <= s[1] and s[2] + w <= size), None)
            y = max((s[0] + s[1] + 1 for s in pg[1]), default=0)
            if not sh and y + h <= size:
                sh = [y, h, 0]
                pg[1].append(sh)
            if sh:
                break
        else:
            sh = [0, h, 0]
            pg = [np.zeros((size, size, 4), np.float32), [sh], []]
            pages.append(pg)
        x, y = sh[2], sh[0]
        sh[2] += w + 1
        pg[0][y:y + h, x:x + w] = it[1]
        pg[2].append({'filename': it[0], 'rotated': False, 'trimmed': True, 'sourceSize': {'w': it[4], 'h': it[5]},
                      'spriteSourceSize': {'x': int(it[2]), 'y': int(it[3]), 'w': w, 'h': h}, 'frame': {'x': x, 'y': y, 'w': w, 'h': h}})
    os.makedirs(OUT, exist_ok=True)
    tex = []
    for n, (canvas, shelves, fr) in enumerate(pages):
        used = min(size, int(max(s[0] + s[1] for s in shelves)) + 1)
        canvas = canvas[:used]
        im = bpy.data.images.new('page', size, used, alpha=True)
        im.pixels = canvas[::-1].ravel()
        im.file_format = 'WEBP'
        name = f'boss_{BOSS}_{n}.webp'
        p = os.path.join(OUT, name)
        im.filepath_raw = p
        im.save(quality=86)
        v = hashlib.md5(open(p, 'rb').read()).hexdigest()[:8]
        tex.append({'image': f'{name}?v={v}', 'format': 'RGBA8888', 'size': {'w': size, 'h': used}, 'scale': 1, 'frames': fr})
        print('PAGE', n, size, used, len(fr), os.path.getsize(p) // 1024, 'KB')
    with open(os.path.join(OUT, f'boss_{BOSS}.json'), 'w') as f:
        json.dump({'textures': tex}, f, separators=(',', ':'))


if 'pack' not in sys.argv:
    shoot()
if not ONLY or 'pack' in sys.argv or all(os.path.exists(p) for *_, p in frames()):
    pack()
print('DONE', BOSS)
