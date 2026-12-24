# 마법사 로브 (유저: 갑옷 말고 법사처럼 촤라락, 마도학자 느낌)
# 어깨 망토 + 허리에서 발목까지 흐르는 긴 자락. 다리 부위 지도를 따라 자락을 드리우므로 어떤 동작에도 맞음.
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import weapon_skin as K
import armor_paint as P

SS = 3
CLOTH = [(.012, .009, .021), (.052, .037, .088), (.128, .092, .205), (.33, .26, .46)]
LINING = [(.006, .005, .01), (.026, .018, .038), (.06, .042, .085), (.13, .1, .17)]
SILVER = [(.04, .037, .05), (.2, .188, .235), (.45, .43, .5), (.86, .84, .92)]
RUNE = np.array((.5, .3, .9))
GLYPH = [[[int(c) for c in r] for r in g.split()] for g in (
    '010 111 010 010 101', '101 101 011 001 001', '110 101 110 100 100', '010 101 010 101 010', '111 001 010 100 111', '100 110 101 110 100', '011 100 010 001 110')]


def tone(r, v):
    r, v = np.array(r), np.clip(v, 0, 1)
    return np.stack([np.interp(v, P.POS, r[:, i]) for i in range(3)], -1)


def smooth(a, n):
    k = np.hanning(2 * n + 3)[1:-1]
    return np.convolve(np.pad(a, n, 'edge'), k / k.sum(), 'valid')


def runes(a, e, px):
    """띠를 따라간 거리 a, 띠 위에서 잰 높이 e (픽셀) → 룬 글자 자리"""
    cell = 5
    i, j = np.floor(a / px).astype(int), np.floor(e / px).astype(int)
    g = np.array(GLYPH)
    n = i // cell
    x = i - n * cell
    ok = (x < 3) & (j >= 0) & (j < 5)
    return ok & (g[(n * 5 + 2) % len(g), np.clip(4 - j, 0, 4), np.clip(x, 0, 2)] > 0)


def lay(res, col, cov, s, keep, shade=.55):
    """천을 몸 위에 얹기: 바깥 검은 선 + 아래로 드리운 그늘. keep = 천보다 앞에 있는 곳"""
    hit = (cov > .5) & ~keep
    if hit.any():
        hit = K.biggest(hit, 1, .12)  # 팔 옆으로 삐져나온 자투리는 버림
    k = res[..., 3] > .5
    sh = np.roll(P.blur(hit.astype(np.float32), s), 2 * s, 0) * (~hit & k & ~keep)
    res[..., :3] *= (1 - shade * sh)[..., None]
    e = K.grow(hit, s) & ~hit
    o = e & ~k
    res[e & k & ~keep, :3] *= .4
    res[o] = (.012, .012, .012, 1)
    res[hit, :3] = np.clip(col, 0, 1)[hit]
    res[hit, 3] = 1
    return hit


def axis(body, legs):
    """천이 떨어지는 쪽: 서 있으면 아래로, 누우면 다리 쪽으로"""
    b, l = (q / max(np.hypot(*q), 1e-3) for q in (body, legs))
    f = np.clip((np.degrees(np.arccos(np.clip(b[1], -1, 1))) - 32) / 34, 0, 1)
    a = np.array([0, 1.]) * (1 - f) + l * f
    return a / max(np.hypot(*a), 1e-3)


def grid(h, w):
    Y, X = (np.mgrid[0:h * SS, 0:w * SS] + .5) / SS - .5
    return X, Y


def down(col, m):
    h, w = m.shape[0] // SS, m.shape[1] // SS
    f = lambda z: z.reshape((h, SS, w, SS) + z.shape[2:]).mean((1, 3))
    c = f(m.astype(np.float32))
    return f(col * m[..., None]) / np.maximum(c, 1e-3)[..., None], c


def hull(t, c, n, s, lo0, hi0, first, hang):
    """줄마다 왼쪽·오른쪽 끝. 한번 밀려난 천은 거의 그대로 떨어짐 (hang = 한 줄에 안으로 들어오는 양)"""
    lo, hi = np.full(n, np.nan), np.full(n, np.nan)
    lo[0], hi[0] = lo0, hi0
    ti = np.round(t).astype(int)
    for i in range(first, n):
        q = c[np.abs(ti - i) < 1.5]
        if len(q) > 2:
            lo[i], hi[i] = q.min(), q.max()
    ok = np.nonzero(~np.isnan(lo))[0]
    lo, hi = np.interp(range(n), ok, lo[ok]), np.interp(range(n), ok, hi[ok])
    for i in range(1, n):
        lo[i], hi[i] = min(lo[i], lo[i - 1] + hang), max(hi[i], hi[i - 1] - hang)
    return lo, hi


def cape(F, neck, ax, gem, s, sway=0., waist=None):
    """어깨를 덮고 팔 위로 떨어지는 짧은 망토. F = 옛 어깨 장식 자리, ax = 몸 아래쪽, gem = 가슴 보석 (뒷모습이면 없음)"""
    global SS
    SS = 2 if s > 1 else 3
    pr = np.array([ax[1], -ax[0]])
    y, x = np.nonzero(F)
    t, c = (x - neck[0]) * ax[0] + (y - neck[1]) * ax[1], (x - neck[0]) * pr[0] + (y - neck[1]) * pr[1]
    t0 = np.percentile(t, 1.5) - s
    t = t - t0
    T = np.percentile(t, 97) * 1.2 + 1.5 * s
    if waist:  # 길이가 장면마다 튀지 않게 목~허리 길이에 맞춤
        T = np.clip(T, .7 * (waist - t0), .8 * (waist - t0))
    n = int(T * 1.2) + 2
    cc = np.median(c)
    lo, hi = hull(t, c, n, s, *np.percentile(c[t < max(3 * s, np.percentile(t, 6))], (4, 96)), max(1, int(2 * s)), .05)
    z = np.arange(n) / T
    lo, hi = smooth(lo, int(3 * s)) - s * (.3 + 3.4 * z ** 1.6), smooth(hi, int(3 * s)) + s * (.3 + 3.4 * z ** 1.6)
    mc, mw = (lo + hi) / 2, (hi - lo) / 2  # 목에서 어깨로 둥글게 내려오는 선
    mw = np.minimum(mw, mw.max() * (.44 + .56 * np.sqrt(np.clip(1 - (1 - np.clip(z / .52, 0, 1)) ** 2, 0, 1))))
    lo, hi = mc - mw, mc + mw
    X, Y = grid(*F.shape)
    X, Y = X - neck[0], Y - neck[1]
    t, c = X * ax[0] + Y * ax[1] - t0, X * pr[0] + Y * pr[1]
    tt = np.clip(t, 0, n - 1.01)
    a, o = np.interp(tt, range(n), lo), np.interp(tt, range(n), hi)
    u = (c - a) / np.maximum(o - a, 1)
    th = np.arcsin(np.clip(2 * u - 1, -1, 1))
    z, hw = tt / T, (o - a) / 2
    hem = T * (.93 + .09 * np.cos(th) + .022 * np.sin(th * 6 + 1 + sway * .4))
    m = (u > 0) & (u < 1) & (t > 0) & (t < hem)
    e, al = hem - t, th * hw.max() * 1.05
    if gem is not None:  # 앞은 보석에서 갈라짐
        q = np.array(gem) - neck
        tg, cg = q @ ax - t0, q @ pr
        off = np.abs(c - cg) - np.maximum(t - tg, 0) * .5
        m &= (t < tg) | (off > 0)
        off = np.where(t > tg - s, np.maximum(off, 0) * .9, 99)
        al = np.where(off < e, t, al)
        e = np.minimum(e, off)
    fold = np.sin(th * 7 + .5 * np.sin(th * 3 + 1) + 1.2 * np.sin(z * 1.5)) + .4 * np.sin(th * 15 + 2)
    v = .37 + .15 * np.cos(th + .8) * (.4 + .6 * z) + (.21 if s > 1 else .16) * fold * np.clip(z * 1.3 - .22, 0, 1) + .12 * np.exp(-((z - .33) / .16) ** 2) * np.cos(th) - .1 * (z < .12) + P.GRAIN['cloth'][(t * 2).astype(int) % 384, (u * 60 * s).astype(int) % 384]
    col = tone(CLOTH, v)
    trim(col, m, e, al, v, s)
    q = m & (t < (1.7 if s > 1 else 1.1))  # 목둘레 은실
    col[q] = tone(SILVER, .3 + .6 * v)[q]
    return down(col, m)


def trim(col, m, e, a, v, s):
    """은실 테두리 두 줄, 그 사이에 빛나는 룬"""
    if s > 1:
        band = m & (e < 9.5)
        col[band] *= .62
        q = m & runes(a, e - 3.1, 1.)
        col[q] = RUNE * 1.05
        t = m & ((e < 1.9) | (np.abs(e - 10) < .75))
    else:
        q = m & (np.abs(e - 2.7) < .5) & ((a % 3.4) < 1.1)
        col[q] = RUNE * .9
        t = m & (e < 1.05)
    col[t] = tone(SILVER, .3 + .75 * v)[t]


def skirt(res, L, tor, arm, belt, flap, neck, s, length, back, sway, trail):
    """허리에서 흘러내리는 자락. L = 다리, flap = 앞자락(없으면 가운데), sway·trail = 걸을 때 흔들림·뒤로 끌림"""
    global SS
    SS = 2 if s > 1 else 3
    h, w = L.shape
    y, x = np.nonzero(belt if belt.sum() > 12 else tor)
    W = np.array([x.mean(), y.mean()])
    b = W - neck
    ax = axis(b, np.array([np.nonzero(L)[1].mean(), np.nonzero(L)[0].mean()]) - W)
    pr = np.array([ax[1], -ax[0]])
    T_ = lambda X, Y: (X - W[0]) * ax[0] + (Y - W[1]) * ax[1]
    C_ = lambda X, Y: (X - W[0]) * pr[0] + (Y - W[1]) * pr[1]
    ly, lx = np.nonzero(L)
    lt, lc = T_(lx, ly), C_(lx, ly)
    Tm = np.percentile(lt, 96)
    if Tm < 14 * s:
        return None
    T = Tm * length
    n = int(T * 1.15) + 2
    lo, hi = hull(lt, lc, n, s, *np.percentile(C_(x, y), (4, 96)), max(2, int(4 * s)), .12)
    z = np.arange(n) / T
    lo = smooth(lo, int(5 * s)) - s * (1 + 4.5 * z ** 1.3 + trail * z ** 1.6) + sway * s * z ** 1.6
    hi = smooth(hi, int(5 * s)) + s * (1 + 4.5 * z ** 1.3) + sway * s * z ** 1.6
    X, Y = grid(h, w)
    t, c = T_(X, Y), C_(X, Y)
    tt = np.clip(t, 0, n - 1.01)
    a, o = np.interp(tt, range(n), lo), np.interp(tt, range(n), hi)
    u = (c - a) / np.maximum(o - a, 1)
    z = tt / T
    th = np.arcsin(np.clip(2 * u - 1, -1, 1))
    hem = T * (1 + .05 * (1 - (2 * u - 1) ** 2) + .022 * np.sin(th * 5 + sway * .5 + 1) + .012 * np.sin(th * 11))
    all_ = (u > 0) & (u < 1) & (t > 0)
    whole = all_ & (t < hem)
    hw = (o - a) / 2
    e = np.minimum(hem - t, 99)
    al = th * hw.max()
    panel = whole.copy()
    if not back:
        fy, fx = np.nonzero(flap)
        if len(fx) > 25 * s:
            ft, fc = T_(fx, fy), C_(fx, fy)
            k1, k0 = np.polyfit(ft, fc, 1) if np.ptp(ft) > 8 * s else (0, fc.mean())
            k1 = np.clip(k1, -.4, .4)
            mid = k0 + k1 * tt * np.where(tt > ft.max(), .8, 1)
        else:
            mid = (a + o) / 2 + .1 * hw
        ow = s * 3.2 + hw * (.06 + .42 * z ** 1.1)
        wv, mn = s * .8 * np.sin(z * 7 + sway), s * (1.5 + 5 * z)  # 양쪽 자락은 아무리 좁아도 조금은 보임
        off = np.maximum(np.maximum(mid - ow, a + mn) - c, c - np.minimum(mid + ow, o - mn)) - wv
        panel &= off > 0
        off = np.maximum(off, 0) * .97
        al = np.where(off < e, t, al)
        e = np.minimum(e, off)
        lc_, lv = down(tone(LINING, .3 + .2 * np.sin(th * 9 + z * 2) * z + .12 * (1 - z)), all_ & ~panel & (t < T * (.96 - .05 * np.cos(th) + .02 * np.sin(th * 6))))
        k = res[..., 3] > .5
        fill = (lv > .5) & (~k | ((res[..., :3].max(-1) < .03) & (K.inside(k, 3) < 2.2)))
        res[fill, :3] = lc_[fill]
        res[fill, 3] = 1
        g_ = K.grow(fill, s) & ~(res[..., 3] > .5)
        res[g_] = (.012, .012, .012, 1)
        leg = (lv > .4) & L & ~fill
        res[leg, :3] *= .8
    x_ = th * (8.5 if s > 1 else 6.2) + .75 * np.sin(z * 2.6 + sway * .35 + 1.2) * (.4 + z) + sway * .12 * z
    fold = np.sin(x_ + .55 * np.sin(x_)) + .4 * np.sin(x_ * 2.3 + 1.7)
    am = .25 + .75 * np.clip(z * 1.5, 0, 1)
    v = .37 + .13 * np.cos(th + .75) + (.24 if s > 1 else .18) * fold * am - .1 * (1 - np.clip(z * 6, 0, 1)) + .04 * z + P.GRAIN['cloth'][(t * 2).astype(int) % 384, (u * 60 * s).astype(int) % 384]
    col = tone(CLOTH, v)
    # 밤하늘 별 자수: 자락 끝으로 갈수록 많이
    g = np.random.default_rng(29)
    for i in range(64 if s > 1 else 15):
        su, st, big = (g.random() * 2 - 1) * 1.35, 1 - g.random() ** 1.7 * .8, g.random()
        dx, dy = np.abs((th - su) * np.cos(su) * hw), np.abs((z - st) * T)
        r = (1.7 if big > .75 else .75) if s > 1 else .55
        q = panel & ((dx + dy < r) | ((big > .75) & (s > 1) & (np.minimum(dx, dy) < .4) & (np.maximum(dx, dy) < 3)))
        col[q] = np.array((.62, .56, .82)) * (.55 + .45 * big)
    trim(col, panel, e, al, v, s)
    cl, cv = down(col, panel)
    near = K.grow(arm, 1) & (res[..., 3] > .5)
    keep = near | (belt & (res[..., 3] > .5)) | (tor & ~flap & (T_(*np.meshgrid(np.arange(w), np.arange(h))) < 3 * s))
    hit = lay(res, cl, cv, s, keep, .5)
    return hit
