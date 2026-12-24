# 3단계: 떨림·뒤집힘 정리, 몸에 가려지는 곳(hold) 계산 → addpose.cjs 로 합치기
import os
# 자리 계산 결과(g_*.json) → 무기 앞에 오는 몸·보조 자리(hold), 방패는 앞뒤도 맞춤.  -- <직업> <w|off> <이름,이름_p>
import sys, json; A=sys.argv[sys.argv.index('--')+1:]
W=os.environ['WEAPON_FIT_DIR'].rstrip('/') + '/'; sys.path.insert(0,os.path.join(os.environ['WEAPON_FIT_REPO'], 'tools/blender'))
import weapon_skin as K, numpy as np
CLS,LAY=A[0],A[1]; KIND=A[3]
from mathutils import Vector
sys.argv=['x','--',W+'tmp',W,'a','b',CLS]
import hero, hero_kit as HK
rng=np.random.default_rng(5)
def flat(P,scale=1.0):
    ob=HK.joined(P,'offhand'); ob['sc']=scale; return ob
HK.place=lambda P,arm,bone,at,xa,za,scale=1.0: flat(P,scale)
HK.H['bone_pos']=lambda arm,b,tail=False: Vector((0,0,-1.0 if tail else 0))
def sample(ob,n):  # 옛 모형 겉면의 점 (가려짐을 재는 자)
    me=ob.data; me.calc_loop_triangles(); V=np.array([v.co[:] for v in me.vertices])*ob.get('sc',1.0); T=np.array([t.vertices[:] for t in me.loop_triangles]); a,b,c=V[T[:,0]],V[T[:,1]],V[T[:,2]]
    ar=np.linalg.norm(np.cross(b-a,c-a),axis=1); i=rng.choice(len(T),n,p=ar/ar.sum()); u,v=rng.random((2,n,1)); f=u+v>1; u=np.where(f,1-u,u); v=np.where(f,1-v,v); return a[i]+(b-a)[i]*u+(c-a)[i]*v
OLD={t:sample((HK.WEAPONS[KIND] if LAY=='w' else HK.OFFHANDS[KIND])(*((t,) if LAY=='w' else (None,t))),60000) for t in range(1,6)}
KEY=CLS+('_off' if LAY=='off' else ''); poses={}
def ring(a,n):
    for _ in range(n): a=(a+np.roll(a,1,0)+np.roll(a,-1,0)+np.roll(a,1,1)+np.roll(a,-1,1))/5
    return a
def blend(v,n,loop):
    v=[np.array(q,float) for q in v]
    for _ in range(n):
        k=len(v); g=(lambda i:v[i%k]) if loop else (lambda i:v[min(max(i,0),k-1)]); v=[(g(i-1)+2*g(i)+g(i+1))/4 for i in range(k)]
    return v
def tidy(G,port):
    """앞뒤·위아래를 맞추고, 가만히 있는 동작은 떨리지 않게 이웃 장면과 섞음"""
    global flips
    C0=K.cam(tilt,-45 if port else 0); anims={}
    for s in G: anims.setdefault(s.rsplit('_',1)[0],[]).append(s)
    for an,ks in anims.items():
        idle=an.endswith('idle'); R=[np.array(G[s]['R']) for s in ks]; P=[np.array(G[s]['P']) for s in ks]
        if LAY=='off':
            for i,s in enumerate(ks):  # 앞면(붉은 바탕·금빛 십자)이 보이면 카메라 쪽, 아니면 뒷면
                sco=0
                for n,yaw in K.views(s,port):
                    c=K.frame(AT[3],n); m=c[...,3]>.8
                    if m.sum()<40: continue
                    red=((c[...,0]-c[...,2]>.1)&m).sum()/m.sum(); sco+=(K.cam(tilt,yaw)@R[i])[2,1]*np.clip((red-.1)*5,-1,1)
                if sco<0: R[i]=R[i]@np.diag([-1.,-1,1]); flips+=1
                if port and i:  # 한 방향에서만 보면 앞뒤 기울기를 알 수 없으니 앞 장면과 가까운 쪽으로
                    M=C0.T@np.diag([1.,1,-1])@C0@R[i]@np.diag([1.,-1,1])
                    if np.trace(R[i-1].T@M)>np.trace(R[i-1].T@R[i]): R[i]=M
            if idle: R=blend(R,3,True); P=blend(P,3,True)
        else:
            d=[C0@r[:,2] for r in R]
            if port:
                P=[C0.T@((C0@p)*(1,1,0)) for p in P]
                if KIND!='staff':
                    if KIND=='bonedagger':  # 손잡이와 칼끝이 뒤집힌 장면
                        ref=np.array([.8,.6,0]) if idle else np.array([1.,0,0])
                        for i in range(len(d)):
                            if d[i][:2]@ref[:2]<0: P[i]=P[i]+C0.T@(d[i]*(1,1,0))*.27; d[i]=-d[i]; flips+=1
                    d=[np.array([x[0],x[1],abs(x[2])]) for x in d]
            if KIND=='staff' and an.endswith('attack'):  # 지팡이는 짚고 선 채라 거의 그대로
                md=np.median(d[4:],0) if port else np.median(d,0); d=[md*.85+x*.15 if abs(x[2]-md[2])<.12 else md for x in d]; tail=[p-.78*(C0.T@x) for p,x in zip(P,[C0@np.array(G[s]['R'])[:,2] for s in ks])]; P=[t+.78*(C0.T@(x/np.linalg.norm(x))) for t,x in zip(tail,d)]
            n=4 if (port and KIND in('bonedagger','staff')) else 3
            if idle or (port and KIND=='bonedagger') or (KIND=='staff' and an.endswith('attack')): d=blend(d,n,idle); P=blend(P,n,idle)
            else: d=[C0@r[:,2] for r in R] if not port else d
            for i in range(len(R)):
                x=C0.T@(d[i]/np.linalg.norm(d[i])); y=R[i][:,1]-(R[i][:,1]@x)*x; y/=np.linalg.norm(y); R[i]=np.stack([np.cross(y,x),y,x],1)
        for i,s in enumerate(ks):
            U,_,Vt=np.linalg.svd(R[i]); G[s]=dict(R=np.round(U@Vt,5).tolist(),P=np.round(P[i],5).tolist())
for port,nm in zip((False,True),A[2].split(',')):
    K.HEROES=W+'old'; pre='p_' if port else ''; G=json.load(open(W+f'g_{nm}.json'))
    AT={t:K.atlas(f'hero_{CLS}_{pre}{LAY}{t}') for t in range(1,6)}; BD=K.atlas(f'hero_{CLS}_{pre}body2'); OF=K.atlas(f'hero_{CLS}_{pre}off3') if LAY=='w' else None
    size,o,sc,tilt=((400,480),(200,432),164,78) if port else ((320,340),(160,248),82,60); H=[]; flips=0
    tidy(G,port)
    for s,p in G.items():
        R,P=np.array(p['R']),np.array(p['P'])
        poses[s]=p
        for n,yaw in K.views(s,port):
            C=K.cam(tilt,yaw); b=K.frame(BD,n)[...,3]; ho=np.maximum(b,K.frame(OF,n)[...,3]) if OF else b; bb=ho>.5; F=np.zeros(bb.shape,bool); V=F.copy(); Q0=F.copy()
            vote=np.zeros(bb.shape); er=2 if not port else 3
            for t in AT:
                al=K.frame(AT[t],n)[...,3]; vote+=(al>.8)*.5
                if t not in {'mace':(1,2),'staff':(1,2,3)}.get(KIND,AT): continue  # 가시·발톱 사이 틈, 네모 망치는 헷갈리니 뺌
                q=(OLD[t]@R.T+P)@C.T; x=(o[0]+sc*q[:,0]).astype(int); y=(o[1]-sc*q[:,1]).astype(int); ok=(x>=0)&(x<bb.shape[1])&(y>=0)&(y<bb.shape[0]); Q=F.copy(); Q[y[ok],x[ok]]=1
                Q=~K.grow(~K.grow(Q,2),2+(1 if KIND!='shield' else er)); vote+=Q*np.where(al>.6,1,np.where(al<.35,-1,0))  # 이 단계 무기가 있어야 할 곳에 보였나, 가려졌나
            F=bb&(vote<-.4); V=bb&(vote>.4); F&=~K.grow(V,1); F&=K.grow(F&K.grow(~K.grow(~F,1),1),1)  # 외톨이 점은 버림
            # 가까운 쪽을 따라 몸 전체로 넓힘
            front,back=F.copy(),V.copy()
            for i in range(60 if not port else 110):
                k=front|back; nb=K.grow(back,1)&bb&~k; nf=K.grow(front,1)&bb&~k
                if i%2: nb&=~nf
                else: nf&=~nb
                front|=nf; back|=nb
                if not(nf.any() or nb.any()): break
            f=ring(front.astype(np.float32),3); g=K.grow(front,1)&~back
            a=np.clip(ho*np.where(g,1,np.clip(f*2-1,0,1)),0,1)
            if CLS=='mage' and n.startswith('attack_b'): a=a*0  # 뒷모습 공격: 지팡이가 늘 앞
            im=np.zeros((*a.shape,4),np.float32); im[...,:3]=1; im[...,3]=np.round(a*255)/255; H.append(K.crop(n,im))
    K.pack(f"hold_{KEY}{'_p' if port else ''}",H,W+'hold'); print('HOLD',KEY,port,len(H),'flip',flips)
if KIND=='staff':  # 공격할 때 지팡이 머리가 얼굴을 가리지 않게, 쥔 손을 축으로 조금 세움
    for s,p in poses.items():
        if 'attack' in s:
            R=np.array(p['R']); x=R[:,2]*.3+np.array([0,0,.7]); x/=np.linalg.norm(x); y=R[:,1]-(R[:,1]@x)*x; y/=np.linalg.norm(y); p['R']=np.round(np.stack([np.cross(y,x),y,x],1),5).tolist()
json.dump(poses,open(W+f'pose_{KEY}.json','w'))
