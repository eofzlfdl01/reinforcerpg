# 1단계(철퇴·방패·지팡이·단검): 옛 무기 모형(hero_kit)을 그대로 써서 손 자리를 계산. 작업 폴더 = WEAPON_FIT_DIR (old/ 에 예전 무기 그림), 저장소 = WEAPON_FIT_REPO
import os
# 손 자리 계산 2: 실제 모형(hero_kit)을 그대로 써서 무기·보조의 회전·자리를 거꾸로 계산하고, 몸에 가려지는 곳까지 한 번에
#   -- <직업> <w|off> <종류: mace shield staff orb bonedagger skull quiver> <결과 이름> <장면,장면>
import sys, os, json, time, math, pickle
W = os.environ['WEAPON_FIT_DIR'].rstrip('/') + '/'
A = sys.argv[sys.argv.index('--') + 1:]
CLS, LAYER, KIND, NAME, SEL = A[0], A[1], A[2], A[3], A[4].split(',')
REPO = os.environ['WEAPON_FIT_REPO'].rstrip('/') + '/'
sys.path.insert(0, REPO + 'tools/blender')
import numpy as np, bpy
from mathutils import Vector
sys.argv = ['x', '--', W + 'tmp', W, 'a', 'b', CLS]
import hero as HR, hero_kit as HK
import weapon_skin as K
rng = np.random.default_rng(5)
PORT = SEL[0][:2] == 'p:'
POINT = KIND in ('orb', 'skull')
# ── 모형 → 겉면 점
def flat(P, *a, **k):
    sc = k.get('scale', a[-1] if len(a) > 4 else 1.0)
    o = HK.joined(P, 'offhand'); o['sc'] = sc; return o
HK.place = lambda P, arm, bone, at, xa, za, scale=1.0: flat(P, scale=scale)
HK.hold = lambda P, arm, up, scale=1.0: flat(P, scale=scale)
HK.H['bone_pos'] = lambda arm, b, tail=False: Vector((0, 0, -1.0 if tail else 0))
def sample(o, n):
    me = o.data; me.calc_loop_triangles(); V = np.array([v.co[:] for v in me.vertices]) * o.get('sc', 1.0)
    T = np.array([t.vertices[:] for t in me.loop_triangles]); a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
    ar = np.linalg.norm(np.cross(b - a, c - a), axis=1); i = rng.choice(len(T), n, p=ar / ar.sum()); u, v = rng.random((2, n, 1)); f = u + v > 1; u = np.where(f, 1 - u, u); v = np.where(f, 1 - v, v)
    return a[i] + (b - a)[i] * u + (c - a)[i] * v, ar.sum() / 2
USE = [1, 2, 3] if KIND in ('orb', 'skull') else [1, 3, 4] if KIND == 'shield' else [1, 2, 3] if KIND == 'mace' else [1, 3, 4]
def sphere(r, n):
    q = rng.normal(size=(n, 3)); return q / np.linalg.norm(q, axis=1)[:, None] * r
MODEL = {}
for t in USE:
    if POINT:
        r = {'orb': {1: .045, 2: .05, 3: .055}, 'skull': {1: .068, 2: .07, 3: .073}}[KIND][t] * HK.OFF_SCALE[t] * (1.1 if KIND == 'orb' else 1)
        MODEL[t] = sphere(r, 900)
    else:
        o = (HK.WEAPONS[KIND] if LAYER == 'w' else HK.OFFHANDS[KIND])(*((t,) if LAYER == 'w' else (None, t)))
        MODEL[t] = sample(o, 1700)[0]
LO = {t: x[::6] for t, x in MODEL.items()}
K.HEROES = W + 'old'
pre = 'p_' if PORT else ''
AT = {t: K.atlas(f'hero_{CLS}_{pre}{LAYER}{t}') for t in range(1, 6)}
BD = K.atlas(f'hero_{CLS}_{pre}body2'); OF = K.atlas(f'hero_{CLS}_{pre}off3') if LAYER == 'w' else None
KS = 2 if PORT else 1; S = 164. if PORT else 82.; O = (200., 432.) if PORT else (160., 248.); TILT = 78 if PORT else 60
def shrink(a, c):
    h, w = a.shape; h2, w2 = -(-h // c) * c, -(-w // c) * c; return np.pad(a, ((0, h2 - h), (0, w2 - w))).reshape(h2 // c, c, w2 // c, c).mean((1, 3))
def blur(a):
    p = np.pad(a, [(0, 0)] * (a.ndim - 2) + [(1, 1), (1, 1)]); s = p[..., :-2, :] + p[..., 1:-1, :] + p[..., 2:, :]; return (s[..., :-2] + s[..., 1:-1] + s[..., 2:]) / 9
class View:
    def __init__(self, n, yaw):
        self.n = n; self.C = K.cam(TILT, yaw)[:2]; b = K.frame(BD, n)[..., 3]; self.body = b
        self.ho = np.maximum(b, K.frame(OF, n)[..., 3]) if OF else b; self.lv = {}
        self.m = {t: K.frame(AT[t], n)[..., 3] for t in AT}
        for c in (6, 2):
            cc = c * KS; bb = shrink(self.ho, cc) > .3
            self.lv[c] = {t: (blur(shrink(self.m[t], cc)), np.where(bb & (shrink(self.m[t], cc) < .5), .1, 1.)) for t in USE}
        ys, xs = np.nonzero(self.m[3] > .5); self.cnt = len(xs); self.cen = np.array([xs.mean(), ys.mean()]) if self.cnt > 5 else None
def loss(Rs, Ps, vs, c, pts):
    n = len(Rs); L = np.zeros(n)
    for v in vs:
        for t in USE:
            X = pts[t]; q = np.einsum('ij,nmj->nmi', v.C, np.einsum('nij,mj->nmi', Rs, X) + Ps[:, None]); m, w = v.lv[c][t]; H, Wd = m.shape; cc = c * KS
            x = ((O[0] + S * q[..., 0]) / cc).astype(int); y = ((O[1] - S * q[..., 1]) / cc).astype(int); ok = (x >= 0) & (x < Wd) & (y >= 0) & (y < H)
            idx = (np.arange(n)[:, None] * H * Wd + y * Wd + x)[ok]; f = np.minimum(np.bincount(idx, minlength=n * H * Wd).reshape(n, H, Wd), 1.)
            L += ((blur(f) - m) ** 2 * w).sum((1, 2)) / (m.sum() + 3)
    return L / len(vs) / len(USE)
def randrot(n):
    q = rng.normal(size=(n, 4)); q /= np.linalg.norm(q, axis=1)[:, None]; w, x, y, z = q.T
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], 1).reshape(n, 3, 3)
def expm(v):
    a = np.linalg.norm(v, axis=1) + 1e-9; k = v / a[:, None]; Q = np.zeros((len(v), 3, 3)); Q[:, 0, 1], Q[:, 0, 2], Q[:, 1, 0], Q[:, 1, 2], Q[:, 2, 0], Q[:, 2, 1] = -k[:, 2], k[:, 1], k[:, 2], -k[:, 0], -k[:, 1], k[:, 0]
    return np.eye(3) + np.sin(a)[:, None, None] * Q + (1 - np.cos(a))[:, None, None] * (Q @ Q)
def es(R, P, vs, c, pts, sr, sp, it, n):
    b = loss(R[None], P[None], vs, c, pts)[0]
    for _ in range(it):
        k = rng.choice([1, .4, .12], size=n)[:, None]; Rs = np.repeat(R[None], n, 0) if POINT else expm(rng.normal(size=(n, 3)) * sr * k) @ R; Ps = P + rng.normal(size=(n, 3)) * sp * k
        l = loss(Rs, Ps, vs, c, pts); j = l.argmin()
        if l[j] < b: b, R, P = l[j], Rs[j], Ps[j]
        else: sr *= .86; sp *= .86
    return b, R, P
def search(vs, near=None):
    g = [v for v in vs if v.cen is not None]
    if not g: return 9., np.eye(3), near if near is not None else np.array([.2, 0, 1.])
    n = 60 if POINT else 420; Rs = np.repeat(np.eye(3)[None], n, 0) if POINT else randrot(n); cm = MODEL[3].mean(0)
    C = np.concatenate([v.C for v in g]); b = np.concatenate([[(v.cen[0] - O[0]) / S, (O[1] - v.cen[1]) / S] for v in g]); Pw = np.linalg.pinv(C) @ b
    if len(g) < len(vs) and near is not None: Pw = near
    Ps = Pw - np.einsum('nij,j->ni', Rs, cm)
    if POINT: Ps = Ps + rng.normal(size=Ps.shape) * .08
    l = np.concatenate([loss(Rs[i:i + 60], Ps[i:i + 60], vs, 6, LO) for i in range(0, n, 60)]); r = [es(Rs[j], Ps[j], vs, 6, LO, .35, .08, 18, 20) for j in l.argsort()[:3 if POINT else 7]]; r.sort(key=lambda q: q[0])
    r = [es(R, P, vs, 2, MODEL, .1, .025, 22, 14) for _, R, P in r[:2]]; r.sort(key=lambda q: q[0]); return r[0]
def hold(v, R, P):
    bb = v.body > .5; F = np.zeros(bb.shape, bool); V = F.copy()
    for t in USE:
        m = v.m[t]; q = (MODEL[t] @ R.T + P) @ v.C.T; x = (O[0] + S * q[:, 0]).astype(int); y = (O[1] - S * q[:, 1]).astype(int); Q = np.zeros(bb.shape, bool); ok = (x >= 0) & (x < Q.shape[1]) & (y >= 0) & (y < Q.shape[0]); Q[y[ok], x[ok]] = 1; Q = ~K.grow(~K.grow(Q, 3), 2)
        F |= Q & bb & ~K.grow(m > .3, 3); V |= bb & (m > .6)
    F &= ~V; front, back = F.copy(), V.copy()
    for i in range(46):
        k = front | back; nb = K.grow(back, 1) & bb & ~k; nf = K.grow(front, 1) & bb & ~k
        if i % 2: nb &= ~nf
        else: nf &= ~nb
        front |= nf; back |= nb
        if not (nf.any() or nb.any()): break
    f = front.astype(np.float32)
    for _ in range(3): f = (f + np.roll(f, 1, 0) + np.roll(f, -1, 0) + np.roll(f, 1, 1) + np.roll(f, -1, 1)) / 5
    g = K.grow(front, 1) & ~back
    return np.clip(v.body * np.where(g, 1, np.clip(f * 2 - 1, 0, 1)), 0, 1)
out, H, t0, prev = {}, [], time.time(), None
for s in SEL:
    vs = [View(n, y) for n, y in K.views(s, PORT)]; an = s.rsplit('_', 1)[0]
    if prev and prev[0] == an:
        r = es(prev[1], prev[2], vs, 6, LO, .3, .08, 14, 18); r = es(r[1], r[2], vs, 2, MODEL, .12, .03, 24, 14)
        if r[0] > prev[3] * 1.4 + .04: q = search(vs, prev[2]); r = q if q[0] < r[0] else r
    else: r = search(vs, prev[2] if prev else None)
    l, R, P = r; prev = (an, R, P, min(l, prev[3]) if prev and prev[0] == an else l); U, _, Vt = np.linalg.svd(R); R = U @ Vt
    out[s] = dict(R=np.round(R, 5).tolist(), P=np.round(P, 5).tolist()); print('FIT', s, round(float(l), 3), [v.cnt for v in vs], round(time.time() - t0, 1), flush=True)
    for v in vs:
        a = hold(v, R, P); im = np.zeros((*a.shape, 4), np.float32); im[..., :3] = 1; im[..., 3] = np.round(a * 255) / 255; H.append(K.crop(v.n, im))
    json.dump(out, open(W + f'g_{NAME}.json', 'w'))
pickle.dump(H, open(W + f'g_{NAME}.pkl', 'wb')); print('FITDONE', NAME, len(out), len(H))
