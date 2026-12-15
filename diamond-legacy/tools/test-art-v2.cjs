'use strict';
// Executes actual inline game engine without a DOM. Does not mutate browser storage.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const code=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
const check=new Function('assert',code+`
const paths=Array.from({length:photoCount()},(_,i)=>dlArtPath(i));
assert.equal(paths.length,320);assert.equal(new Set(paths).size,320);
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
console.log(JSON.stringify(check(assert),null,2));
