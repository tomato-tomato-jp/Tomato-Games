// First edition. Slot numbers are permanent card identities, independent of batting order.
const Originals=(()=>{
 "use strict";
 const id="original-1",key="c"+id,year=2027;
 const teams=[
  ["Falcons","Smart Baseball","俊足巧打と堅守。小技で一塁ずつ奪う。","#07565c","#9afaea",[7,2,6,3,1,8,5,0,4],27],
  ["Titans","Fly Ball Revolution","一振りで試合を変える長距離打線。","#741732","#ffcd89",[6,2,1,5,7,3,8,0,4],28],
  ["Royals","Ace Dominance","三本柱が試合をつくる先発重視の布陣。","#123b88","#a4dcff",[4,6,7,3,1,5,8,0,2],5],
  ["Sentinels","Bullpen Lockdown","終盤を託せる救援陣でリードを守る。","#49237c","#e8bbff",[6,4,3,7,1,8,5,0,2],4],
  ["Eclipse","Two-Way Genius","打線の中心とマウンドを一人で担う。","#12213d","#ffcf6d",[6,2,8,1,7,3,5,0,4],3]
 ].map(([team,title,tag,ink,trim,order,link],id)=>({team,title,tag,colors:[ink,trim],order,link,id,league:"ORIGINAL LEAGUE",country:"ワールド",district:""}));
 // Slot, name, nationality, OVA, handedness, six primary ratings, signature skill.
 const stars=[
  [7,"ハチロー","JP",85,"右投左打",[96,54,91,88,95,78],10,"内野安打と強肩で魅せる切り込み隊長。"],
  [2,"西峰 強","JP",77,"右投両打",[81,50,87,73,67,70],25,"両打ちと快足で守備をかき回す。"],
  [4,"中坂 真","JP",74,"右投左打",[64,34,85,92,81,63],20,"三遊間の深い当たりもアウトにする。"],
  [27,"アルベルト プリンス","DO",85,"右投右打",[86,91,43,70,60,82],11,"広角に打ち分ける不動の大砲。"],
  [34,"アーノルド ダウンズ","US",75,"右投左打",[51,90,43,37,66,88],12,"三振を恐れず、特大の一発を狙う。"],
  [31,"松谷 秀樹","JP",79,"右投左打",[79,86,51,61,63,80],15,"勝負どころで頼れる左の主砲。"],
  [65,"ジャスティス ハーランド","US",85,"右投右打",[93,85,70,78,91,78],0,"終盤も剛速球で押し切るエース。"],
  [66,"クリス リード","US",79,"左投左打",[65,70,92,73,80,77],2,"四隅を突く制球で打者を翻弄する。"],
  [67,"パク ヒョンジュン","KR",77,"左投右打",[60,68,84,83,70,74],3,"緩急自在の投球で芯を外す左腕。"],
  [103,"アレックス キッドマン","CU",85,"左投左打",[98,93,52,78,34,68],0,"九回を豪速球で締めくくる。"],
  [102,"ジョシュア レイダー","US",79,"左投左打",[88,87,58,77,40,65],4,"伸びる直球で空振りを誘う左腕。"],
  [101,"浅野 拓人","JP",78,"右投右打",[81,75,72,84,41,75],7,"鋭い落ち球でピンチを断ち切る。"],
  [112,"大神 翔也","JP",89,"右投左打",[78,94,83,59,92,81],11,"自らの一発で勝ち星をつかむ二刀流。"]
 ].map(([id,name,nat,ova,hand,ratings,skill,intro],photo)=>({id,name,nat,ova,hand,ratings,skill,intro,photo,grade:photo%3===0?3:2}));
 const star=n=>stars.find(x=>x.id===n),headliner=n=>star(n)?.grade===3;
 const face=n=>'<span class="or-face" style="background-position:'+((n%4)*100/3)+'% '+(Math.floor(n/4)*100/3)+'%"></span>';
 const marks=[
  'M3 12L28 19 37 30 42 18 61 11 51 29 39 33 33 51 25 32 14 28Z',
  'M7 12H57L51 24H39V45L32 53 25 45V24H13Z',
  'M6 15L22 27 32 9 42 27 58 15 50 44H14ZM15 48H49V53H15Z',
  'M9 14L32 6 55 14V30L46 45 32 57 18 45 9 30ZM32 15L22 32 32 45 42 32Z',
  'M36 6A25 25 0 1 0 57 38A22 22 0 0 1 36 6ZM45 10L48 20 58 23 48 26 45 36 42 26 32 23 42 20Z'
 ];
 const badge=i=>'<svg viewBox="0 0 64 64" class="or-mark" aria-hidden="true"><path fill-rule="evenodd" fill="currentColor" d="'+marks[i]+'"/></svg>';
 const first="Evan Noah Theo Adrian Marcus Luis Rafael Elliot Cole Aaron Lucas Liam Owen Victor Nico Eric Caleb Miles Felix Ryan Blake Max Dante Leo Tyler Neil".split(" ");
 const last="Porter Chen Carter Han Bennett Torres Silva Costa Morgan Wagner Brooks Santos Reid Larsen Rivera Park Rhodes Bell Meyer Foster Cruz Knight Davis Holmes Evans Walsh".split(" ");
 const jp="森川 三島 浅井 塚本 神谷 瀬川 片桐 浜田 白井 立花 宮原 小野 秋山 堀内 新井 山岸 安西 平田 野村 竹内 川村 木下 奥田 青木 藤沢 長瀬".split(" ");
 const given="悠真 亮太 智也 直樹 翔平 陸斗 海斗 陽向 大樹 駿介".split(" ");
 // Fictional signature seasons. Keep the original scouting samples separate
 // so a change to printed records cannot reroll skills in later packs.
 const seasons={
  7:{g:132,ab:554,h:202,d:29,t:8,hr:9,bb:46,hbp:5,sf:4,k:34,r:108,rbi:62,sb:43,cs:7,fg:132,po:286,ast:13,err:2,dp:4},
  2:{g:130,ab:523,h:174,d:36,t:9,hr:10,bb:67,hbp:4,sf:5,k:78,r:103,rbi:55,sb:36,cs:10,fg:129,po:294,ast:389,err:10,dp:85},
  4:{g:128,ab:439,h:119,d:20,t:7,hr:2,bb:52,hbp:3,sf:3,k:64,r:66,rbi:32,sb:41,cs:9,fg:128,po:226,ast:473,err:6,dp:93},
  27:{g:131,ab:492,h:166,d:41,t:1,hr:43,bb:89,hbp:7,sf:8,k:48,r:112,rbi:125,sb:6,cs:2,fg:130,po:1167,ast:103,err:6,dp:114},
  34:{g:130,ab:451,h:106,d:23,t:1,hr:40,bb:108,hbp:4,sf:3,k:172,r:88,rbi:96,sb:3,cs:2},
  31:{g:132,ab:484,h:151,d:31,t:2,hr:46,bb:101,hbp:3,sf:7,k:94,r:105,rbi:116,sb:3,cs:1,fg:129,po:232,ast:7,err:4,dp:2},
  65:{pg:26,gs:26,w:19,l:4,outs:594,ph:145,phr:17,pbb:45,phbp:5,pk:224,pr:56,er:52,bf:783,np:3088,cg:5,sho:2,qs:23},
  66:{pg:26,gs:26,w:17,l:5,outs:570,ph:174,phr:13,pbb:18,phbp:3,pk:166,pr:61,er:55,bf:749,np:2752,cg:5,sho:2,qs:21},
  67:{pg:26,gs:26,w:14,l:5,outs:526,ph:153,phr:15,pbb:24,phbp:2,pk:158,pr:51,er:47,bf:687,np:2584,cg:1,sho:1,qs:20},
  103:{pg:58,w:3,l:3,sv:39,bs:3,outs:174,ph:29,phr:3,pbb:27,phbp:2,pk:106,pr:14,er:12,bf:230,np:983},
  102:{pg:58,w:5,l:2,hld:33,bs:3,outs:213,ph:39,phr:8,pbb:23,phbp:2,pk:119,pr:19,er:17,bf:272,np:1105},
  101:{pg:72,w:7,l:2,hld:44,bs:2,outs:246,ph:54,phr:2,pbb:13,phbp:2,pk:91,pr:12,er:9,bf:308,np:1158},
  112:{g:128,ab:465,h:141,d:25,t:6,hr:44,bb:89,hbp:3,sf:4,k:137,r:102,rbi:99,sb:21,cs:5,
       pg:30,gs:21,w:12,l:5,sv:9,outs:420,ph:103,phr:12,pbb:40,phbp:6,pk:187,pr:44,er:40,bf:562,np:2280,qs:16}
 };
 function create(){
  const index=[],details=[];
  const art={east:photoCandidates("east"),euro:photoCandidates("euro")};
  const used=new Set();
  for(let i=0;i<130;i++){
   const j=i%26,t=Math.floor(i/26),hero=star(i),dual=i===112,p=j>=13,sp=j<18,cp=j===25;
   let seed=i+942;const roll=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)%n;
   const grade=hero?.grade??([[0,5,6,13,25],[2,3,7,13,25],[0,3,6,16,25],[0,1,6,13,22],[0,2,6,13,25]][t].includes(j)?1:0);
   const ova=hero?.ova??(grade?60+roll(5):48+roll(12));
   const local=(j+t)%3===0;
   const name=hero?.name??(local?jp[j]+" "+given[(j+t)%10]:first[(j+t*5)%26]+" "+last[(j*7+t*3)%26]);
   const nat=hero?.nat??(local?"JP":["US","CA","GB","AU"][roll(4)]);
   const pos=p?"投手":POS[j<9?j:[0,4,6,1][j-9]];
   const hand=hero?.hand??((p&&j%3===0?"左":"右")+"投"+(roll(2)?"左":"右")+"打");
   const rates=delta=>delta.map(x=>Math.min(91,Math.max(15,ova+x+roll(11)-5)));
   const bat=!p&&hero?hero.ratings:p?rates([-32,-37,-15,-9,12,-30]):
    t===0?rates([9,-26,25,13,1,-3]):t===1?rates([-6,25,-16,-10,0,-4]):
    t===2?rates([-1,-8,0,11,9,0]):t===3?rates([4,-5,-2,7,4,1]):rates([6,-5,5,-2,-5,7]);
   if(!hero&&j<9&&t===0)bat[2]=Math.max(75,bat[2]);
   if(!hero&&j<9&&t===1&&grade)bat[1]=Math.max(80,bat[1]);
   const pit=dual?[91,85,73,86,79,76]:p&&hero?hero.ratings:!p?rates([-20,-24,-30,-30,-25,-28]):
    t===2&&sp?rates([-3,5,8,4,18,9]):t===3&&!sp?rates([12,14,-3,6,-28,7]):
    t===0?rates([-4,-2,12,5,sp?8:-16,6]):sp?rates([0,0,4,1,12,1]):rates([9,9,-3,4,-22,1]);
   const field={};
   if(!p){
    for(const x of POS)field[x]=x===pos?95:x==="DH"?85:18;
    if(j===10||j===4)Object.assign(field,{"二塁手":78,"三塁手":66});
    if([5,6,7,11].includes(j))for(const x of POS.slice(5,8))field[x]=Math.max(field[x],76);
   }
   const s=stat(),age=hero?[29,25,26,28,29,28,28,31,27,28,26,26,28][hero.photo]:21+roll(14);
   if(!p){
    s.g=j<9?132:69;s.ab=j<9?475+roll(66):100+roll(60);
    s.h=Math.round(s.ab*(.135+bat[0]*.002));s.d=Math.round(s.h*.19);s.t=Math.floor(bat[2]/18);
    s.hr=Math.round(s.ab*Math.pow(bat[1]/100,3)*.094);s.bb=Math.round(s.ab*bat[5]/550);
    s.pa=s.ab+s.bb;s.k=Math.round(s.ab*(.47-.0039*bat[0]));s.sb=Math.round(s.ab*Math.pow(bat[2]/100,4)*.109);
    s.cs=Math.round(s.sb*.21);s.rbi=Math.round(s.h*.32+s.hr*1.55);s.r=Math.round((s.h+s.bb)*.43);
    s.fg=pos==="DH"?0:s.g;s.ast=s.fg*2;s.po=s.fg*2;s.dp=Math.round(s.fg*.45);s.err=Math.round(s.fg*(100-bat[3])*.002);
   }
   const usage=[[0,0,0,0]];
   if(p||dual){
    s.pg=dual?30:sp?26:58;s.gs=dual?21:sp?26:0;s.sv=dual?9:cp?38:0;
    s.hld=!dual&&!sp&&!cp?18+roll(16):0;
    usage[0]=[s.gs,0,s.pg-s.gs-s.sv,s.sv];
    const inn=dual?148:sp?130+Math.round(ova*.65):62;
    s.outs=3*inn;s.er=Math.round(inn*(6.8-.057*ova)/9);
    s.ph=Math.round(inn*(1.4-pit[1]*.007));s.pbb=Math.round(inn*(.75-.006*pit[2]));
    s.pk=Math.round(inn*(pit[1]+pit[3])/145);s.w=s.gs?Math.round(ova/6):4;s.l=s.gs?16-s.w:3;
    s.bf=s.outs+s.ph+s.pbb;s.np=s.bf*4;
   }
   const record=hero?Object.assign(stat(),seasons[i]):s;
   if(hero){
    record.pa=record.ab+record.bb+record.hbp+record.sf;
    if(record.pg)usage[0]=[record.gs,0,record.pg-record.gs-record.sv,record.sv];
   }
   index.push([i,ova,[t],name]);
   const pool=art[local?"east":"euro"];
   const face=hero?null:pool.find(n=>!used.has(n)&&dlPhotoCompatible({pos,role:p?"P":"B"},n))??pool[i%pool.length];
   if(!hero)used.add(face);
   details.push({role:p?"P":"B",dual,age,pos,hand,bat,pit,field,usage,nat,years:age-19,level:0,stats:[record],scouting:hero?s:undefined,honors:[],stability:pit[5],recovery:Math.min(98,ova+7),face});
  }
  return {index,details,clubs:teams};
 }
 return {id,key,year,teams,stars,star,headliner,face,badge,create};
})();
