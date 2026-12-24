# 광전사·궁수·마법사·강령술사 투구 (유저: 가방 투구 말고 직업답게, 어둡고 각지게)
#   광전사: 가죽+털 모자 → 털가죽+뿔 → 짐승 머리뼈 / 궁수: 깊은 두건 → 두건+복면 → 매 부리 가면
#   마법사: 낡은 챙 모자 → 큰 꺾인 모자 → 마력 수정 관 / 강령술사: 찢어진 두건 → 두건+이빨뼈 → 해골 가면+뼈 왕관
# 머리 좌표·장면 자세·그리는 방법은 helm_make.py 와 같음 (x 옆, y 앞(-)·뒤(+), z 위, 원점 = 눈높이 가운데)
import os, sys, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import weapon_skin as K
import armor_paint as P
import helm_make as H
from helm_make import Model, ring, loft, cap, blade, stud, band, surf

H.MATS = ['steel', 'gold', 'dark', 'mail', 'leather', 'plate2', 'wing', 'cloth', 'trim', 'bone', 'horn', 'fur', 'fur2', 'crystal', 'glow', 'feather', 'hide']
MATS = H.MATS
P.GRAIN = P.GRAIN or P.grain()
BONE = [(.045, .032, .022), (.23, .185, .13), (.5, .43, .32), (.86, .8, .66)]
IRON = [(.013, .012, .015), (.1, .095, .1), (.28, .265, .27), (.7, .66, .62)]
LEATHER = [(.018, .011, .008), (.09, .054, .034), (.225, .142, .09), (.52, .38, .26)]
COL = {
    'berserker': {'fur': [(.018, .012, .009), (.1, .07, .05), (.25, .185, .13), (.52, .42, .31)], 'fur2': [(.009, .008, .009), (.048, .042, .043), (.13, .115, .112), (.33, .3, .285)],
                  'leather': LEATHER, 'hide': LEATHER, 'steel': IRON, 'plate2': IRON, 'bone': BONE, 'horn': [(.02, .014, .01), (.105, .075, .052), (.28, .21, .145), (.64, .53, .39)], 'glow': (.95, .2, .06)},
    'archer': {'cloth': [(.011, .013, .009), (.058, .066, .043), (.145, .16, .102), (.34, .35, .235)], 'trim': LEATHER, 'leather': LEATHER, 'steel': IRON,
               'plate2': [(.02, .013, .008), (.13, .088, .046), (.33, .235, .125), (.76, .61, .38)], 'feather': [(.014, .012, .011), (.085, .068, .055), (.235, .19, .15), (.6, .52, .41)], 'glow': (1., .62, .14)},
    'mage': {'cloth': [(.013, .01, .017), (.062, .046, .078), (.15, .115, .182), (.36, .3, .41)], 'trim': [(.02, .018, .026), (.15, .14, .17), (.36, .34, .39), (.78, .76, .8)], 'leather': LEATHER, 'hide': [(.015, .012, .013), (.07, .056, .06), (.17, .138, .142), (.39, .335, .33)],
             'steel': [(.014, .013, .02), (.105, .1, .13), (.29, .28, .34), (.74, .72, .8)], 'plate2': [(.022, .02, .03), (.14, .13, .17), (.33, .315, .39), (.78, .76, .85)],
             'crystal': [(.05, .015, .13), (.19, .065, .42), (.45, .22, .8), (.93, .78, 1.)], 'glow': (.75, .42, 1.)},
    'necromancer': {'cloth': [(.01, .008, .014), (.05, .042, .062), (.125, .108, .15), (.31, .28, .345)], 'trim': [(.02, .006, .008), (.085, .018, .022), (.19, .04, .042), (.4, .13, .11)], 'leather': LEATHER,
                    'bone': BONE, 'steel': IRON, 'glow': (.35, 1., .5)},
}


class Doll:
    """점 모음: 꺾인 판(Model) + 부드러운 천 + 털 뭉치"""
    def __init__(self, seed=3):
        self.g = np.random.default_rng(seed)
        self.p = []
        self.shade = 0.  # 투구 안 얼굴에 드리운 그늘
        self.M = Model()

    def add(self, X, N, m, a, gr):
        k = len(X)
        self.p.append((X, N, np.full(k, MATS.index(m)), np.broadcast_to(a, k).astype(float), np.broadcast_to(gr, k).astype(float)))

    def grid(self, G, m, fold=1., dens=9e5, keep=None, edge=(0, 0, 0, 0), ref=None, wrap=False, flat=.35, tone=0.):
        """점 격자로 만든 천·뿔. fold = 주름 골의 어두움, keep(u,v) = 남길 자리, edge = (처음행, 끝행, 처음열, 끝열) 가장자리 빛"""
        G = np.asarray(G, float)
        n, k = G.shape[:2]
        c = np.array([0, 0, -.03]) if ref is None else np.asarray(ref, float)
        du = np.gradient(G, axis=0)
        dv = np.gradient(G, axis=1) if not wrap else (np.roll(G[:, :-1], -1, 1) - np.roll(G[:, :-1], 1, 1)) / 2
        if wrap:
            dv = np.concatenate([dv, dv[:, :1]], 1)
        N = np.cross(du, dv)
        N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
        cc = c if c.ndim == 1 else c[:, None, :]
        N *= np.where(((G - cc) * N).sum(2, keepdims=True) < 0, -1, 1)
        nb = np.stack([np.concatenate([G[:1], G[:-1]]), np.concatenate([G[1:], G[-1:]]), np.concatenate([G[:, :1], G[:, :-1]], 1), np.concatenate([G[:, 1:], G[:, -1:]], 1)])
        cv = -((nb.mean(0) - G) * N).sum(2)  # + 볼록 / - 골
        cv[0] = cv[-1] = 0
        if not wrap:
            cv[:, 0] = cv[:, -1] = 0
        A = np.clip(cv / .0035, -1, 1) * .16 * fold
        a, b, d, e = G[:-1, :-1], G[1:, :-1], G[:-1, 1:], G[1:, 1:]
        ar = np.linalg.norm(np.cross(b - a, d - a), axis=2) / 2 + np.linalg.norm(np.cross(b - e, d - e), axis=2) / 2
        cnt = self.g.poisson(ar * dens) + 6
        I, J = np.nonzero(cnt)
        I, J = np.repeat(I, cnt[I, J]), np.repeat(J, cnt[I, J])
        s, t = self.g.random((2, len(I), 1))
        mix = lambda Q: Q[I, J] * (1 - s) * (1 - t) + Q[I + 1, J] * s * (1 - t) + Q[I, J + 1] * (1 - s) * t + Q[I + 1, J + 1] * s * t
        X, Ns, a_ = mix(G), mix(N), mix(A[..., None])[:, 0]
        Fn = N[:-1, :-1] + N[1:, :-1] + N[:-1, 1:] + N[1:, 1:]
        Ns = Ns * (1 - flat) + Fn[I, J] / 4 * flat
        Ns /= np.maximum(np.linalg.norm(Ns, axis=1, keepdims=True), 1e-9)
        u, v = (I + s[:, 0]) / (n - 1), (J + t[:, 0]) / (k - 1)
        L = np.linalg.norm(np.diff(G, axis=0), axis=2).sum(0).mean(), np.linalg.norm(np.diff(G, axis=1), axis=2).sum(1).mean()
        for w, dist in zip(edge, (u * L[0], (1 - u) * L[0], v * L[1], (1 - v) * L[1])):
            if w:
                a_ = a_ + w * np.clip(1 - dist / .008, 0, 1) - .5 * abs(w) * np.clip(1 - np.abs(dist - .013) / .005, 0, 1)
        U, V = (u * L[0] * 200 + 40).astype(int) % 384, (v * L[1] * 200 + 90).astype(int) % 384
        gr = P.GRAIN['leather' if m in ('leather', 'hide', 'horn', 'bone') else 'cloth'][U, V] * 1.3 + P.GRAIN['hide'][U, V] * .035
        if keep is not None:
            q = keep(u, v, X)
            X, Ns, a_, gr = X[q], Ns[q], a_[q], gr[q]
        self.add(X, Ns, m, a_ + tone, gr)

    def tufts(self, X, N, lay, r, ln, m, k=90, tone=0., lift=.35):
        """털 뭉치: 뿌리 X, 면 방향 N, 눕는 방향 lay. 끝이 뾰족하고 밝음"""
        n = len(X)
        g = self.g
        lay = np.broadcast_to(np.asarray(lay, float), X.shape)
        d = lay - (lay * N).sum(1, keepdims=True) * N
        d = d / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6) + N * lift + g.normal(size=X.shape) * .22
        d /= np.linalg.norm(d, axis=1, keepdims=True)
        e1 = np.cross(d, N + 1e-3)
        e1 /= np.maximum(np.linalg.norm(e1, axis=1, keepdims=True), 1e-6)
        e2 = np.cross(d, e1)
        L, R = ln * g.uniform(.65, 1.3, n), r * g.uniform(.7, 1.25, n)
        i = np.repeat(np.arange(n), k)
        t, an = g.random(n * k) ** .85, g.uniform(0, 6.283, n * k)
        rad = e1[i] * np.cos(an)[:, None] + e2[i] * np.sin(an)[:, None]
        w = (R[i] * (1 - t) ** .75)[:, None]
        q = X[i] + d[i] * (L[i] * t)[:, None] + rad * w - np.array([0, 0, .25]) * (L[i] * t * t)[:, None]
        nn = rad * .75 + N[i] * .8
        nn /= np.linalg.norm(nn, axis=1, keepdims=True)
        self.add(q, nn, m, tone - .2 + .36 * t + g.normal(0, .07, n)[i] + .05 * np.sin(an * 3 + i), 0.)

    def done(self, look):
        if self.M.t:
            D = H.points(self.M, look, 1.3e6)
            self.p.append((D['X'], D['N'], D['m'], D['a'], D['g']))
        X, N, m, a, g = (np.concatenate(q) for q in zip(*self.p))
        return dict(X=X, N=N, m=m, a=a, g=g, look=look, shade=self.shade)


def egg(g, n, a, c, keep):
    """머리를 덮는 달걀 겉면의 점과 방향"""
    q = g.normal(size=(n, 3))
    q /= np.linalg.norm(q, axis=1)[:, None]
    X = q * a + c
    N = q / a
    N /= np.linalg.norm(N, axis=1)[:, None]
    k = keep(X)
    return X[k], N[k]


def curve(pts, n):
    """점들을 지나는 부드러운 길"""
    pts = np.array(pts, float)
    p = np.concatenate([2 * pts[:1] - pts[1:2], pts, 2 * pts[-1:] - pts[-2:-1]])
    o = []
    for x in np.linspace(0, len(pts) - 1 - 1e-6, n):
        i, t = int(x), x - int(x)
        a, b, c, d = p[i:i + 4]
        o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(o)


def horn(D, pts, r0, r1, m, n=26, knots=7, sides=8, power=.8, amp=.13):
    """마디진 뿔 (끝이 뾰족)"""
    C = curve(pts, n)
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    up = np.array([.3, -.5, .8])
    G = []
    for i in range(n):
        e = np.cross(T[i], up)
        e /= np.linalg.norm(e)
        f = np.cross(T[i], e)
        t = i / (n - 1)
        r = r1 + (r0 - r1) * (1 - t) ** power
        r *= 1 + amp * (1 - t * .7) * np.abs(np.sin(t * knots * np.pi)) - amp * .5
        G.append([C[i] + (e * np.cos(a) + f * np.sin(a)) * r for a in np.linspace(0, 2 * np.pi, sides + 1)])
    D.grid(G, m, fold=1.6, ref=C, wrap=True, dens=1.6e6, flat=.6)


def crystal(M, root, tip, r, m='crystal', tw=.3, neck=.45, wide=.55):
    """여섯 모 수정: 가운데가 굵고 양 끝이 뾰족"""
    root, tip = np.array(root, float), np.array(tip, float)
    d = tip - root
    L = np.linalg.norm(d)
    d /= L
    e = np.cross(d, (.2, .9, .1))
    e /= np.linalg.norm(e)
    f = np.cross(d, e)
    R = lambda t, k: [root + d * L * t + (e * np.cos(a) + f * np.sin(a) * .8) * r * k for a in np.arange(6) * np.pi / 3 + tw]
    A, B = R(0, neck), R(wide, 1)
    mid = root + d * L * .5
    for i in range(6):
        j = (i + 1) % 6
        M.quad(A[i], A[j], B[j], B[i], m, ref=mid)
        M.tri(B[i], B[j], tip, m, ref=mid)


# ═════════ 두건 (궁수·강령술사) ═════════
def hood(D, seed, deep=.02, size=1., rag=0., cloth='cloth', trim=None, peak=.05, cowl=True, tone=0.):
    """앞이 깊은 두건 + 목을 감싼 천. rag = 찢어진 정도, peak = 뒤로 뾰족한 끝"""
    g = np.random.default_rng(seed)
    ts = np.array([0, .12, .3, .52, .72, .86, .95, 1.])
    wd = np.array([.094, .106, .117, .121, .112, .086, .05, .012]) * size
    ht = np.array([.118, .13, .137, .134, .115, .085, .055, .035]) * size
    n, k = 25, 45
    al = np.linspace(-1, 1, k)
    ph = g.uniform(0, 6.28, 6)
    G = np.zeros((n, k, 3))
    for i, t in enumerate(np.linspace(0, 1, n)):
        w, h = np.interp(t, ts, wd), np.interp(t, ts, ht)
        for j, a in enumerate(al):
            th = a * 2.35
            top = max(np.cos(th), 0)
            if abs(th) < np.pi / 2:
                x, z = w * np.sin(th), h * np.cos(th) ** .92
            else:
                s = (abs(th) - np.pi / 2) / (2.35 - np.pi / 2)
                x, z = np.sign(th) * w * (1 - .2 * s * s * (1 - t)), -.165 * size * s
            yf = -.128 - deep * top ** .6 + .03 * (1 - top) * (abs(th) > 1.3)
            y = yf + (.135 + peak * top - yf) * t ** 1.05
            z += -.012 + .02 * top * np.sin(t * 3.1) - .05 * peak / .05 * t ** 5 * top
            f = .0045 * np.sin(5 * th + 7 * t + ph[0]) * t + .005 * np.sin(17 * t + 2.2 * th * np.sign(th) + ph[1]) * (.25 + abs(a)) + .003 * np.sin(11 * t - 4 * th + ph[2])
            q = np.array([x, y, z])
            c = np.array([0, y * .4, -.03])
            G[i, j] = q + (q - c) / np.linalg.norm(q - c) * f
    tear = P.GRAIN['hide']
    ragf = None
    if rag:
        def ragf(u, v, X):
            e = tear[(v * 300).astype(int) % 384, 40] + .6 * tear[(v * 700).astype(int) % 384, 160]
            lo = np.minimum(v, 1 - v)
            b = tear[(u * 260).astype(int) % 384, 220]
            return (u > rag * .055 * (e + .7)) & (lo > rag * .03 * (b + .8))
    D.grid(G, cloth, keep=ragf, edge=(.3, 0, .16, .16), fold=1.15, tone=tone)
    if trim:  # 앞 가장자리 두꺼운 테
        T = np.stack([G[0] + (0, -.007, 0) - (G[0] - (0, 0, -.03)) * .03, G[2] + (G[2] - (0, 0, -.03)) * .05], 0)
        D.grid(np.stack([T[0], (T[0] + T[1]) / 2 + (T[1] - (0, 0, -.03)) * .035, T[1]]), trim, edge=(.1, .22, 0, 0), tone=.03)
    if cowl:
        n, k = 14, 61
        C = np.zeros((n, k, 3))
        for i, t in enumerate(np.linspace(0, 1, n)):
            for j, a in enumerate(np.linspace(0, 2 * np.pi, k)):
                r = np.interp(t, [0, .2, .55, 1], [.098, .116, .128, .165]) * size
                r += .006 * np.sin(6 * a + 5 * t + ph[3]) * t + .0075 * np.sin(t * 13 + 1.6 * np.sin(a + ph[4])) + .004 * np.sin(11 * a + ph[5]) * t
                fr = max(-np.cos(a), 0)  # 뒤쪽
                C[i, j] = (np.sin(a) * r * 1.04, -np.cos(a) * r + .006, -.118 + .02 * fr - .012 * (1 - fr) - t * (.085 + .02 * fr))
        rk = (lambda u, v, X: 1 - u > rag * .16 * (tear[(v * 400).astype(int) % 384, 90] + .8 * tear[(v * 900).astype(int) % 384, 10] + .8)) if rag else None
        D.grid(C, cloth, keep=rk, edge=(.18, .25, 0, 0), fold=1.2, wrap=True, ref=np.array([[0, 0, p[0, 2]] for p in C]), tone=tone - .05)
    D.shade = .5
    return G


# ═════════ 광전사 ═════════
def cap_keep(front, side, back):
    """털모자 자리: 앞·옆·뒤에서 내려오는 높이"""
    def f(X):
        a = np.arctan2(np.abs(X[:, 0]), -X[:, 1])
        return X[:, 2] > np.interp(a, [0, .75, 1.35, 1.9, 3.14], [front, front - .005, side, side - .02, back])
    return f


def berserker1():
    """기운 가죽 모자 + 털 테 + 귀덮개"""
    D = Doll(4)
    M = D.M
    R = [ring(.018, .1, .123, .12, .02), ring(.062, .099, .119, .118, .03), ring(.1, .078, .092, .094, .03), ring(.128, .044, .05, .054, .02)]
    loft(M, R, 'hide')
    cap(M, R[-1], (0, .006, .142), 'hide')
    path = [(0, -.13, .03), (0, -.124, .066), (0, -.097, .107), (0, -.052, .135), (0, .006, .15), (0, .06, .136), (0, .1, .107), (0, .125, .066), (0, .127, .03)]
    for a, b in zip(path, path[1:]):  # 가운데 기운 띠
        a, b = np.array(a), np.array(b)
        for s in (1, -1):
            w = np.array([s * .017, 0, 0])
            inn = lambda p: p + w - (p - np.array([0, 0, .03])) * .07
            M.quad(a, b, inn(b), inn(a), 'leather')
    for t in (.7, 1.6, 2.6, 3.6):
        for s in (1, -1):
            for z in (.052, .082):
                p = surf(R, z, s * t, .002)
                stud(M, p, (p[0], p[1], .03), .006, 'plate2')
    X, N = egg(D.g, 900, np.array([.106, .13, .115]), np.array([0, 0, -.01]), lambda X: np.abs(X[:, 2] - np.interp(np.arctan2(np.abs(X[:, 0]), -X[:, 1]), [0, .8, 1.4, 2, 3.14], [.03, .024, .005, -.02, -.04])) < .013)
    D.tufts(X[::2], N[::2], (0, 0, -1), .019, .03, 'fur', lift=.75, k=150, tone=.12)
    for s in (1, -1):  # 귀덮개
        X, N = egg(D.g, 700, np.array([.106, .12, .13]), np.array([0, .005, -.03]), lambda X: (X[:, 0] * s > .06) & (X[:, 1] > -.045) & (X[:, 1] < .05) & (X[:, 2] < .0) & (X[:, 2] > -.075))
        D.tufts(X[::2], N[::2], (0, .15, -1), .018, .032, 'fur', lift=.55, k=150, tone=.1)
    return D


def berserker2():
    """털가죽 두건 + 쇠 이마띠 + 굽은 두 뿔"""
    D = Doll(5)
    M = D.M
    X, N = egg(D.g, 2600, np.array([.108, .132, .125]), np.array([0, .004, -.008]), lambda X: cap_keep(.03, -.1, -.13)(X) & ~((X[:, 1] < -.045) & (X[:, 2] < .025)))
    D.tufts(X[::3], N[::3], np.stack([X[:, 0] * 2, X[:, 1] * 2 + .12, np.full(len(X), -.16)], 1)[::3], .024, .05, 'fur', lift=.5, k=230, tone=.03)
    n, k = 40, 2
    a = D.g.uniform(.85, 5.43, 230)
    q = np.stack([np.sin(a) * .115, -np.cos(a) * .125, D.g.uniform(-.13, -.08, 230)], 1)
    D.tufts(q, np.stack([np.sin(a), -np.cos(a), 0 * a], 1), (0, 0, -1), .024, .062, 'fur', lift=.7, tone=0., k=230)
    # 쇠 이마띠 (가운데가 뾰족하게 내려옴)
    R = [ring(.01, .118, .146, .13, .05), ring(.076, .118, .145, .13, .05)]
    band(M, R, .018, .064, 0, 3.4, 'steel', .012)
    for s in (1, -1):
        M.quad((0, -.17, .09), (s * .034, -.157, .07), (s * .026, -.158, .01), (0, -.176, -.034), 'plate2')
        for t in (.9, 1.7, 2.5):
            p = surf(R, .043, s * t, .01)
            stud(M, p, (p[0], p[1], 0), .0085, 'plate2')
        horn(D, [(s * .092, -.03, .062), (s * .15, -.036, .082), (s * .2, -.05, .125), (s * .205, -.075, .19), (s * .165, -.1, .235)], .034, .002, 'horn', knots=9)
        stud(M, (s * .098, -.03, .064), (s, 0, .35), .042, 'steel')
    return D


def berserker3():
    """짐승 머리뼈 (눈구멍·송곳니·큰 뿔) + 검은 갈기"""
    D = Doll(6)
    M = D.M
    # (앞뒤 자리, 꼭대기, 반너비, 바닥)
    S = [(-.268, .02, .02, -.014), (-.25, .042, .036, -.012), (-.21, .058, .043, -.002), (-.168, .078, .05, .006), (-.138, .118, .088, .03), (-.1, .145, .108, .028), (-.03, .163, .118, .03), (.05, .152, .11, .04), (.1, .115, .08, .05)]
    rows = []
    for y, tp, w, b in S:
        h = tp - b
        rows.append(np.array([(0, y, tp), (.42 * w, y, tp - .06 * h), (.8 * w, y + .004, tp - .3 * h), (w, y + .01, tp - .62 * h), (.88 * w, y + .012, b)]))
    for i in range(len(rows) - 1):
        for j in range(4):
            q = [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]]
            for s in (1, -1):
                M.quad(*[p * (s, 1, 1) for p in q], 'bone', ref=(0, (S[i][0] + S[i + 1][0]) / 2, (S[i][3] + S[i + 1][1]) / 2 - .01))
    for s in (1, -1):
        M.quad(*[p * (s, 1, 1) for p in (rows[0][0], rows[0][2], rows[0][4], np.array([0, S[0][0], S[0][3]]))], 'bone', ref=(0, -.2, .02))
        # 콧구멍, 눈구멍 (치켜뜬 모양) + 눈썹뼈
        M.quad((s * .004, -.274, .02), (s * .017, -.27, .026), (s * .019, -.27, .008), (s * .006, -.274, .0), 'dark', ref=(0, -.2, .02))
        e = [(s * .03, -.176, .072), (s * .05, -.162, .1), (s * .094, -.143, .104), (s * .1, -.13, .076), (s * .076, -.145, .05), (s * .044, -.168, .052)]
        c = np.mean(e, 0) + (s * .002, -.012, .004)
        for i in range(6):
            M.tri(e[i], e[(i + 1) % 6], c, 'dark', ref=(0, 0, .05))
        M.quad((s * .02, -.186, .086), (s * .052, -.176, .118), (s * .058, -.15, .13), (s * .02, -.166, .108), 'bone', ref=(0, -.1, .02))
        M.quad((s * .052, -.176, .118), (s * .11, -.142, .122), (s * .108, -.12, .134), (s * .058, -.15, .13), 'bone', ref=(0, -.1, .02))
        stud(M, c + np.array([s * -.002, -.004, -.002]), (s * .4, -1, .3), .0095, 'glow')
        # 광대뼈: 눈 밑에서 볼 옆으로
        blade(M, (s * .05, -.165, .03), (s * .112, -.045, .03), (0, .004, .013), (s * .01, 0, 0), 'bone', bend=(s * .03, -.012, -.028), full=True)
        # 이빨
        blade(M, (s * .03, -.25, .0), (s * .034, -.262, -.075), (0, .013, 0), (s * .011, 0, 0), 'bone', bend=(0, -.006, 0))
        for y, x, l in ((-.222, .041, .03), (-.2, .043, .036), (-.178, .047, .028)):
            blade(M, (s * x, y, .006), (s * x, y, .006 - l), (0, .01, 0), (s * .007, 0, 0), 'bone')
        horn(D, [(s * .09, -.03, .12), (s * .16, -.005, .15), (s * .225, .0, .15), (s * .268, -.04, .185), (s * .265, -.09, .25), (s * .235, -.115, .295)], .04, .002, 'horn', knots=11, n=34)
    # 검은 갈기
    X, N = egg(D.g, 1700, np.array([.112, .135, .135]), np.array([0, .012, -.015]), lambda X: (X[:, 1] > -.02) & (X[:, 2] > -.13) & ~((X[:, 1] < .02) & (X[:, 2] > .03)))
    D.tufts(X, N, np.stack([X[:, 0] * 2, X[:, 1] * 2, np.full(len(X), -.2)], 1), .018, .062, 'fur2', lift=.5, k=120, tone=.05)
    a = D.g.uniform(.72, 5.56, 380)
    q = np.stack([np.sin(a) * .125, -np.cos(a) * .125, D.g.uniform(-.18, -.09, 380)], 1)
    D.tufts(q, np.stack([np.sin(a), -np.cos(a), 0 * a], 1), (0, 0, -1), .024, .085, 'fur2', lift=.65, k=170, tone=.04)
    D.shade = .3
    return D


# ═════════ 궁수 ═════════
def archer1():
    """낡은 깊은 두건"""
    D = Doll(7)
    hood(D, 7, deep=.03, trim=None, rag=.35)
    return D


def mask_cloth(D, m, tone=0.):
    """코와 입을 가린 천"""
    n, k = 9, 21
    G = np.zeros((n, k, 3))
    for i, t in enumerate(np.linspace(0, 1, n)):
        for j, a in enumerate(np.linspace(-1.25, 1.25, k)):
            z = -.032 - t * .105 - .012 * (1 - np.cos(a)) * (t - .4)
            r = np.interp(t, [0, .25, .7, 1], [.112, .124, .118, .1])
            nose = .02 * np.exp(-(a / .2) ** 2) * np.interp(t, [0, .2, .5], [1, 1, 0])
            G[i, j] = (np.sin(a) * .09, -np.cos(a) * (r + nose) - .006 + .002 * np.sin(9 * t + 3 * abs(a)), z)
    D.grid(G, m, edge=(.3, 0, 0, 0), fold=1.2, tone=tone)


def archer2():
    """가죽 테 두른 두건 + 복면 + 깃털"""
    D = Doll(8)
    hood(D, 9, deep=.036, trim='trim', tone=-.02)
    mask_cloth(D, 'trim', -.06)
    M = D.M
    for a, l, w in ((20, .16, .014), (44, .13, .013)):  # 옆머리에 꽂은 깃
        a = np.radians(a)
        d = np.array([.25, np.sin(a), np.cos(a)])
        blade(M, (.112, .0, .05), np.array([.112, .0, .05]) + d * l, np.array([0, np.cos(a), -np.sin(a)]) * w, (.004, 0, 0), 'feather', full=True, bend=(.0, .012, 0))
    stud(M, (.115, -.002, .05), (1, 0, .2), .015, 'plate2')
    return D


def archer3():
    """매 부리 가면 (청동) + 뒤로 뻗은 깃"""
    D = Doll(9)
    hood(D, 12, deep=.022, trim='trim', size=1.02, tone=-.05)
    mask_cloth(D, 'trim', -.1)
    M = D.M
    for s in (1, -1):
        A = {'t0': (0, -.158, .092), 't1': (s * .05, -.146, .1), 't2': (s * .104, -.112, .098), 'b0': (0, -.182, .046), 'b1': (s * .04, -.168, .05), 'b2': (s * .098, -.118, .058),
             'e1': (s * .03, -.164, .004), 'e2': (s * .1, -.102, .02), 'c1': (s * .05, -.145, -.04), 'c2': (s * .097, -.09, -.02), 'k0': (0, -.226, .01), 'k1': (s * .021, -.18, .002), 'tip': (0, -.236, -.062), 'k2': (s * .018, -.17, -.036), 'u': (0, -.18, -.045)}
        q = lambda *n, m='plate2': M.quad(*[A[i] for i in n], m, ref=(0, 0, 0))
        q('t0', 't1', 'b1', 'b0')
        q('t1', 't2', 'b2', 'b1')
        q('b1', 'b2', 'e2', 'e1', m='dark')
        q('e1', 'e2', 'c2', 'c1')
        q('b0', 'b1', 'e1', 'k1')
        q('b0', 'k0', 'k1', 'k1')
        q('k1', 'e1', 'c1', 'k2')
        M.quad(A['k0'], A['k1'], A['k2'], A['tip'], 'steel', ref=(0, -.17, -.02))
        M.tri(A['tip'], A['k2'], A['u'], 'steel', ref=(0, -.2, 0))
        # 눈: 가늘고 날카로운 호박빛
        M.quad((s * .048, -.166, .022), (s * .088, -.133, .039), (s * .089, -.131, .031), (s * .054, -.161, .012), 'glow', ref=(0, 0, 0))
        # 눈썹 날
        blade(M, (s * .012, -.184, .052), (s * .135, -.095, .115), (0, .006, .014), (s * .006, -.008, 0), 'plate2', bend=(0, -.004, .0), full=True)
        for a, l, w in ((14, .15, .017), (34, .185, .019), (54, .195, .02), (74, .175, .019), (94, .14, .017)):
            a = np.radians(a)
            d = np.array([s * .42, np.sin(a), np.cos(a)])
            d /= np.linalg.norm(d)
            r = np.array([s * .108, -.045 + .02 * a, .078 - .03 * a])
            blade(M, r, r + d * l, np.array([0, np.cos(a), -np.sin(a)]) * w, (s * .005, 0, 0), 'feather', full=True, bend=(0, .01, .004))
        stud(M, (s * .118, -.04, .062), (s, -.4, .1), .02, 'plate2')
    return D


# ═════════ 마법사 ═════════
def hat(D, seed, brim, tall, bend, droop, m='cloth', rag=0., base=.035):
    """낡은 챙 모자: 물결치는 챙 + 구겨지며 뒤로 꺾인 몸통"""
    g = np.random.default_rng(seed)
    ph = g.uniform(0, 6.28, 5)
    k = 57
    A = np.linspace(0, 2 * np.pi, k)
    G = []
    for t in np.linspace(0, 1, 9):
        r = .104 + (brim - .104) * t
        G.append([(np.sin(a) * r * .97, -np.cos(a) * r * 1.03 + .004, base + .004 - droop * t ** 1.6 * (.55 + .45 * np.cos(2 * a)) + t * (.011 * np.sin(3 * a + ph[0]) + .007 * np.sin(5 * a + ph[1])) - .012 * t * (np.cos(a) > .3)) for a in A])
    G = np.array(G)
    tear = P.GRAIN['hide']
    kp = (lambda u, v, X: 1 - u > rag * .11 * (tear[(v * 380).astype(int) % 384, 60] + .7 * tear[(v * 800).astype(int) % 384, 200] + .2)) if rag else None
    up = np.array([[0, 0, p[0, 2] - 1.] for p in G])
    D.grid(G, m, ref=up, wrap=True, edge=(0, .3, 0, 0), keep=kp)
    Gd = G - (0, 0, .006)
    D.grid(Gd, m, ref=up + (0, 0, 2.), wrap=True, keep=kp, tone=-.22)  # 챙 아랫면
    C = curve([(0, .004, base), (0, .008, base + tall * .3), (0, .02, base + tall * .58), (0, .02 + bend * .45, base + tall * .82), (0, .02 + bend, base + tall * .93), (0, .02 + bend * 1.5, base + tall * .84)], 24)
    G = []
    for i, c in enumerate(C):
        t = i / 23
        r = np.interp(t, [0, .12, .4, .65, .85, 1], [.106, .1, .072, .046, .022, .003])
        r = r * (1 + .07 * np.sin(t * 21 + ph[2]) * (t > .15))
        T = C[min(i + 1, 23)] - C[max(i - 1, 0)]
        T /= np.linalg.norm(T)
        e = np.array([1., 0, 0])
        f = np.cross(T, e)
        G.append([c + (e * np.sin(a) * (1 + .05 * np.sin(4 * a + 9 * t + ph[3])) + f * -np.cos(a) * -1) * r for a in A])
    D.grid(G, m, ref=C, wrap=True, fold=1.4, dens=1.1e6)
    return C


def hat_band(D, base, m, h=.026, r=.109):
    A = np.linspace(0, 2 * np.pi, 41)
    D.grid([[(np.sin(a) * r * (1 - .1 * t), -np.cos(a) * r * (1 - .1 * t) + .005, base + .006 + h * t) for a in A] for t in np.linspace(0, 1, 4)], m, ref=np.array([[0, 0, base + .006 + h * t] for t in np.linspace(0, 1, 4)]), wrap=True, edge=(.2, .2, 0, 0))


def mage1():
    """낡고 처진 챙 모자"""
    D = Doll(10)
    hat(D, 21, .2, .165, .1, .05, m='hide', rag=1.)
    hat_band(D, .035, 'leather')
    stud(D.M, (.03, -.112, .054), (.25, -1, .1), .014, 'plate2')
    D.shade = .28
    return D


def mage2():
    """크고 뾰족한 모자 + 은 걸쇠 + 작은 수정"""
    D = Doll(11)
    hat(D, 24, .235, .33, .095, .04, rag=.35)
    hat_band(D, .035, 'trim', h=.032, r=.111)
    M = D.M
    for s in (1, -1):
        M.quad((0, -.126, .09), (s * .03, -.119, .07), (s * .024, -.121, .032), (0, -.128, .02), 'plate2', ref=(0, 0, .05))
        for a, h in ((38, .055), (62, .042)):
            a = np.radians(a)
            p = np.array([s * np.sin(a) * .114, -np.cos(a) * .114, .05])
            crystal(M, p, p + (s * .012, -.012, h), .0115)
    crystal(M, (0, -.13, .034), (0, -.138, .108), .0145)
    D.shade = .32
    return D


def mage3():
    """마력 수정이 박힌 관 (검은 은 + 떠 있는 조각)"""
    D = Doll(12)
    M = D.M
    R = [ring(-.012, .1, .118, .124, .06), ring(.062, .098, .118, .118, .06)]
    band(M, R, .0, .042, 0, 5, 'steel', .008)
    band(M, R, .038, .05, 0, 5, 'plate2', .013)
    band(M, R, -.006, .004, 0, 5, 'plate2', .011)
    at = lambda a, s, r=1.: np.array([s * np.sin(a) * .11 * r, -np.cos(a) * .128 * r, 0])
    for s in (1, -1):
        M.quad((0, -.15, .078), (s * .032, -.137, .054), (s * .024, -.138, .0), (0, -.153, -.036), 'plate2', ref=(0, 0, .02))
        for a, h, w in ((24, .125, .027), (68, .15, .03), (112, .095, .024), (150, .07, .022)):  # 검은 은 가시
            a = np.radians(a)
            o = at(a, s) / .12
            p = at(a, s) + (0, 0, .034)
            blade(M, p, p + o * .042 + (0, 0, h), np.array([np.cos(a) * s, np.sin(a), 0]) * w, o * .013, 'plate2', bend=o * .014)
        a = np.radians(46)
        p = at(a, s, 1.06) + (0, 0, .03)
        crystal(M, p, p + at(a, s) / .12 * .04 + (0, 0, .15), .0235)
        a = np.radians(90)
        p = at(a, s, 1.08) + (0, 0, .03)
        crystal(M, p, p + at(a, s) / .12 * .035 + (0, 0, .1), .019)
        crystal(M, (s * .205, -.03, .075), (s * .222, -.03, .175), .019, neck=.05, wide=.4)
    crystal(M, (0, -.148, .035), (0, -.18, .245), .031)
    stud(M, (0, -.153, .006), (0, -1, 0), .014, 'crystal')
    return D


# ═════════ 강령술사 ═════════
def necromancer1():
    """찢어진 검은 두건"""
    D = Doll(13)
    hood(D, 31, deep=.03, rag=1.)
    return D


def teeth(D, G, n, l, r=.0065):
    """두건 앞 가장자리에 매단 이빨뼈"""
    for v in np.linspace(.2, .8, n):
        x = v * (G.shape[1] - 1)
        j = int(x)
        p = G[0, j] * (1 - x + j) + G[0, j + 1] * (x - j)
        c = np.array([0, p[1], -.02])
        d = (c - p) / np.linalg.norm(c - p)
        t = np.cross(d, (0, 1., 0))
        blade(D.M, p - d * .008 + (0, -.006, 0), p + d * l + (0, -.008, 0), t * r, (0, .005, 0), 'bone')


def necromancer2():
    """두건 + 이빨뼈 테 + 이마의 새 머리뼈"""
    D = Doll(14)
    G = hood(D, 33, deep=.03, rag=.75, trim='trim')
    teeth(D, G, 13, .034)
    M = D.M
    for s in (1, -1):  # 이마 위 뼈: 부리가 아래로
        P0, P1, P2, P3, P4 = (0, -.17, .148), (s * .032, -.158, .138), (s * .036, -.17, .108), (s * .012, -.184, .092), (0, -.205, .055)
        M.quad(P0, P1, P2, P3, 'bone', ref=(0, -.1, .1))
        M.quad(P0, P3, P4, P4, 'bone', ref=(0, -.1, .1))
        M.quad((s * .009, -.181, .123), (s * .026, -.171, .127), (s * .029, -.176, .111), (s * .013, -.186, .106), 'dark', ref=(0, -.1, .1))
        horn(D, [(s * .066, -.1, .09), (s * .1, -.105, .125), (s * .115, -.12, .165), (s * .105, -.135, .195)], .0155, .0015, 'bone', knots=5, n=18)
    return D


def necromancer3():
    """해골 가면 + 뼈 왕관"""
    D = Doll(15)
    hood(D, 35, deep=.0, rag=.8, size=1.03, tone=-.05)
    D.shade = .62
    M = D.M
    # 해골 얼굴 (반쪽): 이마 → 눈구멍 → 광대 → 윗니
    A = lambda s: {'a0': (0, -.142, .098), 'a1': (s * .04, -.134, .095), 'a2': (s * .078, -.098, .078), 'b0': (0, -.162, .055), 'b1': (s * .036, -.158, .06), 'b2': (s * .088, -.112, .05), 'n0': (0, -.158, .018),
                   'n1': (s * .013, -.157, .012), 'o': (s * .096, -.098, .012), 'c1': (s * .034, -.158, -.022), 'c2': (s * .08, -.13, -.028), 'm0': (0, -.152, -.052), 'm1': (s * .036, -.144, -.055), 'm2': (s * .06, -.12, -.05), 't0': (0, -.147, -.068), 't1': (s * .034, -.138, -.07)}
    for s in (1, -1):
        a = A(s)
        q = lambda *n, m='bone': M.quad(*[a[i] for i in n], m, ref=(0, 0, 0))
        q('a0', 'a1', 'b1', 'b0')
        q('a1', 'a2', 'b2', 'b1')
        q('b0', 'b1', 'n1', 'n0')
        q('b1', 'b2', 'o', 'n1', m='dark')
        q('n1', 'o', 'c2', 'c1', m='dark')
        q('n0', 'n1', 'c1', 'm0')
        q('c1', 'c2', 'm2', 'm1')
        q('m0', 'c1', 'm1', 'm1')
        q('b2', 'o', 'c2', 'c2')
        # 눈썹뼈, 광대뼈
        blade(M, (s * .008, -.172, .048), (s * .1, -.108, .056), (0, .002, .013), (s * .004, -.012, 0), 'bone', bend=(s * .006, -.014, .012), full=True)
        blade(M, (s * .03, -.166, -.02), (s * .102, -.092, -.002), (0, 0, .013), (s * .006, -.01, 0), 'bone', bend=(s * .012, -.012, -.01), full=True)
        # 코, 이빨
        M.tri((s * .001, -.166, .012), (s * .013, -.164, -.024), (s * .001, -.167, -.018), 'dark', ref=(0, 0, 0))
        for i in range(4):
            x0, x1 = .002 + .0125 * i, .0125 + .0125 * i
            y = lambda x: -.154 + x * x * 7
            M.quad((s * x0, y(x0), -.05), (s * x1, y(x1), -.05), (s * (x1 - .001), y(x1) + .002, -.078 + .002 * i), (s * (x0 + .001), y(x0) + .002, -.08 + .002 * i), 'bone', ref=(0, 0, -.06))
        stud(M, (s * .05, -.15, .014), (s * .3, -1, .1), .012, 'glow')
    # 뼈 왕관
    n, k = 5, 41
    D.grid([[(np.sin(a) * r, -np.cos(a) * r * 1.12 + .004, z) for a in np.linspace(0, 2 * np.pi, k)] for z, r in ((.074, .124), (.082, .13), (.094, .128), (.102, .12))], 'bone', wrap=True, ref=np.array([[0, 0, .085]] * 4), edge=(-.1, .2, 0, 0))
    for a, l, w in ((0, .19, .019), (24, .13, .015), (48, .165, .017), (74, .11, .014), (102, .135, .015), (132, .09, .013), (160, .1, .013)):
        for s in ((1, -1) if a else (1,)):
            t = np.radians(a)
            o = np.array([s * np.sin(t), -np.cos(t) * 1.1, 0])
            p = o * .124 + (0, .004, .086)
            blade(M, p, p + o * .05 + (0, 0, l), np.array([np.cos(t), s * np.sin(t), 0]) * w, o * .011, 'bone', bend=o * .022)
    return D


# ═════════ 그리기 ═════════
KEY = H.KEY


def draw(D, cls, R, T, C, o, sc, size, ss, lift=0., fit=(1., (0, 0, 0)), head=(1., (0, 0, 0))):
    """점들을 앞뒤 가려 가며 그림. fit = 직업마다 투구 크기·자리, head = 머리통 크기·자리 (얼굴이 보일 곳)"""
    V = C @ R
    q = (D['X'] * fit[0] + fit[1]) @ V.T + C @ T
    n = D['N'] @ V.T
    v = .1 + lift + .66 * np.clip(n @ KEY, 0, 1) + .1 * np.clip(n[:, 1], 0, 1)
    h = KEY + (0, 0, 1)
    sp = np.clip(n @ (h / np.linalg.norm(h)), 0, 1) ** 10
    soft = np.isin(D['m'], [MATS.index(i) for i in ('cloth', 'fur', 'fur2', 'hide', 'leather', 'trim', 'feather')])
    v = v + np.where(soft, .06, .3) * sp + D['g'] + D['a']
    v = np.where(v > .5, .5 + .4 * np.tanh((v - .5) / .4), v)
    ramps = COL[cls]
    col, emit = np.zeros((len(v), 3)), np.zeros(len(v))
    for i, nm in enumerate(MATS):
        k = D['m'] == i
        if not k.any():
            continue
        if nm == 'dark':
            col[k] = (.008, .007, .009)
        elif nm == 'glow':
            col[k] = ramps['glow']
            emit[k] = 1
        elif nm == 'crystal':
            r, w = np.array(ramps[nm]), np.clip(v[k] * 1.05 + .06, 0, 1)
            col[k] = np.stack([np.interp(w, P.POS, r[:, j]) for j in range(3)], -1)
            emit[k] = .3
        else:
            r, w = np.array(ramps[nm]), np.clip(v[k] + {'plate2': .06}.get(nm, 0), 0, 1)
            col[k] = np.stack([np.interp(w, P.POS, r[:, j]) for j in range(3)], -1)
    back = (n[:, 2] < 0) & ~np.isin(D['m'], [MATS.index(i) for i in ('fur', 'fur2')])
    dim = np.array(ramps['cloth'][0]) * 1.1 if 'cloth' in ramps else np.array((.012, .011, .012))
    col[back] = dim
    emit[back] = 0
    hq = (H.head_proxy(True) * head[0] + head[1]) @ V.T + C @ T
    q = np.concatenate([q, hq])
    z0 = np.zeros(len(hq))
    col, kind, emit = np.concatenate([col, np.zeros((len(hq), 3))]), np.concatenate([np.ones(len(n)), z0]), np.concatenate([emit, z0])
    Hh, Wd = size[1] * ss, size[0] * ss
    x, y = ((o[0] + sc * q[:, 0]) * ss).astype(int), ((o[1] - sc * q[:, 1]) * ss).astype(int)
    ok = (x >= 0) & (x < Wd) & (y >= 0) & (y < Hh)
    idx, dz, cc, kd, em = (y * Wd + x)[ok], q[ok, 2], col[ok], kind[ok], emit[ok]
    under = np.bincount(idx, kd, Hh * Wd) > 0  # 투구 천이 뒤에라도 있는 자리
    zb = np.full(Hh * Wd, -9.0)
    np.maximum.at(zb, idx, dz)
    near = dz > zb[idx] - .0035
    idx, cc, kd, em = idx[near], np.clip(cc[near], 0, 1), kd[near], em[near]
    cnt = np.bincount(idx, minlength=Hh * Wd)
    mean = lambda w: np.bincount(idx, w, Hh * Wd) / np.maximum(cnt, 1)
    buf = np.stack([mean(cc[:, k]) for k in range(3)], -1).reshape(Hh, Wd, 3)
    ink = mean(kd)
    hit, hole = ((cnt > 0) & (ink > .5)).reshape(Hh, Wd), ((cnt > 0) & (ink <= .5)).reshape(Hh, Wd)
    line = K.grow(hit, max(1, int(round(1.3 * ss)))) & (~hole | K.grow(hit, max(1, int(round(.35 * ss)))))
    rgb = np.where(hit[..., None], buf, .012)
    al = line.astype(np.float32)
    if D['shade']:  # 두건·챙 아래 얼굴의 그늘: 위쪽일수록 짙게
        sh = hole & under.reshape(Hh, Wd) & ~line
        al = np.maximum(al, sh * D['shade'])
    down = lambda a: a.reshape((size[1], ss, size[0], ss) + a.shape[2:]).mean((1, 3))
    a4 = down(al)
    pm = down(rgb * al[..., None])
    im = np.concatenate([pm / np.maximum(a4, 1e-4)[..., None], a4[..., None]], -1)
    e = down((mean(em).reshape(Hh, Wd) * hit)[..., None] * buf)
    if e.max() > 0:  # 빛 번짐
        w = P.blur(e, 2) * .55 + P.blur(e, 6) * .8
        if sc > 100:
            w = P.blur(e, 4) * .6 + P.blur(e, 14) * 1.1
        g = w.max(-1)
        a0 = im[..., 3:]
        im[..., :3] = np.clip(im[..., :3] + w * a0, 0, 1)
        add = np.clip(g * .9, 0, .5)[..., None] * (1 - a0)
        im[..., :3] = np.where(add > .01, (im[..., :3] * a0 + w / np.maximum(g, 1e-3)[..., None] * add) / np.maximum(a0 + add, 1e-3), im[..., :3])
        im[..., 3:] = a0 + add
    return im


FIT = {'berserker': (1., (0, 0, 0)), 'archer': (.97, (0, .004, -.012)), 'mage': (.95, (0, .002, -.012)), 'necromancer': (.97, (0, .004, -.012))}
HEAD = {'berserker': (.97, (0, 0, 0)), 'archer': (.93, (0, .002, -.014)), 'mage': (.93, (0, .002, -.014)), 'necromancer': (.93, (0, .002, -.014))}
