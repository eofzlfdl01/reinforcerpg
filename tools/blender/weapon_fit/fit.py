# 1단계: 이미 찍은 무기 그림에서 무기의 회전·자리를 거꾸로 계산 (-- <직업> <결과.json> <장면,장면> [활 방향])
import os; W = os.environ['WEAPON_FIT_DIR'].rstrip('/') + '/'  # 작업 폴더: 이 폴더의 파일 + old/ (예전 무기 그림)
# 지금 그림에서 무기의 3차원 자세(회전·자리)를 장면마다 거꾸로 계산
import sys, time; sys.path.insert(0, W)
from lib import *
A = sys.argv[sys.argv.index('--') + 1:]; CLS, OUT, SEL = A[0], A[1], A[2].split(',')
rng = np.random.default_rng(3)
S45 = 2 ** -0.5
def cam(tilt):
    t = np.radians(tilt); return np.array([[S45, S45, 0], [-S45 * np.cos(t), S45 * np.cos(t), np.sin(t)]])
def rz(d):
    c, s = np.cos(np.radians(d)), np.sin(np.radians(d)); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])
def poly_pts(P, th, sp=0.022):
    P = np.array(P); x0, z0 = P.min(0); x1, z1 = P.max(0)
    X, Z = np.meshgrid(np.arange(x0, x1 + sp, sp), np.arange(z0, z1 + sp, sp)); X, Z = X.ravel(), Z.ravel(); ins = np.zeros(len(X), bool)
    j = len(P) - 1
    for i in range(len(P)):
        c = (P[i, 1] > Z) != (P[j, 1] > Z)
        with np.errstate(all='ignore'): ins ^= c & (X < (P[j, 0] - P[i, 0]) * (Z - P[i, 1]) / (P[j, 1] - P[i, 1]) + P[i, 0])
        j = i
    X, Z = X[ins], Z[ins]; return np.concatenate([np.stack([X, np.full_like(X, y), Z], 1) for y in (-th / 2, th / 2)])
def rod(a, b, r):
    a, b = np.array(a, float), np.array(b, float); n = max(2, int(np.linalg.norm(b - a) / 0.016)); q = a + (b - a) * np.linspace(0, 1, n)[:, None]
    return np.concatenate([q + np.array(o) * r for o in ((1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 0))])
mir = lambda P: [(-x, z) for x, z in P]
if CLS == 'berserker':
    b3 = [(0.02, 0.64), (0.3, 0.56), (0.42, 0.72), (0.42, 0.9), (0.3, 1.0), (0.02, 0.92)]
    cr = [(0.02, 0.58), (0.18, 0.5), (0.38, 0.46), (0.52, 0.6), (0.56, 0.84), (0.48, 1.06), (0.28, 1.08), (0.14, 0.99), (0.02, 0.95)]
    jag = [(0.02, 0.56), (0.2, 0.44), (0.34, 0.5), (0.5, 0.42), (0.6, 0.62), (0.56, 0.78), (0.64, 0.94), (0.5, 1.1), (0.34, 1.04), (0.2, 1.12), (0.02, 0.98)]
    M = {1: ([poly_pts([(0.015, 0.62), (0.2, 0.56), (0.3, 0.66), (0.31, 0.82), (0.22, 0.9), (0.015, 0.8)], .025)], [rod((0, 0, -.32), (0, 0, .86), .022)]),
         2: ([poly_pts([(0.02, 0.62), (0.26, 0.52), (0.38, 0.66), (0.39, 0.86), (0.28, 0.97), (0.02, 0.86)], .03)], [rod((0, 0, -.34), (0, 0, .95), .024)]),
         3: ([poly_pts(b3, .03), poly_pts(mir(b3), .03)], [rod((0, 0, -.36), (0, 0, 1.02), .026), rod((0, 0, 1), (0, 0, 1.16), .018)]),
         4: ([poly_pts(cr, .032), poly_pts([(-0.02, 0.7), (-0.28, 0.78), (-0.02, 0.88)], .03)], [rod((0, 0, -.46), (0, 0, 1.08), .028)]),
         5: ([poly_pts(jag, .034), poly_pts(mir(jag), .034)], [rod((0, 0, -.4), (0, 0, 1.12), .03), rod((-.03, 0, 1.04), (-.12, 0, 1.24), .018), rod((.03, 0, 1.04), (.12, 0, 1.24), .018)])}
else:
    SIDE = float(A[3]); M = {}
    for t, L, bd in ((1, .42, .12), (2, .52, .13), (3, .68, .12), (4, .6, .15), (5, .66, .17)):
        p = [(SIDE * bd * (abs(z) / L) ** 1.8, 0, z) for z in [L * (2 * i / 8 - 1) for i in range(9)]]
        M[t] = ([rod((0, 0, -.07), (0, 0, .07), .03)], [rod(p[i], p[i + 1], .026 - .014 * abs(i - 3.5) / 3.5) for i in range(8)])
MODEL = {t: (np.concatenate(b + h), np.r_[np.ones(sum(map(len, b))), np.zeros(sum(map(len, h)))]) for t, (b, h) in M.items()}
USE = [1, 3, 4, 5] if CLS == "berserker" else [2, 3, 4, 5]
AT = {t: atlas(f'hero_{CLS}_w{t}') for t in USE}; BD = atlas(f'hero_{CLS}_body2')
PAT = {t: atlas(f'hero_{CLS}_p_w{t}') for t in USE} if any(s[0] == 'p' for s in SEL) else {}; PBD = atlas(f'hero_{CLS}_p_body2') if PAT else None

def shrink(a, c):
    h, w = a.shape; h2, w2 = -(-h // c) * c, -(-w // c) * c; return np.pad(a, ((0, h2 - h), (0, w2 - w))).reshape(h2 // c, c, w2 // c, c).mean((1, 3))
def blur(a):
    p = np.pad(a, [(0, 0)] * (a.ndim - 2) + [(1, 1), (1, 1)]); s = p[..., :-2, :] + p[..., 1:-1, :] + p[..., 2:, :]; return (s[..., :-2] + s[..., 1:-1] + s[..., 2:]) / 9

class View:
    def __init__(self, name, yaw, portrait=False):
        self.o = (200., 432.) if portrait else (160., 248.); self.s = 164. if portrait else 82.; self.C = cam(78 if portrait else 60) @ rz(yaw)
        at, bd = (PAT, PBD) if portrait else (AT, BD); self.k = 2 if portrait else 1
        body = frame(bd, name)[..., 3]; self.lv = {}
        for c in (8, 3):
            c2 = c * self.k; d = {}
            for t in USE:
                w = frame(at[t], name); m = w[..., 3]; lum = w[..., :3].max(-1)
                bl = m * ((lum > (.36 if t != 5 else .3)) if CLS == 'berserker' else 0)
                d[t] = (blur(shrink(m, c2)), blur(shrink(bl, c2)), np.where((shrink(body, c2) > .3) & (shrink(m, c2) < .5), .12, 1.))
            self.lv[c] = d
        ys, xs = np.nonzero(frame(at[3], name)[..., 3] > .5); self.cen = np.array([xs.mean(), ys.mean()]) if len(xs) > 20 else np.array(self.o)
def loss(Rs, Ps, views, c, pts):
    n = len(Rs); L = np.zeros(n)
    for v in views:
        sc = v.s
        for t in USE:
            X, lab = pts[t]; W = np.einsum('nij,mj->nmi', Rs, X) + Ps[:, None]; q = np.einsum('ij,nmj->nmi', v.C, W)
            m, bl, w = v.lv[c][t]; H, Wd = m.shape; cc = c * v.k
            x = ((v.o[0] + sc * q[..., 0]) / cc).astype(int); y = ((v.o[1] - sc * q[..., 1]) / cc).astype(int); ok = (x >= 0) & (x < Wd) & (y >= 0) & (y < H)
            idx = (np.arange(n)[:, None] * H * Wd + y * Wd + x)[ok]; full = np.clip(np.bincount(idx, minlength=n * H * Wd).reshape(n, H, Wd) * (1.0 if c < 5 else .16), 0, 1)
            d = (blur(full) - m) ** 2 * w; e = d.sum((1, 2)) / (m.sum() + 3)
            if CLS == 'berserker':
                lb = np.broadcast_to(lab > 0, ok.shape)[ok]; fb = np.clip(np.bincount(idx[lb], minlength=n * H * Wd).reshape(n, H, Wd) * (1.0 if c < 5 else .16), 0, 1)
                e = e + ((blur(fb) - bl) ** 2 * w).sum((1, 2)) / (m.sum() + 3)
            L += e
    return L / len(views) / len(USE)
def randrot(n):
    q = rng.normal(size=(n, 4)); q /= np.linalg.norm(q, axis=1)[:, None]; w, x, y, z = q.T
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], 1).reshape(n, 3, 3)
def expm(v):
    a = np.linalg.norm(v, axis=1) + 1e-9; k = v / a[:, None]; K = np.zeros((len(v), 3, 3)); K[:, 0, 1], K[:, 0, 2], K[:, 1, 0], K[:, 1, 2], K[:, 2, 0], K[:, 2, 1] = -k[:, 2], k[:, 1], k[:, 2], -k[:, 0], -k[:, 1], k[:, 0]
    return np.eye(3) + np.sin(a)[:, None, None] * K + (1 - np.cos(a))[:, None, None] * (K @ K)
CO = {t: (x[::9], l[::9]) for t, (x, l) in MODEL.items()}; FI = {t: (x[::2], l[::2]) for t, (x, l) in MODEL.items()}
def solveP(Rs, views):
    cm = MODEL[3][0].mean(0); C = np.concatenate([v.C for v in views]); b = np.concatenate([[(v.cen[0] - v.o[0]) / v.s, (v.o[1] - v.cen[1]) / v.s] for v in views]); Pw = np.linalg.pinv(C) @ b
    return Pw - np.einsum('nij,j->ni', Rs, cm)
def es(R, P, views, c, pts, sr, sp, it, n):
    b = loss(R[None], P[None], views, c, pts)[0]
    for i in range(it):
        k = rng.choice([1, .4, .12], size=n)[:, None]; dR = expm(rng.normal(size=(n, 3)) * sr * k); Rs = dR @ R; Ps = P + rng.normal(size=(n, 3)) * sp * k
        # 손잡이 둘레로도 돌려봄 (자리는 그대로)
        l = loss(Rs, Ps, views, c, pts); j = l.argmin()
        if l[j] < b: b, R, P = l[j], Rs[j], Ps[j]
        else: sr *= .86; sp *= .86
    return b, R, P
def fit(views, init=()):
    c = []
    if not init:
        Rs = randrot(700); Ps = solveP(Rs, views); l = np.concatenate([loss(Rs[i:i + 50], Ps[i:i + 50], views, 8, CO) for i in range(0, 700, 50)])
        for j in l.argsort()[:9]: c.append(es(Rs[j], Ps[j], views, 8, CO, .35, .08, 22, 24))
    for R, P in init: c.append(es(R, P, views, 8, CO, .3, .08, 22, 24))
    c.sort(key=lambda q: q[0]); r = [es(R, P, views, 3, FI, .1, .025, 26, 16) for _, R, P in c[:2]]; r.sort(key=lambda q: q[0]); return r[0]
if __name__ == '__main__':
    res = {}; t0 = time.time(); prev = None
    for s in SEL:
        if s == 'spin': vs = [View(f'spin_f_{i}', 45 * i) for i in range(8)]
        elif s[:2] == 'p:':
            nm, i = s[2:].rsplit('_', 1); vs = [View(f'{nm}_p_{i}', -45, True)]
        else:
            nm, i = s.rsplit('_', 1); vs = [View(f'{nm}_f_{i}', 0), View(f'{nm}_b_{i}', 90)]
        l, R, P = fit(vs, prev[1]) if prev and prev[0] == s.rsplit('_', 1)[0] else fit(vs)
        if prev and prev[0] == s.rsplit('_', 1)[0] and l > prev[2] * 1.35 + .03:
            q = fit(vs); l, R, P = q if q[0] < l else (l, R, P)
        prev = (s.rsplit('_', 1)[0], [(R, P)], min(l, prev[2]) if prev and prev[0] == s.rsplit('_', 1)[0] else l); res[s] = dict(l=float(l), R=R.tolist(), P=P.tolist()); print('FIT', s, round(float(l), 4), round(time.time() - t0, 1), flush=True); json.dump(res, open(OUT, 'w'))
