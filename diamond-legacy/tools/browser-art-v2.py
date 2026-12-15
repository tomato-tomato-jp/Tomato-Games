from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
import sys,os
os.chdir(Path(__file__).resolve().parents[1])
release=str(Path(sys.argv[1]).resolve())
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
 p.wait_for_function('()=>typeof setupConfig==="function"')
 print('old',run('document.documentElement.dataset.appVersion'),run('setupConfig()'),errors)
 print(run('''async()=>{await navigator.serviceWorker.ready;world=makeWorld({...setupConfig(),name:"Test",seed:"142"});openGame();return await saveWorld()}'''))
 print(run('''async()=>{let d=await db();await dbWrite(d,PORTRAIT_KEY,{blob:await (await fetch("icon-192.png")).blob(),grid:4});let data=await buildFullBackup(d,{faces:{"142:5":2}});await dbWrite(d,"testBackup",data);return [data.size,(await readBackupHeader(data)).records.some(r=>r.kind==="photo"),await caches.keys()]}'''))
 digest='''async()=>{let w=await loadWorld();let bytes=new TextEncoder().encode(JSON.stringify([w.year,w.day,w.user,w.players.map(a=>[a.id,a.name,a.nationality,a.team,a.bat,a.pit,a.contract,a.stats]),w.history,w.awards,w.transactions]));return [w.players.length,Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('.')]}'''
 sig=run(digest)
 release='.'
 run('''async()=>{let reg=await navigator.serviceWorker.ready;await reg.update()}''')
 p.wait_for_function("async()=> (await caches.keys()).some(k=>k.includes('0946'))&&!(await caches.keys()).some(k=>k.includes('0945'))")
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
 p.locator('[data-facepage="1"]').click(timeout=4000)
 p.locator('[data-face="3"]').click(timeout=4000)
 print('new',run('''async()=>{let d=await db(),f=await buildFullBackup(d,{faces:portraitOverrides,artVersion:2}),h=await readBackupHeader(f);chooseFace(-1);let r=await restoreFullBackup(d,f,h);localStorage.setItem(DL_FACE_KEY,JSON.stringify(r.settings.faces));loadPortraitOverrides();return [f.size,photoIndex(world.players[world.user]),h.records.some(r=>r.kind==='photo')]}'''))
 assert run(digest)==sig
 p.wait_for_timeout(600)
 ctx.set_offline(True)
 p.reload(wait_until='domcontentloaded')
 print('offline',run('''async()=>{world=await loadWorld();openGame();let img=document.querySelector('.dlHeroPicture img');await img.decode();return [photoIndex(world.players[world.user]),img.naturalWidth,document.documentElement.scrollWidth]}'''))
 p.screenshot(path='/tmp/off.png')
 assert run('photoIndex(world.players[world.user])===3')
 print('errors',errors,'missing',set(missing))
 assert not errors
 b.close()
