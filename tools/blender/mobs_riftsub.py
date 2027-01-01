# 균열 준보스: 균열에 삼켜진 모습 (유저 2027-01-01: 필드보다 크고 어둡게, 몸의 금에서 보랏빛이 새어 나오게).
# 모양·자세는 mobs_sub_moves 그대로 쓰고 재질만 바꾼다. 금은 점마다 적어 둔 처음 자리(rest)로 그려서 움직여도 몸에 붙어 있다.
import math
import random

import bpy
import numpy as np
from mathutils import Vector

import mobs_sub_moves as SM

V = Vector
D = dict
EDGE, MID, CORE = (0.03, 0.002, 0.11), (0.1, 0.008, 0.36), (0.25, 0.05, 0.68)   # 금 가장자리 → 가장 깊은 곳


def rests(B):
    """딱딱한 것(무기·장식)에도 처음 자리를 적는다"""
    for o, bone, mw in B.rigids:
        me = o.data
        if not hasattr(me, 'vertices') or 'rest' in me.attributes:
            continue
        n = len(me.vertices)
        co = np.empty(n * 3, np.float32)
        me.vertices.foreach_get('co', co)
        m = np.array(mw, np.float32)
        a = me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT')
        a.data.foreach_set('vector', (co.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]).astype(np.float32).ravel())


def crack_group(cuts, seed, spots=()):
    """처음 자리 → (빛 0~1, 둘레가 탄 정도 0~1). cuts = [(점들, 너비, 보는 쪽 축, 그 축의 한계)].
    금은 저절로 퍼지는 무늬가 아니라 정해 준 선만: 여기저기 번지면 과하다 (유저 2027-01-01 "좀 과하지않아???")"""
    g = bpy.data.node_groups.new('cracks', 'ShaderNodeTree')
    g.interface.new_socket('Glow', in_out='OUTPUT', socket_type='NodeSocketFloat')
    g.interface.new_socket('Burn', in_out='OUTPUT', socket_type='NodeSocketFloat')
    N, L = g.nodes, g.links

    def node(kind, **kw):
        n = N.new('ShaderNode' + kind)
        for k, v in kw.items():
            if k in n.inputs:
                n.inputs[k].default_value = v
            else:
                setattr(n, k, v)
        return n

    def math_(op, a, b=None, c=None, clamp=False):
        n = node('Math', operation=op, use_clamp=clamp)
        for i, x in enumerate((a, b, c)):
            if x is None:
                continue
            if isinstance(x, (int, float)):
                n.inputs[i].default_value = x
            else:
                L.new(x, n.inputs[i])
        return n.outputs[0]

    def step(x, lo, hi):
        t = math_('DIVIDE', math_('SUBTRACT', x, lo), math_('SUBTRACT', hi, lo), clamp=True)
        return math_('MULTIPLY', math_('MULTIPLY', t, t), math_('SUBTRACT', 3.0, math_('MULTIPLY', t, 2.0)))
    at = node('Attribute', attribute_name='rest')
    mv = node('VectorMath', operation='ADD')
    L.new(at.outputs['Vector'], mv.inputs[0])
    mv.inputs[1].default_value = (seed * 1.37, seed * 0.71, seed * 2.13)
    xyz = node('SeparateXYZ')
    L.new(at.outputs['Vector'], xyz.inputs[0])

    def wobble(scale, amt):   # 선이 자로 그은 듯하지 않게
        n = node('TexNoise', Scale=scale, Detail=3.0)
        L.new(mv.outputs[0], n.inputs['Vector'])
        c = node('SeparateColor')
        L.new(n.outputs['Color'], c.inputs[0])
        return [math_('MULTIPLY', math_('SUBTRACT', c.outputs[i], 0.5), amt) for i in (0, 1)]
    w1, w2 = wobble(7.0, 0.11), wobble(26.0, 0.035)
    glow = burn = None
    for pts, width, axis, lim in cuts:
        u, v = [xyz.outputs[i] for i in range(3) if i != axis]
        u = math_('ADD', u, math_('ADD', w1[0], w2[0]))
        v = math_('ADD', v, math_('ADD', w1[1], w2[1]))
        lens = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
        tot, run, edge = sum(lens), 0.0, None
        for (p, q), ln in zip(zip(pts, pts[1:]), lens):
            du, dv = q[0] - p[0], q[1] - p[1]
            t = math_('DIVIDE', math_('ADD', math_('MULTIPLY', math_('SUBTRACT', u, p[0]), du), math_('MULTIPLY', math_('SUBTRACT', v, p[1]), dv)), ln * ln, clamp=True)
            x = math_('SUBTRACT', u, math_('ADD', p[0], math_('MULTIPLY', t, du)))
            y = math_('SUBTRACT', v, math_('ADD', p[1], math_('MULTIPLY', t, dv)))
            d = math_('SQRT', math_('ADD', math_('MULTIPLY', x, x), math_('MULTIPLY', y, y)))
            s = math_('DIVIDE', math_('ADD', run, math_('MULTIPLY', t, ln)), tot)     # 처음 0 → 끝 1
            taper = math_('MULTIPLY', math_('MULTIPLY', s, math_('SUBTRACT', 1.0, s)), 4.0)
            e = math_('SUBTRACT', math_('MULTIPLY', taper if width > 0.07 else math_('SQRT', taper), width), d)  # 벌어진 안쪽이면 +
            edge = e if edge is None else math_('MAXIMUM', edge, e)
            run += ln
        o = xyz.outputs[axis]
        side = 1.0 if lim is None else step(o, lim - 0.03, lim + 0.03) if lim >= 0 else step(math_('MULTIPLY', o, -1.0), -lim - 0.03, -lim + 0.03)
        # 입술은 까맣게 타고, 안으로 들어갈수록 깊은 보랏빛이 비친다
        if width > 0.07:   # 뻥 뚫린 상처: 테두리만 타오르고, 안은 별이 뜬 균열 속
            deep = step(edge, 0.006, 0.022)
            rim = math_('MULTIPLY', step(edge, -0.003, 0.006), math_('SUBTRACT', 1.0, deep))
            star = node('TexNoise', Scale=47.0, Detail=1.5)
            L.new(mv.outputs[0], star.inputs['Vector'])
            near = math_('SUBTRACT', 1.0, step(edge, 0.012, 0.05))
            inner = math_('ADD', math_('ADD', 0.02, math_('MULTIPLY', near, 0.26)), math_('MULTIPLY', step(star.outputs['Fac'], 0.69, 0.76), 0.85))
            gl = math_('MULTIPLY', math_('MAXIMUM', math_('MULTIPLY', rim, 0.95), math_('MULTIPLY', deep, inner)), side)
        else:
            gl = math_('MULTIPLY', step(edge, 0.002, width * 0.95), math_('MULTIPLY', side, min(1.0, 0.5 + width * 11)))   # 잔금은 덜 밝게
        bn = math_('MULTIPLY', step(edge, -0.012 - width, -0.006), side)
        glow = gl if glow is None else math_('MAXIMUM', glow, gl)
        burn = bn if burn is None else math_('MAXIMUM', burn, bn)
    for c, r in spots:   # 눈빛이 눈구멍 둘레 살갗에 번진 것
        d = node('VectorMath', operation='DISTANCE')
        L.new(at.outputs['Vector'], d.inputs[0])
        d.inputs[1].default_value = c
        glow = math_('MAXIMUM', glow, math_('MULTIPLY', math_('SUBTRACT', 1.0, step(d.outputs['Value'], r * 0.3, r)), 0.36))
    out = N.new('NodeGroupOutput')
    L.new(glow, out.inputs['Glow'])
    L.new(burn, out.inputs['Burn'])
    return g


def joint(B, k, d=(0, 0, 0), t=0.5):
    """몸의 한 곳: 뼈 k 의 t 자리에서 d 만큼"""
    a, b = B.rest[k][0], B.rest[k][1]
    return tuple(V(a).lerp(V(b), t) + V(d))


def violet_eyes(B, k, slit=0.6):
    """눈을 k 배로 키우고 (폰에서는 눈이 두어 점이라 작으면 색이 안 보인다) 자리와 크기를 돌려준다"""
    out = []
    for o, bone, mw in B.rigids:
        me = o.data
        if not (hasattr(me, 'vertices') and me.materials and me.materials[0] and me.materials[0].name.split('.')[0] == 'eye'):
            continue
        c = sum((v.co for v in me.vertices), V()) / len(me.vertices)
        for v in me.vertices:
            d = (v.co - c) * k
            d.z *= slit
            v.co = c + d
        out.append((tuple(mw @ c), max((mw @ v.co - mw @ c).length for v in me.vertices)))
    return out


def violet(nt, src, lo=0.0, hi=1.0, deep=False):
    """어떤 색이든 밝기만 남겨 보라로. 어두운 곳은 거의 검게. deep = 빛이 아닌 물건 색 (얼음·독)"""
    N, L = nt.nodes, nt.links
    ramp = N.new('ShaderNodeValToRGB')
    r = ramp.color_ramp
    r.elements[0].position, r.elements[0].color = lo, (*(0.006, 0.003, 0.014), 1)
    r.elements[1].position, r.elements[1].color = hi, (*((0.3, 0.16, 0.62) if deep else (0.3, 0.085, 0.82)), 1)
    r.elements.new(lo + (hi - lo) * 0.5).color = (*((0.06, 0.02, 0.17) if deep else (0.075, 0.008, 0.3)), 1)
    if hasattr(src, 'links'):
        L.new(src, ramp.inputs['Fac'])
    else:
        ramp.inputs['Fac'].default_value = 0.3 * src[0] + 0.6 * src[1] + 0.1 * src[2]
    return ramp.outputs['Color']


def swallow(B, cuts, seed=1, dark=0.62, sat=0.68, power=0.62, eyes=1.1, eye=1.9, halo=2.3, hue=(), keep=()):
    """다 만든 몸을 균열에 삼켜진 모습으로: 색은 어둡게 가라앉히고, 금에서 빛이 샌다"""
    rests(B)
    grp = crack_group(cuts(B) if callable(cuts) else cuts, seed, [(c, r * halo) for c, r in violet_eyes(B, eye)])
    for m in bpy.data.materials:
        nt = m.node_tree
        if not nt:
            continue
        kind = m.name.split('.')[0]
        if kind in keep and kind.startswith(('eye', 'glow')):   # 제 불빛을 지키는 불꽃
            continue
        if kind.startswith(('eye', 'glow')):
            for n in [n for n in nt.nodes if n.type == 'EMISSION']:
                if n.inputs['Color'].links:   # 불꽃: 밝기는 그대로, 색만 보라
                    k = n.inputs['Color'].links[0].from_socket
                    nt.links.new(violet(nt, k, 0.2, 1.15), n.inputs['Color'])
                elif kind != 'eye':
                    n.inputs['Color'].default_value = (0.17, 0.02, 0.9, 1)
                    n.inputs['Strength'].default_value *= 0.8
                else:
                    n.inputs['Color'].default_value = (0.17, 0.02, 0.9, 1)
                    n.inputs['Strength'].default_value = eyes
            continue
        bs = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if not bs:
            continue
        N, L = nt.nodes, nt.links
        base = bs.inputs['Base Color']
        hsv = N.new('ShaderNodeHueSaturation')
        hsv.inputs['Saturation'].default_value, hsv.inputs['Value'].default_value = sat, dark
        if base.links:
            L.new(base.links[0].from_socket, hsv.inputs['Color'])
        else:
            hsv.inputs['Color'].default_value = base.default_value
        tint = N.new('ShaderNodeMix')
        tint.data_type, tint.blend_type = 'RGBA', 'MULTIPLY'
        tint.inputs['Factor'].default_value = 1
        tint.inputs[7].default_value = (0.92, 0.84, 1.12, 1)
        if kind in hue:   # 얼음·독·알: 그 물건 전체가 균열의 빛깔
            L.new(violet(nt, base.links[0].from_socket if base.links else list(base.default_value), 0.0, 0.75, True), tint.inputs[6])
        else:
            L.new(hsv.outputs[0], tint.inputs[6])
        c = N.new('ShaderNodeGroup')
        c.node_tree = grp
        burn = N.new('ShaderNodeMix')
        burn.data_type = 'RGBA'
        burn.inputs[7].default_value = (0.012, 0.006, 0.02, 1)
        L.new(c.outputs['Burn'], burn.inputs['Factor'])
        L.new(tint.outputs[2], burn.inputs[6])
        L.new(burn.outputs[2], base)
        sp = bs.inputs['Specular IOR Level']   # 뚫린 속은 빛을 되쏘지 않는다 (안 그러면 살갗에 선만 그은 것 같다)
        if not sp.links:
            dull = N.new('ShaderNodeMath')
            dull.operation = 'MULTIPLY_ADD'
            dull.inputs[1].default_value, dull.inputs[2].default_value = -sp.default_value, sp.default_value
            L.new(c.outputs['Burn'], dull.inputs[0])
            L.new(dull.outputs[0], sp)
        ramp = N.new('ShaderNodeValToRGB')
        r = ramp.color_ramp
        r.elements[0].position, r.elements[0].color = 0.0, (*EDGE, 1)
        r.elements[1].position, r.elements[1].color = 1.0, (*CORE, 1)
        r.elements.new(0.5).color = (*MID, 1)
        glow = c.outputs['Glow']
        es = bs.inputs['Emission Strength']
        if keep and (es.links or es.default_value > 0):   # 용암은 그대로 타고, 찢어진 데만 보라
            ec = bs.inputs['Emission Color']
            L.new(glow, ramp.inputs['Fac'])
            wound, mc, st, mx = N.new('ShaderNodeMath'), N.new('ShaderNodeMix'), N.new('ShaderNodeMath'), N.new('ShaderNodeMath')
            wound.operation, wound.use_clamp = 'MULTIPLY', True
            wound.inputs[1].default_value = 4
            L.new(glow, wound.inputs[0])
            mc.data_type = 'RGBA'
            if ec.links:
                L.new(ec.links[0].from_socket, mc.inputs[6])
            else:
                mc.inputs[6].default_value = ec.default_value
            L.new(ramp.outputs['Color'], mc.inputs[7])
            L.new(wound.outputs[0], mc.inputs['Factor'])
            L.new(mc.outputs[2], ec)
            st.operation, mx.operation = 'MULTIPLY', 'MAXIMUM'
            st.inputs[1].default_value = power
            L.new(glow, st.inputs[0])
            L.new(st.outputs[0], mx.inputs[0])
            if es.links:
                L.new(es.links[0].from_socket, mx.inputs[1])
            else:
                mx.inputs[1].default_value = es.default_value
            L.new(mx.outputs[0], es)
            continue
        if es.links or kind in hue and es.default_value > 0:   # 원래 빛나던 금(용암·심장 핏줄)도 보라로
            mx = N.new('ShaderNodeMath')
            mx.operation = 'MAXIMUM'
            old = N.new('ShaderNodeMath')
            old.operation, old.use_clamp = 'MULTIPLY', True
            old.inputs[1].default_value = 0.8
            if es.links:
                L.new(es.links[0].from_socket, old.inputs[0])
            else:
                old.inputs[0].default_value = es.default_value * 2
            L.new(glow, mx.inputs[0])
            L.new(old.outputs[0], mx.inputs[1])
            glow = mx.outputs[0]
        L.new(glow, ramp.inputs['Fac'])
        L.new(ramp.outputs['Color'], bs.inputs['Emission Color'])
        st = N.new('ShaderNodeMath')
        st.operation = 'MULTIPLY'
        st.name = 'crack_power'
        st.inputs[1].default_value = power
        L.new(glow, st.inputs[0])
        L.new(st.outputs[0], bs.inputs['Emission Strength'])
    return B


def rift(name, boss, cuts, big=1.0, **kw):
    """mobs_sub_moves 의 묶음 → 균열판"""
    S = SM.MOBS[name]
    return {**S, 'make': lambda P: swallow(S['make'](P), cuts, **kw), 'boss': boss + 'Rift', 'tall': S['tall'] * big}


def gash(c, lines, axis=0, lim=0.0):
    """c 를 가운데로 한 금들: lines = [(너비, (가로, 세로), …)]"""
    o = [c[i] for i in range(3) if i != axis]
    return [([(o[0] + a, o[1] + b) for a, b in L[1:]], L[0], axis, lim) for L in lines]


def blade(B):
    """식칼의 이 빠진 자리에서 올라간 금 한 줄과 잔가지"""
    w, e = B.rest['handR'][:2]
    g = w + (e - w).normalized() * 0.096
    return gash(tuple(g + V((0.16, 0, 0.075))), [
        (0.015, (0.18, -0.31), (0.23, -0.2), (0.2, -0.12), (0.29, -0.02)),
        (0.011, (0.23, -0.2), (0.33, -0.17), (0.4, -0.2))], axis=1, lim=g.y + 0.06)



def tear(c, pts, w, axis=0, lim=0.0, n=7, seed=1, reach=0.17):
    """찢어진 상처 하나(pts, 너비 w)와 둘레로 뻗는 잔금 n 개. 잔금은 상처 가장자리에서 바깥으로"""
    R = random.Random(seed)
    out = [(w, *pts)]
    a, b = pts[0], pts[-1]
    ang = math.atan2(b[1] - a[1], b[0] - a[0])
    for e, s in ((a, math.pi), (b, 0.0)):     # 양 끝이 더 찢어져 나간다
        p, L = [(e[0] - math.cos(ang + s) * 0.03, e[1] - math.sin(ang + s) * 0.03)], ang + s
        for k in range(3):
            L += R.uniform(-0.5, 0.5)
            q = reach * R.uniform(0.3, 0.5)
            p.append((p[-1][0] + math.cos(L) * q, p[-1][1] + math.sin(L) * q))
        out.append((0.018, *p))
    for i in range(n):
        t = (i + R.uniform(0.25, 0.75)) / n * (len(pts) - 1)
        k = min(int(t), len(pts) - 2)
        u = t - k
        x, y = (pts[k][j] * (1 - u) + pts[k + 1][j] * u for j in (0, 1))
        side = 1 if i % 2 else -1
        L = ang + side * math.pi / 2 + R.uniform(-0.5, 0.5)
        g = (i + 0.5) / n
        q = w * 4 * g * (1 - g) * 0.75
        p = [(x + math.cos(ang + side * math.pi / 2) * q, y + math.sin(ang + side * math.pi / 2) * q)]
        for k in range(3):
            d = reach * R.uniform(0.25, 0.5)
            p.append((p[-1][0] + math.cos(L) * d, p[-1][1] + math.sin(L) * d))
            L += R.uniform(-0.7, 0.7)
        out.append((R.uniform(0.011, 0.017), *p))
    return gash(c, out, axis, lim)


MOBS = {
    # 배를 비스듬히 가른 상처에서 잔금이 가슴·어깨 쪽과 앞치마로 뻗고, 식칼에도 한 줄
    'butcher_rift': rift('butcher_sub', 'butcher', lambda B: gash(joint(B, 'belly'), [
        (0.115, (-0.22, 0.17), (-0.07, 0.05), (0.06, 0.01), (0.2, -0.13)),
        (0.018, (-0.2, 0.15), (-0.25, 0.19), (-0.3, 0.26)),
        (0.016, (0.16, -0.09), (0.2, -0.16), (0.19, -0.24)),
        (0.016, (-0.08, 0.0), (-0.1, -0.07), (-0.16, -0.1), (-0.17, -0.22)),
        (0.017, (0.05, 0.08), (0.08, 0.13), (0.15, 0.16), (0.17, 0.27)),
        (0.014, (-0.1, 0.12), (-0.12, 0.2), (-0.18, 0.28), (-0.17, 0.38)),
        (0.012, (0.08, 0.13), (0.02, 0.19), (0.03, 0.27)),
        (0.013, (0.08, -0.05), (0.07, -0.14), (0.1, -0.23)),
        (0.01, (-0.1, -0.07), (-0.04, -0.12), (-0.03, -0.17))]) + blade(B)),
    # 늑대 군주: 옆구리가 갈비뼈를 따라 찢어졌다
    'wolf_rift': rift('wolf_sub', 'wolfLord', lambda B: tear((0, 0, 0.62), [(-0.3, 0.1), (-0.1, 0.03), (0.06, 0.0), (0.22, -0.1)], 0.085, 1, -0.02, seed=3), eye=1.5),
    # 썩은 마녀: 솥과 국자 안이 균열. 옷자락도 한 줄 찢어짐
    'witch_rift': rift('witch_sub', 'witch', lambda B: tear((0, 0, 0.6), [(-0.1, 0.16), (-0.02, 0.05), (0.02, -0.08), (0.1, -0.22)], 0.075, 0, 0.02, seed=5, reach=0.13), hue=('goo', 'redgoo', 'glass'), eye=1.6),
    # 거대 두꺼비: 등의 그루터기 밑에서 주둥이까지 머리가 세로로 갈라졌다
    'toad_rift': rift('toad_sub', 'giantToad', lambda B: tear((0, 0, 0), [(-0.06, -0.02), (0.1, -0.03), (0.22, 0.01), (0.38, 0.0)], 0.1, 2, 0.28, n=4, seed=2, reach=0.13), eye=1.0, halo=1.3, eyes=0.75),
    # 역병 군주: 가슴에서 허리까지. 허리에 찬 병도 보라
    'plague_rift': rift('plague_sub', 'plagueLord', lambda B: tear((0, -0.12, 0.66), [(0.03, 0.34), (-0.03, 0.14), (0.02, -0.04), (-0.02, -0.34)], 0.085, 0, None, seed=4, reach=0.14), hue=('tox', 'eggsac'), eye=1.3),
    # 부패의 어머니: 알이 모두 보랏빛, 옆구리가 찢어짐
    'mother_rift': rift('mother_sub', 'rotMother', lambda B: tear((-0.35, 0, 0.36), [(-0.32, 0.06), (-0.1, 0.02), (0.1, 0.02), (0.32, -0.05)], 0.1, 1, -0.05, seed=6, reach=0.2), hue=('eggs',), eye=1.3),
    # 미라 왕: 가슴에서 배로 붕대가 터지고, 황금 가면에 금
    'mummy_rift': rift('mummy_sub', 'mummyKing', lambda B: tear((0, -0.11, 0.6), [(0.04, 0.3), (-0.03, 0.12), (0.03, -0.04), (-0.02, -0.28)], 0.085, 0, 0.0, seed=7, reach=0.13) + gash((0, 0, 1.4), [(0.014, (-0.07, 0.11), (-0.04, 0.04), (-0.06, -0.02), (-0.03, -0.1)), (0.011, (-0.04, 0.04), (0.02, 0.05), (0.05, 0.1))], 0, 0.05), eye=1.7),
    # 스카라브: 등딱지 가운데가 쩍 벌어졌다
    'scarab_rift': rift('scarab_sub', 'giantScarab', lambda B: tear((0, -0.12, 0), [(-0.46, 0.03), (-0.28, -0.02), (-0.1, 0.02), (0.12, -0.02)], 0.11, 2, 0.24, seed=8, reach=0.18), eye=1.6),
    # 모래 마녀: 드러난 허리가 뚫림
    'sandwitch_rift': rift('sandwitch_sub', 'sandWitch', lambda B: tear((0, 0, 0.8), [(-0.09, 0.22), (-0.02, 0.08), (0.02, -0.02), (0.08, -0.2)], 0.085, 0, 0.0, seed=9, reach=0.15), eye=1.5),
    # 설인 왕: 가슴털 사이로 깊은 상처, 몸에 박힌 얼음이 보라
    'yeti_rift': rift('yeti_sub', 'yetiKing', lambda B: tear((0, -0.04, 0.66), [(-0.1, 0.2), (-0.02, 0.06), (0.02, -0.08), (0.08, -0.3)], 0.12, 0, 0.05, n=4, seed=10, reach=0.15), hue=('ice', 'iceb'), eye=1.5),
    # 빙결 늑대: 얼음 가시가 보라, 어깨가 찢어짐
    'icewolf_rift': rift('icewolf_sub', 'frostWolf', lambda B: tear((0.1, 0, 0.6), [(-0.2, -0.1), (-0.06, 0.0), (0.06, 0.04), (0.22, 0.14)], 0.075, 1, -0.02, seed=11), hue=('ice', 'iceb'), eye=1.5),
    # 얼음 심장: 심장이 세로로 벌어지고 핏줄과 얼음이 보라
    'heart_rift': rift('heart_sub', 'iceHeart', lambda B: tear((0, 0, 0.8), [(-0.12, 0.18), (-0.03, 0.06), (0.02, -0.05), (0.1, -0.2)], 0.1, 0, 0.0, n=5, seed=12, reach=0.14), hue=('ice', 'iceb', 'icec')),
    # 지옥문 수문장: 들고 있는 문이 균열로 가는 문이 됐다
    'gate_rift': rift('gate_sub', 'gatekeeper', lambda B: tear((0, 0.3, 0.5), [(-0.06, 0.3), (0.02, 0.1), (-0.03, -0.06), (0.05, -0.3)], 0.12, 0, 0.3, seed=13, reach=0.16), eye=1.25, halo=1.9),
    # 불의 군주: 용암과 왕관은 제 빛깔로 타고, 몸을 감싼 불꽃과 눈과 가슴의 상처만 보라 (유저 2027-01-01: 다 보라로 가는 거야???)
    'fire_rift': rift('fire_sub', 'fireLord', lambda B: tear((0, 0, 0.9), [(-0.16, 0.14), (-0.05, 0.04), (0.05, 0.0), (0.16, -0.14)], 0.085, 0, 0.0, n=5, seed=14), keep=('eyeflameb', 'eyeember'), eye=1.2, power=0.5),
    # 악마 마녀: 옷 앞섶이 세로로 벌어지고 뿔 사이 촛불이 보라
    'dwitch_rift': rift('dwitch_sub', 'demonWitch', lambda B: tear((0, 0, 0.78), [(-0.05, 0.26), (0.02, 0.1), (-0.02, -0.06), (0.04, -0.34)], 0.085, 0, 0.0, seed=15, reach=0.15), eye=1.7),
}
