'use strict';
// Run from diamond-legacy/: node tools/verify-art-v2.cjs
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../art-v2'),plan=JSON.parse(fs.readFileSync(path.join(root,'asset-plan.json'),'utf8'));
const expected=[...plan.players,...plan.stadiums,...plan.events];
const errors=[],hashes=new Map();
function dims(b){
 if(b.length<30||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP')throw Error('not WebP');
 for(let off=12;off+8<=b.length;){const tag=b.toString('ascii',off,off+4),n=b.readUInt32LE(off+4),p=off+8;if(p+n>b.length)throw Error('truncated WebP');
 if(tag==='VP8X'&&n>=10)return [1+b.readUIntLE(p+4,3),1+b.readUIntLE(p+7,3)];
 if(tag==='VP8 '&&n>=10&&b[p+3]===0x9d&&b[p+4]===1&&b[p+5]===0x2a)return [b.readUInt16LE(p+6)&0x3fff,b.readUInt16LE(p+8)&0x3fff];
 if(tag==='VP8L'&&n>=5&&b[p]===0x2f){const v=b.readUInt32LE(p+1);return [1+(v&0x3fff),1+((v>>>14)&0x3fff)];}
 off=p+n+(n%2);}
 throw Error('dimensions not found');
}
let review={};try{review=JSON.parse(fs.readFileSync(path.join(root,'review.json'),'utf8'));}catch{errors.push('review.json missing (human review required)');}
if(plan.players.length!==320||plan.stadiums.length!==9||plan.events.length!==16)errors.push('incorrect inventory');
for(const [group,n] of Object.entries(plan.counts))if(plan.players.filter(p=>p.group===group).length!==n)errors.push('incorrect group count '+group);
let bytes=0,found=0;
for(const r of expected){
 const file=path.join(root,r.path);
 try{const b=fs.readFileSync(file),[w,h]=dims(b);found++;bytes+=b.length;
 const hash=crypto.createHash('sha256').update(b).digest('hex');if(hashes.has(hash))errors.push('duplicate '+r.path+' / '+hashes.get(hash));hashes.set(hash,r.path);
 if(r.path.startsWith('players/')){if(w!==h||w<280)errors.push('portrait dimensions '+r.path+' '+w+'x'+h);}
 else if(w<640||h<360||Math.abs(w/h-16/9)>.04)errors.push('scene dimensions '+r.path+' '+w+'x'+h);
 if(b.length>(r.path.startsWith('players/')?100000:350000))errors.push('file size '+r.path+' '+b.length);
 const q=review[r.path];
 if(!q||q.reviewed!==true||q.sha256!==hash)errors.push('review missing/stale '+r.path);
 if(q&&r.path.startsWith('players/')&&!['any','pitcher','batter','catcher','fielder'].includes(q.role))errors.push('missing role '+r.path);
 }catch(e){errors.push(r.path+': '+e.message);}
}
console.log(JSON.stringify({expected:expected.length,found,bytes,errors},null,2));
if(errors.length)process.exitCode=1;
