import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const browser=await chromium.launch({channel:'chrome'});
try {
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:390,height:844}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:8799/')?r.continue():r.abort());
  const url='http://127.0.0.1:8799/Tomato-Games/diamond-legacy/';
  async function open(folder){
    const link='check/Tomato-Games/diamond-legacy';
    if(fs.existsSync(link))fs.unlinkSync(link);
    fs.symlinkSync(fs.realpathSync(folder),link);
    await page.goto(url,{waitUntil:'load'});
    await page.waitForFunction(()=>typeof dbWrite==='function'&&document.body.innerText.trim().length>10);
    assert.match(await page.title(),/^THE LEGACY/);assert.equal(await page.evaluate(()=>performance.getEntriesByType('navigation')[0].decodedBodySize),fs.statSync(folder+'/index.html').size);
    assert.deepEqual(errors,[]);
  }
  await open('diamond-legacy');
  const sample={year:2031,players:[{name:'検証用',stats:{hr:18}}]};
  await page.evaluate(async s=>{localStorage.setItem('legacy-test','ok');await dbWrite(await db(),'legacy-test',s)},sample);
  fs.symlinkSync(fs.realpathSync('release/the-legacy'),'check/Tomato-Games/the-legacy');
  fs.unlinkSync('check/Tomato-Games/diamond-legacy');
  fs.symlinkSync(fs.realpathSync('release/diamond-legacy'),'check/Tomato-Games/diamond-legacy');
  await page.goto(url+'?test=1#demo').catch(e=>{if(!e.message.includes('ERR_ABORTED'))throw e});
  await page.waitForURL(url.replace('diamond-','the-')+'?test=1#demo');
  await page.waitForFunction(()=>typeof dbWrite==='function'&&document.body.innerText.trim().length>10);
  assert.deepEqual(errors,[]);
  assert.deepEqual(await page.evaluate(async()=>[await dbRead(await db(),'legacy-test'),localStorage.getItem('legacy-test'),SAVE_MANIFEST]),[sample,'ok','active-manifest-v3']);
  await page.evaluate(async()=>dbWrite(await db(),'legacy-test',{year:2032}));
  await open('diamond-legacy');
  assert.deepEqual(await page.evaluate(async()=>dbRead(await db(),'legacy-test')),{year:2032});
  console.log('Same-origin storage round trip passed');
} finally {await browser.close()}
