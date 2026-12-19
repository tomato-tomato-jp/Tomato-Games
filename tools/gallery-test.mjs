import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome'});
try{
const p=await b.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(6500);
p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,350))});
p.on('response',r=>{if(r.status()>=400)console.log('Bad',r.url())});
const bad=[];p.on('response',r=>{if(r.status()>=400)bad.push(r.url())});
await p.goto('http://127.0.0.1:8787/the-legacy-db/');
await p.locator('.tile').first().waitFor();
console.log(await p.locator('#meta').innerText());
await p.evaluate(async()=>{
 const all=[...D.art,...Object.values(D.extras)];
 const urls=new Set(['original-stars.webp','faces-v1.webp','gear-1.webp','gear-2.webp','gear-3.webp']);
 for(const html of all)for(const m of html.matchAll(/<img[^>]*src="([^"]+)"/g))urls.add(m[1]);
 const paths=[...urls];console.log('assets',paths.length);
 for(let i=0;i<paths.length;i+=8)await Promise.all(paths.slice(i,i+8).map(async path=>{const img=new Image();img.src=new URL(path,dev).href;try{await img.decode()}catch{throw Error(img.src)}}))
});
async function check(sel){
 await p.waitForFunction(q=>document.querySelector(q).shadowRoot.querySelector('link').sheet,sel);
 const v=await p.locator(sel+' .ed-ova').first().evaluate(el=>{
 const box=el.getBoundingClientRect(),w=el.closest('.ed-card').getBoundingClientRect().width;
 return [box.width/w,Array.from(el.querySelectorAll('small')).map(s=>[s.textContent,getComputedStyle(s).display,s.offsetTop]),[...el.closest('.ed-card').querySelectorAll('.ed-stats small')].every(s=>getComputedStyle(s).display==='block')];
 });
 console.log(sel,JSON.stringify(v));assert(v[0]<0.27&&v[1].every(s=>s[1]==='block')&&v[2]);
 if(sel!=='.tile:nth-child(2) .art')assert(v[1].length===2&&v[1][1][2]>v[1][0][2]);
}
for(const width of [375,390,430]){await p.setViewportSize({width,height:844});await check('.tile:first-child .art');await check('.tile:nth-child(2) .art')}
await p.locator('.tile').first().click();
await check('#large');
await p.getByText('裏面を見る').click();await p.locator('#large .ed-back').first().waitFor();await p.locator('#detail>button').click();
for(const i of [1,2,3,0,4]){
 await p.locator('nav button').nth(i).click();
 if(i>0&&i<4){
 await p.locator('.tile').first().click();
 console.log(i,await p.locator('#large .ed-card').boundingBox(),await p.locator('#large img').evaluateAll(a=>a.map(x=>x.src)));
 await p.locator('#detail>button').click();
 await p.locator('#mode').click();console.log('rows',await p.locator('tbody tr').count());await p.locator('#mode').click();
 }}
console.log('Bad requests',bad);assert.deepEqual(bad,[]);
await p.context().setOffline(true);await p.reload();await p.locator('.tile').first().waitFor();
assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
}finally{await b.close()}