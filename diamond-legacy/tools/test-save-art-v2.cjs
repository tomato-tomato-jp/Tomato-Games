'use strict';
// Run with Node 22+ and a path to v09.45/index.html. Memory-backed object store, real codecs and game.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const data=new Map(),db={transaction(){
 const tx={objectStore(){return {
  get(k){const req={result:structuredClone(data.get(k))};queueMicrotask(()=>req.onsuccess());return req},
  put(v,k){data.set(k,structuredClone(v))},delete(k){data.delete(k)}
 }},abort(){tx.aborted=true}};
 queueMicrotask(()=>queueMicrotask(()=>tx.aborted?tx.onabort?.():tx.oncomplete?.()));
 return tx;
}};
function engine(file){
 const src=[...fs.readFileSync(file,'utf8').matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]).join('\n');
 return new Function(src+'\nreturn {makeWorld,initCareer,writeSegmented,readSegmented,buildFullBackup,restoreFullBackup,readBackupHeader,SAVE_MANIFEST,PORTRAIT_KEY,photoIndexForWorld,setFaces(v){portraitOverrides=v}}')()
}
(async()=>{
 const old=engine(process.argv[2]),next=engine(path.join(__dirname,'../index.html'));
 const config={seed:'142',name:'Test',age:18,preset:0,type:0,nationality:'JP',growth:'標準',pos:'遊撃手',hand:'右投右打',startLeague:0};
 const w=old.makeWorld(config);old.initCareer(w);
 const manifest=await old.writeSegmented(db,w);
 const load=()=>next.readSegmented(db,data.get(next.SAVE_MANIFEST));
 const fingerprint=w=>require('node:crypto').createHash('sha256').update(JSON.stringify([w.year,w.day,w.user,w.players,w.history,w.awards,w.transactions,w.gameArchive])).digest('hex');
 const sig=fingerprint(await old.readSegmented(db,manifest));
 assert.equal(fingerprint(await load()),sig);
 const key=w.seed+':'+w.user;
 data.set(old.PORTRAIT_KEY,{blob:new Blob([fs.readFileSync(path.join(__dirname,'../icon-192.png'))],{type:'image/png'}),grid:4});
 const file=await old.buildFullBackup(db,{faces:{[key]:7}}),h=await next.readBackupHeader(file);
 assert(h.records.some(r=>r.kind==='photo'));
 const r=await next.restoreFullBackup(db,file,h);
 assert(!data.has(old.PORTRAIT_KEY)&&!r.photo&&!Object.keys(r.settings.faces).length);
 assert.equal(fingerprint(await load()),sig);
 const fresh=await next.buildFullBackup(db,{faces:{[key]:3},artVersion:2}),h2=await next.readBackupHeader(fresh);
 assert(!h2.records.some(r=>r.kind==='photo'));
 const res=await next.restoreFullBackup(db,fresh,h2);
 next.setFaces(res.settings.faces);
 const restored=await load();
 assert.equal(next.photoIndexForWorld(restored,restored.players[restored.user]),3);
 assert.equal(fingerprint(restored),sig);
 console.log({players:w.players.length,oldBytes:file.size,newBytes:fresh.size,sha256:sig,face:3});
})().catch(e=>{console.error(e);process.exitCode=1});
