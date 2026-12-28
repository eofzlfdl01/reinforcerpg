# 다섯 직업의 갑옷 입은 몸·투구 그림을 모든 장면에 대해 만듦 (칠하기·덧입히기·부위 지도까지 한 번에)
#   성기사 = 맨몸 그림 위에 3D 강철판(chest_make) + 앞천(class_gear)   나머지 = 옛 갑옷 그림을 다시 칠함(body_paint) + 직업 장식(class_gear) / 마법사 로브
# blender -t 1 --background --factory-startup --python hero_make.py -- <직업> <game|portrait> <body|helm> <원본 그림 폴더> <출력 폴더> [장면,… (시험용)]
#   원본 그림 = git show 498f08c:public/art/heroes/hero_<직업>_[p_]{body0..3,mask0..3}.{png,json}  (칠한 그림을 또 칠하지 말 것)
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import weapon_skin as K
import armor_paint as P
import helm_make as H
import body_paint as B
import class_gear as G
import class_helms as HM

LOOKS = (1, 2, 3)
HP = json.load(open(os.path.join(HERE, 'head_poses.json')))


def views(cls, port):
    """그림 이름 → (자세 이름, 카메라 각도)"""
    return {f: (n, yaw) for n in HP[cls] if (n[:2] == 'p:') == port for f, yaw in K.views(n, port)}


def motion(f, port, n):
    """장면마다 자락의 흔들림, 뒤로 끌림, 바람, 물결 위치. 되풀이되는 장면은 처음과 끝이 이어지게"""
    a, _, i = f.split('_')
    i = int(i)
    t = i / n
    w = 2 * np.pi * t
    q = np.sin(np.pi * min(1, i / max(n - 1, 1)))
    return {'idle': (.6 * np.sin(w), 1. + .3 * np.sin(w + 1), .5 + .12 * np.sin(w + .6), .6 + w),
            'walk': (-1.5 + .8 * np.sin(2 * w), 5., 1. + .12 * np.sin(w), 2. + 2 * w),
            'attack': (-1.4 * q, 1. + 2.6 * q, .5 + .4 * q, .6 + 4 * t),
            'cast': (.6 * np.sin(w), 1.5, .62, .6 + w), 'hit': (1.6 * q, 2., .7, 1.4 + 2 * t),
            'leap': (-1.2 * q, 1. + 4.5 * q, .5 + .6 * q, 1 + 4 * t), 'smash': (-1. * q, 1. + 3. * q, .5 + .4 * q, .6 + 4 * t),
            'spin': (-1.6, 3.5, 1.05, 1 + w), 'death': (1.2 * q, 1.4, .6 * (1 - t) + .15, .6 + 3 * t)}.get(a, (0., 1., .5, .6))


def neck_at(cls, nm, yaw, port, pad):
    q = HP[cls][nm]
    sc, o, tilt = (164., (200 + pad, 432 + pad), 78) if port else (82., (160 + pad, 248 + pad), 60)
    n = K.cam(tilt, yaw) @ (np.array(q['R']) @ np.array([0, .01, -.19]) + np.array(q['P']))
    return np.array([o[0] + sc * n[0], o[1] - sc * n[1]])


def pack(name, items, out, wide=2048):
    """K.pack 과 같되 폭을 고를 수 있음 (절반 크기 부위 지도는 1024)"""
    items = sorted(items, key=lambda it: -it[1].shape[0])
    x = y = shelf = 0
    place = []
    for it in items:
        h, w = it[1].shape[:2]
        if x + w > wide:
            y, x, shelf = y + shelf, 0, 0
        place.append((it, x, y))
        x, shelf = x + w, max(shelf, h)
    cv = np.zeros((y + shelf, wide, 4), np.float32)
    meta = {}
    for (n, c, ox, oy, fw, fh), px, py in place:
        h, w = c.shape[:2]
        cv[py:py + h, px:px + w] = c
        meta[n] = {'frame': {'x': px, 'y': py, 'w': w, 'h': h}, 'rotated': False, 'trimmed': True, 'spriteSourceSize': {'x': int(ox), 'y': int(oy), 'w': w, 'h': h}, 'sourceSize': {'w': fw, 'h': fh}}
    K.save(os.path.join(out, name + '.png'), cv)
    json.dump({'frames': meta, 'meta': {'image': name + '.png', 'size': {'w': wide, 'h': y + shelf}, 'scale': '1' if wide > 1024 else '0.5'}}, open(os.path.join(out, name + '.json'), 'w'), separators=(',', ':'))
    print('ATLAS', name, wide, y + shelf, len(meta), flush=True)


def half(m):
    a = m[..., 3:].reshape(m.shape[0] // 2, 2, m.shape[1] // 2, 2, 1)
    c = m[..., :3].reshape(m.shape[0] // 2, 2, m.shape[1] // 2, 2, 3)
    q = a.mean((1, 3))
    return np.concatenate([(c * a).mean((1, 3)) / np.maximum(q, 1e-3), q], -1)


def paint_map(parts, alpha):
    m = np.zeros(alpha.shape + (4,), np.float32)
    for i, p in enumerate(parts):
        m[p, i] = 1
    m[..., 3] = alpha > .5
    return m


def dress(cls, f, port, src, looks, count):
    """한 장면의 1·2·3번 갑옷 → {단계: (그림, 부위 지도)}, 둘레"""
    pad, s = (60, 2) if port else (40, 1)
    p = 'p_' if port else ''
    nm, yaw = views(cls, port)[f]
    mv = motion(f, port, count[f.rsplit('_', 1)[0]])
    lay = lambda n, l: H.layer(src, f'hero_{cls}_{p}{n}{l}', f, pad if n == 'body' or not port else pad // 2)
    up = lambda m: m.repeat(2, 0).repeat(2, 1) if port else m
    # 몸이 있는 자리만 잘라서 계산 (빈 칸이 많아 훨씬 빠름)
    a = sum(lay('body', l)[..., 3] for l in ((0,) if cls == 'paladin' else range(4))) > .02
    ys, xs = np.nonzero(a.any(1))[0], np.nonzero(a.any(0))[0]
    g = (78 if cls == 'archer' else 44) * s
    y0, x0 = (max(0, v[0] - g) // 2 * 2 for v in (ys, xs))
    y1, x1 = (min(n, v[-1] + g) // 2 * 2 for v, n in ((ys, a.shape[0]), (xs, a.shape[1])))
    dress.cut = (y0, x0)  # hero_parts 가 자리를 맞출 때 씀
    cut = lambda z: z[y0:y1, x0:x1].copy()
    def full(z):
        o = np.zeros(a.shape + (4,), np.float32)
        o[y0:y1, x0:x1] = z
        return o
    neck = neck_at(cls, nm, yaw, port, pad) - (x0, y0)
    out = {}
    if cls == 'paladin':
        import chest_make as CM
        b0, m0 = cut(lay('body', 0)), cut(up(lay('mask', 0)))
        for l in looks:
            gear = (lambda res, leg, tor, arm, n: G.paladin(res, l, leg, tor, arm, n, s, yaw, mv)) if l > 1 else None
            r, parts = CM.wear(f, l, b0, m0, pad, gear, (y0, x0))
            out[l] = full(r), full(paint_map(parts, r[..., 3]))
        return out, pad
    L = [cut(lay('body', l)) for l in range(4)]
    M = [cut(up(lay('mask', l))) for l in range(4)]
    prev = None
    for l in range(1, max(looks) + 1):
        now = B.paint(cls, l, L, M[l], s, yaw, prev).astype(np.float32)
        prev = now
        if l not in looks:
            continue
        res = now.copy()
        al = res[..., 3] > .5
        q = [(M[l][..., j] * (M[l][..., 3] > .3) > .5) & al for j in range(3)]
        if l > 1 and al.sum() > 60 * s * s:
            if cls == 'mage':
                res = B.paint(cls, l, L, M[l], s, yaw, prev=out_prev, neck=neck, move=(mv[0] * 1.6, mv[1])).astype(np.float32)
            else:
                own = (np.abs(L[0] - L[l])[..., :3].max(-1) < .022) & al if cls == 'berserker' else None
                getattr(G, cls)(res, l, q[2], q[0], q[1], neck, s, yaw, mv, own)
        out_prev = now
        ch = (np.abs(res[..., :3] * res[..., 3:] - now[..., :3] * now[..., 3:]).max(-1) > .045) & (res[..., 3] > .5) & ~q[1]
        mk = M[l].copy()
        mk[..., 3] = np.where(res[..., 3] > .5, 1, mk[..., 3])
        low = K.grow(q[2], 2 * s) | ~al  # 다리를 덮은 자락과 새로 튀어나온 곳만
        ch &= low & (res[..., :3].max(-1) > .02)
        mk[ch] = (1, 0, 0, 1)
        mk[(res[..., 3] > .5) & ~al & ~ch] = (0, 0, 0, 1)
        out[l] = full(res), full(mk)
    return out, pad


def bodies(cls, port, src, out, frames=None, looks=LOOKS):
    V = views(cls, port)
    count = {}
    for f in V:
        k = f.rsplit('_', 1)[0]
        count[k] = count.get(k, 0) + 1
    im, mk = {l: [] for l in looks}, {l: [] for l in looks}
    for f in V:
        if frames and f not in frames:
            continue
        r, pad = dress(cls, f, port, src, looks, count)
        for l in looks:
            im[l].append(K.crop(f, r[l][0], pad))
            mk[l].append(K.crop(f, half(r[l][1]) if port else r[l][1], pad // 2 if port else pad))
    p = 'p_' if port else ''
    for l in looks:
        pack(f'hero_{cls}_{p}body{l}', im[l], out)
        pack(f'hero_{cls}_{p}mask{l}', mk[l], out, 1024 if port else 2048)


def ahead(cls, f, port, src, pad, R, T, C, o, sc):
    """팔·몸이 머리보다 앞인 자리 (투구를 비움): 맨몸 그림에서 머리통 자리 안에 팔이 보이면 그 팔 전체"""
    s = 2 if port else 1
    p = 'p_' if port else ''
    b, m = H.layer(src, f'hero_{cls}_{p}body0', f, pad), H.layer(src, f'hero_{cls}_{p}mask0', f, pad // s)
    if port:
        m = m.repeat(2, 0).repeat(2, 1)
    al = b[..., 3] > .5
    t, g, _ = [(m[..., j] * (m[..., 3] > .3) > .5) & al for j in range(3)]
    r = np.random.default_rng(1).normal(size=(9000, 3))
    r /= np.linalg.norm(r, axis=1)[:, None]
    q = (r * np.random.default_rng(2).random((9000, 1)) ** .33 * np.array([.08, .1, .108]) + (0, -.004, -.02)) @ R.T + T
    q = q @ C.T
    x, y = (o[0] + sc * q[:, 0]).astype(int), (o[1] - sc * q[:, 1]).astype(int)
    ok = (x >= 0) & (y >= 0) & (x < al.shape[1]) & (y < al.shape[0])
    inn = np.zeros(al.shape, bool)
    inn[y[ok], x[ok]] = True
    inn = ~K.grow(~K.grow(inn, 1), 2)
    h = np.zeros(al.shape, bool)
    for part, reach in ((g, 60), (t, 9)):
        c = part & inn
        if c.sum() < 9 * s * s:
            continue
        for _ in range(reach * s):
            n = K.grow(c, 1) & part
            if n.sum() == c.sum():
                break
            c = n
        h |= c
    f_ = (h | K.grow(h, s) & (b[..., :3].max(-1) < .04) & al).astype(np.float32)
    f_ = (f_ + np.roll(f_, 1, 0) + np.roll(f_, -1, 0) + np.roll(f_, 1, 1) + np.roll(f_, -1, 1)) / 5
    return np.clip(f_ * 2 - .5, 0, 1)


def helms(cls, port, src, out, frames=None, looks=LOOKS, pad=80):
    sc, o, sz, tilt = (164., (200, 432), (400, 480), 78) if port else (82., (160, 248), (320, 340), 60)
    o = (o[0] + pad, o[1] + pad)
    D = {l: getattr(HM, f'{cls}{l}')().done(l) for l in looks} if cls != 'paladin' else {l: H.points(getattr(H, f'helm{l}')(), l, 1.7e6 if port else 9e5) for l in looks}
    items = {l: [] for l in looks}
    for f, (nm, yaw) in views(cls, port).items():
        if frames and f not in frames:
            continue
        q = HP[cls][nm]
        R, T, C = np.array(q['R']), np.array(q['P']), K.cam(tilt, yaw)
        keep = 1 - ahead(cls, f, port, src, pad, R, T, C, o, sc)
        size = (sz[0] + 2 * pad, sz[1] + 2 * pad)
        for l in looks:
            a = (R, T, C, o, sc, size, 3 if port else 4, 0. if port else .06)
            im = (H.draw(D[l], *a) if cls == 'paladin' else HM.draw(D[l], cls, *a, HM.FIT[cls], HM.HEAD[cls])).astype(np.float32)
            im[..., 3] *= keep
            items[l].append(K.crop(f, im, pad))
    for l in looks:
        pack(f'hero_{cls}_{"p_" if port else ""}helm{l}', items[l], out)


if __name__ == '__main__' and '--' in sys.argv:
    a = sys.argv[sys.argv.index('--') + 1:]
    P.GRAIN = P.GRAIN or P.grain()
    (bodies if a[2] == 'body' else helms)(a[0], a[1] == 'portrait', a[3], a[4], a[5].split(',') if len(a) > 5 else None)
