'use strict';
// Executes actual inline game engine without a DOM. Does not mutate browser storage.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).find(src=>src.includes('function makeWorld('));
const check=new Function('assert','plan',code+`
const paths=Array.from({length:photoCount()},(_,i)=>dlArtPath(i));
assert.equal(paths.length,320);assert.equal(new Set(paths).size,320);
const types=['classic','open','asymmetric','dome','retractable','waterfront','academy','open','open'];
for(const a of plan.stadiums){
 const country=a.index===7?'AE':a.index===8?'CH':'JP';
 assert.equal(dlPhotoType({kind:types[a.index],city:'',key:'test|0'},{league:1},country),[3,4,6].includes(a.index)?a.index:1);
 const idx=dlPhotoType({kind:types[a.index],city:'',key:'test|1'},{league:1},country);
 assert.equal(idx,a.index);
 assert.equal(a.path,'stadiums/stadium-'+String(idx+1).padStart(2,'0')+'.webp');
}
for(const a of plan.events){
 const tile=dlLifePhotoTile(a.index,true);
 assert.ok(tile.includes(a.path)&&tile.includes(DL_LIFE_SCENE_LABELS[a.index]));
}
for(const [i,a] of plan.players.entries()){
 assert.equal(paths[i],'./art-v2/'+a.path);
 for(const [role,pos,dual,apt] of [['P','投手',false,['any','pitcher']],['B','捕手',false,['any','catcher','batter']],['B','遊撃手',false,['any','batter']],['B','DH',true,['any','pitcher','batter']]]){
  assert.equal(Boolean(dlPhotoCompatible({role,pos,dual},i)),apt.includes(a.role),a.id);
 }
}
const roots=new Set();
for(const nationality of ['US','CA'])for(let id=0;id<5000;id++){
 const w={seed:77},p={id,nationality,role:'B',pos:'一塁手',name:'Local'};
 dlApplyNewIdentity(w,p,{id:0});
 const a=p.artIdentity;
 assert.equal(plan.players[dlRolePhotoIndex(w,p)].group,a.group);
 if(a.givenCulture){
  assert.equal(a.givenCulture,nationality);
  assert(a.roots.includes(a.nameCulture));
  assert(DL_ROMAN_SURNAMES[a.nameCulture].split(' ').includes(p.name.split(' ')[1]));
  roots.add('combined');
 }
 if(a.roots.length>1)roots.add('mixed');
 if(a.nameCulture!=='US'&&a.nameCulture!=='CA'&&a.roots.includes(a.nameCulture)&&p.name!=='Local')roots.add(nationality+'-'+a.nameCulture);
}
for(const k of ['US-JP','CA-KR','US-MX','mixed','combined'])assert(roots.has(k),k);
function distribution(nat){
 const counts={};
 for(let i=0;i<10000;i++){
  const r=(i+.5)/10000,g=dlArtGroup(nat,r);
  counts[g]=(counts[g]||0)+1;
  if(nat==='JP'&&g!=='east')assert.equal(g,dlArtGroup('KR',r));
 }
 return counts;
}
assert.deepEqual(distribution('JP'),{east:9900,euro:50,pacific:25,black:25});
for(const nat of ['KR','TW','CN','HK','MO','MN'])assert.deepEqual(distribution(nat),{east:9400,euro:300,pacific:150,black:150});
const saved={id:9,role:'B',pos:'遊撃手',nationality:'JP',artIdentity:{group:'euro',nameCulture:'JP',roots:['JP','IT']}};
assert.equal(plan.players[dlRolePhotoIndex({seed:12},saved)].group,'euro');
portraitOverrides['12:9']=2;
assert.equal(dlRolePhotoIndex({seed:12},saved),2);
delete portraitOverrides['12:9'];
let samples=0;
for(const nationality of ['JP','US','TW','DO','KR','IN','AE','PH','FR','ZA'])for(let id=0;id<100;id++){
 const w={seed:123},p={id,nationality,team:1,role:'P',pos:'投手'},i=dlRolePhotoIndex(w,p);
 assert.ok(dlPhotoCompatible(p,i));
 assert.equal(i,dlRolePhotoIndex(w,{...p,team:30,role:'B',pos:'捕手',age:42}));
 samples++;
}
const old=cleanBackupSettings({faces:{'123:5':3}});
const fresh=cleanBackupSettings({artVersion:2,faces:{'123:5':319,'123:6':320}});
assert.equal(Object.keys(old.faces).length,0);
assert.equal(fresh.faces['123:5'],319);assert.ok(!('123:6' in fresh.faces));
return {samples,paths:paths.length,oldChoicesIgnored:true,newChoicesPreserved:true};
`);
console.log(JSON.stringify(check(assert,require('../art-v2/asset-plan.json')),null,2));
