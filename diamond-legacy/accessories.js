// Accessory Series • Standard Edition. IDs never depend on roster or save order.
window.LegacyAccessories=(()=>{
 'use strict';
 const ranks=['N','R','SR','UR','LR'], types=['スタジアム','バット','スパイク','グラブ'];
 const factors=['hrL','hrR','hit','doubles','triples'];
 const brands=[
 // Name, ink, bat / field spikes / pitching spikes / pitching glove priorities, field glove.
 ['HINO','#ff996d',0,0,1,1,2],
 ['BAWLINGS','#fc7d92',1,1,1,2,3],
 ['XETT','#e6cd84',2,1,0,0,2],
 ['MIKE','#98d9ff',1,0,0,2,1],
 ['VILSON','#a7f5ce',0,1,2,0,3],
 ['DAIAS','#c0a7ff',2,0,2,1,2],
 ['ASIX','#bcdf6d',0,0,0,2,1],
 ['SKK','#ffcd68',1,1,2,1,2]
 ];
 let venues;
 function parks(){
  if(venues)return venues;
  const out={};
  function add(t,id,club,park,img){
   const p=dlPark(t),winter=id[0]==='w',brandInfo=winter?null:dlClubPalette(franchiseIdentity(t)),
    file=brandInfo&&DL_BRAND_FILES.get(brandInfo.city+'|'+brandInfo.english),
    logo=winter?dlwAsset({id:+id.slice(1),div:Math.floor(+id.slice(1)/6)}):file?'./art-v2/brands/'+file+'.webp':'';
   const [ink,trim]=winter?dlwColors[+id.slice(1)].split(' ').map(c=>'#'+c):[brandInfo.c,brandInfo.a];
   out[id]={brandInfo,logo,ink,trim,club,park:park||p.name,img:img||dlParkPhotoPath(p,t),p};
  }
  let id=0;
  for(let l=0;l<WORLD_LEAGUES.length;l++){
   if(l===14)continue; // Retired standalone AAA league.
   const cities=l<2?CITIES.filter((_,i)=>(i===5?1:i===11?0:Number(i>=6))===l):leagueInfo(l).cities;
   cities.forEach((short,j)=>{
    const t={id:id++,short,league:l},q=franchiseIdentity(t);
    add(t,'p'+l+'-'+dlParkHash(short),short+' '+(q?.nick??(l<2?CLUBS[CITIES.indexOf(short)]:FOREIGN_CLUBS[(j+l*3)%FOREIGN_CLUBS.length])));
   });
  }
  DLW_DEFS.forEach((d,div)=>d.clubs.forEach(([short,nick,park],j)=>{
   const id=div*6+j;
   add({short,league:d.proxy},'w'+id,short+' '+nick,park,dlwAsset({div,id},true));
  }));
  return venues=out;
 }
 const parkKey=k=>/^[pw]/.test(k);
 function item(key){
  if(typeof key!=='string')return null;
  const [id,s,...rest]=key.split(':');
  if(rest.length||!(/^[0-4]$/).test(s))return null;
  const grade=+s,rank=ranks[grade],common={grade,rank,key};
  if(parkKey(id)){
   if(!Object.hasOwn(parks(),id))return null;
   const venue=parks()[id];
   const scale=[.5,.75,1,1.25,1.5][grade];
   return {...common,...venue,type:0,title:venue.park,weight:grade+1,
    pf:Object.fromEntries(factors.map(k=>[k,+(100+(venue.p[k]-100)*scale).toFixed(2)]))};
  }
  if(!/^g[1-3][0-7]$/.test(id))return null;
  const type=+id[1],brand=brands[+id[2]],boost=Array(12).fill(0);
  const add=(ids,main)=>ids.forEach((k,i)=>boost[k]=i===main?2*(grade+1):grade+1);
  if(type===1)add([0,1,5],brand[2]);
  if(type===2){add([2,4],brand[3]);add([6,7,10],brand[4])}
  if(type===3){boost[3]=brand[6]+2*grade;add([9,8,11],brand[5])}
  return {...common,type,brand,title:brand[0]+' '+types[type],boost};
 }
 function combine(a,b){
  const weight=(a?.weight||0)+(b?.weight||0);
  return Object.fromEntries(factors.map(k=>[k,weight?+(((a?a.weight*a.pf[k]:0)+(b?b.weight*b.pf[k]:0))/weight).toFixed(2):100]));
 }
 function matchup(key,cpu){
  const a=item(key),b=item(cpu);
  return {a,b,pf:combine(a,b)};
 }
 const gearIds=brands.flatMap((_,i)=>[1,2,3].map(t=>'g'+t+i));
 function draw(park,rand=Math.random){
  const pool=park?Object.keys(parks()):gearIds;
  const roll=rand()*100,grade=[65,90,98,99.9,100].findIndex(v=>roll<v);
  return pool[Math.floor(rand()*pool.length)]+':'+grade;
 }
 const packPrice=park=>park?700:300;
 // Purchases before 10.05.05 were 100 C for either pack and had no unit price.
 const paidPrice=e=>e.unitPrice===undefined?100:e.unitPrice;
 function buy(m,park,n,id){
  const cost=packPrice(park);
  if(![1,10].includes(n)||m.pending||m.balance<cost*n)throw Error('購入条件を確認してください');
  const stock=m.accessories??={},cards=[];
  for(let i=0;i<5*n;i++){
   const key=draw(park);
   cards.push({key,fresh:!stock[key]});stock[key]=(stock[key]||0)+1;
  }
  const amount=-cost*n;
  m.balance=Math.round((m.balance+amount)*1e6)/1e6;
  m.ledger.push({id,date:Date.now(),label:(park?'STADIUM':'GEAR')+' PACK ・ STANDARD EDITION × '+n,amount,unitPrice:cost,accessory:park?'park':'gear'});
  return cards;
 }
 function used(b,key){return Object.values(b.gear||{}).filter(list=>list.includes(key)).length}
 function trim(b){
  if(!b.gear)return;
  for(const k of Object.keys(b.gear)){
   if(!b.keys.includes(k)){delete b.gear[k];continue}
   if(!b.keys.slice(0,13).includes(k))b.gear[k][0]=null;
   if(!b.gear[k].some(Boolean))delete b.gear[k];
  }
 }
 function validate(m){
  const bad=()=>{throw Error('アクセサリの所持・編成記録が不正です')};
  const stock=m.accessories||{},counts={park:0,gear:0};
  for(const [key,count] of Object.entries(stock)){
   if(!item(key)||!Number.isSafeInteger(count)||count<1)bad();
   counts[parkKey(key)?'park':'gear']+=count;
  }
  for(const e of m.ledger)if(e.accessory){
   const cost=paidPrice(e);
   if(!['gear','park'].includes(e.accessory)||(e.unitPrice!==undefined&&cost!==packPrice(e.accessory==='park'))||![-cost,-cost*10].includes(e.amount))bad();
   counts[e.accessory]+=5*e.amount/cost;
  }
  if(counts.park||counts.gear)bad();
  if(m.pending?.accessory){
   const e=editions.find(x=>x.id===m.pending.accessory),last=m.ledger.find(v=>v.id===m.pending.purchaseId),a=m.pending.cards;
   if(!e||!last||last.id!==m.pending.purchaseId||last.accessory!==(e.park?'park':'gear')||
    !Array.isArray(a)||a.length!==-last.amount*5/paidPrice(last)||a.some(x=>!stock[x.k]||parkKey(x.k)!==e.park))bad();
  }
  if(!m.battle)return;
  if(m.battle.cpuPark!=null&&item(m.battle.cpuPark)?.type!==0)bad();
  for(const b of [m.battle,...(m.battle.lineups||[])]){
   if(b.stadium!=null&&(!stock[b.stadium]||item(b.stadium)?.type!==0))bad();
   const free={...stock};
   for(const [k,list] of Object.entries(b.gear||{})){
    if(!b.keys.includes(k)||!Array.isArray(list)||list.length!==3)bad();
    list.forEach((id,i)=>{
     if(id!=null&&(!free[id]||item(id)?.type!==i+1||(!i&&!b.keys.slice(0,13).includes(k))))bad();
     if(id!=null)free[id]--;
    });
   }
  }
 }
 function equip(m,b,key,type,id){
  if(!Number.isInteger(type)||type<0||type>3)return false;
  if(id&&(!m.accessories?.[id]||item(id)?.type!==type))return false;
  if(!type){b.stadium=id||null;return true}
  if(!key||!b.keys.includes(key)||(type===1&&!b.keys.slice(0,13).includes(key)))return false;
  const gear=b.gear??={},list=gear[key]||[null,null,null];
  if(id&&list[type-1]!==id&&used(b,id)>=m.accessories[id])return false;
  list[type-1]=id||null;gear[key]=list;trim(b);return true;
 }
 // Use transient copies per player so a DH/pitcher shares one loadout and the printed card stays intact.
 function apply(deck,b){
  const cache=new Map();
  return deck.map(r=>{
   const list=b.gear?.[r?.key];if(!r||!list)return r;
   if(cache.has(r))return cache.get(r);
   const boost=Array(12).fill(0);
   for(const id of list)if(id)item(id).boost.forEach((v,i)=>boost[i]+=v);
   if(!deck.slice(0,13).includes(r))boost.fill(0,0,6);
   if(!r.dual&&r.role!=='P')boost.fill(0,6);
   const copy={...r,gearBoost:boost,duel:{...r.duel}};cache.set(r,copy);return copy;
  });
 }
 const labels=['ミート','パワー','走力','守備','肩力','選球眼','球速','球威','制球','変化球','スタミナ','安定感'];
 const effect=(v,lo=0,hi=12)=>v.map((n,i)=>n&&i>=lo&&i<hi?labels[i]+' +'+n:'').filter(Boolean).join('　');
 const indexes=pf=>'<div class="ac-pf">'+factors.map((k,i)=>'<span>'+['左翼HR','右翼HR','非HR安打','二塁打','三塁打'][i]+'<b class="'+(pf[k]>100?'up':pf[k]<100?'down':'')+'">'+pf[k]+'</b></span>').join('')+'</div>';
 function preview({a,b,pf}){
  return '<section class="ac-preview"><b>試合のパークファクター</b><small>自分　'+(a?a.rank+' '+esc(a.park):'指定なし')+'<br>相手　'+(b?b.rank+' '+esc(b.park):'指定なし')+'</small>'+indexes(pf)+'</section>';
 }
 const models=['ASH','MAPLE','EBONY MAPLE','BIRCH','WALNUT FINISH','BLUE MAPLE','HONEY MAPLE','GREEN ASH'];
 // Original sporting-goods marks. The wordmark and crest share the brand ink.
 const marks=[
  '<path d="M1 7 Q13 12 25 5 L18 11 Q26 11 34 6 L22 17 L12 21 L15 15 Q6 14 1 7Z"/><path d="M1 3 L19 6 L10 7Z"/>',
  '<ellipse cx="17" cy="12" rx="16" ry="10" fill="#a7172e" stroke="white"/><text x="17" y="18" text-anchor="middle" font-family="Georgia" font-style="italic" font-size="18" fill="white">B</text>',
  '<path d="M0 3H13L17 9L24 3H34L21 13L27 21H16L13 16L7 21H0L10 12Z"/><path fill="#101820" d="M5 5H12L15 10Z"/>',
  '<path d="M6 4Q1 16 15 12L34 5L10 20Q-5 23 6 4ZM13 9L30 3L19 9Z"/>',
  '<path d="M1 2H33L28 16L17 23L6 16Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 6H14L17 14L21 6H27L17 19Z"/>',
  '<path d="M0 19L5 10L10 19ZM10 19L16 5L22 19ZM21 19L27 1L34 19Z"/>',
  '<path d="M3 18C-2 7 27 -2 30 9S8 28 5 17S28 13 22 16" fill="none" stroke="currentColor" stroke-width="3.4"/><path d="M0 2Q17 3 23 16L18 14Z"/>',
  '<path d="M1 4H21L14 10H3ZM3 12H17L10 18H5ZM23 4H34L15 21H9Z"/>'
 ];
 function logo(i){
  const [brand,ink]=brands[i];
  return '<div class="ac-mark am'+i+'" style="color:'+ink+'"><svg viewBox="0 0 35 25" fill="currentColor">'+marks[i]+'</svg><span>'+brand+'</span></div>';
 }
 function photo(type,i){
  return '<div class="ac-product prod'+type+'" style="background-position:'+(i%4)*100/3+'% '+Math.floor(i/4)*100+'%"></div>';
 }
 function stats(boost){
  return [[0,1,5],[2,4,3],[6,7,10],[9,8,11]].map((ids,j)=>{
   const set=ids.filter(i=>boost?.[i]);
   return set.length?'<div class="ac-stats"><em>'+['打者','野手','投手','投手'][j]+'</em>'+set.map(i=>'<span><small>'+labels[i]+'</small><b>+'+boost[i]+'</b><i style="--pct:'+Math.min(100,10*boost[i])+'%"></i></span>').join('')+'</div>':'';
  }).join('');
 }
 function face(x,n){
  const i=+x.key[2],gear=!!x.type,meta=gear?types[x.type]:x.club;
  const ink=gear?['#693428','#73142b','#392d23','#782121','#453023','#193a6b','#335134','#135349'][i]:x.ink;
  const badge=gear?logo(i):'<div class="ac-emblem">'+(x.logo?'<img src="'+x.logo+'" alt="'+esc(x.club)+'">':dlBrandMark(x.brandInfo,true))+'</div>';
  const visual=gear?photo(x.type,i):'<img class="ac-stadium" src="'+x.img+'" alt="'+esc(x.park)+'">';
  const sub=gear?(x.type===1?'木製バット · '+models[i]:x.type===2?'PRO CLEATS　/　スパイク':'PRO LEATHER　/　グラブ'):esc(meta);
  const serial=gear?x.key.slice(1,3):String(Object.keys(parks()).indexOf(x.key.split(':')[0])+1).padStart(3,'0');
  return '<div class="ed-card ac-card g'+x.grade+'" style="--ink:'+ink+';--trim:'+(gear?brands[i][1]:x.trim)+'">'+
   (x.grade>=2?Editions.tooling:'')+'<div class="ed-print">'+visual+'<div class="ed-relief"></div>'+
   '<div class="ed-top"><b>THE LEGACY <i>◆</i> '+(gear?'GEAR':'STADIUM')+'</b><strong>'+x.rank+'</strong></div>'+
   '<div class="ac-info '+(gear?'':'ac-home')+'">'+badge+(gear?'':'<div class="ac-name" style="font-size:'+Math.min(6.6,140/[...x.park].length)+'cqw">'+esc(x.park)+'</div>')+
   '<div class="ac-model">'+sub+'</div></div>'+
   '<div class="ac-values">'+(gear?stats(x.boost):'<div class="ac-caption">PARK FACTOR</div>'+indexes(x.pf))+'</div>'+
   '<div class="ac-id">STANDARD EDITION　 /　 '+(gear?'G':'S')+serial+'-'+x.rank+(n?'　×'+n:'')+'</div></div><div class="ed-coat"></div></div>';
 }
 const list=(m,type)=>Object.keys(m.accessories||{}).map(item).filter(x=>type<0||x.type===type).sort((a,b)=>b.grade-a.grade||a.title.localeCompare(b.title,'ja'));
 const editions=[
  {id:'stadium-standard',pack:'STADIUM',title:'STANDARD EDITION',park:true},
  {id:'gear-standard',pack:'GEAR',title:'STANDARD EDITION',park:false}
 ];
 function art(park){
  return park?'<img src="'+dlParkPhotoPath({kind:"waterfront"})+'" alt="球場">':photo(3,0)+photo(2,2);
 }
 function editionNav(btn,action,value,kind,title,subtitle,visual){
  const back='<span class="ac-return"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5L8 12l7 7"/></svg>一覧に戻る</span>';
  const copy='<span class="ac-selected"><small>'+esc(subtitle)+'</small><strong>'+esc(title)+'</strong></span>';
  return btn(action,back+copy+'<span class="ac-scene" aria-hidden="true">'+visual+'</span>',value,false,'ed-edition-nav '+kind);
 }
 function store(m,btn,uuid,wrapper){
  let edition=editions.find(e=>e.id===m.pending?.accessory),type=-1,offset=0,large='',scroll=0;
  const act=(a,title,v='',off=false,on=false)=>btn('acc',title,a+'|'+v,off,on?'on':'');
  const count=e=>e.park?Object.keys(parks()).length:gearIds.length;
  const pack=e=>wrapper(e.pack,e.title,null,0,null);
  function shop(){
   if(!edition)return editions.map(e=>btn('acc','<span class="ac-mini">'+art(e.park)+'</span><span><small>'+e.pack+' PACK</small><b>'+e.title+'</b></span><i>›</i>','edition|'+e.id,false,'ed-world-title ac-bar '+e.pack)).join('');
   const total=count(edition),cost=packPrice(edition.park);
   return editionNav(btn,'acc','editions|',edition.pack,edition.pack+' PACK',edition.title,art(edition.park))+
    '<section class="ed-store">'+pack(edition)+'<div><small>5 CARDS / PACK</small><h2>'+cost+' C</h2>'+
    act('buy','1パック購入',1,m.balance<cost,true)+act('buy','10パック・'+(cost*10).toLocaleString('ja-JP')+' C',10,m.balance<cost*10)+
    '<p>'+total*5+'種類 ・ '+(edition.park?total+'球場':'8ブランド')+'</p></div></section>'+
    '<div class="ed-odds" style="grid-template-columns:repeat(5,1fr)">'+ranks.map((r,i)=>'<span>'+r+'<b>'+[65,25,8,1.9,.1][i]+'%</b>'+total+'種</span>').join('')+'</div>';
  }
  const tile=(x,tag='')=>'<div class="ed-tile">'+btn('acc',face(x),'detail|'+x.key,false,'ed-plain')+'<div>'+tag+'　×'+m.accessories[x.key]+'</div></div>';
  function own(){
   const all=list(m,type);
   return '<section class="ac"><div class="ed-row">'+act('players','‹ 選手カード')+'<span>ACCESSORY SERIES</span></div><div class="ac-controls">'+['すべて',...types].map((t,i)=>act('filter',t,i-1,false,type===i-1)).join('')+'</div>'+
    '<p>'+all.length+'種 ・ '+all.reduce((s,x)=>s+m.accessories[x.key],0)+'枚　／　対戦の「編成」で装着</p>'+
    '<div class="ed-grid">'+all.slice(offset,offset+20).map(x=>tile(x,x.rank)).join('')+'</div>'+
    (all.length>20?'<div class="ed-row">'+act('more','前へ',-20,!offset)+act('more','次へ',20,offset+20>=all.length)+'</div>':'')+'</section>';
  }
  function handle(v,box){
   const [op,value]=v.split('|');
   if(op==='detail'){scroll=box.scrollTop;large=value;box.scrollTop=0;return}
   if(op==='back'){large='';requestAnimationFrame(()=>box.scrollTop=scroll);return}
   if(op==='buy'){
    const n=+value,label=edition.pack+' PACK ・ '+edition.title;
    if(!confirm(label+' を'+n+'パック、'+(n*packPrice(edition.park)).toLocaleString('ja-JP')+' Cで購入しますか？'))return;
    const id=uuid(),cards=buy(m,edition.park,n,id).map(({key:k,fresh})=>({k,fresh}));
    m.pending={accessory:edition.id,cards,label,purchaseId:id};type=-1;offset=0;return true;
   }
   box.scrollTop=0;
   if(op==='more')offset+=+value;
   else if(op==='filter'){type=+value;offset=0}
   else if(op==='editions'||op==='edition')edition=editions.find(e=>e.id===value);
   else {offset=0;type=-1}
  }
  function detail(){
   if(!large)return '';
   return inspect(item(large),m.pending?.accessory?'開封結果に戻る':'所持カードに戻る');
  }
  function inspect(x,destination,action='acc'){
   const arrow='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7"/></svg>';
   const stack='<svg viewBox="0 0 40 32" aria-hidden="true"><path d="M10 26 4 24 9 5l5 1M30 26l6-2-5-19-5 1"/><rect x="13" y="4" width="14" height="24" rx="2"/><path d="m20 12 4 4-4 4-4-4z" fill="currentColor"/></svg>';
   return btn(action,arrow+'<span>'+destination+'</span>'+stack,'back|',false,'ac-detail-back')+
    '<div class="ed-spot ac-focus g'+x.grade+'" role="group" aria-label="'+esc(x.title)+'">'+face(x)+'</div>';
  }
  function progress(){
   const held=list(m,-1);
   return editions.map(e=>'<p>'+e.pack+' ・ '+e.title+'</p><h3>'+held.filter(x=>(x.type===0)===e.park).length+' / '+count(e)*5+'</h3>').join('');
  }
  return {handle,shop,own,detail,inspect,tile,progress,opening:()=>pack(edition)};
 }
 function locker(m,b,button,select,name){
  let type=0,slot=0,offset=0;
  function open(i){slot=i;type=i<0?0:i<13?1:2;offset=0}
  function view(deck){
   const r=deck[slot],key=r?.key,active=type?b.gear?.[key]?.[type-1]:b.stadium;
   const all=list(m,type),ids=deck.map((x,i)=>[i,x]).filter(([i,x])=>x&&deck.indexOf(x)===i);
   return '<section class="ac"><div class="ed-row">'+button('acBack','‹ 編成に戻る')+button('acSet','外す','',!active)+'</div>'+
    (slot<0?'<h3>スタジアム ・ デッキに1枚</h3><p>100が標準。両球場の特性を組み合わせ、両軍に適用します。高レアほど球場の特性が強く反映されます。未指定時は相手球場の値がそのまま適用されます。</p>':
    '<h3>ギア装着</h3>'+select('acPlayer',ids.map(([i,x])=>[i,(i<13?'野手':'投手')+' ・ '+displayName(x.name)+' '+x.year+'年']),slot)+
    '<div class="ed-row">'+types.map((t,i)=>i&&!(i===1&&slot>=13)?button('acType',t,i,false,type===i):'').join('')+'</div>'+
    '<div class="ac-summary">'+(stats(apply(deck,b)[slot].gearBoost)||'未装着')+'</div>')+
    '<small>選択中　'+(active?item(active).rank+' '+esc(item(active).title):'なし')+'</small>'+
    (all.length?'<div class="ac-grid">'+all.slice(offset,offset+16).map(x=>{
     const free=m.accessories[x.key]-used(b,x.key),on=active===x.key;
     const preview='<button type="button" data-bt="acInspect" data-val="'+esc(x.key)+'" aria-label="'+esc(x.title)+'を拡大して傾ける">'+face(x,m.accessories[x.key])+'</button>';
     return '<div>'+preview+button('acSet',on?'選択中':!free?'装着済み':type?'装着 ・ 残り'+free+'枚':'この球場を指定',x.key,on||!free,!on&&free>0)+'</div>';
    }).join('')+'</div>':'<p>未所持です。ショップの「ACCESSORY SERIES」から入手できます。</p>')+
    (all.length>16?'<div class="ed-row">'+button('acMore','前へ',-16,!offset)+button('acMore','次へ',16,offset+16>=all.length)+'</div>':'')+'</section>';
  }
  return {view,open,change:i=>{type=i;offset=0},more:i=>offset+=i,set:id=>equip(m,b,b.keys[slot],type,id)};
 }
 return {editionNav,face,art,item,parks,matchup,draw,validate,apply,trim,store,locker,preview,effect,equip,buy};
})();
