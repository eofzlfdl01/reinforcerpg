# 직업마다 윤곽이 달라지는 덧입힐 것 (유저: 법사만 너무 예쁨 → 다 다시, 대신 다 망토는 아니게)
#   광전사 = 빛나는 문신 + 허리 짐승 가죽 / 궁수 = 날리는 목도리 두 가닥 + 잎사귀 가죽 허리갑옷
#   강령술사 = 갈가리 찢어진 자락 + 영혼 불 + 매달린 뼈 / 성기사 = 강철 허리갑옷 + 문장 새긴 앞천   (망토는 마법사만)
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import weapon_skin as K
import armor_paint as P
import mage_robe as R
import body_paint as B

tone, smooth, hull, axis = R.tone, R.smooth, R.hull, R.axis
STEEL = [(.013, .013, .016), (.088, .09, .104), (.24, .245, .27), (.68, .68, .7)]
GOLD = [(.045, .028, .012), (.21, .14, .06), (.46, .33, .15), (.9, .76, .46)]
LEATHER = [(.014, .009, .006), (.078, .049, .031), (.2, .13, .082), (.5, .37, .25)]
GREEN = [(.009, .013, .008), (.046, .062, .036), (.125, .155, .088), (.33, .37, .23)]
RAG = [(.011, .009, .012), (.05, .042, .053), (.135, .115, .138), (.32, .285, .32)]
BLOOD = [(.018, .005, .007), (.085, .017, .02), (.2, .04, .042), (.42, .15, .12)]
BONE = B.BONE
NAVY = [(.009, .011, .022), (.035, .046, .092), (.082, .108, .2), (.25, .3, .44)]
SOUL, RED, HOLY = np.array((.16, .82, .4)), np.array((1., .13, .05)), np.array((1., .72, .28))


class Low:
    """허리 아래 좌표: z = 허리 0 ~ 발목 1, az = 앞 가운데 0 인 둘레 각도, th = 화면에서 본 둘레 각도"""
    def __init__(g, L, tor, arm, neck, s, yaw, sway=0., trail=1., flare=3., up=0., wide=None):
        g.s, g.shape = s, L.shape
        g.SS = R.SS = 2 if s > 1 else 3
        edge = tor & ~arm & K.grow(L, 2 * s)
        y, x = np.nonzero(edge if edge.sum() > 6 else tor)
        g.W = W = np.array([x.mean(), y.mean()])
        ly, lx = np.nonzero(L)
        g.H = max(np.hypot(*(W - neck)), 20 * s)
        g.W = W = W - (W - neck) / g.H * up * g.H
        g.ax = ax = axis(W - neck, np.array([lx.mean(), ly.mean()]) - W)
        g.pr = pr = np.array([ax[1], -ax[0]])
        lt, lc = (lx - W[0]) * ax[0] + (ly - W[1]) * ax[1], (lx - W[0]) * pr[0] + (ly - W[1]) * pr[1]
        g.T = T = max(np.percentile(lt, 96), 14 * s)
        n = int(T * 1.25) + 2
        c0 = (x - W[0]) * pr[0] + (y - W[1]) * pr[1]
        lo, hi = hull(lt, lc, n, s, *np.percentile(c0, (4, 96)), max(2, int(4 * s)), .16)
        if wide is not None:  # 다리를 크게 벌려도 자락이 탁자처럼 퍼지지 않게
            q, h0, c1 = np.arange(n) * wide, (hi[0] - lo[0]) / 2, (hi[0] + lo[0]) / 2
            lo, hi = np.maximum(lo, c1 - h0 - q), np.minimum(hi, c1 + h0 + q)
        z = np.arange(n) / T
        lo = smooth(lo, int(5 * s)) - s * (1.2 + flare * z + trail * z ** 1.6) + sway * s * z ** 1.6
        hi = smooth(hi, int(5 * s)) + s * (1.2 + flare * z) + sway * s * z ** 1.6
        g.X, g.Y = R.grid(*L.shape)
        g.t = (g.X - W[0]) * ax[0] + (g.Y - W[1]) * ax[1]
        g.c = (g.X - W[0]) * pr[0] + (g.Y - W[1]) * pr[1]
        tt = np.clip(g.t, 0, n - 1.01)
        a, o = np.interp(tt, range(n), lo), np.interp(tt, range(n), hi)
        g.u, g.hw = (g.c - a) / np.maximum(o - a, 1), (o - a) / 2
        g.th = np.arcsin(np.clip(2 * g.u - 1, -1, 1))
        g.z = g.t / T
        g.ins = (g.u > 0) & (g.u < 1)
        if yaw in (-45, 0, 90):
            g.az = g.th - (.34 if yaw == 0 else 0) if yaw != 90 else (g.th + .34 + 2 * np.pi) % (2 * np.pi) - np.pi
        else:  # 빙글 도는 장면
            g.az = (g.th - np.radians(yaw + 45) + 5 * np.pi) % (2 * np.pi) - np.pi
        g.gr = P.GRAIN['cloth'][(np.abs(g.t) * 2).astype(int) % 384, (np.abs(g.u) * 60 * s).astype(int) % 384]
        g.gl = P.GRAIN['leather'][(np.abs(g.t) * 2).astype(int) % 384, (np.abs(g.u) * 60 * s).astype(int) % 384]
        g.col, g.m, g.glow = np.zeros(g.X.shape + (3,)), np.zeros(g.X.shape, bool), np.zeros(g.X.shape)

    def put(g, m, col, line=True):
        if line:  # 겹친 것의 가장자리 그늘
            e = K.grow(m, g.SS) & ~m & g.m
            g.col[e] *= .35
        g.col[m] = np.clip(col, 0, 1)[m]
        g.m |= m

    def strip(g, c, w, L, tip=.25, p=1.5, top=-.02):
        """허리에서 늘어진 조각 하나: 자리, 옆 자리 x(-1~1), 끝까지 남은 거리(픽셀)"""
        d = (g.az - c + np.pi) % (2 * np.pi) - np.pi
        x = d / w
        hem = L * (1 - tip * np.abs(x) ** p)
        m = g.ins & (np.abs(x) < 1) & (g.z > top) & (g.z < hem)
        e = np.minimum((hem - g.z) * g.T, (1 - np.abs(x)) * w * g.hw * np.clip(np.cos(g.th), .25, 1))
        return m, x, e

    def lit(g):
        return .13 * np.cos(g.th + .75)

    def lay(g, res, keep, shade=.5):
        col, cv = R.down(g.col, g.m)
        on = R.lay(res, col, cv, g.s, keep, shade)
        if g.glow.any():
            gl = g.glow.reshape(g.shape[0], g.SS, g.shape[1], g.SS).mean((1, 3)) * on
            return on, gl
        return on, None


def shine(res, gl, c, s, k=1., out=0.):
    """빛 번짐. out = 몸 바깥까지 새는 정도"""
    w = P.blur(gl.astype(np.float32), 2 * s) * .9 + P.blur(gl.astype(np.float32), 6 * s) * 1.2
    a = res[..., 3:]
    res[..., :3] = np.clip(res[..., :3] + (w[..., None] * c * k) * (a > .5), 0, 1)
    if out:
        add = np.clip(w * out, 0, .5)[..., None] * (1 - a)
        n = np.maximum(a + add, 1e-3)
        res[..., :3] = np.where(add > .01, (res[..., :3] * a + c * add) / n, res[..., :3])
        res[..., 3:] = np.where(add > .01, n, a)


def seg(X, Y, a, b):
    """선분까지의 거리, 선분 위 자리(0~1)"""
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    q = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / max(d @ d, 1e-6), 0, 1)
    return np.hypot(X - a[0] - q * d[0], Y - a[1] - q * d[1]), q


# ═════════ 강령술사: 갈가리 찢어진 자락 ═════════
def necromancer(res, look, L, tor, arm, neck, s, yaw, move, own0=None):
    g = Low(L, tor, arm, neck, s, yaw, *move[:2], flare=3.5)
    r = np.random.default_rng(6)
    full = look == 3
    base = .9 if full else .5
    # 안쪽 어두운 천
    m = g.ins & (g.z > 0) & (g.z < base * (.74 + .07 * np.sin(g.th * 7) + .05 * np.sin(g.th * 17 + 1))) & (np.abs(g.az) > .3)
    g.put(m, tone(RAG, .1 + .12 * np.sin(g.th * 8) * g.z + .1 * g.lit()), False)
    n = 15
    od = sorted(range(n), key=lambda i: (i % 2, r.random()))
    ln, wd = r.uniform(.66, 1.04, n), r.uniform(.2, .32, n)
    for i in od:
        c = -np.pi + (i + .5) * 2 * np.pi / n
        if abs(c) < .3:
            continue
        lean = .16 * np.sin(i * 2.1) * np.clip(g.z, 0, 1) ** 1.5
        g_az = g.az
        g.az = g_az - lean
        m, x, e = g.strip(c, wd[i], base * ln[i], .5, .8)
        g.az = g_az
        jag = .05 * np.sin(x * 9 + i) + .035 * np.sin(x * 23 + 2 * i)
        m &= g.z < base * (ln[i] * (1 - .34 * np.abs(x) ** .8) + jag)
        hole = (np.sin(g.z * 31 + i * 3) + np.sin(x * 4 + i * 5)) > 1.72
        m &= ~(hole & (g.z > base * .4))
        zz = g.z / base
        v = .35 + g.lit() + (.13 * np.sin(x * 4.2 + i) + .07 * np.sin(x * 11 + i * 2)) * (.35 + .65 * np.clip(zz, 0, 1)) - .12 * (zz < .1) - .1 * np.clip(zz - .55, 0, 1) + g.gr * 1.3 + .05 * np.sin(i * 1.7)
        col = tone(RAG, v)
        col[(e < .9 * s)] *= 1.5
        if full:  # 끝에서 새어 나오는 영혼 불
            f = np.clip(1 - e / (5.5 * s), 0, 1) ** 1.5 * np.clip((zz - .52) / .4, 0, 1)
            col = col * (1 - .5 * f[..., None]) + SOUL * (f ** 1.1 * 1.05)[..., None]
            g.glow = np.where(m, f ** 1.6 * .8, g.glow)
        g.put(m, col)
    # 가운데 핏빛 띠
    m, x, e = g.strip(0, .3, base * .8, .3, 1.)
    if yaw != 90:
        m &= g.z < base * (.72 - .16 * np.abs(x) + .05 * np.sin(x * 12) + .03 * np.sin(x * 29))
        v = .4 + g.lit() + .12 * np.sin(x * 5 + g.z * 3) - .1 * g.z + g.gr * 1.2
        col = tone(BLOOD, v)
        col[np.abs(np.abs(x) - .8) < .1] = tone(BONE, .3 + .3 * v)[np.abs(np.abs(x) - .8) < .1]
        if full and s > 1:  # 해골 문장
            cx, cy = x * .3 * g.hw / s, (g.z - base * .3) * g.T / s
            sk = (np.hypot(cx, cy * 1.05) < 5.2) | (np.abs(cx) < 3) & (cy > 0) & (cy < 7.5)
            ey = (np.hypot(np.abs(cx) - 2.2, cy - .6) < 1.45) | (np.abs(cx) < .55) & (np.abs(cy - 3) < 1) | (cy > 5) & (np.abs((cx * .9) % 1.6 - .8) < .22)
            col[sk & m] = tone(BONE, .62 - .03 * cx - .03 * cy)[sk & m]
            col[ey & sk & m] = (.02, .012, .012)
        g.put(m, col)
    # 허리에 매달린 뼈
    if full or s > 1:
        for i, (c, l) in enumerate(((-.95, .3), (-.72, .22), (.8, .27), (1.1, .2), (-2.4, .3), (2.5, .25))):
            d = (g.az - c + np.pi) % (2 * np.pi) - np.pi
            px, py = d * g.hw * np.clip(np.cos(g.th), .3, 1) / s, (g.z * g.T) / s
            a, ln_ = 3, l * g.T / s
            cord = (np.abs(px) < .35) & (py > -1) & (py < a + 3)
            q = np.clip((py - a) / (ln_ - a), 0, 1)
            rad = 1.05 + .95 * (np.exp(-(q / .13) ** 2) + np.exp(-((1 - q) / .13) ** 2))
            knob = np.abs(np.abs(px) - .95) < .3
            m = g.ins & (py > a) & (py < ln_) & (np.abs(px) < rad) & ~(knob * 0 > 1)
            g.put(g.ins & cord, tone(LEATHER, .3 + 0 * g.z))
            g.put(m, tone(BONE, .56 - .16 * px + .04 * np.sin(py * 3)))
    keep = K.grow(arm, 1) & (res[..., 3] > .5) | tor
    on, gl = g.lay(res, keep, .6)
    if gl is not None:
        shine(res, gl, SOUL, s, .8, .8)
    return on


# ═════════ 성기사: 강철 허리갑옷 + 문장 새긴 앞천 ═════════
def paladin(res, look, L, tor, arm, neck, s, yaw, move, own0=None, cloth=NAVY):
    """앞뒤 천과 허벅지 판. 허리를 두른 띠는 chest_make.hips 가 그 위에 그려짐"""
    g = Low(L, tor, arm, neck, s, yaw, move[0] * .6, move[1] * .3, flare=2.2, up=.1, wide=.42)
    full = look == 3
    # 앞천(과 뒤천)
    for c in (0, np.pi):
        lg = (.84 if full else .56) * (1 if c == 0 else .95)
        m, x, e = g.strip(c, .47 if c == 0 else .8, lg, .0, 1., -.02)
        notch = lg * (1 - .13 * (1 - np.abs(x)) - .012 * np.sin(x * 9))  # 끝이 두 갈래
        m &= g.z < notch
        e = np.minimum((notch - g.z) * g.T, (1 - np.abs(x)) * (.47 if c == 0 else .8) * g.hw * np.clip(np.cos(g.th), .3, 1))
        v = .36 + g.lit() + (.13 * np.sin(x * 4.4 + 1 + g.z * 2) + .06 * np.sin(x * 10)) * (.3 + g.z) - .12 * (g.z < .07) + g.gr * 1.2
        col = tone(cloth, v)
        t = (e < 1.7 * s) | (np.abs(e - 3.4 * s) < .35 * s) & (s > 1)
        col[t] = tone(GOLD, .3 + .7 * v)[t]
        if c == 0:  # 십자 문장
            w = .47 * g.hw
            cx, cy = np.abs(x * w) / s, np.abs((g.z - lg * .46) * g.T) / s
            k = 1. if s > 1 else 1.25
            arm_ = lambda a, b, l: (a < (.9 + .22 * b) * k) & (b < l * k)
            cr = arm_(cx, cy, 8.5) & (g.z < lg * .46) | arm_(cx, cy, 11) & (g.z >= lg * .46) | arm_(cy, cx, 6.5)
            cr |= (np.abs(np.hypot(cx, cy) - 5 * k) < .5) & (s > 1)
            cr &= m
            col[cr] = tone(GOLD, .6 + .6 * (v - .36))[cr]
            if full:
                g.glow = np.where(cr, .3, np.where(m, 0, g.glow))
        g.put(m, col)
    # 허벅지를 덮는 뾰족한 판
    if full:
        for c, w, l in ((np.pi - .5, .5, .36), (-np.pi + .5, .5, .36), (1.95, .44, .43), (-1.95, .44, .43), (.98, .46, .5), (-.98, .46, .5)):
            m, x, e = g.strip(c, w, l, .42, 1.25, .1)
            fz = (g.z - .1) / (l - .1)
            v = .43 + .15 * np.cos(g.th + .8) + np.where(x < 0, .12, -.1) + .1 * np.exp(-((fz - .15) / .1) ** 2) + g.gl * .6 - .06 * fz
            col = tone(STEEL, v)
            rid = np.abs(x) < .07
            col[rid] = tone(STEEL, v + .3)[rid]
            t = e < 1.6 * s
            col[t] = tone(GOLD, .25 + .8 * v)[t]
            t = (np.abs(e - 2.3 * s) < .5 * s)
            col[t] *= .5
            if s > 1:
                cx, cy = np.abs(x) * w * g.hw / s, np.abs(fz - .16) * (l - .1) * g.T / s
                st = np.hypot(cx, cy) < 1.5
                col[st] = tone(GOLD, .75 - .12 * cy)[st]
            g.put(m, col)
    keep = K.grow(arm, 1) & (res[..., 3] > .5)
    on, gl = g.lay(res, keep, .6)
    if gl is not None:
        shine(res, gl, HOLY, s, .45)
    return on


# ═════════ 궁수: 잎사귀 가죽 허리갑옷 + 날리는 목도리 ═════════
def ribbon(shape, s, pts, w0, w1, ph, gold):
    """바람에 날리는 천 가닥. pts = 지나는 점들"""
    from class_helms import curve
    ss = 2 if s > 1 else 3
    R.SS = ss
    n = 260
    C = curve(pts, n)
    T = np.gradient(C, axis=0)
    T /= np.maximum(np.hypot(*T.T), 1e-6)[:, None]
    q = np.linspace(0, 1, n)
    wd = (w0 + (w1 - w0) * q ** .8) * (.72 + .28 * np.abs(np.cos(q * 5.2 + ph)))
    X, Y = R.grid(*shape)
    col, m = np.zeros(X.shape + (3,)), np.zeros(X.shape, bool)
    x = np.linspace(-1, 1, 60 * ss)
    ln = np.hypot(*np.diff(C, axis=0).T).sum()
    for j in range(int(ln * ss * 1.6)):
        f = j / (ln * ss * 1.6) * (n - 1)
        i = min(int(f), n - 2)
        a = f - i
        p, t, qq = C[i] * (1 - a) + C[i + 1] * a, T[i] * (1 - a) + T[i + 1] * a, f / (n - 1)
        w = np.interp(qq, q, wd)
        ok = qq < 1 - .1 * (1 - np.abs(x)) - .025 * np.sin(x * 9 + ph)  # 끝은 두 갈래로 해짐
        px, py = p[0] - t[1] * x * w, p[1] + t[0] * x * w
        v = .4 + .16 * np.sin(qq * 10.4 + ph * 2 + .8 * x) + .12 * np.sin(x * 3.3 + qq * 4) - .09 * x * np.sign(t[0] if abs(t[0]) > .3 else 1) - .22 * np.clip(.12 - qq, 0, .12) / .12
        k = tone(GREEN, v)
        e = (1 - np.abs(x)) * w
        g = (e < 1.1 * s) | (qq > .86) & (np.abs((qq - .88) * ln - 1.5 * s) < .7 * s) | (s > 1) & (qq > .5) & (np.abs(((qq * ln / s) % 9) - 4.5 - 2.2 * np.abs(x)) < .55) & (np.abs(x) < .55)
        k[g] = tone(GOLD, .28 + .75 * v)[g]
        xi, yi = np.round((px + .5) * ss - .5).astype(int), np.round((py + .5) * ss - .5).astype(int)
        ok &= (xi >= 0) & (yi >= 0) & (xi < X.shape[1]) & (yi < X.shape[0])
        col[yi[ok], xi[ok]] = k[ok]
        m[yi[ok], xi[ok]] = True
    return R.down(col, m)


def archer(res, look, L, tor, arm, neck, s, yaw, move, own0=None):
    g = Low(L, tor, arm, neck, s, yaw, move[0] * .7, move[1] * .4, flare=2.4)
    full = look == 3
    rows = (((.1, .42), 0), ((.0, .27), .5)) if full else (((.0, .27), 0),)
    for (z0, l), of in rows:
        n = 9
        for i in range(n):
            c = -np.pi + (i + .5 + of) * 2 * np.pi / n
            c = (c + np.pi) % (2 * np.pi) - np.pi
            f = 1 + (.16 if abs(c) > 1.2 else 0) - (.12 if abs(c) < .3 else 0)
            m, x, e = g.strip(c, .43, l * f, .62, 1.5, z0 - .02)
            fz = np.clip((g.z - z0) / (l * f - z0), 0, 1)
            v = .37 + g.lit() + np.where(x < 0, .08, -.07) + .12 * np.exp(-((fz - .2) / .14) ** 2) - .1 * (fz < .06) + g.gl * 1.2
            v = v - .13 * (np.abs(((fz * 5 - 1.6 * np.abs(x)) % 1) - .5) < .13) * (s > 1)  # 잎맥
            col = tone(LEATHER, v)
            q = np.abs(x) < .07
            col[q] = tone(LEATHER, v + .2)[q]
            t = e < (1.3 if s > 1 else .95) * s
            col[t] = tone(GOLD if full else LEATHER, .3 + .7 * v if full else v + .22)[t]
            g.put(m, col)
    keep = K.grow(arm, 1) & (res[..., 3] > .5) | tor & (np.arange(L.shape[0])[:, None] < g.W[1] - 1.5 * s)
    on, _ = g.lay(res, keep, .6)
    # 목도리: 앞모습에선 몸 뒤, 뒷모습에선 등 앞
    H, w = g.H, move[2]
    d, p = g.ax, g.pr
    at = lambda a, b: neck + p * a * H + d * b * H
    ph = move[3]
    fl = lambda q: .07 * w * np.sin(ph + q * 5)
    st = (-.05, .16) if yaw == 90 else (-.2, .06)
    def path(a, b, k):
        o = [at(st[0] * .3, st[1] * .6), at(*st)]
        for q in (.3, .55, .78, 1.):
            o.append(at(st[0] - a * q ** .8, st[1] + b * q ** (1.25 + .5 * w) + fl(q + k) + .06 * np.sin(q * 6.5 + k * 4)))
        return o
    tails = [path(.95 + .55 * w, 1.05 - .5 * w, .0)] + ([path(.62 + .55 * w, 1.75 - .6 * w, .5)] if full else [])
    for i, pts in enumerate(tails[::-1]):
        col, cv = ribbon(L.shape, s, pts, 3. * s, (7.4 if full else 5.6) * s, ph + i, True)
        hit = cv > .5
        if yaw != 90:  # 몸 뒤에 깔기
            a = res[..., 3] > .5
            e = K.grow(hit, s) & ~hit & ~a
            res[e] = (.012, .012, .012, 1)
            q = hit & ~a
            res[q, :3], res[q, 3] = np.clip(col, 0, 1)[q], 1
        else:
            R.lay(res, col, cv, s, K.grow(arm, 1) & (res[..., 3] > .5) & (np.arange(L.shape[1])[None] > neck[0]), .5)
    return on


# ═════════ 광전사: 문신 + 짐승 가죽 ═════════
def berserker(res, look, L, tor, arm, neck, s, yaw, move, own0=None):
    g = Low(L, tor, arm, neck, s, yaw, move[0] * .8, move[1] * .5, flare=2.6)
    full = look == 3
    # 문신 (살 위에만)
    W, H = g.W, g.H
    d = (W - neck) / max(np.hypot(*(W - neck)), 1e-3)
    pr = np.array([d[1], -d[0]])
    yy, xx = np.mgrid[0:L.shape[0], 0:L.shape[1]].astype(float)
    hw = .36 * H
    q, r = ((xx - neck[0]) * d[0] + (yy - neck[1]) * d[1]) / H, ((xx - neck[0]) * pr[0] + (yy - neck[1]) * pr[1]) / hw
    r = r - (.22 if yaw == 0 else -.2 if yaw == 90 else 0) * np.clip(q * 1.6, 0, 1)
    lum, mn = res[..., :3].max(-1), res[..., :3].min(-1)
    skin = own0 & (lum > .1) & ((lum - mn) / np.maximum(lum, .02) > .36) & ~L
    front = [[(.12, .36), (.5, .47), (1.05, .4)], [(.2, .52), (.55, .62), (1.02, .55)], [(.7, .66), (.42, .8), (.62, .97)], [(1.25, .38), (1.9, .5)], [(1.25, .52), (1.9, .64)]]
    back = [[(.0, .3), (.0, .95)], [(.2, .5), (.55, .42), (1., .54)], [(.2, .7), (.5, .64), (.85, .78)], [(1.25, .4), (1.9, .52)]]
    face = np.cos(np.radians(yaw + 45))
    lines = back if yaw == 90 or face < -.3 else front if yaw == 0 or face > .3 else []
    dm, wd = np.full(L.shape, 99.), 1.05 * s if s > 1 else .85
    for ln in (lines if full else lines[:2]):
        for sg in ((1, -1) if ln[0][0] or ln[-1][0] else (1,)):
            for i in range(len(ln) - 1):
                (a, b), (c_, e_) = ln[i], ln[i + 1]
                dd, qq = seg(r * hw * sg, q * H, (a * hw, b * H), (c_ * hw, e_ * H))
                tp = (i + qq) / (len(ln) - 1)
                dm = np.minimum(dm, dd / np.maximum(np.sin(np.pi * np.clip(tp * .86 + .1, 0, 1)), .3))
    core = np.clip(1.25 - dm / wd, 0, 1) * skin
    dark = np.clip(1.4 - dm / (wd + 1.1 * s), 0, 1) * skin
    res[..., :3] *= (1 - .72 * dark)[..., None]
    if full:
        res[..., :3] = np.clip(res[..., :3] * (1 - core[..., None]) + (RED * .82 + np.array((.1, .2, .05)) * (core > .85)[..., None]) * core[..., None], 0, 1)
        shine(res, core * .4, RED, s, .4)
    else:
        res[..., :3] = res[..., :3] * (1 - .8 * core[..., None]) + np.array((.3, .035, .025)) * .8 * core[..., None]
    # 허리 짐승 가죽: 옆·뒤는 털, 앞은 해진 가죽 한 장
    keep = K.grow(arm, 1) & (res[..., 3] > .5) | tor & (yy < W[1] - 2.5 * s)
    m1 = lambda m: m.reshape(L.shape[0], g.SS, L.shape[1], g.SS).mean((1, 3)) > .5
    aa = np.abs(g.az)
    ln = np.interp(aa, [.0, .5, 1.1, 2.1, 3.15], [.3, .3, .38, .5, .6]) * (1 if full else .7) + .035 * np.sin(g.az * 6 + 1)
    for part, mat, sd in (((aa > .3), 'fur2' if full else 'fur', 51),):
        F = m1(g.ins & part & (g.z > -.02) & (g.z < ln)) & ~keep
        if F.sum() > 14 * s:
            fur(res, F, F | ~(res[..., 3] > .3) | L, s, mat, sd, keep)
    if yaw != 90:
        m, x, e = g.strip(0, .5, .66 if full else .5, .2, 2.)
        lg = .66 if full else .5
        m &= g.z < lg * (.93 - .1 * np.abs(x) + .05 * np.sin(x * 7 + 1) + .035 * np.sin(x * 17))
        v = .37 + g.lit() + .13 * np.sin(x * 3.6 + g.z * 4) * (.3 + g.z) - .1 * g.z + g.gl * 1.8
        col = tone(LEATHER, v)
        if full:  # 피로 그은 발톱 자국
            cw, ch = x * .5 * g.hw / s, (g.z - .32) * g.T / s
            for k in (-1, 0, 1):
                dd, qq = seg(cw, ch, (k * 3.2 + 2.2, -8 + abs(k) * 2), (k * 3.2 - 2.2, 8 - abs(k) * 2))
                cl = dd < 1.0 * np.sin(np.pi * np.clip(qq * .9 + .05, 0, 1)) + .15
                col[cl] = (.5, .045, .03)
        g.put(m, col)
        on, _ = g.lay(res, keep, .6)
        F = m1(m & ((e < 3.2 * s) | (g.z > lg * .74))) & ~keep
        if s > 1 or full:
            fur(res, F, F | K.grow(F, 3 * s) & (L | ~(res[..., 3] > .3)), s, 'fur', 77, keep, .85)
    return None


def fur(res, F, ok, s, mat, seed, keep, size=1.):
    r = B.tufts(F, ok & ~keep, s, mat, *((8.2 * s * size, 3.6 * s * size, 2.7 * s * size) if s > 1 else (6.2 * size, 3. * size, 2.2 * size)), down=1.5, seed=seed)
    if r is None:
        return
    v, cv = r
    hit = (P.blur(cv, 1) > .42) & ~keep
    z = .13 * B.relief(F, s) * F
    col = B.tone(mat, 'berserker', .5 + v * 1.05 + z)
    k = res[..., 3] > .5
    sh = np.roll(P.blur(hit.astype(np.float32), s), 2 * s, 0) * (~hit & k & ~keep)
    res[..., :3] *= (1 - .55 * sh)[..., None]
    e = K.grow(hit, s) & ~hit & ~keep
    res[e & ~k] = (.012, .012, .012, 1)
    res[e & k, :3] *= .4
    res[hit, :3] = np.clip(col, 0, 1)[hit]
    res[hit, 3] = 1
