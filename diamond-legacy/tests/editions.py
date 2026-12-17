"""From diamond-legacy, run python tests/editions.py after installing Playwright Chromium.
Only a disposable loopback origin and a new incognito context are used.
"""
import os, threading, http.server
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),http.server.SimpleHTTPRequestHandler)
threading.Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
ctx=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith('http://localhost') else r.abort())
page=ctx.new_page()
page.on('pageerror',lambda err:print('ERR',err))
page.on('dialog',lambda d:(print('dialog',d.message),d.accept()))
page.goto(f'http://localhost:{server.server_port}/',wait_until='domcontentloaded')
ev=page.evaluate
print(ev("navigator.storage.estimate()"));ctx.new_cdp_session(page).send("Storage.overrideQuotaForOrigin",{"origin":ev("location.origin"),"quotaSize":2147483648})
print(ev('document.title'))
seed="""async()=>{
 window.w=makeWorld({...setupConfig(),seed:721});world=w;w.legacyWorldId='test1';initCareer(w);window.u=w.players[w.user];u.contract={salary:4500,until:w.year+2};w.finished=true;
 finalizeSeason(w);window.d=await db();await writeSegmented(d,w);
 window.E=Editions;window.m=await E.read(d);window.c=Object.values(m.series)[0];window.p=await E.unpack(await dbRead(d,c.sheets[0].ref));window.rows=E.pool(c,[[c.sheets[0],p]],'LIVE',new Set(w.players.map(q=>q.id)));window.bins=E.binsFor(rows,'','');
 return [m.balance,w.players.length,bins.map(a=>a.length),Math.max(...rows.map(r=>r.ova)),p.clubs[0],p.clubs[12],u.entry,dlArtPath(photoIndexForWorld(w,u)),u.id,rows.find(r=>r.self),typeof disp];
}"""

def test(body):
    print(ev("async()=>{const check=(x,s)=>{if(!x)throw Error(s)};"+body+"}"),flush=True)
print(ev(seed)[:4],flush=True)
test("""
 check(m.balance===4500 && u.contract.until===2029,'multi-year');
 await writeSegmented(d,w);check((await E.read(d)).balance===4500,'double');
 let rng={rng:9384},counts=[0,0,0,0,0],odds=E.probabilities(bins);
 for(let i=0;i<1000000;i++)counts[E.draw(bins,odds,()=>rnd(rng)).grade]++;
 for(let i=0;i<5;i++)check(Math.abs(counts[i]/10000-odds[i])<.18,'frequency');
 check([59,60,74,75,84,85].map(E.rank).join()==='0,1,1,2,2,3','rank');
 check(bins[4].length===1&&bins[4][0].id===u.id,'LR');
 for(let k of ['country','league','district','team']){
  let v=p.clubs[12][k],b=E.binsFor(rows,k,v);
  check(!b[4].length&&b.flat().length&&b.flat().every(r=>r.teams.some(t=>t[k]===v)),'pickup '+k);
  check(Math.abs(E.probabilities(b).reduce((x,y)=>x+y)-100)<.00001,'redist');
 }
 let single=bins[0].find(r=>!r.self),old=await E.read(d);
 window.owned={};await E.buy(d,m,owned,[[single],[],[],[],[]],10,100,'ten');
 let failed=false;try{await E.buy(d,old,{},bins,1,100,'stale')}catch{failed=true}
 check(failed&&m.balance===3500&&owned[single.key].count===50&&(await E.read(d)).pending.cards.length===50,'purchase');
 let alive=new Set(w.players.map(p=>p.id));alive.delete(single.id);
 check(!E.pool(c,[[c.sheets[0],p]],'LIVE',alive).some(x=>x.id===single.id)&&(await E.holdings(d))[single.key].count===50,'retirement');
 let frozen=E.pool(c,[[c.sheets[0],p]],'LEGACY',alive).find(x=>x.id===single.id);
 check(frozen&&frozen.key!==single.key,'legacy');
 window.backup1=await buildFullBackup(d,{});
 window.single=single;
 return ['odds',counts,'backup',backup1.size];
""")
test("""
 dlLife(w).queue=[];w.market.phase='signed';
 check(dlwStart(w,dlwOffers(w)[0]?.club??null),'winter start');
 for(let i=0;i<56;i++)dlwRound(w);
 await writeSegmented(d,w);m=await E.read(d);c=m.series[c.key];
 let h=c.sheets.find(s=>s.winter),win=await E.unpack(await dbRead(d,h.ref)),winterRows=E.pool(c,[[h,win]],'LEGACY',new Set());
 check(winterRows.some(r=>String(r.id).startsWith('W'))&&winterRows.every(r=>r.teams[0].winter),'winter native');
 check(winterRows.some(r=>r.self)&&winterRows.find(r=>r.self).key!==rows.find(r=>r.self).key,'winter guest');
 check(m.balance===3500,'no winter coin');
 check(retireUser(w),'retire');await writeSegmented(d,w);let book=await storeLegacyBook(d,w);
 check(book&&validLegacyBook(book),'book');
 m=await E.read(d);check(m.series[c.key].book,'fixed');
 window.previous=m.series[c.key];
 return ['winter',winterRows.length,book.title,previous.sheets.length];
""")
test("""
 let initial=previous.sheets.length;
 world=w=makeWorld({...setupConfig(),seed:721});w.legacyWorldId='test2';initCareer(w);u=w.players[w.user];
 let oldTeam=u.team;u.stats[0].hr=4;transfer(w,u,12,'trade');u.stats[0].hr=9;
 u.contract={salary:7000,until:w.year};w.finished=true;
 w.intl??={};w.intl.amateurs={nations:{JP:[]}};
 for(let i=0;i<100;i++)w.intl.amateurs.nations.JP.push({...copy(u),name:'Scout '+i,id:i+20000,amateurId:'AM:JP:'+i,age:20,bat:Array(6).fill(80),batPot:Array(6).fill(90)});
 let signed=dlAmateurScout(w);
 check(signed.length>0,'scouts');
 finalizeSeason(w);await writeSegmented(d,w);
 let first=historyPlayer(w.history.at(-1),u.id);u.bat[0]=1;
 dlLife(w).queue=[];check(retireUser(w),'second retirement');await storeLegacyBook(d,w);
 m=await E.read(d);check(m.balance===10500&&m.series[previous.key].sheets.length===initial,'continuity');
 check((await loadLegacyBooks(d)).length===2,'books');
 let c2=m.series['c'+legacyId(w)],h=c2.sheets[0],ix=await E.unpack(await dbRead(d,h.ref)),det=await E.unpack(await dbRead(d,h.ref+'-data')),rr=E.pool(c2,[[h,ix]],'LEGACY',new Set()),r=rr.find(r=>r.self);
 check(rr.some(r=>w.players[r.id]?.amateurOriginId)&&!rr.some(r=>String(r.id).startsWith('AM:')),'amateur');
 check(r.teams[0].id===oldTeam&&r.teams[1].id===12&&det[r.i].lines.map(x=>x[0].hr).join()==='4,5','segments');
 check(det[r.i].bat[0]===first.bat[0]&&r.ova===first.edition.ova&&r.key!==E.pool(previous,[[previous.sheets[0],p]],'LEGACY',new Set()).find(x=>x.self).key,'freeze');
 delete m.pending;
 m.albums=[{name:'Test',keys:[single.key],cover:single.key}];owned[single.key].fav=true;
 for(let b of Object.values(m.series)){
  let h=b.sheets[0],q=await E.unpack(await dbRead(d,h.ref));
  await E.buy(d,m,owned,E.binsFor(E.pool(b,[[h,q]],'LEGACY',new Set()),'',''),1,100,b.id);delete m.pending;
 }
 check(m.balance===10300&&m.seq===60,'two books');
 window.backup2=await buildFullBackup(d,{});
 return ['two books',m.balance,m.seq,signed.length,backup2.size];
""")
test("""
 return [await navigator.storage.estimate()]
""")
test("""
 let result=await restoreFullBackup(d,backup1,await readBackupHeader(backup1));
 let a=await E.read(d);
 check(result.keptCards&&a.balance===10300&&a.seq===60,'rollback');
 await new Promise((res,rej)=>{let t=d.transaction('save','readwrite');t.objectStore('save').clear();t.oncomplete=res;t.onabort=rej});
 await restoreFullBackup(d,backup2,await readBackupHeader(backup2));
 let b=await E.read(d),o=await E.holdings(d);
 check(o[single.key].fav&&b.albums[0].cover===single.key,'album restore');
 check(b.balance===10300&&b.seq===60&&o[single.key].count===50&&Object.keys(b.series).length===2,'restore');
 check((await E.unpack(await dbRead(d,single.h.ref+'-data')))[single.i].age===o[single.key].age,'restore data');
 let list=Array.from({length:50000},(_,i)=>({...o[single.key],name:'選手'+i,ova:i%99,last:i,count:i%20}));
 let times=[];for(let i=0;i<10;i++){let t=performance.now(),a=E.search(list,{series:'LIVE'},'選手',1);times.push(Math.round(performance.now()-t));check(a.length===50000&&a[0].ova===98,'search')}
 return ['restore',b.balance,times];
""")
test("""
 let b=(await loadLegacyBooks(d))[0];b.id='old:33:2027:old';b.seasons[0].salary=10;
 let old=await E.sync(d,null,null,[b]);check(old.series['c'+b.id]?.partial&&old.balance===10310,'old book');
 let before=old.balance;await E.preserveSalary(d,await dbRead(d,SAVE_MANIFEST));check((await E.read(d)).balance===before,'re-read salary');
 let w0=await loadWorld();initArchive(w0);
 let hh=w0.history.at(-1);let raw=JSON.parse(hh.playersPacked);for(let q of raw)delete q.edition;hh.playersPacked=JSON.stringify(raw);w0.legacyWorldId='compat';
 let migrated=await E.sync(d,w0);let h=migrated.series['c'+legacyId(w0)].sheets[0];
 let ix=await E.unpack(await dbRead(d,h.ref));
 check(ix.index.find(r=>r[0]===w0.user)&&ix.index.length<raw.length,'old save');
 return ['old',ix.index.length,old.balance];
""")

browser.close()
pw.stop()
server.shutdown()
