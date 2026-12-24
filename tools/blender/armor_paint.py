# 갑옷 그림 다듬기 (유저: 무기가 화려해지니 갑옷이 초라하다 → 사진처럼은 말고 디테일만)
# 이미 찍어 둔 몸·투구 그림을 재질(쇠·금·붉은 천·가죽·검은 천·살)로 나눠, 홈은 어둡게 모서리는 밝게 다시 칠한다.
import os, sys
import numpy as np
sys.path.insert(0, os.environ.get('SKIN_DIR', os.path.dirname(os.path.abspath(__file__))))
import weapon_skin as K

RAMP = {  # 어두운 곳 → 밝은 곳 색 (단계별)
    'steel': {0: [(.03, .03, .035), (.2, .2, .21), (.5, .5, .5), (.85, .83, .8)],
              1: [(.018, .014, .012), (.112, .093, .078), (.27, .23, .195), (.58, .5, .42)],
              2: [(.014, .013, .015), (.108, .102, .105), (.29, .278, .278), (.72, .69, .65)],
              3: [(.014, .013, .018), (.11, .106, .12), (.31, .3, .32), (.8, .77, .72)]},
    'gold': [(.035, .018, .008), (.17, .1, .04), (.42, .28, .115), (.86, .68, .4)],
    'red': [(.024, .005, .006), (.1, .013, .015), (.23, .032, .028), (.44, .12, .085)],
    'leather': [(.022, .013, .009), (.105, .06, .036), (.26, .16, .095), (.6, .43, .29)],
    'cloth': {0: [(.012, .012, .016), (.07, .068, .08), (.19, .18, .2), (.42, .4, .42)],
              1: [(.011, .009, .008), (.056, .042, .034), (.15, .113, .088), (.38, .3, .235)],
              2: [(.013, .012, .015), (.07, .066, .074), (.19, .18, .195), (.44, .42, .43)],
              3: [(.013, .012, .016), (.075, .07, .082), (.2, .19, .21), (.46, .44, .46)]},
}
POS = np.array([0, .34, .7, 1.0])


def blur(a, n):
    """둥글게 번지기 (n번)"""
    for _ in range(n):
        p = np.pad(a, [(1, 1), (1, 1)] + [(0, 0)] * (a.ndim - 2), mode='edge')
        a = (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:] + 2 * p[1:-1, 1:-1]) / 6
    return a


def wide(a, m, r):
    """m 안에서만 평균 (반지름 r, 네모 두 번)"""
    def box(q):
        for ax in (0, 1):
            c = np.cumsum(np.pad(q, [(r + 1, r) if i == ax else (0, 0) for i in range(2)]), ax)
            q = (np.take(c, range(2 * r + 1, c.shape[ax]), ax) - np.take(c, range(0, c.shape[ax] - 2 * r - 1), ax)) / (2 * r + 1)
        return q
    n, d = a * m, m
    for _ in range(2):
        n, d = box(n), box(d)
    return n / np.maximum(d, 1e-4)


def step(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def grain():
    """재질 무늬 (반복 타일): 쇠의 우묵한 자국 + 긁힌 자국, 천의 결, 가죽의 잔주름"""
    n, g = 384, np.random.default_rng(11)
    def noise(r):
        a = g.normal(size=(n, n))
        F = np.fft.rfft2(a)
        y, x = np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]
        a = np.fft.irfft2(F * np.exp(-((x * x + y * y) * (r * 4.4) ** 2)), (n, n))
        return a / a.std()
    dent = noise(5) * .5 + noise(2.2) * .4 + noise(1) * .25
    scr = np.zeros((n, n))
    for _ in range(150):
        x, y, a, l = g.uniform(0, n), g.uniform(0, n), g.normal(.9, .45) * g.choice([-1, 1]), g.uniform(8, 34)
        t = np.linspace(0, l, int(l * 2))
        w = np.sin(t / l * np.pi) * g.uniform(.4, 1)
        X, Y = (x + np.sin(a) * t).astype(int) % n, (y + np.cos(a) * t).astype(int) % n
        scr[Y, X] = np.minimum(scr[Y, X], -w)
        scr[(Y + 1) % n, X] = np.maximum(scr[(Y + 1) % n, X], w * .8)
    yy, xx = np.mgrid[0:n, 0:n]
    weave = np.sin(xx * 6.283 / 6) * np.sin(yy * 6.283 / 6) * .5 + noise(1.2) * .3 + noise(6) * .5
    hide = np.abs(noise(1.8)) * -.7 + noise(5) * .5 + .4
    return {'hide': noise(3.5), 'steel': dent * .1 + scr * .22, 'gold': dent * .04, 'cloth': weave * .035, 'red': weave * .05 + noise(8) * .04, 'leather': hide * .07}


GRAIN = None


def local(parts, k, s):
    """부위(몸통·두 팔·두 다리)마다 중심과 기울기를 재서, 무늬가 몸을 따라 움직이게 하는 좌표"""
    h, w = k.shape
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    U, V = xx / s, yy / s
    if parts is None:
        parts = np.zeros((h, w, 3), np.float32)
        parts[..., 0] = 1
    tor = (parts[..., 0] > .5) & k
    cx = xx[tor].mean() if tor.sum() > 20 else xx[k].mean()
    jobs = [(tor, 0)]
    for ch in (1, 2):
        q = (parts[..., ch] > .5) & k
        jobs += [(q & (xx < cx), 100 * ch), (q & (xx >= cx), 100 * ch + 50)]
    for q, seed in jobs:
        if q.sum() < 30:
            continue
        x, y = xx[q], yy[q]
        mx, my = x.mean(), y.mean()
        a = .5 * np.arctan2(2 * ((x - mx) * (y - my)).mean(), ((x - mx) ** 2).mean() - ((y - my) ** 2).mean())  # 긴 쪽 방향
        a = a - np.pi / 2 if a > 0 else a + np.pi / 2  # 세로에서 벗어난 각도
        c, d = np.cos(a), np.sin(a)
        U[q] = ((x - mx) * c + (y - my) * d) / s + 190 + seed
        V[q] = (-(x - mx) * d + (y - my) * c) / s + 190 + seed * 1.7
    return U, V


def ramp(name, look, v):
    r = RAMP[name]
    r = np.array(r[look] if isinstance(r, dict) else r)
    v = np.clip(v, 0, 1)
    return np.stack([np.interp(v, POS, r[:, i]) for i in range(3)], -1)


def facet(x, w, soft):
    """부드러운 명암을 몇 개의 평평한 면으로 (둥근 느낌 → 각진 판)"""
    t = x / w
    i = np.floor(t)
    return (i + step(t - i, .5 - soft, .5 + soft)) * w


def paint(im, look, s, helm=False, head=None, parts=None):
    """im = 한 장면 (색·투명도), s = 그림 크기 비율 (게임 1, 초상화 2), head = 얼굴 자리"""
    al = im[..., 3]
    rgb = im[..., :3]
    m = (al > .5).astype(np.float32)
    if m.sum() < 30:
        return im
    L = rgb.max(-1)
    line = (L < .05) & (K.inside(al > .5, 3) < 3)  # 바깥 외곽선은 그대로
    k = (m > 0) & ~line
    c = (rgb.max(-1) - rgb.min(-1)) / np.maximum(L, .02)
    gr, br = rgb[..., 1] / np.maximum(rgb[..., 0], .02), rgb[..., 2] / np.maximum(rgb[..., 0], .02)
    # 재질 나누기 (0~1 로 부드럽게)
    n1 = wide(np.where(k, L, 0), k.astype(np.float32), 3 * s)
    c = np.where(br > 1, 0, c)  # 푸른 쪽은 그냥 쇠
    col = step(c, *((.38, .52) if look > 2 or helm else (.3, .42))) * step(L, .035, .07)
    yel = gr + .58 * c  # 따뜻한 빛을 받은 쇠·가죽은 1 안팎, 금테만 1.06 이상
    gold = step(yel, 1.02, 1.055) * step(c, .18, .3) * step(L, .12, .2)
    col = np.maximum(col, gold)
    red = col * (1 - step(gr, .42, .52)) * (1 - gold)
    brown = np.clip(col - gold - red, 0, 1)
    neu = np.clip(1 - col, 0, 1)
    dark = neu * (1 - step(n1, .055, .1)) * (0 if helm else 1)
    steel = np.clip(neu - dark, 0, 1)
    W = {'gold': gold, 'red': red, 'leather': brown, 'cloth': dark, 'steel': steel}
    skin = np.zeros(L.shape)
    if head is not None:
        skin = head * k
    lv = {'gold': (.42, .52), 'red': (.2, .55), 'leather': (.2, .5), 'cloth': (.035, .42), 'steel': (.33, .44)}
    tot = np.zeros(rgb.shape)
    kk = k.astype(np.float32)
    global GRAIN
    if GRAIN is None:
        GRAIN = grain()
    U, V = local(parts, k, s)
    U, V = (U * 2).astype(int) % 384, (V * 2).astype(int) % 384
    fine = L - wide(L, kk, 2 * s)
    Ls = wide(L, kk, s)
    mid = L - wide(L, kk, 5 * s)
    # 가장자리의 가는 빛 (한 줄만, 군데군데 닳아 끊김). 도톰해 보이는 넓은 빛은 쓰지 않음
    rim = np.zeros(L.shape)
    for q in ([kk] if parts is None else [kk * (parts[..., i] > .5) for i in range(3)]):
        rim += q * np.clip(q - np.roll(np.roll(q, s, 0), s, 1), 0, 1)
    thin = L - blur(L, s)
    worn = step(GRAIN['hide'][V, U], -.35, .55)
    for n, w in W.items():
        if w.max() < .05:
            continue
        ww = kk * np.clip(w, 0, 1)
        base = (L * ww).sum() / max(ww.sum(), 1)
        a, tgt = lv[n]
        if n == 'steel':
            tgt += (0, -.03, .02, .04)[look] + (.05 if helm else 0)
        sc = tgt / max(base, a * .4)
        q = (Ls if n == 'cloth' else L) * sc  # 어두운 천은 자글거려서 살짝 뭉갠 뒤 밝힘
        big = wide(q, ww + 1e-3 * kk, 9 * s)
        gr_ = GRAIN[n][V, U] * (1 if s > 1 else .8)
        if n in ('steel', 'gold'):
            form = wide(q, kk, s)
            form = tgt + (big - tgt) * .5 + (form - big) * 1.25
            v = facet(form + gr_ * .35, .17, .1) * .8 + form * .2 + (q - wide(q, kk, s)) * .8 + gr_ * .7
            v = np.where(v > tgt, tgt + .24 * np.tanh((v - tgt) / .27), tgt - .42 * np.tanh((tgt - v) / .36))
            e = step(thin * sc, .025, .1)
            e = e * .45 + np.minimum(blur(e, 1) * 1.25, 1) * .55
            r = rim * .5 + blur(rim, 1) * .7
            v = v + (e * (.14 + .24 * worn) + r * (.05 + .24 * worn)) * (1 if s > 1 else .8) - step(-thin * sc, .03, .12) * .15
        else:
            fi = fine * sc * (.25 if n == 'cloth' else .9)
            v = tgt + (big - tgt) * .7 + (q - big) * .95 + fi + mid * sc * .3 + gr_ * 1.3 + rim * .1
            v = np.where(v > tgt, tgt + .3 * np.tanh((v - tgt) / .34), tgt - .42 * np.tanh((tgt - v) / .42))
        # 재질끼리 맞닿은 곳: 위쪽은 빛, 아래쪽은 그늘 (판이 도톰해 보이게)
        mm = blur((ww > .5).astype(np.float32), 1)
        d = s
        up = np.clip(mm - np.roll(np.roll(mm, d, 0), d // 2, 1), 0, 1)
        dn = np.clip(mm - np.roll(np.roll(mm, -d, 0), -(d // 2), 1), 0, 1)
        v = v + up * (.1 if n in ('steel', 'gold') else .05) - dn * .24
        tot += ramp(n, look, v) * np.clip(w, 0, 1)[..., None]
    tot /= np.maximum(sum(W.values()), .05)[..., None]
    sk = np.clip(rgb * 1.05 + (fine * 1.4 + mid * .5)[..., None] * np.array([1.1, .85, .7]), 0, 1)
    tot = tot * (1 - skin[..., None]) + sk * skin[..., None]
    out = im.copy()
    kb = blur(kk, 1)[..., None] * (al > .02)[..., None]
    kb = np.where(k[..., None], np.maximum(kb, .75), 0)
    out[..., :3] = np.clip(rgb * (1 - kb) + tot * kb, 0, 1)
    return out


def run(cls, layers, src, out):
    """그림판 한 장씩: 자리·이름은 그대로 두고 색만 다시 칠함"""
    K.HEROES = src
    for ly in layers:
        n = f'hero_{cls}_{ly}'
        px, F = K.atlas(n)
        o = px.copy()
        body, look = 'body' in ly, int(ly[-1])
        mk = K.atlas(f'hero_{cls}_{ly.replace("body", "mask")}') if body else None
        for f, r in F.items():
            b = r['frame']
            im = K.frame((px, F), f)
            s = 2 if ly.startswith('p_') else 1
            head = parts = None
            if body:
                m = K.frame(mk, f)
                if m.shape[0] < im.shape[0]:
                    m = m.repeat(2, 0).repeat(2, 1)
                parts = m[..., :3]
                head = blur(((parts.max(-1) < .3) & (m[..., 3] > .3)).astype(np.float32), 1)
            q = paint(im, look, s, helm=not body, head=head, parts=parts)
            x, y = r['spriteSourceSize']['x'], r['spriteSourceSize']['y']
            o[b['y']:b['y'] + b['h'], b['x']:b['x'] + b['w']] = q[y:y + b['h'], x:x + b['w']]
        K.save(os.path.join(out, n + '.png'), o)
        print('OK', n, len(F), flush=True)


if __name__ == '__main__':
    # blender -t 1 --background --factory-startup --python armor_paint.py -- 직업 body1,helm1,p_body1 <원본 폴더> <출력 폴더>
    # 원본 = 다듬기 전 그림: git show 498f08c:public/art/heroes/<파일>  (이미 다듬은 그림에 또 칠하면 안 됨)
    a = sys.argv[sys.argv.index('--') + 1:]
    run(a[0], a[1].split(','), a[2], a[3])
