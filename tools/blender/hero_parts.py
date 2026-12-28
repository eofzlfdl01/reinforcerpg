# 갑옷·바지·장갑·신발이 따로 바뀌게 하는 부위 이름표 (유저 12-28: 갑옷만 입어도 온몸이 바뀌고 바지까지 반짝인다)
#   몸 그림의 점마다 어느 장비인지 번호를 매긴다. 0 = 없음, 1 = 갑옷, 2 = 장갑, 3 = 바지, 4 = 신발, 5 = 머리(모습은 갑옷을 따라가지만 빛은 안 남)
#   허리 아래로 늘어진 것(가죽·찢어진 자락·잎사귀 갑옷·로브 자락)은 바지, 목도리·어깨 망토는 갑옷.
#   그림은 몸 그림 묶음과 똑같은 자리(같은 json)라 점끼리 바로 맞는다 → public/art/heroes/hero_<직업>_[p_]part<모습>.png
# 네 직업: 옛 부위 지도(허리 선이 깨끗함) + hero_make 를 다시 돌리며 자락이 그려진 자리를 받아 적음
#   blender -t 1 --background --factory-startup --python hero_parts.py -- <직업> <game|portrait> <원본 폴더(498f08c)> <지금 그림 폴더> <출력 폴더> [장면,…]
# 수호기사: paladin_bake.py 의 parts 로 (3D 물체마다 부위를 앎)
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import weapon_skin as K
import armor_paint as P
import helm_make as H
import body_paint as B
import class_gear as G
import mage_robe as R
import hero_make as M

ARMOR, GLOVES, PANTS, BOOTS = 1, 2, 3, 4
COL = np.array([(0, 0, 0), (255, 0, 0), (0, 255, 0), (0, 0, 255), (255, 255, 0), (255, 0, 255)], np.float32) / 255
REC = {}
NOW = [0]


def note(tag, m):
    REC.setdefault((tag, NOW[0]), []).append(m.copy())


def hook():
    """자락을 그리는 곳마다 그려진 자리를 받아 적기 (그림은 그대로)"""
    lay0, skirt0, cape0, tufts0, arch0 = G.Low.lay, R.skirt, R.cape, B.tufts, G.archer

    def lay(g, res, keep, shade=.5):
        a = res[..., 3] > .5
        on = lay0(g, res, keep, shade)
        note('low', on[0] | (res[..., 3] > .5) & ~a)
        REC['after'] = [res.copy()]
        return on

    def fur(res, F, ok, s, mat, seed, keep, size=1.):
        a = res[..., 3] > .5
        fur0(res, F, ok, s, mat, seed, keep, size)
        r = LAST.pop('t', None)
        if r is not None:
            note('low', (P.blur(r[1], 1) > .42) & ~keep | (res[..., 3] > .5) & ~a)

    def tufts(*a, **k):
        LAST['t'] = r = tufts0(*a, **k)
        return r

    def cape(*a, **k):
        LAST['cape'] = True
        return cape0(*a, **k)

    def rlay(res, *a, **k):
        al = res[..., 3] > .5
        hit = rlay0(res, *a, **k)
        if LAST.pop('cape', None):  # 어깨 망토 = 갑옷 (팔 위를 덮은 곳까지)
            NOW[0] = 3
            note('up', hit | (res[..., 3] > .5) & ~al)
        return hit

    def skirt(res, *a, **k):
        NOW[0] = 3 if a[7] > .8 else 2  # 자락 길이로 단계를 앎
        al = res[..., 3] > .5
        hit = skirt0(res, *a, **k)
        note('low', (res[..., 3] > .5) & ~al | (hit if hit is not None else False) | a[4] & ~a[3] & ~a[2])  # 앞에 늘어진 가운데 천도 바지
        return hit

    def archer(res, *a, **k):
        NOW[0] = a[0]
        on = arch0(res, *a, **k)
        q = REC['after'][0]
        note('up', (np.abs(res[..., :3] * res[..., 3:] - q[..., :3] * q[..., 3:]).max(-1) > .012) | (res[..., 3] > .5) & (q[..., 3] <= .5))
        return on
    def bers(res, *a, **k):
        NOW[0] = a[0]
        return bers0(res, *a, **k)

    def nec(res, *a, **k):
        NOW[0] = a[0]
        return nec0(res, *a, **k)
    LAST = {}
    bers0, nec0 = G.berserker, G.necromancer
    G.berserker, G.necromancer = bers, nec
    fur0, rlay0 = G.fur, R.lay
    R.lay, R.cape = rlay, cape
    G.Low.lay, G.fur, B.tufts, G.archer = lay, fur, tufts, archer
    B.R_.skirt = R.skirt = skirt


def fill(lab, al):
    """번호 없는 점(검은 윤곽선·새로 튀어나온 곳)은 가장 가까운 부위로"""
    lab = lab.copy()
    for _ in range(90):
        m = al & (lab == 0)
        if not m.any():
            break
        best, cnt = np.zeros(lab.shape, np.int8), np.zeros(lab.shape, np.int8)
        N = [np.roll(lab, (dy, dx), (0, 1)) for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (1, -1), (-1, 1), (-1, -1))]
        for v in (5, 1, 2, 3, 4):
            c = sum((n == v).astype(np.int8) for n in N)
            q = c > cnt
            best[q], cnt[q] = v, c[q]
        lab[m] = best[m]
    return lab


def tidy(lab, al, s):
    """부위 가장자리에 실처럼 남은 자투리는 옆 부위로 (허리 아래로 갑옷 실오라기가 늘어지지 않게)"""
    lab = lab.copy()
    core = {v: K.grow(~K.grow(~(lab == v), s), s + 1) for v in (5, 1, 2, 3, 4)}
    for v, k in core.items():
        lab[(lab == v) & ~k] = 0
    return fill(lab, al)


def spread(seed, m):
    """seed 에서 m 안으로 이어진 곳 전부"""
    a = seed & m
    while True:
        b = K.grow(a, 1) & m
        if (b == a).all():
            return a
        a = b


def no_islands(lab, al):
    """바지에 둘러싸여 외딴 섬처럼 남은 갑옷 조각은 바지로 (바지를 벗으면 허공에 뜸)"""
    left, parts = lab == ARMOR, []
    while left.any():
        one = np.zeros(lab.shape, bool)
        one.flat[np.argmax(left)] = True
        c = spread(one, left)
        parts.append(c)
        left = left & ~c
    big = max((c.sum() for c in parts), default=0)
    lab = lab.copy()
    for c in parts:
        ring = K.grow(c, 1) & ~c & al
        if c.sum() < big * .25 and (lab[ring] == PANTS).mean() > .8:
            lab[c] = PANTS
    return lab


def boots_of(leg, tor):
    """신발 자리: 허리에서 다리 끝까지의 62% 아래 (body_paint 가 장화 가죽을 칠한 곳과 같음)"""
    if leg.sum() < 40:
        return np.zeros(leg.shape, bool)
    ty, tx = np.nonzero(leg)
    hy, hx = (np.nonzero(tor)[i].mean() if tor.any() else 0 for i in (0, 1))
    far = np.hypot(np.arange(leg.shape[0])[:, None] - hy, np.arange(leg.shape[1])[None] - hx)
    return leg & (far > np.percentile(far[ty, tx], 97) * .62)


def label(cls, f, l, port, src, now, res, low=(), high=()):
    """한 장면 한 모습의 부위 번호 (res = 지금 게임 그림)"""
    pad = 60 if port else 40
    p = 'p_' if port else ''
    m = H.layer(src, f'hero_{cls}_{p}mask{l}', f, pad // 2 if port else pad)
    if port:
        m = m.repeat(2, 0).repeat(2, 1)
    al = res[..., 3] > .02
    on = m[..., 3] > .3
    t, a, g = [(m[..., j] > .5) & on & al for j in range(3)]
    old = H.layer(src, f'hero_{cls}_{p}body{l}', f, pad)
    head = on & al & ~(t | a | g) & (old[..., :3].max(-1) > .05)
    lab = np.zeros(al.shape, np.int8)
    lab[t], lab[a], lab[g] = ARMOR, GLOVES, PANTS
    lab[boots_of(g, t)] = BOOTS
    if head.sum() > 20:  # 어깨 끝에 튄 점은 머리가 아님
        hy, hx = np.nonzero(head)
        far = np.hypot(np.arange(al.shape[0])[:, None] - np.median(hy), np.arange(al.shape[1])[None] - np.median(hx))
        head &= far < 2.4 * np.median(far[hy, hx])
        lab[head] = 5
    up = np.zeros(al.shape, bool)
    for q in high:
        up |= q
    lo = np.zeros(al.shape, bool)
    for q in low:
        lo |= q
    lab[lo & al] = PANTS
    lab[up & al] = ARMOR
    lab = no_islands(tidy(fill(lab, al), al, 2 if port else 1), al)
    if cls == 'mage' and l > 1:  # 허리띠 양옆의 빛나는 돌이 손목과 겹친 곳
        r, g_, b = (res[..., i] for i in range(3))
        gem = (b > .45) & (r > .4) & (g_ < .75 * b) & (lab == GLOVES)
        lab[K.grow(gem, 2) & (lab == GLOVES)] = ARMOR
    if cls == 'berserker' and l > 1:  # 팔에 새긴 문신은 갑옷(문신이 있는 모습)을 따라감 → 장갑만 꼈을 때 조각으로 안 남게
        r, g_, b = (res[..., i] for i in range(3))
        ink = (r > .1) & (r > 2.8 * g_) & (r > 2.8 * b) & (lab == GLOVES)
        lab[K.grow(ink, 1) & (lab == GLOVES)] = ARMOR
    return lab


def write(name, L, now, out):
    """몸 그림 묶음과 똑같은 자리에 번호 색으로"""
    j = json.load(open(os.path.join(now, name.replace('part', 'body') + '.json')))
    s = j['meta']['size']
    im = np.zeros((s['h'], s['w'], 4), np.float32)
    for f, (lab, pad) in L.items():
        q = j['frames'][f]
        a, b = q['frame'], q['spriteSourceSize']
        c = lab[b['y'] + pad:b['y'] + pad + a['h'], b['x'] + pad:b['x'] + pad + a['w']]
        im[a['y']:a['y'] + a['h'], a['x']:a['x'] + a['w'], :3] = COL[c]
        im[a['y']:a['y'] + a['h'], a['x']:a['x'] + a['w'], 3] = c > 0
    K.save(os.path.join(out, name + '.png'), im)
    print('PART', name, im.shape, len(L), flush=True)


def main(cls, port, src, now, out, frames=None):
    P.GRAIN = P.GRAIN or P.grain()
    hook()
    V = M.views(cls, port)
    count = {}
    for f in V:
        k = f.rsplit('_', 1)[0]
        count[k] = count.get(k, 0) + 1
    p, pad = ('p_', 60) if port else ('', 40)
    L = {l: {} for l in range(4)}
    diff = []
    for f in V:
        if frames and f not in frames:
            continue
        L[0][f] = label(cls, f, 0, port, src, now, H.layer(now, f'hero_{cls}_{p}body0', f, pad)), pad
        REC.clear()
        D = M.dress(cls, f, port, src, (1, 2, 3), count)[0]
        y0, x0 = M.dress.cut
        def big(q):
            z = np.zeros(D[1][0].shape[:2], bool)
            z[y0:y0 + q.shape[0], x0:x0 + q.shape[1]] = q
            return z
        for l in (1, 2, 3):
            r, res = D[l][0], H.layer(now, f'hero_{cls}_{p}body{l}', f, pad)
            diff.append(np.abs(r[..., :3] * r[..., 3:] - res[..., :3] * res[..., 3:]).max(-1).mean())
            L[l][f] = label(cls, f, l, port, src, now, res, [big(q) for q in REC.get(('low', l), [])], [big(q) for q in REC.get(('up', l), [])]), pad
        print('F', f, round(float(np.mean(diff[-3:])), 5), flush=True)
    print('DIFF', cls, port, max(diff), flush=True)
    for l in range(4):
        write(f'hero_{cls}_{p}part{l}', L[l], now, out)


if __name__ == '__main__' and '--' in sys.argv:
    a = sys.argv[sys.argv.index('--') + 1:]
    main(a[0], a[1] == 'portrait', a[2], a[3], a[4], a[5].split(',') if len(a) > 5 else None)
