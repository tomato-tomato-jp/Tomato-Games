import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
execFileSync(process.execPath,['tools/db-icons.cjs']);
for(const n of [180,192,512])for(const part of fs.readFileSync('3f611c071e2df46542a16bcb9524f0dd/'+n+'.png').toString('base64').match(/.{1,2000}/g))console.log('ICON'+n+' '+part);
console.log('HASHES '+JSON.stringify(JSON.parse(fs.readFileSync('3f611c071e2df46542a16bcb9524f0dd/icon-hashes.json'))));
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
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
for(const tab of await p.evaluate(()=>Object.keys(D))){
 await p.evaluate(t=>openTab(t),tab);
 await p.waitForTimeout(140);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab);
 await p.locator(tab==='戦力比較'?'tbody tr':'.tile').first().click();
 await p.waitForTimeout(120);
 if(await p.locator('#large').count())await p.waitForFunction(()=>document.querySelector('#large')?.shadowRoot?.lastChild.innerHTML);
 if(['WBC','スターター','オリジナル'].includes(tab)){
 await p.locator('#flip').click();
 await p.waitForFunction(()=>document.querySelector('#flip')?.textContent==='表面');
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
