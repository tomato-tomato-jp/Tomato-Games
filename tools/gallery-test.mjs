import {execSync} from 'node:child_process';
console.log('Trees',execSync('git rev-parse HEAD:the-legacy-dev HEAD:the-legacy-db HEAD^{tree}').toString());
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome'});
try{
const p=await b.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(6500);
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,350))});
p.on('response',r=>{if(r.status()>=400)console.log('Bad',r.url())});
const bad=[];p.on('response',r=>{if(r.status()>=400)bad.push(r.url())});
await p.goto('http://127.0.0.1:8787/the-legacy-db/');
await p.locator('.tile').first().waitFor({timeout:15000});
await p.waitForFunction(()=>D.WBC?.length>0,null,{timeout:25000});
console.log(await p.evaluate(()=>Object.entries(D).map(([k,v])=>k+v.length).join(' ')));
await p.evaluate(async()=>{
 const doc=new DOMParser().parseFromString(await (await fetch(dev+'index.html')).text(),'text/html');
 if(!doc.querySelector('.titleWordmark').isEqualNode(document.querySelector('#brand svg')))throw Error('Official logo differs');
 if(!D.WBC.some(v=>v.f.選手名.includes('Wade'))||new Set(D.WBC.map(v=>v.f.年度)).size!==6)throw Error('WBC');
 if(D.球場カード.length!==D.球団.length*5||D.スターター.length!==130)throw Error('Missing cards');
});
for(const tab of await p.evaluate(()=>Object.keys(D))){
 await p.evaluate(t=>openTab(t),tab);
 await p.waitForTimeout(140);
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),tab);
 await p.locator('.tile').first().click();
 await p.waitForTimeout(120);
 if(await p.locator('#large').count())await p.waitForFunction(()=>document.querySelector('#large')?.shadowRoot?.lastChild.innerHTML);
 if(['WBC','スターター','オリジナル'].includes(tab)){
 await p.locator('#flip').click();
 await p.waitForFunction(()=>document.querySelector('#flip')?.textContent==='表面');
 }
 await p.locator('#close').click()
}
console.log(await p.evaluate(()=>['リーグ','球団','戦術','キャリア球場','WBC'].map(t=>D[t][0].f)));
assert.equal(bad.length,0);
}finally{await b.close()}
