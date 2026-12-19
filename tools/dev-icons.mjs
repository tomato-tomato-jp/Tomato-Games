import {chromium} from 'playwright-core';
import fs from 'node:fs';
import assert from 'node:assert/strict';
export async function devIcons(root){
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const page=await browser.newPage();
  const files=['index.html','manifest.webmanifest','sw.js'];
  for(const name of ['apple-touch-icon','icon-192','icon-512']){
   const src=name+'.png', dest=name+'-mono-v1.png';
   const size=name.startsWith('apple')?180:Number(name.slice(5));
   const data=await page.evaluate(async({url,size})=>{
    const img=new Image();img.src=url;await img.decode();
    if(img.width!==size||img.height!==size)throw Error('Unexpected icon dimensions');
    const c=document.createElement('canvas');c.width=c.height=size;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(img,0,0);
    const pixels=ctx.getImageData(0,0,size,size), p=pixels.data;
    for(let i=0;i<p.length;i+=4){
      const y=Math.round(.2126*p[i]+.7152*p[i+1]+.0722*p[i+2]);
      p[i]=p[i+1]=p[i+2]=y;
    }
    ctx.putImageData(pixels,0,0);
    const result=c.toDataURL('image/png');
    img.src=result;await img.decode();ctx.drawImage(img,0,0);
    const q=ctx.getImageData(0,0,size,size).data;
    for(let i=0;i<q.length;i+=4)if(q[i]!==q[i+1]||q[i]!==q[i+2])throw Error('Color mismatch');
    return result.split(',')[1];
   },{url:'data:image/png;base64,'+fs.readFileSync(root+src,'base64'),size});
   const png=Buffer.from(data,'base64');
   fs.writeFileSync(root+src,png);fs.writeFileSync(root+dest,png);
   for(const file of files){
    const path=root+file;
    const s=fs.readFileSync(path,'utf8');
    fs.writeFileSync(path,s.replaceAll(src,dest));
   }
   assert(fs.readFileSync(root+'sw.js','utf8').includes(dest));
   assert(fs.readFileSync(root+(size===180?'index.html':'manifest.webmanifest'),'utf8').includes(dest));
   console.log('DEV grayscale verified',dest,size);
  }
  const sw=root+'sw.js';
  const code=fs.readFileSync(sw,'utf8');
  assert(code.includes('the-legacy-dev-shell-'));
  fs.writeFileSync(sw,code.replace('the-legacy-dev-shell-','the-legacy-dev-shell-mono1-'));
 }finally{await browser.close()}
}
