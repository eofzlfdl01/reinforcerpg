# 균열 준보스의 금에서 새는 빛: 다 찍은 그림에서 보랏빛이 짙은 점만 골라 둘레로 번지게 한다 (묶을 때 mobs.py pack_boss 가 부른다)
import numpy as np


def blur(x, r):
    k = np.exp(-np.arange(-3 * r, 3 * r + 1) ** 2 / (2 * r * r)).astype(np.float32)
    k /= k.sum()
    for ax in (0, 1):
        pad = [(0, 0), (0, 0)]
        pad[ax] = (3 * r, 3 * r)
        p = np.pad(x, pad)
        out = np.zeros_like(x)
        for i, w in enumerate(k):
            out += w * (p[i:i + x.shape[0]] if ax == 0 else p[:, i:i + x.shape[1]])
        x = out
    return x


def bloom(a, amt=0.6):
    """a = 곧은 알파 (세로, 가로, 4)"""
    b = np.clip((a[..., 2] - a[..., 1] * 1.25 - 0.16) * 2.2, 0, 1) * a[..., 3]
    g = np.clip((blur(b, 3) * 0.75 + blur(b, 9) * 0.9) * amt, 0, 0.75)
    out, al = a.copy(), a[..., 3]
    na = al + (1 - al) * g * 0.8
    pm = a[..., :3] * al[..., None] + g[..., None] * np.array([0.42, 0.13, 0.95], np.float32) * (0.3 + 0.7 * (1 - al[..., None]))
    out[..., :3] = np.where(na[..., None] > 1e-3, pm / np.maximum(na[..., None], 1e-3), 0)
    out[..., 3] = na
    return np.clip(out, 0, 1)
