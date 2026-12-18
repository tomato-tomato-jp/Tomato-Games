// Accessory Series • Standard Edition. IDs never depend on roster or save order.
window.LegacyAccessories=(()=>{
 'use strict';
 const ranks=['N','R','SR','UR','LR'], types=['スタジアム','バット','スパイク','グラブ'];
 const factors=['hrL','hrR','hit','doubles','triples'];
 const brands=[
 // Name, ink, emblem, bat / field spikes / pitching spikes / pitching glove priorities, field glove.
 ['HINO','#ff996d','M1 3H7V10H15V3H21V21H15V14H7V21H1Z',0,0,1,1,2],
 ['BAWLINGS','#fc7d92','M4 2H15Q25 3 18 11Q26 20 14 22H4L8 15H14L9 12L15 7H4Z',1,1,1,2,3],
 ['XETT','#e6cd84','M0 2H8L12 8L16 2H24L16 12L24 22H16L12 16L8 22H0L8 12Z',2,1,0,0,2],
 ['MIKE','#98d9ff','M0 20L5 3L12 12L20 3L24 20H18L16 14L12 19L8 14L6 20Z',1,0,0,2,1],
 ['VILSON','#a7f5ce','M0 3H7L12 14L17 3H24L12 23Z',0,1,2,0,3],
 ['DAIAS','#c0a7ff','M12 0L24 12L12 24L0 12ZM12 7L7 12L12 17L17 12Z',2,0,2,1,2],
 ['ASIX','#bcdf6d','M1 22L12 1L23 22H16L12 13L8 22Z',0,0,0,2,1],
 ['SKK','#ffcd68','M4 1H23L18 7H9L20 16L16 23H0L5 17H12L1 8Z',1,1,2,1,2]
 ];
 let venues;
 function parks(){
  if(venues)return venues;
  const out={};
  function add(t,id,club,park,img){
   const p=dlPark(t);
   out[id]={club,park:park||p.name,img:img||dlParkPhotoPath(p,t),p};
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
  if(type===1)add([0,1,5],brand[3]);
  if(type===2){add([2,4],brand[4]);add([6,7,10],brand[5])}
  if(type===3){boost[3]=brand[7]+2*grade;add([9,8,11],brand[6])}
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
 const cost=100;
 function buy(m,park,n,id){
  if(![1,10].includes(n)||m.pending||m.balance<cost*n)throw Error('購入条件を確認してください');
  const stock=m.accessories??={},cards=[];
  for(let i=0;i<5*n;i++){
   const key=draw(park);
   cards.push({key,fresh:!stock[key]});stock[key]=(stock[key]||0)+1;
  }
  const amount=-cost*n;
  m.balance=Math.round((m.balance+amount)*1e6)/1e6;
  m.ledger.push({id,date:Date.now(),label:(park?'スタジアム':'ギア')+'パック スタンダードエディション × '+n,amount,accessory:park?'park':'gear'});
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
   if(!['gear','park'].includes(e.accessory)||![-cost,-cost*10].includes(e.amount))bad();
   counts[e.accessory]+=5*e.amount/cost;
  }
  if(counts.park||counts.gear)bad();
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
 function face(x,n){
  const [brand,ink,path]=x.brand||[],gear=x.type>0;
  return '<article class="ac-card ac-r'+x.grade+'"><div class="ac-kicker"><b>'+x.rank+'</b>'+types[x.type]+(n?'　×'+n:'')+'</div>'+
   (gear?'<div class="ac-mark" style="color:'+ink+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="'+path+'"/></svg>'+brand+'</div><div class="ac-photo" role="img" aria-label="'+x.title+'" style="background-position:'+(x.type-1)*50+'% center"></div>'+
   '<div class="ac-effect">'+(x.type===1?effect(x.boost):'野手　'+effect(x.boost,0,6)+'<br>投手　'+effect(x.boost,6))+'</div>':
   '<img src="'+x.img+'" loading="lazy" alt="'+esc(x.park)+'"><strong>'+esc(x.park)+'</strong><small>本拠地　'+esc(x.club)+'</small><small>パークファクター ・ 重み '+x.weight+'</small>'+indexes(x.pf))+
   '<footer>THE LEGACY　 /　 STANDARD</footer></article>';
 }
 const list=(m,type)=>Object.keys(m.accessories||{}).map(item).filter(x=>type<0||x.type===type).sort((a,b)=>b.grade-a.grade||a.title.localeCompare(b.title,'ja'));
 function store(m,btn,uuid){
  let page='shop',type=-1,pulls=[],seen=new Set(),offset=0,last=-1;
  const act=(a,title,v='',off=false,on=false)=>btn('acc',title,a+'|'+v,off,on?'on':'');
  function pack(park){
   const name=park?'スタジアム':'ギア',kind=park?'p':'g',sample=item((park?Object.keys(parks())[0]:'g21')+':2');
   return '<div class="ac-pack"><div class="ac-wrap '+kind+'"><small>THE LEGACY</small>'+
   (park?'<img alt="" src="'+sample.img+'">':'<div class="ac-photo" style="background-position:50% center"></div>')+
   '<b>'+name+'パック</b><small>スタンダードエディション</small></div>'+
   '<p>'+(park?Object.keys(parks()).length+'球場':'8ブランド × 3種')+'</p>'+
   act('buy','1パック · 100 C',kind+'1',m.balance<100,true)+act('buy','10パック · 1,000 C',kind+'10',m.balance<1000)+'</div>';
  }
  function view(){
   const bar='<div class="ed-row">'+act('shop','パック購入','',false,page==='shop')+act('own','所持アクセサリ','',false,page==='own')+'</div>';
   let body;
   if(page==='shop')body='<div class="ac-grid">'+pack(true)+pack(false)+'</div><p>各5枚入り ・ 1枚ごとの排出率<br>N 65%　R 25%　SR 8%　UR 1.9%　LR 0.1%</p><small>各パック内では球場・ギアの各種が均等に出現します。重複は所持枚数に加算されます。対戦の「編成」から装着できます。</small>';
   if(page==='own'){
    const all=list(m,type);
    body='<div class="ac-controls">'+['すべて',...types].map((t,i)=>act('filter',t,i-1,false,type===i-1)).join('')+'</div>'+
     '<p>'+all.length+'種 ・ '+all.reduce((s,x)=>s+m.accessories[x.key],0)+'枚　／　対戦の「編成」で装着</p>'+
     '<div class="ac-grid">'+all.slice(offset,offset+20).map(x=>face(x,m.accessories[x.key])).join('')+'</div>'+
     (all.length>20?'<div class="ed-row">'+act('more','前へ',-20,!offset)+act('more','次へ',20,offset+20>=all.length)+'</div>':'');
   }
   if(page==='open'){
    body='<div class="ed-row">'+act('reveal','すべて開く',-1,seen.size===pulls.length,true)+act('own','所持カードへ')+'</div>'+
     '<p>開封 '+seen.size+' / '+pulls.length+'　・　タップで表に返す</p><div class="ac-grid">'+pulls.map(({key,fresh},i)=>seen.has(i)?
     '<div class="ac-reveal'+(last===i||last===-1?' ac-flip':'')+'">'+(fresh?'<em>NEW</em>':'')+face(item(key))+'</div>':act('reveal','THE LEGACY<br>◆<br>'+String(i+1).padStart(2,'0'),i)).join('')+'</div>';
   }
   return '<section class="ac"><h3>アクセサリシリーズ</h3>'+bar+body+'</section>';
  }
  function handle(v,box){
   const [op,value]=v.split('|');
   if(op==='reveal'){
    last=+value;
    if(value==='-1')pulls.forEach((_,i)=>seen.add(i));else seen.add(+value);
    return false;
   }
   if(op==='buy'){
    const park=value[0]==='p',n=+value.slice(1);
    if(!confirm((park?'スタジアム':'ギア')+'パックを'+n+'パック、'+n*cost+' Cで購入しますか？'))return false;
    pulls=buy(m,park,n,uuid());seen.clear();page='open';box.scrollTop=0;return true;
   }
   box.scrollTop=0;
   if(op==='more')offset+=+value;
   else if(op==='filter'){type=+value;offset=0}
   else {page=op;offset=0;type=-1}
   return false;
  }
  return {handle,view};
 }
 function locker(m,b,button,select,name){
  let type=0,slot=0,offset=0;
  function open(i){slot=i;type=i<0?0:i<13?1:2;offset=0}
  function view(deck){
   const r=deck[slot],key=r?.key,active=type?b.gear?.[key]?.[type-1]:b.stadium;
   const all=list(m,type),ids=deck.map((x,i)=>[i,x]).filter(([i,x])=>x&&deck.indexOf(x)===i);
   return '<section class="ac"><div class="ed-row">'+button('acBack','‹ 編成に戻る')+button('acSet','外す','',!active)+'</div>'+
    (slot<0?'<h3>スタジアム ・ デッキに1枚</h3><p>100が標準。両球場の各数値を重み付き平均し、両軍に適用します。NからLRの順に重み1〜5。未指定時は相手球場の値がそのまま適用されます。</p>':
    '<h3>ギア装着</h3>'+select('acPlayer',ids.map(([i,x])=>[i,(i<13?'野手':'投手')+' ・ '+displayName(x.name)+' '+x.year+'年']),slot)+
    '<div class="ed-row">'+types.map((t,i)=>i&&!(i===1&&slot>=13)?button('acType',t,i,false,type===i):'').join('')+'</div>'+
    '<p>'+name(r)+'　'+(effect(apply(deck,b)[slot].gearBoost||[])||'未装着')+'</p>')+
    '<small>選択中　'+(active?item(active).rank+' '+esc(item(active).title):'なし')+'</small>'+
    (all.length?'<div class="ac-grid">'+all.slice(offset,offset+16).map(x=>{
     const free=m.accessories[x.key]-used(b,x.key),on=active===x.key;
     return '<div>'+face(x,m.accessories[x.key])+button('acSet',on?'選択中':!free?'装着済み':type?'装着 ・ 残り'+free+'枚':'この球場を指定',x.key,on||!free,!on&&free>0)+'</div>';
    }).join('')+'</div>':'<p>未所持です。ショップの「アクセサリシリーズ」から入手できます。</p>')+
    (all.length>16?'<div class="ed-row">'+button('acMore','前へ',-16,!offset)+button('acMore','次へ',16,offset+16>=all.length)+'</div>':'')+'</section>';
  }
  return {view,open,change:i=>{type=i;offset=0},more:i=>offset+=i,set:id=>equip(m,b,b.keys[slot],type,id)};
 }
 return {item,parks,matchup,draw,validate,apply,trim,store,locker,preview,effect,equip,buy};
})();
