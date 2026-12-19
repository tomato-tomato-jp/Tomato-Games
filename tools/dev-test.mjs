import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await chromium.launch({channel:'chrome'});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(/google-analytics|googletagmanager/.test(r.url())&&page.url().includes('-dev/'))errors.push(r.url())});
 const url='http://127.0.0.1:8799/Tomato-Games/the-legacy';
 fs.symlinkSync(fs.realpathSync('release/the-legacy-dev'),'check/Tomato-Games/the-legacy-dev');
 await page.goto(url+'/');
 await page.evaluate(async()=>{
  await dbWrite(await db(),'sentinel',123);
  localStorage.setItem('DiamondLegacyAudio','{"enabled":false}');
  window.fixture=await buildFullBackup(await db(),{audio:soundPrefs,faces:{},artVersion:2});
 });
 const data=await page.evaluate(async()=>Array.from(new Uint8Array(await window.fixture.arrayBuffer())));
 await page.goto(url+'-dev/');
 assert.match(await page.title(),/DEV/);
 await page.evaluate(async data=>{
  const d=await db();
  if(d.name!=='TheLegacyDev-v1'||await dbRead(d,'sentinel')!==undefined)throw Error('save isolation');
  const f=new File([new Uint8Array(data)],'sample.dlbackup');
  await restoreFullBackup(d,f,await readBackupHeader(f));
  await dbWrite(d,'sentinel',456);saveSoundPrefs();
  if(!localStorage.getItem('tl-dev:DiamondLegacyAudio'))throw Error('preferences');
 },data);
 await page.reload();
 assert.equal(await page.evaluate(async()=>dbRead(await db(),'sentinel')),456);
 await page.goto(url+'/');
 assert.deepEqual(await page.evaluate(async()=>[await dbRead(await db(),'sentinel'),localStorage.getItem('DiamondLegacyAudio')]),[123,'{"enabled":false}']);
 assert.deepEqual(errors,[]);
 console.log('DEV isolation and full backup import passed');
}finally{await browser.close()}
