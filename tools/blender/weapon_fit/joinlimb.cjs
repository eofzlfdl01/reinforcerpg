// 다리·앞팔 자세 모으기 + 되풀이되는 장면은 부드럽게 → limb_poses.json
// node tools/blender/weapon_fit/joinlimb.cjs <legfit 결과 json> …  (뒤에 적은 파일이 이김)
const fs=require('fs');const o={};for(const f of process.argv.slice(2))Object.assign(o,JSON.parse(fs.readFileSync(f,'utf8')));const KY=['H','K','A','F','W'];
const smooth=(names,harm)=>{const N=names.length;for(const k of KY)for(let a=0;a<2;a++)for(let c=0;c<3;c++){const v=names.map(n=>o[n][k][a][c]),w=Array(N).fill(0);for(let h=0;h<=harm;h++){let p=0,q=0;for(let i=0;i<N;i++){const t=2*Math.PI*h*i/N;p+=v[i]*Math.cos(t);q+=v[i]*Math.sin(t)}p*=(h?2:1)/N;q*=2/N;for(let i=0;i<N;i++){const t=2*Math.PI*h*i/N;w[i]+=p*Math.cos(t)+(h?q*Math.sin(t):0)}}names.forEach((n,i)=>o[n][k][a][c]=+w[i].toFixed(5))}};
smooth([...Array(16)].map((_,i)=>`idle_p_${i}`),1);for(const d of 'fb')smooth([...Array(6)].map((_,i)=>`idle_${d}_${i}`),1);
fs.writeFileSync(require('path').join(__dirname,'../limb_poses.json'),JSON.stringify(o).replace(/"(\w+_\w+_\d+)":/g,'\n"$1":')+'\n');console.log(Object.keys(o).length)
