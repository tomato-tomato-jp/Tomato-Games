const {chromium}=require('playwright-core');
const fs=require('node:fs'), crypto=require('node:crypto');
const db='3f611c071e2df46542a16bcb9524f0dd/', dev='54c63397e2af9bb0ef3eef025f731ce8/';
const svg=fs.readFileSync(dev+'index.html','utf8').match(/<svg class="titleWordmark"[\s\S]*?<\/svg>/)[0];
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const hashes={wordmark:hash(svg)};
(async()=>{
const browser=await chromium.launch(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{channel:'chrome'});
try{
for(const width of [180,192,512]){
 const page=await browser.newPage({viewport:{width,height:width}});
 await page.setContent(`<!doctype html><style>
 body{margin:0;background:radial-gradient(ellipse at 50% 6%,#16515a,#092836 52%,#05141f 95%);height:100vh}
 .titleWordmark{display:block;width:94%;position:absolute;top:22%;left:3%;overflow:visible}
 .badge{position:absolute;top:66%;left:32%;width:36%;height:16%;background:#83e6d3;border-radius:2.8vw;color:#082230;display:grid;place-items:center;font:700 12vw/1 Arial,sans-serif;letter-spacing:.8vw;text-indent:.8vw}
 </style>${svg}<div class="badge">DB</div>`);
 const file=width+'.png';
 hashes[file]=hash(await page.screenshot({path:db+file}));
 await page.close();
}
fs.writeFileSync(db+'icon-hashes.json',JSON.stringify(hashes,null,2)+'\n');
}finally{await browser.close()}
})();