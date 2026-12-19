import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
const digest=data=>crypto.createHash('sha256').update(data).digest('hex');
const dir='3f611c071e2df46542a16bcb9524f0dd/';
const hashes=JSON.parse(fs.readFileSync(dir+'icon-hashes.json'));
const source=fs.readFileSync('54c63397e2af9bb0ef3eef025f731ce8/index.html','utf8');
assert.equal(digest(source.match(/<svg class="titleWordmark"[\s\S]*?<\/svg>/)[0]),hashes.wordmark);
for(const n of [180,192,512]){
 const file=n+'.png',png=fs.readFileSync(dir+file);
 assert.equal(digest(png),hashes[file]);
 assert.equal(png.readUInt32BE(16),n);assert.equal(png.readUInt32BE(20),n);
 const link=file+'?v=logo2';
 assert(fs.readFileSync(dir+(n===180?'index.html':'manifest.webmanifest'),'utf8').includes(link));
 assert(fs.readFileSync(dir+'sw.js','utf8').includes(link));
}
const preview='54c63397e2af9bb0ef3eef025f731ce8/';
for(const root of ['the-legacy/','diamond-legacy/']){
 const exclude=/^(index\.html|privacy\.html|manifest.webmanifest|sw\.js|apple-touch-icon(-mono-v1)?\.png|icon-(192|512)(-mono-v1)?\.png)$/;
 const paths=new Set([preview,root].flatMap(r=>fs.readdirSync(r,{recursive:true}).filter(p=>fs.statSync(r+p).isFile()&&!exclude.test(p))));
 const diffs=[];
 for(const path of paths){
  const read=(r)=>fs.existsSync(r+path)?fs.readFileSync(r+path):null;
  let a=read(root),b=read(preview);
  if(!a||!b||!a.equals(b)&&(!path.endsWith('.js')||a.toString()!==b.toString().replaceAll('"tl-dev:"+','')))diffs.push(path);
 }
 console.log('Game asset differences',root,paths.size,JSON.stringify(diffs));
 const html=fs.readFileSync(root+'index.html','utf8');
 assert(html.includes('DiamondLegacyAlpha')&&html.includes('G-8XHJHNE9PN')&&!html.includes('tl-dev:')&&!html.includes('TheLegacyDev-v1'));
 assert(html.includes('iPhone・iPad：ブラウザの共有メニュー'));
}
import {gunzipSync} from 'node:zlib';
const readCup=v=>JSON.parse(gunzipSync(fs.readFileSync('54c63397e2af9bb0ef3eef025f731ce8/wade-wbc-'+v+'.bin')));
const cups=readCup('v2'), previous=readCup('v1');
assert.equal(cups.length,6);
for(const [i,s] of cups.entries()){
 assert.equal(s.year,2027+4*i);
 assert.equal(s.index.length,s.details.length);
 assert.equal(new Set(s.index.map(([id])=>id)).size,s.index.length);
 const wade=x=>x.details[x.index.findIndex(([id])=>id===2520)];
 assert.deepEqual(wade(s),wade(previous[i]));
 for(const code of ['US','JP','KR','TW','VE','DO']){
  const pitchers=s.details.filter(x=>x.role==='P'&&x.nat===code);
  assert(pitchers.length>0&&pitchers.every(p=>!p.amateur&&p.stats[0].pg>0),s.year+' '+code);
 }
}
assert.deepEqual(cups.at(-1),previous.at(-1));
const b=await chromium.launch({channel:'chrome'});
try{
const prod=await b.newPage({viewport:{width:390,height:844}});
await prod.route('https://www.googletagmanager.com/**',r=>r.abort());
const problems=[];
prod.on('pageerror',e=>problems.push(e.message));
const origin='http://127.0.0.1:8787/';
{
const pg=await b.newPage({viewport:{width:390,height:844},hasTouch:true});
pg.setDefaultTimeout(9000);
pg.on('dialog',async d=>{console.log('probe: dialog',d.message());await d.accept()});
pg.on('pageerror',e=>{throw e});
await pg.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
await pg.route('https://www.googletagmanager.com/**',r=>r.abort());
const click=s=>pg.locator(s).first().click(),act=k=>click('[data-act="'+k+'"]'),bt=k=>click('[data-bt="'+k+'"]');
const open=async()=>{await click('.editionOpen');await act('battle');await pg.locator('[data-sel=lineup]').waitFor()};
const meta=()=>pg.evaluate(async()=>JSON.parse(await dbRead(await db(),'editions-1')).battle);
const report=async(label)=>{const m=await meta();console.log('probe:',label,JSON.stringify([m.order,m.stadium,m.gear,m.lineups?.map(x=>x.title),m.arm]))};
await pg.goto(origin+'the-legacy/');
console.log('probe: '+JSON.stringify(await pg.evaluate(async()=>{
 const p={id:1,user:true,role:"P",fat:0,eff:70,hand:"右投右打",pit:[85,85,75,73,74,75],repertoire:[]},w={year:2027,day:1,players:[p],user:0,logs:[],transactions:[],training:{P:"変化球"}};
 for(const [name] of BREAKING_PITCHES.slice(0,14)){
  if(!choosePitchTraining(w,name))throw Error("training "+name);
  for(let n=0;n<3;n++)growRepertoire(w,p);
 }
 if(choosePitchTraining(w,BREAKING_PITCHES[14][0])||BREAKING_PITCHES.some(([x])=>x.includes("スクリュー")))throw Error("pitch limit");
 const storage=await db();await dbWrite(storage,"test-pitches",JSON.stringify(w));
 const restored=JSON.parse(await dbRead(storage,"test-pitches")).players[0],mix=pitchMix(restored,0,0),sheets=LegacyBattle.pitchSheets(restored,{...restored,pitches:dlSavedPitches(restored)});
 if(mix.length!==15||sheets.length!==1||!mix.every(x=>JSON.stringify(sheets).includes(x.name)))throw Error("pitch pages");
 const r={id:2520,i:0,name:"Wade Justice",role:"P",h:{ref:"wbc"},duel:{pit:p.pit,pitches:[{name:"スクリューボール",offset:4,learned:true}]}};
 await LegacyBattle.hydrate([r],async()=>[{}]);
 if(r.duel.pitches.length!==6||!r.duel.pitches.some(x=>x.name==="高速シンカー")||r.duel.hand!=="右投右打")throw Error("Wade");
 const pool=Originals.create(),freq={},byRole={},grade={},arms=[];
 for(const [id,q] of pool.details.entries()){
  if(q.role!=="P"&&!q.dual)continue;
  const n=q.pitches.length+1,k=Originals.star(id)?"star":pool.index[id][1]<60?"N":"R",type=q.stats[0].gs?"sp":"rp";
  for(const group of [freq,grade[k]??={},byRole[type]??={}])group[n]=(group[n]||0)+1;
  arms.push({id,i:id,role:q.role,dual:q.dual,series:"ORIGINAL",h:{ref:"o"},duel:{pit:q.pit,hand:q.hand}});
 }
 await LegacyBattle.hydrate(arms,async()=>pool.details);
 for(const row of arms){
  const q=pool.details[row.i],mix=pitchMix({pit:q.pit,repertoire:row.duel.pitches},0,0);
  if(new Set(mix.map(x=>x.name)).size!==q.pitches.length+1||mix.some(x=>!(x.weight>0))||row.duel.pitches.some(x=>!(x.usage>0)))throw Error("pitch data "+row.id);
 }
 if(arms.length!==66||Object.keys(grade.N).length<5||Object.keys(grade.R).length<3)throw Error("spread");
 let max=0,learned=0;
 for(let id=0;id<1200;id++){
  const npc={id,pit:p.pit,age:32,pitchRole:"先発",pitchSeed:43,fat:0};
  const a=initRepertoire(npc),n=a.length;max=Math.max(max,n+1);
  for(let i=0;i<12;i++)growRepertoire(w,npc);
  if(a.length>n+1||a.length>14)throw Error("growth");
  if(a.length>n)learned++;
 }
 if(max<=6||!learned)throw Error("starter range");
 return {freq,grade,byRole,max,learned};
})));
await click('.editionOpen');await act('boxes');await act('claim');await act('receive');
await pg.waitForFunction(async()=>JSON.parse(await dbRead(await db(),'editions-1')||'{}').battle?.keys?.length===26);
await pg.evaluate(async()=>{
 const d=await db(),m=JSON.parse(await dbRead(d,'editions-1'));delete m.pending;
 m.series[Originals.key].balanceVersion=4;
 const old=JSON.parse(await dbRead(d,'editions-owned'));
 for(const r of Object.values(old))if(r.series==='ORIGINAL'&&r.role==='P')r.duel.pitches=[{name:'カーブ',offset:0,learned:true}];
 await dbWrite(d,'editions-owned',JSON.stringify(old));
 const id=Object.keys(LegacyAccessories.parks())[0]+':2';
 m.accessories={'g10:1':3,'g20:1':1,'g30:2':1,[id]:5};
 m.ledger.push({id:'test-credit',amount:1000},{id:'test-gear',accessory:'gear',amount:-300,unitPrice:300},{id:'test-park',accessory:'park',amount:-700,unitPrice:700});
 await dbWrite(d,'editions-1',JSON.stringify(m))
});
await pg.reload();await open();await report('initial');
await pg.evaluate(async()=>{
 const d=await db(),cards=Object.values(JSON.parse(await dbRead(d,'editions-owned'))),q=Originals.create().details;
 const pitchers=cards.filter(r=>r.series==='ORIGINAL'&&r.role==='P');
 if(pitchers.length!==13||pitchers.some(r=>JSON.stringify(r.duel.pitches.map(x=>x.name))!==JSON.stringify(q[r.i].pitches.map(x=>x.split(' ')[0]))))throw Error('Original migration');
});
const register=async name=>{await bt('register');await pg.fill('#bt-title',name);await bt('storeLineup');await pg.locator('#bt-title').waitFor({state:'detached'})};
await register('オーダーA');
const initial=await meta();
await click('[data-bt=up][data-val="1"]');await pg.locator('.bt-msg').count();
await bt('gearSlot');await click('.ac-grid [data-bt=acSet]');await pg.locator('.bt-msg').waitFor();await bt('acBack');await report('gear');
await bt('acOpen');await click('.ac-grid [data-bt=acSet]');await pg.locator('.bt-msg').waitFor();await bt('acBack');await report('park');
await click('[data-bt=page][data-val=match]');
await pg.selectOption('[data-sel=starter]','15');
await pg.waitForFunction(async()=>JSON.parse(await dbRead(await db(),'editions-1')).battle.arm===15);
await click('[data-bt=page][data-val=deck]');
await report('saved');
const expected=await meta();
assert.notDeepEqual(expected.order,initial.order);
assert(expected.stadium && Object.keys(expected.gear).length);
for(const k of ['order','keys','gear','stadium','arm'])assert.deepEqual(expected.lineups[0][k],expected[k]);
await bt('exit');await act('battle');await pg.locator('[data-sel=lineup]').waitFor();
await pg.reload();await open();await report('reopen');
await click('[data-bt=page][data-val=match]');
assert.equal(await pg.inputValue('[data-sel=starter]'),'15');
await click('[data-bt=page][data-val=deck]');
await register('オーダーB');
await bt('acOpen');await bt('acSet');await pg.locator('.bt-msg').waitFor();await bt('acBack');
await bt('gearSlot');await bt('acSet');await pg.locator('.bt-msg').waitFor();await bt('acBack');
const second=await meta();assert.deepEqual(second.lineups[0],expected.lineups[0]);assert.equal(second.lineups[1].stadium,null);assert.deepEqual(second.lineups[1].gear,{});
expected.lineups=second.lineups;
await bt('clear');await pg.locator('.bt-msg').waitFor();await report('clear');
await pg.selectOption('[data-sel=lineup]','u0');await bt('loadLineup');await pg.locator('.bt-msg').waitFor();await report('load');
assert.deepEqual(await meta(),expected);await pg.reload();await open();assert.deepEqual(await meta(),expected);console.log('probe: saved lineups isolated and restored');await pg.evaluate(async()=>{
 const d=await db(),pack=await buildFullBackup(d,{audio:soundPrefs,faces:portraitOverrides,artVersion:2});
 const dest=await new Promise((ok,fail)=>{const req=indexedDB.open("test-chili-transfer",1);req.onupgradeneeded=()=>req.result.createObjectStore('save');req.onsuccess=()=>ok(req.result);req.onerror=()=>fail(req.error)});
 const h=await readBackupHeader(pack);
 const tiny=new Blob(['[]']),crc=await backupCRC(tiny),padding=[];
 while(h.records.length<4979){
   const k='edition-'+crypto.randomUUID();
   h.records.push({kind:'sheet',sheetKey:k,bytes:2,rawBytes:2,packing:'raw',codec:'raw',crc});
   padding.push(tiny);
 }
 const header=new Blob([JSON.stringify(h)]);
 const full=new Blob([BACKUP_MAGIC,String(header.size).padStart(10,'0'),'\n',header,pack.slice(h.records[0].offset),...padding]);
 let batches=0;
 const onProgress=(i,n,label)=>{if(label==='カード年度データを保存中'&&i>0)batches++};
 await restoreFullBackup(dest,full,await readBackupHeader(full),onProgress);
 if(batches<150)throw Error("missing batch progress");
 const round=await buildFullBackup(dest,{audio:soundPrefs,faces:portraitOverrides,artVersion:2});
 const again=await readBackupHeader(round);
 if(again.records.length!==(await readBackupHeader(pack)).records.length)throw Error("missing season archives");
 for(const row of again.records.filter(x=>x.kind==='sheet'))if(row.crc!==h.records.find(x=>x.sheetKey===row.sheetKey)?.crc)throw Error('season mismatch');
 console.log('migration: verified 4979 records and re-export');
 const src=JSON.parse(await dbRead(d,'editions-1')),out=JSON.parse(await dbRead(dest,'editions-1'));
 for(const key of ['battle','balance','accessories','albums'])if(JSON.stringify(src[key])!==JSON.stringify(out[key]))throw Error("Restore "+key);
 if(await dbRead(d,'editions-owned')!==await dbRead(dest,'editions-owned'))throw Error("Restore cards");
 dest.close();
});
console.log('migration: restored cards, balance, albums, battle, gear, parks and lineups to empty DB');
await pg.close();
}

for(const [root,width] of [[preview,320],['the-legacy/',390],['diamond-legacy/',375]]){
 const mobile=await b.newPage({viewport:{width,height:812},acceptDownloads:true});
 mobile.setDefaultTimeout(8000);
 await mobile.route('https://www.googletagmanager.com/**',r=>r.abort());
 await mobile.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
 await mobile.goto(origin+root);
 await mobile.locator('.guideRow .guideLaunch').click();
 const dialog=mobile.locator('#playerGuide');
 assert(await dialog.evaluate(d=>d.open&&d.scrollWidth<=d.clientWidth));
 const link=dialog.locator('a[download]');
 const [file]=await Promise.all([mobile.waitForEvent('download'),link.click()]);
 assert.equal(file.suggestedFilename(),'THE_LEGACY_Game_Guide_v10.05.13.pdf');
 assert.equal(digest(fs.readFileSync(await file.path())),'0c1f7f9a255ecc65925e9f9a03a30df602e1ff8f4942c7c8e38d63921f0d2a84');
 await dialog.getByText('閉じる',{exact:true}).click();
 await mobile.locator('#titleSettings').click();
 await mobile.locator('#settingsMain .guideLaunch').click();
 assert(await dialog.isVisible());
 const before=mobile.url();
 await mobile.locator('#readGuide').click();
 await mobile.waitForFunction(()=>document.getElementById('bookImage').naturalWidth===880);
 await mobile.locator('#guideIndex').click();
 await mobile.locator('#guideNumber').selectOption('34');
 await mobile.waitForFunction(()=>!document.getElementById('bookPage').hidden && document.getElementById('bookImage').src.endsWith('m-34.jpg'));
 await mobile.locator('#guideZoom').click();
 await mobile.locator('#exitReader').click();
 assert.equal(mobile.url(),before);
 assert(!await dialog.isVisible());
 assert(await mobile.locator('#titleSettingsBack').isVisible());
 const faces=await mobile.evaluate(()=>{
 const node=document.createElement('div');document.body.append(node);
 node.innerHTML=Originals.face(Originals.star(4).photo)+Originals.face(Originals.star(7).photo);
 const result=Array.from(node.children,n=>getComputedStyle(n).backgroundImage);node.remove();return result;
 });
 assert(faces[0].includes('nakasaka-v2.webp')&&faces[1].includes('original-stars.webp'));
 console.log('Reader and faces OK',width);

 await mobile.locator('#titleSettingsBack').click();
 const live='https://tomato-tomato-jp.github.io/chili-tomato-studio/the-legacy/';
 assert.equal(await mobile.locator('meta[property="og:url"]').getAttribute('content'),live);
 assert.equal(await mobile.locator('meta[property="og:image"]').getAttribute('content'),live+'og-stadium-v1.png');
 const png=fs.readFileSync(root+'og-stadium-v1.png');
 assert.equal(png.readUInt32BE(16),1200); assert.equal(png.readUInt32BE(20),630);
 await mobile.evaluate(()=>{
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>{window.copied=v}}});
 });
 await mobile.locator('#shareGame').click();
 assert(await mobile.locator('#sharePanel').evaluate(d=>d.open&&d.scrollWidth<=d.clientWidth));
 const x=new URL(await mobile.locator('#shareX').getAttribute('href'));
 const line=new URL(await mobile.locator('#shareLine').getAttribute('href'));
 assert.equal(x.searchParams.get('url'),live);
 assert.equal(line.searchParams.get('text'),x.searchParams.get('text')+'\n'+live);
 await mobile.locator('#copyGameUrl').click();
 assert.equal(await mobile.evaluate(()=>window.copied),live);
 await mobile.locator('#closeShare').click();
 await mobile.locator('#publicLinks a').click();
 await mobile.waitForURL(origin+root+'terms.html');
 assert.equal(await mobile.locator('h1').innerText(),'利用規約');
 assert.equal(digest(fs.readFileSync(root+'terms.html','utf8').match(/<svg class="titleWordmark"[\s\S]*?<\/svg>/)[0]),hashes.wordmark);
 console.log('Share & terms OK',width);
 await mobile.close();
}
const iosGuide=await b.newPage({viewport:{width:390,height:844},userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'});
iosGuide.setDefaultTimeout(8000);
await iosGuide.route('https://www.googletagmanager.com/**',r=>r.abort());
await iosGuide.addInitScript(()=>{Object.defineProperty(navigator,'standalone',{value:true});Object.defineProperty(navigator,'canShare',{value:()=>true});Object.defineProperty(navigator,'share',{value:async data=>window.sharedSize=data.files[0].size})});
await iosGuide.goto(origin+'the-legacy/');
await iosGuide.locator('.guideRow .guideLaunch').click();
assert.equal(await iosGuide.locator('#playerGuide a[href]').count(),0);
await iosGuide.locator('#playerGuide a[download]').click();
await iosGuide.getByText('PDFを保存・共有',{exact:true}).click();
assert.equal(await iosGuide.evaluate(()=>window.sharedSize),4508138);
await iosGuide.locator('#readGuide').click();
await iosGuide.locator('#exitReader').click();
assert(await iosGuide.locator('#titleSettings').isVisible());
await iosGuide.close();
console.log('iOS standalone simulation OK');
await prod.goto(origin+'the-legacy/');
await prod.evaluate(async()=>{
 const d=await db();
 if(d.name!=='DiamondLegacyAlpha')throw Error('Unexpected production storage');
 await dbWrite(d,'release-test','existing');
 await navigator.serviceWorker.ready;
});
await prod.reload();
async function checkCompetitions(){
 await prod.evaluate(async()=>{
 if(await dbRead(await db(),'release-test')!=='existing')throw Error('Save probe missing');
 const pool=Originals.create();
 if(pool.index.length!==130||pool.clubs.length!==5)throw Error('Starter pool');
 if(!document.querySelector('script[src*="original.js?v=100515c4"]'))throw Error('Starter cache');
 const totals={};
 for(const [id,park] of Object.entries(LegacyAccessories.parks())){
  if(!/^p[012]-/.test(id))continue;
  const club={id:park.clubId,league:+id[1]},div=division(club);
  const brand=dlCompetitionBrand(dlCompKey(club.league,club,div));
  const holder=document.createElement('div');
  holder.innerHTML=dlCompetitionHeading(club.league,div,true);
  if(holder.querySelector('img').getAttribute('src')!==brand.logo)throw Error('Mismatched competition');
  totals[brand.code]=(totals[brand.code]||0)+1;
 }
 for(const [code,n] of Object.entries({CL:6,SL:6,PL:15,GL:15})){
  if(totals[code]!==n)throw Error(code+' count');
  const img=new Image();img.src='./art-v2/brands/comp-'+code+'.webp';await img.decode();
  if(img.naturalWidth!==360)throw Error('Cannot display '+code);
 }
 });
}
await checkCompetitions();
await prod.context().setOffline(true);
await prod.reload();
await checkCompetitions();
await prod.context().setOffline(false);
await prod.addInitScript(()=>Object.defineProperty(navigator,'standalone',{value:true}));
await prod.goto(origin+'diamond-legacy/');
assert(prod.url().includes('/diamond-legacy/'));
await checkCompetitions();
assert.deepEqual(problems,[]);
await prod.close();
console.log('Production, offline and installed legacy paths: logos and save probe passed');
const p=await b.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(6500);
p.on('pageerror',e=>{throw e});p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,350))});
p.on('response',r=>{if(r.status()>=400)console.log('Bad',r.url())});
const bad=[];p.on('response',r=>{if(r.status()>=400)bad.push(r.url())});
await p.goto('http://127.0.0.1:8787/3f611c071e2df46542a16bcb9524f0dd/');
await p.locator('.tile').first().waitFor({timeout:15000});
await p.waitForFunction(()=>D.WBC?.length>0,null,{timeout:25000});
console.log(await p.evaluate(()=>Object.entries(D).map(([k,v])=>k+v.length).join(' ')));
await p.evaluate(async()=>{
 const doc=new DOMParser().parseFromString(await (await fetch(dev+'index.html')).text(),'text/html');
 if(!doc.querySelector('.titleWordmark').isEqualNode(document.querySelector('#brand svg')))throw Error('Official logo differs');
 for(const year of [2027,2031,2035,2039,2043,2047]){
 const pitchers=D.WBC.filter(x=>x.f.年度===year&&x.f.代表==='アメリカ合衆国'&&x.f.投手OVA!=null);
 if(pitchers.length<10||pitchers.some(x=>x.f.登録区分!=='プロ'))throw Error('US WBC '+year);
}
if(!D.WBC.some(v=>v.f.選手名.includes('Wade'))||new Set(D.WBC.map(v=>v.f.年度)).size!==6)throw Error('WBC');
 if(D.球場カード.length!==D.球団.length*5||D.スターター.length!==130)throw Error('Missing cards');
});
async function check(sel){
 await p.waitForFunction(q=>document.querySelector(q).shadowRoot.querySelector('link').sheet,sel);
 const v=await p.locator(sel+' .ed-ova').first().evaluate(el=>{
 const box=el.getBoundingClientRect(),w=el.closest('.ed-card').getBoundingClientRect().width;
 return [box.width/w,Array.from(el.querySelectorAll('small')).map(s=>[s.textContent,getComputedStyle(s).display,s.offsetTop]),[...el.closest('.ed-card').querySelectorAll('.ed-stats small')].every(s=>getComputedStyle(s).display==='block')];
 });
 console.log(sel,JSON.stringify(v));assert(v[0]<0.27&&v[1].every(s=>s[1]==='block')&&v[2]);
 if(sel!=='.tile:nth-child(2) .host')assert(v[1].length===2&&v[1][1][2]>v[1][0][2]);
}
await p.fill('#q','大神');await p.locator('.tile .ed-ova').first().waitFor();
for(const width of [375,390,430]){await p.setViewportSize({width,height:844});await check('.tile:first-child .host');await p.fill('#q','ハチロー');await p.locator('.tile .ed-ova').first().waitFor();await p.fill('#q','大神');await p.locator('.tile .ed-ova').first().waitFor()}
await p.evaluate(()=>{if(document.querySelector('iframe').sandbox.contains('allow-same-origin'))throw Error('Save isolation');if(D.負傷.length!==15)throw Error('Injury list')});
await p.evaluate(async()=>{
 for(const [code,count] of [['CL',6],['SL',6],['PL',15],['GL',15]]){
  const league=D.リーグ.find(x=>x.f.略称===code);
  if(league?.f.球団数!==count||!league.photo.endsWith('comp-'+code+'.webp'))throw Error(code+' badge');
  const image=new Image();image.src=new URL(league.photo,dev);await image.decode();
  for(const [k,n] of [['球団',1],['球場カード',5],['キャリア球場',2]]){
   if(D[k].filter(x=>x.f.略称===code).length!==count*n)throw Error(k+code)
  }
 }
 if(D.地区.length!==6||D.地区.some(x=>x.f.球団数!==5))throw Error('MBL divisions');
 openTab('球団',{リーグ:'プライムリーグ',地区:'東地区'});if(rows.length!==5)throw Error('district filters');
 if(!rows.some(x=>x.f.球団.includes('ニューヨーク')))throw Error('PL East roster');
});
const touch=await p.context().newCDPSession(p);
await touch.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
async function touchTilt(){
 const host=p.locator('#large.tilt');await host.scrollIntoViewIfNeeded();
 const r=await host.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
 const scroll=await p.locator('#detail').evaluate(d=>d.scrollTop);
 await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
 await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x-65,y:y+60}]});
 await p.waitForFunction(()=>parseFloat(document.querySelector('#large').shadowRoot.querySelector('.ed-card').style.getPropertyValue('--beam'))<-42);
 await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await p.waitForFunction(()=>document.querySelector('#large').shadowRoot.querySelector('.ed-card').style.getPropertyValue('--turn')==='rotateX(0deg) rotateY(0deg)');
 assert.equal(await p.locator('#detail').evaluate(d=>d.scrollTop),scroll);
 console.log('Touch reflection and release passed');
}
async function tilt(){
 const host=p.locator('#large.tilt');await host.waitFor();await host.scrollIntoViewIfNeeded();
 const r=await host.boundingBox(),x=r.x+r.width/2,y=r.y+r.height/2;
 await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+65,y-54,{steps:4});
 await p.waitForFunction(()=>{const c=document.querySelector('#large').shadowRoot.querySelector('.ed-card');return getComputedStyle(c).transform.startsWith('matrix3d')&&parseFloat(c.style.getPropertyValue('--beam'))>-20});
 await p.mouse.up();
 await p.waitForFunction(()=>document.querySelector('#large').shadowRoot.querySelector('.ed-card').style.getPropertyValue('--turn')==='rotateX(0deg) rotateY(0deg)');
}
for(const tab of await p.evaluate(()=>Object.keys(D))){
 await p.evaluate(t=>openTab(t),tab);
 await p.waitForTimeout(140);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab);
 if(tab==='スターター'){
   for(const [name,file] of [['中坂','nakasaka-v2.webp'],['ハチロー','original-stars.webp']]){
    await p.locator('#q').fill(name);
    const face=p.locator('.tile .or-face').first();
    await face.waitFor();
    await p.waitForFunction(file=>Array.from(document.querySelectorAll('.tile .host')).some(t=>{const e=t.shadowRoot?.querySelector('.or-face');return e&&getComputedStyle(e).backgroundImage.includes(file)}),file);
    await face.evaluate(async e=>{const im=new Image();im.src=getComputedStyle(e).backgroundImage.slice(5,-2);await im.decode()});
    console.log('DB portrait OK',name,file);
   }
   await p.locator('#q').fill('');
   await p.waitForTimeout(140);
 }
 await p.locator(tab==='戦力比較'?'tbody tr':'.tile').first().click();
 await p.waitForTimeout(120);
 if(await p.locator('#large').count())await p.waitForFunction(()=>document.querySelector('#large')?.shadowRoot?.lastChild.innerHTML);
 if(['スターター','球場カード','ギア','WBC'].includes(tab)){await tilt();await touchTilt()}
 if(['WBC','スターター','オリジナル'].includes(tab)){
 await p.locator('#flip').click();
 await p.waitForFunction(()=>document.querySelector('#flip')?.textContent==='表面');if(tab==='スターター')await tilt();
 }
 await p.locator('#close').click()
}
await p.evaluate(async()=>{const urls=[...new Set(Object.values(D).flat().filter(x=>x.photo).map(x=>new URL(x.photo,dev).href))];for(let i=0;i<urls.length;i+=25)await Promise.all(urls.slice(i,i+25).map(u=>fetch(u,{method:'HEAD'})))});
await p.evaluate(()=>openTab('オリジナル'));
await p.fill('#q','大神');
await p.locator('.tile').first().click();await p.locator('#flip').click();
for(let i=0;i<2;i++)await p.locator('#controls button').filter({hasText:'次へ'}).click();
const chart=p.locator('#large .ed-arm-map');
await chart.waitFor({timeout:5000});
assert.equal(await chart.locator('[data-arm-item]').count(),7);
const toggle=chart.locator('[data-arm-slot]').first();
await toggle.click({timeout:4000});assert.equal(await toggle.getAttribute('data-step'),'1');
console.log('probe: pitch map '+await chart.evaluate(m=>{
 const rect=m.getBoundingClientRect(),foot=m.closest('.ed-card').querySelector('.ed-backfoot').getBoundingClientRect();
 return JSON.stringify([rect.width,rect.height,foot.top-rect.bottom])
}));
await p.locator('#close').click();
await p.evaluate(()=>openTab('WBC'));
await p.fill('#q','Wade Justice');await p.evaluate(()=>{choices.レア.value='LR';apply()});
await p.locator('.tile').first().waitFor();
await p.locator('.tile').first().click();await p.locator('#flip').click();await p.locator('#close').click();
await p.evaluate(()=>openTab('球場カード'));
await p.locator('summary').click();
await p.locator('label').filter({hasText:/^レア/}).locator('select').selectOption('LR');
assert.equal(await p.evaluate(()=>rows.length),228);
await p.context().setOffline(true);await p.reload();await p.waitForFunction(()=>D.WBC?.length>0,null,{timeout:25000});
assert.equal(bad.length,0);
}finally{await b.close()}
