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
const b=await chromium.launch({channel:'chrome'});
try{
const p=await b.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(6500);
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,350))});
p.on('response',r=>{if(r.status()>=400)console.log('Bad',r.url())});
const bad=[];p.on('response',r=>{if(r.status()>=400)bad.push(r.url())});
await p.goto('http://127.0.0.1:8787/3f611c071e2df46542a16bcb9524f0dd/');
await p.locator('.tile').first().waitFor({timeout:15000});
await p.waitForFunction(()=>D.WBC?.length>0,null,{timeout:25000});
console.log(await p.evaluate(()=>Object.entries(D).map(([k,v])=>k+v.length).join(' ')));
await p.evaluate(async()=>{
 const doc=new DOMParser().parseFromString(await (await fetch(dev+'index.html')).text(),'text/html');
 if(!doc.querySelector('.titleWordmark').isEqualNode(document.querySelector('#brand svg')))throw Error('Official logo differs');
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
