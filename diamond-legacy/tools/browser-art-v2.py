from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
import sys,os
release=str(Path(sys.argv[1]).resolve())
assert (Path(release)/'index.html').is_file()
os.chdir(Path(__file__).resolve().parents[1])
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=release,**kw)
 def log_message(self,*a):pass
 def end_headers(self):
  self.send_header('Cache-Control','no-store')
  super().end_headers()
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%s/'%server.server_port
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--no-sandbox'])
 ctx=b.new_context(viewport=dict(width=390,height=844),is_mobile=True,has_touch=True)
 p=ctx.new_page()
 errors=[];missing=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('dialog',lambda d:(print('dialog',d.message),d.accept()))
 p.on('response',lambda r: missing.append(r.url) if r.status>=400 else None)
 run=p.evaluate
 p.goto(url,wait_until='domcontentloaded')
 print('baseline',p.title(),errors,missing)
 assert run('typeof setupConfig==="function"')
 print('old',run('document.documentElement.dataset.appVersion'),run('setupConfig()'),errors)
 print(run('''async()=>{await navigator.serviceWorker.ready;world=makeWorld({...setupConfig(),name:"Test",seed:"142"});openGame();return await saveWorld()}'''))
 print(run('''async()=>{let d=await db();await dbWrite(d,PORTRAIT_KEY,{blob:await (await fetch("icon-192.png")).blob(),grid:4});let data=await buildFullBackup(d,{faces:{"142:5":2}});await dbWrite(d,"testBackup",data);return [data.size,(await readBackupHeader(data)).records.some(r=>r.kind==="photo"),await caches.keys()]}'''))
 digest='''async()=>{let w=await loadWorld();let bytes=new TextEncoder().encode(JSON.stringify([w.year,w.day,w.user,w.players.map(a=>[a.id,a.name,a.nationality,a.team,a.bat,a.pit,a.contract,a.stats]),w.history,w.awards,w.transactions]));return [w.players.length,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.')]}'''
 sig=run(digest)
 missing.clear()
 release='.'
 run('''async()=>{let reg=await navigator.serviceWorker.ready;await reg.update()}''')
 p.wait_for_function("async()=> (await caches.keys()).some(k=>k.includes('0947'))&&!(await caches.keys()).some(k=>k.includes('0945')||k.includes('0946'))")
 p.reload(wait_until='domcontentloaded')
 print('updated',run('document.documentElement.dataset.appVersion'),run('caches.keys()'),errors)
 assert run(digest)==sig
 print('existing save',sig[0])
 print('legacy',run('''async()=>{let d=await db(),f=await dbRead(d,'testBackup'),h=await readBackupHeader(f),r=await restoreFullBackup(d,f,h);return [r.settings.faces,r.photo,!!(await dbRead(d,PORTRAIT_KEY))]}'''))
 assert run(digest)==sig
 print('home',run('''async()=>{world=await loadWorld();openGame();return [photoIndex(world.players[world.user]),document.documentElement.scrollWidth,tab]}'''))
 p.wait_for_timeout(650)
 p.screenshot(path='/tmp/home.png')
 assert run("document.documentElement.scrollWidth<=390")
 print('picker',run('''()=>{tab='settings';render();return document.querySelectorAll('[data-face]').length}'''))
 p.wait_for_function("()=>document.querySelector('[data-face]')!==null")
 p.locator('[data-facepage="1"]').click(timeout=4000)
 p.locator('[data-face="3"]').click(timeout=4000)
 print('new',run('''async()=>{let d=await db(),f=await buildFullBackup(d,{faces:portraitOverrides,artVersion:2}),h=await readBackupHeader(f);chooseFace(-1);let r=await restoreFullBackup(d,f,h);localStorage.setItem(DL_FACE_KEY,JSON.stringify(r.settings.faces));loadPortraitOverrides();return [f.size,photoIndex(world.players[world.user]),h.records.some(r=>r.kind==='photo')]}'''))
 assert run(digest)==sig
 p.wait_for_timeout(600)
 run("""async()=>{let img=document.querySelector('[data-face="3"] img');await img.decode();}""")
 ctx.set_offline(True)
 p.reload(wait_until='domcontentloaded')
 print('offline',run('''async()=>{world=await loadWorld();openGame();let img=document.querySelector('.dlHeroPicture img');await img.decode();return [photoIndex(world.players[world.user]),img.naturalWidth,document.documentElement.scrollWidth]}'''))
 p.screenshot(path='/tmp/off.png')
 assert run('photoIndex(world.players[world.user])===3')
 print('errors',errors,'missing',set(missing))
 assert not errors and not missing
 ctx.set_offline(False)
 assert not missing
 fresh=b.new_context(viewport=dict(width=1366,height=900))
 page=fresh.new_page()
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(url,wait_until='domcontentloaded')
 print('fresh',page.title(),page.evaluate('document.documentElement.dataset.appVersion'))
 page.evaluate('''async()=>{await navigator.serviceWorker.ready;world=makeWorld({...setupConfig(),name:"Fresh",seed:"317"});openGame();}''')
 page.locator('.dlHeroPicture img').first.evaluate('(img)=>img.decode()')
 print('startup images',page.evaluate('performance.getEntriesByType("resource").filter(e=>e.name.endsWith(".webp")).length'))
 print('image decode',page.evaluate('''async()=>{const m=await (await fetch('art-v2/asset-plan.json')).json(),files=[...m.players,...m.stadiums,...m.events];for(let i=0;i<files.length;i+=6)await Promise.all(files.slice(i,i+6).map(async a=>{let im=new Image();im.src='art-v2/'+a.path;await im.decode();if(a.group?im.naturalWidth<300:im.naturalWidth!==1280)throw Error(a.path)}));return files.length}'''))
 assert not errors
 assert page.evaluate('document.documentElement.dataset.appVersion')=='09.47'
 print('rendering',page.evaluate('''async()=>{
  let hero=document.querySelector('.dlHeroPicture .dlHybrid'),p=world.players[world.user],t=world.teams[p.team];
  if(!hero||!hero.querySelector('img').naturalWidth||hero.style.getPropertyValue('--photo-club').trim()!==clubVis(p.team)[0])throw Error('hero or team color');
  let next=world.teams.find(x=>x.id!==p.team&&clubVis(x.id)[0]!==clubVis(p.team)[0]);
  if(!next||photoIndex(p)!==photoIndex({...p,team:next.id}))throw Error('transfer');
  let box=document.createElement('div');document.body.prepend(box);
  for(let i=0;i<16;i++){
   box.innerHTML=dlLifePhotoTile(i,true);let img=box.querySelector('img');img.loading='eager';await img.decode();
  }
  for(let kind of ['classic','open','asymmetric','dome','retractable','waterfront','academy','arid','mountain']){
   box.innerHTML=dlParkPhoto({...dlPark(t),kind},t,kind==='arid'?'AE':kind==='mountain'?'CH':'JP');
   let img=box.querySelector('.dlParkPhotoImage');img.loading='eager';await img.decode();
  }
  return 'team color, transfer, 16 scenes, 9 parks';
 }'''))
 page.evaluate('''()=>{let img=document.querySelector('.dlHeroPicture img');img.src='./art-v2/players/intentional-missing.webp'}''')
 page.wait_for_selector('.dlHeroPicture .dlArtMissing',timeout=5000)
 assert not errors
 b.close()
