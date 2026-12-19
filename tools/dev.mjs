import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const dir='release/the-legacy-dev/';
fs.cpSync('release/the-legacy',dir,{recursive:true});
const hash=createHash('sha256');
for(const name of fs.readdirSync(dir,{recursive:true}).sort()){
 if(!/\.(js|html|webmanifest)$/.test(name)||name==='sw.js')continue;
 const path=dir+name;
 let s=fs.readFileSync(path,'utf8');
 if(name==='index.html'){
  s=s.replace(/<script async src="https:\/\/www\.googletagmanager\.com[^"]*"><\/script><script>window\.dataLayer[\s\S]*?<\/script>/,'')
    .replaceAll('DiamondLegacyAlpha','TheLegacyDev-v1')
    .replaceAll('data-version-prefix="','data-version-prefix="DEV · ')
    .replace('THE LEGACY | Alpha','THE LEGACY DEV | Alpha')
    .replace('<title>THE LEGACY','<title>THE LEGACY DEV')
    .replace('</head>','<meta name="robots" content="noindex,nofollow"><style>[data-version-prefix]{color:#ffbd59!important}</style></head>')
    .replace('diamond-legacy-"+new Date','the-legacy-dev-"+new Date');
  assert(s.includes('TheLegacyDev-v1')&&s.includes('DEV · '));
 }
 if(name==='privacy.html')s=s.replace(/<p>利用状況を把握[^]*?<\/p>/,'<p>開発版ではGoogle Analyticsによる計測を行いません。セーブは本番と別に保存されます。</p>');
 if(name==='manifest.webmanifest'){
   const m=JSON.parse(s);m.name=m.short_name='THE LEGACY DEV';s=JSON.stringify(m);
 }
 s=s.replace(/\b(localStorage|sessionStorage)\.(getItem|setItem|removeItem)\(/g,'$1.$2("tl-dev:"+');
 assert(!/DiamondLegacyAlpha|googletagmanager\.com|G-8XHJHNE9PN|(?:localStorage|sessionStorage)\.clear\(/.test(s),name);
 hash.update(s);fs.writeFileSync(path,s);
}
const worker=dir+'sw.js';
const sw=fs.readFileSync(worker,'utf8').replaceAll('the-legacy-shell-','the-legacy-dev-shell-').replaceAll('the-legacy-art-v2','the-legacy-dev-art-v2').replace('-editions-','-dev-'+hash.digest('hex').slice(0,10)+'-');
assert(sw.includes('the-legacy-dev-shell-')&&!sw.includes('the-legacy-shell-'));
fs.writeFileSync(worker,sw);
