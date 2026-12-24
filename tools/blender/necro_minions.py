# 강령술사 소환수 셋: 해골 전사 · 해골 마법사 · 뼈 골렘 (유저: 골렘 얼굴이 너무 귀엽다, 나머지 둘도 다시).
# 스킬 아이콘(public/art/skills)의 모습에 맞춤. 저마다 서 있는 자세 + 공격 자세(atk=True). bestiary.py 가 불러서 찍는다.
import math
import random

import bpy
from mathutils import Matrix, Vector

import creatures as C
import style

V = Vector


def mesh(name, verts, faces, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.data.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return o


def bone(B, a, b, r, end=1.5):
    """양 끝이 뭉툭한 긴 뼈 (가운데가 잘록)"""
    a, b = V(a), V(b)
    m = (a + b) / 2
    C.limb(a, m, r, r * 0.72, B, sub=0, verts=9)
    C.limb(m, b, r * 0.72, r * 0.95, B, sub=0, verts=9)
    d = (b - a).normalized()
    side = d.cross(V((0.3, 0.2, 1))).normalized()
    for p in (a, b):
        for k in (1, -1):
            C.ball(p + side * r * 0.62 * k, r * end * 0.72, B, sub=1)


def skull(m, B, p, r, look=(1, 0, 0), jaw=0.55, horn=0.0, lit=True, tilt=0.0, fangs=1.0):
    """무서운 두개골: 길고 좁은 머리통, 치켜 올라간 눈구멍, 튀어나온 눈썹뼈, 벌어진 턱과 송곳니.
    jaw = 턱 벌린 정도 (0 = 턱 없음), horn = 뿔 크기, tilt = 고개 기울임"""
    p, f = V(p), V(look).normalized()
    sd = V((0, 0, 1)).cross(f).normalized()
    up = f.cross(sd)
    if tilt:
        R = Matrix.Rotation(tilt, 3, f)
        sd, up = R @ sd, R @ up

    def W(x, y, z):
        return p + (f * x + sd * y + up * z) * r

    NU, NV = 56, 40
    verts, dark = [], []
    for j in range(NV + 1):
        th = j / NV * math.pi
        for i in range(NU):
            ph = i / NU * math.pi * 2
            x, y, z = math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)
            ay = abs(y)
            X, Y, Z = x * (1.02 if x > 0 else 1.32), y * 0.84, z * 0.92
            # 이마: 짐승처럼 뒤로 눕고 낮게, 정수리엔 능선
            if z > 0.2:
                q = (z - 0.2) / 0.8
                Z -= 0.2 * q
                if x > 0:
                    X -= 0.34 * q * x
                Z += 0.07 * q * max(0, 1 - ay / 0.16)
            # 관자놀이를 조이고 얼굴 아래로 갈수록 좁게
            if x > 0:
                Y *= 1 - 0.16 * x * max(0, 1 - abs(z - 0.1) * 2.2)
            if z < -0.1:
                Y *= 1 - 0.42 * min(1, (-z - 0.1) * 1.3)
            # 위턱: 앞·아래로 길게
            if x > 0.1 and z < 0.0:
                q = min(1, -z * 1.5) * min(1, (x - 0.1) * 1.6)
                X += 0.3 * q
                Z -= 0.34 * q
            # 광대뼈
            q = max(0, 1 - math.dist((x, ay, z), (0.62, 0.66, -0.26)) / 0.32)
            X += 0.16 * q
            Y += 0.2 * q * (1 if y > 0 else -1)
            # 눈썹뼈: 가운데가 낮고 바깥이 치켜 올라감 (성난 얼굴)
            bz = 0.13 + 0.42 * ay
            q = max(0, 1 - abs(z - bz) / 0.15) * max(0, min(1, (x - 0.35) * 3)) * (1 if ay > 0.08 else 0.6)
            X += 0.3 * q
            Z += 0.04 * q
            hole = False
            # 눈구멍: 바깥이 올라간 큰 세모꼴
            if x > 0.15:
                dy = ay - 0.36
                dz = z - (-0.07 + 0.5 * dy)
                d = (dy / 0.3) ** 2 + (dz / (0.25 if dz < 0 else 0.16)) ** 2
                if d < 1:
                    s = (1 - d) ** 0.5
                    X -= 0.62 * s
                    Y *= 1 - 0.1 * s
                    hole = d < 0.94
                # 코: 뒤집힌 하트
                nz = z + 0.42
                if ay < 0.13 - max(0, nz) * 0.62 and -0.13 < nz < 0.2:
                    X -= 0.2
                    hole = True
            verts.append(W(X, Y, Z))
            dark.append(hole)
    faces = []
    for j in range(NV):
        for i in range(NU):
            a, b = j * NU + i, j * NU + (i + 1) % NU
            faces.append((a, a + NU, b + NU, b))
    o = mesh('skull', verts, faces, B)
    o.data.materials.append(m.dark)
    for poly in o.data.polygons:
        if sum(dark[v] for v in poly.vertices) >= 3:
            poly.material_index = 1
    if lit:
        for k in (1, -1):
            # 눈구멍 깊은 곳에서 타는 혼불 (작고 날카롭게)
            e = C.eye(W(0.56, 0.33 * k, -0.08), r * 0.135, m.eye_c)
            e.scale = (1, 1.25, 0.8)
    # 윗니: 앞니는 짧고 송곳니는 길게
    for t in range(-4, 5):
        a = t / 4 * 0.95
        ln = (0.42 if abs(t) == 2 else 0.2 + 0.04 * (t % 2)) * fangs
        b = W(0.62 + 0.5 * math.cos(a), 0.44 * math.sin(a), -0.98)
        C.limb(b + up * r * 0.1, b - up * r * ln + f * r * 0.03, r * (0.085 if abs(t) == 2 else 0.066), r * 0.008, B, sub=0, verts=6)
    if jaw:
        # 아래턱: 귀밑에서 내려와 앞으로 모이는 뼈, 벌어진 입 속은 어둡게
        dz = -1.1 - jaw * 0.62
        fx = 0.92 - jaw * 0.28
        C.ball(W(0.5, 0, -0.98 - jaw * 0.3), r * 0.4, m.dark, scale=(1.05, 0.95, 0.55 + jaw * 0.6), sub=1)
        for k in (1, -1):
            C.chain([W(-0.02, 0.62 * k, -0.42), W(0.12, 0.56 * k, -0.86 - jaw * 0.3), W(fx, 0.24 * k, dz), W(fx + 0.13, 0, dz)], [r * 0.13, r * 0.16, r * 0.16, r * 0.17], B, joints=True)
        for t in range(-3, 4):
            a = t / 3 * 0.8
            b = W(fx - 0.33 + 0.46 * math.cos(a), 0.36 * math.sin(a), dz + 0.1)
            C.limb(b, b + up * r * (0.36 if abs(t) == 2 else 0.2) * fangs, r * 0.066, r * 0.008, B, sub=0, verts=6)
    if horn:
        for k in (1, -1):
            b0 = W(-0.05, 0.62 * k, 0.5)
            pts = [b0, b0 + (sd * 0.66 * k + up * 0.12 - f * 0.05) * r * horn, b0 + (sd * 1.08 * k + up * 0.6 + f * 0.25) * r * horn, b0 + (sd * 0.92 * k + up * 1.3 + f * 0.75) * r * horn]
            H = style.material('horn', (0.13, 0.095, 0.07), noise_scale=12, noise_mix=0.6, dark=0.4, bump=0.6)
            C.chain(pts, [r * 0.29, r * 0.24, r * 0.15, r * 0.012], H, joints=False)
            C.ball(pts[1], r * 0.235, H, sub=1)
            C.ball(pts[2], r * 0.145, H, sub=1)
    return W


def ribs(B, c, h, w, d, n=5, r=0.022, lean=0.0, gap=0.0):
    """등뼈에서 앞으로 휘어 감싸는 갈비뼈 (c = 가슴 아래쪽 가운데)"""
    c = V(c)
    for k in range(n):
        t = k / (n - 1)
        z = c.z + h * t
        ww = w * (0.72 + 0.5 * math.sin((t * 0.75 + 0.25) * math.pi))
        x0 = c.x + lean * t
        for sy in (1, -1):
            pts = []
            for i in range(8):
                a = i / 7 * (2.75 - gap)
                pts.append(V((x0 - d * 0.55 + (1 - math.cos(a)) * d * 0.62, c.y + math.sin(a) * ww * sy, z + math.sin(a) * 0.02 - i * 0.011)))
            for i in range(7):
                C.limb(pts[i], pts[i + 1], r * (1.05 - i * 0.05), r * (1.0 - i * 0.05), B, sub=0, verts=7)
        C.ball((x0 - d * 0.55, c.y, z), r * 1.9, B, scale=(1, 1.15, 0.8), sub=1)


def rags(rings, mat, folds=7, depth=0.09, jag=0.12, seed=1, n=56, arc=None, thick=0.012, twist=0.0):
    """늘어진 해진 천: rings = [(높이, 앞뒤 반지름, 옆 반지름, 앞뒤 중심)] 위 → 아래. 끝단은 찢어져 뾰족뾰족.
    arc = (시작, 끝) 각도만 두르기 (라디안, 0 = 앞)"""
    rnd = random.Random(seed)
    tears = [rnd.random() for _ in range(n + 1)]
    ph = rnd.random() * 6
    closed = arc is None
    a0, a1 = arc or (0, math.pi * 2)
    cols = n if closed else n + 1
    # 고리 사이를 촘촘히
    R = []
    for i in range(len(rings) - 1):
        for s in range(4):
            f = s / 4
            R.append(tuple(rings[i][k] * (1 - f) + rings[i + 1][k] * f for k in range(4)))
    R.append(rings[-1])
    verts = []
    for j, (z, rx, ry, cx) in enumerate(R):
        t = j / (len(R) - 1)
        for i in range(cols):
            a = a0 + (a1 - a0) * i / n + twist * t
            q = 1 + depth * t * (math.sin(a * folds + ph) + 0.5 * math.sin(a * folds * 2.3 + 1 + ph * 2))
            tear = (0.35 + 0.65 * (tears[i % n] if i % 3 else 1.0)) * (1 if i % 6 < 3 else 0.35)
            zz = z - (jag * tear if j == len(R) - 1 else 0)
            verts.append((cx + math.cos(a) * rx * q, math.sin(a) * ry * q, zz))
    faces = []
    for j in range(len(R) - 1):
        for i in range(n):
            b = (i + 1) % cols if closed else i + 1
            faces.append((j * cols + i, (j + 1) * cols + i, (j + 1) * cols + b, j * cols + b))
    o = mesh('rags', verts, faces, mat)
    s = o.modifiers.new('Sol', 'SOLIDIFY')
    s.thickness = thick
    return o


def hand(B, w, d, spread=0.5, size=1.0, curl=0.35):
    """뼈 손: 손목 w 에서 d 쪽으로 펼친 손가락"""
    w, d = V(w), V(d).normalized()
    side = d.cross(V((0, 0, 1)))
    side = side.normalized() if side.length > 0.1 else V((0, 1, 0))
    nrm = side.cross(d)
    C.ball(w + d * 0.03 * size, 0.04 * size, B, scale=(1, 1, 0.8))
    for i in range(4):
        s = (i - 1.5) / 1.5
        a = w + d * 0.05 * size + side * s * 0.032 * size
        b = a + (d + side * s * spread).normalized() * 0.075 * size
        c = b + (d + side * s * spread * 0.7 - nrm * curl).normalized() * 0.07 * size
        C.chain([a, b, c], [0.016 * size, 0.014 * size, 0.004], B)
    t = w + side * -0.045 * size
    C.chain([t, t + (d * 0.6 - side) .normalized() * 0.06 * size, t + (d * 1.1 - side * 0.8).normalized() * 0.11 * size], [0.016 * size, 0.013 * size, 0.004], B)


def rusty(name='rust', tint=(0.3, 0.25, 0.21)):
    return style.material(name, tint, noise_scale=14, noise_mix=0.75, dark=0.35, bump=0.7, rough=0.5)


def jag_sword(M, grip, hilt, d, side, L=0.72):
    """이 빠진 녹슨 큰 칼"""
    g, d, s = V(hilt), V(d).normalized(), V(side).normalized()
    s = (s - d * s.dot(d)).normalized()
    n = d.cross(s)
    out = [(0.0, 0.05), (0.18, 0.062), (0.21, 0.046), (0.27, 0.066), (0.5, 0.074), (0.54, 0.05), (0.6, 0.076), (0.82, 0.07), (1.0, 0.0)]
    inn = [(0.0, -0.045), (0.34, -0.052), (0.38, -0.034), (0.43, -0.055), (0.7, -0.056), (0.86, -0.036)]
    ring = [(t, w) for t, w in out] + [(t, w) for t, w in reversed(inn)]
    vs = []
    for z in (0.012, -0.012):
        vs += [g + d * (0.06 + t * L) + s * w * 1.15 + n * z for t, w in ring]
    k = len(ring)
    faces = [tuple(range(k)), tuple(reversed(range(k, 2 * k)))] + [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)]
    mesh('sword', vs, faces, M, smooth=False)
    C.limb(g - s * 0.12 + d * 0.05, g + s * 0.12 + d * 0.05, 0.022, 0.022, M, sub=0, verts=6)
    C.limb(g - d * 0.15, g + d * 0.05, 0.019, 0.019, grip, sub=0, verts=7)
    C.ball(g - d * 0.17, 0.032, M, sub=1)


def warrior(m, o):
    """해골 전사: 앞으로 굽은 뼈 몸, 해진 두건 천과 허리 천, 녹슨 이 빠진 칼과 부서진 방패"""
    B = m.bone
    atk = o.get('atk')
    cloth = m.cloth
    rust = rusty()
    fw = 0.1 if atk else 0.0
    # 골반·등뼈 (앞으로 굽음)
    C.ball((0, 0, 0.66), 0.085, B, scale=(0.75, 1.45, 0.75))
    for k in (1, -1):
        C.ball((0.01, 0.09 * k, 0.69), 0.07, B, scale=(0.5, 1, 1.1))
    sp = [V((-0.02, 0, 0.72)), V((-0.05, 0, 0.82)), V((-0.05 + fw * 0.3, 0, 0.92)), V((fw * 0.6, 0, 1.18)), V((0.07 + fw, 0, 1.32)), V((0.13 + fw * 1.2, 0, 1.4))]
    for i in range(5):
        for s in range(3):
            q = sp[i].lerp(sp[i + 1], s / 3)
            C.ball(q, 0.04, B, scale=(1, 1.2, 0.62), sub=1)
    ribs(B, (0.05 + fw * 0.5, 0, 0.94), 0.3, 0.165, 0.25, n=5, r=0.021, lean=0.07 + fw * 0.4, gap=0.25)
    C.ball((0.05 + fw * 0.6, 0, 1.06), 0.075, m.glow(s=2.2), scale=(0.8, 0.9, 1.2), sub=1)
    # 머리: 앞으로 내민 채 입을 벌림
    skull(m, B, (0.2 + fw * 1.4, 0, 1.52), 0.142, (1, -0.08, 0.24), jaw=0.85 if atk else 0.6, tilt=0.1)
    # 다리: 한 발 앞으로
    step = 0.2 if atk else 0.1
    for sy, x in ((1, step), (-1, -step)):
        hp, kn, an = V((0, 0.1 * sy, 0.63)), V((0.1 + x * 0.9, 0.14 * sy, 0.36)), V((x * 1.2 - 0.03, 0.15 * sy, 0.07))
        bone(B, hp, kn, 0.034)
        bone(B, kn + V((0, 0.012 * sy, 0)), an, 0.029)
        C.ball(kn + V((0.025, 0, 0)), 0.042, B)
        for i in range(3):
            C.limb(an + V((0, (i - 1) * 0.03, -0.02)), an + V((0.15, (i - 1) * 0.05, -0.055)), 0.022, 0.008, B, sub=0, verts=6)
    # 팔: 오른손 칼, 왼손 방패
    ch = V((0.04 + fw, 0, 1.28))
    for sy in (1, -1):
        sh = ch + V((0, 0.2 * sy, 0.02))
        C.limb(ch + V((0.06, 0.02 * sy, 0.02)), sh, 0.02, 0.024, B, sub=0, verts=7)
        C.ball(sh, 0.05, B)
    R, L = ch + V((0, -0.2, 0.02)), ch + V((0, 0.2, 0.02))
    if atk:
        el, wr = R + V((0.17, -0.1, -0.1)), R + V((0.42, -0.02, -0.12))
        d, s = V((0.85, 0.42, -0.5)), V((0.3, 0, -1))
    else:
        el, wr = R + V((-0.06, -0.15, -0.2)), R + V((0.12, -0.25, -0.12))
        d, s = V((0.12, -0.22, 1)), V((1, 0, 0))
    bone(B, R, el, 0.028)
    bone(B, el, wr, 0.025)
    C.ball(wr, 0.046, B)
    for i in range(3):
        C.ball(wr + V(d).normalized() * (i - 1) * 0.033 + V((0.035, 0, 0)), 0.021, B, sub=1)
    jag_sword(rust, m.wood, wr, d, s, 0.74)
    el, wr = L + V((0.02, 0.13, -0.21)), L + V((0.22, 0.13, -0.2) if not atk else (0.1, 0.24, -0.26))
    bone(B, L, el, 0.028)
    bone(B, el, wr, 0.025)
    hand(B, wr, (1, 0.1, 0.05), size=0.9)
    # 부서진 둥근 나무 방패 (팔에 참)
    c = wr + V((0.03, 0.045, -0.03))
    n = V((0.62, 0.78, 0.05)).normalized()
    u = n.cross(V((0, 0, 1))).normalized()
    w = u.cross(n)
    rnd = random.Random(5)
    for i in range(6):
        x = (i - 2.5) * 0.066
        hh = math.sqrt(max(0.004, 0.2 ** 2 - x * x))
        top, bot = hh * rnd.uniform(0.75, 1.05) * (0.45 if i == 4 else 1), hh * rnd.uniform(0.8, 1.05)
        vs = [c + u * (x + a * 0.03) + w * b + n * t for t in (0.012, -0.012) for a, b in ((-1, -bot), (1, -bot + 0.02), (1, top), (-1, top - 0.025))]
        mesh('plank', vs, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], m.wood, smooth=False)
    C.ball(c + n * 0.02, 0.055, rust, sub=1)
    for i in range(11):
        a0, a1 = i / 14 * 6.283 + 1.9, (i + 1) / 14 * 6.283 + 1.9
        C.limb(c + (u * math.cos(a0) + w * math.sin(a0)) * 0.2, c + (u * math.cos(a1) + w * math.sin(a1)) * 0.2, 0.017, 0.017, rust, sub=0, verts=6)
    # 해진 천: 어깨에 걸친 두건 조각 + 허리 천
    rags([(1.4, 0.1, 0.12, 0.08 + fw), (1.33, 0.17, 0.23, 0.05 + fw), (1.2, 0.2, 0.27, 0.02 + fw)], cloth, folds=6, depth=0.12, jag=0.16, seed=3, arc=(0.9, 5.4))
    rags([(0.76, 0.1, 0.13, 0), (0.68, 0.12, 0.16, 0), (0.44, 0.15, 0.19, 0.01)], cloth, folds=8, depth=0.16, jag=0.2, seed=8, thick=0.01)
    C.limb((0, -0.13, 0.745), (0, 0.13, 0.745), 0.02, 0.02, m.wood, sub=0, verts=6)


def mage(m, o):
    """해골 마법사: 해진 두건 옷을 뒤집어쓴 해골, 치켜든 손 위에 푸른 혼불, 다른 손엔 뼈 지팡이"""
    B = m.bone
    atk = o.get('atk')
    cloth = m.cloth
    dark2 = style.material('cloth2', tuple(c * 0.55 for c in m.p['cloth']), noise_scale=7, noise_mix=0.5, dark=0.5, bump=0.4)
    ice = C.emission('soul', (0.25, 0.62, 1.0), 2.6)
    core = C.emission('soulcore', (0.8, 0.95, 1.0), 2.2)
    fx = 0.1 if atk else 0.0
    # 옷: 어깨에서 바닥까지, 끝단이 찢어짐
    rags([(1.26, 0.1, 0.16, 0.04 + fx), (1.12, 0.155, 0.215, 0.03 + fx * 0.8), (0.84, 0.15, 0.18, 0.0 + fx * 0.4), (0.5, 0.21, 0.24, -0.01), (0.2, 0.29, 0.31, -0.04)], cloth, folds=9, depth=0.13, jag=0.2, seed=11, thick=0.014)
    rags([(0.9, 0.11, 0.14, 0), (0.12, 0.2, 0.22, -0.03)], dark2, folds=7, depth=0.12, jag=0.1, seed=4)
    # 앞이 벌어진 틈으로 갈비뼈
    ribs(B, (0.075 + fx * 0.8, 0, 0.92), 0.22, 0.1, 0.24, n=4, r=0.018, lean=0.02)
    for i in range(4):
        C.ball((0.17 + fx * 0.7, 0, 0.68 + i * 0.055), 0.026, B, scale=(1, 1.3, 0.7), sub=1)
    # 허리 끈과 매달린 작은 해골
    C.limb((0.02, -0.17, 0.8), (0.17 + fx * 0.4, 0, 0.79), 0.018, 0.018, m.wood, sub=0, verts=6)
    C.limb((0.17 + fx * 0.4, 0, 0.79), (0.02, 0.17, 0.8), 0.018, 0.018, m.wood, sub=0, verts=6)
    skull(m, B, (0.2 + fx * 0.3, -0.09, 0.68), 0.05, (1, -0.3, 0), jaw=0, lit=False)
    # 머리와 두건
    hd = V((0.13 + fx * 1.3, 0, 1.44))
    look = V((1, -0.05, 0.16))
    skull(m, B, hd, 0.118, look, jaw=0.7 if atk else 0.35)
    NU, NV = 40, 26
    vs, keep = [], []
    for j in range(NV + 1):
        th = j / NV * math.pi
        for i in range(NU):
            ph = i / NU * math.pi * 2
            x, y, z = math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)
            X, Y, Z = x * (0.2 if x < 0 else 0.205), y * 0.18, z * 0.215
            if z > 0.35:  # 뾰족하게 뒤로 넘어간 꼭대기
                q = (z - 0.35) / 0.65
                X -= 0.1 * q * q
                Z += 0.07 * q * q
            if z < -0.3:  # 어깨로 흘러내림
                q = (-z - 0.3) / 0.7
                X, Y = X * (1 + 0.55 * q) , Y * (1 + 0.95 * q)
            fold = 1 + 0.05 * math.sin(ph * 9 + z * 3) * (1 if z < 0.2 else 0.3)
            vs.append(hd + V((X * fold - 0.02, Y * fold, Z - 0.005)))
            # 앞쪽 얼굴 구멍 (위는 이마를 살짝 덮음)
            keep.append(not (x > 0.3 and abs(y) < 0.66 and -0.95 < z < 0.5 - abs(y) * 0.25))
    fs = []
    for j in range(NV):
        for i in range(NU):
            a, b = j * NU + i, j * NU + (i + 1) % NU
            q = (a, a + NU, b + NU, b)
            if all(keep[v] for v in q):
                fs.append(q)
    h = mesh('hood', vs, fs, cloth)
    s = h.modifiers.new('Sol', 'SOLIDIFY')
    s.thickness = 0.022
    s.offset = 1
    # 팔: 넓은 소매 + 뼈 손
    ch = V((0.04 + fx, 0, 1.2))

    def sleeve(a, b, r0, r1):
        """소매: a 어깨 → b 손목, 끝이 넓고 해짐"""
        a, b = V(a), V(b)
        d = (b - a).normalized()
        s1 = d.cross(V((0, 0, 1))).normalized()
        s2 = s1.cross(d)
        n, k = 22, 7
        rnd = random.Random(int(abs(b.y) * 100))
        vs = []
        for j in range(k):
            t = j / (k - 1)
            for i in range(n):
                an = i / n * math.pi * 2
                rr = r0 + (r1 - r0) * t ** 1.6
                rr *= 1 + 0.1 * t * math.sin(an * 5)
                hang = max(0, -math.sin(an)) * 0.1 * t ** 2  # 아래로 늘어짐
                e = (rnd.random() * 0.07 if j == k - 1 else 0)
                vs.append(a + (b - a) * t + d * e + (s1 * math.cos(an) + s2 * math.sin(an)) * rr - V((0, 0, hang)))
        fs = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(k - 1) for i in range(n)]
        q = mesh('sleeve', vs, fs, cloth).modifiers.new('Sol', 'SOLIDIFY')
        q.thickness = 0.012

    # 왼손: 혼불을 치켜듦 (공격 = 앞으로 내밂)
    L = ch + V((0, 0.17, 0))
    el = L + (V((0.14, 0.12, -0.12)) if not atk else V((0.2, 0.07, 0.0)))
    wr = L + (V((0.24, 0.17, 0.17)) if not atk else V((0.44, 0.02, 0.1)))
    sleeve(L, L.lerp(el, 1.05), 0.075, 0.085)
    sleeve(el - (wr - el) * 0.12, el.lerp(wr, 0.72), 0.07, 0.105)
    bone(B, el, wr, 0.024)
    up = V((0.35, 0.05, 1)) if not atk else V((1, -0.05, 0.35))
    hand(B, wr, up, spread=0.95, size=1.05, curl=-0.25 if not atk else 0.1)
    orb = wr + up.normalized() * 0.21
    C.ball(orb, 0.062 if not atk else 0.085, core, sub=2)
    rnd = random.Random(2)
    for i in range(9):  # 소용돌이치는 불꼬리
        a = i / 9 * math.pi * 2
        r0 = 0.085 if not atk else 0.115
        pts = [orb + V((math.cos(a + s * 0.75) * (r0 + s * 0.012), math.sin(a + s * 0.75) * (r0 + s * 0.012), (i % 3 - 1) * 0.04 + s * (0.055 if i % 2 else 0.03))) for s in range(4)]
        C.chain(pts, [0.022, 0.017, 0.011, 0.002], ice, joints=False)
    # 오른손: 뼈 지팡이 (꼭대기에 뿔 달린 해골)
    R = ch + V((0, -0.17, 0))
    el, wr = R + V((0.05, -0.13, -0.16)), R + V((0.2, -0.2, -0.13))
    sleeve(R, R.lerp(el, 1.05), 0.075, 0.09)
    sleeve(el - (wr - el) * 0.12, el.lerp(wr, 0.75), 0.075, 0.1)
    bone(B, el, wr, 0.024)
    C.ball(wr, 0.045, B)
    sd = V((0.06, -0.05, 1)).normalized()
    a, b = wr - sd * 1.02, wr + sd * 0.42
    for i in range(6):
        p0, p1 = a.lerp(b, i / 6), a.lerp(b, (i + 1) / 6)
        C.limb(p0, p1, 0.022, 0.02, m.wood, sub=0, verts=7)
        C.ball(p1, 0.027, m.wood, sub=1)
    skull(m, B, b + sd * 0.08, 0.08, (1, -0.1, 0.05), jaw=0, horn=1.0)


def golem(m, o):
    """뼈 골렘: 갈비뼈 통에 초록 혼불, 거대한 뼈 주먹, 등에 솟은 뼈창, 앞으로 내민 뿔 난 큰 두개골"""
    B = m.bone
    atk = o.get('atk')
    rnd = random.Random(4)
    G = m.glow(s=3.0)
    # 골반·등뼈
    C.ball((-0.02, 0, 0.62), 0.17, B, scale=(0.8, 1.35, 0.7))
    for k in range(6):
        t = k / 5
        C.ball((-0.1 - math.sin(t * 2.4) * 0.12, 0, 0.7 + t * 0.62), 0.085, B, scale=(1, 1.15, 0.72))
    # 가슴 속 혼불 + 갈비뼈
    C.ball((0.06, 0, 1.0), 0.15, G, scale=(0.9, 1.0, 1.1), sub=1)
    for k in range(5):
        z = 0.76 + k * 0.135
        w = 0.27 + math.sin((k + 0.8) / 5.2 * math.pi) * 0.13
        for sy in (1, -1):
            pts = []
            for i in range(7):
                a = i / 6 * 2.55
                pts.append(V((-0.2 + (1 - math.cos(a)) * 0.24, math.sin(a) * w * sy, z + math.sin(a) * 0.05 - i * 0.012)))
            for i in range(6):
                C.limb(pts[i], pts[i + 1], 0.036 - i * 0.002, 0.034 - i * 0.002, B, sub=0, verts=7)
    C.limb((0.27, 0, 0.84), (0.24, 0, 1.3), 0.045, 0.055, B, sub=0, verts=7)
    for sy in (1, -1):
        sh = V((0.0, 0.47 * sy, 1.4))
        up = atk and sy < 0  # 공격: 오른 주먹을 치켜듦
        C.ball(sh, 0.18, B, scale=(1.05, 1.0, 0.85))
        # 어깨에 박힌 해골 (턱 없음) + 뼈 가시
        skull(m, B, sh + V((0.12, 0.05 * sy, 0.1)), 0.115, (1, 0.35 * sy, 0.05), jaw=0, lit=False)
        for i in range(3):
            a = (i - 1) * 0.6
            q = sh + V((-0.08 + i * 0.03, 0.1 * sy, 0.08))
            C.limb(q, q + V((math.sin(a) * 0.12 - 0.06, 0.2 * sy, 0.15)), 0.042, 0.003, B, sub=0, verts=6)
        bone(B, (-0.05, 0.1 * sy, 1.4), sh, 0.05)
        el = V((0.1, 0.7 * sy, 0.98)) if not up else V((0.1, -0.78, 1.62))
        hd = V((0.34, 0.66 * sy, 0.46)) if not up else V((0.36, -0.56, 2.02))
        for q in ((0.05, 0.03, 0), (-0.05, -0.02, 0.02), (0.0, 0.06, -0.03)):
            bone(B, sh + V(q), el + V(q), 0.052)
        C.ball(el, 0.11, B)
        C.limb(el, el + V((-0.2, 0.12 * sy, 0.14)), 0.05, 0.004, B, sub=0, verts=6)
        for q in ((0.06, 0.05, 0), (-0.05, -0.04, 0.02), (0.0, 0.07, -0.05), (0.04, -0.05, 0.05)):
            bone(B, el + V(q), hd + V(q), 0.05)
        F = 1 if not up else -1
        C.ball(hd + V((0.03, 0, -0.07 * F)), 0.2, B, scale=(1.05, 1.0, 0.92))
        for i in range(4):
            y = (i - 1.5) * 0.105
            k0 = hd + V((0.13, y, 0.02 * F))
            k1 = hd + V((0.27, y, -0.1 * F))
            k2 = hd + V((0.2, y, -0.25 * F))
            C.ball(k0, 0.066, B)
            bone(B, k0, k1, 0.045)
            C.limb(k1, k2, 0.047, 0.03, B, sub=0, verts=7)
        for i in range(3):
            y = (i - 1) * 0.12
            C.limb(hd + V((0.08, y, 0.08 * F)), hd + V((0.2, y * 1.4, 0.25 * F)), 0.04, 0.003, B, sub=0, verts=6)
        hp, kn, ft = V((0, 0.2 * sy, 0.58)), V((0.18, 0.31 * sy, 0.33)), V((0.02, 0.32 * sy, 0.07))
        for q in ((0.04, 0.03, 0), (-0.04, -0.03, 0)):
            bone(B, hp + V(q), kn + V(q), 0.058)
            bone(B, kn + V(q), ft + V(q), 0.052)
        C.ball(kn + V((0.04, 0, 0)), 0.095, B)
        C.ball(ft + V((0.03, 0, -0.02)), 0.095, B, scale=(1.1, 1, 0.6))
        for i in range(3):
            C.limb(ft + V((0.05, (i - 1) * 0.07, -0.02)), ft + V((0.25, (i - 1) * 0.1, -0.05)), 0.042, 0.012, B, sub=0, verts=6)
    # 등에 솟은 뼈창
    for k in range(7):
        a = (k - 3) / 3
        base = V((-0.24, a * 0.36, 1.32 - abs(a) * 0.1))
        C.limb(base, base + V((-0.26 - rnd.random() * 0.08, a * 0.26, 0.34 + abs(a) * 0.06 + rnd.uniform(-0.05, 0.05))), 0.055, 0.004, B, sub=0, verts=6)
    # 목·머리 (낮게 앞으로 내밀고 입을 벌림, 목구멍에서 혼불)
    for i in range(4):
        C.ball((-0.08 + i * 0.09, 0, 1.38 + i * 0.045), 0.085 - i * 0.004, B, scale=(0.8, 1.1, 1), sub=1)
    W = skull(m, B, (0.34, 0, 1.6), 0.25, (1, 0, 0.3), jaw=1.0 if atk else 0.8, horn=1.15, fangs=1.4)
    C.ball(W(0.52, 0, -1.22), 0.075, G, scale=(1.2, 1, 0.6), sub=1)
