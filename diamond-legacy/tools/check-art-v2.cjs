'use strict';
// Run: node diamond-legacy/tools/check-art-v2.cjs
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..','art-v2');
const groups={east:64,euro:80,black:64,latin:64,south:16,west:16,pacific:16};
const expected=[];
for(const [group,n] of Object.entries(groups))for(let i=1;i<=n;i++)expected.push({file:'players/'+group+'-'+String(i).padStart(3,'0')+'.webp',kind:'player'});
for(let i=1;i<=9;i++)expected.push({file:'stadiums/stadium-'+String(i).padStart(2,'0')+'.webp',kind:'stadium'});
for(let i=1;i<=16;i++)expected.push({file:'events/event-'+String(i).padStart(2,'0')+'.webp',kind:'event'});
function size(b){
 if(b.length<30||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP')throw Error('invalid WebP');
 for(let off=12;off+8<=b.length;){const kind=b.toString('ascii',off,off+4),n=b.readUInt32LE(off+4),p=off+8;if(p+n>b.length)throw Error('truncated WebP');
  if(kind==='VP8X'&&n>=10)return [1+b.readUIntLE(p+4,3),1+b.readUIntLE(p+7,3)];
  if(kind==='VP8L'&&n>=5&&b[p]===47){const bits=b.readUInt32LE(p+1);return [(bits&16383)+1,((bits>>>14)&16383)+1];}
  if(kind==='VP8 '&&n>=10&&b[p+3]===157&&b[p+4]===1&&b[p+5]===42)return [b.readUInt16LE(p+6)&16383,b.readUInt16LE(p+8)&16383];
  off=p+n+(n%2);
 }throw Error('missing image dimensions');
}
const errors=[],hashes=new Map(),counts={player:0,stadium:0,event:0};let bytes=0;
for(const a of expected){
 const file=path.join(root,a.file);
 try{const b=fs.readFileSync(file),[w,h]=size(b),hash=crypto.createHash('sha256').update(b).digest('hex');
  if(hashes.has(hash))throw Error('identical binary to '+hashes.get(hash));hashes.set(hash,a.file);
  if(a.kind==='player'&&(w<300||h<300||Math.abs(w/h-1)>.06))throw Error('portrait must be square and at least 300px');
  if(a.kind==='stadium'&&(w<1280||h<720||Math.abs(w/h-16/9)>.01))throw Error('stadium must be 16:9 and at least 1280x720');
  if(a.kind==='event'&&(w<1280||h<720||Math.abs(w/h-16/9)>.08))throw Error('event must be 16:9 and at least 1280x720');
  if(b.length>(a.kind==='player'?256*1024:1024*1024))throw Error('image exceeds byte budget');
  counts[a.kind]++;bytes+=b.length;
 }catch(e){errors.push(a.file+': '+(e.code==='ENOENT'?'missing':e.message));}
}
console.log(JSON.stringify({expected:345,valid:counts,bytes,errors:errors.length},null,2));
for(const e of errors)console.error(e);
if(errors.length)process.exitCode=1;
else console.log('Inventory passed. Visual review and browser/save regression tests are still required before release.');
