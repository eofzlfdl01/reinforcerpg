# 머리 자세 계산: 옛 통투구(helm3) 그림에 모형을 맞춤. 원본 폴더 = HEAD_FIT_SRC.  -- <결과.json> <장면,장면,…> (초상화는 p:장면)
import os,sys,json,time; A=sys.argv[sys.argv.index('--')+1:]; sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); import weapon_skin as K, numpy as np
K.HEROES=os.environ['HEAD_FIT_SRC']; rng=np.random.default_rng(3)
SEL=A[1].split(','); PORT=SEL[0][:2]=='p:'; p='p_' if PORT else ''; H=K.atlas(f'hero_paladin_{p}helm3'); B=K.atlas(f'hero_paladin_{p}body3')
S=164. if PORT else 82.; O=(200.,432.) if PORT else (160.,248.); T=78 if PORT else 60; KS=2 if PORT else 1; G=.016
# 모형: 8각 통 + 뚜껑 + 눈구멍 + 십자 (hero_looks.helm_plate 의 치수)
def ring(r,z): a=np.arange(8)*np.pi/4; return np.stack([r*np.cos(a),.005+r*np.sin(a),np.full(8,z)],1)
def tri(P,Q,R,n): u,v=rng.random((2,n,1)); f=u+v>1; u=np.where(f,1-u,u); v=np.where(f,1-v,v); return P+(Q-P)*u+(R-P)*v
X,N=[],[]
r=[ring(.142+G,-.15-G),ring(.135+G,.07),ring(.105+G*.6,.1+G)]
for a,b,n in ((r[0],r[1],70),(r[1],r[2],16)):
    for i in range(8):
        j=(i+1)%8; q=np.concatenate([tri(a[i],a[j],b[i],n),tri(a[j],b[j],b[i],n)]); nn=np.cross(a[j]-a[i],b[i]-a[i]); nn/=np.linalg.norm(nn); X.append(q); N.append(np.tile(nn,(len(q),1)))
for i in range(8): q=tri(r[2][i],r[2][(i+1)%8],np.array([0,.005,.1+G]),30); X.append(q); N.append(np.tile([0,0,1.],(30,1)))
for i in range(8): q=tri(r[0][i],r[0][(i+1)%8],np.array([0,.005,-.15-G]),20); X.append(q); N.append(np.tile([0,0,-1.],(20,1)))
SIL=np.concatenate(X)
def bx(c,s,n): return np.array(c)+(rng.random((n,3))-.5)*np.array(s)
DK=bx((0,-.146,0),(.2,.0,.02),90); GD=np.concatenate([bx((0,-.152,.06),(.016,0,.1),70),bx((0,-.152,.04),(.07,0,.014),50)])
def blur(a):
    q=np.pad(a,[(0,0)]*(a.ndim-2)+[(1,1),(1,1)]); s=q[...,:-2,:]+q[...,1:-1,:]+q[...,2:,:]; return (s[...,:-2]+s[...,1:-1]+s[...,2:])/9
W=36
class V:
    def __init__(s,n,yaw):
        s.C=K.cam(T,yaw); h=K.frame(H,n); b=K.frame(B,n)[...,3]; m=h[...,3]; y,x=np.nonzero(m>.5); s.x0,s.y0=int(x.mean())-W*KS//1*1,int(y.mean())-W*KS
        s.cen=((x.min()+x.max())/2,(y.min()+y.max())/2); s.cnt=len(x)
        L=h[...,:3].max(-1); c=(L-h[...,:3].min(-1))/np.maximum(L,.02); yel=h[...,1]/np.maximum(h[...,0],.02)+.58*c
        gd=(m>.5)&(yel>1.02)&(c>.2)&(L>.12)&(h[...,0]>h[...,2]); dk=(m>.5)&(L<.05)&(K.inside(m>.5,4)>=(3 if PORT else 2.5))
        def crop(a,e=0.):
            q=np.pad(a.astype(np.float32),W*KS*2,constant_values=e)[s.y0+W*KS*2:s.y0+W*KS*4,s.x0+W*KS*2:s.x0+W*KS*4]; return q.reshape(2*W,KS,2*W,KS).mean((1,3))
        s.m,s.g,s.d,bb=crop(m),crop(gd),crop(dk),crop(b); s.w=np.where((bb>.3)&(s.m<.5),.12,1.); s.bm,s.bg,s.bd=blur(s.m),blur(blur(s.g)),blur(blur(s.d))
    def spl(s,Rs,Ps,X,cull=False):
        n=len(Rs); q=np.einsum('ij,nmj->nmi',s.C,np.einsum('nij,mj->nmi',Rs,X)+Ps[:,None]); x=((O[0]+S*q[...,0]-s.x0)/KS).astype(int); y=((O[1]-S*q[...,1]-s.y0)/KS).astype(int)
        ok=(x>=0)&(x<2*W)&(y>=0)&(y<2*W)
        if cull: ok&=(np.einsum('nij,j->ni',Rs,[0,-1.,0])@s.C[2]>.03)[:,None]
        return np.bincount((np.arange(n)[:,None]*4*W*W+y*2*W+x)[ok],minlength=n*4*W*W).reshape(n,2*W,2*W).astype(np.float32)
def loss(Rs,Ps,vs):
    l=np.zeros(len(Rs))
    for v in vs:
        f=np.minimum(v.spl(Rs,Ps,SIL),1); l+=((blur(f)-v.bm)**2*v.w).sum((1,2))/(v.m.sum()+5)
        for X,t,k in ((GD,v.bg,.5),(DK,v.bd,.5)): q=blur(blur(np.minimum(v.spl(Rs,Ps,X,True),1))); l+=k*((q-t)**2).sum((1,2))/12
    return l/len(vs)
def expm(v):
    a=np.linalg.norm(v,axis=1)+1e-9; k=v/a[:,None]; Q=np.zeros((len(v),3,3)); Q[:,0,1],Q[:,0,2],Q[:,1,0],Q[:,1,2],Q[:,2,0],Q[:,2,1]=-k[:,2],k[:,1],k[:,2],-k[:,0],-k[:,1],k[:,0]
    return np.eye(3)+np.sin(a)[:,None,None]*Q+(1-np.cos(a))[:,None,None]*(Q@Q)
def es(R,P,vs,sr,sp,it,n=28):
    b=loss(R[None],P[None],vs)[0]
    for _ in range(it):
        k=rng.choice([1,.4,.12],size=n)[:,None]; Rs=expm(rng.normal(size=(n,3))*sr*k)@R; Ps=P+rng.normal(size=(n,3))*sp*k; l=loss(Rs,Ps,vs); j=l.argmin()
        if l[j]<b: b,R,P=l[j],Rs[j],Ps[j]
        else: sr*=.87; sp*=.87
    return b,R,P
def search(vs,wild,n=360,m=8):
    C=np.concatenate([v.C[:2] for v in vs]); b=np.concatenate([[(v.cen[0]-O[0])/S,(O[1]-v.cen[1])/S] for v in vs]); P0=np.linalg.pinv(C)@b
    yaw=rng.uniform(-np.pi,np.pi,n); Rz=expm(np.stack([0*yaw,0*yaw,yaw],1)); Rs=expm(rng.normal(size=(n,3))*(.9 if wild else .35))@Rz; Ps=P0-np.einsum('nij,j->ni',Rs,[0,.005,-.025])
    l=np.concatenate([loss(Rs[i:i+40],Ps[i:i+40],vs) for i in range(0,n,40)]); r=[es(Rs[j],Ps[j],vs,.3,.03,12) for j in l.argsort()[:m]]; r.sort(key=lambda q:q[0]); r=[es(R,P,vs,.1,.012,22) for _,R,P in r[:3]]; r.sort(key=lambda q:q[0]); return r[0]
out={}; t0=time.time(); prev=None
for s in SEL:
    vs=[V(n,y) for n,y in K.views(s,PORT)]; a=s.rsplit('_',1)[0]; r=search(vs,'death' in s,*((160,4) if prev and prev[0]==a and 'death' not in s else (360,8)))
    if prev and prev[0]==a: q=es(prev[1],prev[2],vs,.2,.03,16); q=es(q[1],q[2],vs,.06,.01,14); r=q if q[0]<r[0]*1.06 else r
    l,R,P=r; U,_,Vt=np.linalg.svd(R); R=U@Vt; prev=(a,R,P); out[s]=dict(R=np.round(R,5).tolist(),P=np.round(P,5).tolist(),l=round(float(l),4)); print('F',s,round(float(l),3),'앞',np.round(R@[0,-1,0],2).tolist(),'위',np.round(R[:,2],2).tolist(),[v.cnt for v in vs],round(time.time()-t0,1),flush=True)
json.dump(out,open(A[0],'w'))
