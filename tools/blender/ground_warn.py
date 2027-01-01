# 공격 바닥 안내: 맞을 자리의 땅이 공격 종류대로 변해 간다 (유저 2026-12-25: 똑같은 동그라미에 땅 갈라지는 모양은 구리다).
#   slam 그림자가 짙어지고 흙이 들썩임 / fire 가운데부터 타들어감 / cold 바깥에서 서리가 번짐 / poison 고여서 끓음
#   rift 보랏빛이 휘감김 / sand 모래가 물결치며 꺼짐 / root 땅 밑으로 뿌리가 불거짐 / safe 숨을 자리
# blender -t 1 --background --factory-startup --python tools/blender/ground_warn.py -- <출력폴더> [이름 …]
#   위에서 똑바로 내려다본 그림. 눕히고 돌리는 것은 게임이 한다 (entities/Hazards.ts). 시작 → 터지기 직전 6장 (3×2), 테두리가 움직이는 불·독은 12장 (4×3).
#   warn_<종류> 원 224×224 / warn_<종류>_lane 줄 384×96 / warn_<종류>_cone 부채꼴 160×218 / warn_fire_fan 반원 256×256
#   warn_slam_ring 고리 256×256 (두 겹 내려찍기) / warn_root_gap 틈이 난 큰 원 320×320 (뿌리 파도)
#   fx_dent: 터진 뒤에 남는 자국 3가지, 256×128 (이미 눕혀져 있음) / fx_wave 충격파, fx_aim 스킬 겨눈 자리 (흰색, 256×256)
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ground_marks import ONLY, OUT, fbm, smooth

N = {'fire': 12, 'poison': 12}   # 나머지는 6장
PAD = 1.2       # 그림 반쪽 = 맞는 반지름의 1.2배
CONE = 42       # 부채꼴 반각 (숨결)
FAN = 95        # 반원 반각 (왕의 심판)
RING = .53      # 고리: 안쪽 구멍 (맞는 반지름의 몇 배. data/bossSkills.ts doubleSlam 과 같아야 함)
GAP = 25        # 뿌리 파도: 비어 있는 틈의 반각 (data/bossSkills.ts rootWave.gapDeg)


def gauss(x, w):
    return np.exp(-(x / w) ** 2)


class Ground:
    """e = 가장자리까지 (0 안쪽, 1 끝), p = 번져 가는 순서 (0 먼저, 1 나중), X·Y = 무늬 자리 (맞는 반지름 = 1)"""

    def __init__(self, X, Y, e, p, seed, warp=.13, fat=1.0):
        self.fat = fat      # 테두리 굵기 (좁은 줄은 굵게 그려야 보인다)
        self.X, self.Y, self.s = X, Y, seed
        self.e = e + (fbm(X, Y, 3.6, seed + 1, 4) - .5) * warp
        self.p = p + (fbm(X, Y, 3.0, seed + 2, 4) - .5) * .34
        self.inn = smooth(1.02, .9, self.e)
        self.im = np.zeros(X.shape + (4,), np.float32)

    def n(self, f, k, oct_=4):
        return fbm(self.X, self.Y, f, self.s + k, oct_)

    def over(self, col, a):
        """지금 그림 위에 색을 얹는다"""
        a = np.clip(a, 0, 1)[..., None]
        col = np.asarray(col, np.float32)
        A = self.im[..., 3:]
        out = a + A * (1 - a)
        self.im[..., :3] = (col * a + self.im[..., :3] * A * (1 - a)) / np.maximum(out, 1e-5)
        self.im[..., 3:] = out

    def relief(self, h, k):
        gy, gx = np.gradient(h)
        return np.clip(1 + (-gx * .6 - gy * .8) * k, .35, 1.9)[..., None]

    def clods(self, band, much, k, col=(.21, .165, .115)):
        """흙덩이: band 자리에 much 만큼"""
        c = self.n(11, k, 3)
        m = smooth(.62 - much * .16, .67 - much * .16, c) * band
        self.over((0, 0, 0), smooth(.56 - much * .16, .66 - much * .16, np.roll(c, (3, 2), (0, 1))) * band * .5)
        self.over(np.array(col) * self.relief(c, 26) * (.7 + .6 * self.n(23, k + 5, 2))[..., None], m * .95)


def slam(g, k):
    core = smooth(k * 1.1 + .12, k * 1.1 - .38, g.p)
    g.over((.03, .02, .018), g.inn * (.34 + .1 * k) + g.inn * core * .46)
    g.over((.55, .1, .035), gauss(g.e - .86, .13 * g.fat) * g.inn * (.22 * g.fat + .5 * k) * (.35 + 1.1 * g.n(6, 9)))
    g.over((.62, .12, .04), g.inn * core * max(0, k - .55) * .5 * g.n(4, 13))
    g.clods(gauss(g.e - .95, .075), .55 + .45 * k, 21)
    g.clods(g.inn * smooth(.15, .6, g.p) * k, .1 + .3 * k, 27)


def fire(g, k):
    f = k * 1.12
    g.over((.05, .025, .015), g.inn * .4)
    burnt = smooth(f, f - .1, g.p) * g.inn
    g.over(np.array((.028, .018, .015)) * (.6 + .9 * g.n(15, 5))[..., None], burnt * .88)
    cool = np.clip(1 - (f - g.p) * 1.15, .12, 1)
    v = smooth(.5, .74, g.n(8, 7, 5))
    g.over((.86, .24, .035), burnt * v * cool * .8)
    g.over((1, .55, .16), burnt * smooth(.6, .8, g.n(8, 7, 5)) * cool * .75)
    edge = g.inn * (.35 + 1.0 * g.n(9, 11))
    g.over((.8, .2, .03), gauss(g.p - f, .1) * edge * .75)
    g.over((1, .66, .24), gauss(g.p - f, .035) * edge * .95)
    g.over((.92, .3, .05), gauss(g.e - .94, .05 * g.fat) * smooth(.44, .62, g.n(13, 15, 3)) * .9)


def cold(g, k):
    r = np.maximum(np.hypot(g.X, g.Y), .02)
    u, v = g.X / r * 2.6 + r * .7, g.Y / r * 2.6 - r * .5
    ridge = lambda f, s: np.clip(1 - np.abs(fbm(u, v, f, g.s + s, 4) * 2 - 1) * 4.2, 0, 1)
    fe = np.maximum(ridge(2.2, 5), ridge(4.6, 6) * .75)
    fine = np.clip(1 - np.abs(g.n(9, 8, 4) * 2 - 1) * 5, 0, 1)
    f = 1 - k * 1.1
    q = smooth(f - .1, f + .3, g.e + (fe - .5) * .2)
    g.over((.04, .07, .11), g.inn * .42)
    g.over(np.array((.36, .5, .62)) * (.75 + .5 * g.n(7, 12))[..., None], g.inn * q * .5)
    g.over((.66, .8, .9), g.inn * q * (fe * .75 + fine * .3))
    g.over((.88, .95, 1), g.inn * q * smooth(.72, 1, fe) * .7)
    g.over((.6, .78, .92), gauss(g.e - .94, .05) * (.25 + .9 * g.n(12, 15, 3)) * .85)


def poison(g, k):
    d = g.p * .8 + (g.n(2.6, 31, 3) - .5) * 1.0
    f = k * 1.15 - .08
    pool = smooth(f + .02, f - .05, d) * g.inn
    g.over((.045, .06, .02), g.inn * .42)
    g.over((.36, .44, .1), gauss(g.e - .92, .07) * (.2 + g.n(8, 9)) * .6)
    dep = smooth(f, f - .5, d)
    g.over(np.array((.155, .21, .045)) * (1 - .45 * dep)[..., None] * (.8 + .4 * g.n(6, 11))[..., None], pool * .9)
    g.over((.5, .62, .16), pool * gauss(d - f + .045, .028) * .8)
    g.over((.5, .6, .24), pool * smooth(.6, .74, fbm(g.X * .7 + g.Y * .5, g.Y * 1.6, 4, g.s + 41, 3)) * .38)
    rng = np.random.default_rng(g.s + 5)
    hx, hy = np.abs(g.X).max(), np.abs(g.Y).max()
    for i in range(34):
        x, y, R, born = rng.uniform(g.X.min(), hx), rng.uniform(-hy, hy), rng.uniform(.03, .085), rng.uniform(.1, .95)
        t = (k - born) / .3
        if t <= 0:
            continue
        R *= min(1, .4 + t * .6)
        q = np.hypot(g.X - x, g.Y - y) / R
        a = pool * smooth(1.08, .92, q)
        g.over((.24, .32, .07), a * .9)
        g.over((.66, .78, .26), a * smooth(.62, .98, q) * .8)
        g.over((.9, .96, .6), pool * smooth(.32, .1, np.hypot(g.X - x + R * .32, g.Y - y + R * .36) / R) * .8)


def rift(g, k):
    r = np.maximum(np.hypot(g.X, g.Y), .03)
    a = np.arctan2(g.Y, g.X) + 3.4 / (r + .55) + k * 1.9
    n = fbm(np.cos(a) * 1.5 + r * .35, np.sin(a) * 1.5, 2.3, g.s + 5, 4)
    arm = smooth(.46, .66, n)
    g.over((.045, .015, .075), g.inn * (.5 + .25 * k))
    g.over((.26, .1, .5), g.inn * arm * (.4 + .45 * k))
    g.over((.6, .34, .95), g.inn * smooth(.6, .76, n) * (.35 + .6 * k))
    hole = smooth(.1 + .42 * k, .04 + .2 * k, r)
    g.over((.012, .0, .025), hole * .92)
    g.over((.72, .46, 1), gauss(r - .06 - .3 * k, .05) * g.inn * k * (.3 + .9 * g.n(6, 17)))
    g.over((.5, .25, .85), gauss(g.e - .94, .055) * smooth(.4, .62, g.n(9, 15, 3)) * .9)


def sand(g, k):
    w = np.sin(g.e * 21 - k * 6 + g.n(2.4, 5) * 9)
    f = smooth(k * 1.2 + .1, k * 1.2 - .35, g.p)
    g.over((.2, .15, .09), g.inn * .34)
    lit = (.72 + .3 * w * (.4 + .6 * f))
    g.over(np.array((.47, .37, .22)) * lit[..., None] * (.8 + .4 * g.n(17, 9))[..., None], g.inn * (.3 + .5 * f))
    g.over((.06, .04, .02), smooth(.75 * k + .05, .1 * k, g.p) * g.inn * .75 * k)
    g.clods(gauss(g.e - .95, .07), .55 + .4 * k, 21, (.42, .33, .2))


def root(g, k):
    """굵은 뿌리 몇 가닥이 가운데에서 바깥으로 꿈틀대며 흙을 밀어 올린다 (가늘고 많으면 땅이 갈라진 것처럼 보인다)"""
    rng = np.random.default_rng(g.s + 3)
    h = np.zeros(g.X.shape, np.float32)
    reach = .16 + k * 1.0
    x, y = g.X + (g.n(4, 33, 3) - .5) * .09, g.Y + (g.n(4, 37, 3) - .5) * .09
    for i in range(7):
        a = i / 7 * 6.283 + rng.uniform(-.3, .3)
        q = np.array((np.cos(a), np.sin(a))) * rng.uniform(.06, .2)
        turn = rng.choice((-1, 1)) * rng.uniform(.28, .5)
        thick = rng.uniform(.05, .078)
        dip = rng.uniform(0, 6)
        for j in range(12):
            t = j / 12
            if t * .98 > reach:
                break
            a += turn * np.sin(j * .75 + i)
            nq = q + np.array((np.cos(a), np.sin(a))) * .083
            d = nq - q
            u = np.clip(((x - q[0]) * d[0] + (y - q[1]) * d[1]) / (d @ d), 0, 1)
            w = thick * (1 - t * .7) * min(1, .35 + (reach - t) * 2.2) * (.62 + .5 * abs(np.sin(j * .62 + dip)))   # 땅속으로 들어갔다 나왔다
            dd = np.hypot(x - q[0] - u * d[0], y - q[1] - u * d[1]) / w
            h = np.maximum(h, np.sqrt(np.clip(1 - dd * dd, 0, 1)) * w / .12)
            q = nq
    g.over((.04, .03, .02), g.inn * (.38 + .2 * k))
    g.over((.5, .12, .03), gauss(g.e - .87, .12) * g.inn * (.14 + .4 * k) * (.3 + g.n(6, 9)))
    g.over((.01, .008, .005), g.inn * smooth(.0, .3, np.roll(h, (6, 4), (0, 1))) * .75)
    g.clods(g.inn * smooth(.02, .2, np.roll(h, (2, -5), (0, 1))), .3, 27)
    grain = fbm(g.X, g.Y, 21, g.s + 41, 3)
    g.over(np.array((.235, .175, .11)) * (.65 + .7 * grain)[..., None] * g.relief(h, 6.5), g.inn * smooth(.08, .22, h))
    g.clods(gauss(g.e - .95, .075), .55 + .45 * k, 21)


def safe(g, k):
    a = np.arctan2(g.Y, g.X) + k * 1.05
    r = np.hypot(g.X, g.Y)
    n = fbm(np.cos(a) * 1.4, np.sin(a) * 1.4 + r * .5, 3, g.s + 5, 3)
    g.over((.16, .4, .56), g.inn * (.2 + .22 * r ** 2))
    g.over((.36, .74, .95), gauss(g.e - .88, .1) * smooth(.3, .66, n) * .8)
    g.over((.86, .97, 1), gauss(g.e - .9, .03) * smooth(.4, .7, n) * .85)
    g.over((.5, .82, 1), g.inn * smooth(.45, .8, n) * gauss(r - .55, .3) * .3)


KINDS = {'slam': slam, 'fire': fire, 'cold': cold, 'poison': poison, 'rift': rift, 'sand': sand, 'root': root, 'safe': safe}


def grid(w, h, x0, x1, y0, y1):
    return np.meshgrid(np.linspace(x0, x1, w, dtype=np.float32), np.linspace(y0, y1, h, dtype=np.float32))


def disc(seed):
    X, Y = grid(224, 224, -PAD, PAD, -PAD, PAD)
    r = np.hypot(X, Y)
    return lambda: Ground(X, Y, r, r, seed)


def lane(seed, L=9.0):
    """줄: 반너비 = 1, 길이 = L. 가로로 뻗는다"""
    X, Y = grid(384, 96, 0, L, -1.15, 1.15)
    ends = np.minimum(X, L - X)
    e = np.where(ends < 1, np.hypot(np.clip(1 - ends, 0, None), Y), np.abs(Y))
    return lambda: Ground(X, Y, e, X / L, seed, .3, 2.2)


def fan(seed, half, w, h, x0, x1, y0, y1):
    """부채꼴: 꼭짓점 = (0, 0), 오른쪽으로"""
    X, Y = grid(w, h, x0, x1, y0, y1)
    r = np.maximum(np.hypot(X, Y), 1e-3)
    a = np.abs(np.arctan2(Y, X)) / np.radians(half)
    side = 1 - (1 - a) * np.radians(half) * np.clip(r, .12, 1)      # 옆 가장자리도 같은 두께로
    return lambda: Ground(X, Y, np.maximum(r, side), r, seed)


def ring_mark(seed):
    """가운데가 뚫린 고리 (두 겹 내려찍기의 바깥)"""
    X, Y = grid(256, 256, -PAD, PAD, -PAD, PAD)
    r = np.hypot(X, Y)
    inner = 1 - (r - RING) * 2.2      # 안쪽 가장자리도 바깥과 같은 테두리로
    return lambda: Ground(X, Y, np.maximum(r, inner), (r - RING) / (1 - RING), seed, .09)


def roots_wave(g, k):
    """뿌리 파도: 땅 밑으로 잔뿌리가 바깥까지 뻗는다. 틈 쪽은 맨땅"""
    rng = np.random.default_rng(g.s + 3)
    h = np.zeros(g.X.shape, np.float32)
    x, y = g.X + (g.n(7, 33, 3) - .5) * .05, g.Y + (g.n(7, 37, 3) - .5) * .05
    reach = .1 + k * .95
    full = 2 * np.pi - 2 * np.radians(GAP + 5)
    n = 19
    for i in range(n):
        a0 = np.radians(GAP + 5) + (i + .5 + rng.uniform(-.25, .25)) / n * full
        q = np.array((np.cos(a0), np.sin(a0))) * rng.uniform(.13, .3)
        thick, dip, turn = rng.uniform(.02, .034), rng.uniform(0, 6), rng.choice((-1, 1)) * rng.uniform(.2, .4)
        for j in range(16):
            t = np.hypot(*q)
            if t > min(reach, .95):
                break
            a = a0 + turn * np.sin(j * .9 + i) * .8
            nq = q + np.array((np.cos(a), np.sin(a))) * .06
            d = nq - q
            u = np.clip(((x - q[0]) * d[0] + (y - q[1]) * d[1]) / (d @ d), 0, 1)
            w = thick * min(1, .4 + (reach - t) * 2.2) * (.6 + .55 * abs(np.sin(j * .7 + dip)))
            dd = np.hypot(x - q[0] - u * d[0], y - q[1] - u * d[1]) / w
            h = np.maximum(h, np.sqrt(np.clip(1 - dd * dd, 0, 1)) * w / .05)
            q = nq
    g.over((.035, .026, .018), g.inn * (.42 + .2 * k))
    g.over((.55, .13, .03), gauss(g.e - .93, .06) * g.inn * (.25 + .5 * k) * (.4 + g.n(9, 9)))
    g.over((.01, .008, .005), g.inn * smooth(.0, .3, np.roll(h, (4, 3), (0, 1))) * .75)
    g.clods(g.inn * smooth(.02, .2, np.roll(h, (2, -4), (0, 1))), .3, 27)
    grain = fbm(g.X, g.Y, 30, g.s + 41, 3)
    g.over(np.array((.235, .175, .11)) * (.65 + .7 * grain)[..., None] * g.relief(h, 3.5), g.inn * smooth(.08, .25, h))
    g.clods(gauss(g.e - .97, .035), .5 + .4 * k, 21)


def gap_mark(seed):
    """부채꼴 하나가 빠진 큰 원 (빈틈 = 오른쪽)"""
    X, Y = grid(320, 320, -PAD, PAD, -PAD, PAD)
    r = np.maximum(np.hypot(X, Y), 1e-3)
    off = (np.abs(np.arctan2(Y, X)) - np.radians(GAP)) * np.clip(r, .1, 1)      # 틈 가장자리에서 떨어진 거리
    return lambda: Ground(X, Y, np.maximum(r, 1 - off), r, seed, .05)


def save(name, a, q=86):
    h, w = a.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=True)
    im.alpha_mode = 'STRAIGHT'
    im.pixels = np.clip(a, 0, 1)[::-1].astype(np.float32).ravel()
    p = os.path.join(OUT, name + '.webp')
    im.filepath_raw = p
    im.file_format = 'WEBP'
    im.save(quality=q)
    print('OUT', name, w, h, os.path.getsize(p) // 1024, 'KB', flush=True)


def edge_off(a, m=5):
    """그림 끝이 잘려 보이지 않게"""
    h, w = a.shape[:2]
    f = lambda n: np.clip(np.minimum(np.arange(n), np.arange(n)[::-1]) / m, 0, 1)
    a[..., 3] *= np.minimum(f(w)[None], f(h)[:, None])
    return a


def sheet(name, make, kind):
    fr, n = [], N.get(kind, 6)
    c = 4 if n > 6 else 3
    for i in range(n):
        g = make()
        KINDS[kind](g, i / (n - 1))
        fr.append(edge_off(g.im))
    save(name, np.concatenate([np.concatenate(fr[i:i + c], 1) for i in range(0, n, c)], 0))


def dent():
    """맞은 자리: 눌린 땅 + 밀려난 흙 + 바깥으로 튄 흙줄기 (금 없음)"""
    out = []
    for i in range(3):
        X, Y = grid(256, 128, -1.3, 1.3, -1.3, 1.3)
        g = Ground(X, Y, np.hypot(X, Y), np.hypot(X, Y), 700 + i * 41, .3)
        r = np.maximum(np.hypot(X, Y), .03)
        ray = fbm(X / r * 2.4, Y / r * 2.4, 3, g.s + 5, 3)
        g.over((.03, .024, .02), smooth(1.25, .3, g.e / (.55 + .9 * ray)) * .42)
        g.over((.022, .017, .014), smooth(.66, .3, g.e) * .55)
        lip = gauss(g.e - .62, .1)
        g.over(np.array((.17, .135, .095)) * g.relief(lip * (.6 + g.n(8, 7)), 6) * (.7 + .6 * g.n(20, 8, 2))[..., None], lip * (.3 + .6 * g.n(5, 9)))
        g.clods(np.clip(lip + smooth(.55, .8, ray) * smooth(1.2, .7, g.e) * .8, 0, 1), .42, 21, (.2, .16, .115))
        out.append(edge_off(g.im))
    save('fx_dent', np.concatenate(out, 1))


def ring(name, fn):
    """흰 고리 (게임에서 색을 입힘)"""
    X, Y = grid(256, 256, -PAD, PAD, -PAD, PAD)
    r = np.maximum(np.hypot(X, Y), .02)
    g = Ground(X, Y, r, r, 830, .07)
    fn(g, X / r, Y / r, r)
    save(name, edge_off(g.im))


def wave(g, u, v, r):
    """충격파: 밀려나는 먼지와 바람. 바깥은 또렷하고 안쪽으로 결이 풀린다"""
    n = fbm(u * 2.6 + r * .4, v * 2.6, 3, g.s + 5, 4)
    tail = smooth(.42, .98, g.e) * smooth(1.04, .97, g.e)
    g.over((1, 1, 1), tail * smooth(.32, .72, n) * .62 + gauss(g.e - .95, .035) * (.25 + .9 * smooth(.35, .65, n)) * .8)


def aim(g, u, v, r):
    """스킬을 겨눌 때 떨어질 자리: 안은 옅고 가장자리는 군데군데 끊긴 빛"""
    n = fbm(u * 1.8, v * 1.8, 3, g.s + 9, 3)
    g.over((1, 1, 1), g.inn * (.05 + .16 * np.clip(r, 0, 1) ** 3))
    g.over((1, 1, 1), gauss(g.e - .92, .045) * (.3 + .8 * smooth(.35, .62, n)))


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    jobs = {f'warn_{k}': (lambda k=k, i=i: sheet(f'warn_{k}', disc(100 + i * 53), k)) for i, k in enumerate(KINDS)}
    for i, k in enumerate(('slam', 'fire')):
        jobs[f'warn_{k}_lane'] = lambda k=k, i=i: sheet(f'warn_{k}_lane', lane(900 + i * 37), k)
    for i, k in enumerate(('fire', 'cold', 'poison')):
        jobs[f'warn_{k}_cone'] = lambda k=k, i=i: sheet(f'warn_{k}_cone', fan(1200 + i * 31, CONE, 160, 218, -.05, 1.08, -.77, .77), k)
    jobs['warn_fire_fan'] = lambda: sheet('warn_fire_fan', fan(1400, FAN, 256, 256, -PAD, PAD, -PAD, PAD), 'fire')
    jobs['warn_slam_ring'] = lambda: sheet('warn_slam_ring', ring_mark(1500), 'slam')
    KINDS['wave'] = roots_wave
    jobs['warn_root_gap'] = lambda: sheet('warn_root_gap', gap_mark(1600), 'wave')
    jobs['fx_dent'] = dent
    jobs['fx_wave'] = lambda: ring('fx_wave', wave)
    jobs['fx_aim'] = lambda: ring('fx_aim', aim)
    for name, go in jobs.items():
        if not ONLY or name in ONLY:
            go()
