# 장면마다 주먹 자리를 찾아 무기 손잡이가 주먹 한가운데를 지나게 맞춤 (유저: 무기가 손에 쥔 게 아니라 떠 있는 것 같음)
#   앞·뒤 두 그림에서 찾은 주먹 자리로 3D 자리를 계산 → weapon_poses.json 의 P 를 옮김 (초상화는 한 방향뿐이라 화면에서만 옮김)
#   주먹 자리는 weapon_grips.json (직업 → 그림 이름 → 칸 안 x, y) → weapon_skin.py 가 그 둘레 손 그림을 무기 앞에 남김
# blender -t 1 --background --factory-startup --python grip.py -- <맨몸 그림 폴더(body0·mask0)> <손 맞추기 전 weapon_poses.json> <결과 폴더> <직업,…> [확인 그림]
#   손 맞추기 전 자리 = git show 344bf3d:tools/blender/weapon_poses.json (이미 맞춘 값에 또 돌리면 안 됨)
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import weapon_skin as K
from helm_make import layer

PAD = 40
# 손 뼈대가 있던 자리(무기 로컬), 손이 있을 만한 구간(z), 새로 쥘 자리(z, 미터)
HAND = {'berserker': ((.03, -.01, .34), .12, .14), 'archer': ((.02, .02, .01), .09, 0.), 'paladin': ((0, 0, .01), .1, -.02), 'mage': ((.01, 0, .03), .12, 0.), 'necromancer': ((.01, 0, .01), .06, -.03)}
SLEEVE = ('archer', 'mage', 'necromancer')  # 소매가 있어 손만 맨살인 직업
# 눈으로 보고 바로잡은 주먹 자리 (칸 안 픽셀). None = 몸에 가려짐
FIX = {
    'berserker': {'attack_b_0': (174, 151.6), 'attack_f_1': (187, 162), 'attack_b_3': (184.1, 143.6), 'attack_f_4': (183.8, 167.7), 'attack_b_7': (179.8, 149.5), 'death_b_2': (164.6, 213.2), 'death_f_4': (15.9, 236.3), 'death_f_5': (15.9, 236.3), 'walk_f_1': (174.8, 193.8), 'walk_f_2': (147.1, 177.7), 'walk_f_3': (139.6, 174.3), 'walk_f_7': (197.3, 178.1), 'attack_p_2': (238, 267), 'attack_p_3': (243.5, 267), 'attack_p_4': (238, 267.5), 'attack_p_5': (216, 256), 'attack_p_6': (171, 229.5), 'idle_f_0': (116.5, 192.5), 'idle_f_1': (116.5, 192.5), 'idle_f_2': (116.5, 192.5), 'idle_f_3': (116.5, 192.5), 'idle_f_4': (116.5, 192.5), 'idle_f_5': (116.5, 192.5), 'smash_b_0': None},
    'paladin': {'death_b_2': (164.1, 213.2), 'death_f_4': (16.4, 236.3), 'death_f_5': (16.4, 235.3), 'attack_p_9': (231.7, 255), 'attack_b_2': None},
}
# 광전사 초상화의 두 손 장면: 왼손 주먹 자리. 자루를 돌려 두 주먹을 모두 지나게 함
LEFT = {'attack_p_2': (245, 289.5), 'attack_p_3': (248.7, 290), 'attack_p_4': (244, 290), 'attack_p_5': (227.5, 279), 'attack_p_6': (196, 251), 'attack_p_7': (160, 226)}


def far(m, y, x):
    """덩어리 안을 따라 걸은 거리"""
    d = np.full(m.shape, -1)
    e = np.zeros(m.shape, bool)
    e[y, x] = True
    k = 0
    while e.any():
        d[e] = k
        k += 1
        e = K.grow(e, 1) & m & (d < 0)
    return d


def parts(b, m):
    al = b[..., 3] > .5
    g = (m[..., 1] * (m[..., 3] > .3) > .5) & al
    rgb = b[..., :3]
    L = rgb.max(-1)
    c = (L - rgb.min(-1)) / np.maximum(L, .02)
    return g, g & (c > .38) & (L > .12) & (rgb[..., 2] < rgb[..., 0] * .72)


def fist(cls, b, m, s, a, e, o):
    """주먹 가운데. a·e = 손잡이 구간의 두 끝, o = 손 뼈대 자리"""
    g, sk = parts(b, m)
    if not g.any():
        return None
    Y, X = np.mgrid[:g.shape[0], :g.shape[1]]
    d = e - a
    t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1]) / max(d @ d, 1e-6), 0, 1)
    ax = np.hypot(X - a[0] - t * d[0], Y - a[1] - t * d[1])
    if cls in SLEEVE:
        k = sk if sk.sum() > 10 * s * s else g
        w = np.where(k, ax, 1e9)
        y, x = np.unravel_index(int(w.argmin()), w.shape)
        if w[y, x] > 12 * s:
            return None
        c = np.array([x, y], float) * .5 + (a + e) * .25  # 손잡이 쪽에서 시작해 손 덩어리 가운데로
        for _ in range(12):
            q = k & (np.hypot(X - c[0], Y - c[1]) < 7 * s)
            if q.sum() < 5 * s * s:
                c = c * .5 + np.array([x, y]) * .5
                continue
            n = np.array([X[q].mean(), Y[q].mean()])
            if np.hypot(*(n - c)) < .05:
                break
            c = n
        return c
    w = np.where(g, ax, 1e9)
    y, x = np.unravel_index(int(w.argmin()), w.shape)
    if w[y, x] > 14 * s:
        return None
    d0 = far(g, y, x)
    if (d0 >= 0).sum() < 30 * s * s:  # 거의 다 가려진 손
        q = d0 >= 0
        return np.array([X[q].mean(), Y[q].mean()])
    p = np.unravel_index(int(d0.argmax()), d0.shape)
    d1 = far(g, *p)
    q = np.unravel_index(int(d1.argmax()), d1.shape)
    d2 = far(g, *q)
    # 팔뚝의 두 끝 중 손잡이에 가까운 쪽이 손
    r = (m[..., 0] * (m[..., 3] > .3) > .5)
    sc = []
    for z, dd in ((p, d1), (q, d2)):
        n = (dd >= 0) & (dd < 8 * s)
        cy, cx = Y[n].mean(), X[n].mean()
        u = np.clip(((cx - a[0]) * d[0] + (cy - a[1]) * d[1]) / max(d @ d, 1e-6), 0, 1)
        sc.append((np.hypot(cx - a[0] - u * d[0], cy - a[1] - u * d[1]) + .35 * np.hypot(cx - o[0], cy - o[1])  + 6 * s * (r & (np.hypot(X - cx, Y - cy) < 6 * s)).sum() / (60. * s * s), cx, cy))
    v = min(sc)
    return np.array(v[1:]) if v[0] < 22 * s else None


def fix(b, m, s, h):
    """눈으로 짚은 자리 → 그 둘레 손 그림의 가운데"""
    if h is None:
        return None
    g, _ = parts(b, m)
    Y, X = np.mgrid[:g.shape[0], :g.shape[1]]
    q = g & (np.hypot(X - h[0] - PAD, Y - h[1] - PAD) < 5 * s)
    return np.array([X[q].mean(), Y[q].mean()]) if q.sum() > 12 * s * s else np.array(h, float) + PAD


def solve(cls, src, old):
    poses = json.load(open(old))[cls]
    hand, half, zg = HAND[cls]
    hand = np.array(hand, float)
    pts, seen, dbg = {}, {}, {}
    for nm, p in poses.items():
        port = nm[:2] == 'p:'
        q, sc, o, tilt, s = ('p_', 164., (200, 432), 78, 2) if port else ('', 82., (160, 248), 60, 1)
        for fr, yaw in K.views(nm, port):
            C = K.cam(tilt, yaw)
            b, m = layer(src, f'hero_{cls}_{q}body0', fr, PAD), layer(src, f'hero_{cls}_{q}mask0', fr, PAD // s)
            if port:
                m = m.repeat(2, 0).repeat(2, 1)
            V, T = C @ np.array(p['R']), C @ np.array(p['P'])
            at = lambda z: np.array([o[0] + PAD + sc * ((V[:2] @ (hand + (0, 0, z)))[0] + T[0]), o[1] + PAD - sc * ((V[:2] @ (hand + (0, 0, z)))[1] + T[1])])
            h = fix(b, m, s, FIX[cls][fr]) if fr in FIX.get(cls, {}) else fist(cls, b, m, s, at(-half), at(half), at(0))
            if h is not None and fr not in FIX.get(cls, {}) and np.hypot(*(h - at(0))) > 14 * s:
                h = None  # 다른 쪽 손을 잡음
            pts[fr] = None if h is None else h - PAD
            seen.setdefault(nm, []).append((fr, C, sc, o))
    # 장면마다 손이 무기 안 어디에 있나 (로컬)
    loc, real = {}, {}
    for nm, p in poses.items():
        R, P = np.array(p['R']), np.array(p['P'])
        A, B = [], []
        for fr, C, sc, o in seen[nm]:
            if pts[fr] is not None:
                A.append(C[:2])
                B.append(np.array([(pts[fr][0] - o[0]) / sc, (o[1] - pts[fr][1]) / sc]))
        d = hand.copy()
        if len(A) >= 2:
            F = np.linalg.lstsq(np.concatenate(A), np.concatenate(B), rcond=None)[0]
            e = np.abs(np.concatenate(A) @ F - np.concatenate(B)).max() * 82
            v = R.T @ (F - P)
            if e < 2.6 and (np.linalg.norm(v - hand) < .13 or 'idle' in nm):
                d = v
            else:
                print('기본 값으로', cls, nm, round(float(e), 1), np.round(v, 2))
        elif len(A) == 1:  # 한 방향: 화면에서 어긋난 만큼만
            M = A[0] @ R
            d = hand + np.linalg.pinv(M) @ (B[0] - A[0] @ (P + R @ hand))
        loc[nm] = d
        real[nm] = P + R @ d
    for k in {n.rsplit('_', 1)[0] for n in poses if '_' in n}:  # 떨리지 않게
        v = [n for n in sorted(poses, key=lambda n: int(n.rsplit('_', 1)[1]) if '_' in n else 0) if '_' in n and n.rsplit('_', 1)[0] == k]
        S = np.array([loc[n] for n in v])
        if 'idle' in k:
            S[:] = np.median(S, 0)
        elif k == 'walk':
            S = S * .5 + (np.roll(S, 1, 0) + np.roll(S, -1, 0)) * .25
        for n, z in zip(v, S):
            loc[n] = z
    out = {}
    foot = None
    for nm, p in poses.items():
        R, P = np.array(p['R']), np.array(p['P'])
        F = P + R @ loc[nm]
        if cls == 'berserker' and nm.startswith('idle'):  # 서 있을 때: 날을 땅에 짚고 자루를 쥠 (땅에 닿은 점은 그대로, 자루만 숨에 따라 기움)
            i = int(nm[5:])
            F = (real[nm] * 2 + real[f'idle_{(i + 1) % 6}'] + real[f'idle_{(i - 1) % 6}']) / 4
            if foot is None:
                foot = F + .9 * np.array([.3, -.13, -.945])
            z = (foot - F) / np.linalg.norm(foot - F)
            x = np.array([1., 0, 0]) - z[0] * z
            x /= np.linalg.norm(x)
            R = np.stack([x, np.cross(z, x), z], 1)
        fr, C, sc, o = seen[nm][0]
        if cls == 'berserker' and fr in LEFT:
            h, w = pts[fr], np.array(LEFT[fr], float)
            d = C @ R @ np.array([0, 0, -1.])
            a = np.arctan2(-(w - h)[1], (w - h)[0]) - np.arctan2(d[1], d[0])
            c, s = np.cos(a), np.sin(a)
            R = C.T @ np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]) @ C @ R
            print('두 손', fr, round(float(np.degrees(a)), 1))
        out[nm] = dict(p, R=[[round(float(v), 5) for v in r] for r in R], P=[round(float(v), 5) for v in F - R @ np.array([0, 0, zg])])
    return out, {f: None if h is None else [round(float(v), 1) for v in (*h, *(LEFT.get(f, ()) if cls == 'berserker' else ()))] for f, h in pts.items()}


if __name__ == '__main__' and '--' in sys.argv and sys.argv[0] != 'x':
    A = sys.argv[sys.argv.index('--') + 1:]
    for cls in A[3].split(','):
        P, G = solve(cls, A[0], A[1])
        json.dump({'poses': P, 'grips': G}, open(os.path.join(A[2], f'grip_{cls}.json'), 'w'))
        print('OK', cls, len(G), '손이 가려진 장면', [f for f, h in G.items() if h is None], flush=True)
