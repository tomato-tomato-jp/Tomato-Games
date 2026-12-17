/* THE LEGACY — isolated exhibition matches. Persist only immutable scouting,
   user deck choices, training and results in the existing edition transaction. */
window.LegacyBattle=(()=>{
"use strict";
const words=s=>s.split(" "), rarity=words("N R SR UR LR WBC"),
 personal=words("豪速球 重い球 精密機械 変化球職人 奪三振能力 打たせて取る 尻上がり ピンチ耐性 回復力 守護神 アベレージヒッター パワーヒッター 選球眼 粘り打ち チャンスメーカー 勝負強さ 長打職人 対左投手 対右投手 代打適性 守備職人 強肩 堅実な守備 併殺職人 捕手の頭脳 快足 盗塁職人 積極走塁 内野安打 走塁判断"),
 unique=words("音速の直球 破壊の剛腕 神域の制球 魔球 三振の支配者 完璧な誘導 エースの真価 絶体絶命 鉄腕 最後の砦 安打の天才 場外への一撃 完全な見極め 不屈の打席 反撃の狼煙 クラッチヒッター 外野を切り裂く一打 左腕キラー 右腕キラー 代打の神様 黄金のグラブ レーザービーム 鉄壁 黄金の連携 司令塔 韋駄天 塁上の怪盗 電光石火 一塁への執念 神の判断"),
 pass=words("球速+3 球威+3 制球+3 変化球+3 奪三振率↑ ゴロ率↑ 5回から投球+4 得点圏で安定感+8 疲労軽減 最終回リードで投球+6 ミート+3 パワー+3 四球率↑ 三振率↓ 走者なしで出塁率↑ 得点圏でミート+6 長打率↑ 対左ミート+6 対右ミート+6 代打時打撃+8 守備+3 肩力+4 失策率↓ 併殺率↑ 捕手時に投手安定感+5 走力+3 盗塁成功率↑ 追加進塁率↑ 内野安打率↑ 走塁死率↓"),
 active=words("3打者球速+12・球威+8 この回被長打率↓ 3打者制球+18 変化球+25 3打者奪三振率↑ 併殺時ゴロ率↑ 6回以降2イニング投球+10 得点圏でこの回投球+12 疲労-40 最終回リード時投球+15 ミート+20 パワー+25 選球眼+25 粘り・三振率↓↓ 先頭打者時打撃+15 得点圏打撃+18 長打率↑↑ 対左打撃+20 対右打撃+20 代打時打撃+25 この回守備+20 この回進塁阻止↑ この回失策率↓↓ 併殺完成率↑ この回捕手時投球+10 出塁中走力+20 盗塁成功率↑↑ 追加進塁率↑↑ 内野安打率↑↑ 走塁死率↓↓"),
 teamNames=words("投手陣の支柱 打線の中心 機動力の象徴 守備の要"),
 categories=words("投手 打撃 走塁 守備"), roles=words("先発 ロング 中継ぎ 抑え"),
 awaken=[0,1,2,3,5,7,10,14,19,26,35],master=[0,1,2,4,7,10],
 cap=(n,a=0,b=100)=>Math.max(a,Math.min(n,b)), sum=a=>a.reduce((x,y)=>x+y,0),
 size=a=>new Set(a).size, mean=a=>sum(a)/(a.length||1),
 category=i=>i<10?0:i<20?1:i<25?3:2,
 tier=n=>"SABCDEFG"[[90,80,70,50,40,30,20,0].findIndex(x=>n>=x)],
 reflect=n=>[1,.97,.92,.85,.75,.65,.50,.30]["SABCDEFG".indexOf(tier(n))],
 person=r=>JSON.stringify([r.world,r.id]),
 same=(a,b)=>person(a)===person(b)||!!a.duel.origin&&a.duel.origin===b.duel.origin,
 side=r=>r.teams.at(-1), special=r=>r?.series==="SPECIAL",
 thrower=r=>r.role==="P"||r.dual, hitter=r=>r.role==="B"||r.dual,
 pow=(r,k)=>[1,1.15,1.3,1.5,1.75][k.stars-1]*(1+r.duel.master*.1),
 power=r=>r.ova+r.duel.level,
 teamKey=r=>JSON.stringify([r.world,r.year,side(r).id,r.h.winter||false,special(r)]),
 titleTest=[/速球王/,/最優秀防御率/,/最優秀防御率/,/変化球王/,/最多奪三振/,/最多併殺/,/最多勝/,/最優秀中継ぎ/,/最多登板/,/最多セーブ/,/首位打者|最多安打/,/本塁打王|最多本塁打/,/最高出塁率/,/最少三振/,/最多得点/,/打点王|最多打点/,/最高長打率/,/左腕キラー/,/右腕キラー/,/代打王/,/ゴールデングラブ/,/強肩賞/,/守備率/,/併殺王/,/ベストナイン・捕手/,/三塁打王/,/盗塁王|最多盗塁/,/走塁賞/,/内野安打王/,/最高盗塁成功/];
function pitchRoles(s,records){
 const n=s.pg||0,gs=s.gs||0,rel=Math.max(0,n-gs);
 const close=Math.min(rel,(s.sv||0)+(s.bs||0)),long=cap(Math.round(((s.outs||0)-gs*17-3*rel)/4),0,rel-close);
 const known=Array.from({length:4},(_,i)=>records?.[i]||0),estimated=!n||sum(known)!==n;
 const counts=estimated?[gs,long,rel-close-long,close]:known;
 const knots=[[0,18],[.01,30],[.05,45],[.15,60],[.30,75],[.50,85],[.70,95],[1,100]];
 const fit=counts.map(v=>{
  if(!n)return 50;
  const x=cap(v/n,0,1),i=knots.findIndex(([k])=>k>=x);
  if(!i)return 18;
  const [a,b]=knots[i-1],[c,d]=knots[i];return Math.round(b+(d-b)*(x-a)/(c-a));
 });
 fit[1]=Math.max(fit[1],Math.round(fit[0]*.75));
 fit[2]=Math.max(fit[2],Math.round(fit[3]*.82),Math.round(fit[1]*.7));
 fit[3]=Math.max(fit[3],Math.round(fit[2]*.56));
 return {fit,counts,estimated};
}
function metric(s,p){
 const n=Math.max(1,s.pa||0),o=Math.max(1,s.outs||0),f=(s.po||0)+(s.ast||0)+(s.err||0);
 return p?[s.pk/o,-s.phr/o,-s.pbb/o,(s.pk-s.pbb)/o,s.pk,o/(s.bf||1),s.gs+s.w+s.qs,s.hld-s.er/o,s.pg,s.sv]:
 [avg(s),s.hr,obp(s),-s.k/n,obp(s),s.rbi,(s.d+s.t)/n,avg(s),avg(s),s.phg,s.po+s.ast,s.ast,-(s.err||0)/(f+1),s.dp,s.fg,s.t,s.sb,s.r,s.h/n,s.sb/(1+s.sb+s.cs)];
}
function stamp(r,q,peers){
 const s=r.s,lv=r.lv,seed=Number(r.world.split('-')[0])||0;
 const ratings=a=>Array.from({length:6},(_,i)=>Number.isFinite(a?.[i])?a[i]:r.ova),bat=ratings(q.bat),pit=ratings(q.pit);
 pit[3]=q.breaking??pit[3];pit[5]=q.stability??pit[5];
 const hand=q.hand||"",field=q.field||initFieldPositions({id:typeof r.id==='number'?r.id:r.i,pos:r.pos,role:r.role,dual:r.dual,hand},seed);
 const d=r.duel={level:0,master:0,origin:q.origin,nat:q.nat||side(r).flag,hand,bat,pit,field,guess:!q.field,
  usage:pitchRoles(s,q.usage?.[lv]),titles:q.honors||[],entry:q.years?r.year-q.years+1:null,approx:!q.bat||!q.pit,skills:[]};
 if(!r.grade)return;
 const honors=d.titles.filter(h=>!h.includes("月間")&&h.includes("二軍")===!!lv).join(" ");
 const split=q.splits?.[lv]||{}, rate=k=>split[k]?.[0]>=8?cap(195*split[k][1]/split[k][0]):bat[0]*.78;
 const abilities=[...pit.slice(0,4),mean([pit[0],pit[1],pit[3]]),pit[2],pit[4],pit[5],q.recovery??pit[4],pit[1],
 bat[0],bat[1],bat[5],mean([bat[0],bat[5]]),bat[5],rate("risp"),bat[1],rate("left"),rate("right"),rate("ph"),
 bat[3],bat[4],bat[3],bat[3],bat[4],bat[2],bat[2],bat[2],mean([bat[2],bat[0]]),bat[2]];
 const options=[];
 for(const pitching of [true,false]){
  if(!(pitching?thrower(r):hitter(r)))continue;
  const cohort=peers(pitching),values=metric(s,pitching);
  const sample=cap((pitching?s.bf:s.pa)||0,0,150)/150;
  values.forEach((value,j)=>{
   const i=j+(pitching?0:10);
   if(i===24&&field['捕手']<50||i===9&&!s.sv||i===6&&!s.gs||i===19&&!s.phg||i===23&&!s.dp||i===26&&!s.sb)return;
   if(i===24&&!field['捕手'])return;
   const list=cohort?.[j];
   let rank=abilities[i]/100;
   if(list?.length>=10&&Number.isFinite(value)){
    let lo=0,hi=list.length;
    while(lo<hi){let mid=(hi+lo)>>1;if(list[mid]<value)lo=mid+1;else hi=mid;}
    rank=lo/Math.max(1,list.length-1);
   }
   const rel=rank*(.3+.7*sample),winner=titleTest[i].test(honors);
   const score=40*rel+.25*abilities[i]+(winner?25:/年間MVP|ベストナイン/.test(honors)?9:0)+10*sample;
   const elite=winner&&(/三冠王/.test(honors)||size(titleTest.filter(re=>re.test(honors)).map(re=>re.source))>=2);
   const stars=Math.max(elite||rel>=.995?5:winner?4:1,rel>=.97?4:rel>=.9?3:rel>=.7?2:1);
   options.push({i,score,stars,winner});
  });
 }
 options.sort((a,b)=>Number(b.winner)-Number(a.winner)||b.score-a.score||a.i-b.i);
 d.skills=options.slice(0,r.grade===1?1:2).map(({i,stars})=>({i,stars}));
 if(r.grade>=3)d.unique={...d.skills[0]};
 if(r.grade===4)d.team=category(d.unique.i);
}
// Compute distributions once per league, level and role, discarding each season after use.
async function hydrate(cards,read,progress){
 const groups=new Map();
 for(const r of cards)if(!r.duel){
  if(!groups.has(r.h.ref))groups.set(r.h.ref,new Set());
  groups.get(r.h.ref).add(r);
 }
 let step=0;
 for(const [ref,rows] of groups){
  progress?.(++step,groups.size);
  const [{index,clubs},data]=await Promise.all([read(ref),read(ref+"-data")]);
  const cache=new Map();
  for(const r of rows){
   const cohort=p=>{
    const league=side(r).league,key=league+"|"+p+"|"+r.lv;
    if(!cache.has(key)){
     const cols=Array.from({length:p?10:20},()=>[]);
     for(let i=0;i<index.length;i++){
      const q=data[i],s=q.stats[r.lv];
      if(!s||(!q.dual&&(q.role==="P")!==p)||!(p?s.pg:s.pa)||clubs[index[i][2].at(-1)]?.league!==league)continue;
      metric(s,p).forEach((v,j)=>{if(Number.isFinite(v))cols[j].push(v)});
     }
     cols.forEach(a=>a.sort((a,b)=>a-b));cache.set(key,cols);
    }
    return cache.get(key);
   };
   stamp(r,data[r.i],cohort);
  }
 }
 return groups.size;
}
function skills(r){
 const d=r.duel;
 return [...d.skills.map(k=>[personal[k.i],pass[k.i],k]),...(d.unique?[[unique[d.unique.i],active[d.unique.i]+"・試合1回",d.unique]]:[]),
 ...(r.grade===4?[[teamNames[d.team],"チームの"+categories[d.team]+"能力+3"]]:[]),
 ...(r.grade===5?[["国家の誇り","同じ国の代表カード1枚につきOVA+1（最大+5）"]]:[])];
}
function summary(r){
 const d=r.duel;
 return {skills:skills(r).map(([name,,k])=>name+(k?" ★"+k.stars:"")).concat("能力+"+d.level+" ・ 特能Lv."+d.master),
 roles:[...(hitter(r)?POS.map(p=>p+" "+tier(p==="DH"?100:d.field[p]||0)):[]),...(thrower(r)?roles.map((p,i)=>p+" "+tier(d.usage.fit[i])):[])]};
}
const tactics=[
 ["コンパクトスイング",1,"ミート+10・パワー−10"],
 ["フルスイング",2,"パワー+20・ミート−10"],
 ["待球作戦",1,"四球と見逃し三振が増加"],
 ["積極走塁",1,"走力+10"],
 ["狙い球を絞る",2,"指定した球種に強くなる"],
 ["ギアチェンジ",2,"球威+15・疲労増加"],
 ["低め徹底",1,"長打減・四球増"],
 ["併殺狙い",2,"ゴロ・併殺率上昇"],
 ["守備シフト",2,"選んだ方向の安打を抑制"],
 ["タイム要求",1,"投手の安定感+10"],
 ["安打の極意",3,"ミート+18","年間150安打"],
 ["大砲の一撃",4,"パワー+25","本塁打王"],
 ["勝負師",3,"得点圏で打撃+15","打点王"],
 ["選球の極意",3,"選球眼+25","最高出塁率"],
 ["首位打者の技術",3,"三振率低下","首位打者"],
 ["三冠王の威圧",5,"打撃+25","同年に首位打者・本塁打王・打点王"],
 ["恐怖の代打",3,"代打の打撃+20","通算100本塁打"],
 ["連打の予感",4,"3打者ミート+7","規定打席・打率.330"],
 ["エースの風格",3,"投手能力+10","最多勝"],
 ["絶対的エース",4,"この回の被安打率低下","最優秀防御率"],
 ["奪三振ショー",3,"3打者の奪三振率上昇","最多奪三振"],
 ["完封の記憶",3,"先発の疲労−30","完封"],
 ["不沈艦",3,"疲労の増加を半減","年間200投球回"],
 ["火消しの流儀",3,"救援直後の投球+15","最優秀中継ぎ"],
 ["勝利の方程式",4,"7回以降の投球+15","最多セーブ"],
 ["伝説の右腕・左腕",5,"この回の投球+20","通算200勝"],
 ["黄金の守備陣",3,"守備+10","ゴールデングラブ"],
 ["グリーンライト",2,"盗塁成功率上昇","盗塁王"],
 ["音速の走者",2,"走力+20","年間40盗塁"],
 ["機動力野球",4,"この回の走塁を強化","通算200盗塁"],
 ["守備のスペシャリスト",3,"失策率大幅低下","ゴールデングラブ3回"],
 ["鉄壁の布陣",4,"守備・肩力+10","ベストナイン3回"],
 ["王者の風格",3,"この回の安定感+10","リーグ優勝"],
 ["MVPの威圧感",4,"相手投手または打者の能力−12","年間MVP"],
 ["作戦看破",3,"相手の戦術を50%軽減","15シーズン"],
 ["世界を知る男",1,"手札2枚を交換","5か国でプレー"],
 ["ベテランの知恵",2,"次の戦術コスト−3","40歳で現役"],
 ["世界の頂点",5,"この回の代表選手の能力+15","WBC優勝"],
 ["金メダルの誇り",5,"この回の全員の能力+10","オリンピック優勝"],
 ["世界最強クラブ",5,"この回の同一球団選手の能力+15","クラブW杯優勝"]
];
const starter=()=>Array.from({length:20},(_,i)=>i%10);
function unlock(books,world,all){
 const have=new Set(starter()),map=new Map();
 for(const r of all)for(const t of r.teams)if(!special(r))map.set(t.team,t.country);
 for(const t of world?.teams||[])if(!t.archived)map.set(t.name,nationName(leagueInfo(t.league).code));
 const list=books.slice();
 if(world?.players?.[world.user] && !world.careerEnded){
  const p=world.players[world.user],a=world.awards?.filter(x=>x.id===p.id)||[];
  const seasons=(world.history||[]).filter(h=>!h.generated).map(h=>{
   const x=h.battleUser||historyPlayer(h,p.id);
   return x&&{stats:x.stats,year:h.year,age:x.age,teams:[world.teams[x.team]?.name],league:x.league??world.teams[x.team]?.league};
  }).filter(Boolean);
  list.push({seasons,honors:a,totals:[sumStatRows(seasons.map(x=>x.stats[0]))],retiredAge:p.age,
   wins:(world.intl?.events||[]).filter(e=>e.selected&&e.champion!=null&&String(e.champion)===String(e.userKey)).map(e=>e.type)});
 }
 for(const b of list){
  const titles=b.honors.filter(h=>!h.lv&&!h.name.includes("月間")),seasons=b.seasons,tot=b.totals[0];
  const count=t=>titles.filter(h=>h.name.includes(t)).length;
  for(const [i,title] of [[11,'本塁打王'],[12,'打点王'],[13,'最高出塁率'],[14,'首位打者'],[18,'最多勝'],[19,'最優秀防御率'],[20,'最多奪三振'],[23,'最優秀中継ぎ'],[24,'最多セーブ'],[26,'ゴールデングラブ'],[27,'盗塁王'],[33,'年間MVP']])if(count(title))have.add(i);
  if(tot.hr>=100)have.add(16);if(tot.w>=200)have.add(25);if(tot.sb>=200)have.add(29);
  if(count('ゴールデングラブ')>=3)have.add(30);if(count('ベストナイン')>=3)have.add(31);
  if(b.champions||titles.some(x=>/リーグ優勝|シリーズ優勝/.test(x.name)))have.add(32);
  if(b.mvp)have.add(33);
  if(seasons.length>=15)have.add(34);
  if(size(seasons.flatMap(x=>x.countries||x.teams.map(t=>map.get(t))).filter(Boolean))>=5)have.add(35);
  if(b.retiredAge>=40||seasons.some(x=>x.age>=40))have.add(36);
  for(const x of seasons){
   const s=x.stats[0];
   if(s.h>=150)have.add(10);if(s.sho)have.add(21);if(s.outs>=600)have.add(22);if(s.sb>=40)have.add(28);
   const won=t=>titles.some(h=>h.year===x.year&&h.name===t);
   if(['首位打者','本塁打王','打点王'].every(won))have.add(15);
   const games=x.games|| (x.league!=null?leagueGames({},x.league):0);
   if((won('首位打者')||games&&s.pa>=Math.ceil(games*3.1))&&avg(s)>=.330)have.add(17);
  }
  for(const t of [...(b.wins||[]),...titles.filter(x=>x.name.includes("優勝")).map(x=>x.name)]){
   if(/WBC|ワールドベースボール/.test(t))have.add(37);
   if(/オリンピック|五輪/.test(t))have.add(38);
   if(/クラブ世界|クラブワールド/.test(t))have.add(39);
  }
 }
 return [...have];
}
const positions=()=>[...POS,...Array(4).fill("控え"),...Array(5).fill("先発"),...Array(7).fill("中継ぎ"),"抑え"];
const combos=[
 ["黄金バッテリー","同年同球団の投手・捕手","投手の制球・安定感+3"],
 ["鉄壁の二遊間","同年同球団の二塁手・遊撃手","守備+5・併殺率↑"],
 ["外野三銃士","同年同球団の外野3人","守備・肩力+4"],
 ["黄金のクリーンアップ","同年同球団の3〜5番","打撃+4"],
 ["勝利の方程式","同年同球団の救援3人","救援投球+4"],
 ["強力先発陣","同球団の先発5人","先発投球+3"],
 ["球団愛","同球団8人","対象OVA+2","club"],
 ["純正球団","同球団26人","全員OVA+5","club"],
 ["リーグ選抜","同リーグ15人","対象OVA+2"],
 ["黄金時代","同年同球団12人","対象OVA+3","club"],
 ["母国の誇り","同国籍10人","対象OVA+2","nat"],
 ["国家代表","同国籍20人","対象OVA+4","nat"],
 ["国際大会の絆","同年同ワールドの同一代表4人","安定感+5"],
 ["世界王者","同じ優勝代表5人","対象OVA+3"],
 ["世界選抜","12か国","全員安定感+3"],
 ["アジアの誇り","アジア出身15人","守備・走力+3"],
 ["中南米の情熱","中南米出身15人","パワー・球威+3"],
 ["世界への挑戦","10リーグ","全員OVA+2"],
 ["黄金世代","同年入団5人","対象OVA+3"],
 ["若き才能","23歳以下10人","走力・回復+5"],
 ["ベテランの意地","35歳以上8人","制球・選球眼+5"],
 ["同じ世界の記憶","同一ワールド15人","対象OVA+2"],
 ["時代を超えて","年度差20年以上","全員安定感+2"],
 ["レジェンドの共演","異なるキャリアのLR3人","LRのOVA+3"],
 ["歴代オールスター","選出者15人","対象OVA+2"],
 ["下克上","基礎OVA60未満10人","対象OVA+5"],
 ["雑草軍団","N・Rのみ26人","全員OVA+6"],
 ["スモールベースボール","先発野手6人が走力75以上","走塁・バント↑"],
 ["重量打線","先発野手5人がパワー80以上","パワー+4"],
 ["投手王国","投手8人が基礎OVA75以上","投手の安定感+4"]
];
function links(deck,order){
 const all=deck.filter(Boolean),star=deck.slice(0,9).filter(Boolean),pitch=deck.slice(13).filter(Boolean);
 const nation=r=>r.duel.nat,club=r=>side(r).team,league=r=>side(r).league;
 const out=[];
 function group(a,n,key=()=>1,distinct=false){
  a=a.filter(Boolean);
  const g=new Map();
  for(const r of a){const k=key(r);if(k==null||k==="")continue;if(!g.has(k))g.set(k,[]);g.get(k).push(r);}
  const count=distinct?g.size:Math.max(0,...[...g.values()].map(v=>v.length));
  out.push({need:Math.max(0,n-count),members:new Set(distinct?a:[...g.values()].filter(v=>v.length>=n).flat())});
 }
 const pair=a=>group(a.filter(r=>r&&!special(r)),a.length,teamKey);
 group([deck[0],...pitch.filter(r=>deck[0]&&teamKey(r)===teamKey(deck[0]))].filter(r=>r&&!special(r)),2,teamKey);
 pair([deck[2],deck[4]]);pair(deck.slice(5,8));pair(order.slice(2,5).map(i=>deck[i]));
 group(deck.slice(18).filter(r=>r&&!special(r)),3,teamKey);
 group(deck.slice(13,18).filter(r=>r&&!special(r)),5,club);
 const pros=all.filter(r=>!special(r)),rep=all.filter(special);
 group(pros,8,club);group(pros,26,club);group(pros,15,league);group(pros,12,teamKey);
 group(all,10,nation);group(all,20,nation);group(rep,4,teamKey);group(rep.filter(r=>r.duel.titles.includes("WBC優勝")&&!r.h.rebuilt),5,teamKey);
 group(all,12,nation,true);group(all.filter(r=>nation(r)&&continent(nation(r))==="Asia"),15);
 group(all.filter(r=>words("MX CU DO PR VE CO NI PA AR BR CL UY PE EC BO PY GT CR SV HN HT BZ").includes(nation(r))),15);
 group(pros,10,league,true);group(all,5,r=>r.duel.entry);
 group(all.filter(r=>r.age<=23),10);group(all.filter(r=>r.age>=35),8);group(all,15,r=>r.world);
 const years=all.map(r=>r.year);
 out.push({need:Math.max(0,20-(years.length?Math.max(...years)-Math.min(...years):0)),members:new Set(all)});
 group(all.filter(r=>r.grade===4),3,r=>r.career,true);
 group(all.filter(r=>r.duel.titles.some(h=>h.includes("オールスター選出"))),15);
 group(all.filter(r=>r.ova<60),10);group(all.filter(r=>r.grade<2),26);
 group(star.filter(r=>r.duel.bat[2]>=75),6);group(star.filter(r=>r.duel.bat[1]>=80),5);group(pitch.filter(r=>r.ova>=75),8);
 return out;
}
function eligible(deck,order,chosen){
 const list=links(deck,order),ids=[],families=new Set();
 for(const i of chosen)if(combos[i]&&!list[i].need&&!ids.includes(i)&&ids.length<5){
  const family=combos[i][3];if(family&&families.has(family))continue;
  if(family)families.add(family);ids.push(i);
 }
 return ids;
}
function autoDeck(pool){
 const d=Array(26).fill(null);
 for(const i of [0,4,2,6,5,7,1,3,8,25,13,14,15,16,17,18,19,20,21,22,23,24,9,10,11,12]){
  let best=-Infinity;
  for(const r of pool){
   if(!(i>=13?thrower(r):hitter(r)))continue;
   const fit=i>=13?r.duel.usage.fit[i<18?0:i===25?3:2]:i>=8?100:r.duel.field[POS[i]]||0;
   const value=power(r)+Math.min(r.grade,4)*2-(100-fit)*(i===0?.7:.36);
   if(value>best&&!d.some((o,j)=>o&&j!==i&&same(o,r))){best=value;d[i]=r;}
  }
 }
 return d;
}
const order9=()=>Array.from({length:9},(_,i)=>i);
function optimalOrder(d){
 return order9().sort((a,b)=>(d[b]?.duel.bat[0]||0)-(d[a]?.duel.bat[0]||0));
}
function bonus(t,r){
 const plus=Array(12).fill(0),give=(n,...idx)=>idx.forEach(i=>plus[i]+=n),
   full=n=>give(n,0,1,2,3,4,5,6,7,8,9,10,11);
 for(const i of t.chosen){
  if(!t.links[i].members.has(r))continue;
  if(i===0&&r===t.players[t.arm])give(3,8,11);
  if(i===1)give(5,3);
  if(i===2)give(4,3,4);
  if(i===3)give(4,0,1,5);
  if(i===4||i===5)give(i===4?4:3,6,7,8,9,10,11);
  if([6,7,8,9,10,11,13,17,18,21,23,24,25,26].includes(i))full(({7:5,9:3,11:4,13:3,18:3,23:3,25:5,26:6})[i]||2);
  if([12,14,22,29].includes(i))give(i===12?5:i===29?4:i===14?3:2,11);
  if(i===15)give(3,2,3);
  if(i===16)give(3,1,7);
  if(i===19)give(5,2);
  if(i===20)give(5,5,8);
  if(i===27)give(5,2);
  if(i===28)give(4,1);
 }
 for(let i=0;i<12;i++)plus[i]=Math.min(10,plus[i]);
 const amps=[0,0,0,0];
 for(const x of t.players)if(x?.grade===4){
  const k=x.duel.team;
  give(3*([1,.5,.25][amps[k]++]||0)*(1+x.duel.master*.1),...[[6,7,8,9,10,11],[0,1,5],[2],[3,4]][k]);
 }
 if(special(r)&&r.duel.nat)full(Math.min(5,sum(t.players.filter(x=>x&&x!==r&&special(x)&&(r.grade===5||x.grade===5)&&x.duel.nat===r.duel.nat).map(x=>1+(x.grade===5?x:r).duel.master*.1))));
 return plus;
}
const shuffle=(g,a)=>{
 for(let i=a.length-1;i>0;i--){let j=Math.floor(rnd(g)*(i+1));[a[i],a[j]]=[a[j],a[i]]}
 return a;
};
function draw(g,t,n){
 while(n--&&t.hand.length<7){
  if(!t.pile.length)t.pile=shuffle(g,t.discard.splice(0));
  if(t.pile.length)t.hand.push(t.pile.pop());
 }
}
function sideState(g,players,order,selected,cards,arm=13){
 const t={players:players.slice(),order:order.slice(),selected,arm,used:new Set([arm]),burn:new Set(),effects:[],fat:0,
  score:0,hits:0,lines:[0],pa:0,bat:0,hand:[],pile:shuffle(g,cards.slice()),discard:[],cost:3,discount:0};
 t.links=links(players,order);t.chosen=eligible(players,order,selected);
 draw(g,t,5);return t;
}
function start(players,order,sel,cards,opponents,arm=13,seed=Date.now()){
 const g={rng:seed>>>0,inning:1,half:0,out:0,bases:[null,null,null],pa:0,log:[],done:false};
 const cpuOrder=optimalOrder(opponents);
 g.teams=[sideState(g,players,order,sel,cards,arm),sideState(g,opponents,cpuOrder,combos.map((_,i)=>i),starter())];
 return g;
}
function context(g){
 const a=g.teams[g.half],d=g.teams[1-g.half],slot=a.order[a.bat%9],b=a.players[slot],p=d.players[d.arm];
 return {a,d,slot,b,p,risp:!!(g.bases[1]||g.bases[2]),left:p.duel.hand.startsWith('左'),save:g.inning===9&&d.score>a.score};
}
const stealBase=g=>g.bases[1]&&!g.bases[2]?1:g.bases[0]&&!g.bases[1]?0:-1;
const cost=(t,i)=>Math.max(0,tactics[i][1]-t.discount);
function usable(g,t,i){
 const {a,d,b,p,risp}=context(g);
 if(cost(t,i)>t.cost)return false;
 if((i<=4||i>=10&&i<=17||i>=27&&i<=29)&&t!==a)return false;
 if((i>=5&&i<=9||i>=18&&i<=26||i===30||i===31)&&t!==d)return false;
 switch(i){
  case 7:return !!g.bases[0]&&g.out<2;
  case 12:return risp;
  case 16:return a.ph===b;
  case 21:return d.arm<18&&d.fat>0;
  case 23:return d.arm>=18&&d.pa===0;
  case 24:return g.inning>=7;
  case 27:return stealBase(g)>=0;
  case 35:return t.hand.length>=3;
  case 36:return !t.discount;
  case 37:return t.players.some(special);
  case 39:return t.players.some(x=>x&&!special(x)&&t.players.some(y=>y&&y!==x&&!special(y)&&side(x).team===side(y).team));
  default:return true;
 }
}
function available(g,t){
 const {a,d,b,p,left,save,risp}=context(g);
 return t.players.filter((r,k)=>{
  const i=r?.duel.unique?.i;
  if(i==null||t.burn.has(r))return false;
  if(i<10)return t===d&&r===p&&(i!==5||g.bases[0]&&g.out<2)&&(i!==6||g.inning>=6)&&(i!==7||risp)&&(i!==8||t.fat>0)&&(i!==9||save);
  if(i<20)return t===a&&r===b&&(i!==14||g.pa===0)&&(i!==15||risp)&&(i!==17||left)&&(i!==18||!left)&&(i!==19||t.ph===b);
  if(i<25)return t===d&&k<8&&(i!==24||k===0)&&(i!==23||g.bases[0]&&g.out<2);
  return t===a&&(i===28?r===b:i===26?r===g.bases[stealBase(g)]:r===b||g.bases.includes(r));
 });
}
function use(g,t,index,r,aim,reduction){
 const played=[];
 if(index>=0){
  const i=t.hand[index];
  if(!usable(g,t,i))throw Error("現在は使えない戦術です");
  t.cost-=cost(t,i);t.discount=0;t.hand.splice(index,1);t.discard.push(i);played.push(tactics[i][0]);
  if(i===35){const moved=t.hand.splice(0,2);draw(g,t,2);t.discard.push(...moved);}
  else if(i===36)t.discount=3*reduction;
  else if(i===21)t.fat=Math.max(0,t.fat-30*reduction);
  else t.effects.push({i,n:[17,20].includes(i)?3:[19,22,25,29,32,37,38,39].includes(i)?99:1,aim,m:reduction});
 }
 if(r){
  const k=r.duel.unique,i=k.i,m=pow(r,k);
  t.burn.add(r);played.push(unique[i]);
  if(i===8)t.fat=Math.max(0,t.fat-40*m);
  else t.effects.push({u:i,r,m,n:[0,2,4].includes(i)?3:[1,6,7,9,20,21,22,24,25,27,29].includes(i)?99:1,until:g.inning+(i===6?1:0)});
 }
 return played;
}
function changeArm(t,k){
 if(t.used.has(k)||k<13||k>25)return;
 t.used.add(k);t.arm=k;t.fat=0;t.pa=0;
 t.effects=t.effects.filter(e=>!(e.u<10||e.i===22));
}
function replace(t,slot,k){
 if(k<9||k>12||t.used.has(k))return;
 t.used.add(k);t.players[slot]=t.players[k];t.players[k]=null;
 t.links=links(t.players,t.order);t.chosen=eligible(t.players,t.order,t.selected);
}
function advance(g,steal=false,bunt=false){
 const {a,d,b,p,risp,left,save}=context(g);
 const passive=(r,i)=>{const k=r?.duel.skills.find(x=>x.i===i);return k?pow(r,k):0};
 const fx=(t,i,r)=>sum(t.effects.filter(e=>e.u===i&&(!r||e.r===r)).map(e=>e.m));
 const ta=(t,i)=>sum(t.effects.filter(e=>e.i===i).map(e=>e.m));
 const atk=i=>ta(a,i),def=i=>ta(d,i),u=i=>fx(a,i,b),v=i=>fx(d,i,p),h=i=>passive(b,i),z=i=>passive(p,i);
 function attrs(t,r){
  const x=r.duel,k=bonus(t,r),sameClub=!special(r)&&t.players.some(o=>o&&o!==r&&!special(o)&&side(r).team===side(o).team);
  const buff=ta(t,38)*10+(special(r)?ta(t,37)*15:0)+(sameClub?ta(t,39)*15:0);
  return [...x.bat,...x.pit].map((n,i)=>cap(Math.min(120,n+x.level+k[i])+buff,1,135));
 }
 const ax=attrs(a,b),x=ax.slice(0,6),y=attrs(d,p).slice(6);
 const fit=p.duel.usage.fit[d.armRole===1?1:d.arm<18?0:d.arm===25?3:2],
 tired=Math.max(0,d.fat-(d.arm<18?y[4]*.8:y[4]*.2))*.34;
 const defense=d.players.slice(0,8).map((r,i)=>{
  const arr=attrs(d,r),f=reflect(r.duel.field[POS[i]]||0);
  return [f*(arr[3]+passive(r,20)*3+fx(d,20,r)*20+10*(def(26)+def(31))),f*(arr[4]+passive(r,21)*4+10*def(31))];
 });
 const fld=cap(mean(defense.map(q=>q[0])),1,135),arm=mean(defense.map(q=>q[1])),catcher=d.players[0];
 const glove=i=>sum(d.players.slice(0,8).map(r=>passive(r,i)));
 const morale=5*passive(catcher,24)+8*z(7)*Number(risp)+10*(def(9)+def(32));
 const pitchPlus=4*z(6)*Number(g.inning>=5)+6*z(9)*Number(save)+10*v(6)+12*v(7)+15*v(9)+10*fx(d,24)+10*def(18)+15*(def(23)+def(24))+20*def(25)-12*atk(33);
 const drop=(100-fit)*.21+tired+Math.max(0,65-y[5]-morale)*.09-(morale*.35);
 const mod=[3*z(0)+12*v(0),3*z(1)+8*v(0)+15*def(5),3*z(2)+18*v(2),3*z(3)+25*v(3)];
 for(let i=0;i<4;i++)y[i]=cap(y[i]+pitchPlus+mod[i]-drop,1,135);
 const batPlus=6*(left?h(17):h(18))+8*h(19)*Number(a.ph===b)+15*u(14)+18*u(15)+20*(u(17)+u(18))+25*u(19)+15*atk(12)+25*atk(15)+20*atk(16)-12*def(33);
 x[0]+=batPlus+3*h(10)+6*h(15)*Number(risp)+20*u(10)+10*(atk(0)-atk(1))+18*atk(10)+7*atk(17);
 x[1]+=batPlus+3*h(11)+25*u(11)+25*atk(11)-10*atk(0)+20*atk(1);
 x[5]+=batPlus+25*(u(12)+atk(13));
 const speed=r=>cap(attrs(a,r)[2]+3*passive(r,25)+20*fx(a,25,r)+10*atk(3)+20*atk(28)+12*atk(29),1,135);
 x[2]=speed(b);
 const mix=pitchMix({id:Number(p.id)||1,pit:y.map(n=>Math.min(100,n)),hand:p.duel.hand},0,0);
 const pitch=pickOutcomePitch(g,mix);
 const aim=a.effects.find(e=>e.i===4);
 if(aim&&(pitch.fast?0:1)===aim.aim){x[0]+=15*aim.m;x[1]+=12*aim.m}
 const soft=n=>cap(n>100?100+(n-100)/2:n,1,135);
 for(let i=0;i<6;i++){x[i]=soft(x[i]);y[i]=soft(y[i])}
 const platoon=b.duel.hand.endsWith('両打')||b.duel.hand&&b.duel.hand[2]!==p.duel.hand[0]?.07:-.04;
 const speedUp=r=>.08*passive(r,27)+.28*fx(a,27,r)+.12*atk(29);
 const risk=r=>.04*passive(r,29)+.25*fx(a,29,r);
 const run=()=>{a.score++;a.lines[g.inning-1]++};
 let result="",event="GO",finish=false;
 if(steal&&stealBase(g)>=0){
  const i=stealBase(g),r=g.bases[i];g.bases[i]=null;
  if(rnd(g)<cap(.65+(speed(r)-defense[0][1])*.006+.08*passive(r,26)+.3*fx(a,26,r)+.28*atk(27)+risk(r)-.22*fx(d,21),.06,.98)){
   g.bases[i+1]=r;result="盗塁成功　";
  }else{g.out++;result="盗塁死　";finish=g.out>=3;}
 }
 if(!finish){
  const forced=()=>{let runner=b;for(let i=0;i<3&&runner;i++)[runner,g.bases[i]]=[g.bases[i],runner];if(runner)run()};
  const empty=!g.bases.some(Boolean);
  if(bunt&&g.out<2&&!empty){
   g.out++;
   if(rnd(g)<cap(.68+(x[0]-fld)*.004+(a.chosen.includes(27)?.12:0),.15,.96)){
    if(g.bases.pop())run();g.bases.unshift(null);result+="犠打成功";
   }else result+="バント失敗";
  }else if(rnd(g)<prob(.078,(x[5]-y[2])*.014+pitch.bb+.16*h(12)+.6*atk(2)+.18*def(6)+.1*h(14)*empty)){
   event="BB";forced();result+="四球";
  }else if(rnd(g)<prob(strikeoutProbability(x,y,0,platoon),pitch.k+.16*z(4)+.53*v(4)+.38*def(20)-.16*h(13)-.72*u(13)-.6*atk(14)+.15*atk(2)-(atk(32)*.15)+(y[3]-65)*.012)){
   event="K";g.out++;result+="三振";
  }else if(rnd(g)<prob(homeRunProbability(x,y,platoon,0,pitch),-.55*v(1)-.38*def(6)+.28*u(16))){
   event="HR";let n=g.bases.filter(Boolean).length+1;for(let i=0;i<n;i++)run();a.hits++;g.bases.fill(null);result+=n+"点本塁打";
  }else{
   const ground=rnd(g)<cap(batterGroundChance({bat:x},pitch)+.09*z(5)+.38*v(5)+.22*def(7),.05,.95);
   const shift=d.effects.find(e=>e.i===8);
   const hit=prob(.29,(x[0]-y[1])*.011+(x[2]-50)*.002-(fld-55)*(ground?.0065:.0045)+platoon+pitch.hit+.12*h(14)*empty-.32*def(19)+(ground?.13*h(28)+.65*u(28):0)-(shift&&shift.aim===Math.floor(rnd(g)*3)?.85*shift.m:0));
   if(rnd(g)<hit){
    const extra=cap((.19+(x[1]-50)*.002)*(ground?.6:1.45)+.05*h(16)+.29*u(16)-.12*v(1)-.09*def(6),.03,.82);
    const n=rnd(g)<cap(.021+(x[2]-55)*.0006,.004,.08)?3:rnd(g)<extra?2:1;
    event=n+"B";result+=["","安打","二塁打","三塁打"][n];a.hits++;
    const next=[null,null,null];
    for(let j=2;j>=0;j--){
     const r=g.bases[j];if(!r)continue;let dest=j+n;
     if(dest<3&&!next[dest+1]&&rnd(g)<cap(.30+(speed(r)-arm)*.005+speedUp(r)-.22*fx(d,21),.03,.95)){
      dest++;
      if(rnd(g)<cap(.07+(arm-speed(r))*.0015-risk(r)+.13*fx(d,21),.002,.35)){
       result+="・走塁死";if(++g.out>=3)break;continue;
      }
     }
     if(dest>=3)run();else{while(next[dest])dest--;next[dest]=r;}
    }
    next[n-1]=b;g.bases=next;
   }else if(rnd(g)<dlFieldErrorChance(fld,ground)*Math.max(.04,1-.1*glove(22)-.75*fx(d,22)-.7*def(30))){
    forced();result+="失策";
   }else{
    g.out++;result+=ground?"内野ゴロ":"外野フライ";
    if(ground&&g.out<3&&g.bases[0]&&rnd(g)<cap(.21+.04*glove(23)+.28*fx(d,23)+.17*def(7)+(d.chosen.includes(1)?.09:0),.01,.92)){
     g.out++;g.bases[0]=null;result="併殺";
    }else if(!ground&&g.out<3&&g.bases[2]&&rnd(g)<cap(.5+(speed(g.bases[2])-arm)*.005-.22*fx(d,21),.04,.88)){run();g.bases[2]=null;result="犠牲フライ"}
   }
  }
  a.bat++;a.ph=null;d.pa++;g.pa++;
  d.fat+=dlPitchCount(g,event,pitch)*(1+.35*def(5))*Math.max(.2,1-.1*z(8)-.5*def(22)-(d.chosen.includes(19)&&p.age<=23?.05:0));
 }
 for(const t of g.teams)t.effects=t.effects.filter(e=>--e.n>0);
 return result;
}
function step(g,choice={}){
 if(g.done)return;
 const {a,d,b,p,risp}=context(g),[me,cpu]=g.teams;
 const usableCPU=cpu.hand.map((i,j)=>({i,j})).filter(x=>usable(g,cpu,x.i));
 const ci=usableCPU.length&&rnd(g)<(risp||g.inning===9?.65:.18)?usableCPU[Math.floor(rnd(g)*usableCPU.length)].j:-1;
 const cu=available(g,cpu);
 const cSkill=cu.length&&(risp||g.inning>=8||rnd(g)<.12)?cu[0]:null;
 const cpuSteal=cpu===a&&stealBase(g)>=0&&rnd(g)<.15;
 const card=choice.card??-1,reduce=me.hand[card]===34?.5:1;
 const played=use(g,me,card,choice.skill,choice.aim||0,cpu.hand[ci]===34?.5:1);
 const rival=use(g,cpu,ci,cSkill,Math.floor(rnd(g)*2),reduce);
 const pre=a.score,result=advance(g,choice.steal||cpuSteal||taSteal(a),choice.bunt);
 function taSteal(t){return t.effects.some(e=>e.i===27||e.u===26)}
 const msg=g.inning+(g.half?"裏":"表")+"　"+displayName(b.name)+"　"+result+(a.score>pre?"　+"+(a.score-pre):"");
 g.log.unshift({msg,played,rival});
 if(g.inning===9&&g.half&&cpu.score>me.score)g.done=true;
 if(!g.done&&(g.out>=3||g.pa>=80)){
  if(g.inning===9&&(g.half||cpu.score>me.score))g.done=true;
  else{
   if(g.half){
    g.inning++;
    for(const t of g.teams){t.lines.push(0);t.cost=Math.min(10,t.cost+3);draw(g,t,2)}
   }
   g.half=1-g.half;g.out=g.pa=0;g.bases.fill(null);
   for(const t of g.teams)t.effects=t.effects.filter(e=>e.until>=g.inning&&[6].includes(e.u));
  }
 }
 if(!g.done&&g.half===0&&(cpu.fat>cpu.players[cpu.arm].duel.pit[4]*(cpu.arm<18?1.2:.62)||g.inning===9&&cpu.score>me.score&&cpu.arm!==25)){
  const options=[18,19,20,21,22,23,24,25];if(g.inning===9)options.reverse();
  const k=options.find(i=>!cpu.used.has(i));if(k!=null)changeArm(cpu,k);
 }
 return msg;
}
function play(g,choice,mode){
 const half=g.half;
 step(g,choice);
 while(mode&&!g.done&&(mode===2||half===g.half&&g.out<3&&!context(g).risp&&g.inning<9&&g.teams[0].fat<100))step(g);
}
const label=r=>displayName(r.name)+" ・ "+r.year+" "+rarity[r.grade];
const name=r=>esc(displayName(r.name));
const button=(a,text,v="",off=false,on=false)=>'<button type="button" class="'+(on?'on':'')+'" data-bt="'+a+'" data-val="'+esc(v)+'" '+(off?'disabled':'')+'>'+text+'</button>';
const row=(...items)=>'<div class="ed-row">'+items.join("")+'</div>';
const select=(id,items,value)=>'<select data-sel="'+id+'">'+items.map(([v,s])=>'<option value="'+esc(v)+'" '+(String(v)===String(value)?'selected':'')+'>'+esc(s)+'</option>').join("")+'</select>';
const num=(x,n=0)=>Number(x).toFixed(n);
const pad=(s)=>'<div class="bt-panel">'+s+'</div>';
function materials(all,r,mastery){
 return all.filter(o=>o.count>1&&(o===r||!mastery&&o.career===r.career&&o.series===r.series&&o.id===r.id&&o.year===r.year&&!!o.h.winter===!!r.h.winter))
  .sort((a,b)=>a.grade-b.grade);
}
function train(all,r,skill){
 const d=r.duel,key=skill?'master':'level',list=skill?master:awaken,n=d[key],need=list[n+1]-list[n];
 let left=need;
 const spend=[];
 if(!need||skill&&!r.grade)return null;
 for(const x of materials(all,r,skill)){
  const take=Math.min(left,x.count-1);
  spend.push([x,take]);left-=take;if(!left)break;
 }
 return left?null:{spend,key,need};
}
function profile(r,all,front){
 const d=r.duel,{fit,counts,estimated}=d.usage;
 const chart=(names,vals)=>'<div class="bt-grid">'+names.map((n,i)=>'<div>'+n+' <b>'+num(vals[i]+d.level)+'</b></div>').join('')+'</div>';
 const skillRows=skills(r).map(([n,s,k],i)=>'<div class="bt-item"><strong>'+n+' '+(k?'★'+k.stars:'')+'</strong><small>'+(i<d.skills.length?'個人':i===2?'固有':r.grade===4?'チーム':'国際大会')+'　'+(k?'×'+num(pow(r,k),2):'')+'</small><div>'+s+'</div></div>').join('');
 const grid=(names,vals,values)=>'<div class="bt-grid">'+names.map((n,i)=>'<div>'+n+' <b>'+tier(vals[i])+' '+num(vals[i])+'</b>'+(values?'<small>'+values[i]+'登板</small>':'')+'</div>').join("")+'</div>';
 return '<article class="bt-profile"><div class="bt-mini">'+front(r)+'</div><div><small>'+r.year+' ・ '+rarity[r.grade]+' '+r.series+'</small><h2>'+name(r)+'</h2>'+esc(side(r).team)+'<h3>OVA '+r.ova+' → '+power(r)+'</h3>所持 '+r.count+'枚</div></article>'+
 pad('<h3>覚醒</h3>'+[false,true].map(skill=>{
  const n=skill?d.master:d.level,a=skill?master:awaken,done=n===a.length-1;
  const count=sum(materials(all,r,skill).map(o=>o.count-1));
  return '<div class="bt-item"><b>'+(skill?'特殊能力':'選手能力')+'　'+n+' / '+(a.length-1)+'</b><progress value="'+n+'" max="'+(a.length-1)+'"></progress>'+button('train',done?'MAX':skill&&!r.grade?'スキルなし':'覚醒する　素材 '+count+' / '+(a[n+1]-a[n]),Number(skill),!train(all,r,skill),true)+'</div>';
 }).join('')+'<small>能力は同じ選手・年度・シリーズの別レアも使用。特能は完全一致のみ。各カードの最後の1枚は残ります。</small>')+
 pad('<h3>スキル</h3>'+(skillRows||'Nカードにはスキルがありません。')+'<p>表示は基本効果。★と特能覚醒で効果が上昇します。</p>')+
 (hitter(r)?pad('<h3>野手能力</h3>'+chart(BATLAB,d.bat)+'<h3>守備適性 '+(d.guess?'・ 推定':'')+'</h3>'+grid(POS,POS.map(p=>p==='DH'?100:d.field[p]||0))):'')+
 (thrower(r)?pad('<h3>投手能力</h3>'+chart(PITLAB,d.pit)+'<h3>起用適性 '+(estimated?'・ 推定':'')+'</h3>'+grid(roles,fit,counts)):'')+
 (d.approx?'<p>一部の能力は旧記録のOVAで補完しています。</p>':'')+
 '<p>'+esc(d.titles.join(' ／ '))+'</p>';
}
async function open({m,owned,books,world,front,initial,save}){
 const box=document.querySelector('#editions'),all=Object.values(owned).sort((a,b)=>power(b)-power(a)||b.grade-a.grade);
 const state=m.battle??={keys:Array(26).fill(null),order:order9(),chosen:[],cards:starter(),unlocked:[],wins:0,losses:0,ties:0};
 state.unlocked=[...new Set([...state.unlocked,...unlock(books,world,all),...(m.battleUnlock||[])])].sort((a,b)=>a-b);
 const deck=()=>state.keys.map(k=>owned[k]||null);
 const check=()=>{state.chosen=eligible(deck(),state.order,state.chosen)};
 const valid=()=>state.cards.length===20&&state.cards.every(i=>state.unlocked.includes(i)&&state.cards.filter(j=>j===i).length<=2);
 const ready=()=>deck().length===26&&deck().every((r,i,a)=>r&&(i<13?hitter(r):thrower(r))&&!a.slice(0,i).some(o=>same(o,r)))&&size(state.order)===9&&valid();
 let page=initial?'profile':'deck',previous='',r=initial,slot=0,search='',offset=0,quality=-1,g=null,arm=13,choice={},message='',busy=false,oldScroll=0,results=[];
 const nav=words("編成 連携 戦術 CPU対戦"),pages=words("deck links tactics match");
 function deckView(){
  const a=deck(),t={players:a,arm,links:links(a,state.order),chosen:state.chosen};
  let html=pad('<div class="bt-flex"><strong>'+a.filter(Boolean).length+' / 26人</strong>連携 '+state.chosen.length+' / 5　戦術 '+state.cards.length+' / 20</div>'+row(button('auto','おすすめ編成','',false,true),button('clear','編成を解除'))+'<small>同一人物は1人まで。選手名で能力と覚醒を確認できます。</small>');
  for(const [n,ids] of [['スタメン ・ 打順',state.order],['控え',[9,10,11,12]],['先発ローテーション',[13,14,15,16,17]],['中継ぎ・抑え',[18,19,20,21,22,23,24,25]]]){
   html+='<h3>'+n+'</h3>';
   html+=ids.map((i,j)=>{
    const x=a[i],pos=positions()[i],fit=x?(i<9?(i===8?100:x.duel.field[pos]||0):i<13?100:x.duel.usage.fit[i<18?0:i<25?2:3]):0;
    const bonusOva=x?Math.round(mean(bonus(t,x).slice(i<13?0:6,i<13?6:12))):0;
    return '<div class="bt-slot">'+(i<9?button('up',j+1+' ↑',j,j===0):'')+'<small>'+pos+'<br>'+(x?tier(fit):'')+'</small>'+
     (x?button('profile',name(x)+'<small>'+x.year+' '+rarity[x.grade]+' ・ '+power(x)+(bonusOva?' +'+bonusOva:'')+'</small>',all.indexOf(x)):button('pick','＋ 選手を選択',i))+
     (x?button('pick','変更',i):'')+'</div>';
   }).join('');
  }
  return html+'<small>＋は連携・チーム補正の能力平均。起用適性は試合中に反映します。</small>';
 }
 function picker(){
  const team=deck(),pos=positions()[slot];
  results=all.filter(x=>(slot>=13?thrower(x):hitter(x))&&(quality<0||x.grade===quality)&&
   [x.name,side(x).team,side(x).league,x.year,x.pos,x.duel.nat,...skills(x).map(a=>a[0])].join(' ').toLowerCase().includes(search.toLowerCase()));
  const fit=x=>slot<8?x.duel.field[pos]||0:slot<13?100:x.duel.usage.fit[slot<18?0:slot===25?3:2];
  results.sort((a,b)=>power(b)*2+fit(b)-power(a)*2-fit(a));
  return '<h3>'+pos+'　'+results.length+'件</h3>'+row('<input id="bt-search" placeholder="名前・球団・スキル" value="'+esc(search)+'">',button('find','検索'))+
   row(select('grade',[[-1,'全レア'],...rarity.map((s,i)=>[i,s])],quality),button('remove','枠を空ける',slot),button('cancel','戻る'))+
   results.slice(offset,offset+20).map((x,j)=>{
    const used=team.findIndex((q,k)=>q&&k!==slot&&same(q,x));
    return '<div class="bt-slot"><strong>'+tier(fit(x))+'</strong>'+button('profile',name(x)+'<small>'+x.year+' '+rarity[x.grade]+' ・ '+power(x)+' '+esc(x.pos)+' ・ '+esc(side(x).team)+'</small>',all.indexOf(x))+button('add',used<0?'登録':'編成済',offset+j,used>=0,true)+'</div>';
   }).join('')+row(button('prev','前へ','',!offset),button('next','次へ','',offset+20>=results.length));
 }
 function linkView(){
  const a=deck(),groups=links(a,state.order);
  return '<h3>発動する連携　'+state.chosen.length+' / 5</h3><p>同系列は1つまで。連携の能力補正は合計+10まで。</p>'+groups.map((q,i)=>({q,i})).sort((x,y)=>x.q.need-y.q.need).map(({q,i})=>{
   const on=state.chosen.includes(i),[n,rule,effect]=combos[i];
   return pad('<div class="bt-flex"><b>'+n+'</b>'+button('combo',q.need?'あと'+q.need+(i===22?'年':'')+(i===22?'':i===14?'か国':i===17?'リーグ':'人'):on?'発動中':'選択',i,!!q.need||!on&&eligible(a,state.order,[...state.chosen,i]).length===state.chosen.length,on)+'</div><small>'+rule+'</small>'+effect);
  }).join('');
 }
 function tacticsView(){
  return '<h3>戦術デッキ　'+state.cards.length+' / 20</h3>'+row(button('basic','初期構成'),button('empty','全て外す'))+'<p>同じ戦術は2枚まで。キャリアの一軍実績で解放。</p>'+tactics.map(([n,c,e,rule],i)=>{
   const k=state.cards.filter(x=>x===i).length,locked=!state.unlocked.includes(i);
   return pad('<div class="bt-flex"><b>'+c+' ◆ '+n+'</b>'+(locked?'未解放':row(button('minus','−',i,!k),String(k),button('plus','＋',i,k>=2||state.cards.length>=20)))+'</div>'+e+'<small>'+(rule||'初期配布')+'</small>');
  }).join('');
 }
 function matchView(){
  if(!g){
   const team=deck(),count=team.filter(Boolean).length;
   return pad('<small>EXHIBITION　／　9 INNINGS</small><h2>CPU対戦</h2><h3>'+state.wins+'勝　'+state.losses+'敗　'+state.ties+'分</h3><p>あなたは先攻。CPUはコレクションから別の打順・編成を組みます。9回同点で引き分けです。</p>')+
    pad('先発投手'+select('starter',team.slice(13,18).map((x,i)=>[13+i,x?label(x):'未登録']),arm)+button('start','プレイボール','',!ready(),true)+
    (ready()?'':'<p>選手 '+count+'/26人 ・ 戦術 '+state.cards.length+'/20枚を揃えてください。</p>'))+
    '<p>初期手札5枚、戦術ポイント3。毎回2枚補充、3ポイント回復（上限7枚・10ポイント）。固有スキルは1人1試合1回、コスト不要。自動進行は得点圏・攻守交代・最終回などで止まります。</p>';
  }
  const [t,c]=g.teams,{a,d,b,p,slot}=context(g),attacking=a===t;
  const score='<div class="bt-board"><small>'+(g.done?'FINAL':g.inning+'回'+(g.half?'裏':'表')+'　'+g.out+' OUT　'+g.bases.map(x=>x?'◆':'◇').join(' '))+'</small><h2>YOU　'+t.score+'　−　'+c.score+'　CPU</h2><table><tr><th></th>'+order9().map(i=>'<th>'+(i+1)+'</th>').join('')+'<th>R</th><th>H</th></tr>'+[t,c].map((x,i)=>'<tr><td>'+(i?'CPU':'YOU')+'</td>'+order9().map(j=>'<td>'+(x.lines[j]??'·')+'</td>').join('')+'<td>'+x.score+'</td><td>'+x.hits+'</td></tr>').join('')+'</table></div>';
  const log=g.log.map(({msg,played,rival})=>'<div class="bt-log">'+esc(msg)+(played.length?'<small>YOU ◆ '+played.join(' ／ ')+'</small>':'')+(rival.length?'<small>CPU ◆ '+rival.join(' ／ ')+'</small>':'')+'</div>');
  if(g.done)return score+pad('<h2>'+(t.score>c.score?'勝利':t.score<c.score?'敗北':'引き分け')+'</h2>'+button('end','試合を終了','',false,true))+'<h3>試合経過</h3>'+log.join("");
  const i=t.hand[choice.card],sk=available(g,t);
  const arms=t.players.map((x,k)=>[k,x]).filter(([k,x])=>x&&k>=13&&!t.used.has(k)).map(([k,x])=>[k,positions()[k]+' '+label(x)+' OVA '+power(x)]);
  const bench=t.players.map((x,k)=>[k,x]).filter(([k,x])=>x&&k>=9&&k<13).map(([k,x])=>[k,label(x)+' '+x.pos]);
  const face=(x,title)=>'<div class="bt-face"><small>'+title+' ・ '+power(x)+'</small><div class="bt-mini">'+front(x)+'</div><b>'+name(x)+'</b></div>';
  return score+(log[0]?'<div class="bt-reveal">'+log[0]+'</div>':'')+
   '<div class="bt-duel">'+face(p,'投手')+'<strong>VS</strong>'+face(b,'打者')+'</div>'+
   '<small>投手疲労 '+num(d.fat)+'　'+(g.bases.map((x,i)=>x?(i+1)+'塁 '+name(x):'').filter(Boolean).join(' ／ ')||'走者なし')+'</small>'+
   '<h3>'+(attacking?'攻撃':'守備')+'　◆ '+t.cost+' / 10　手札 '+t.hand.length+' / 7</h3>'+
   '<div class="bt-grid bt-hand">'+t.hand.map((k,j)=>button("hand",cost(t,k)+' ◆ '+tactics[k][0],j,!usable(g,t,k),choice.card===j)).join("")+'</div>'+
   (i!=null?'<p>'+tactics[i][2]+(i===35?'（選択カードを除く左から2枚）':'')+'</p>':'')+
   (i===4||i===8?select('aim',(i===4?['直球','変化球']:['左方向','中方向','右方向']).map((s,k)=>[k,s]),choice.aim||0):'')+
   (sk.length?select("skill",[[-1,"固有スキルを温存"],...sk.map(x=>[t.players.indexOf(x),displayName(x.name)+' ・ '+unique[x.duel.unique.i]])],t.players.indexOf(choice.skill)):'')+
   (choice.skill?'<small>'+active[choice.skill.duel.unique.i]+'</small>':'')+
   (attacking&&g.bases.some(Boolean)?row(button('steal','盗塁','',stealBase(g)<0,choice.steal),button('bunt','バント','',g.out===2,choice.bunt)):'')+
   row(button('pa','1打席進む','',false,true),button('autoPA','次の局面へ'))+
   '<details><summary>選手交代・試合操作</summary>'+
   (attacking&&bench.length?select('bench',bench,choice.bench)+button('sub','代打を送る'):'')+
   (!attacking&&arms.length?select('arm',arms,choice.arm)+select('useRole',[[0,'登録役割'],[1,'ロングリリーフ']],choice.role||0)+button('switch','投手交代'):'')+
   row(button('finish','試合終了まで進む'),button('quit','試合を中断して破棄'))+'</details>'+
   '<details><summary>試合経過・使用中の効果</summary>'+[t,c].map((x,k)=>'<p>'+(k?'CPU':'YOU')+'　'+x.effects.map(e=>e.u!=null?unique[e.u]:tactics[e.i][0]).join(' ／ ')+'</p>').join("")+log.join("")+'</details>';
 }
 const root=document.createElement("section");root.className="bt-shell";box.replaceChildren(root);box.scrollTop=0;
 function render(reset=false){
  const body=page==="profile"?profile(r,all,front):page==="pick"?picker():page==="deck"?deckView():page==="links"?linkView():page==="tactics"?tacticsView():matchView();
  root.innerHTML='<header><b>THE LEGACY　/　BATTLE</b>'+button(page==='profile'&&previous?'return':'exit','‹ 戻る')+'</header>'+
    (page==='profile'||page==='pick'||g?'':row(...nav.map((n,i)=>button("page",n,pages[i],false,pages[i]===page))))+
    (message?'<p role="status" class="bt-msg">'+esc(message)+'</p>':'')+body;
  if(reset)box.scrollTop=0;
 }
 return new Promise((resolve,reject)=>{
  const oldCancel=box.oncancel;
  function close(){box.oncancel=oldCancel;resolve()}
  box.oncancel=e=>{e.preventDefault();if(!busy&&(!g||g.done||confirm("進行中の対戦を破棄しますか？")))close()};
  root.onkeydown=e=>{if(e.key==='Enter'&&e.target.id==='bt-search')root.querySelector('[data-bt=find]').click()};
  root.onchange=e=>{
   e.stopPropagation();const k=e.target.dataset.sel,v=+e.target.value;
   if(k==='grade'){search=root.querySelector('#bt-search').value;quality=v;offset=0;render()}
   if(k==='starter')arm=v;
   if(k==='skill'){choice.skill=g.teams[0].players[v];render()}
   if(['aim','bench','arm','useRole'].includes(k))choice[k==='useRole'?'role':k]=v;
  };
  root.onclick=async e=>{
   e.stopPropagation();const el=e.target.closest("[data-bt]");if(!el||busy||el.disabled)return;
   busy=true;message='';
   const action=el.dataset.bt,val=el.dataset.val,v=+val;
   let write=false,top=false,backPos=false;
   try{
    switch(action){
     case 'exit':if(!g||g.done||confirm("進行中の対戦を破棄しますか？"))close();return;
     case 'page':page=val;top=true;break;
     case 'profile':r=all[v];oldScroll=box.scrollTop;previous=page;page='profile';top=true;break;
     case 'return':page=previous;previous='';backPos=true;break;
     case 'pick':page='pick';slot=v;quality=-1;search='';offset=0;top=true;break;
     case 'cancel':page='deck';top=true;break;
     case 'remove':case 'add':state.keys[slot]=action==='add'?results[v].key:null;page='deck';check();top=write=true;break;
     case 'find':search=root.querySelector('#bt-search').value.trim();offset=0;top=true;break;
     case 'prev':case 'next':offset+=action==='prev'?-20:20;top=true;break;
     case 'auto':case 'clear':{
      if(deck().some(Boolean)&&!confirm('現在の選手編成と連携を変更しますか？'))return;
      const a=action==='auto'?autoDeck(all):Array(26).fill(null);
      state.keys=a.map(x=>x?.key??null);state.order=optimalOrder(a);
      state.chosen=eligible(a,state.order,[7,9,11,26,0,1,2,3,4,5,...combos.map((_,i)=>i)]);
      write=true;message=a.includes(null)?'空き枠があります。野手13人と投手13人が必要です。':'編成を保存しました';break;
     }
     case 'up':{const a=state.order;[a[v-1],a[v]]=[a[v],a[v-1]];check();write=true;break}
     case 'combo':state.chosen=eligible(deck(),state.order,state.chosen.includes(v)?state.chosen.filter(k=>k!==v):[...state.chosen,v]);write=true;break;
     case 'basic':case 'empty':state.cards=action==='basic'?starter():[];write=true;break;
     case 'minus':state.cards.splice(state.cards.indexOf(v),1);write=true;break;
     case 'plus':if(state.cards.length<20&&state.cards.filter(i=>i===v).length<2&&state.unlocked.includes(v))state.cards.push(v);write=true;break;
     case 'train':{
      const plan=train(all,r,v);if(!plan)return;
      if(!confirm(label(r)+' の'+(v?'特殊能力':'選手能力')+'を覚醒しますか？\n消費する素材　'+plan.spend.map(([x,n])=>rarity[x.grade]+' ×'+n).join('、')+'\n消費したカードは戻せません。'))return;
      for(const [x,n] of plan.spend)x.count-=n;
      m.ledger.push({id:crypto.randomUUID(),label:label(r)+(v?' 特殊能力':' 選手能力')+'覚醒 ×'+plan.need,amount:0,date:Date.now()});
      r.duel[plan.key]++;m.consumed=(m.consumed||0)+plan.need;write=true;message='覚醒しました';break;
     }
     case 'start':{
      if(!ready())return;
      const team=deck(),pool=all.filter(()=>Math.random()<.72),cpu=autoDeck(pool);
      const opp=cpu.includes(null)?team.slice():cpu;
      g=start(team,state.order,state.chosen,state.cards,opp,arm);choice={};top=true;break;
     }
     case 'hand':choice.card=choice.card===v?-1:v;choice.aim=0;break;
     case 'steal':case 'bunt':choice[action]=!choice[action];break;
     case 'sub':case 'switch':{
      const t=g.teams[0],k=+root.querySelector('[data-sel='+(action==='sub'?'bench':'arm')+']').value;
      if(action==='sub'){replace(t,context(g).slot,k);t.ph=t.players[context(g).slot]}
      else{changeArm(t,k);t.armRole=choice.role||0}
      choice={};top=true;break;
     }
     case 'quit':if(!confirm("対戦を破棄しますか？"))return;
     case 'end':g=null;choice={};top=true;break;
     case 'finish':case 'autoPA':case 'pa':{
      if(action==='finish'&&!confirm("残りを自動で進めますか？"))return;
      play(g,choice,action==='finish'?2:action==='autoPA'?1:0);
      choice={};top=true;
      if(g.done){const n=g.teams[0].score-g.teams[1].score;state[n>0?'wins':n<0?'losses':'ties']++;write=true}
      break;
     }
    }
    if(write)await save();
    render(top);if(backPos)box.scrollTop=oldScroll;
   }catch(err){box.oncancel=oldCancel;reject(err)}
   finally{busy=false}
  };
  render(true);
 });
}
function spent(r){
 const d=r.duel;
 if(!d)return 0;
 if((r.grade===4&&(!Number.isInteger(d.team)||d.team<0||d.team>3))||!Array.isArray(d.titles)||typeof d.hand!=="string"||!Array.isArray(d.usage?.counts)||!d.usage.counts.every(Number.isSafeInteger))return NaN;
 const valid=k=>Number.isInteger(k?.i)&&k.i>=0&&k.i<30&&Number.isInteger(k.stars)&&k.stars>=1&&k.stars<=5;
 if(!Number.isInteger(d.level)||!Number.isInteger(d.master)||!Array.isArray(d.skills)||d.skills.length!==Math.min(r.grade,2)||
 !d.skills.every(valid)||(r.grade>=3?!valid(d.unique):!!d.unique)||!d.field||![d.bat,d.pit,d.usage?.counts,d.usage?.fit].every(a=>Array.isArray(a)&&Array.from(a).every(v=>v==null||Number.isFinite(v))))return NaN;
 return awaken[d.level]+master[d.master];
}
return {spent,hydrate,summary,open,autoDeck,optimalOrder,eligible,links,unlock,start,step,play,starter,skills,available,usable};
})();
