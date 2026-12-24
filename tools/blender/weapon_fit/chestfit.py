# 성기사 가슴·위팔 자세 맞추기: 맨몸 그림(0단계)의 몸통·위팔 자리에 3D 몸통 모형을 겹쳐 가장 잘 맞는 자세를 찾음 → chest_poses.json
#   몸통 로컬: 원점 = 목 밑, +Z = 위, −Y = 앞, −X = 오른팔.  결과: R, P(몸통), E(오른쪽·왼쪽 팔꿈치, 월드)
# blender -t 1 --background --factory-startup --python chestfit.py -- <맨몸 그림 폴더> <결과 json> <장면 머리말,…> [확인 그림]
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
import weapon_skin as K
import armor_paint as P
from helm_make import layer

TB = os.path.dirname(HERE)
HEAD = json.load(open(os.path.join(TB, 'head_poses.json')))['paladin']
GRIP = json.load(open(os.path.join(TB, 'weapon_grips.json')))['paladin']
WPN = json.load(open(os.path.join(TB, 'weapon_poses.json')))['paladin']
PAD = 40
SX, UP = .235, .30  # 어깨 관절 자리, 위팔 길이
RING = [(-.05, .13, .085, 0), (-.1, .2, .11, 0), (-.18, .215, .13, -.01), (-.28, .2, .135, -.015), (-.38, .175, .12, -.01), (-.47, .165, .115, 0), (-.54, .165, .115, 0)]
_a = np.linspace(0, 2 * np.pi, 21)[:-1]
TOR = np.concatenate([np.stack([w * np.cos(_a), y + d * np.sin(_a), 0 * _a + z], 1) for z, w, d, y in RING])


def comps(m, least):
    """이어진 덩어리들 (큰 것부터)"""
    out, left = [], m.copy()
    while left.any():
        y, x = np.nonzero(left)
        b = np.zeros(m.shape, bool)
        b[y[0], x[0]] = True
        while True:
            n = K.grow(b, 2) & left
            if n.sum() == b.sum():
                break
            b = n
        left &= ~b
        if b.sum() >= least:
            out.append(b)
    return sorted(out, key=lambda b: -b.sum())


# 근육 무늬 지도: 몸통 겉면을 (높이 z, 둘레 각도)로 펼친 격자. 가슴골·등골이 맞는 방향을 찾는 데 씀
NZ, NA = 22, 48
_z, _h = np.linspace(-.09, -.5, NZ), np.linspace(-np.pi, np.pi, NA, endpoint=False)  # 각도 0 = 앞(−Y)
_w, _d, _y = (np.interp(-_z, [-r[0] for r in RING], [r[i] for r in RING]) for i in (1, 2, 3))
SKIN = np.stack([(_w[:, None] * np.sin(_h)), _y[:, None] - _d[:, None] * np.cos(_h), np.repeat(_z[:, None], NA, 1)], -1).reshape(-1, 3)
SKN = np.stack([np.sin(_h) / _w[:, None], -np.cos(_h) / _d[:, None], np.zeros((NZ, NA))], -1).reshape(-1, 3)
SKN /= np.linalg.norm(SKN, axis=1)[:, None]
SEL = np.arange(NZ * NA).reshape(NZ, NA)[::2, ::2].ravel()  # 빠르게 볼 때는 드문드문
# 눈으로 짚은 가슴골(앞)·등골(뒤) 위의 점 (칸 안 픽셀)
MARK = {'idle_f_0': (0, (157, 166), (155.3, 180)), 'hit_f_0': (0, (156.4, 155.4), (156.4, 172.5)), 'cast_f_0': (0, (159.5, 144.5), (159.2, 171.7)), 'walk_f_3': (0, (173, 157), (164, 169)),
        'idle_p_0': (0, (199.8, 200.7), (199.8, 255))}
LINE = [np.stack([0 * _z, _y + (sg * _d), _z], 1) for sg in (-1, 1)]


def feel(b, R, s):
    """무늬: 둘레보다 밝고 어두운 정도"""
    q = np.log(b[..., :3].max(-1) + .02)
    k = R.astype(np.float32)
    return np.clip(P.wide(q, k, s) - P.wide(q, k, 4 * s), -.4, .4) * k


def skin(R, T, S, E, v, sel=slice(None)):
    """한 그림에서 보이는 겉면 점들의 무늬 값, 무게"""
    C = v['C']
    X = SKIN[sel] @ R.T + T
    q, n = X @ C.T, (SKN[sel] @ R.T @ C.T)[:, 2]
    x, y = v['o'][0] + v['sc'] * q[:, 0], v['o'][1] - v['sc'] * q[:, 1]
    xi, yi = np.clip(x.astype(int), 0, v['f'].shape[1] - 1), np.clip(y.astype(int), 0, v['f'].shape[0] - 1)
    w = np.clip((n - .2) / .4, 0, 1) * v['R'][yi, xi]
    a = np.concatenate([arm(S[0], E[0]), arm(S[1], E[1])]) @ C.T
    ax, ay = v['o'][0] + v['sc'] * a[:, 0], v['o'][1] - v['sc'] * a[:, 1]
    hid = ((x[:, None] - ax) ** 2 + (y[:, None] - ay) ** 2 < (3.4 * v['s']) ** 2) & (a[:, 2] > q[:, 2:3] + .02)
    return v['f'][yi, xi], w * ~hid.any(1)


def rot(yaw, pitch, roll):
    cy, sy, cp, sp, cr, sr = np.cos(yaw), np.sin(yaw), np.cos(pitch), np.sin(pitch), np.cos(roll), np.sin(roll)
    return np.array([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]]) @ np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]]) @ np.array([[cr, 0, sr], [0, 1, 0], [-sr, 0, cr]])


def arm(S, E):
    d = (E - S) / max(np.linalg.norm(E - S), 1e-6)
    a = np.cross(d, (0, 0, 1.) if abs(d[2]) < .9 else (0, 1., 0))
    a /= np.linalg.norm(a)
    b = np.cross(d, a)
    o = []
    for q in (-.12, .1, .35, .6, .85, 1.):
        r = (.085 if q < .5 else .066) * (.7 if q < 0 else 1)
        t = _a[::2]
        o.append(S + d * q * UP + r * (np.cos(t)[:, None] * a + np.sin(t)[:, None] * b))
    return np.concatenate(o)


# 두 팔이 겹쳐 손을 못 찾는 그림: 눈으로 짚은 [오른손, 왼손] (칸 안 픽셀)
SPOT = {'attack_b_3': (None, (162, 194)), 'attack_b_4': (None, (150, 196)), 'death_f_2': ((122, 192), None), 'attack_p_9': (None, (250, 255))}
# 눈으로 고른 출발 자세 (몸을 크게 비튼 휘두르기): 방향·숙임·기울임, 오른팔, 왼팔
BEGIN = {f'attack_{i}': (150, 26, 12, (.7, -.3, -.5), (-.95, .1, .1)) for i in (2, 3, 4, 5)}
BEGIN |= {f'death_{i}': (115, -80, 0, (-.9, -.4, 0), (-.2, .9, .2)) for i in (3, 4, 5)}


def fists(G, R, g, s, fr=None):
    """그림 속 두 주먹 [오른손, 왼손] (못 찾으면 None). g = 무기를 쥔 자리"""
    cs = comps(G, 12 * s * s)
    out = [None if g is None else np.array(g[:2], float) + PAD, None]
    for c in cs:
        y, x = np.nonzero(c)
        q = np.stack([x, y], 1).astype(float)
        if out[0] is not None and np.hypot(*(q - out[0]).T).min() < 4 * s:
            continue
        b = np.stack(np.nonzero(c & K.grow(R, 2))[::-1], 1).astype(float)
        if len(b) < 3:  # 머리 뒤로 뻗어 팔뚝 끝만 보일 때: 몸통에서 가장 먼 쪽이 손
            if len(q) < 25 * s * s:
                continue
            b = np.stack(np.nonzero(R)[::-1], 1).astype(float)
        d = np.hypot(*(q - b.mean(0)).T)
        p = q[d > np.percentile(d, 85)].mean(0)
        if out[1] is None or len(q) > out[1][1]:
            out[1] = (p, len(q))
    out[1] = out[1] and out[1][0]
    for i, p in enumerate(SPOT.get(fr, ())):
        if p:
            out[i] = np.array(p, float) + PAD
    return out


def views(nm):
    port = nm[:2] == 'p:'
    q, sc, o, tilt, s = ('p_', 164., (200, 432), 78, 2) if port else ('', 82., (160, 248), 60, 1)
    out = []
    for fr, yaw in K.views(nm, port):
        b, m = layer(SRC, f'hero_paladin_{q}body0', fr, PAD), layer(SRC, f'hero_paladin_{q}mask0', fr, PAD // s)
        if port:
            m = m.repeat(2, 0).repeat(2, 1)
        al = b[..., 3] > .5
        ch = [(m[..., i] * (m[..., 3] > .3) > .5) & al for i in range(3)]
        R, G, L = ch
        far = np.full(al.shape, 12., np.float32)  # 몸 밖으로 나간 거리 (미터/ sc)
        e, d = R | G, 0
        ok = R | G | (al & ~L & ~G)
        cur = ok.copy()
        far[cur] = 0
        for d in range(1, 13):
            n = K.grow(cur, 1) & ~cur
            far[n] = d
            cur |= n
        ys, xs = np.nonzero(R)
        k = np.random.default_rng(1).permutation(len(ys))[:220]
        el = {}
        g = GRIP.get(fr)
        cs = comps(G, 14 * s * s)
        for c in cs:
            y, x = np.nonzero(c)
            base = c & K.grow(R, 2)
            if base.sum() < 3:
                continue
            by, bx = np.nonzero(base)
            right = g is not None and np.hypot(x - g[0] - PAD, y - g[1] - PAD).min() < 4 * s
            el.setdefault('R' if right else 'L', []).append((bx.mean(), by.mean(), len(y)))
        if len(cs) == 1 and 'R' in el and len(el['R']) == 1 and cs[0].sum() > 330 * s * s:
            el = {}  # 두 팔이 겹쳐 한 덩어리
        by, bx = np.nonzero(R & K.grow(L, 2 * s))
        out.append(dict(fr=fr, C=K.cam(tilt, yaw), far=far, pts=np.stack([xs[k], ys[k]], 1).astype(float), sc=sc, s=s, o=(o[0] + PAD, o[1] + PAD),
                        el={k_: max(v, key=lambda t: t[2])[:2] for k_, v in el.items()}, w=(bx.mean(), by.mean()) if len(by) > 5 else None, im=b, R=R, f=feel(b, R, s), mark=MARK.get(fr), fist=fists(G, R, g, s, fr), wt=1. if R.sum() > 150 * s * s else .5))
    return out


def model(p, N):
    R = rot(*p[:3])
    T = N + p[3:6]
    sh = p[12:18] if len(p) > 12 else np.zeros(6)  # 팔을 들거나 뻗을 때 어깨가 따라 움직이는 만큼
    S = [T + R @ (np.array([sg * SX, .005, -.085]) + sh[3 * i:3 * i + 3]) for i, sg in enumerate((-1, 1))]
    A = []
    for i, sg in enumerate((-1, 1)):
        d = p[6 + 3 * i:9 + 3 * i]
        A.append(S[i] + UP * d / max(np.linalg.norm(d), 1e-6))
    return R, T, S, A


def cost(p, N, V, H, p0, wp, lam=2.2):
    R, T, S, E = model(p, N)
    X = np.concatenate([TOR @ R.T + T, arm(S[0], E[0]), arm(S[1], E[1])])
    c = 0.
    for v in V:
        sc = v['sc']
        q = X @ v['C'].T
        x, y = v['o'][0] + sc * q[:, 0], v['o'][1] - sc * q[:, 1]
        xi, yi = np.clip(x.astype(int), 0, v['far'].shape[1] - 1), np.clip(y.astype(int), 0, v['far'].shape[0] - 1)
        c += v['wt'] * (np.minimum(v['far'][yi, xi] / v['s'], 8) ** 1.5).mean() * .8
        d2 = (v['pts'][:, None, 0] - x[None]) ** 2 + (v['pts'][:, None, 1] - y[None]) ** 2
        d = np.sqrt(d2.min(1)) / v['s']
        c += v['wt'] * (np.clip(d - 2.4, 0, 9) ** 1.5).mean() * 1.3
        for i, k in enumerate('RL'):
            if k in v['el']:
                e = E[i] @ v['C'].T
                r = np.hypot(v['o'][0] + sc * e[0] - v['el'][k][0], v['o'][1] - sc * e[1] - v['el'][k][1]) / v['s']
                c += min(r, 10) * .12
        for i in (0, 1):  # 팔꿈치는 주먹에서 앞팔 길이 안에
            if v['fist'][i] is not None:
                e = E[i] @ v['C'].T
                r = np.hypot(v['o'][0] + sc * e[0] - v['fist'][i][0], v['o'][1] - sc * e[1] - v['fist'][i][1]) / sc
                c += min(max(0, r - .29) / .03, 12) * .5
        if v['w'] is not None:
            w = (T + R @ np.array([0, 0, -.5])) @ v['C'].T
            c += min(np.hypot(v['o'][0] + sc * w[0] - v['w'][0], v['o'][1] - sc * w[1] - v['w'][1]) / v['s'], 12) * .1
    for v in V:
        if v['mark']:
            q = (LINE[v['mark'][0]] @ R.T + T) @ v['C'].T
            for m in v['mark'][1:]:
                c += min(np.hypot(v['o'][0] + v['sc'] * q[:, 0] - m[0] - PAD, v['o'][1] - v['sc'] * q[:, 1] - m[1] - PAD).min() / v['s'], 8) * .5
    if MAP is not None:
        a = b = d = 0.
        for v in V:
            g, w = skin(R, T, S, E, v, SEL)
            w, m = w * MAP[1][SEL], MAP[0][SEL]
            a, b, d = a + (w * g * m).sum(), b + (w * g * g).sum(), d + (w * m ** 2).sum()
        c -= lam * a / max(np.sqrt(b * d), 1e-6)
    if H is not None:
        c += min(abs(np.linalg.norm(E[0] - H) - .28) / .04, 12) * .3
    c += (np.abs(p[3:6]) / .03).sum() * .05
    c += .12 * ((p[0] - p0[0]) / .8) ** 2 + .12 * ((p[1] - p0[1]) / .35) ** 2 + .15 * (p[2] / .25) ** 2
    if len(p) > 12:
        c += .05 * ((p[12:18] / .04) ** 2).sum()
    for i in (0, 1):  # 팔꿈치가 몸속으로 들어가지 않게
        l = R.T @ (E[i] - T)
        ins = (l[0] / .2) ** 2 + (l[1] / .13) ** 2
        c += 1.2 * max(0, 1 - ins) * (l[2] < -.05)
    if wp is not None:
        c += .06 * (((p[:3] - wp[:3]) / .2) ** 2).sum() + .03 * (((p[6:12] - wp[6:12]) / .35) ** 2).sum()
    return c


def fit(nm, prev=None):
    V = views(nm)
    h = HEAD[nm]
    HR = np.array(h['R'])
    N = np.array(h['P']) + HR @ np.array([0, .01, -.19])
    f = HR @ np.array([0, -1., 0])
    yaw = np.arctan2(f[0], -f[1])
    H = None
    if GRIP.get(V[0]['fr']):
        H = np.array(WPN[nm]['P']) + np.array(WPN[nm]['R']) @ np.array([0, 0, -.02])
    # 기울기 첫 값: 목 → 허리 (두 방향이 있으면 3D 로)
    pitch = 0.
    W = [v for v in V if v['w'] is not None]
    if len(W) >= 2:
        A = np.concatenate([v['C'][:2] for v in W])
        B = np.concatenate([[(v['w'][0] - v['o'][0]) / v['sc'], (v['o'][1] - v['w'][1]) / v['sc']] for v in W])
        d = N - np.linalg.lstsq(A, B, rcond=None)[0]
        d /= np.linalg.norm(d)
        fw = np.array([np.sin(yaw), -np.cos(yaw), 0])
        pitch = np.arctan2(d @ fw, d[2])
    p0 = np.array([yaw, pitch, 0])
    best = None
    rng = np.random.default_rng(3)
    starts = [p0 + (a, 0, 0) for a in ((-.7, 0, .7) if prev is None else (0,))]
    if nm in INIT:
        i0 = np.array(INIT[nm]['p'])
        prev = None if prev is None else prev
    st = [np.array([*q, 0, 0, 0, *(rot(*q) @ np.array([-.4, .1, -.9])), *(rot(*q) @ np.array([.4, .1, -.9]))]) for q in starts]
    if prev is not None:
        st = [prev.copy()] + st
    if nm in INIT:  # 앞서 맞춘 값에서 방향만 넓게 다시 훑음
        q = []
        for a in np.radians(np.arange(-60, 101, 10)):
            for sw in (0, 1):
                z = i0.copy()
                z[0] += a
                if sw:
                    z[6:12] = np.r_[z[9:12], z[6:9]]
                q.append((cost(z, N, V, H, p0, None), a, z))
        q.sort(key=lambda t: t[0])
        st = [q[0][2], next((t[2] for t in q if abs(t[1] - q[0][1]) > .5), q[1][2])]
    if nm in BEGIN:
        a = BEGIN[nm]
        st = [np.array([*np.radians(a[:3]), 0, 0, 0, *a[3], *a[4]])]
        p0 = np.array([*np.radians(a[:2]), 0])
        prev = None
    sd0 = np.array([.4, .25, .12, .02, .02, .02, .6, .6, .6, .6, .6, .6])
    for x0 in st:
        mu, sd = x0.copy(), sd0 * (.7 if nm in INIT else 1 if prev is None or x0 is not st[0] else .5)
        for it in range(IT):
            Z = mu + rng.normal(size=(44, 12)) * sd
            Z[0] = mu
            c = np.array([cost(z, N, V, H, p0, prev) for z in Z])
            o = np.argsort(c)[:9]
            for z in Z[o]:
                for i in (6, 9):
                    z[i:i + 3] /= max(np.linalg.norm(z[i:i + 3]), 1e-6)
            mu = .15 * mu + .85 * Z[o].mean(0)
            sd = np.maximum(.8 * Z[o].std(0) + .2 * sd * .8, sd0 * .03)
            if best is None or c[o[0]] < best[0]:
                best = (c[o[0]], Z[o[0]].copy())
    return best, N, V


def fine(nm):
    """그림마다 따로 한 번 더: 두 방향을 함께 맞춘 값에서 시작해 그 그림에만 맞게"""
    out = []
    h = HEAD[nm]
    HR = np.array(h['R'])
    N = np.array(h['P']) + HR @ np.array([0, .01, -.19])
    i0 = np.concatenate([INIT[nm]['p'], np.zeros(6)])
    H = np.array(WPN[nm]['P']) + np.array(WPN[nm]['R']) @ np.array([0, 0, -.02])
    sd0 = np.array([.2, .15, .15, .02, .02, .02, .4, .4, .4, .4, .4, .4, .03, .03, .03, .03, .03, .03])
    rng = np.random.default_rng(5)
    for v in views(nm):
        mu, sd, best = i0.copy(), sd0.copy(), None
        for it in range(IT):
            Z = mu + rng.normal(size=(48, 18)) * sd
            Z[0] = mu
            c = np.array([cost(z, N, [v], H, i0[:3], i0[:12]) for z in Z])
            o = np.argsort(c)[:10]
            for z in Z[o]:
                for i in (6, 9):
                    z[i:i + 3] /= max(np.linalg.norm(z[i:i + 3]), 1e-6)
            mu = .1 * mu + .9 * Z[o].mean(0)
            sd = np.maximum(.75 * Z[o].std(0) + .15 * sd, sd0 * .03)
            if best is None or c[o[0]] < best[0]:
                best = (c[o[0]], Z[o[0]].copy())
        out.append((v['fr'], best, N, v))
    return out


def show(best, N, V):
    R, T, S, E = model(best[1], N)
    t = []
    for v in V:
        s, z = v['s'], 2 if v['s'] == 2 else 4
        im = np.clip(v['im'][..., :3] * v['im'][..., 3:] * 1.4 + .15 * (1 - v['im'][..., 3:]), 0, 1)
        c = N @ v['C'].T
        w = 44 * s
        x, y = int(np.clip(v['o'][0] + v['sc'] * c[0], w, im.shape[1] - w)), int(np.clip(v['o'][1] - v['sc'] * c[1] + 12 * s, w, im.shape[0] - w))
        g = im[y - w:y + w, x - w:x + w].repeat(z, 0).repeat(z, 1)
        def dot(P, col, r=1):
            for q in P @ v['C'].T:
                a, b = int((v['o'][0] + v['sc'] * q[0] - x + w) * z), int((v['o'][1] - v['sc'] * q[1] - y + w) * z)
                g[max(b - r, 0):b + r, max(a - r, 0):a + r] = col
        X = TOR @ R.T + T
        fr = np.sin(np.tile(_a, len(RING))) < -.5
        dot(X[~fr], (.1, .3, .7))
        dot(X[fr], (.2, 1, 1))
        dot(np.stack([T + R @ np.array([0, -.13, -.1 - .04 * i]) for i in range(9)]), (1, 1, 0), 2)
        dot(arm(S[0], E[0]), (1, .3, .2))
        dot(arm(S[1], E[1]), (.3, 1, .2))
        g[:2] = g[:, :2] = .5
        t.append(g)
    return t


MAP, INIT = None, {}
if __name__ == '__main__' and '--' in sys.argv and sys.argv[0] != 'x':
    A = sys.argv[sys.argv.index('--') + 1:]
    SRC, IT = A[0], 16
    # 5번째 = 무늬 지도 npz(없으면 -), 6번째 = 앞서 맞춘 json
    MAP = None
    if len(A) > 4 and A[4] != '-':
        MAP = np.load(A[4])
        MAP = MAP['v'], MAP['w']
    INIT = json.load(open(A[5])) if len(A) > 5 else {}
    pre = A[2].split(',')
    names = [n for n in HEAD if n.rsplit('_', 1)[0] in pre or n in pre]
    acc = [np.zeros(len(SKIN)), np.zeros(len(SKIN))]
    out, tiles, prev, last = {}, [], None, None
    if len(A) > 6 and A[6] == 'fine':
        IT = 15
        for nm in names:
            for fr, b, N, v in fine(nm):
                R, T, S, E = model(b[1], N)
                out[fr] = dict(R=np.round(R, 5).tolist(), P=np.round(T, 5).tolist(), S=[np.round(e, 5).tolist() for e in S], E=[np.round(e, 5).tolist() for e in E])
                if A[3] != '-':
                    tiles += show(b, N, [v])
            print('맞춤', nm, flush=True)
        names = []
    for nm in names:
        k = nm.rsplit('_', 1)[0]
        b, N, V = fit(nm, prev if k == last else None)
        prev, last = b[1], k
        R, T, S, E = model(b[1], N)
        out[nm] = dict(R=np.round(R, 5).tolist(), P=np.round(T, 5).tolist(), E=[np.round(e, 5).tolist() for e in E], p=np.round(b[1], 5).tolist(), c=round(float(b[0]), 3))
        print('맞춤', nm, round(float(b[0]), 2), np.round(np.degrees(b[1][:3])).astype(int), flush=True)
        for v in V:
            g, w = skin(R, T, S, E, v)
            acc[0] += g * w * v['s']
            acc[1] += w * v['s']
        if len(A) > 3 and A[3] != '-':
            tiles += show(b, N, V)
    json.dump(out, open(A[1], 'w'))
    np.savez(A[1].replace('.json', '.npz'), g=acc[0], w=acc[1])
    if tiles:
        n = 12
        tiles += [np.zeros_like(tiles[0])] * (-len(tiles) % n)
        o = np.concatenate([np.concatenate(tiles[i:i + n], 1) for i in range(0, len(tiles), n)])
        K.save(A[3], np.concatenate([o[::1], np.ones(o.shape[:2] + (1,))], -1).astype(np.float32))
