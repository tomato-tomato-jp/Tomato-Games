import fs from 'node:fs';
import {Script} from 'node:vm';
import {minify} from 'terser';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const src='diamond-legacy/', out='release/diamond-legacy/';
fs.mkdirSync(out,{recursive:true});
assert.equal(fs.readdirSync(out).length,0);
const hash=createHash('sha256');
function write(file,data){
  fs.mkdirSync(out+file.substring(0,file.lastIndexOf('/')+1),{recursive:true});
  fs.writeFileSync(out+file,data);
  hash.update(file).update(data);
}
async function pack(code,inline=false){
  // Preserve global API, serialized properties, callback names and storage keys.
  const {code:result}=await minify(code,{
    compress:false,mangle:{toplevel:false},keep_fnames:true,keep_classnames:true,
    format:{comments:'some',inline_script:inline},sourceMap:false
  });
  new Script(result);
  assert(!/\/\/# sourceMappingURL=/.test(result));
  return result;
}
for(const file of fs.readdirSync(src,{recursive:true}).sort()){
  const stat=fs.lstatSync(src+file);
  assert(!stat.isSymbolicLink());
  if(stat.isDirectory()||file==='sw.js')continue;
  if(file.split('/').some(x=>x.startsWith('.')))continue;
  const data=fs.readFileSync(src+file);
  if(file.endsWith('.js')) write(file,await pack(data.toString()));
  else if(file.endsWith('.html')){
    let html=data.toString(), pos=0, result='';
    for(const m of html.matchAll(/(<script\b[^>]*>)([\s\S]*?)(<\/script\s*>)/gi)){
      result+=html.slice(pos,m.index)+m[1]+(m[2].trim()?await pack(m[2],true):m[2])+m[3];
      pos=m.index+m[0].length;
    }
    result+=html.slice(pos);
    if(file==='index.html'){
      for(const key of ['DiamondLegacyAlpha','save','active'])assert(result.includes('"'+key+'"')||result.includes("'"+key+"'"));
      assert(result.length<html.length);
    }
    write(file,result);
  }else if(/\.(css|png|jpe?g|webp|svg|ico|gif|woff2?|mp3|m4a|wav|ogg|webmanifest|bin)$/i.test(file)||file==='manifest.json')write(file,data);
  else console.log('Excluded',file);
}
for(const file of ['audio/main.m4a','audio/title.m4a','index.html','manifest.webmanifest','original.js','cards.js','battle.js','accessories.js','welcome.js','bug-report.js','privacy.html','wade-wbc-v1.bin'])assert(fs.existsSync(out+file),file);
const sw=fs.readFileSync(src+'sw.js','utf8');
const id=hash.copy().update(sw).digest('hex').slice(0,16);
const worker=sw.replace('"-editions"','"-editions-'+id+'"');
assert.notEqual(worker,sw);
write('sw.js',await pack(worker));
console.log('Built',id);
