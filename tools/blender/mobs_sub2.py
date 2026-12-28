# 2장 준보스 (2026-12-28 새로): 거대 두꺼비, 역병 군주, 부패의 어머니
# 원칙은 mobs_sub1.py 와 같다: 필드 보스보다 약해 보이게, 특징은 하나만.
#   두꺼비 = 등에 늪 한 조각(이끼·갈대·그루터기) / 역병 군주 = 새 부리 가면과 향로 / 부패의 어머니 = 알을 잔뜩 품은 애벌레 여왕
import math
import random

import bpy
import numpy as np
from mathutils import Matrix, Vector

import creatures as C
import mob_kit as K
import mob_parts as P_
import mobs_act1 as A1
import mobs_act2 as A2
import necro_minions as NM
import style
from mob_parts import W2, biped, mul, solid
from mobs_sub1 import ANIMS, stain, vial

V = Vector
D = dict


def glow(m, col, k):
    """은은하게 속이 비치는 빛"""
    bs = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bs.inputs['Emission Color'].default_value = (*col, 1)
    bs.inputs['Emission Strength'].default_value = k
    return m


# ───────────── 거대 두꺼비 ─────────────
TONG = V((0.2, 0, 0.262))


def toad(P):
    """늪 한 조각을 등에 얹은 늙은 두꺼비: 이끼 낀 등, 갈대와 썩은 그루터기, 졸린 눈, 축 처진 턱살"""
    r = {'belly': ((-0.2, 0, 0.2), (0.0, 0, 0.24)), 'pelvis': ((-0.05, 0, 0.22), (-0.28, 0, 0.18)), 'chest': ((-0.02, 0, 0.24), (0.16, 0, 0.27)), 'neck': ((0.12, 0, 0.27), (0.17, 0, 0.29)),
         'head': ((0.14, 0, 0.3), (0.42, 0, 0.33)), 'jaw': ((0.12, 0, 0.26), (0.42, 0, 0.23)), 'tail1': ((-0.3, 0, 0.18), (-0.34, 0, 0.16)), 'tail2': ((-0.34, 0, 0.16), (-0.36, 0, 0.15)), 'sac': ((0.18, 0, 0.17), (0.3, 0, 0.17)),
         'tong': (TONG, TONG + V((0.17, 0, 0))), 'tip': (TONG + V((0.17, 0, 0)), TONG + V((0.24, 0, 0)))}
    for s, y in (('L', 1), ('R', -1)):
        r['fu' + s], r['ff' + s], r['fp' + s] = ((0.14, 0.19 * y, 0.22), (0.09, 0.35 * y, 0.15)), ((0.09, 0.35 * y, 0.15), (0.2, 0.36 * y, 0.05)), ((0.2, 0.36 * y, 0.05), (0.24, 0.37 * y, 0.02))
        r['hu' + s], r['hs' + s], r['hm' + s] = ((-0.2, 0.17 * y, 0.18), (0.03, 0.37 * y, 0.22)), ((0.03, 0.37 * y, 0.22), (-0.2, 0.39 * y, 0.07)), ((-0.2, 0.39 * y, 0.07), (-0.12, 0.43 * y, 0.02))
    B = K.Body(r)
    B.mid, B.hints = (-0.05, 0, 0.22), ((-0.6, 1.0, 0.4), (1.0, 0.9, 0.7))
    skin = K.flesh_mat('skin', noise=9, mix=0.55, bump=1.1, rough=0.34, spec=0.45)
    f, bl, wart = P['flesh'], P['belly'], P['wart']
    B.col = f
    B.ell('belly', (-0.1, 0, 0.26), (0.28, 0.27, 0.21), k=0.07)
    B.ell('pelvis', (-0.27, 0, 0.23), (0.17, 0.2, 0.16), k=0.07)
    B.ell('chest', (0.08, 0, 0.27), (0.2, 0.24, 0.17), k=0.07)
    B.ell('belly', (-0.02, 0, 0.14), (0.27, 0.25, 0.11), k=0.05, col=bl)
    for s, y in (('L', 1), ('R', -1)):
        a, b, c, e = (V(B.rest[k + s][i]) for k, i in (('fu', 0), ('ff', 0), ('fp', 0), ('fp', 1)))
        B.cone('fu' + s, a, b, 0.085, 0.06, k=0.03)
        B.cone('ff' + s, b, c, 0.06, 0.044, k=0.02)
        for i in range(4):
            B.cone('fp' + s, c, V((e.x + 0.075, e.y + (i - 1.5) * 0.05, 0.018)), 0.026, 0.02, k=0.012)
        a, b, c, e = (V(B.rest[k + s][i]) for k, i in (('hu', 0), ('hs', 0), ('hm', 0), ('hm', 1)))
        B.cone('hu' + s, a, b, 0.13, 0.09, k=0.04)
        B.cone('hs' + s, b, c, 0.078, 0.048, k=0.025)
        for i in range(4):
            B.cone('hm' + s, c, V((e.x + 0.12, e.y + (i - 1.3) * 0.06, 0.016)), 0.03, 0.02, k=0.012)
    rnd = random.Random(8)
    for i in range(34):  # 독 사마귀
        a, e = rnd.uniform(0, W2), rnd.uniform(0.1, 1.0)
        c = V((-0.08 + 0.275 * math.cos(a) * math.cos(e), 0.262 * math.sin(a) * math.cos(e), 0.26 + 0.2 * math.sin(e)))
        q = rnd.uniform(0.016, 0.042)
        B.ell('belly' if c.x < 0 else 'chest', c, (q, q, q), k=0.012, col=wart if i % 3 else mul(wart, 1.5))
    for bn, c, n, q in (('belly', (-0.07, -0.262, 0.31), (0, -1, 0.35), 0.034), ('belly', (-0.005, -0.258, 0.27), (0, -1, 0.1), 0.024), ('belly', (-0.13, -0.258, 0.255), (0, -1, 0), 0.027), ('huR', (0.0, -0.385, 0.29), (0, -0.7, 0.9), 0.032), ('huR', (-0.055, -0.36, 0.3), (-0.2, -0.5, 1), 0.022),
                        ('huR', (0.045, -0.41, 0.245), (0.4, -1, 0.3), 0.021), ('huL', (0.01, 0.38, 0.295), (0, 0.5, 1), 0.03), ('huL', (-0.05, 0.35, 0.3), (0, 0.3, 1), 0.02)):   # 고름이 찬 물집
        c, n = V(c), V(n).normalized()
        B.ell(bn, c, (q, q, q), k=0.022, col=mul(wart, 1.3))
        B.ell(bn, c + n * q * 0.72, (q * 0.72,) * 3, k=0.004, col=P['pus'])
    o = B.build('body', cell=0.0098, mat=skin, ao=(0.03, 0.9), ridge=(0.03, 0.5))
    stain(o, P['dirt'], lambda p: 0.55 * np.clip((p[:, 2] - 0.24) / 0.15, 0, 1), seed=4, f=13)
    L = B.last   # 등의 이끼
    v, n = L['verts'], L['nor']
    L['fur'] = np.where((n[:, 2] > 0.35) & (v[:, 2] > 0.33) & (v[:, 0] < 0.13), 0.06, 0).astype(np.float32)
    B.tufts(1500, lambda p: V(((p[0] + 0.1) * 5, p[1] * 5, -0.5)), P_.cloth_mat('mossm'), width=0.011, col=P['moss'], dark=0.4, tip=1.7, jitter=0.3, lift=0.5, seed=6)
    # 넓적한 머리, 처진 턱살, 반쯤 감은 눈
    B.col = f
    B.ell('head', (0.22, 0, 0.33), (0.19, 0.225, 0.095), k=0.04)
    B.path('head', [(0.1, 0.225, 0.285), (0.31, 0.15, 0.288), (0.41, 0, 0.293), (0.31, -0.15, 0.288), (0.1, -0.225, 0.285)], [0.04, 0.034, 0.033, 0.034, 0.04], k=0.02, col=mul(bl, 0.8))
    for y in (1, -1):
        B.ell('head', (0.2, 0.128 * y, 0.415), (0.07, 0.064, 0.062), k=0.02)
        B.ell('head', (0.225, 0.146 * y, 0.408), (0.062, 0.054, 0.034), rot=(-14 * y, 0, 0), k=0.006, op='-')
        B.ell('head', (0.4, 0.034 * y, 0.342), (0.012, 0.01, 0.01), k=0.004, op='-')
        for i in range(5):
            B.ell('head', (0.09 + 0.05 * i, (0.215 - 0.018 * i) * y, 0.345 - 0.004 * i), (0.017 + 0.004 * (i % 2),) * 3, k=0.01, col=wart)
    B.build('head', cell=0.0082, mat=skin, ao=(0.02, 0.9), ridge=(0.024, 0.45))
    B.path('jaw', [(0.09, 0.215, 0.25), (0.29, 0.15, 0.226), (0.395, 0, 0.226), (0.29, -0.15, 0.226), (0.09, -0.215, 0.25)], [0.034] * 5, k=0.03, col=bl)
    B.ell('jaw', (0.2, 0, 0.225), (0.17, 0.17, 0.032), k=0.03, col=bl)
    B.ell('sac', (0.24, 0, 0.165), (0.135, 0.165, 0.095), k=0.045, col=mul(bl, 1.12))
    for i in range(5):
        B.path('sac', [(0.28, (i - 2) * 0.06, 0.215), (0.335 - 0.012 * abs(i - 2), (i - 2) * 0.062, 0.16), (0.27, (i - 2) * 0.055, 0.09)], [0.012] * 3, k=0.014, col=mul(bl, 0.85))
    B.build('jaw', cell=0.0088, mat=skin, ao=(0.02, 0.6))
    dark = style.material('mouth', (0.12, 0.02, 0.025), noise_mix=0.2, rough=0.4)
    slit = style.material('slit', (0.01, 0.005, 0.0))
    with B.rigid('head'):
        C.ball((0.2, 0, 0.275), 0.165, dark, scale=(0.95, 0.95, 0.16), sub=1)
        for y in (1, -1):
            C.eye((0.214, 0.137 * y, 0.408), 0.045, P['eye'], 0.95)
            C.ball((0.252, 0.152 * y, 0.405), 0.026, slit, scale=(0.4, 1.25, 0.6), sub=1)
    tg = solid('tongue', (0.42, 0.1, 0.1), rough=0.25)
    with B.rigid('tong'):
        C.limb(TONG - V((0.06, 0, 0)), TONG + V((0.17, 0, 0)), 0.042, 0.032, tg, sub=0, verts=12)
    with B.rigid('tip'):
        C.ball(TONG + V((0.17, 0, 0)), 0.048, tg, scale=(1.2, 1.1, 0.8), sub=1)
    # 등에 얹힌 늪: 썩은 그루터기, 갈대, 버섯, 고인 물
    bark, reed, tail = solid('bark', P['bark'], noise_scale=11, noise_mix=0.7, bump=1.2), solid('reed', P['reed'], noise_scale=20), solid('cattail', (0.13, 0.065, 0.03), noise_scale=30, rough=0.95)
    cap, pale = solid('cap', P['cap'], noise_scale=14, rough=0.4), solid('stem', (0.42, 0.36, 0.24))
    s0 = V((-0.17, 0.05, 0.4))
    B.col = P['bark']
    B.path('belly', [s0 - V((0, 0, 0.04)), s0 + V((-0.02, 0.0, 0.12)), s0 + V((-0.05, 0.01, 0.23))], [0.085, 0.058, 0.05], k=0.02)
    for i in range(8):
        a = i / 8 * W2
        d = V((math.cos(a), math.sin(a), 0))
        B.path('belly', [s0 + d * 0.11 - V((0, 0, 0.03)), s0 + d * 0.066 + V((-0.01, 0, 0.06)), s0 + d * 0.052 + V((-0.045, 0.01, 0.21 + 0.03 * (i % 3)))], [0.022, 0.015, 0.011], k=0.01, col=mul(P['bark'], 1.0 + 0.3 * (i % 2)))
    B.ell('belly', s0 + V((-0.055, 0.01, 0.26)), (0.034, 0.034, 0.05), k=0.008, op='-')
    B.build('stump', cell=0.0072, mat=K.flesh_mat('bark2', noise=12, mix=0.6, bump=1.3, rough=0.9, spec=0.1), ao=(0.016, 0.95), ridge=(0.016, 0.6))
    with B.rigid('belly'):
        for a, h in ((0, 0.09), (1.3, 0.05), (2.5, 0.08), (3.8, 0.04), (5.0, 0.07)):  # 부러진 자리
            q = s0 + V((-0.05 + 0.034 * math.cos(a), 0.01 + 0.034 * math.sin(a), 0.22))
            C.limb(q, q + V((-0.012, 0, h)), 0.02, 0.002, bark, sub=0, verts=5)
        C.chain([s0 + V((-0.03, 0.02, 0.13)), s0 + V((0.03, 0.12, 0.2)), s0 + V((0.02, 0.16, 0.29))], [0.028, 0.019, 0.004], bark, joints=False)
        for a in (0.4, 1.9, 3.2, 4.7):
            C.chain([s0 + V((0.05 * math.cos(a), 0.05 * math.sin(a), 0.05)), s0 + V((0.12 * math.cos(a), 0.12 * math.sin(a), 0.0)), s0 + V((0.2 * math.cos(a + 0.2), 0.2 * math.sin(a + 0.2), -0.06))], [0.035, 0.024, 0.006], bark, joints=False)
        for i, (x, y) in enumerate(((-0.05, -0.13), (-0.1, -0.16), (-0.02, -0.17), (-0.3, -0.06), (-0.33, 0.02), (-0.05, 0.18))):  # 갈대
            b, h = V((x, y, 0.4 - 0.5 * y * y)), rnd.uniform(0.2, 0.32)
            e = b + V((-0.05 + 0.02 * (i % 3), y * 0.25, h))
            C.chain([b - V((0, 0, 0.04)), b.lerp(e, 0.5) + V((0.012, 0, 0)), e], [0.008, 0.007, 0.005], reed, joints=False)
            if i != 2:
                C.limb(e.lerp(b, 0.24), e.lerp(b, 0.02), 0.019, 0.017, tail, sub=1, verts=8)
            for k in (1, -1):
                m = b + V((0.03 * k, 0.03 * y, h * 0.4))
                C.chain([b, m, m + V((0.05 * k, 0.02, h * 0.2))], [0.009, 0.008, 0.001], reed, joints=False)
        for x, y, z, q in ((0.03, -0.12, 0.415, 0.03), (0.06, -0.09, 0.42, 0.021), (0.05, 0.12, 0.415, 0.026), (-0.12, 0.13, 0.55, 0.028), (-0.1, 0.0, 0.49, 0.032)):
            C.limb((x, y, z - 0.03), (x, y, z + q), q * 0.35, q * 0.3, pale, sub=0, verts=7)
            C.ball((x, y, z + q), q, cap, scale=(1, 1, 0.55), sub=1)
    # 등에 업힌 새끼들, 터질 듯한 독 물집, 늘어진 침
    baby, by = solid('baby', P['baby'], noise_scale=26, noise_mix=0.7, rough=0.35, bump=0.7), C.emission('eyebaby', P['eye'], 0.8)

    def little(bone, p, a, s):
        """새끼 두꺼비: p = 앉은 자리, a = 보는 쪽"""
        p, d = V(p), V((math.cos(a), math.sin(a), 0))
        n, z = V((-d.y, d.x, 0)), V((0, 0, 1))
        with B.rigid(bone):
            C.ball(p + z * 0.6 * s, s, baby, scale=(1, 1, 0.78), sub=1)
            C.ball(p + d * 0.75 * s + z * 0.85 * s, 0.72 * s, baby, scale=(1, 1, 0.7), sub=1)
            for y in (1, -1):
                C.ball(p + d * 1.0 * s + n * 0.42 * y * s + z * 1.25 * s, 0.26 * s, baby, sub=0)
                C.ball(p + d * 1.14 * s + n * 0.5 * y * s + z * 1.28 * s, 0.17 * s, by, sub=0)
                C.chain([p + n * 0.6 * y * s + z * 0.7 * s, p + n * 1.3 * y * s + d * 0.2 * s + z * 0.75 * s, p + n * 1.2 * y * s + d * 0.85 * s], [0.34 * s, 0.26 * s, 0.2 * s], baby)
                C.chain([p + d * 0.7 * s + n * 0.5 * y * s + z * 0.5 * s, p + d * 1.2 * s + n * 0.85 * y * s], [0.24 * s, 0.17 * s], baby)
    little('head', (0.13, -0.005, 0.412), -0.45, 0.05)
    little('belly', (-0.2, -0.19, 0.4), -0.8, 0.056)
    little('pelvis', (-0.36, -0.06, 0.35), -1.3, 0.046)
    drool = solid('drool', (0.3, 0.33, 0.16), rough=0.08)
    with B.rigid('jaw'):
        for x, y, L in ((0.405, -0.05, 0.1), (0.36, -0.115, 0.15), (0.41, 0.045, 0.07), (0.31, -0.155, 0.08)):
            p = V((x, y, 0.258))
            C.chain([p, p + V((0.012, 0, -L * 0.5)), p + V((0.01, 0, -L))], [0.0085, 0.0045, 0.0105], drool)
    return B


def toad_pose(B, act, t):
    M = A2.toad_pose(B, 'a1' if act == 'a2' else act, t)
    k = K.keys([(0, (0.0,)), (0.62, (0.0,)), (0.74, (0.1,)), (0.86, (0.1,)), (1, (0.0,))], t)[0] if act == 'a2' else 0.0   # 길게 뻗는 혀는 게임이 그린다 (bossSkills.ts lash)
    J = M['jaw']
    M['tong'] = J @ Matrix.Translation(TONG) @ Matrix.Rotation(math.radians(20 * k), 4, 'Y').inverted() @ Matrix.Diagonal((1 + 3.4 * k, 1 - 0.25 * k, 1 - 0.25 * k, 1)) @ Matrix.Translation(-TONG)
    end = M['tong'] @ (TONG + V((0.17, 0, 0)))
    M['tip'] = Matrix.Translation(end) @ J.to_3x3().to_4x4() @ Matrix.Translation(-(TONG + V((0.17, 0, 0))))
    return M


# ───────────── 역병 군주 ─────────────
PL = dict(up=0.6, size=1.12)


def plague(P):
    """역병 의사: 챙 넓은 모자와 새 부리 가면, 기름 먹인 긴 외투, 굽은 지팡이에 매단 향로, 허리에 찬 알주머니"""
    r = K.human_rest(sh=0.165, hip=0.085, arm=1.08, torso=1.0, leg=1.0, neck=0.09, spread=0.09)
    w, t = V(r['handR'][0]), V(r['handR'][1])
    g0 = w + (t - w).normalized() * 0.06 * PL['size']
    hang = g0 + V((PL['up'] + 0.02, 0, -0.2))
    r['cens'] = (hang, hang - V((0, 0, 0.1)))
    B = K.Body(r)
    coat = K.flesh_mat('coat', noise=6, mix=0.5, bump=0.6, rough=0.45, spec=0.4)
    lea = K.flesh_mat('lea', noise=10, mix=0.5, bump=0.8, rough=0.5, spec=0.3)
    f, mk = P['coat'], P['mask']
    J = B.rest
    pz, bz, cz, nz, hz = (J[k][0].z for k in ('pelvis', 'belly', 'chest', 'neck', 'head'))
    # 바지와 장화
    B.col = P['boots']
    for s in 'LR':
        a, b = J['shin' + s]
        c = J['foot' + s][1]
        B.cone('thigh' + s, J['thigh' + s][0], a, 0.07, 0.05, k=0.03)
        B.cone('shin' + s, a, b, 0.05, 0.042, k=0.02)
        B.cone('shin' + s, a + V((0, 0, -0.02)), a + V((0, 0, -0.05)), 0.062, 0.06, k=0.012)
        B.cone('foot' + s, b + V((-0.02, 0, -0.03)), V((c.x + 0.01, c.y, 0.03)), 0.04, 0.034, k=0.02)
    B.build('boots', cell=0.0105, mat=lea, ao=(0.025, 0.8), ridge=(0.025, 0.5))
    P_.robe_top(B, f, coat, bulk=0.98, trim=mul(f, 1.6), sleeve=0.062)
    P_.skirt(B, [(bz + 0.02, 0.115, 0.14, 0), (pz - 0.05, 0.145, 0.175, 0), (0.42, 0.17, 0.205, -0.01), (0.2, 0.2, 0.235, -0.02)], f, coat, folds=6, jag=0.12, seed=5, depth=0.12, arc=(0.22, 6.06), dirt=P['mud'])
    with B.rigid('chest'):  # 어깨 망토
        cape = solid('cape', mul(f, 1.15), noise_scale=7, noise_mix=0.6, rough=0.55, bump=0.6)
        NM.rags([(nz + 0.045, 0.075, 0.085, 0.005), (nz - 0.02, 0.125, 0.185, 0.0), (nz - 0.13, 0.165, 0.265, -0.005), (nz - 0.24, 0.185, 0.3, -0.01)], cape, folds=8, depth=0.07, jag=0.07, seed=9)
        brass = solid('brass', P['brass'], rough=0.35)
        C.ball((0.135, 0, nz - 0.04), 0.024, brass, scale=(0.6, 1, 1), sub=1)
    # 새 부리 가면
    q = 1.3
    h = lambda x, y, u: V((0.03 + x * q, y * q, hz + u * q))  # noqa: E731
    B.col = mk
    B.cone('neck', (0, 0, nz - 0.02), (0.02, 0, hz + 0.06), 0.075, 0.07, k=0.03, col=mul(mk, 0.5))
    B.ell('head', h(0.0, 0, 0.1), (0.1 * q, 0.086 * q, 0.105 * q), k=0.03)
    B.path('head', [h(0.05, 0, 0.09), h(0.15, 0, 0.075), h(0.25, 0, 0.03), h(0.33, 0, -0.045)], [0.062 * q, 0.047 * q, 0.03 * q, 0.007 * q], k=0.03)
    B.path('head', [h(0.09, 0, 0.142), h(0.17, 0, 0.118), h(0.26, 0, 0.058)], [0.012 * q, 0.011 * q, 0.006 * q], k=0.014, col=mul(mk, 0.7))
    for y in (1, -1):
        B.ell('head', h(0.078, 0.052 * y, 0.108), (0.034 * q, 0.03 * q, 0.032 * q), k=0.012, col=mul(mk, 0.75))
        B.ell('head', h(0.105, 0.064 * y, 0.108), (0.02 * q, 0.02 * q, 0.022 * q), k=0.006, op='-')
        B.path('head', [h(0.09, 0.042 * y, 0.05), h(0.18, 0.026 * y, 0.03), h(0.27, 0.012 * y, -0.015)], [0.009 * q, 0.008 * q, 0.005 * q], k=0.01, col=mul(mk, 0.55))
    B.build('mask', cell=0.0078, mat=lea, ao=(0.02, 0.9), ridge=(0.022, 0.55), shade=lambda v, n, c: c * (0.72 + 0.28 * np.clip((v[:, 0] - 0.02) / 0.1, 0, 1))[:, None])
    c = h(-0.012, 0, 0.175)
    B.col = P['hat']
    B.ell('head', c, (0.225 * q, 0.22 * q, 0.012 * q), rot=(0, -7, 0), k=0.02)
    B.cone('head', c, c + V((-0.02, 0, 0.12)) * q, 0.098 * q, 0.08 * q, k=0.02)
    B.ell('head', c + V((-0.022, 0, 0.205)), (0.12, 0.12, 0.05), k=0.02, op='-')
    for a in (0.6, 2.2, 4.1, 5.4):
        B.ell('head', c + V((0.24 * q * math.cos(a), 0.235 * q * math.sin(a), 0)), (0.035, 0.035, 0.05), k=0.01, op='-')
    B.build('hat', cell=0.0098, mat=coat, ao=(0.024, 0.85), ridge=(0.02, 0.7))
    band = solid('band', P['strap'], noise_scale=20)
    with B.rigid('head'):
        bpy.ops.mesh.primitive_torus_add(major_radius=0.1 * q, minor_radius=0.013 * q, major_segments=32, minor_segments=8, location=c + V((0, 0, 0.022)))
        bpy.context.object.data.materials.append(band)
        for y in (1, -1):
            o = h(0.1, 0.062 * y, 0.108)
            e = C.eye(o - V((0.006, 0.004 * y, 0)), 0.02 * q, P['eye'], 0.95)
            e.scale = (0.7, 0.9, 1)
            bpy.ops.mesh.primitive_torus_add(major_radius=0.024 * q, minor_radius=0.0075 * q, major_segments=20, minor_segments=6, location=o, rotation=(0, math.pi / 2, 0.72 * y))
            bpy.context.object.data.materials.append(brass)
    # 허리띠와 알주머니
    egg = glow(solid('eggsac', P['egg'], noise_scale=22, noise_mix=0.9, dark=0.3, rough=0.24), P['egg'], 0.06)
    net = solid('net', (0.07, 0.045, 0.025))
    with B.rigid('pelvis'):
        C.chain([(0.128 * math.cos(i / 16 * W2), 0.152 * math.sin(i / 16 * W2), bz + 0.02) for i in range(17)], [0.018] * 17, band, joints=False)
        for a, z, rr in ((-0.75, -0.1, 0.05), (-1.3, -0.13, 0.058), (-1.0, -0.21, 0.046), (0.95, -0.12, 0.055), (1.45, -0.1, 0.046)):
            p = V((0.17 * math.cos(a), 0.2 * math.sin(a), bz + z))
            C.ball(p, rr, egg, scale=(0.9, 0.9, 1.2), sub=1)
            C.chain([(0.13 * math.cos(a), 0.155 * math.sin(a), bz + 0.02), p + V((0, 0, rr * 1.1))], [0.008, 0.012], net, joints=False)
            for k in range(4):
                d = V((math.cos(k * 1.571 + a), math.sin(k * 1.571 + a), 0))
                C.chain([p + V((0, 0, rr * 1.2)), p + d * rr * 0.94 + V((0, 0, rr * 0.3)), p + d * rr * 0.8 - V((0, 0, rr * 0.7)), p - V((0, 0, rr * 1.2))], [0.005] * 4, net, joints=False)
    # 장갑 낀 손과 굽은 지팡이
    K.hand(B, 'L', P['boots'], lea, band, size=1.15, claw=0.03, curl=0.5)
    g = K.fist(B, 'R', P['boots'], lea, size=PL['size'])
    wood = solid('wood', P['wood'], noise_scale=16, bump=1.0)
    iron = solid('iron', P['iron'], noise_scale=14, noise_mix=0.6, rough=0.45, bump=0.6)
    with B.rigid('handR'):
        e = P_.staff(wood, g, up=PL['up'], down=0.7, r=0.0175)
        C.chain([e, e + V((0.075, 0, -0.03)), e + V((0.105, 0, -0.1)), e + V((0.08, 0, -0.17)), hang], [0.021, 0.02, 0.017, 0.014, 0.012], wood, joints=False)
    with B.rigid('cens'):
        o = hang - V((0, 0, 0.2))
        for a in (0.3, 2.4, 4.5):
            d = V((math.cos(a), math.sin(a), 0)) * 0.05
            C.limb(hang, o + d + V((0, 0, 0.035)), 0.0055, 0.0055, iron, sub=0, verts=5)
        C.ball(o, 0.066, iron, scale=(1, 1, 0.9), sub=1)
        for a in range(6):  # 숨구멍에서 새는 독빛
            d = V((math.cos(a * W2 / 6 + 0.2), math.sin(a * W2 / 6 + 0.2), 0.18)).normalized()
            C.ball(o + d * 0.056, 0.017, C.emission('eyecens', P['smoke'], 0.9), sub=0)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.067, minor_radius=0.009, major_segments=24, minor_segments=6, location=o + V((0, 0, 0.012)))
        bpy.context.object.data.materials.append(brass)
        C.limb(o + V((0, 0, 0.05)), o + V((0, 0, 0.095)), 0.045, 0.006, iron, sub=0, verts=10)
        C.limb(o - V((0, 0, 0.055)), o - V((0, 0, 0.1)), 0.03, 0.004, iron, sub=0, verts=8)
    # 목둘레의 까마귀 깃털과 가슴에 늘어뜨린 독약병
    raven, rnd = solid('raven', P['feather'], noise_scale=12, noise_mix=0.5, rough=0.38), random.Random(4)

    def feather(p, d, L, w):
        p, d = V(p), V(d).normalized()
        s = d.cross(V((0, 0, 1))).normalized()
        n = s.cross(d)
        pts = [p, p + d * L * 0.3 + s * w, p + d * L * 0.75 + s * w * 0.85 - n * L * 0.05, p + d * L - n * L * 0.12, p + d * L * 0.75 - s * w * 0.85 - n * L * 0.05, p + d * L * 0.3 - s * w]
        NM.mesh('feather', pts + [p + d * L * 0.4 + n * w * 0.35], [(0, 1, 6), (1, 2, 6), (2, 3, 6), (3, 4, 6), (4, 5, 6), (5, 0, 6)], raven, smooth=False).modifiers.new('S', 'SOLIDIFY').thickness = 0.004
    with B.rigid('chest'):
        for row, (rx, ry, z, L, m) in enumerate(((0.115, 0.165, nz - 0.005, 0.15, 24), (0.085, 0.105, nz + 0.05, 0.13, 20))):
            for i in range(m):
                a = (i + 0.5 * row) / m * W2 + rnd.uniform(-0.05, 0.05)
                if row and abs(math.atan2(math.sin(a), math.cos(a))) < 0.3:
                    continue
                feather((rx * math.cos(a), ry * math.sin(a), z), (math.cos(a), math.sin(a) * 1.1, -0.75 + 0.45 * row + rnd.uniform(-0.15, 0.15)), L * rnd.uniform(0.85, 1.2), 0.022)
        glass, cork, tox = solid('glass', (0.22, 0.25, 0.18), rough=0.12), solid('cork', (0.24, 0.15, 0.08), noise_scale=30), glow(solid('tox', P['tox'], rough=0.12), P['tox'], 0.12)
        arc = lambda a: V((0.2 * math.cos(a), 0.29 * math.sin(a), nz - 0.13 - 0.075 * math.cos(a * 1.25)))  # noqa: E731
        C.chain([arc((i / 14 - 0.5) * 2.5) for i in range(15)], [0.0085] * 15, band, joints=False)
        for i, a in enumerate((-0.95, -0.58, -0.2, 0.2, 0.6)):
            vial(arc(a) - V((0, 0, 0.022)), 0.125 + 0.02 * (i % 2), 0.024, tox if i % 2 == 0 else egg, glass, cork)
    with B.rigid('head'):
        for k in (-0.2, 0.16):   # 모자 띠에 꽂은 깃
            feather(c + V((0.0, -0.13, 0.03)), (-0.45 + k, -0.5, 1), 0.3 - abs(k) * 0.3, 0.042)
    return B


def censer(B, M, act, t):
    """향로는 늘 아래로 매달려 흔들린다"""
    c = B.rest['cens'][0]
    sw = {'walk': 16 * math.sin(W2 * t + 0.8), 'a1': K.keys([(0, (0,)), (0.42, (40,)), (0.6, (-20,)), (0.76, (-62,)), (0.88, (-20,)), (1, (0,))], t)[0]}.get(act, 0)
    M['cens'] = Matrix.Translation(M['handR'] @ c) @ K.rot('Y', sw) @ Matrix.Translation(-c)
    return M


PB = dict(root=(-0.02, 0, -0.03), pelvis=(6, 0, 0), belly=(10, 0, 0), chest=(14, 0, 0), neck=(4, 0, 0), head=(-22, 4, 0),
          hands={'L': (0.2, 0.27, 0.62), 'R': (0.3, -0.37, 0.74)}, elbows={'L': (-1, 0.35, 0), 'R': (-0.9, -0.3, -0.3)}, wrist={'L': (-16, 0, 0), 'R': (0, 0, 0)}, aim={'R': (0.0, -0.06, 1)},
          feet={'L': (0.1, 0.1, 0.07), 'R': (-0.1, -0.1, 0.07)})
plague_pose = biped(PB, [   # 향로 휘둘러 치기
    (0.42, dict(root=(-0.08, 0, 0.0), pelvis=(0, -10, 0), belly=(2, -8, 0), chest=(2, -16, 0), head=(-8, 28, 0), hands={'L': (0.34, 0.26, 0.86), 'R': (0.04, -0.4, 1.12)}, elbows={'L': (-0.6, 1, -0.3), 'R': (-0.2, -1, 0)}, aim={'R': (-0.45, -0.3, 0.85)})),
    (0.6, dict(root=(0.0, 0, -0.03), pelvis=(6, 2, 0), belly=(8, 2, 0), chest=(8, 4, 0), head=(-18, 0, 0), hands={'L': (0.28, 0.34, 0.8), 'R': (0.4, -0.34, 1.02)}, aim={'R': (0.35, -0.2, 0.9)})),
    (0.76, dict(root=(0.08, 0, -0.08), pelvis=(14, 10, 0), belly=(14, 8, 0), chest=(18, 14, 0), head=(-34, -18, 0), hands={'L': (0.02, 0.36, 0.72), 'R': (0.56, -0.1, 0.82)}, elbows={'L': (-1, 0.7, 0), 'R': (-0.1, -1, 0)}, aim={'R': (0.82, 0.06, 0.55)}, feet={'L': (0.24, 0.1, 0.07), 'R': (-0.16, -0.1, 0.07)})),
    (0.88, dict(root=(0.08, 0, -0.08), pelvis=(14, 10, 0), belly=(14, 8, 0), chest=(18, 12, 0), head=(-34, -16, 0), hands={'L': (0.02, 0.36, 0.7), 'R': (0.54, -0.08, 0.78)}, elbows={'L': (-1, 0.7, 0), 'R': (-0.1, -1, 0)}, aim={'R': (0.84, 0.1, 0.42)}, feet={'L': (0.24, 0.1, 0.07), 'R': (-0.16, -0.1, 0.07)})),
], stride=0.17, lift=0.07, width=0.1, arms=(0.1, 0.04), bob=0.016, twist=6, nod=4, fall=P_.fall_back, extra=censer)


# ───────────── 부패의 어머니 ─────────────
MOM = [(-0.98, 0, 0.17), (-0.78, 0, 0.29), (-0.5, 0, 0.37), (-0.2, 0, 0.37), (0.06, 0, 0.36), (0.24, 0, 0.47), (0.36, 0, 0.63), (0.5, 0, 0.66)]


def mother(P):
    """알 낳는 애벌레 여왕: 땅에 늘어진 희멀건 배, 주렁주렁 붙은 알, 작은 머리와 앞다리로 품은 알 하나"""
    r = P_.spine_rest(MOM)
    FEET = {0: (0.42, 0.13), 1: (0.36, 0.42), 2: (0.02, 0.55)}
    KNEE = {0: (0.34, 0.27, 0.44), 1: (0.34, 0.36, 0.5), 2: (0.08, 0.46, 0.52)}
    for i in range(3):
        for s, y in (('L', 1), ('R', -1)):
            a = V((0.24 - 0.07 * i, 0.09 * y, 0.45 - 0.03 * i))
            k = V((KNEE[i][0], KNEE[i][1] * y, KNEE[i][2]))
            e = V((FEET[i][0], FEET[i][1] * y, 0.42 if i == 0 else 0.01))
            r[f'l{i}{s}a'], r[f'l{i}{s}b'] = (a, k), (k, e)
    r['egg'] = ((0.45, 0, 0.36), (0.45, 0, 0.5))
    B = K.Body(r)
    sac = K.flesh_mat('sac', noise=5, mix=0.5, bump=0.7, rough=0.26, spec=0.55)
    chit = K.flesh_mat('chitin', noise=9, mix=0.5, bump=0.7, rough=0.3, spec=0.6)
    f, dk, pl = P['sac'], P['chitin'], P['plate']
    R = [0.14, 0.26, 0.36, 0.385, 0.32]
    n = 13
    for i in range(n):   # 출렁이는 마디
        t = i / (n - 1) * 3.999
        s, u = int(t), t % 1
        c = V(MOM[s]).lerp(V(MOM[s + 1]), u)
        rr = R[s] * (1 - u) + R[s + 1] * u
        rr *= 1 + 0.05 * math.sin(i * 2.1)
        B.ell(f's{s}', (c.x, 0, c.z - 0.02), (0.075, rr * 1.08, min(rr * 0.98, c.z + 0.03)), k=0.03, col=f if i % 2 else mul(f, 0.86))
        B.ell(f's{s}', (c.x, 0, c.z + rr * 0.86), (0.03, rr * 0.5, rr * 0.16), k=0.03, op='paint', col=pl)
    for i in range(9):   # 불거진 핏줄
        y = -0.36 + 0.09 * i
        B.path('s2', [(-0.62, y * 0.8, 0.37 + 0.33 * math.sqrt(max(0.04, 1 - (y / 0.4) ** 2)) * 0.9), (-0.42, y + 0.02, 0.37 + 0.37 * math.sqrt(max(0.04, 1 - (y / 0.42) ** 2)) * 0.9), (-0.24, y * 0.9, 0.37 + 0.36 * math.sqrt(max(0.04, 1 - (y / 0.42) ** 2)) * 0.9)], [0.003, 0.005, 0.003], k=0.022, col=P['vein'])
    o = B.build('sac', cell=0.0145, mat=sac, ao=(0.045, 0.95), ridge=(0.04, 0.4))
    stain(o, P['rot'], lambda p: 0.5 * np.clip(1.3 - p[:, 2] / 0.3, 0, 1) + 0.12, seed=6, f=9)
    L = B.last   # 등마루의 뻣뻣한 털
    v, nn = L['verts'], L['nor']
    L['fur'] = np.where((nn[:, 2] > 0.55) & (v[:, 0] > -0.85) & (np.sin(v[:, 0] * 31) > -0.2), 0.12, 0).astype(np.float32)
    B.tufts(420, lambda p: V((-0.5, p[1] * 2.2, 0.55)), K.flesh_mat('bristle', noise=9, mix=0.3, bump=0.2, rough=0.6), width=0.0055, col=P['plate'], dark=0.5, tip=1.6, jitter=0.22, lift=0.6, seed=8)
    # 가슴과 머리
    B.col = dk
    B.ell('s4', (0.14, 0, 0.43), (0.15, 0.155, 0.14), k=0.05)
    B.cone('s4', MOM[4], MOM[5], 0.17, 0.12, k=0.05)
    B.cone('s5', MOM[5], MOM[6], 0.1, 0.065, k=0.03)
    for i in range(4):
        c = V(MOM[4]).lerp(V(MOM[6]), 0.18 + i * 0.22)
        B.ell('s4' if i < 2 else 's5', c + V((-0.05, 0, 0.055)), (0.07, 0.135 - i * 0.018, 0.09), rot=(0, -45, 0), k=0.012, col=mul(dk, 1.3))
    H = V(MOM[6])
    B.ell('s6', H + V((0.06, 0, 0.03)), (0.115, 0.092, 0.095), k=0.03)
    B.cone('s6', H + V((0.1, 0, 0.0)), H + V((0.17, 0, -0.085)), 0.068, 0.038, k=0.03)
    for y in (1, -1):
        B.cone('s6', H + V((0.13, 0.02 * y, 0.075)), H + V((0.06, 0.085 * y, 0.09)), 0.02, 0.018, k=0.014, col=mul(dk, 1.5))
        B.ell('s6', H + V((0.137, 0.045 * y, 0.04)), (0.03, 0.026, 0.02), k=0.008, op='-')
    B.build('head', cell=0.0088, mat=chit, ao=(0.022, 0.9), ridge=(0.024, 0.7))
    jaw = solid('mandible', P['jaw'], rough=0.35)
    with B.rigid('s6'):
        for y in (1, -1):
            C.chain([H + V((0.14, 0.045 * y, -0.05)), H + V((0.215, 0.085 * y, -0.095)), H + V((0.265, 0.055 * y, -0.15)), H + V((0.265, 0.008 * y, -0.175))], [0.026, 0.021, 0.014, 0.002], jaw, joints=False)
            C.chain([H + V((0.1, 0.035 * y, 0.1)), H + V((0.17, 0.1 * y, 0.2)), H + V((0.26, 0.15 * y, 0.2)), H + V((0.33, 0.17 * y, 0.14))], [0.012, 0.009, 0.007, 0.003], jaw, joints=False)
            for k, (x, yy, z, rr) in enumerate(((0.137, 0.045, 0.04, 0.019), (0.112, 0.066, 0.058, 0.011), (0.152, 0.024, 0.062, 0.01))):
                C.eye(H + V((x, yy * y, z)), rr, P['eye'], 1.4)
    # 머리 뒤로 늘어진 껍질 (어머니의 두건)
    veil = K.flesh_mat('veil', noise=8, mix=0.5, bump=0.8, rough=0.5)
    B.col = mul(f, 0.72)
    a, b = V(MOM[5]), V(MOM[6])
    B.path('s5', [b + V((0.02, 0.0, 0.15)), b + V((-0.02, 0.12, 0.1)), b + V((-0.03, 0.175, -0.03)), a + V((-0.02, 0.21, -0.03))], [0.02, 0.022, 0.022, 0.012], k=0.02)
    B.path('s5', [b + V((0.02, 0.0, 0.15)), b + V((-0.02, -0.12, 0.1)), b + V((-0.03, -0.175, -0.03)), a + V((-0.02, -0.21, -0.03))], [0.02, 0.022, 0.022, 0.012], k=0.02)
    B.ell('s5', b + V((-0.05, 0, 0.02)), (0.075, 0.165, 0.14), rot=(0, -20, 0), k=0.03)
    B.ell('s5', a.lerp(b, 0.35) + V((-0.09, 0, 0.03)), (0.07, 0.2, 0.14), rot=(0, -35, 0), k=0.04)
    B.build('veil', cell=0.0105, mat=veil, ao=(0.024, 0.85), ridge=(0.022, 0.6))
    # 다리
    leg = solid('leg', dk, noise_scale=12, rough=0.35)
    for i in range(3):
        for s in 'LR':
            a, k = B.rest[f'l{i}{s}a']
            e = B.rest[f'l{i}{s}b'][1]
            q = 0.78 if i == 0 else 1.0
            with B.rigid(f'l{i}{s}a'):
                C.limb(a, k, 0.036 * q, 0.026 * q, leg, sub=0, verts=8)
                C.ball(k, 0.031 * q, leg, sub=0)
            with B.rigid(f'l{i}{s}b'):
                C.limb(k, k.lerp(e, 0.55), 0.026 * q, 0.019 * q, leg, sub=0, verts=8)
                C.limb(k.lerp(e, 0.55), e, 0.018 * q, 0.003, leg, sub=0, verts=6)
                C.limb(k.lerp(e, 0.5), k.lerp(e, 0.5) + V((0.02, 0.05 if s == 'L' else -0.05, 0.03)), 0.01, 0.001, leg, sub=0, verts=4)
    # 알
    egg = glow(solid('eggs', P['egg'], noise_scale=22, noise_mix=0.9, dark=0.3, rough=0.24, bump=0.5), P['egg'], 0.06)
    old = solid('eggs2', mul(P['egg'], 0.6), noise_scale=22, noise_mix=0.9, dark=0.3, rough=0.28, bump=0.5)
    rnd = random.Random(11)
    heaps = [(0, 0.5, -1.5), (1, 0.35, -1.75), (1, 0.8, -1.25), (2, 0.5, -1.7), (0, 0.8, 1.4), (1, 0.6, 1.6), (2, 0.4, 1.4), (1, 0.2, 0.15), (2, 0.1, -0.5)]
    for i in range(74):
        s, u, a0 = heaps[i % len(heaps)]
        u = min(0.98, max(0.02, u + rnd.gauss(0, 0.17)))
        c = V(MOM[s]).lerp(V(MOM[s + 1]), u)
        rr = R[s] * (1 - u) + R[s + 1] * u
        a = a0 + rnd.gauss(0, 0.2)
        p = V((c.x, math.sin(a) * rr * 1.03, max(0.03, c.z - 0.02 + math.cos(a) * min(rr * 0.94, c.z))))
        with B.rigid(f's{s}'):
            C.ball(p, rnd.uniform(0.024, 0.05), egg if i % 3 else old, scale=(1, 1, 1.18), sub=1)
    with B.rigid('egg'):
        C.ball((0.45, 0, 0.44), 0.1, egg, scale=(0.95, 0.95, 1.25), sub=1)
    # 등을 기어다니는 새끼 애벌레와 다리의 가시
    grub, hd = solid('grub', mul(f, 1.15), noise_scale=20, noise_mix=0.4, rough=0.3), solid('grubhead', P['jaw'], rough=0.3)
    for s, u, a0, turn in ((2, 0.75, -0.35, 0.5), (2, 0.1, -0.95, -0.6), (1, 0.45, -0.3, 0.8), (3, 0.35, -0.75, 0.3), (0, 0.75, -0.55, -0.4)):
        with B.rigid(f's{s}'):
            for i in range(6):
                k, a = u + (i - 2.5) * 0.085, a0 + 0.055 * turn * (i - 2.5) + 0.05 * math.sin(i * 1.4)
                k = min(1, max(0, k))
                c = V(MOM[s]).lerp(V(MOM[s + 1]), k)
                rr = (R[s] * (1 - k) + R[s + 1] * k) * 1.05
                p = V((V(MOM[s]).x + (V(MOM[s + 1]).x - V(MOM[s]).x) * (u + (i - 2.5) * 0.085), math.sin(a) * rr, c.z - 0.02 + math.cos(a) * rr * 0.97))
                C.ball(p, 0.037 - 0.004 * abs(i - 2), hd if i == 5 else grub, scale=(0.8, 1, 1), sub=1)
    for i in range(3):
        for s, y in (('L', 1), ('R', -1)):
            a, k = (V(x) for x in B.rest[f'l{i}{s}a'])
            e = V(B.rest[f'l{i}{s}b'][1])
            for bn, p, q, m in ((f'l{i}{s}a', a, k, 3), (f'l{i}{s}b', k, e, 5)):
                with B.rigid(bn):
                    for j in range(m):
                        c = p.lerp(q, 0.25 + 0.6 * j / m)
                        C.limb(c, c + V((0.03 * (-1) ** j, 0.042 * y, 0.03)), 0.0095, 0.001, leg, sub=0, verts=4)
    return B


def mother_pose(B, act, t):
    w = W2 * t
    pts = [V(p) for p in MOM]
    ph = w if act in ('walk', 'idle') else 0
    lift, fwd, nod = 0.0, 0.0, 0.0
    if act == 'a2':   # 배를 쥐어짜 뿜어낸다
        k = K.keys([(0, dict(l=0.0, f=0.0, n=0.0)), (0.45, dict(l=0.07, f=-0.1, n=-0.05)), (0.6, dict(l=0.08, f=-0.11, n=-0.05)), (0.74, dict(l=0.05, f=0.13, n=0.07)), (0.86, dict(l=0.03, f=0.11, n=0.05)), (1, dict(l=0.0, f=0.0, n=0.0))], t)
        lift, fwd, nod = k['l'], k['f'], k['n']
    elif act == 'a1':
        k = K.keys([(0, dict(l=0.0, f=0.0, n=0.0)), (0.42, dict(l=0.16, f=-0.12, n=0.08)), (0.6, dict(l=0.17, f=-0.12, n=0.08)), (0.76, dict(l=-0.06, f=0.16, n=-0.06)), (0.88, dict(l=-0.05, f=0.14, n=-0.05)), (1, dict(l=0.0, f=0.0, n=0.0))], t)
        lift, fwd, nod = k['l'], k['f'], k['n']
    elif act == 'death':
        q = t * t * (3 - 2 * t)
        lift, fwd, nod = -0.29 * q + 0.1 * math.sin(math.pi * min(1, t * 1.6)), 0.08 * q, -0.12 * q
    for i, f in ((4, 0.35), (5, 0.7), (6, 1.0), (7, 1.0)):
        pts[i] = pts[i] + V((fwd * f, 0.012 * math.sin(ph + 1), lift * f + 0.01 * math.sin(ph) + (nod if i == 7 else 0)))
    M = P_.spine_pose(B, pts)
    for i in range(4):   # 배가 물결치며 꿈틀거린다
        k = 0.035 * math.sin(ph - i * 1.1) if act in ('walk', 'idle') else (0.07 * math.sin(math.pi * t) * (1 if i % 2 else -0.6) if act != 'death' else 0)
        if act == 'a2':   # 꽁무니에서 머리 쪽으로 불룩한 물결이 밀려 올라온다
            k = 0.17 * math.sin(math.pi * min(1, t / 0.8)) * math.exp(-((i - 6.5 * t + 0.6) / 0.8) ** 2) - 0.05 * math.sin(math.pi * t)
        z = 1 - (0.6 * t * (2 - t) if act == 'death' else 0)
        c = V((MOM[i][0], 0, 0))
        M[f's{i}'] = M[f's{i}'] @ Matrix.Translation(c) @ Matrix.Diagonal((1, 1 + k + (0.16 * t if act == 'death' else 0), (1 + k) * z, 1)) @ Matrix.Translation(-c)
    for i in range(3):
        for s, y in (('L', 1), ('R', -1)):
            a, kn = B.rest[f'l{i}{s}a']
            e = B.rest[f'l{i}{s}b'][1]
            A = M['s4'] @ a
            tg = V(e) + (V((fwd, 0, lift)) if i == 0 else V((0, 0, 0)))
            k2, e2 = K.ik(A, tg, (kn - a).length, (e - kn).length, V((0.1, 0.8 * y, 0.9 if i else 0.1)))
            M[f'l{i}{s}a'] = K.swing(M['s4'], a, kn, A, k2)
            M[f'l{i}{s}b'] = K.swing(M[f'l{i}{s}a'], kn, e, k2, e2)
    M['egg'] = Matrix.Translation((fwd, 0.0, lift * 0.9))
    return M


E_YEL, E_ORG, E_RED = A1.E_YEL, A1.E_ORG, A1.E_RED
MOBS = {
    'toad_sub': D(make=toad, pose=toad_pose, tall=92, face=math.radians(-16), frame=(300, 230, 80), anims=ANIMS,
                  pal=D(flesh=(0.1, 0.115, 0.05), belly=(0.34, 0.3, 0.17), wart=(0.2, 0.15, 0.055), dirt=(0.05, 0.05, 0.02), moss=(0.11, 0.15, 0.03), bark=(0.12, 0.085, 0.055), reed=(0.17, 0.17, 0.06), cap=(0.36, 0.15, 0.05), baby=(0.26, 0.2, 0.09), pus=(0.62, 0.52, 0.13), eye=(0.95, 0.5, 0.06))),
    'plague_sub': D(make=plague, pose=plague_pose, tall=126, frame=(300, 260, 80), anims=ANIMS,
                    pal=D(coat=(0.06, 0.056, 0.044), mask=(0.62, 0.51, 0.34), hat=(0.04, 0.036, 0.03), boots=(0.05, 0.036, 0.026), mud=(0.06, 0.05, 0.022), brass=(0.32, 0.2, 0.07), strap=(0.1, 0.055, 0.03), egg=(0.5, 0.36, 0.12), wood=(0.13, 0.085, 0.05), iron=(0.07, 0.066, 0.06), smoke=(0.45, 0.8, 0.12), feather=(0.028, 0.03, 0.042), tox=(0.32, 0.6, 0.07), eye=(0.75, 0.85, 0.15))),
    'mother_sub': D(make=mother, pose=mother_pose, tall=97, face=math.radians(16), frame=(320, 230, 90), anims=ANIMS,
                    pal=D(sac=(0.62, 0.52, 0.37), chitin=(0.085, 0.05, 0.032), plate=(0.16, 0.085, 0.05), vein=(0.26, 0.1, 0.09), rot=(0.11, 0.1, 0.04), jaw=(0.16, 0.075, 0.03), egg=(0.5, 0.25, 0.06), eye=E_ORG)),
}
