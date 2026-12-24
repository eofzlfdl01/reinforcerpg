// 이미 있는 광전사·궁수 자리는 그대로 두고 새 직업만 더하기
const fs=require('fs');const W=process.env.WEAPON_FIT_DIR.replace(/\/$/,'')+'/';const f='tools/blender/weapon_poses.json';const j=JSON.parse(fs.readFileSync(f,'utf8'));const a=JSON.stringify([j.berserker,j.archer]);
for(const k of process.argv.slice(2)){j[k]=JSON.parse(fs.readFileSync(W+'pose_'+k+'.json','utf8'));for(const s of ['','_p'])for(const e of ['.png','.json'])fs.copyFileSync(W+'hold/hold_'+k+s+e,'art_src/heroes/hold_'+k+s+e)}
if(a!==JSON.stringify([j.berserker,j.archer]))throw 1;
fs.writeFileSync(f,'{\n'+Object.entries(j).map(([c,d])=>` "${c}": {\n`+Object.entries(d).map(([k,v])=>`  "${k}": `+JSON.stringify(v)).join(',\n')+'\n }').join(',\n')+'\n}\n');
