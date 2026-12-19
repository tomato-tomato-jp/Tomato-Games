import {chromium} from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'chrome'});
try{
const p=await b.newPage({viewport:{width:390,height:844}});p.setDefaultTimeout(6000);
const errors=[];p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
for(const n of [180,192,512]){
 const url=await p.evaluate(n=>{let el=document.createElement('canvas');el.width=el.height=n;let c=el.getContext('2d');c.scale(n/512,n/512);c.fillStyle='#0b1721';c.fillRect(0,0,512,512);c.strokeStyle='#7ae2cf';c.lineWidth=10;c.beginPath();c.moveTo(256,44);c.lineTo(469,256);c.lineTo(256,468);c.lineTo(43,256);c.closePath();c.stroke();c.fillStyle='#7ae2cf';c.textAlign='center';c.font='bold 45px sans-serif';c.fillText('LEGACY',256,206);c.fillStyle='white';c.font='bold 140px sans-serif';c.fillText('DB',256,332);return el.toDataURL()},n);
 fs.writeFileSync('the-legacy-db/'+n+'.png',Buffer.from(url.split(',')[1],'base64'));
}
const url='http://127.0.0.1:8787/the-legacy-db/';
await p.goto(url);
const data={version:'test',teams:[{team:'A'}],players:[{name:'Sample',order:1,team:'A',grade:'R',id:1,field:{},stats:{hr:1,sb:2,rbi:3},pos:'DH',bat:Array(6).fill(60),pit:Array(6).fill(20),ova:55}],gear:[{name:'Test',boost:Array(12).fill(1)}],parks:[{id:'park'}],leagues:[{cities:['X']}],labels:['ミート','パワー','走力','守備','肩力','選球眼','球速','球威','制球','変化球','スタミナ','安定感']};
await p.locator('#file').setInputFiles({name:'fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
await p.locator('tbody tr').first().click();
await p.getByText('Sample',{exact:true}).first().click();
await p.locator('dialog button').click();
for(const i of [2,3,4,0])await p.locator('nav button').nth(i).click();
await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));await p.reload();
await p.context().setOffline(true);await p.reload();await p.locator('tbody tr').first().waitFor();
assert.deepEqual(errors,[]);console.log('Import, navigation, detail and offline reload passed');
}finally{await b.close()}