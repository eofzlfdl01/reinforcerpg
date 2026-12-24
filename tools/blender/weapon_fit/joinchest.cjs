// 맞춘 가슴 자세 모으기 + 숨쉬기 장면은 부드럽게 → chest_poses.json
// node tools/blender/weapon_fit/joinchest.cjs <chestfit 결과 json> …  (뒤에 적은 파일이 이김)
const fs=require('fs');const o={};for(const f of process.argv.slice(2))Object.assign(o,JSON.parse(fs.readFileSync(f,'utf8')));
const flat=q=>[...q.R.flat(),...q.P,...q.S.flat(),...q.E.flat()];
const orth=R=>{ // 열 단위 직교화
 const c=j=>[R[0][j],R[1][j],R[2][j]],n=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},d=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],x=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const z=n(c(2));let y=c(1);y=n(y.map((v,i)=>v-d(y,z)*z[i]));const xx=x(y,z);return [0,1,2].map(i=>[xx[i],y[i],z[i]])};
const smooth=(names,harm)=>{const N=names.length,V=names.map(n=>flat(o[n])),K=V[0].length,W=V.map(()=>Array(K).fill(0));
 for(let k=0;k<K;k++)for(let h=0;h<=harm;h++){let a=0,b=0;for(let i=0;i<N;i++){const t=2*Math.PI*h*i/N;a+=V[i][k]*Math.cos(t);b+=V[i][k]*Math.sin(t)}a*=(h?2:1)/N;b*=2/N;for(let i=0;i<N;i++){const t=2*Math.PI*h*i/N;W[i][k]+=a*Math.cos(t)+(h?b*Math.sin(t):0)}}
 names.forEach((n,i)=>{const w=W[i];const r=[[0,1,2],[3,4,5],[6,7,8]].map(q=>q.map(j=>w[j]));o[n]={R:orth(r),P:w.slice(9,12),S:[w.slice(12,15),w.slice(15,18)],E:[w.slice(18,21),w.slice(21,24)]}})};
smooth([...Array(16)].map((_,i)=>`idle_p_${i}`),1);for(const d of 'fb')smooth([...Array(6)].map((_,i)=>`idle_${d}_${i}`),1);for(const d of 'fb')smooth([...Array(8)].map((_,i)=>`walk_${d}_${i}`),3);
for(const k in o)for(const j of ['R','P','S','E'])o[k][j]=JSON.parse(JSON.stringify(o[k][j]),(q,v)=>typeof v==='number'?+v.toFixed(5):v);
fs.writeFileSync(require('path').join(__dirname,'../chest_poses.json'),JSON.stringify(o).replace(/"(\w+_\w+_\d+)":/g,'\n"$1":')+'\n');console.log(Object.keys(o).length)
