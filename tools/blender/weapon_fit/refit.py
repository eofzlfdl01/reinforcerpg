# 2단계: 잘 안 맞은 장면만 다시, 지팡이는 위아래도 맞춤
import os
# 잘 안 맞은 장면만 더 꼼꼼히 다시: -- <직업> <w|off> <종류> <이름> <장면,…|all>   (지팡이는 밝은 별 머리 쪽으로 위아래도 맞춤)
src=open(os.environ['WEAPON_FIT_DIR'].rstrip('/') + '/fit2.py',encoding='utf8').read().split('\ndef hold(')[0]
import sys, json
W=os.environ['WEAPON_FIT_DIR'].rstrip('/') + '/'; a=sys.argv
if a[-1]=='all': a[-1]=','.join(json.load(open(W+f'g_{a[-2]}.json')))
exec(src)
G=json.load(open(W+f'g_{NAME}.json')); F2=np.diag([1.,-1,-1])
def cue(vs,R,P):
    s=0
    for v in vs:
        c=K.frame(AT[4],v.n); q=(c[...,:3].min(-1)>.8)&(c[...,3]>.8)
        if q.sum()<12: continue
        ys,xs=np.nonzero(q); m=np.array([xs.mean(),ys.mean()])
        f=lambda z:np.array([O[0]+S*(v.C@(R[:,2]*z+P))[0],O[1]-S*(v.C@(R[:,2]*z+P))[1]])
        s+=(np.linalg.norm(m-f(-.8))-np.linalg.norm(m-f(.85)))
    return s
fl=0; keys=list(G)
for s in SEL:
    vs=[View(n,y) for n,y in K.views(s,PORT)]; R,P=np.array(G[s]['R']),np.array(G[s]['P']); l0=loss(R[None],P[None],vs,2,MODEL)[0]
    if KIND=='staff':
        if cue(vs,R,P)<0: R=R@F2; fl+=1; l,R,P=es(R,P,vs,2,MODEL,.08,.04,22,14); print('FLIP',s,round(l0,3),round(l,3),flush=True)
        else: continue
    else:
        c=[(l0,R,P)]; i=keys.index(s)
        for d in (-1,1):  # 이웃 장면의 자세에서 출발
            if 0<=i+d<len(keys) and keys[i+d].rsplit('_',1)[0]==s.rsplit('_',1)[0]: g=G[keys[i+d]]; c.append(es(np.array(g['R']),np.array(g['P']),vs,6,LO,.3,.08,16,20))
        for _ in range(3): c.append(search(vs,P))
        c=[es(R,P,vs,2,MODEL,.08,.03,22,16) for _,R,P in c]; c.sort(key=lambda q:q[0]); l,R,P=c[0]; print('REFIT',s,round(l0,3),round(l,3),[round(float(q[0]),3) for q in c],flush=True)
    U,_,Vt=np.linalg.svd(R); G[s]=dict(R=np.round(U@Vt,5).tolist(),P=np.round(P,5).tolist())
json.dump(G,open(W+f'g_{NAME}.json','w')); print('REFITDONE',NAME,fl)
