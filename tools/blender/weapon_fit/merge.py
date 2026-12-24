# 3단계: 합쳐서 weapon_poses.json 과 art_src/heroes/hold_* 로. 활은 이 뒤에 쏘는 방향·시위 자리(nock, pull)를 손으로 맞춤
import os; W = os.environ['WEAPON_FIT_DIR'].rstrip('/') + '/'  # 작업 폴더: 이 폴더의 파일 + old/ (예전 무기 그림)
import sys, os, json, pickle, glob; pass
sys.path.insert(0,os.path.join(os.getcwd(), 'tools', 'blender')); import weapon_skin as K
out={}
for cls,pre in (('berserker','bz'),('archer','ar')):
    out[cls]={}
    for tags,suf in ((('a','b','c','d'),''),(('p',),'_p')):
        H=[]
        for t in tags:
            f=W+f'fin_{pre}_{t}'
            if os.path.exists(f+'.json'): out[cls].update(json.load(open(f+'.json'))); H+=pickle.load(open(f+'.pkl','rb'))
        if H: K.pack(f'hold_{cls}{suf}',H,os.path.join(K.REPO,'art_src','heroes'))
s='{\n'+',\n'.join(f' "{c}": {{\n'+',\n'.join(f'  "{k}": '+json.dumps(v,separators=(',',':')) for k,v in d.items())+'\n }' for c,d in out.items())+'\n}\n'
open(os.path.join(K.HERE,'weapon_poses.json'),'w').write(s); print({c:len(d) for c,d in out.items()})
