# 성기사 투구 3종 (유저: 가방 투구 말고 성기사다운 기사 투구, 동글동글하지 않게) — 꺾인 판으로 만든 모형 → 점 → 장면마다 그림
# 머리 좌표: x 옆, y 앞(-)·뒤(+), z 위. 원점 = 눈높이 가운데 (옛 hero_looks.head_top)
import os, sys, json
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.environ.get('PAINT_DIR', HERE), os.environ.get('SKIN_DIR', HERE)]
import weapon_skin as K
import armor_paint as P

MATS = ['steel', 'gold', 'dark', 'mail', 'leather', 'plate2', 'wing']


class Model:
    def __init__(self):
        self.t = []  # (삼각형 3점, 바깥 방향 기준점, 재질)

    def tri(self, a, b, c, m, ref=None):
        a, b, c = (np.array(v, float) for v in (a, b, c))
        n = np.cross(b - a, c - a)
        if np.linalg.norm(n) < 1e-9:
            return
        g = (a + b + c) / 3
        r = np.array([0, 0.0, g[2] - 0.03]) if ref is None else np.array(ref, float)
        if n @ (g - r) < 0:
            b, c = c, b
        self.t.append((a, b, c, MATS.index(m)))

    def quad(self, a, b, c, d, m, ref=None):
        self.tri(a, b, c, m, ref)
        self.tri(a, c, d, m, ref)


def ring(z, rx, yf, yb, keel=0.0, dz=(0, 0, 0, 0, 0, 0)):
    """앞에서 뒤로 여섯 꼭짓점 (반쪽)"""
    s = [(0, -yf), (.5 * rx, -yf * (.87 - keel)), (.88 * rx, -yf * (.5 - keel * .4)), (rx, .05 * yb), (.72 * rx, .72 * yb), (0, yb)]
    return np.array([(x, y, z + d) for (x, y), d in zip(s, dz)])


MIR = np.array([-1, 1, 1.0])


def loft(M, rings, m, st=(0, 5), skip=()):
    for i in range(len(rings) - 1):
        for j in range(st[0], st[1]):
            if (i, j) in skip:
                continue
            q = [rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]]
            M.quad(*q, m)
            M.quad(*[p * MIR for p in q], m)


def cap(M, r, apex, m, st=(0, 5)):
    for j in range(*st):
        M.tri(r[j], r[j + 1], apex, m)
        M.tri(r[j] * MIR, r[j + 1] * MIR, np.array(apex) * MIR, m)


def surf(rings, z, t, off=0.0):
    """겉면 위의 점: 높이 z, 둘레 t (0 앞 … 5 뒤, 음수 = 반대쪽)"""
    sg = -1 if t < 0 else 1
    t = min(abs(t), 4.999)
    j = int(t)
    line = [r[j] + (r[j + 1] - r[j]) * (t - j) for r in rings]
    line = sorted(line, key=lambda p: p[2])
    for a, b in zip(line, line[1:]):
        if z <= b[2] or b is line[-1]:
            k = (z - a[2]) / max(b[2] - a[2], 1e-6)
            p = a + (b - a) * k
            break
    d = np.array([p[0], p[1], 0])
    return (p + d / max(np.linalg.norm(d), 1e-6) * off) * (sg, 1, 1)


def patch(M, rings, pts, m, off):
    """겉면에 붙인 얇은 판. pts = [(z, t), …] 네 점"""
    M.quad(*[surf(rings, z, t, off) for z, t in pts], m)


def band(M, rings, z0, z1, t0, t1, m, off, n=None):
    """겉면을 따라 도는 띠 (양쪽)"""
    ts = [t0] + [i for i in range(int(np.floor(t0)) + 1, int(np.ceil(t1)))] + [t1]
    for a, b in zip(ts, ts[1:]):
        for s in (1, -1):
            e = 1e-9
            q = [surf(rings, z0, s * (a + e), off), surf(rings, z0, s * (b + e), off), surf(rings, z1, s * (b + e), off), surf(rings, z1, s * (a + e), off)]
            M.quad(*q, m)
            for i, k in ((0, 1), (3, 2)):  # 위아래 턱
                c0, c1 = q[i] * (1, 1, 1), q[k] * (1, 1, 1)
                d0, d1 = [v - np.array([v[0], v[1], 0]) / max(np.hypot(v[0], v[1]), 1e-6) * (off + .002) for v in (c0, c1)]
                M.quad(c0, c1, d1, d0, m, ref=((c0 + c1) / 2 + (0, 0, .02 if i == 0 else -.02)))


def blade(M, root, tip, wide, thick, m, bend=(0, 0, 0), full=False):
    """마름모 단면의 칼날: root 에서 tip 으로, 폭 방향 wide, 두께 방향 thick"""
    root, tip, wide, thick, bend = (np.array(v, float) for v in (root, tip, wide, thick, bend))
    N = 4
    rows = []
    for i in range(N + 1):
        t = i / N
        c = root + (tip - root) * t + bend * 4 * t * (1 - t)
        w = (((.55, .85, 1, .8)[i] if full else (1 - t) ** .75)) if i < N else 0
        rows.append([c + wide * w, c + thick * w, c - wide * w, c - thick * w])
    for a, b in zip(rows, rows[1:]):
        g = sum(a) / 4 * .5 + sum(b) / 4 * .5
        for j in range(4):
            M.quad(a[j], a[(j + 1) % 4], b[(j + 1) % 4], b[j], m, ref=g)


def stud(M, c, n, r, m):
    n = np.array(n, float) / np.linalg.norm(n)
    u = np.cross(n, (0, 0, 1.0))
    u /= np.linalg.norm(u)
    v = np.cross(n, u)
    c = np.array(c, float)
    R = [c + (u * np.cos(a) + v * np.sin(a)) * r for a in np.arange(6) * np.pi / 3]
    for i in range(6):
        M.tri(R[i], R[(i + 1) % 6], c + n * r * .6, m, ref=c - n * r)


def helm1():
    """1·2단계: 뾰족한 쇠 투구 + 코가리개 + 사슬 목가리개 (얼굴 보임)"""
    M = Model()
    R = [ring(.02, .104, .125, .116, .04), ring(.075, .1, .118, .112, .05), ring(.118, .076, .088, .09, .05), ring(.15, .042, .047, .056, .04)]
    loft(M, R, 'steel')
    cap(M, R[-1], (0, .008, .174), 'steel')
    band(M, R, .012, .046, 0, 5, 'plate2', .007)
    for t in (1, 2, 3, 4):
        for s in (1, -1):
            p = surf(R, .029, s * (t - .02), .008)
            stud(M, p, (p[0], p[1], 0), .0065, 'plate2')
    # 앞뒤로 넘어가는 가운데 띠 (모서리가 선 능선)
    path = [(0, -.133, .045), (0, -.127, .077), (0, -.096, .12), (0, -.053, .154), (0, .008, .181), (0, .062, .154), (0, .097, .12), (0, .119, .077), (0, .124, .045)]
    for a, b in zip(path, path[1:]):
        a, b = np.array(a), np.array(b)
        for s in (1, -1):
            w = np.array([s * .015, 0, 0])
            inn = lambda p: p + w - (p - np.array([0, .0, .03])) * .06
            M.quad(a, b, inn(b), inn(a), 'plate2')
    # 코가리개
    a, b = np.array([0, -.148, .045]), np.array([0, -.158, -.062])
    for s in (1, -1):
        M.quad(a, b, b + (s * .012, .012, .004), a + (s * .021, .014, 0), 'plate2')
        M.tri(b, b + (s * .012, .012, .004), b + (0, .004, -.016), 'plate2')
    # 사슬: 볼 옆 → 목 (얼굴 앞은 비움)
    C = [ring(.016, .108, .12, .118), ring(-.045, .11, .118, .122), ring(-.108, .112, .118, .128), ring(-.15, .126, .132, .142), ring(-.19, .146, .15, .162)]
    loft(M, C, 'mail', skip=[(0, 0), (0, 1), (1, 0), (1, 1)])
    M.hollow = True
    return M


def helm2():
    """3·4단계: 앞이 각지게 나온 면갑 투구, 가는 눈 틈"""
    M = Model()
    R = [ring(-.13, .102, .11, .118), ring(-.05, .108, .12, .12), ring(.035, .112, .13, .124, .06), ring(.088, .104, .116, .122, .08), ring(.128, .078, .076, .106, .06), ring(.152, .042, .03, .08)]
    loft(M, R, 'steel', st=(2, 5))
    loft(M, R[2:], 'steel', st=(0, 2))
    cap(M, R[-1], (0, .04, .168), 'steel')
    # 정수리 날
    out = [(-.143, .05), (-.137, .1), (-.09, .152), (-.03, .182), (.045, .193), (.112, .165), (.142, .11), (.138, .05)]
    inn = [(-.126, .045), (-.113, .09), (-.072, .13), (-.025, .154), (.04, .166), (.094, .138), (.12, .1), (.121, .05)]
    for i in range(7):
        for s in (1, -1):
            M.quad((0, *out[i]), (0, *out[i + 1]), (s * .011, *inn[i + 1]), (s * .011, *inn[i]), 'plate2', ref=(0, *inn[i]))
    # 면갑
    V = [ring(.056, .118, .15, .12, .08), ring(.016, .122, .168, .12, .1), ring(-.006, .122, .176, .12, .13), ring(-.052, .121, .226, .12, .27), ring(-.105, .112, .176, .12, .16), ring(-.15, .1, .134, .12, .05)]
    loft(M, V[:2], 'plate2', st=(0, 3))
    loft(M, V[2:], 'plate2', st=(0, 3))
    E = [ring(.018, .117, .15, .12, .1), ring(-.008, .117, .15, .12, .1)]
    loft(M, E, 'dark', st=(0, 3))
    # 숨구멍
    for z, t in ((-.05, .42), (-.05, .72), (-.075, .3), (-.075, .6), (-.098, .42), (-.098, .72)):
        for s in (1, -1):
            c = surf(V[2:], z, s * t, .003)
            for d in ((0, 0, .0065),):
                k = surf(V[2:], z, s * (t + .1), .003) - c
                M.quad(c + k * .9, c + np.array(d), c - k * .9, c - np.array(d), 'dark')
    # 돌쩌귀
    for s in (1, -1):
        c = np.array([s * .119, -.012, .026])
        stud(M, c, (s, 0, 0), .024, 'gold')
        stud(M, c + (s * .01, 0, 0), (s, 0, 0), .009, 'plate2')
    # 목 판 두 겹
    for a, b in (((-.128, .112, .136, .128), (-.162, .128, .156, .148)), ((-.158, .122, .148, .14), (-.198, .146, .176, .168))):
        G = [ring(*a, .03), ring(*b, .03)]
        loft(M, G, 'steel')
        band(M, G, b[0], b[0] + .009, 0, 5, 'plate2', .004)
    return M


def helm3():
    """5단계: 각진 큰 투구, 십자 눈구멍 + 낡은 금테, 날 선 볏, 짧은 쇠 날개"""
    M = Model()
    dz = (-.045, -.02, 0, .004, .0, -.006)
    R = [ring(-.158, .112, .15, .126, .1, dz), ring(-.06, .122, .172, .13, .12), ring(.03, .125, .168, .131, .12), ring(.062, .123, .16, .13, .11), ring(.112, .102, .12, .114, .08), ring(.142, .056, .058, .07, .04)]
    loft(M, R, 'steel')
    cap(M, R[-1], (0, .008, .15), 'steel')
    F = R[:4]
    # 십자: 금테 → 검은 틈
    band(M, F, -.022, .036, 0, 2.2, 'gold', .005)
    for s in (1, -1):
        for z0, z1 in ((-.116, -.022), (.036, .062)):
            M.quad(*[surf(F, z, t, .006) for z, t in ((z0, 0), (z0, s * .44), (z1, s * .44), (z1, 0))], 'gold')
        M.quad(*[surf(R[3:5], z, t, .006) for z, t in ((.062, 0), (.062, s * .44), (.094, s * .38), (.094, 0))], 'gold')
        M.quad(*[surf(F, z, t, .0085) for z, t in ((-.098, 0), (-.094, s * .19), (.004, s * .19), (.004, 0))], 'dark')
        M.quad(*[surf(F, z, t, .0085) for z, t in ((.004, 0), (.004, s * .19), (.06, s * .19), (.06, 0))], 'dark')
    band(M, F, -.006, .02, 0, 2.02, 'dark', .0085)
    # 숨구멍 줄 (아래 볼판)
    for t in (.95, 1.2, 1.45):
        for z in (-.06, -.1):
            for s in (1, -1):
                M.quad(*[surf(F, z + a, s * (t + b), .003) for a, b in ((0, .05), (.013, 0), (0, -.05), (-.013, 0))], 'dark')
    # 금테: 아래 가장자리, 정수리 테
    for s in (1, -1):
        for j in range(5):
            a0, a1 = R[0][j] * (s, 1, 1), R[0][j + 1] * (s, 1, 1)
            o = lambda p, k: p + np.array([p[0], p[1], 0]) / max(np.hypot(p[0], p[1]), 1e-6) * k
            M.quad(o(a0, .005), o(a1, .005), o(a1, .006) + (0, 0, .015), o(a0, .006) + (0, 0, .015), 'gold')
    band(M, R[2:5], .06, .073, .36, 5, 'gold', .005)
    # 볏: 앞에서 뒤로 넘어가는 칼날
    out = [(-.176, .06), (-.198, .118), (-.158, .15), (-.1, .186), (-.03, .212), (.045, .226), (.12, .222), (.2, .196), (.166, .146), (.186, .1), (.15, .062), (.142, .0)]
    inn = [(-.15, .058), (-.14, .09), (-.114, .114), (-.08, .136), (-.03, .152), (.02, .155), (.064, .146), (.096, .124), (.112, .1), (.124, .078), (.129, .05), (.129, .0)]
    for i in range(len(out) - 1):
        for s in (1, -1):
            M.quad((0, *out[i]), (0, *out[i + 1]), (s * .012, *inn[i + 1]), (s * .012, *inn[i]), 'plate2', ref=(0, *inn[i]))
    # 옆 날개: 비스듬히 뒤로 펼친 넓은 칼날 깃 네 장
    for s in (1, -1):
        rt = np.array([s * .122, .02, .03])
        out = np.array([s * .72, .69, 0])
        for a, ln, w in ((6, .185, .026), (26, .162, .027), (48, .136, .027), (72, .106, .025)):
            a = np.radians(a)
            d = out * np.sin(a) + np.array([0, 0, np.cos(a)])
            side = out * np.cos(a) - np.array([0, 0, np.sin(a)])
            nn = np.cross(d, side)
            blade(M, rt + d * .01, rt + d * ln, side * w, nn * .011, 'wing', bend=side * -.012, full=True)
        stud(M, rt + (s * .008, -.01, 0), (s, -.3, 0), .027, 'gold')
        stud(M, rt + (s * .02, -.014, 0), (s, -.3, 0), .011, 'plate2')
    return M


def points(M, look, dens, seed=2):
    """삼각형 → 점: 자리, 면 방향, 재질, 밝기 더하기(모서리 닳음·홈), 무늬"""
    g = np.random.default_rng(seed)
    P.GRAIN = P.GRAIN or P.grain()
    key = lambda p: tuple(np.round(p * 2500).astype(int))
    E = {}
    ns, ms = [], []
    for i, (a, b, c, m) in enumerate(M.t):
        n = np.cross(b - a, c - a)
        ns.append(n / np.linalg.norm(n))
        ms.append(m)
        for u, v in ((a, b), (b, c), (c, a)):
            E.setdefault(tuple(sorted((key(u), key(v)))), []).append(i)
    X, N, MT, AD, GR = [], [], [], [], []
    for i, (a, b, c, m) in enumerate(M.t):
        ar = np.linalg.norm(np.cross(b - a, c - a)) / 2
        k = max(12, int(ar * dens))
        u, v = g.random((2, k, 1))
        f = u + v > 1
        u, v = np.where(f, 1 - u, u), np.where(f, 1 - v, v)
        p = a + (b - a) * u + (c - a) * v
        hi, lo = np.zeros(k), np.zeros(k)
        for s, e in ((a, b), (b, c), (c, a)):
            o = [j for j in E[tuple(sorted((key(s), key(e))))] if j != i and M.t[j][3] == m]
            d = (e - s) / np.linalg.norm(e - s)
            q = p - s
            ds = np.linalg.norm(q - (q @ d)[:, None] * d, axis=1)
            if not o:
                hi = np.maximum(hi, .9 * np.clip(1 - ds / .0065, 0, 1))
                continue
            j = o[0]
            ang = np.degrees(np.arccos(np.clip(ns[i] @ ns[j], -1, 1)))
            if ang < 19:
                continue
            cj = sum(M.t[j][:3]) / 3
            if (cj - s) @ ns[i] < 0:  # 볼록한 모서리 = 닳아서 빛남
                hi = np.maximum(hi, np.clip(ang / 45, .35, 1) * np.clip(1 - ds / .0065, 0, 1))
            else:
                lo = np.maximum(lo, np.clip(1 - ds / .016, 0, 1))
        nm = MATS[m]
        t = np.array([1, 0, 0]) if abs(ns[i][2]) > .8 else np.cross((0, 0, 1.0), ns[i]) / np.linalg.norm(np.cross((0, 0, 1.0), ns[i]))
        w = np.cross(ns[i], t)
        U, V = ((p @ t) * 164 + 60).astype(int) % 384, ((p @ w) * 164 + 90).astype(int) % 384
        gr = P.GRAIN[{'steel': 'steel', 'plate2': 'steel', 'wing': 'steel', 'gold': 'gold', 'leather': 'leather'}.get(nm, 'gold')][V, U] * (0 if nm == 'dark' else .8)
        worn = P.step(P.GRAIN['hide'][V, U], -.5, .5)
        if nm == 'mail':  # 고리 무늬
            aa = np.arctan2(p[:, 0], -p[:, 1]) * .13
            r = p[:, 2]
            row = np.floor(r / .0125)
            x = (aa / .017 + .5 * (row % 2)) % 1 - .5
            y = (r / .0125) % 1 - .5
            rr = np.hypot(x * 1.1, y * 1.15)
            gr = gr + np.where(np.abs(rr - .36) < .15, .16 + .25 * y, -.2)
        X.append(p)
        N.append(np.tile(ns[i], (k, 1)))
        MT.append(np.full(k, m))
        AD.append(hi * (.17 + .42 * worn) - lo * .28)
        GR.append(gr)
    return dict(X=np.concatenate(X), N=np.concatenate(N), m=np.concatenate(MT), a=np.concatenate(AD), g=np.concatenate(GR), look=look, hollow=getattr(M, 'hollow', False))


KEY = np.array([-.5, .62, .6]) / np.linalg.norm([-.5, .62, .6])


def head_proxy(face):
    """얼굴·목 자리 (여기가 앞이면 투구를 비워 몸 그림이 보임)"""
    g = np.random.default_rng(1)
    q = g.normal(size=(130000, 3))
    q /= np.linalg.norm(q, axis=1)[:, None]
    a, z = g.uniform(0, 2 * np.pi, 40000), g.uniform(-.3, -.1, 40000)
    neck = np.stack([.085 * np.cos(a), .01 + .085 * np.sin(a), z], 1)
    return np.concatenate([q * (.084, .108, .115) + (0, -.006, -.03), neck]) if face else neck


def draw(D, R, T, C, o, sc, size, ss, lift=0.0):
    V = C @ R
    q = D['X'] @ V.T + C @ T
    n = D['N'] @ V.T
    v = .1 + lift + .66 * np.clip(n @ KEY, 0, 1) + .1 * np.clip(n[:, 1], 0, 1)
    H = KEY + (0, 0, 1)
    v = v + .3 * np.clip(n @ (H / np.linalg.norm(H)), 0, 1) ** 10
    v = v + D['g'] + D['a']
    v = np.where(v > .5, .5 + .4 * np.tanh((v - .5) / .4), v)
    col = np.zeros((len(v), 3))
    for i, nm in enumerate(MATS):
        k = D['m'] == i
        if not k.any():
            continue
        if nm == 'dark':
            col[k] = (.006, .006, .008)
        else:
            col[k] = P.ramp({'plate2': 'steel', 'wing': 'steel', 'mail': 'steel'}.get(nm, nm), D['look'], v[k] + {'plate2': .06, 'wing': .17}.get(nm, 0))
    back = n[:, 2] < 0
    col[back] = (.012, .011, .012)  # 안쪽 면
    kind = np.ones(len(q))
    hq = head_proxy(D['hollow']) @ V.T + C @ T
    q = np.concatenate([q, hq])
    col = np.concatenate([col, np.zeros((len(hq), 3))])
    kind = np.concatenate([kind, np.zeros(len(hq))])
    Hh, Wd = size[1] * ss, size[0] * ss
    x, y = ((o[0] + sc * q[:, 0]) * ss).astype(int), ((o[1] - sc * q[:, 1]) * ss).astype(int)
    ok = (x >= 0) & (x < Wd) & (y >= 0) & (y < Hh)
    idx, dz, cc, kd = (y * Wd + x)[ok], q[ok, 2], col[ok], kind[ok]
    zb = np.full(Hh * Wd, -9.0)
    np.maximum.at(zb, idx, dz)
    near = dz > zb[idx] - .0035
    idx, cc, kd = idx[near], np.clip(cc[near], 0, 1), kd[near]
    cnt = np.bincount(idx, minlength=Hh * Wd)
    buf = np.stack([np.bincount(idx, cc[:, k], Hh * Wd) for k in range(3)], -1) / np.maximum(cnt, 1)[:, None]
    ink = np.bincount(idx, kd, Hh * Wd) / np.maximum(cnt, 1)
    buf, hit = buf.reshape(Hh, Wd, 3), ((cnt > 0) & (ink > .5)).reshape(Hh, Wd)
    hole = ((cnt > 0) & (ink <= .5)).reshape(Hh, Wd)
    line = K.grow(hit, max(1, int(round(1.3 * ss)))) & (~hole | K.grow(hit, max(1, int(round(.35 * ss)))))
    rgb = np.where(hit[..., None], buf, .012)
    al = line.astype(np.float32)
    a4 = al.reshape(size[1], ss, size[0], ss).mean((1, 3))
    pm = (rgb * al[..., None]).reshape(size[1], ss, size[0], ss, 3).mean((1, 3))
    return np.concatenate([pm / np.maximum(a4, 1e-4)[..., None], a4[..., None]], -1)


def layer(d, n, f, pad=80):
    """옛 그림의 한 장면 (둘레를 pad 만큼 넓혀서)"""
    if (d, n) not in layer.c:
        K.HEROES = d
        layer.c[d, n] = K.atlas(n)
    px, F = layer.c[d, n]
    b, s, z = F[f]['frame'], F[f]['spriteSourceSize'], F[f]['sourceSize']
    o = np.zeros((z['h'] + 2 * pad, z['w'] + 2 * pad, 4), np.float32)
    o[s['y'] + pad:s['y'] + pad + b['h'], s['x'] + pad:s['x'] + pad + b['w']] = px[b['y']:b['y'] + b['h'], b['x']:b['x'] + b['w']]
    return o


layer.c = {}


def hold(body, old, R, T, C, o, sc):
    """팔·손이 투구보다 앞인 자리: 옛 통투구가 있어야 하는데 없는 곳에서 시작해 몸을 따라 번짐"""
    a, z = np.linspace(0, 2 * np.pi, 90), np.linspace(-.15, .1, 40)
    r = np.where(z > .07, .12, .138)
    X = np.stack([np.outer(np.cos(a), r), np.outer(np.sin(a), r) + .005, np.tile(z, (90, 1))], -1).reshape(-1, 3)
    X = np.concatenate([X * (k, k, 1) for k in (.2, .4, .6, .8, .98)])
    q = (X @ R.T + T) @ C.T
    x, y = (o[0] + sc * q[:, 0]).astype(int), (o[1] - sc * q[:, 1]).astype(int)
    m = np.zeros(body.shape, bool)
    ok = (x >= 0) & (y >= 0) & (x < m.shape[1]) & (y < m.shape[0])
    m[y[ok], x[ok]] = True
    m = K.grow(m, 2) & ~K.grow(~K.grow(m, 2), 2)
    bb = body > .5
    front, back = m & bb & ~K.grow(old > .3, 2), bb & (old > .6)
    if front.sum() < 12:
        return np.zeros(body.shape, np.float32)
    for i in range(40):
        k = front | back
        nb, nf = K.grow(back, 1) & bb & ~k, K.grow(front, 1) & bb & ~k
        if i % 2:
            nb &= ~nf
        else:
            nf &= ~nb
        front |= nf
        back |= nb
        if not (nf.any() or nb.any()):
            break
    f = front.astype(np.float32)
    for _ in range(2):
        f = (f + np.roll(f, 1, 0) + np.roll(f, -1, 0) + np.roll(f, 1, 1) + np.roll(f, -1, 1)) / 5
    return np.clip(f * 2 - .5, 0, 1)


def run(look, portrait, src, out, pad=80):
    D = points(globals()[f'helm{look}'](), look, 1.7e6 if portrait else 9e5)
    poses = json.load(open(os.path.join(HERE, 'head_poses.json')))['paladin']
    p, sc, o, sz, tilt = ('p_', 164., (200, 432), (400, 480), 78) if portrait else ('', 82., (160, 248), (320, 340), 60)
    items = []
    for s, q in poses.items():
        if (s[:2] == 'p:') != portrait:
            continue
        R, T = np.array(q['R']), np.array(q['P'])
        for n, yaw in K.views(s, portrait):
            C, oo = K.cam(tilt, yaw), (o[0] + pad, o[1] + pad)
            im = draw(D, R, T, C, oo, sc, (sz[0] + 2 * pad, sz[1] + 2 * pad), 3 if portrait else 4, 0. if portrait else .06).astype(np.float32)
            im[..., 3] *= 1 - hold(layer(src, f'hero_paladin_{p}body3', n)[..., 3], layer(src, f'hero_paladin_{p}helm3', n)[..., 3], R, T, C, oo, sc)
            items.append(K.crop(n, im, pad))
    K.pack(f'hero_paladin_{p}helm{look}', items, out)


if __name__ == '__main__' and '--' in sys.argv and len(sys.argv) - sys.argv.index('--') == 5:
    # blender -t 1 --background --factory-startup --python helm_make.py -- <1,2,3> <game|portrait> <원본 폴더> <출력 폴더>
    # 원본 = 옛 투구·몸 그림 (팔이 앞인 자리 계산용): git show 498f08c:public/art/heroes/hero_paladin_[p_]{body3,helm3}.{png,json}
    a = sys.argv[sys.argv.index('--') + 1:]
    for l in a[0].split(','):
        run(int(l), a[1] == 'portrait', a[2], a[3])
