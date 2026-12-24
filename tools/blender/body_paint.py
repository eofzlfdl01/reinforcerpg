# 광전사·궁수·마법사·강령술사 갑옷 다듬기 (유저: 갑옷 디테일 잡아주고, 동글동글·밝지 않게)
# 같은 자세의 0~3번 몸 그림을 서로 빼서 단계마다 더해진 장비만 정확히 골라낸 뒤 재질별로 다시 그린다.
#   감자 같던 털 → 뾰족한 털 뭉치 / 소시지 같던 허리띠 → 징 박힌 가죽띠 / 흰 조끼 → 갈비뼈 / 새까만 천 → 주름과 결
# 원본 = 다듬기 전 그림: git show 498f08c:public/art/heroes/<파일>  (이미 다듬은 그림에 또 칠하면 안 됨)
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import weapon_skin as K
import armor_paint as P
from armor_paint import blur, wide, step
from helm_make import layer
import mage_robe as R_

P.GRAIN = P.GRAIN or P.grain()
POSES = json.load(open(os.path.join(HERE, 'head_poses.json')))
G = P.GRAIN
LEATHER = [(.016, .01, .007), (.082, .05, .032), (.21, .135, .087), (.5, .37, .255)]
IRON = [(.013, .012, .015), (.1, .095, .1), (.28, .265, .27), (.7, .66, .62)]
BONE = [(.04, .029, .02), (.2, .16, .112), (.44, .375, .28), (.8, .73, .59)]
RAMP = {
    'berserker': {'cloth': [(.01, .009, .009), (.05, .042, .038), (.13, .108, .095), (.32, .27, .235)], 'leather': LEATHER, 'boot': [(.014, .01, .008), (.07, .05, .037), (.18, .13, .095), (.43, .34, .26)], 'iron': IRON, 'bone': BONE,
                  'fur': [(.014, .01, .007), (.085, .06, .042), (.225, .165, .115), (.5, .4, .29)], 'fur2': [(.008, .007, .008), (.045, .04, .041), (.13, .115, .112), (.34, .31, .29)]},
    'archer': {'cloth': [(.009, .011, .008), (.042, .05, .034), (.112, .127, .083), (.29, .3, .205)], 'leather': LEATHER, 'boot': [(.012, .009, .007), (.062, .045, .034), (.165, .12, .088), (.41, .32, .24)], 'iron': IRON,
               'feather': [(.011, .01, .01), (.072, .058, .048), (.2, .162, .128), (.52, .45, .36)]},
    'mage': {'cloth': [(.01, .009, .014), (.05, .043, .064), (.128, .11, .155), (.31, .27, .36)], 'leather': LEATHER, 'boot': [(.011, .009, .014), (.062, .046, .074), (.155, .115, .18), (.38, .31, .42)], 'iron': IRON,
             'velvet': [(.013, .008, .02), (.075, .045, .105), (.18, .115, .25), (.4, .3, .5)], 'silver': [(.03, .028, .035), (.17, .16, .19), (.38, .365, .41), (.74, .72, .78)],
             'plate': [(.013, .013, .019), (.095, .092, .12), (.25, .242, .3), (.62, .6, .68)]},
    'necromancer': {'cloth': [(.009, .007, .011), (.045, .037, .049), (.12, .1, .128), (.29, .25, .3)], 'leather': LEATHER, 'boot': [(.01, .008, .01), (.052, .041, .046), (.14, .112, .118), (.36, .3, .3)], 'iron': IRON, 'bone': BONE,
                    'sash': [(.018, .005, .007), (.085, .017, .02), (.19, .04, .042), (.38, .13, .11)]},
}


def tone(name, cls, v):
    r = np.array(RAMP[cls][name])
    v = np.clip(v, 0, 1)
    return np.stack([np.interp(v, P.POS, r[:, i]) for i in range(3)], -1)


def erode(m, n):
    return ~K.grow(~m, n)


def opened(m, n, back=2):
    """얇은 것(끈·사슬)을 빼고 큰 덩어리만"""
    e = erode(m, n)
    for _ in range(n + back):
        e = K.grow(e, 1) & m
    return e


def relief(q, s):
    """부위 윤곽에서 둥근 정도를 지어내 빛을 비춤 (새까만 천에도 입체가 보이게)"""
    q = q.astype(np.float32)
    o = np.zeros(q.shape)
    for r, w in ((3 * s, .5), (6 * s, .5)):
        a = blur(wide(q, np.ones(q.shape), r) * q, s)
        gy, gx = np.gradient(a)
        o += w * r * (gx * -.62 + gy * .78) * -1  # 왼쪽 위에서 오는 빛
    return np.clip(o * 1.6, -1, 1)


def axes(m, up=None):
    """덩어리의 긴 쪽·짧은 쪽 좌표"""
    y, x = np.nonzero(m)
    cx, cy = x.mean(), y.mean()
    a = .5 * np.arctan2(2 * ((x - cx) * (y - cy)).mean(), ((x - cx) ** 2).mean() - ((y - cy) ** 2).mean())
    yy, xx = np.mgrid[0:m.shape[0], 0:m.shape[1]]
    c, d = np.cos(a), np.sin(a)
    u, v = (xx - cx) * c + (yy - cy) * d, -(xx - cx) * d + (yy - cy) * c
    if c < 0:
        u, v = -u, -v
    return u, v


def strip(m, u, v):
    """띠를 따라간 자리 t(-1~1)와 띠 폭 안의 자리 w(0 위 ~ 1 아래)"""
    ui = np.round(u).astype(int)
    lo, hi = ui[m].min(), ui[m].max()
    n = hi - lo + 1
    a, b = np.full(n, np.nan), np.full(n, np.nan)
    for i in range(n):
        q = v[m & (ui == lo + i)]
        if len(q) > 1:
            a[i], b[i] = q.min() - .5, q.max() + .5
    ok = ~np.isnan(a)
    a, b = np.interp(range(n), np.nonzero(ok)[0], a[ok]), np.interp(range(n), np.nonzero(ok)[0], b[ok])
    i = np.clip(ui - lo, 0, n - 1)
    return (u - (lo + hi) / 2) / max((hi - lo) / 2, 1), np.clip((v - a[i]) / np.maximum(b[i] - a[i], 1), 0, 1)


def tufts(F, ok, s, m, ln, wd, gap, down=.8, seed=1, flat=False, ss=3):
    """털·깃 뭉치를 덩어리 중심에 붙인 자리마다 그림. 돌아가는 값: 밝기, 덮은 정도 (ok 자리에만)"""
    h, w = F.shape
    val, cov = np.zeros((h * ss, w * ss), np.float32), np.zeros((h * ss, w * ss), bool)
    if F.sum() < 12:
        return None
    y, x = np.nonzero(F)
    cx, cy = x.mean(), y.mean()
    R = np.sqrt(F.sum() / np.pi) + 1
    g = np.random.default_rng(seed)
    N = 34
    gx, gy = np.meshgrid(np.arange(-N, N + 1), np.arange(-N, N + 1))
    gx = (gx + .5 * (gy % 2)) * gap
    gy = gy * gap * .8
    j = g.normal(size=(2,) + gx.shape) * gap * (.12 if flat else .28)
    rn = g.random((3,) + gx.shape)
    px, py = (gx + j[0] + cx).ravel(), (gy + j[1] + cy).ravel()
    r1, r2, r3 = (q.ravel() for q in rn)
    ix, iy = np.round(px).astype(int), np.round(py).astype(int)
    k = (ix >= 0) & (iy >= 0) & (ix < w) & (iy < h)
    k[k] = F[iy[k], ix[k]]
    px, py, r1, r2, r3 = px[k], py[k], r1[k], r2[k], r3[k]
    if not len(px):
        return None
    dx, dy = (px - cx) / R * .95 + (r1 - .5) * (.15 if flat else .7), (py - cy) / R * .55 + down
    L = np.hypot(dx, dy)
    dx, dy = dx / L, dy / L
    o = np.argsort(-(py + dy * 2))  # 아래쪽 먼저, 위쪽이 덮음
    px, py, r1, r2, r3, dx, dy = (q[o] for q in (px, py, r1, r2, r3, dx, dy))
    a, b = max(8, int(ln * ss * 1.5)), max(6, int(wd * ss * 1.7))
    t, u = np.meshgrid(np.linspace(0, 1, a), np.linspace(-1, 1, b), indexing='ij')
    t, u = t.ravel(), u.ravel()
    le = ln * (.7 + .6 * r2)[:, None]
    sh = (np.sqrt(np.clip(1 - t ** 3.2, 0, 1)) if flat else (1 - t) ** .7 * (1 + .5 * t))[None]
    ww = wd / 2 * (.8 + .4 * r3)[:, None] * sh
    cur = 0 if flat else (r1 - .5)[:, None] * 1.6 * s * t[None] ** 2
    X = px[:, None] + dx[:, None] * le * t - dy[:, None] * (u * ww + cur)
    Y = py[:, None] + dy[:, None] * le * t + dx[:, None] * (u * ww + cur)
    if flat:  # 깃: 가운데 깃대, 끝이 밝은 테
        q = -.16 + .3 * t[None] - .12 * np.abs(u)[None] + .16 * (np.abs(u) < .16)[None] + .2 * (t > .8)[None] + (r2 - .5)[:, None] * .12
    else:
        q = -.2 + .42 * t[None] + .08 * (u < -.2)[None] - .07 * (u > .45)[None] + (r2 - .5)[:, None] * .16
    xi, yi = (X * ss + ss / 2).astype(int).ravel(), (Y * ss + ss / 2).astype(int).ravel()
    q = np.broadcast_to(q, X.shape).ravel()
    k = (xi >= 0) & (yi >= 0) & (xi < w * ss) & (yi < h * ss)
    val[yi[k], xi[k]] = q[k]
    cov[yi[k], xi[k]] = True
    cov &= ok.repeat(ss, 0).repeat(ss, 1)
    down_ = lambda z: z.reshape(h, ss, w, ss).mean((1, 3))
    c = down_(cov.astype(np.float32))
    return down_(val * cov) / np.maximum(c, 1e-3), c


def paint(cls, look, B, mk, s, yaw, prev=None, neck=None, move=(0., 0.)):
    """한 장면: B = 0~3번 몸 그림, mk = 부위 지도, s = 크기 비율 (게임 1, 초상화 2), prev = 앞 단계에서 칠한 결과 (로브 없이)
    neck = 목 자리 (마법사 로브를 그릴 때만), move = 자락의 흔들림·끌림"""
    im = B[look]
    al, rgb = im[..., 3], im[..., :3]
    if (al > .5).sum() < 30:
        return im
    L = rgb.max(-1)
    k = al > .5
    line = (L < .035) & (K.inside(k, 3) < (2.2 if s > 1 else 1.6))
    k = k & ~line
    kk = k.astype(np.float32)
    pm = [b[..., :3] * b[..., 3:] for b in B]
    tor, arm, leg = (mk[..., i] > .5 for i in range(3))
    head = (mk[..., :3].max(-1) < .3) & (mk[..., 3] > .3)
    own = np.zeros(al.shape, int)
    for i in range(1, look + 1):
        d = np.abs(pm[i] - pm[i - 1]).max(-1) > .022
        if i == 1 and s > 1 and (d & head & (L > .06)).sum() > .12 * (head & (L > .06)).sum():
            d &= ~head  # 맨몸 그림의 얼굴만 살짝 다른 장면 (idle_p_7): 얼굴은 장비가 아님
        d &= ~leg | (K.grow(tor, s))
        d &= K.grow(erode(K.grow(d, 1), 1) & (P.blur(d.astype(np.float32), s) > .45), 1)
        own[d & k] = i
    c = (L - rgb.min(-1)) / np.maximum(L, .02)
    gr, br = rgb[..., 1] / np.maximum(rgb[..., 0], .02), rgb[..., 2] / np.maximum(rgb[..., 0], .02)
    U, V = P.local(mk[..., :3] * mk[..., 3:], k, s)
    Ui, Vi = (U * 2).astype(int) % 384, (V * 2).astype(int) % 384
    q = np.log(L + .006)
    lq = wide(q, kk, 5 * s)
    det = np.clip(blur(q, 1 if s == 1 else 2) - lq, -.9, .9)  # 원래 그림의 굴곡 (어두운 곳도 같은 세기로)
    lit = np.clip((lq - wide(q, kk, 14 * s)) * .5, -.5, .5)
    hide = G['hide'][Vi, Ui]
    val, out = np.full(L.shape, np.nan), np.zeros(rgb.shape)
    owner = np.full(L.shape, '', dtype='U8')

    def put(m, mat, v):
        out[m] = tone(mat, cls, v)[m]
        owner[m] = mat
        val[m] = v[m]

    # ── 옷·장화 (0단계 몸)
    R = sum(relief(p & k, s) * (p & k) for p in (tor, arm, leg))
    fold = np.sin(V * .62 + 1.7 * np.sin(U * .21) + hide * 1.1) * step(hide, -.4, .9)
    fine = np.clip(q - blur(q, 2 * s), -.5, .5)
    vc = .345 + .27 * R + .2 * det + .1 * lit + .085 * fold + .12 * fine + G['cloth'][Vi, Ui] * 1.2 + .03 * hide
    base = k & (own == 0) & ~head
    violet = wide(np.where(L > .03, (rgb[..., 2] - rgb[..., 1]) / np.maximum(L, .03), 0), kk * (L > .03) + 1e-3, s) > .11
    if leg.sum() > 40:
        ty, tx = np.nonzero(leg & k)
        hy, hx = (np.nonzero(tor & k)[i].mean() if (tor & k).any() else 0 for i in (0, 1))
        far = np.hypot(np.arange(L.shape[0])[:, None] - hy, np.arange(L.shape[1])[None] - hx)
        boot = leg & (far > np.percentile(far[ty, tx], 97) * .62)
    else:
        boot = np.zeros(L.shape, bool)
    skin = base & arm & (c > .4) & (gr > .3) & (gr < .85) & (br < .72) & (L > .06) & (own == 0)
    if cls == 'berserker':
        skin = base & ~leg
    else:
        skin = opened(K.grow(skin, 1) & base & arm, s, 2)
    put(base & ~skin, 'cloth', vc)
    if cls == 'mage':
        put(opened(base & ~skin & ~leg & violet & (wide(L, kk, 2 * s) > .035), s, 2), 'velvet', vc + .04 + .08 * det)
        lace = base & tor & (owner == 'cloth')
        put(lace, 'cloth', vc - .06 + .12 * det)
    put(base & boot, 'boot', vc + .06 * det + .05 + G['leather'][Vi, Ui] * .8)
    # 장화를 감은 끈: 광전사 넓은 가죽 띠, 궁수 엇갈린 끈, 강령술사 드문 띠와 쇠고리
    if cls != 'mage':
        per = {'berserker': 10.5, 'archer': 12., 'necromancer': 13.5}[cls]
        x = V / per + .14 * np.sin(U * .3)
        if cls == 'archer':
            ux = U / per * 1.15
            a, b_ = np.abs((x + ux) % 1 - .5), np.abs((x - ux) % 1 - .5)
            cut, lip = np.minimum(a, b_) < .075, np.minimum(np.abs(a - .14), np.abs(b_ - .14)) < .05
        else:
            a = np.abs(x % 1 - .5)
            h0 = .2 if cls == 'necromancer' else .06
            cut, lip = np.abs(a - h0) < .06, (a < h0 - .03) if cls == 'necromancer' else (np.abs(a - .15) < .05)
        m = base & boot & cut
        out[m] = out[m] * .42
        m = base & boot & lip & ~cut
        out[m] = np.clip(out[m] * 1.35 + .012, 0, 1)

    # ── 살: 흙빛으로 가라앉히고 근육 골을 또렷하게
    def flesh(m, hard):
        g0 = rgb.mean(-1, keepdims=True)
        t = rgb * .8 + g0 * .2 * np.array([1.06, .98, .9])
        e = L - wide(L, kk, 4 * s)
        e2 = L - blur(L, s)
        t = t * np.clip(1 + (e * 2.2 + e2 * 2.5) * hard + hide * .05 * hard, .35, 1.6)[..., None]
        t = np.where(t > .3, .3 + (t - .3) * .75, t)
        out[m] = np.clip(t * (.9 if hard > .6 else 1), 0, 1)[m]
        owner[m] = 'skin'
    flesh(skin, 1. if cls == 'berserker' else .5)
    flesh(k & head, .45)

    # ── 더해진 장비
    warm = .4 + .2 * R * .5 + .28 * det + .14 * lit + G['leather'][Vi, Ui] + .03 * hide
    gear = own > 0
    d1, d2, d3 = own == 1, own == 2, own == 3
    glow = gear & (L > .55) & (c > .2) if cls == 'mage' else gear & (gr > 1.12) & (L > .25) if cls == 'necromancer' else np.zeros(L.shape, bool)
    furs, shoulder = [], None
    if cls == 'berserker':
        put(gear, 'leather', warm)
        f1 = opened(d2 & ~arm, 3 * s, 3)
        buck = d3 & ~arm & K.grow(np.abs(pm[1] - pm[0]).max(-1) > .022, 5 * s) & ~K.grow(f1, 2 * s)
        f2 = opened(d3 & ~arm & ~buck, 2 * s, 2)
        metal = gear & ~f1 & ~f2 & (c < .33) & (L > .1) & (own >= 2)
        put(metal, 'iron', .42 + .4 * det + .2 * lit + .2 * R)
        put(opened(buck & ((L > .14) | (L < .06)), s, 2), 'bone', np.where(L < .1, .03, .3 + .85 * L + .3 * det))
        big = opened(gear & ~arm & ~f1 & ~f2, 2 * s if s > 1 else 1, 1) & ((own < 3) | buck)
        flesh(gear & ~arm & ~f1 & ~f2 & ~big & ~metal & (owner != 'bone') & (c > .42), 1.)
        furs = [(f1, 'fur', 11), (f2, 'fur2', 23)]
    elif cls == 'archer':
        put(gear, 'leather', warm)
        furs = [(opened(d3, s, 1), 'feather', 31)]
        m = d3 & ~furs[0][0]
        put(m, 'leather', warm - .05)
    elif cls == 'mage':
        put(gear, 'leather', warm)
        sil = gear & (own >= 2) & ((L > .3) & (c < .22) | (L - wide(L, kk, 3 * s) > .07) & (c < .3))
        vio = gear & (own >= 2)
        put(vio, 'velvet', vc)
        put(vio, 'velvet', .34 + .22 * R + .22 * det + .12 * lit + .08 * fold + G['cloth'][Vi, Ui] * 1.2)
        put(sil & ~d3, 'silver', .36 + .3 * np.clip(fine, 0, .5) + .15 * lit)
        up = np.zeros(L.shape, bool)
        by = np.nonzero((np.abs(pm[1] - pm[0]).max(-1) > .022) & ~arm)[0]
        if look == 3 and len(by):
            up = np.ones(L.shape, bool)
            if yaw == -45 or (leg & k).sum() < 5 or np.nonzero(leg & k)[0].mean() > by.mean() + 12 * s:
                up &= np.arange(L.shape[0])[:, None] < by.mean() - 3 * s
            else:
                up &= ~K.grow(leg, 3 * s)
        pl = opened(erode(K.grow(d3 & ~glow & up, s), s) & k, s, 1)
        pv = .4 + .5 * wide(det, kk, s) + .3 * lit + .2 * R
        ed = pl & ~erode(pl, 1)
        put(pl, 'plate', P.facet(pv + G['steel'][Vi, Ui] * .3, .17, .1) * .75 + pv * .25 + .22 * np.clip(fine, 0, .4) + .16 * ed + G['steel'][Vi, Ui] * .5)
    else:
        red = gear & (gr < .62) & (c > .35)
        put(gear, 'cloth', vc)
        bn = gear & ~red & ((c < .34) & (L > .07) | (own >= 2) & (L > .07))
        put(bn, 'bone', .4 + .42 * det + .2 * lit + .14 * R + G['leather'][Vi, Ui] * .8 + .03 * hide)
        put(red, 'sash', .38 + .2 * R + .2 * det + G['cloth'][Vi, Ui])

    # ── 허리띠: 둥근 소시지 → 납작한 띠 + 징·바느질
    belt = opened((own == 1) & ~arm, s, 1) if cls != 'necromancer' else opened(gear & (owner == 'sash'), s, 1)
    b1 = np.abs(pm[1] - pm[0]).max(-1) > .022
    if belt.sum() > 30 * s:
        u, v = axes(belt)
        t, w = strip(belt, u, v)
        th = np.arcsin(np.clip(t, -.98, .98))
        prof = .4 + .2 * step(w, .3, .08) - .16 * step(w, .7, .98) - .1 * np.abs(t) ** 3
        rad = max(np.abs(u[belt]).max(), 1)
        if cls == 'necromancer':
            f = np.sin(th * 5.5 + w * 5.2 + .8 * np.sin(th * 3)) + .5 * np.sin(th * 11 - w * 4)
            put(belt, 'sash', prof - .02 + .11 * f + G['cloth'][Vi, Ui])
        else:
            for a in (.2, .8):
                prof = prof - (.15 if s > 1 else .08) * np.exp(-((w - a) / .07) ** 2) * (.55 + .45 * np.sin(th * rad * 1.1 / s))
            put(belt, 'leather', prof + .05 * det + G['leather'][Vi, Ui] * 1.1 + .03 * hide)
            n = {'berserker': 5.5, 'archer': 3.2, 'mage': 3.}[cls]
            ph = (th + np.radians(yaw)) * n / np.pi * 2
            e = np.hypot(((ph % 1) - .5) * rad * np.pi / 2 / n * np.cos(th), (w - .5) * (belt.sum() / (2 * rad)))
            m = belt & (e < (1.7 if s > 1 else .95))
            put(m, 'iron', .62 - .25 * (w - .5) * 2 + 0 * L)
            put(belt & ~m & (e < (2.7 if s > 1 else 0)), 'leather', .08 + 0 * L)
        if cls in ('archer', 'mage') and yaw != 90:  # 앞쪽 쇠고리
            a0 = -.12 if yaw == 0 else 0
            hgt = belt.sum() / (2 * rad)
            e = np.maximum(np.abs(t - a0) * rad / (hgt * .62), np.abs(w - .5) * 2 / 1.05)
            put(belt & (e < 1.05), 'iron' if cls == 'archer' else 'silver', .6 - .3 * (w - .4) + 0 * L)
            put(belt & (e < .5), 'leather', .1 + 0 * L)
    # 가죽 가슴·팔 보호대: 판을 나누는 골과 바느질
    if cls == 'archer' and look > 1:
        m = d2 & (owner == 'leather')
        u, v = axes(tor & k)
        e = np.clip(q - lq, -.9, .9)
        put(m, 'leather', P.facet(.42 + .34 * e + .18 * lit + .14 * R, .13, .12) * .6 + (.42 + .34 * e + .18 * lit + .14 * R) * .4 + .3 * fine + G['leather'][Vi, Ui] * 1.2 + .04 * hide)
    if cls == 'mage' and look == 3 and pl.sum() > 30 * s:
        shoulder = pl
    m = gear & arm & (owner == 'leather')
    if m.sum() > 20:
        cut = np.abs((V / (5.2 if s > 1 else 4.6)) % 1 - .5)
        put(m, 'leather', .4 + .22 * R + .16 * det - .2 * step(cut, .14, .04) + .1 * step(np.abs(cut - .2), .07, .02) + G['leather'][Vi, Ui])

    # ── 갈비뼈 갑옷: 살 사이를 어둡게 파내고 가슴뼈를 세움
    if cls == 'necromancer' and look == 3:
        m = opened(d3 & (owner == 'bone'), s, 2) | (d3 & tor)
        if m.sum() > 40:
            y, x = np.nonzero(m)
            cx, h0, h1 = np.median(x), np.percentile(y, 2), np.percentile(y, 98)
            yy, xx = np.mgrid[0:L.shape[0], 0:L.shape[1]]
            wdt = max(np.percentile(x, 97) - cx, cx - np.percentile(x, 3), 4)
            u = (xx - cx) / wdt
            pr = max((h1 - h0) / 5.2, 3.4)
            sgn = 1 if yaw != 90 else .6
            w = ((yy - h0) + sgn * pr * (1.15 * np.abs(u) ** 1.6)) / pr
            f = (w + .1) % 1
            rib = .5 + .3 * np.cos((f - .3) * 2 * np.pi * .9) - .16 * u - .12 * np.abs(u) ** 2 + .1 * det + G['leather'][Vi, Ui]
            gapm = f > .68
            st = np.abs(u) < (.11 if s > 1 else .13)
            put(m, 'bone', np.where(gapm & ~st, -.1, rib))
            sm = m & gapm & ~st
            out[sm] = np.array(RAMP[cls]['cloth'][0]) * 1.2
            put(m & st, 'bone', .56 - .22 * (np.abs(((yy - h0) / pr) % 1 - .5) > .4) - .5 * np.maximum(u, 0) + .05 * det)
    # ── 마법사 앞자락: 주름 + 은 테 + 빛나는 글자, 끝은 해진 채로
    cutm = np.zeros(L.shape, bool)
    if cls == 'mage' and look == 3:
        m = opened(d3 & ~arm & (owner != 'plate') & ~K.grow(opened(b1 & ~arm, s, 1), s), 2 * s, 2)
        m = erode(K.grow(m, 3 * s), 3 * s) & k
        yb = np.nonzero(b1 & ~arm)[0]
        if len(yb):
            m &= np.arange(L.shape[0])[:, None] > yb.mean() + s
        if m.sum() > 60 * s:
            u, v = axes(m)
            if np.ptp(u[m]) < np.ptp(v[m]):
                u, v = v, u
            if np.corrcoef(u[m], np.nonzero(m)[0])[0, 1] < 0:
                u = -u
            t, w = strip(m, u, v)
            f = .3 + .13 * np.sin(w * 11 + .6 * np.sin(t * 3)) + .05 * det + G['cloth'][Vi, Ui] * 1.3 - .06 * t
            put(m, 'velvet', f)
            put(m & ((np.abs(w - .1) < .06) | (np.abs(w - .9) < .06)), 'silver', .42 + .1 * np.sin(t * 40))
            if s > 1:
                r = np.abs(w - .5) * 1.15 + np.abs(t + .12) * 1.25
                gl = m & ((np.abs(r - .27) < .045) | (np.abs(w - .5) < .04) & (np.abs(t + .12) < .42) | (np.abs(t + .12) < .025) & (np.abs(w - .5) < .12))
                out[gl] = (.42, .22, .72)
            e = 1 - (.16 + .13 * np.sin(w * 15 + 1) + .09 * np.sin(w * 31))
            cutm = m & (t > e)
            cutm |= K.grow(cutm, 3 * s) & (line | (al > .02) & ~k) & ~K.grow(m & ~cutm, 1) & ~(B[2][..., 3] < 0)
    # ── 빛나는 돌·눈
    if glow.any():
        g1 = K.grow(glow, 1) & gear & (L > .3)
        q_ = np.array([.62, .32, .98]) if cls == 'mage' else np.array([.2, .85, .4])
        out[g1] = np.clip(q_ * (.55 + .75 * np.clip((L[g1] - .3) / .6, 0, 1))[:, None] + (L[g1, None] > .85) * .25, 0, 1)
        owner[g1] = 'glow'

    # ── 재질이 맞닿은 곳: 위는 빛, 아래는 그늘
    for m in (gear & k, base & boot):
        mm = blur(m.astype(np.float32), 1)
        dn = np.clip(mm - np.roll(mm, -s, 0), 0, 1) * m
        sh = np.clip(np.roll(mm, 2 * s, 0) - mm, 0, 1) * (k & ~m)
        out *= (1 - .45 * dn - .55 * sh)[..., None]
    rim = kk * np.clip(kk - np.roll(np.roll(kk, s, 0), s, 1), 0, 1) * step(hide, -.6, .4)
    soft = ~np.isin(owner, ['skin', 'glow'])
    out = out * (1 + ((.3 if cls == 'mage' else .55) * rim * soft)[..., None]) + (.012 * rim * soft)[..., None]

    res = im.copy()
    kb = blur(kk, 1)[..., None]
    kb = np.where(k[..., None], np.maximum(kb, .8), 0)
    res[..., :3] = np.clip(rgb * (1 - kb) + out * kb, 0, 1)
    if cutm.any() and prev is not None:
        e = K.grow(cutm, 1) & ~cutm & (own == 3)
        res[cutm] = prev[cutm]
        res[e, :3] *= .3
    # ── 털·깃: 몸 바깥으로도 삐죽하게
    for F, mat, seed in furs:
        if F.sum() < 14 * s:
            continue
        ok = F | (~(al > .3)) | (line & ~K.grow(head, s)) | (k & tor & ~arm & (own < own[F].max()))
        hh = F.shape
        fe = mat in ('feather', 'plate')
        comps = [F]
        if mat == 'fur' and s > 0:  # 양 어깨를 따로 (중심이 달라 털이 바깥으로 눕게)
            left, seen = [], np.zeros(hh, bool)
            y, x = np.nonzero(F)
            for yy0, xx0 in zip(y, x):
                if seen[yy0, xx0]:
                    continue
                b = np.zeros(hh, bool)
                b[yy0, xx0] = True
                while True:
                    n = K.grow(b, 3) & F
                    if n.sum() == b.sum():
                        break
                    b = n
                seen |= b
                if b.sum() > 10 * s:
                    left.append(b)
            comps = left or [F]
        for i, f in enumerate(comps):
            r = tufts(f, ok, s, mat, *((5. * s, 5.2 * s, 4. * s) if mat == 'plate' else ((11.5 * s, 6.8 * s, 5.6 * s) if s > 1 else (9., 5.4, 4.6)) if fe else (6.4 * s, 3.1 * s, 2.5 * s) if s > 1 else (5.6, 2.9, 2.2)), down=1.15 if fe else .8, seed=seed + i, flat=fe)
            if r is None:
                continue
            v, cv = r
            big = wide(L, f.astype(np.float32), 5 * s)
            big = np.where(f, big, wide(big, f.astype(np.float32) + 1e-4, 4 * s))
            z = np.clip((big - np.median(L[f])) / max(np.median(L[f]), .03), -.7, .9) * .2 + .12 * relief(f, s) * f
            col = tone(mat, cls, {'feather': .42, 'plate': .4}.get(mat, .46) + v * (1 if s > 1 else .85) + z)
            cv = np.where(f, np.maximum(cv, 0), cv)
            hit = blur(cv, 1) > .42
            edge = K.grow(hit, 1 if s == 1 else 2) & ~hit & ~(al > .5) & ~K.grow(head, 1)
            a0 = res[..., 3]
            res[edge] = (.012, .012, .012, 1)
            cc = np.where(hit, 1, cv * f)[..., None]
            res[..., :3] = res[..., :3] * (1 - cc) + np.clip(col, 0, 1) * cc
            res[hit, 3] = 1
            al = res[..., 3]
    if cls == 'mage' and look >= 2 and neck is not None:
        df = np.abs(pm[3] - pm[2]).max(-1) > .022
        if look == 3 and shoulder is not None:  # 옛 어깨 장식을 지우고 앞 단계 몸으로
            old = shoulder | (K.grow(shoulder, 3 * s) & ((df & ~arm) | (np.abs(B[3][..., 3] - B[2][..., 3]) > .1)) & ~cutm & (line | ~k | (own == 3)) & ~(owner == 'velvet'))
            res[old] = prev[old]
        bl = opened(b1 & ~arm, s, 1)
        yy, xx = np.mgrid[0:L.shape[0], 0:L.shape[1]]
        flap = df & ~arm & (leg | tor) & (K.grow(leg, 9 * s))
        if bl.any():
            by, bx = np.nonzero(bl)
            wx = np.array([bx.mean(), by.mean()]) - neck
            flap &= (xx - bx.mean()) * wx[0] + (yy - by.mean()) * wx[1] > 3 * s * np.hypot(*wx)
        if (leg & k).sum() > 40 * s:
            R_.skirt(res, leg & k, tor & k, arm & k, bl, flap, neck, s, .9 if look == 3 else .55, yaw == 90, *move)
        if look == 3 and shoulder is not None and shoulder.sum() > 40 * s:
            hd = K.grow(head & k, 1) & (np.hypot(xx - neck[0], yy - neck[1]) < 34 * s)
            gem = None
            if yaw != 90 and (glow & K.grow(shoulder, 3 * s)).any():
                gy, gx = np.nonzero(glow & K.grow(shoulder, 3 * s))
                sy, sx = np.nonzero(shoulder)
                j = np.hypot(gx - sx.mean(), gy - sy.mean()).argmin()
                q_ = np.hypot(gx - gx[j], gy - gy[j]) < 4 * s
                gem = np.array([gx[q_].mean(), gy[q_].mean()])
            ax = np.array([0, 1.])
            if bl.any() and (leg & k).any():
                ax = R_.axis(wx, np.array([np.nonzero(leg & k)[1].mean() - bx.mean(), np.nonzero(leg & k)[0].mean() - by.mean()]))
            col, cv = R_.cape(shoulder, neck, ax, gem, s, move[0], np.hypot(*wx) if bl.any() else None)
            fr = (arm & k & ~K.grow(shoulder, 2 * s)) | hd
            on = R_.lay(res, col, cv, s, fr)
            if glow.any():  # 망토 밑의 돌은 가리고 가슴 보석만
                g1 &= ~on | ((np.hypot(xx - gem[0], yy - gem[1]) < 5 * s) if gem is not None else False)
        res[..., 3] *= K.grow(K.biggest(res[..., 3] > .3, 1, .03), 1)
        furs = [1]
    if furs and glow.any():  # 털·판 위로 보석이 다시 보이게
        res[g1, :3] = out[g1]
        e = K.grow(g1, 1) & ~g1 & k
        res[e, :3] *= .45
    return res


def robe_pose(f, port, yaw, pad):
    """목 자리(그림 위 점)와 자락의 흔들림·뒤로 끌림"""
    a, _, i = f.split('_')
    i = int(i)
    q = POSES['mage'][f'p:{a}_{i}' if port else f'{a}_{i}']
    sc, o, tilt = (164., (200 + pad, 432 + pad), 78) if port else (82., (160 + pad, 248 + pad), 60)
    n = K.cam(tilt, yaw) @ (np.array(q['R']) @ np.array([0, .01, -.19]) + np.array(q['P']))
    n_ = {'idle': 16 if port else 6, 'walk': 8}.get(a, 12)
    w = np.sin(2 * np.pi * i / n_)
    sway, trail = {'idle': (1.1 * w, 1.), 'walk': (1.6 * w - 1.5, 5.), 'attack': (-1.5 * np.sin(np.pi * i / (12 if port else 6)), 2.5)}.get(a, (0., 1.))
    return np.array([o[0] + sc * n[0], o[1] - sc * n[1]]), (sway, trail)


def run(cls, port, src, out, looks=(1, 2, 3), frames=None):
    p, s, pad = ('p_', 2, 24) if port else ('', 1, 14)
    K.HEROES = src
    names = sorted(K.atlas(f'hero_{cls}_{p}body1')[1])
    items = {l: [] for l in looks}
    for f in names:
        if frames and f not in frames:
            continue
        B = [layer(src, f'hero_{cls}_{p}body{l}', f, pad) for l in range(4)]
        M = [layer(src, f'hero_{cls}_{p}mask{l}', f, pad // (2 if port else 1)) for l in range(4)]
        if port:
            M = [m.repeat(2, 0).repeat(2, 1) for m in M]
        yaw = -45 if port else 90 if '_b_' in f else 0
        prev = None
        for l in range(1, max(looks) + 1):
            robe = cls == 'mage' and l > 1 and l in looks
            if not robe or l < max(looks):
                done = now = paint(cls, l, B, M[l], s, yaw, prev).astype(np.float32)
            if robe:
                done = paint(cls, l, B, M[l], s, yaw, prev, *robe_pose(f, port, yaw, pad)).astype(np.float32)
            prev = now
            if l in looks:
                items[l].append((f, done))
    if frames:
        return items
    for l in looks:
        K.pack(f'hero_{cls}_{p}body{l}', [K.crop(f, im, pad) for f, im in items[l]], out)


if __name__ == '__main__' and '--' in sys.argv:
    # blender -t 1 --background --factory-startup --python body_paint.py -- <직업> <game|portrait> <원본 폴더> <출력 폴더>
    a = sys.argv[sys.argv.index('--') + 1:]
    if len(a) == 4 and a[1] in ('game', 'portrait'):
        run(a[0], a[1] == 'portrait', a[2], a[3])
