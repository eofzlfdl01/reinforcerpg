# 그림 읽고 쓰기 도구 (손 자리 계산용)
import os; W = os.environ['WEAPON_FIT_DIR'].rstrip('/') + '/'  # 작업 폴더: 이 폴더의 파일 + old/ (예전 무기 그림)
import bpy, json, os, numpy as np
ROOT = W + 'old/'
def load(p):
    im = bpy.data.images.load(p); im.colorspace_settings.name = 'Non-Color'; w, h = im.size
    a = np.zeros(w * h * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)[::-1].copy()
def save(p, a):
    h, w = a.shape[:2]; im = bpy.data.images.new('o', w, h, alpha=True); im.colorspace_settings.name = 'Non-Color'
    im.pixels.foreach_set(a[::-1].astype(np.float32).ravel()); im.filepath_raw = p; im.file_format = 'PNG'; im.save()
def atlas(n, root=ROOT): return load(root + n + '.png'), json.load(open(root + n + '.json'))['frames']
def frame(at, f):
    px, fr = at; r = fr[f]; ss = r['sourceSize']; o = np.zeros((ss['h'], ss['w'], 4), np.float32); b, s = r['frame'], r['spriteSourceSize']
    o[s['y']:s['y'] + b['h'], s['x']:s['x'] + b['w']] = px[b['y']:b['y'] + b['h'], b['x']:b['x'] + b['w']]; return o
def over(a, b):
    k = b[..., 3:]; o = a.copy(); o[..., :3] = a[..., :3] * (1 - k) + b[..., :3] * k; return o
def bg(h, w, c=0.17):
    o = np.ones((h, w, 4), np.float32); o[..., :3] = c; return o
