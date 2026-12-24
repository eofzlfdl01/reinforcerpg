# 성기사 다리·앞팔 자세 맞추기 (가슴 자세 chest_poses.json 이 먼저 있어야 함) → limb_poses.json
#   다리: 맨몸 그림의 다리 자리에 허벅지·정강이·발 통을 겹쳐 맞춤 / 앞팔: 팔꿈치 → 그림 속 주먹
#   결과 (그림마다): H 골반 옆 [오른, 왼], K 무릎, A 발목, F 발끝, W 손목 — 모두 월드
# blender -t 1 --background --factory-startup --python legfit.py -- <맨몸 그림 폴더> <결과 json> <장면 머리말,…> [확인 그림]
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.dirname(HERE), HERE]
import weapon_skin as K
import chestfit as CF
import chest_make as CM

PAD, comps = CF.PAD, CF.comps
CP = CM.CP
LT, LS, LF = .40, .41, .27  # 허벅지, 정강이, 앞팔 길이
_a = np.linspace(0, 2 * np.pi, 9)[:-1]


def tube(a, b, r0, r1, n):
    d = (b - a) / max(np.linalg.norm(b - a), 1e-6)
    u = np.cross(d, (0, 0, 1.) if abs(d[2]) < .9 else (0, 1., 0))
    u /= np.linalg.norm(u)
    v = np.cross(d, u)
    t = np.linspace(0, 1, n)[:, None, None]
    c = np.cos(_a)[None, :, None] * u + np.sin(_a)[None, :, None] * v
    return (a + (b - a) * t + c * (r0 + (r1 - r0) * t)).reshape(-1, 3)


def unit(v):
    return v / max(np.linalg.norm(v), 1e-6)


def hipline(q):
    """가슴 자세 → 골반 방향과 자리"""
    R, T = np.array(q['R']), np.array(q['P'])
    G = CM.pelvis(R)
    return G, T + R @ np.array([0, 0, -.475])


def legs(p, G, O):
    """p: 골반 밀림 3, 다리마다 허벅지·정강이·발 방향 3씩 (골반 좌표)"""
    o = []
    for i, sg in enumerate((-1, 1)):
        h = O + G @ (np.array([sg * .092, .0, -.1]) + p[:3])
        k = 3 + 9 * i
        a, b, c = (G @ unit(p[k + 3 * j:k + 3 * j + 3]) for j in range(3))
        kn = h + a * LT
        an = kn + b * LS
        o.append((h, kn, an, an + c * .17))
    return o


def leg_pts(l):
    h, k, a, f = l
    d = unit(f - a)
    s = unit(k - a)
    return np.concatenate([tube(h, k, .088, .066, 7), tube(k, a, .064, .048, 7), tube(a - s * .03 - d * .04, f - s * .045, .042, .036, 5)])


def view(fr, port, yaw):
    q, sc, o, tilt, s = ('p_', 164., (200, 432), 78, 2) if port else ('', 82., (160, 248), 60, 1)
    b, m = K_layer(f'hero_paladin_{q}body0', fr, PAD), K_layer(f'hero_paladin_{q}mask0', fr, PAD // s)
    if port:
        m = m.repeat(2, 0).repeat(2, 1)
    al = b[..., 3] > .5
    R, A, L = [(m[..., i] * (m[..., 3] > .3) > .5) & al for i in range(3)]
    far = np.full(al.shape, 12., np.float32)
    cur = L | R | A
    far[cur] = 0
    for d in range(1, 13):
        n = K.grow(cur, 1) & ~cur
        far[n] = d
        cur |= n
    ys, xs = np.nonzero(L)
    k = np.random.default_rng(1).permutation(len(ys))[:260]
    # 두 다리 사이처럼 비어 있는 자리도 배우게: 다리 자리만으로 한 번 더 (팔·몸통 뒤는 모름)
    return dict(fr=fr, C=K.cam(tilt, yaw), far=far, pts=np.stack([xs[k], ys[k]], 1).astype(float), sc=sc, s=s, o=(o[0] + PAD, o[1] + PAD), im=b, A=A, L=L, R=R)


def K_layer(n, f, pad):
    return CF.layer(CF.SRC, n, f, pad)


def cost(p, G, V, prev, up):
    l = legs(p, G[0], G[1])
    X = np.concatenate([leg_pts(q) for q in l])
    c = 0.
    for v in V:
        q = X @ v['C'].T
        x, y = v['o'][0] + v['sc'] * q[:, 0], v['o'][1] - v['sc'] * q[:, 1]
        xi, yi = np.clip(x.astype(int), 0, v['far'].shape[1] - 1), np.clip(y.astype(int), 0, v['far'].shape[0] - 1)
        c += (np.minimum(v['far'][yi, xi] / v['s'], 9) ** 1.5).mean()
        d = np.sqrt(((v['pts'][:, None, 0] - x[None]) ** 2 + (v['pts'][:, None, 1] - y[None]) ** 2).min(1)) / v['s']
        c += (np.clip(d - 1.8, 0, 10) ** 1.5).mean() * 1.4
    c /= len(V)
    c += .08 * ((p[:3] / .04) ** 2).sum()
    for i in (0, 1):
        k = 3 + 9 * i
        a, b, f = (unit(p[k + 3 * j:k + 3 * j + 3]) for j in range(3))
        c += 3 * max(0, b[1] * 0 - (b - a)[1] * 1. - .05) * 1. * (1 if up else .3)  # 무릎은 앞(−y)으로만 꺾임 → 정강이는 허벅지보다 뒤로
        c += 2 * max(0, a[2] - .25) + 1.2 * max(0, -.75 - a @ b * 0 + (-(a @ b)) - 0.)
        c += .5 * max(0, abs(a[0]) - .55) + .4 * max(0, (f @ b) - .55) + .5 * max(0, f[1] + .1)  # 발끝은 앞으로
        c += .25 * max(0, .25 - abs(f @ b) * 0 - np.linalg.norm(np.cross(f, b)))
        if up:  # 발이 땅속으로 들어가지 않게
            h = l[i]
            c += 14 * (max(0, .03 - h[2][2]) + max(0, -.01 - h[3][2] + .0))
    if up:
        c += 5 * max(0, min(l[0][2][2], l[1][2][2]) - .14)  # 한 발은 땅 가까이
    if prev is not None:
        c += .02 * (((p - prev) / .3) ** 2).sum()
    return c


START = [np.array([0, 0, 0] + r + l, float) for r, l in (
    ([-.1, -.15, -1, -.1, .15, -1, -.1, -1, -.2], [.1, -.15, -1, .1, .15, -1, .1, -1, -.2]),
    ([-.15, -.8, -.9, -.1, .3, -1, -.1, -1, -.2], [.15, .3, -1, .1, .9, -.8, .1, -.8, -.6]),
    ([-.15, .3, -1, -.1, .9, -.8, -.1, -.8, -.6], [.15, -.8, -.9, .1, .3, -1, .1, -1, -.2]),
    ([-.5, -.3, -1, -.3, .2, -1, -.4, -1, -.2], [.5, -.3, -1, .3, .2, -1, .4, -1, -.2]))]
SD = np.array([.03, .03, .03] + [.3] * 18)


def fit(V, G, prev, up, it, n=80, starts=None, sd=1., seed=3):
    rng = np.random.default_rng(seed)
    st = ([prev] if prev is not None else []) + (START if starts is None else starts)
    st = sorted(st, key=lambda z: cost(z, G, V, prev, up))[:3 if starts is None else 1]
    best = None
    for x0 in st:
        mu, sg = x0.copy(), SD * sd
        b = None
        for i in range(it):
            Z = mu + rng.normal(size=(n, 21)) * sg
            Z[0] = mu
            c = np.array([cost(z, G, V, prev, up) for z in Z])
            o = np.argsort(c)[:14]
            for z in Z[o]:
                for k in range(3, 21, 3):
                    z[k:k + 3] = unit(z[k:k + 3])
            mu, sg = .1 * mu + .9 * Z[o].mean(0), np.maximum(.8 * Z[o].std(0) + .12 * sg, SD * .03)
            if b is None or c[o[0]] < b[0]:
                b = (c[o[0]], Z[o[0]].copy())
        if best is None or b[0] < best[0]:
            best = b
    return best


def wrists(fr, v, E, S, G, H=None):
    """팔꿈치에서 그림 속 주먹까지. 깊이는 앞팔 길이로 정함 (H = 무기로 알아낸 오른손 자리)"""
    F = CF.fists(v['A'], v['R'], CF.GRIP.get(fr), v['s'], fr)
    C = v['C']
    front = -G[:, 1]
    out = []
    for i in (0, 1):
        e = C @ np.array(E[i])
        if F[i] is None:
            out.append(np.array(E[i]) + unit(np.array([0, 0, -1.]) + front * .4) * LF)
            continue
        d = np.array([(F[i][0] - v['o'][0]) / v['sc'] - e[0], (v['o'][1] - F[i][1]) / v['sc'] - e[1]])
        z = np.sqrt(max(LF ** 2 - d @ d, 0))
        if i == 0 and H is not None:
            z = np.clip((C @ H)[2] - e[2], -z, z) if z else 0
            z = z if abs(z) > .05 else 0
        else:
            c2 = [C.T @ np.array([d[0], d[1], q]) for q in (z, -z)]
            ar = unit(np.array(E[i]) - np.array(S[i]))
            z = z if unit(c2[0]) @ (front * .8 + ar * .4) >= unit(c2[1]) @ (front * .8 + ar * .4) else -z
        out.append(np.array(E[i]) + C.T @ np.array([d[0], d[1], z]))
    return out


def show(v, l, W, E, G):
    p = v['im']
    s = v['s']
    im = np.concatenate([p[..., :3] * p[..., 3:] * 1.3 + .13 * (1 - p[..., 3:]), np.ones(p.shape[:2] + (1,), np.float32)], -1)
    f = 4 // s
    im = im.repeat(f, 0).repeat(f, 1)
    def dot(X, c, r=0):
        q = np.atleast_2d(X) @ v['C'].T
        x, y = ((v['o'][0] + v['sc'] * q[:, 0]) * f).astype(int), ((v['o'][1] - v['sc'] * q[:, 1]) * f).astype(int)
        for i in range(-r, r + 1):
            for j in range(-r, r + 1):
                im[np.clip(y + i, 0, im.shape[0] - 1), np.clip(x + j, 0, im.shape[1] - 1), :3] = c
    for i, c in enumerate(((1, .35, .25), (.35, 1, .3))):
        dot(leg_pts(l[i]), c)
        for a, b in zip(l[i], l[i][1:]):
            dot(a + (b - a) * np.linspace(0, 1, 40)[:, None], (1, 1, 0) if i else (1, .6, 1))
        dot(np.array(E[i]) + (W[i] - np.array(E[i])) * np.linspace(0, 1, 40)[:, None], (0, 1, 1), 1)
        dot(W[i], (1, 1, 1), 2)
    return im[(PAD + (40 if s == 1 else 60)) * f:(PAD + (290 if s == 1 else 470)) * f, (PAD + (30 if s == 1 else 60)) * f:(PAD + (290 if s == 1 else 340)) * f][::2, ::2]


if __name__ == '__main__' and '--' in sys.argv:
    A = sys.argv[sys.argv.index('--') + 1:]
    CF.SRC = A[0]
    pre = A[2].split(',')
    out, tiles, prev, last = {}, [], None, None
    for nm in [n for n in CF.HEAD if n.rsplit('_', 1)[0] in pre or n in pre]:
        port, act = nm[:2] == 'p:', nm.rsplit('_', 1)[0]
        VY = K.views(nm, port)
        V = [view(fr, port, yaw) for fr, yaw in VY]
        Gs = [hipline(CP[v['fr']]) for v in V]
        G = (Gs[0][0], np.mean([g[1] for g in Gs], 0))
        up = act.split(':')[-1] != 'death' or int(nm.rsplit('_', 1)[1]) < 2
        if act != last:
            prev, last = None, act
        b = fit(V, G, prev, up, 22)
        prev = b[1]
        for v, g in zip(V, Gs):
            z = fit([v], g, b[1], up, 10, 60, [b[1]], .35) if len(V) > 1 else b
            l = legs(z[1], *g)
            q = CP[v['fr']]
            W = wrists(v['fr'], v, q['E'], q['S'], np.array(q['R']), np.array(CF.WPN[nm]['P']) + np.array(CF.WPN[nm]['R']) @ np.array([0, 0, -.02]) if CF.GRIP.get(v['fr']) else None)
            r = lambda X: np.round(np.array(X), 5).tolist()
            out[v['fr']] = dict(H=r([l[0][0], l[1][0]]), K=r([l[0][1], l[1][1]]), A=r([l[0][2], l[1][2]]), F=r([l[0][3], l[1][3]]), W=r(W))
            if len(A) > 3 and A[3] != '-':
                tiles.append(show(v, l, W, q['E'], g))
        print('맞춤', nm, round(b[0], 2), flush=True)
    json.dump(out, open(A[1], 'w'))
    if tiles:
        h, w = max(t.shape[0] for t in tiles), max(t.shape[1] for t in tiles)
        tiles = [np.pad(t, ((0, h - t.shape[0]), (0, w - t.shape[1]), (0, 0))) for t in tiles]
        n = 10
        tiles += [np.zeros_like(tiles[0])] * (-len(tiles) % n)
        K.save(A[3], np.concatenate([np.concatenate(tiles[i:i + n], 1) for i in range(0, len(tiles), n)]).astype(np.float32))
