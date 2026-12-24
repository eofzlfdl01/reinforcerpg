# 성기사 가슴 갑옷 (유저: 가슴판 새로, 각지고 묵직하게) — 꺾인 강철판 모형을 장면마다 몸통·위팔 자세(chest_poses.json)에 입혀 그림
#   2 = 3·4단계: 가슴판 + 사슬 배 + 홑겹 어깨 / 3 = 5단계: 금십자 가슴판 + 겹친 배판 + 세 겹 어깨 + 높은 목가리개
# 몸통 좌표: 원점 = 목 밑, +z 위, −y 앞, −x 오른팔 / 어깨 좌표: x 바깥, y 앞(+), z = 팔 반대쪽(위)
import json, os, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import weapon_skin as K
import armor_paint as P
import helm_make as H
H.MATS = H.MATS + ['sole']
from helm_make import Model, stud, layer

MIR = np.array([-1, 1, 1.])
KEY = H.KEY
MATS = H.MATS


def ring(z, w, f, b, y=0., keel=.0, dip=0., back=0.):
    """몸통 반쪽 테두리 여덟 점: 앞 가운데 → 옆 → 등. dip = 앞 가운데가 내려가는 양"""
    s = [(0, -f - keel), (.36, -f * .95), (.74, -f * .68), (.97, -f * .2), (.98, b * .32), (.74, b * .8), (.34, b * .99), (0, b * .93)]
    d = [-dip, -dip * .62, -dip * .2, 0, 0, -back * .3, -back * .7, -back]
    return np.array([(x * w if i else 0, yy + y, z + dd) for i, ((x, yy), dd) in enumerate(zip(s, d))])


def shell(M, rings, m, st=(0, 7), skip=(), ref=None):
    for i in range(len(rings) - 1):
        for j in range(*st):
            if (i, j) in skip:
                continue
            q = [rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i + 1][j]]
            M.quad(*q, m, ref=ref)
            M.quad(*[p * MIR for p in q], m, ref=ref)


def rim(M, r, h, out, m, st=(0, 7), up=True):
    """테두리를 따라 두른 띠"""
    c = np.array([0, r[:, 1].mean(), 0])
    d = (r - c) * (1, 1, 0)
    d /= np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]
    k = np.array([0, 0, h if up else -h])
    a, b = r + d * out, r + d * out + k
    for j in range(*st):
        for g in (1, MIR):
            M.quad(a[j] * g, a[j + 1] * g, b[j + 1] * g, b[j] * g, m)
            for e in (a, b):  # 턱
                M.quad(e[j] * g, e[j + 1] * g, (e[j + 1] - d[j + 1] * (out + .003)) * g, (e[j] - d[j] * (out + .003)) * g, m, ref=((e[j] + e[j + 1]) / 2 + (0, 0, h if e is a else -h)) * g)


def on(rings, z, t):
    """앞면 위의 점 (t = 0 가운데 ~ 7 등, 음수 = 반대쪽)"""
    s, t = (-1 if t < 0 else 1), min(abs(t), 6.999)
    j = int(t)
    l = sorted([r[j] + (r[j + 1] - r[j]) * (t - j) for r in rings], key=lambda p: p[2])
    for a, b in zip(l, l[1:]):
        if z <= b[2] or b is l[-1]:
            p = a + (b - a) * np.clip((z - a[2]) / max(b[2] - a[2], 1e-6), -.2, 1.2)
            break
    return p * (s, 1, 1)


def torso(look):
    M = Model()
    full = look == 3
    if look == 1:  # 사슬 옷 + 가죽 멜빵·허리띠
        B = [ring(-.03, .12, .088, .098, .004), ring(-.075, .192, .13, .12), ring(-.15, .226, .152, .142, -.004), ring(-.24, .216, .15, .142, -.004), ring(-.36, .186, .136, .126, -.004), ring(-.48, .19, .138, .13, -.004)]
        shell(M, B, 'mail')
        G = [ring(-.095, .186, .134, .124, .002, 0, .05, .03), ring(-.04, .135, .106, .11, .004, 0, .01), ring(-.005, .114, .106, .11, .006)]
        shell(M, G, 'leather')
        rim(M, G[0], .012, .003, 'leather')
        for z, t in ((-.135, .5), (-.18, .9), (-.225, 1.3), (-.27, 1.7), (-.315, 2.1), (-.36, 2.5)):  # 어깨에서 옆구리로 비스듬한 끈
            M.quad(*[v * (1, 1, 1) + np.array([0, -.008, 0]) for v in (on(B, z + .034, t - .25), on(B, z - .012, t - .5), on(B, z - .057, t - .1), on(B, z - .011, t + .15))], 'leather')
        W = [ring(-.435, .2, .15, .14, -.004), ring(-.468, .204, .154, .143, -.004), ring(-.5, .2, .15, .14, -.004)]
        shell(M, W, 'leather')
        for s in (1, -1):
            M.quad((0, -.17, -.44), (s * .026, -.164, -.444), (s * .028, -.164, -.498), (0, -.17, -.506), 'plate2')
        return M
    B = [ring(-.03, .128, .09, .1, .004), ring(-.075, .198, .137, .124), ring(-.15, .238, .178, .146, -.004, .02), ring(-.225, .236, .19, .15, -.004, .036), ring(-.285, .216, .172, .146, -.004, .03, .018), ring(-.318, .2, .152, .138, -.004, .018, .034, .02)]
    if full:  # 배판 세 겹
        for z0, z1, w0, w1, f0, f1 in ((-.385, -.468, .183, .205, .136, .158), (-.335, -.418, .183, .2, .138, .158), (-.285, -.368, .186, .2, .142, .16)):
            L = [ring(z0, w0, f0, .128, -.004, .01, .012), ring(z1 + .03, (w0 + w1) / 2, (f0 + f1) / 2, .134, -.004, .014, .014), ring(z1, w1, f1, .142, -.004, .016, .02)]
            shell(M, L, 'steel')
            rim(M, L[-1], .012, .002, 'plate2')
    else:
        L = [ring(-.27, .185, .14, .125, -.004), ring(-.36, .18, .132, .122, -.004), ring(-.47, .19, .135, .13, -.004)]
        shell(M, L, 'mail')
    shell(M, B, 'steel')
    rim(M, B[-1], .017, .004, 'gold' if full else 'plate2')
    # 가슴 위 덧판: 가운데로 모이는 각진 V
    top = [B[0], B[1], B[2]]
    q = 1.0 if full else .8
    for s in (1, -1):
        a, b, c, d = on(top, -.045, .0), on(top, -.045, s * 2.2), on(top, -.1, s * 2.75), on(B, -.165 * q - .01, 0)
        e = on(B, -.135 * q, s * 1.2)
        o = np.array([0, -.009, .002])
        M.quad(a + o, b + o, c + o, e + o, 'plate2')
        M.tri(a + o, e + o, d + o, 'plate2')
    if full:  # 금십자: 능선을 따라 세로, 가슴을 가로질러 가로
        o = np.array([0, -.0135, 0])
        def strip(z0, z1, t0, t1, w0, w1):
            for s in (1, -1):
                M.quad(on(B, z0, 0) + o, on(B, z1, 0) + o, on(B, z1, s * w1) + o, on(B, z0, s * w0) + o, 'gold')
        strip(-.085, -.16, 0, 0, .3, .15)
        strip(-.16, -.3, 0, 0, .15, .3)
        for s in (1, -1):
            for t0, t1, h0, h1 in ((0, 1, .013, .014), (1, 1.62, .014, .026)):
                M.quad(*[on(B, -.16 + h, s * t) + o * 1.08 for t, h in ((t0, -h0), (t1, -h1), (t1, h1), (t0, h0))], 'gold')
        c = on(B, -.16, 0) + o * 1.5
        stud(M, c, (0, -1, 0), .024, 'plate2')
        stud(M, c + (0, -.008, 0), (0, -1, 0), .013, 'gold')
    # 등: 등줄기 능선 + 가로 덧판
    for s in (1, -1):
        for z0, z1 in ((-.07, -.18), (-.18, -.29)):
            a, b = on(B, z0, 6.99) + (0, .016, 0), on(B, z1, 6.99) + (0, .016, 0)
            M.quad(a, b, on(B, z1, s * 6.35) + (0, .002, 0), on(B, z0, s * 6.35) + (0, .002, 0), 'plate2')
    # 옆구리 가죽끈·버클
    for z in (-.215, -.27):
        for s in (1, -1):
            for t0, t1 in ((2.75, 3), (3, 4), (4, 4.6)):
                p = [on(B, z + h, s * t) for t, h in ((t0, -.011), (t1, -.011), (t1, .011), (t0, .011))]
                M.quad(*[v + np.array([v[0], v[1], 0]) / np.hypot(v[0], v[1]) * .006 for v in p], 'leather')
            v = on(B, z, s * 3.2)
            stud(M, v + (s * .008, 0, 0), (s, -.2, 0), .013, 'gold')
    # 허리띠
    W = [ring(-.438, .2, .158, .142, -.004), ring(-.47, .206, .164, .146, -.004), ring(-.5, .202, .16, .143, -.004)]
    shell(M, W, 'leather')
    for s in (1, -1):
        M.quad((0, -.186, -.436), (s * .03, -.178, -.442), (s * .034, -.178, -.5), (0, -.186, -.512), 'gold')
    # 목가리개
    G = [ring(-.082, .172, .132, .124, .002, .01, .02), ring(-.036, .134, .117, .117, .006, .008, .006), ring(.004, .118, .112, .114, .008, .008)]
    if full:
        G.append(ring(.042, .121, .11, .121, .008, .004, .016))
        G2 = [ring(-.105, .2, .15, .136, 0, .012, .04), ring(-.06, .165, .135, .128, .002, .01, .016)]
        shell(M, G2, 'steel')
        rim(M, G2[0], .011, .003, 'gold')
    shell(M, G, 'steel' if full else 'plate2')
    rim(M, G[-1], .011, .003, 'gold' if full else 'plate2', up=False)
    return M


def hips(look):
    """허리 아래로 겹쳐 내려가는 강철 띠 (원점 = 허리, 골반 방향을 따라감)"""
    M = Model()
    full = look == 3
    if look == 1:
        L = [ring(0, .194, .146, .136, -.004), ring(-.09, .212, .166, .152, -.004), ring(-.17, .226, .182, .166, -.004)]
        shell(M, L, 'mail')
        rim(M, L[-1], .01, .002, 'leather')
        return M
    rows = ((-.115, -.2, .225, .25, .19, .214), (-.06, -.15, .213, .238, .176, .2), (0, -.095, .2, .224, .162, .186)) if full else ((-.05, -.135, .208, .228, .168, .188), (0, -.085, .198, .216, .158, .176))
    for z0, z1, w0, w1, f0, f1 in rows:
        L = [ring(z0, w0, f0, f0 * .92, -.004), ring(z1 + .028, w0 * .25 + w1 * .75, f0 * .25 + f1 * .75, f1 * .92, -.004, .004, .008), ring(z1, w1, f1, f1 * .93, -.004, .006, .016)]
        shell(M, L, 'steel')
        rim(M, L[-1], .013, .003, 'gold' if full else 'plate2')
    return M


def arc(z, r, keel=0., span=112, n=7, tip=0., x=0., fb=1.):
    """어깨판 테두리: 바깥(0도)을 가운데로 앞뒤로 감싼 점들. keel = 가운데 모서리, tip = 가운데가 아래로 뾰족한 양"""
    a = np.radians(np.linspace(-span, span, n))
    c = np.abs(np.linspace(-1, 1, n))
    rr = r + keel * np.clip(1 - c * 3, 0, 1)
    return np.stack([np.cos(a) * rr + x, np.sin(a) * rr * fb, z - tip * (1 - c) ** 1.3], 1)


def lame(M, R, m, trim=None, w=.012):
    ax = np.array([0, 0, 0.])
    for a, b in zip(R, R[1:]):
        for j in range(len(a) - 1):
            M.quad(a[j], a[j + 1], b[j + 1], b[j], m, ref=((a[j, 2] + b[j, 2]) / 2 - .03) * np.array([0, 0, 1.]))
    if trim:
        e = R[-1]
        d = e * (1, 1, 0)
        d /= np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]
        for j in range(len(e) - 1):
            a, b = e[j] + d[j] * .004, e[j + 1] + d[j + 1] * .004
            u = np.array([0, 0, w])
            M.quad(a, b, b + u - d[j + 1] * .002, a + u - d[j] * .002, trim, ref=ax + (0, 0, e[j, 2]))
            M.quad(a, b, b - d[j + 1] * .012, a - d[j] * .012, trim, ref=(a + b) / 2 + (0, 0, .03))


def shoulder(look):
    M = Model()
    full = look == 3
    if full:
        lame(M, [arc(-.085, .098, .006), arc(-.175, .108, .012, tip=.03)], 'steel', 'plate2')
        lame(M, [arc(-.035, .108, .008), arc(-.12, .122, .016, tip=.034)], 'steel', 'plate2')
        A = [arc(.094, .03, 0, x=-.012), arc(.078, .078, .006, x=-.008), arc(.03, .124, .014), arc(-.062, .142, .026, tip=.04)]
    else:
        if look > 1:
            lame(M, [arc(-.03, .1, .006), arc(-.12, .108, .012, tip=.024)], 'steel', 'plate2')
        if look == 1:
            A = [arc(.08, .03, 0, x=-.01), arc(.064, .07, .003, x=-.006), arc(.018, .1, .006), arc(-.055, .106, .008, tip=.02)]
            lame(M, A, 'leather', 'leather', .012)
            for j in range(6):
                M.tri(A[0][j], A[0][j + 1], (-.012, 0, .09), 'leather', ref=(0, 0, 0))
            return M
        A = [arc(.088, .03, 0, x=-.01), arc(.07, .078, .006, x=-.006), arc(.022, .114, .01), arc(-.055, .124, .018, tip=.03)]
    lame(M, A, 'steel', 'gold' if full else 'plate2', .015)
    for j in range(6):  # 꼭대기
        M.tri(A[0][j], A[0][j + 1], (-.012, 0, .098), 'steel', ref=(0, 0, 0))
    M.tri(A[0][0], A[0][-1], (-.012, 0, .098), 'steel', ref=(0, 0, 0))
    # 바깥 능선: 칼날처럼 선 모서리
    pts = [np.array([-.01, 0, .1]), A[1][3] + (.004, 0, .012), A[2][3] + (.016, 0, .006), A[3][3] + (.012, 0, 0)]
    if full:
        for a, b in zip(pts, pts[1:]):
            for s in (1, -1):
                i = lambda p: p * (.86, 1, .93) + (0, s * .014, 0)
                M.quad(a, b, i(b), i(a), 'plate2', ref=(0, 0, 0))
        # 앞뒤 둥근 장식
        for s in (1, -1):
            v = (A[2][3 + s * 2] + A[3][3 + s * 2]) / 2
            stud(M, v * 1.02, v * (1, 1, .2), .02, 'gold')
            stud(M, v * 1.1, v * (1, 1, .2), .009, 'plate2')
    else:
        for s in (1, -1):
            v = (A[2][3 + s * 2] + A[3][3 + s * 2]) / 2
            stud(M, v * 1.02, v * (1, 1, .2), .012, 'plate2')
    return M


def upper(look, ln):
    """위팔 통판 + 팔꿈치 판 (z=0 어깨, −ln 팔꿈치)"""
    M = Model()
    tube = lambda z, r, k=0.: arc(z, r, k, 180, 9)
    lame(M, [tube(-.09, .083), tube(-ln * .55, .083, .004), tube(-ln * .86, .074, .004)], {1: 'cloth', 2: 'mail', 3: 'steel'}[look], None if look == 1 else 'plate2')
    if look == 1:
        return M
    lame(M, [tube(-ln + .05, .066), tube(-ln + .022, .086, .004), tube(-ln - .012, .09, .018), tube(-ln - .036, .074, .004)], 'steel', 'gold' if look == 3 else 'plate2', .01)
    return M


def gauntlet(look):
    """앞팔 보호대: 팔꿈치(z=0) → 손목(z=−.27). 팔꿈치 쪽이 넓은 통판 + 손등 덮개"""
    M = Model()
    full = look == 3
    fist(M, look)
    tube = lambda z, r, k=0., fb=1.: arc(z, r, k, 180, 9, fb=fb)
    if full:
        lame(M, [tube(-.03, .06), tube(-.125, .067, .012), tube(-.225, .054, .008)], 'steel', 'plate2', .01)
        lame(M, [tube(-.075, .07), tube(-.045, .077, .01), tube(-.022, .082, .016)][::-1], 'steel')
        rimz(M, tube(-.022, .082, .016), .012, 'gold')
        lame(M, [arc(-.2, .056, .008, 125, 7), arc(-.235, .062, .012, 125, 7, tip=.012)], 'plate2', 'gold', .008)
        for z in (-.12,):
            rimz(M, tube(z, .0685 - (.004 if z < -.12 else 0), .012), .007, 'plate2')
    else:
        b = 'leather' if look == 1 else 'steel'
        lame(M, [tube(-.02, .066), tube(-.12, .064, .008), tube(-.22, .053, .005)], b, b if look == 1 else 'plate2', .01)
        rimz(M, tube(-.02, .067), .012, 'plate2')
        for z in (-.09, -.16):
            rimz(M, tube(z, .066 - (.005 if z < -.12 else 0), .006), .012, 'plate2' if look == 1 else 'leather')
    return M


def fist(M, look):
    """주먹 쥔 쇠장갑과 막힌 팔꿈치 (그림 속 손가락이 안 보이는 쪽에서 드러남)"""
    m = 'leather' if look == 1 else 'steel'
    lame(M, [arc(-.23, .046, 0, 180, 9), arc(-.262, .056, .004, 180, 9), arc(-.305, .06, .006, 180, 9), arc(-.345, .046, .004, 180, 9), arc(-.362, .012, 0, 180, 9)], m)
    lame(M, [arc(.066, .012, 0, 180, 9), arc(.052, .044, 0, 180, 9), arc(.018, .064, .004, 180, 9), arc(-.05, .062, .004, 180, 9)], {1: 'cloth', 2: 'mail', 3: 'steel'}[look])


def rimz(M, r, h, m, out=.004):
    """둘레 띠 (높이 h)"""
    d = r * (1, 1, 0)
    d /= np.maximum(np.linalg.norm(d, axis=1), 1e-6)[:, None]
    a = r + d * out
    b = a - (0, 0, h)
    for j in range(len(r) - 1):
        ax = np.array([0, 0, r[j, 2]])
        M.quad(a[j], a[j + 1], b[j + 1], b[j], m, ref=ax)
        M.quad(a[j], a[j + 1], a[j + 1] - d[j + 1] * .014, a[j] - d[j] * .014, m, ref=ax - (0, 0, .03))
        M.quad(b[j], b[j + 1], b[j + 1] - d[j + 1] * .014, b[j] - d[j] * .014, m, ref=ax + (0, 0, .03))


def thigh(look):
    """허벅지 판: 골반(z=0) → 무릎(z=−.4), x = 앞"""
    M = Model()
    if look < 3:  # 천 바지: 장화·정강이 판 속으로 들어감
        lame(M, [arc(-.02, .1, 0, 180, 13), arc(-.1, .108, 0, 180, 13), arc(-.24, .1, .003, 180, 13), arc(-.36, .084, .004, 180, 13), arc(-.45, .07, 0, 180, 13)], 'cloth')
        return M
    A = [arc(-.06, .104, .004, 180, 11), arc(-.24, .102, .012, 180, 11), arc(-.36, .088, .014, 180, 11)]
    lame(M, A, 'steel', 'plate2')
    return M


def shin(look):
    """무릎 판 + 정강이 판: 무릎(z=0) → 발목(z=−.41), x = 앞"""
    M = Model()
    full = look == 3
    tube = lambda z, r, k=0., x=0.: arc(z, r, k, 180, 11, x=x)
    G = [tube(-.05, .08, .014), tube(-.13, .089, .022, -.008), tube(-.25, .075, .022, -.004), tube(-.385, .066, .014)]
    lame(M, G, 'leather' if look == 1 else 'steel')
    rimz(M, tube(-.375, .067, .014), .017, 'gold' if full else 'leather' if look == 1 else 'plate2')
    if look == 1:
        rimz(M, tube(-.05, .082, .014), .022, 'leather', .008)
        for z in (-.15, -.27):
            rimz(M, tube(z, .088 - (.013 if z < -.2 else 0), .022, -.006), .012, 'plate2')
        return M
    if full:  # 정강이 가운데 덧판
        for s in (1, -1):
            q = [np.array([.1, 0, -.075]), np.array([.114, 0, -.14]), np.array([.102, 0, -.25]), np.array([.087, 0, -.35])]
            w = [.012, .034, .026, .012]
            for i in range(3):
                b = lambda k: np.array([q[k][0] - .012, s * w[k], q[k][2]])
                M.quad(q[i], q[i + 1], b(i + 1), b(i), 'plate2', ref=(0, 0, q[i][2]))
    # 무릎: 각진 컵 + 옆 날개
    lame(M, [arc(.08, .08, .004, 118), arc(.037, .096, .02, 118), arc(-.01, .102, .036, 118), arc(-.058, .092, .022, 118, tip=.02)], 'steel', 'gold' if full else 'plate2', .01)
    if full:
        rimz(M, arc(.085, .08, .004, 118), .01, 'gold')
        for s in (1, -1):
            c = np.array([.02, s * .097, .01])
            for a, b in (((0, 0, .045), (-.05, s * .012, .02)), ((-.05, s * .012, .02), (-.05, s * .012, -.02)), ((-.05, s * .012, -.02), (0, 0, -.045)), ((0, 0, -.045), (.03, 0, 0)), ((.03, 0, 0), (0, 0, .045))):
                M.tri(c + (0, s * .014, 0), c + a, c + b, 'plate2', ref=(0, 0, 0))
        stud(M, (.137, 0, .012), (1, 0, .1), .014, 'gold')
    return M


def boot(look):
    """쇠 신발: 원점 = 발목, x = 발끝 쪽, z = 위"""
    M = Model()
    full = look == 3
    def sec(x, w, h, b=-.064):
        """발 단면 (왼 바닥 → 등 → 오른 바닥)"""
        return np.array([(x, -w, b), (x, -w * 1.02, b + h * .45), (x, -w * .55, b + h * .92), (x, 0, b + h), (x, w * .55, b + h * .92), (x, w * 1.02, b + h * .45), (x, w, b)])
    S = [sec(-.092, .036, .085), sec(-.066, .056, .125), sec(-.0, .062, .13), sec(.055, .063, .104), sec(.112, .064, .084), sec(.165, .054, .066), sec(.208, .026, .042)]
    for i in range(len(S) - 1):
        a, b = S[i], S[i + 1]
        if i >= 2:  # 겹친 판: 뒤쪽 가장자리가 조금 높음
            a = a + (a - (a[0, 0], 0, -.04)) * .05
        for j in range(6):
            M.quad(a[j], a[j + 1], b[j + 1], b[j], 'steel' if look > 1 else 'leather', ref=((a[0, 0] + b[0, 0]) / 2, 0, -.03))
        M.quad(a[0], a[6], b[6], b[0], 'sole' if i != 2 else 'dark', ref=(a[0, 0], 0, .1))
    for r, x in ((S[0], .1), (S[-1], -.1)):
        for j in range(1, 6):
            M.tri(r[0], r[j], r[j + 1], 'steel' if look > 1 else 'leather', ref=(r[0, 0] + x, 0, -.03))
    return M


def bone_frame(a, b, fwd):
    """a → b 로 뻗은 뼈의 좌표축: z = 거꾸로, x = 앞쪽"""
    d = b - a
    ln = np.linalg.norm(d)
    d = d / max(ln, 1e-6)
    o = fwd - (fwd @ d) * d
    if np.linalg.norm(o) < .15:
        o = np.array([0, 0, 1.]) - d[2] * d
    o /= np.linalg.norm(o)
    return np.stack([o, np.cross(-d, o), -d], 1), ln


def limb_world(look, q, L, dens):
    """팔·다리 보호대의 점: 앞팔 [오른, 왼], 다리 [오른, 왼]"""
    G_, T_, S_, B_ = limb_parts(look, dens)
    put = lambda D, F, O, k=1.: (D['X'] * (1, 1, k) @ F.T + O, D['N'] @ F.T, D['m'], D['a'] + D['g'])
    join = lambda o: [np.concatenate(z) for z in zip(*o)]
    R = np.array(q['R'])
    Gp = pelvis(R)
    arms, legs = [], []
    for i, sg in enumerate((-1, 1)):
        E, W, S = np.array(q['E'][i]), np.array(L['W'][i]), np.array(q['S'][i])
        out = R @ np.array([sg, 0, 0.]) * .8 - (S - E) / max(np.linalg.norm(S - E), 1e-6) * 0 + np.array([0, 0, .35])
        F, ln = bone_frame(E, W, out)
        arms.append(join([put(G_, F, E, max(ln, .1) / .27)]))
        H, K_, A, Ft = (np.array(L[k][i]) for k in 'HKAF')
        toe = Ft - A
        f = -Gp[:, 1] + toe / max(np.linalg.norm(toe), 1e-6) * .8
        F, ln = bone_frame(H, K_, f)
        o = [put(T_, F, H, ln / .4)]
        F, ln = bone_frame(K_, A, f)
        o.append(put(S_, F, K_, ln / .41))
        x = toe / max(np.linalg.norm(toe), 1e-6)
        z = (K_ - A) / max(np.linalg.norm(K_ - A), 1e-6)
        z = z - (z @ x) * x
        if np.linalg.norm(z) < .2:
            z = np.array([0, 0, 1.]) - x[2] * x
        z /= np.linalg.norm(z)
        o.append(put(B_, np.stack([x, np.cross(z, x), z], 1), A))
        legs.append(join(o))
    return arms, legs


_L = {}


def soft(D, k):
    """면과 면 사이 모서리의 닳은 빛을 줄임"""
    D['a'] = np.where(D['a'] > 0, D['a'] * k, D['a'])
    return D


def limb_parts(look, dens):
    if (look, dens) not in _L:
        _L[look, dens] = [soft(H.points(f(look), look, dens), k) for f, k in ((gauntlet, .5), (thigh, .25 if look < 3 else .5), (shin, .5), (boot, .3))]
    return _L[look, dens]


def frame(R, S, E, sg):
    """어깨 좌표축: z = 팔 반대쪽, x = 바깥 위쪽"""
    d = E - S
    ln = np.linalg.norm(d)
    d = d / ln
    lat = R @ np.array([sg, 0, 0.])
    o = lat * .8 + R @ np.array([0, 0, .75])
    if np.linalg.norm(o - (o @ d) * d) < .35:
        o = o + lat * .6
    o = o - (o @ d) * d
    o /= np.linalg.norm(o)
    f = np.cross(-d, o)
    return np.stack([o, f, -d], 1), ln


def pelvis(R):
    """골반 방향: 서 있으면 몸통보다 덜 숙임"""
    k = .6 if R[2, 2] > .5 else 0.
    z = R[:, 2] * (1 - k) + np.array([0, 0, 1.]) * k
    z /= np.linalg.norm(z)
    y = R[:, 1] - (R[:, 1] @ z) * z
    y /= np.linalg.norm(y)
    return np.stack([np.cross(y, z), y, z], 1)


_C = {}


def parts(look, dens):
    if (look, dens) not in _C:
        a = [soft(H.points(m, look, dens), k) for m, k in ((torso(look), .7), (shoulder(look), .75), (upper(look, .28), .55), (hips(look), .55))]
        _C[look, dens] = a
    return _C[look, dens]


def world(look, q, dens):
    """한 장면의 모든 점 (월드): 자리, 방향, 재질, 더할 밝기"""
    R, T = np.array(q['R']), np.array(q['P'])
    A, B, U, W = parts(look, dens)
    o = [(A['X'] @ R.T + T, A['N'] @ R.T, A['m'], A['a'] + A['g'])]
    G = pelvis(R)
    o.append((W['X'] @ G.T + T + R @ np.array([0, 0, -.475]), W['N'] @ G.T, W['m'], W['a'] + W['g']))
    for sg, S, E in zip((-1, 1), np.array(q['S']), np.array(q['E'])):
        F, ln = frame(R, S, E, sg)
        k = np.array([1, 1, ln / .28])
        o.append((B['X'] * (1.1 if look > 1 else 1.05) @ F.T + S, B['N'] @ F.T, B['m'], B['a'] + B['g']))
        o.append((U['X'] * k @ F.T + S, U['N'] @ F.T, U['m'], U['a'] + U['g']))
    return [np.concatenate(z) for z in zip(*o)]


def draw3d(D, look, C, o, sc, size, ss, lift=0., hole=None):
    """점(자리·방향·재질·밝기) → 그림 RGBA, 놓인 자리. hole = 이 점들이 앞이면 비워 둠 (머리·목)"""
    X, N, m, ad = D
    p, n = X @ C.T, N @ C.T
    v = .09 + lift + .62 * np.clip(n @ KEY, 0, 1) + .1 * np.clip(n[:, 1], 0, 1)
    h = KEY + (0, 0, 1)
    v = v + .3 * np.clip(n @ (h / np.linalg.norm(h)), 0, 1) ** 10 + ad
    Hh, Wd = size[1] * ss, size[0] * ss
    hq = np.zeros((0, 3)) if hole is None else hole @ C.T
    p = np.concatenate([p, hq])
    kind = np.concatenate([np.ones(len(n)), np.zeros(len(hq))])
    x, y = ((o[0] + sc * p[:, 0]) * ss).astype(int), ((o[1] - sc * p[:, 1]) * ss).astype(int)
    ok = (x >= 0) & (x < Wd) & (y >= 0) & (y < Hh)
    idx = np.where(ok, y * Wd + x, 0)
    zb = np.full(Hh * Wd, -9.)
    np.maximum.at(zb, idx[ok], p[ok, 2])
    # 앞에 있는 판이 뒤 판에 드리우는 그늘
    Z = zb.reshape(Hh, Wd)
    hit0 = Z > -8
    zf = np.where(hit0, Z, 0)
    r = max(1, int(round(sc * ss * .016)))
    occ = np.zeros((Hh, Wd))
    for dx, dy, w in ((-1, -1, 1.), (0, -1, 1.2), (1, -1, .8), (-1, 0, .7), (1, 0, .5), (-2, -2, .8), (0, -2, .9), (0, 1, .3)):
        q_ = np.roll(zf, (-dy * r, -dx * r), (0, 1)) * np.roll(hit0, (-dy * r, -dx * r), (0, 1))
        occ += w * np.clip((q_ - zf - .012) / .05, 0, 1) * hit0
    occ = np.clip(occ / 4.2, 0, 1)
    near = ok & (p[:, 2] > zb[idx] - .0035)
    k = near[:len(n)]
    v = v[k] - .34 * occ.ravel()[idx[:len(n)][k]]
    v = np.where(v > .5, .5 + .4 * np.tanh((v - .5) / .4), v)
    mk, col = m[k], np.zeros((k.sum(), 3))
    for i, nm in enumerate(MATS):
        w = mk == i
        if w.any() and nm == 'dark':
            col[w] = .01
        elif w.any() and nm == 'sole':  # 신발 바닥: 닳은 가죽
            col[w] = np.array([.2, .15, .115]) * (.45 + .9 * v[w][:, None])
        elif w.any():
            col[w] = P.ramp({'plate2': 'steel', 'mail': 'steel'}.get(nm, nm), look, v[w] + {'plate2': .05, 'mail': -.04}.get(nm, 0))
    col[n[k, 2] < 0] = (.012, .011, .012)
    hk = near[len(n):]
    ii = np.concatenate([idx[:len(n)][k], idx[len(n):][hk]])
    col = np.concatenate([np.clip(col, 0, 1), np.zeros((hk.sum(), 3))])
    kd = np.concatenate([np.ones(k.sum()), np.zeros(hk.sum())])
    cnt = np.bincount(ii, minlength=Hh * Wd)
    mean = lambda a: (np.bincount(ii, a, Hh * Wd) / np.maximum(cnt, 1)).reshape(Hh, Wd)
    buf, ink = np.stack([mean(col[:, j]) for j in range(3)], -1), mean(kd)
    cnt = cnt.reshape(Hh, Wd)
    hit, hole = (cnt > 0) & (ink > .5), (cnt > 0) & (ink <= .5)
    line = K.grow(hit, max(1, int(round(1.2 * ss)))) & (~hole | K.grow(hit, max(1, int(round(.35 * ss)))))
    # 판과 판 사이 깊이 차가 큰 곳에는 가는 검은 선
    e = np.zeros((Hh, Wd), bool)
    for dx, dy in ((1, 0), (0, 1), (-1, 0), (0, -1)):
        e |= hit & np.roll(hit, (dy, dx), (0, 1)) & (np.roll(zf, (dy, dx), (0, 1)) - zf > .03)
    e = K.grow(e, max(1, ss // 2)) & hit
    rgb = np.where(hit[..., None], buf * np.where(e, .3, 1)[..., None], .012)
    down = lambda a: a.reshape((size[1], ss, size[0], ss) + a.shape[2:]).mean((1, 3))
    a4 = down(line.astype(np.float32))
    pm = down(rgb * line[..., None])
    return np.concatenate([pm / np.maximum(a4, 1e-4)[..., None], a4[..., None]], -1).astype(np.float32), down(hit.astype(np.float32)) > .5


HP = json.load(open(os.path.join(HERE, 'head_poses.json')))['paladin']
_p = lambda n: json.load(open(os.path.join(HERE, n))) if os.path.exists(os.path.join(HERE, n)) else {}
CP, LP = _p('chest_poses.json'), _p('limb_poses.json')


def parts_of(m, k):
    """부위 지도 → 몸통·팔·다리 자리"""
    return [(m[..., j] * (m[..., 3] > .3) > .5) & k for j in range(3)]


def scene(f, pad, win=(0, 0)):
    a, d, i = f.split('_')
    port = d == 'p'
    sc, o, tilt, s, yaw = (164., (200 + pad, 432 + pad), 78, 2, -45) if port else (82., (160 + pad, 248 + pad), 60, 1, 90 if d == 'b' else 0)
    o = o[0] - win[1], o[1] - win[0]
    return a, port, sc, o, K.cam(tilt, yaw), s, yaw, HP[f'p:{a}_{i}' if port else f'{a}_{i}']


def over(res, im, A=1.):
    """im 을 res 위에 얹기 (A = 보이는 정도)"""
    a = im[..., 3:] * (A if np.isscalar(A) else A[..., None])
    out = res[..., 3:] * (1 - a) + a
    res[..., :3] = np.where(out > .003, (res[..., :3] * res[..., 3:] * (1 - a) + im[..., :3] * a) / np.maximum(out, 1e-3), 0)
    res[..., 3:] = out


def cast(res, m, s, k=.5):
    """m 이 아래에 드리우는 그늘"""
    q = m.astype(np.float32)
    sh = np.clip(np.roll(P.blur(q, 2 * s), 2 * s, 0) * 1.2, 0, 1) * (1 - q)
    res[..., :3] *= (1 - k * sh)[..., None]


def wear(f, look, B0, M0, pad, gear=None, win=(0, 0)):
    """맨몸 그림(B0, 부위 M0)에 갑옷 한 벌을 입힘. gear(res, 다리, 허리갑옷 자리, 팔, 목) = 허리 아래 앞천·허벅지 판
    → 그림, 부위(몸통, 팔, 다리)"""
    a, port, sc, o, C, s, yaw, hd = scene(f, pad, win)
    h, w = B0.shape[:2]
    ss, lift, dens = (3, 0., 1.5e6) if port else (4, .05, 8e5)
    q, L = CP[f], LP[f]
    pic = lambda D, hole=None: draw3d(D, look, C, o, sc, (w, h), ss, lift, hole)
    HR, HT = np.array(hd['R']), np.array(hd['P'])
    body, on_ = pic(world(look, q, dens), H.head_proxy(True) @ HR.T + HT)
    arms, legs = limb_world(look, q, L, dens)
    al0 = B0[..., 3] > .5
    pt, pa, pl = parts_of(M0, al0)
    lum = B0[..., :3].max(-1)
    c = C @ (HR @ np.array([0, 0, -.05]) + HT)
    Y, X = np.mgrid[0:h, 0:w]
    near = np.hypot(X - o[0] - sc * c[0], Y - o[1] + sc * c[1]) < .19 * sc
    head = al0 & ~(pt | pa | pl) & near & (lum > .05)
    res = np.zeros_like(B0)
    # 맨몸 자리는 짙은 속옷, 손은 쇠장갑
    k = al0 & ~head
    v = np.clip(lum * .9, 0, 1)
    res[k, :3], res[k, 3] = np.stack([v * .17 + .014, v * .16 + .013, v * .18 + .017], -1)[k], 1
    res[head] = B0[head]
    e = K.grow(al0, s) & ~al0
    # 다리
    LX = [np.concatenate(z) for z in zip(*legs)]
    lim, lon = pic(LX)
    at = lambda V: (o[0] + sc * (C @ V)[0], o[1] - sc * (C @ V)[1])
    over(res, lim)
    gone = None
    if gear is not None:
        gone = gear(res, pl | lon, on_, pa & False, neck_at(f, pad, win))
    cast(res, on_, s, .45)
    ha = K.grow(head, s) & near & ~K.grow(on_, 1)
    over(res, body, 1 - ha.astype(np.float32))
    # 앞팔: 맨몸 그림에서 팔이 보이는 자리에만 앞으로
    hand = np.zeros_like(B0)
    g = np.clip(lum * 1.05 + .05, 0, .85)
    fst = np.zeros((h, w), bool)
    for W in L['W']:
        fx, fy = at(np.array(W))
        fst |= np.hypot(X - fx, Y - fy) < .105 * sc
    paw = pa & fst
    aim, aon = pic([np.concatenate(z) for z in zip(*arms)])
    over(hand, aim, K.grow(pa, int(round(4.5 * s))).astype(np.float32))
    # 손가락은 맨몸 그림에서 (장갑 통판보다 바깥쪽 = 주먹)
    cuff = np.zeros((h, w), bool)
    for E_, W in zip(q['E'], L['W']):
        (ex, ey), (fx, fy) = at(np.array(E_)), at(np.array(W))
        n = max(np.hypot(fx - ex, fy - ey), 1e-3)
        d = ((X - ex) * (fx - ex) + (Y - ey) * (fy - ey)) / n
        cuff |= (np.hypot(X - fx, Y - fy) < .11 * sc) & (d > n - .035 * sc) if n > .1 * sc else False
    paw &= cuff
    hand[paw, :3], hand[paw, 3] = (P.ramp('steel', look, g * .9) if look > 1 else P.ramp('leather', look, g))[paw], 1
    hand[K.grow(paw, s) & ~pa & ~(hand[..., 3] > .5)] = (.012, .012, .012, 1)
    seen = hand[..., 3] > .5
    seen &= ~(head & ~pa)
    cast(res, seen, s, .4)
    over(res, hand, seen.astype(np.float32))
    # 갑옷 밖으로 비치는 맨몸 자리는 지우고, 판 사이 틈만 짙은 속옷으로 남김
    cov = (lim[..., 3] > .5) | (body[..., 3] > .5) | seen | K.grow(head, s)
    if gone is not None:
        cov |= K.grow(gone, s)
    cov |= ~K.grow(~K.grow(cov, 4 * s), 4 * s)
    res[~cov] = 0
    t = on_ | (gone if gone is not None else False)
    fore = (paw | aon) & seen
    t = (t | pt) & ~fore & ~head & (res[..., 3] > .5)
    leg = (pl | lon) & ~fore & ~t & ~head
    return res, (t, fore, leg)


def neck_at(f, pad, win=(0, 0)):
    a, port, sc, o, C, s, yaw, h = scene(f, pad, win)
    n = C @ (np.array(h['R']) @ np.array([0, .01, -.19]) + np.array(h['P']))
    return np.array([o[0] + sc * n[0], o[1] - sc * n[1]])
