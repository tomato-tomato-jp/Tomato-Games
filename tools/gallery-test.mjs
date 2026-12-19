import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome'});
try{
const p=await b.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(6500);
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,350))});
p.on('response',r=>{if(r.status()>=400)console.log('Bad',r.url())});
await p.goto('http://127.0.0.1:8787/the-legacy-db/');
await p.locator('.tile').first().waitFor();
console.log(await p.locator('#meta').innerText());
await p.locator('.tile').first().click();
await p.getByText('裏面を見る').click();await p.locator('#large .ed-back').first().waitFor();await p.locator('#detail>button').click();
for(const i of [1,2,3,0,4]){
 await p.locator('nav button').nth(i).click();
 if(i>0&&i<4){
 await p.locator('.tile').first().click();
 console.log(i,await p.locator('#large .ed-card').boundingBox(),await p.locator('#large img').evaluateAll(a=>a.map(x=>x.src)));
 await p.locator('#detail>button').click();
 await p.locator('#mode').click();console.log('rows',await p.locator('tbody tr').count());await p.locator('#mode').click();
 }}
assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
}finally{await b.close()}