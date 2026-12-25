# 해골·갈비뼈·뼈·누더기·녹슨 칼 도우미: 몹 만드는 코드(mobs_*.py, mob_parts.py)가 같이 쓴다. 강령술사 소환수 자체는 mobs_minion.py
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
