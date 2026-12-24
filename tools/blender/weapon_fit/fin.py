# 2단계: 다듬기 + 몸에 가려지는 곳 (-- <직업> <1단계 결과> <묶음 이름> x)
import os; W = os.environ['WEAPON_FIT_DIR'].rstrip('/') + '/'  # 작업 폴더: 이 폴더의 파일 + old/ (예전 무기 그림)
# 다듬기 + 시위 당긴 자리 + 몸에 가려지는 곳. 결과: fin_<직업>_<묶음>.json, hold 조각
import sys; pass
A=sys.argv[sys.argv.index('--')+1:]; CLSX, js, tag, mode = A[:4]
R0=json=None
import json; R0=json.load(open(W+js)); keys=list(R0)
sys.argv=['x','--',CLSX,'x',','.join(keys),'1']; src=open(W+'fit.py').read().replace("if __name__ == '__main__':","if False:").replace("e = e + ((blur(fb)","e = e + .12 * ((blur(fb)")
exec(src)
sys.path.insert(0,os.path.join(os.getcwd(), 'tools', 'blender')); import weapon_skin as K
PORT=keys[0][:2]=='p:'
OLD={t:atlas(f"hero_{CLS}_{'p_' if PORT else ''}w{t}") for t in range(1,6)}
BODY=PBD if PORT else BD
OFF=atlas(f"hero_{CLS}_{'p_' if PORT else ''}off3") if CLS=='archer' else None
def mk(s):
    return [View(n,y,PORT) for n,y in K.views(s,PORT)]
def nockfit(s,R,P,vs,vn):
    ZL={1:.42,2:.52,3:.68,4:.6,5:.66}; BE={1:.12,2:.13,3:.12,4:.15,5:.17}; tt=np.linspace(.04,.97,60)[:,None]
    L=[]
    for (n,_),v in zip(vn,vs):
        b=frame(BODY,n)[...,3]>.3; b|=frame(OFF,n)[...,3]>.3
        for t in range(1,6):
            m=frame(OLD[t],n)[...,3]; X,_l=MODEL[t]; q=(X@R.T+P)@v.C.T; x=(v.o[0]+v.s*q[:,0]).astype(int); y=(v.o[1]-v.s*q[:,1]).astype(int); bm=np.zeros(m.shape,bool); ok=(x>=0)&(x<m.shape[1])&(y>=0)&(y<m.shape[0]); bm[y[ok],x[ok]]=1
            near=K.grow(bm,3); L.append((v,m,np.where(near|b,.15,1.),[np.array([SIDE*BE[t],0,z]) for z in (ZL[t],-ZL[t])]))
    def score(N):
        g=np.zeros(len(N)); w=g.copy()
        for v,m,wt,tips in L:
            for tip in tips:
                q=((tip*(1-tt))[None]+tt[None]*N[:,None])@R.T+P; q=q@v.C.T; x=np.clip((v.o[0]+v.s*q[...,0]).astype(int),0,m.shape[1]-1); y=np.clip((v.o[1]-v.s*q[...,1]).astype(int),0,m.shape[0]-1)
                ww=wt[y,x]; g+=(np.minimum(m[y,x]*1.4,1)*ww).sum(1); w+=ww.sum(1)
        return g/w
    c=np.array([SIDE*.14,0,0]); N=c+rng.normal(size=(1500,3))*[.22,.1,.12]+[SIDE*.12,0,0]; N[0]=c; sc=score(N); b=N[sc.argmax()]; bs=sc.max(); r0=sc[0]; sg=.08
    for _ in range(30):
        N=b+rng.normal(size=(60,3))*sg*np.array([1,.6,1]); sc=score(N)
        if sc.max()>bs: bs=sc.max(); b=N[sc.argmax()]
        else: sg*=.8
    return b,float(bs),float(r0)
def hold(n,v,R,P):
    B=frame(BODY,n)[...,3]
    if OFF: B=np.maximum(B,frame(OFF,n)[...,3])
    bb=B>.5; F=np.zeros(bb.shape,bool); V=F.copy()
    for t in range(1,6):
        if t not in MODEL: continue
        m=frame(OLD[t],n)[...,3]; X,_l=MODEL[t]; q=(X@R.T+P)@v.C.T; x=(v.o[0]+v.s*q[:,0]).astype(int); y=(v.o[1]-v.s*q[:,1]).astype(int); S=np.zeros(bb.shape,bool); ok=(x>=0)&(x<S.shape[1])&(y>=0)&(y<S.shape[0]); S[y[ok],x[ok]]=1; S=~K.grow(~K.grow(S,2),1)
        F|=S&bb&~K.grow(m>.3,3); V|=bb&(m>.6)
    F&=~V; lab=np.where(F,1,np.where(V,2,0)); front=F.copy(); back=V.copy(); 
    for i in range(46):
        k=front|back; nf=K.grow(front,1)&bb&~k; nb=K.grow(back,1)&bb&~k&~nf if i%2 else K.grow(back,1)&bb&~k
        if i%2==0: nf&=~nb
        front|=nf; back|=nb
        if not (nf.any() or nb.any()): break
    f=front.astype(np.float32)
    for _ in range(3): f=(f+np.roll(f,1,0)+np.roll(f,-1,0)+np.roll(f,1,1)+np.roll(f,-1,1))/5
    # 몸 가장자리는 부드럽게, 앞뒤 경계는 또렷하게
    g=K.grow(front,1)&~back
    return np.clip(B*np.where(g,1,np.clip(f*2-1,0,1)),0,1)
out={}; H=[]
for s in keys:
    vs=mk(s); R=np.array(R0[s]['R']); P=np.array(R0[s]['P'])
    b,R,P=es(R,P,vs,3,FI,.06,.02,26,16)
    U,_,Vt=np.linalg.svd(R); R=U@Vt; e=dict(R=np.round(R,5).tolist(),P=np.round(P,5).tolist()); vn=K.views(s,PORT); msg=''
    if CLS=='archer' and 'attack' in s:
        i=int(s.rsplit('_',1)[1]); k=i/(11 if PORT else 5)
        if k<.75:
            nb,bs,r0=nockfit(s,R,P,vs,vn); e['nock']=np.round(R@nb+P,5).tolist(); msg=f'nock {np.round(nb,2).tolist()} {bs:.2f} rest {r0:.2f}'
    out[s]=e; print('FIN',s,round(float(b),3),msg,flush=True)
    for (n,_),v in zip(vn,vs):
        a=hold(n,v,R,P); im=np.zeros((*a.shape,4),np.float32); im[...,:3]=1; im[...,3]=np.round(a*255)/255; H.append(K.crop(n,im))
json.dump(out,open(W+f'fin_{tag}.json','w')); import pickle; pickle.dump(H,open(W+f'fin_{tag}.pkl','wb')); print('FINDONE',tag,len(out),len(H))
