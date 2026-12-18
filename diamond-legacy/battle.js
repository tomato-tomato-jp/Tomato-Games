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
 pow=(r,k)=>multiplier(r,k===r.duel.unique?r.duel.skills.length:r.duel.skills.indexOf(k)),

 teamKey=r=>JSON.stringify([r.world,r.year,side(r).id,r.h.winter||false,special(r)]),
 titleTest=[/速球王/,/最優秀防御率/,/最優秀防御率/,/変化球王/,/最多奪三振/,/最多併殺/,/最多勝/,/最優秀中継ぎ/,/最多登板/,/最多セーブ/,/首位打者|最多安打/,/本塁打王|最多本塁打/,/最高出塁率/,/最少三振/,/最多得点/,/打点王|最多打点/,/最高長打率/,/左腕キラー/,/右腕キラー/,/代打王/,/ゴールデングラブ/,/強肩賞/,/守備率/,/併殺王/,/ベストナイン・捕手/,/三塁打王/,/盗塁王|最多盗塁/,/走塁賞/,/内野安打王/,/最高盗塁成功/];
// The immutable scouting ratings determine every step, including existing saves.
const growthPlans=new WeakMap();
function growthPlan(r){
 const d=r.duel;
 if(!growthPlans.has(d)){
  const rank=a=>a.map((v,i)=>i).sort((i,j)=>a[j]-a[i]||i-j);
  const bat=rank(d.bat),pit=rank(d.pit),order=[0,1,2,0,3,1,0,2,1,0];
  growthPlans.set(d,order.map((_,i)=>{
   const pitching=r.dual?i%2===1:thrower(r),index=order[r.dual?Math.floor(i/2):i];
   return pitching?6+pit[index]:bat[index];
  }));
 }
 return growthPlans.get(d);
}
function gain(r,index){
 const n=r.duel.level,gear=r.gearBoost?.[index]||0;
 if(!n)return gear;
 const plan=growthPlan(r);
 let bonus=0;
 for(let i=0;i<n;i++)if(plan[i]===index)bonus++;
 return bonus+gear;
}
function stat(r,index){
 return (index<6?r.duel.bat[index]:r.duel.pit[index-6])+gain(r,index);
}
function skillTarget(r,step){
 const d=r.duel,count=d.skills.length+(d.unique?1:0)+(r.grade>=4?1:0);
 return count?(step+(d.unique?d.skills.length:0))%count:-1;
}
function multiplier(r,index,level=r.duel.master){
 const d=r.duel,k=d.skills[index]??(index===d.skills.length?d.unique:null);
 let points=k?[100,115,130,150,175][k.stars-1]:100;
 for(let step=0;step<level;step++)if(skillTarget(r,step)===index)points+=10;
 return points/100;
}
const aura=r=>multiplier(r,r.duel.skills.length+1);
function nextGain(r,skill){
 const d=r.duel;
 if(skill){
  const i=skillTarget(r,d.master);
  if(i<0||d.master>=master.length-1)return '';
  return skills(r)[i][0]+'　×'+num(multiplier(r,i),2)+' → ×'+num(multiplier(r,i,d.master+1),2);
 }
 const i=growthPlan(r)[d.level];
 if(i==null)return '';
 const v=stat(r,i);
 return (i<6?BATLAB[i]:PITLAB[i-6])+'　'+v+' → '+(v+1);
}
// Role indices 0–8 follow POS, then starter, long relief, relief and closer.
const roleWeights=[
 [15,15,5,30,25,10],[25,35,5,12,5,18],[23,12,18,25,8,14],
 [22,25,7,18,14,14],[20,12,18,28,12,10],[25,29,10,12,7,17],
 [20,14,23,20,13,10],[23,25,10,13,14,15],[35,40,5,0,0,20],
 [12,17,20,23,20,8],[14,19,21,22,14,10],[18,24,18,22,6,12],[22,28,15,22,3,10]
];
const pitchWeights=[[30,40,30],[35,40,25],[45,35,20],[60,30,10]];
const penalties={S:0,A:1,B:3,C:6,D:10,E:15,F:22,G:30};
const fieldRole=r=>{const i=POS.indexOf(r.pos?.split(' ＋ ').at(-1));return i<0?8:i};
const slotRole=(r,i)=>i<9?i:i<13?fieldRole(r):i<18?9:i===25?12:11;
const roleName=i=>i<9?POS[i]:roles[i-9];
const fitFor=(r,i)=>i<8?r.duel.field[POS[i]]||0:i===8?100:r.duel.usage.fit[i-9];
const moundRole=t=>t.armRole===1?10:starting(t)?9:t.arm===25||t.armRole===3?12:11;
function storePitches(r,q){
 const d=r.duel,list=new Map();
 for(const text of q.pitches||[]){
  const [,name,value]=String(text).match(/^(.+?)\s+(\d+)$/)||[null,text,d.pit[3]];
  if(name!==FASTBALL[0]&&PITCH_BY_NAME.has(name))list.set(name,cap(+value,5,100));
 }
 if(!list.size){
  const p={id:Number(r.id)||1,pit:d.pit};
  for(const q of initRepertoire(p))list.set(q.name,pitchQuality(p,q));
 }
 d.pitches=[...list].map(([name,value])=>({name,offset:value-d.pit[3],learned:true}));
}
// Use the same quality thresholds and family diversity as the career evaluation.
function breakingFor(r,role,boost){
 const d=r.duel,qs=[],families=new Map();
 let count=0;
 for(const q of d.pitches||[]){
  const family=PITCH_BY_NAME.get(q.name)?.[1];
  if(!family)continue;
  const v=cap(d.pit[3]+q.offset+boost,5,100),use=cap((v-35)/40,0,1);
  qs.push(v);count+=use;families.set(family,Math.max(use,families.get(family)||0));
 }
 if(!qs.length)return d.pit[3]+boost;
 qs.sort((a,b)=>b-a);
 const diversity=15*Math.min(4,count)+10*Math.min(4,sum([...families.values()]));
 const [best,avg,variety]=pitchWeights[role-9];
 return (best*qs[0]+avg*mean(qs.slice(0,5))+variety*diversity)/100;
}
const roleCache=new WeakMap();
function evaluation(r,role,initial=false){
 const d=r.duel,level=initial?0:d.level;
 let cache=roleCache.get(d);
 if(!cache||cache.level!==d.level){cache={level:d.level,rows:[]};roleCache.set(d,cache)}
 const key=role+(!initial&&(level||r.gearBoost)?13:0);
 if(cache.rows[key])return cache.rows[key];
 const fit=fitFor(r,role),rank=tier(fit),loss=penalties[rank],pitch=role>=9;
 let weighted=0;
 roleWeights[role].forEach((w,i)=>{
  const delta=!initial&&(level||r.gearBoost)?gain(r,i+(pitch?6:0)):0;
  const value=pitch&&i===3?breakingFor(r,role,delta):(pitch?d.pit:d.bat)[i]+delta;
  weighted+=w*value;
 });
 const base=Math.round(weighted/100);
 return cache.rows[key]={base,rank,loss,value:Math.max(0,base-loss)};
}
const slotOVA=(r,i)=>evaluation(r,slotRole(r,i)).value;
// The printed rating is independent of training and the current lineup.
// Keep the edition's original OVA as its immutable draw band and variant key.
function cardOVA(r,pitching=false){
 if(r.series!=="ORIGINAL"||!r.duel||!Originals.star(r.id))return r.ova;
 const role=r.dual?(pitching?9:8):slotRole(r,r.id%26);
 return evaluation(r,role,true).value;
}
function cardOVALabel(r){
 return r.series==="ORIGINAL"&&r.dual?'打 '+cardOVA(r)+' ／ 投 '+cardOVA(r,true):String(cardOVA(r));
}
function roleTable(r,ids,active){
 return '<h3>起用OVA</h3><table class="bt-growth bt-roles"><thead><tr><th>起用</th><th>基礎</th><th>適性</th><th>補正</th><th>OVA</th></tr></thead><tbody>'+
 ids.map(i=>{
  const {base,rank,loss,value}=evaluation(active,i),trained=evaluation(r,i).value;
  const delta=trained-evaluation(r,i,true).value,gear=value-trained;
  return '<tr><th>'+roleName(i)+(i>=9&&!r.duel.usage.estimated?'<small>'+r.duel.usage.counts[i-9]+'登板</small>':'')+'</th><td>'+base+'</td><td>'+letter(rank)+' '+num(fitFor(r,i))+'</td><td>'+(loss?'−'+loss:'—')+'</td><td><strong>'+value+'</strong>'+(delta>0?'<em class="bt-delta">+'+delta+'</em>':'')+(gear>0?'<em class="bt-delta bt-gear-delta">+'+gear+'</em>':'')+'</td></tr>';
 }).join('')+'</tbody></table>';
}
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
function inferredField(r,hand){
 return initFieldPositions({id:typeof r.id==='number'?r.id:r.i,pos:POS[fieldRole(r)],role:r.role,dual:r.dual,hand},Number(r.world.split('-')[0])||0);
}
const defenseType=r=>hitter(r)?fieldType(POS[fieldRole(r)],r.duel.field):'投手';
const defenseOrder=r=>FIELD_TYPES.indexOf(defenseType(r));
function stamp(r,q,peers){
 const s=q.scouting??r.s,lv=r.lv;
 const ratings=a=>Array.from({length:6},(_,i)=>Number.isFinite(a?.[i])?a[i]:r.ova),bat=ratings(q.bat),pit=ratings(q.pit);
 pit[3]=q.breaking??pit[3];pit[5]=q.stability??pit[5];
 const hand=q.hand||"",field=q.field||inferredField(r,hand);
 const d=r.duel={level:0,master:0,origin:q.origin,nat:q.nat||side(r).flag,hand,bat,pit,field,guess:!q.field,fieldModel:1,
  usage:pitchRoles(r.s,q.usage?.[lv]),titles:q.honors||[],entry:q.years?r.year-q.years+1:null,approx:!q.bat||!q.pit,skills:[]};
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
 const hero=r.series==="ORIGINAL"&&Originals.star(r.id);
 if(hero){
  const signature=options.findIndex(x=>x.i===hero.skill);
  if(signature>=0)options.unshift(...options.splice(signature,1));
  if(r.dual&&options.some(x=>x.i===0))options.splice(1,0,...options.splice(options.findIndex(x=>x.i===0),1));
  if(r.dual)d.usage.fit=[96,74,78,94];
 }
 d.skills=options.slice(0,r.grade===1?1:2).map(({i,stars})=>({i,stars}));
 if(r.grade>=3)d.unique={...d.skills[0]};
 if(r.grade===4)d.team=category(d.unique.i);
}
// Compute distributions once per league, level and role, discarding each season after use.
async function hydrate(cards,read,progress){
 let upgraded=false;
 for(const r of cards){
  const d=r.duel;
  if(!d?.guess||d.fieldModel===1||!hitter(r))continue;
  d.field=inferredField(r,d.hand);
  d.fieldModel=1;
  roleCache.delete(d);
  upgraded=true;
 }
 const groups=new Map();
 for(const r of cards)if(!r.duel||(thrower(r)&&!r.duel.pitches)){
  if(!groups.has(r.h.ref))groups.set(r.h.ref,new Set());
  groups.get(r.h.ref).add(r);
 }
 let step=0;
 for(const [ref,rows] of groups){
  progress?.(++step,groups.size);
  const data=await read(ref+"-data");
  const {index,clubs}=[...rows].some(r=>!r.duel)?await read(ref):{};
  const cache=new Map();
  for(const r of rows){
   const cohort=p=>{
    const league=side(r).league,key=league+"|"+p+"|"+r.lv;
    if(!cache.has(key)){
     const cols=Array.from({length:p?10:20},()=>[]);
     for(let i=0;i<index.length;i++){
      const q=data[i],s=q.scouting??q.stats[r.lv];
      if(!s||(!q.dual&&(q.role==="P")!==p)||!(p?s.pg:s.pa)||clubs[index[i][2].at(-1)]?.league!==league)continue;
      metric(s,p).forEach((v,j)=>{if(Number.isFinite(v))cols[j].push(v)});
     }
     cols.forEach(a=>a.sort((a,b)=>a-b));cache.set(key,cols);
    }
    return cache.get(key);
   };
   if(!r.duel)stamp(r,data[r.i],cohort);
   if(thrower(r))storePitches(r,data[r.i]);
  }
 }
 return groups.size||Number(upgraded);
}
function skills(r){
 const d=r.duel;
 return [...d.skills.map(k=>[personal[k.i],pass[k.i],k]),...(d.unique?[[unique[d.unique.i],active[d.unique.i]+"・試合1回",d.unique]]:[]),
 ...(r.grade===4?[[teamNames[d.team],"チームの"+categories[d.team]+"能力+3"]]:[]),
 ...(r.grade===5?[["国家の誇り","同じ国の代表カード1枚につきOVA+1（最大+5）"]]:[])];
}
const starText=n=>"★".repeat(n)+"☆".repeat(5-n);
function skillStars(k){
 if(!k)return "";
 return '<span class="bt-stars" role="img" aria-label="星5つ中'+k.stars+'つ">'+starText(k.stars)+'</span>';
}
function summary(r){
 const d=r.duel;
 return {skills:skills(r).map(([name,,k])=>name+(k?" "+starText(k.stars):"")).concat("覚醒Lv."+d.level+" ・ 特能Lv."+d.master),
 type:hitter(r)?defenseType(r):'',
 field:hitter(r)?POS.map((p,i)=>[p,tier(fitFor(r,i))]):[],
 pitching:thrower(r)?roles.map((p,i)=>[p,tier(d.usage.fit[i])]):[]};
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
function installStarter(m,players,i,force=false){
 const state=m.battle??={keys:Array(26).fill(null),cards:starter(),unlocked:[...new Set(starter())],wins:0,losses:0,ties:0};
 if(!force&&state.keys.some(Boolean))return;
 const team=Originals.teams[i];
 state.keys=players.map(r=>r.key);
 state.order=team.order.slice();
 state.chosen=eligible(players,state.order,[team.link,7,0,1,2,3,4,5,21]);
}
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
// Only the very same dual card may occupy DH and one pitching slot.
function conflict(team,slot,x){
 return team.some((q,k)=>q&&k!==slot&&same(q,x)&&
  !(x.dual&&q===x&&((slot===8&&k>=13)||(k===8&&slot>=13))));
}
const spareDH=a=>a[8]?.dual&&!a.includes(a[8],13);
function links(deck,order){
 const all=[...new Set(deck.filter(Boolean))],star=deck.slice(0,9).filter(Boolean),pitch=deck.slice(13).filter(Boolean);
 const nation=r=>r.duel.nat,club=r=>side(r).team,league=r=>side(r).league;
 const out=[];
 function group(a,n,key=()=>1,distinct=false){
  a=[...new Set(a.filter(Boolean))];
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
 group(star.filter(r=>stat(r,2)>=75),6);group(star.filter(r=>stat(r,1)>=80),5);group(pitch.filter(r=>r.ova>=75),8);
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
   const value=slotOVA(r,i)+Math.min(r.grade,4)*2;
   if(value>best&&!d.some((o,j)=>o&&j!==i&&same(o,r))){best=value;d[i]=r;}
  }
 }
 return d;
}
const order9=()=>Array.from({length:9},(_,i)=>i);
function optimalOrder(d){
 return order9().sort((a,b)=>(d[b]?stat(d[b],0):0)-(d[a]?stat(d[a],0):0));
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
 for(const x of new Set(t.players))if(x?.grade===4){
  const k=x.duel.team;
  give(3*([1,.5,.25][amps[k]++]||0)*aura(x),...[[6,7,8,9,10,11],[0,1,5],[2],[3,4]][k]);
 }
 if(special(r)&&r.duel.nat)full(Math.min(5,sum([...new Set(t.players)].filter(x=>x&&x!==r&&special(x)&&(r.grade===5||x.grade===5)&&x.duel.nat===r.duel.nat).map(x=>aura(x.grade===5?x:r)))));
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
 const t={players:players.slice(),order:order.slice(),selected,arm,used:new Set([arm]),burn:new Set(),effects:[],np:0,fat:0,
  score:0,hits:0,lines:[0],pa:0,bat:0,hand:[],pile:shuffle(g,cards.slice()),discard:[],cost:3,discount:0};
 t.links=links(players,order);t.chosen=eligible(players,order,selected);
 draw(g,t,5);return t;
}
function start(players,order,sel,cards,opponents,arm=13,seed=Date.now(),venue=null){
 const g={rng:seed>>>0,inning:1,half:0,out:0,bases:[null,null,null],pa:0,log:[],done:false};
 g.venue=venue;
 const preset=opponents.every((r,i)=>r.series==='ORIGINAL'&&r.id===opponents[0].id+i);
 const cpuOrder=preset?Originals.teams[side(opponents[0]).id].order.slice():optimalOrder(opponents);
 g.teams=[sideState(g,players,order,sel,cards,arm),sideState(g,opponents,cpuOrder,combos.map((_,i)=>i),starter(),opponents[8]?.dual?8:13)];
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
  case 21:return starting(d)&&d.fat>0;
  case 23:return !starting(d)&&d.pa===0;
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
  if(i==null||t.burn.has(r)||t.players.indexOf(r)!==k)return false;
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
const starting=t=>t.armRole==null&&t.arm<18;
function changeArm(t,k){
 if(t.used.has(k)||(k<13&&!(k===8&&spareDH(t.players)))||k>25)return;
 t.armRole=k===8?3:2;
 t.used.add(k);t.arm=k;t.np=0;t.fat=0;t.pa=0;
 t.effects=t.effects.filter(e=>!(e.u<10||e.i===22));
}
function replace(t,slot,k){
 if(slot===t.arm||k<9||k>12||t.used.has(k))return;
 t.used.add(k);t.players[slot]=t.players[k];t.players[k]=null;
 t.links=links(t.players,t.order);t.chosen=eligible(t.players,t.order,t.selected);
}
// This projection does not sample a pitch or advance the match RNG.
const soft=n=>cap(n>100?100+(n-100)/2:n,1,135);
function matchup(g){
 const {a,d,b,p,risp,left,save}=context(g);
 const passive=(r,i)=>{const k=r?.duel.skills.find(x=>x.i===i);return k?pow(r,k):0};
 const fx=(t,i,r)=>sum(t.effects.filter(e=>e.u===i&&(!r||e.r===r)).map(e=>e.m));
 const ta=(t,i)=>sum(t.effects.filter(e=>e.i===i).map(e=>e.m));
 const atk=i=>ta(a,i),def=i=>ta(d,i),u=i=>fx(a,i,b),v=i=>fx(d,i,p),h=i=>passive(b,i),z=i=>passive(p,i);
 function attrs(t,r){
  const x=r.duel,k=bonus(t,r),sameClub=!special(r)&&t.players.some(o=>o&&o!==r&&!special(o)&&side(r).team===side(o).team);
  const buff=ta(t,38)*10+(special(r)?ta(t,37)*15:0)+(sameClub?ta(t,39)*15:0);
  return [...x.bat,...x.pit].map((n,i)=>cap(Math.min(120,n+gain(r,i)+k[i])+buff,1,135));
 }
 const ax=attrs(a,b),x=ax.slice(0,6),y=attrs(d,p).slice(6);
 const fit=fitFor(p,moundRole(d)),
 tired=Math.max(0,d.fat-(starting(d)?y[4]*.8:y[4]*.2))*.34;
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
 const mix=battlePitches(p,y);
 return {x,y,mix,passive,fx,atk,def,u,v,h,z,defense,fld,arm,glove,speed,fit,tired};
}
function battlePitches(p,values){
 return pitchMix({id:Number(p.id)||1,pit:values.map(n=>Math.min(100,n)),hand:p.duel.hand,repertoire:p.duel.pitches},0,0);
}
function pitchArrow(hand,name){
 const dir=dlPitchDirection({hand},name),angle=DL_PITCH_SLOTS[dir][0];
 const label={up:'上',left:'左',leftDown:'左下',down:'下',rightDown:'右下',right:'右',special:'特殊'}[dir];
 const path=dir==='special'?'M3 12Q6 3 10 12T21 12':'M4 12H20M13 5L20 12L13 19';
 return '<svg class="bt-flight" viewBox="0 0 24 24" role="img" aria-label="'+label+'"><path transform="rotate('+angle+' 12 12)" d="'+path+'" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}
function pitchRows(mix,hand){
 return '<span class="bt-repertoire" aria-label="持ち球">'+mix.map(q=>
  '<span class="bt-pitch" style="--quality:'+q.quality+'%;--tone:'+DL_RANK_COLORS[grade(q.quality)]+'">'+
  pitchArrow(hand,q.name)+'<span>'+esc(q.name)+'</span>'+ability(q.quality)+'</span>').join('')+'</span>';
}
function pitchPanel(x){
 return pitchRows(battlePitches(x,x.duel.pit.map((_,k)=>stat(x,k+6))),x.duel.hand);
}
function pitchSheets(r,q){
 if(!thrower(r))return [];
 let x=r;
 if(!r.duel?.pitches){
  if(!q.pit)return [];
  const pit=q.pit.slice();
  pit[3]=q.breaking??pit[3];
  x={...r,duel:{pit,hand:q.hand}};
  storePitches(x,q);
 }
 const mix=battlePitches(x,x.duel.pit),pages=[];
 for(let i=0;i<mix.length;i+=6){
  const part=mix.length>6?'　'+(1+i/6)+' / '+Math.ceil(mix.length/6):'';
  pages.push(['持ち球（捕手視点）'+part,pitchRows(mix.slice(i,i+6),x.duel.hand)]);
 }
 return pages;
}
function advance(g,steal=false,bunt=false){
 const {a,d,b,p}=context(g);
 const {x,y,mix,passive,fx,atk,def,u,v,h,z,defense,fld,arm,glove,speed}=matchup(g);
 const park=g.venue?.pf||DL_PARK_NEUTRAL;
 const pitch=pickOutcomePitch(g,mix);
 const aim=a.effects.find(e=>e.i===4);
 if(aim&&(pitch.fast?0:1)===aim.aim){x[0]+=15*aim.m;x[1]+=12*aim.m}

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
  }else if(rnd(g)<dlScaleProb(prob(homeRunProbability(x,y,platoon,0,pitch),-.55*v(1)-.38*def(6)+.28*u(16)),dlHrIndex(park,b.duel,p.duel))){
   event="HR";let n=g.bases.filter(Boolean).length+1;for(let i=0;i<n;i++)run();a.hits++;g.bases.fill(null);result+=n+"点本塁打";
  }else{
   const ground=rnd(g)<cap(batterGroundChance({bat:x},pitch)+.09*z(5)+.38*v(5)+.22*def(7),.05,.95);
   const shift=d.effects.find(e=>e.i===8);
   const hit=prob(.29,(x[0]-y[1])*.011+(x[2]-50)*.002-(fld-55)*(ground?.0065:.0045)+platoon+pitch.hit+.12*h(14)*empty-.32*def(19)+(ground?.13*h(28)+.65*u(28):0)-(shift&&shift.aim===Math.floor(rnd(g)*3)?.85*shift.m:0));
   if(rnd(g)<dlScaleProb(hit,park.hit)){
    const extra=cap((.19+(x[1]-50)*.002)*(ground?.6:1.45)+.05*h(16)+.29*u(16)-.12*v(1)-.09*def(6),.03,.82);
    const n=rnd(g)<dlScaleProb(cap(.021+(x[2]-55)*.0006,.004,.08),park.triples)?3:rnd(g)<dlScaleProb(extra,park.doubles)?2:1;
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
  const count=dlPitchCount(g,event,pitch);d.np+=count;d.fat+=count*(1+.35*def(5))*Math.max(.2,1-.1*z(8)-.5*def(22)-(d.chosen.includes(19)&&p.age<=23?.05:0));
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
 const actions=[me,cpu].map((team,k)=>{
  const index=k?ci:card,skill=k?cSkill:choice.skill,i=team.hand[index];
  const spent=index<0?0:cost(team,i);
  return {i,skill,spent,left:team.cost-spent};
 });
 const played=use(g,me,card,choice.skill,choice.aim||0,cpu.hand[ci]===34?.5:1);
 const rival=use(g,cpu,ci,cSkill,Math.floor(rnd(g)*2),reduce);
 const pre=a.score,result=advance(g,choice.steal||cpuSteal||taSteal(a),choice.bunt);
 function taSteal(t){return t.effects.some(e=>e.i===27||e.u===26)}
 const msg=g.inning+(g.half?"裏":"表")+"　"+displayName(b.name)+"　"+result+(a.score>pre?"　+"+(a.score-pre):"");
 // The last go-ahead play by the winning side survives ties and lead changes.
 if(a===me&&pre<=cpu.score&&me.score>cpu.score)
  g.deciding={inning:g.inning,batter:b,result,before:pre,after:me.score,against:cpu.score};
 g.log.unshift({msg,played,rival,actions,result:result+(a.score>pre?" +"+(a.score-pre):"")});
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
 if(!g.done&&g.half===0&&(cpu.fat>stat(cpu.players[cpu.arm],10)*(cpu.arm<18?1.2:.62)||g.inning===9&&cpu.score>me.score&&cpu.arm!==25)){
  const options=[18,19,20,21,22,23,24,25];
  if(g.inning===9)options.reverse();
  else if(g.inning>=7)options.sort((a,b)=>slotOVA(cpu.players[b],b)-slotOVA(cpu.players[a],a)+(a===25?100:0)-(b===25?100:0));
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
const materialGroup=r=>JSON.stringify([r.career,r.series,r.id,r.year,!!r.h.winter]);
function materials(all,r,mastery){
 const group=materialGroup(r);
 return all.filter(o=>o.count>1&&(mastery?o===r:materialGroup(o)===group))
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
const letter=rank=>'<i class="bt-letter" style="color:'+DL_RANK_COLORS[rank]+'">'+rank+'</i>';
const ability=n=>'<b class="bt-ability">'+letter(grade(n))+' '+Math.round(n)+'</b>';
const fitTag=(p,n)=>'<span class="bt-position">'+esc(p)+' '+letter(tier(n))+'</span>';
function subPositions(x,showCount=false){
 const sub=extras(x).sort((a,b)=>x.duel.field[b]-x.duel.field[a]);
 const label=showCount?'サブポジ（D以上 '+sub.length+'）':'サブポジ';
 return '<span class="bt-positions">'+label+(sub.length?sub.map(p=>fitTag(p,x.duel.field[p])).join(''):showCount?'':' D以上なし')+'</span>';
}
function scoutAwakening(x){
 const {level,master:skill}=x.duel;
 if(!level&&!skill)return '<small class="bt-dormant">未覚醒</small>';
 const meter=(title,n,max)=>'<span>'+title+'<b>'+n+' / '+max+'</b></span><progress aria-label="'+title+'覚醒" value="'+n+'" max="'+max+'"></progress>';
 return '<span class="bt-mastery">'+meter('選手能力',level,awaken.length-1)+(x.grade?meter('特殊能力',skill,master.length-1):'')+'</span>';
}
function profile(r,all,front,active=r){
 const d=r.duel;
 const chip=(v,gear=false)=>v?'<span class="bt-gain'+(gear?' bt-gear-delta':'')+'">+'+v+'</span>':'<span class="bt-zero">—</span>';
 const chart=(title,names,vals)=>{
  return '<table class="bt-growth bt-breakdown"><thead><tr><th scope="col">'+title+'</th><th scope="col">初期</th><th scope="col">覚醒</th><th scope="col">ギア</th><th scope="col">現在</th></tr></thead><tbody>'+
   names.map((n,i)=>{
    const k=i+(vals===d.pit?6:0),base=vals[i],gear=active.gearBoost?.[k]||0;
    return '<tr><th scope="row">'+n+'</th><td>'+ability(base)+'</td><td>'+chip(gain(r,k))+'</td><td>'+chip(gear,true)+'</td><td>'+ability(stat(active,k))+'</td></tr>';
   }).join('')+'</tbody></table>';
 };
 const ova='<h3>カードOVA '+cardOVALabel(r)+'</h3>';
 const skillRows=skills(r).map(([n,s,k],i)=>{
  const base=multiplier(r,i,0),now=multiplier(r,i);
  const type=i<d.skills.length?'個人':k?'固有':r.grade===4?'チーム':'国際大会';
  const rate=now===base?'×'+num(now,2):'初期 ×'+num(base,2)+'　›　<strong>現在 ×'+num(now,2)+'</strong> <span class="bt-gain">+'+num(now-base,2)+'</span>';
  return '<div class="bt-item"><strong>'+n+' '+skillStars(k)+'</strong><small>'+type+'　'+rate+'</small><div>'+s+'</div></div>';
 }).join('');
 const skillPanel=pad('<h3>スキル</h3>'+(skillRows||'Nカードにはスキルがありません。')+'<p>効果は倍率適用前の値です。</p>');
 const ratings=
 (hitter(r)?pad(chart('野手能力',BATLAB,d.bat)+'<p>守備タイプ　<strong>'+defenseType(r)+'</strong></p>'+roleTable(r,order9(),active)):'')+
 (thrower(r)?pad(chart('投手能力',PITLAB,d.pit)+'<h3>持ち球（捕手視点）</h3>'+pitchPanel(active)+roleTable(r,[9,10,11,12],active)):'');
 return '<article class="bt-profile"><button type="button" class="bt-profile-card" data-bt="viewCard" aria-label="カードを拡大して見る">'+front(r)+'</button><div><small>'+r.year+' ・ '+rarity[r.grade]+' '+r.series+'</small><h2>'+name(r)+'</h2>'+esc(side(r).team)+ova+'所持 '+r.count+'枚</div></article>'+
 pad('<h3>覚醒</h3>'+[false,true].map(skill=>{
  const n=skill?d.master:d.level,a=skill?master:awaken,done=n===a.length-1;
  const count=sum(materials(all,r,skill).map(o=>o.count-1));
  return '<div class="bt-item bt-training"><b>'+(skill?'特殊能力':'選手能力')+'　'+n+' / '+(a.length-1)+'</b><progress aria-label="'+(skill?'特殊能力':'選手能力')+'覚醒" value="'+n+'" max="'+(a.length-1)+'"></progress>'+(done||skill&&!r.grade?'':'<div class="bt-next"><small>次の覚醒</small><strong>'+nextGain(active,skill)+'</strong></div>')+button('train',done?'MAX':skill&&!r.grade?'スキルなし':'覚醒する　素材 '+count+' / '+(a[n+1]-a[n]),Number(skill),!train(all,r,skill),true)+'</div>';
 }).join('')+'<small>能力は同じ選手・年度・シリーズの別レアも使用。特能は完全一致のみ。各カードの最後の1枚は残ります。</small>')+
 ratings+skillPanel+
 '<p>'+esc(d.titles.join(' ／ '))+'</p>';
}
// Small illustrated badges are shared by the playbook and live action bar.
const motifs=[
 '<circle cx="24" cy="24" r="16"/><path d="M13 12q15 12 0 24m22-24q-15 12 0 24M16 18l5-2m-4 8h5m-6 6 5 2m11-14-5-2m4 8h-5m6 6-5 2"/>',
 '<path fill="currentColor" d="M28 3 8 27h14l-4 18 22-27H26Z"/>',
 '<path d="M4 24Q24 1 44 24 24 47 4 24Z"/><circle cx="24" cy="24" r="8"/><circle cx="24" cy="24" r="3" fill="currentColor"/>',
 '<path d="M4 19h14m-12 6h9m-5 6h8M18 9l14 15-14 15M30 10l13 14-13 14"/>',
 '<circle cx="24" cy="24" r="14"/><circle cx="24" cy="24" r="7"/><path d="M24 3v12m0 18v12M3 24h12m18 0h12"/>',
 '<path d="M24 44C6 36 34 25 18 12c-3 9-14 14-7 24C-2 24 25 14 24 3c20 17 23 34 0 41Z" fill="currentColor"/>',
 '<path d="M24 4 7 10v12q1 14 17 22 16-8 17-22V10Z M15 22l7 7 12-12"/>',
 '<path d="M5 24 24 5l19 19-19 19ZM15 24l9-9 9 9-9 9Z"/>',
 '<path d="m4 31 7-4a19 19 0 0 1 26 0l7 4M24 8v28M11 15l13 21 13-21"/><circle cx="24" cy="37" r="4"/>',
 '<path d="M24 41C-13 18 14 1 24 15 34 1 61 18 24 41ZM7 25h10l4-7 5 14 4-7h11"/>',
 '<path d="m8 30-4-17 12 8 8-15 8 15 12-8-4 17Zm1 7h30"/>',
 '<path d="M9 36 30 8q7-7 12 0t-4 12L12 39M5 34l10 10"/><circle cx="12" cy="12" r="5"/>',
 '<circle cx="24" cy="24" r="18"/><ellipse cx="24" cy="24" rx="8" ry="18"/><path d="M6 24h36M10 14h28M10 34h28"/>',
 '<path d="M13 7h22v10a11 11 0 0 1-22 0ZM13 11H5q0 13 11 13m19-13h8q0 13-11 13M24 29v9m-10 3h20"/>',
 '<path d="M17 18v-8l12-5 12 7v12l-9 6M31 30v8l-12 5L7 36V24l9-6m0 12 16-12"/>',
 '<path fill="currentColor" d="m24 3 6 14 15 1-12 10 4 15-13-8-13 8 4-15L3 18l15-1Z"/>'
];
const glyph=i=>'<svg class="bt-glyph" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">'+motifs[i%motifs.length]+'</svg>';
const art=[0,1,2,3,4,5,6,7,8,9,11,5,4,2,0,10,1,14,15,6,1,9,6,5,7,10,6,3,1,8,4,14,10,15,2,12,9,12,13,13];
const skillArt=[1,5,4,0,15,8,3,6,9,10,0,5,2,6,1,4,11,15,10,13,6,1,7,14,2,3,1,8,5,4];
const typeOf=i=>i>=32?3:i>=27&&i<=29?2:i<=4||i>=10&&i<=17?0:1;
const tone=i=>['#ffad61','#68cbff','#65edbd','#eab1ff'][i];
function tactic(i,act,v,off=false,on=false,attr='',price=tactics[i][1]){
 const n=tactics[i][0],type=typeOf(i);
 return '<button class="bt-tac '+(on?'selected':'')+'" data-bt="'+act+'" data-val="'+v+'" '+attr+' style="--ink2:'+tone(type)+'" aria-label="'+n+' '+price+'ポイント" '+(off?(act==='hand'?'aria-disabled="true"':'disabled'):'')+'><i>'+price+'</i><em>'+['BAT','DEF','RUN','ACE'][type]+'</em>'+glyph(art[i])+'<span>'+n+'</span></button>';
}
const extras=x=>POS.slice(0,8).filter(pos=>pos!==POS[fieldRole(x)]&&x.duel.field[pos]>=40);
const abbreviate=p=>p==='DH'?p:p?.[0]||'';
const shortName=x=>{
 const parts=displayName(x.name).trim().split(/\s+/);
 return esc(/[一-龯ぁ-ん]/.test(parts[0])?parts[0]:parts.at(-1));
};
const rating=(x,i)=>fitFor(x,slotRole(x,i));
const energy=t=>Math.max(0,Math.round(100-100*t.fat/Math.max(24,stat(t.players[t.arm],10)*(starting(t)?1.45:t.armRole===1?.96:.73))));
async function open({m,owned,books,world,front,initial,save,opponent,viewer}){
 const box=document.querySelector('#editions'),all=Object.values(owned).sort((a,b)=>b.ova-a.ova||b.grade-a.grade);
 const state=m.battle??={keys:Array(26).fill(null),order:order9(),chosen:[],cards:starter(),unlocked:[],wins:0,losses:0,ties:0};
 state.unlocked=[...new Set([...state.unlocked,...unlock(books,world,all),...(m.battleUnlock||[])])].sort((a,b)=>a-b);
 const deck=()=>state.keys.map(k=>owned[k]||null);
 let inspectable=all,opponentId=-1;
 const check=()=>{state.chosen=eligible(equipped(),state.order,state.chosen)};
 const valid=()=>state.cards.length===20&&state.cards.every(i=>state.unlocked.includes(i)&&state.cards.filter(j=>j===i).length<=2);
 const ready=()=>deck().length===26&&deck().every((r,i,a)=>r&&(i<13?hitter(r):thrower(r))&&!conflict(a,i,r))&&size(state.order)===9&&valid();
 let page=initial?'profile':'deck',previous='',r=initial,slot=0,search='',offset=0,quality=-1,g=null,arm=13,choice={},message='',busy=false,oldScroll=0,results=[];
 const nav=words("編成 連携 戦術 CPU対戦"),pages=words("deck links tactics match");
 const saved=(state.lineups??=[]);
 const ac=LegacyAccessories,locker=ac.locker(m,state,button,select,name);
 const venue=()=>ac.matchup(state.stadium,state.cpuPark);
 const equipped=()=>ac.apply(deck(),state);
 let acScroll=0;
 let preset='',editing='',draft='';
 const totalOf=(a,ids=a.keys())=>sum(Array.from(ids,i=>a[i]?slotOVA(a[i],i):0));
 function snapshot(title){
  return {title,stadium:state.stadium||null,gear:structuredClone(state.gear||{}),keys:state.keys.slice(),order:state.order.slice(),chosen:state.chosen.slice(),cards:state.cards.slice(),arm};
 }
 function lineupMenu(){
  const options=[['','オーダーを選択'],...(m.boxTeams||[]).map(i=>['s'+i,'スターター ・ '+Originals.teams[i].team]),
   ...saved.map((p,i)=>['u'+i,p.title+' ・ OVA '+totalOf(ac.apply(p.keys.map(k=>owned[k]),p)).toLocaleString('ja-JP')])];
  const id=+preset.slice(1),custom=preset.startsWith('u'),title=custom?saved[id]?.title:Originals.teams[id]?.team;
  let ui='<div class="bt-lineup-menu">'+select('lineup',options,preset)+button('register','現在の編成を保存','',!state.keys.some(Boolean))+'</div>';
  if(editing==='name')ui+='<input id="bt-title" maxlength="32" aria-label="オーダー名" placeholder="オーダー名" value="'+esc(draft)+'">'+row(button('dismissLineup','キャンセル'),button('storeLineup','保存','',false,true));
  else if(editing)ui+='<p>「'+esc(editing==='replace'?draft:title)+'」を'+(editing==='replace'?'現在の編成で上書き': '保存一覧から削除')+'しますか？</p>'+row(button('dismissLineup','キャンセル'),button('confirmLineup',editing==='replace'?'上書き':'削除','',false,true));
  else if(preset)ui+='<small>登録オーダーは球場とギアも一緒に呼び出します。</small>'+row(...(custom?[button('eraseLineup','削除')]:[]),button('loadLineup','呼び出す','',false,true));
  return ui;
 }
 function playerInfo(x,i,boost){
  const stats=i<13?[['ミート',0],['パワー',1],['走力',2]]:[['球速',0],['球威',1],['制球',2],['変化球',3],['スタミナ',4],['安定感',5]];
  return '<span class="bt-playername">'+name(x)+'</span>'+
   '<span class="bt-cardmeta"><b>'+rarity[x.grade]+'</b> '+x.year+'年 <strong>起用OVA '+slotOVA(x,i)+'</strong></span>'+
   '<span class="bt-attributes">'+stats.map(([n,k])=>'<span>'+n+ability(stat(x,k+(i<13?0:6)))+'</span>').join('')+'</span>'+
   (boost?'<span class="bt-boost">能力補正 平均 +'+boost+'</span>':'')+
   (i<13?((i>=9||POS[i]!==x.pos)?'<span class="bt-positions">主ポジ'+fitTag(POS[fieldRole(x)],fitFor(x,fieldRole(x)))+'</span>':'')+subPositions(x):'');
 }
 function gearRow(x,slot){
  const gear=state.gear?.[x.key]||[];
  const slots=['バット','スパイク','グラブ'].map((label,k)=>{
   if(k===0&&slot>=13)return '';
   const card=ac.item(gear[k]);
   const thumb=card?'<div class="bt-mini">'+ac.face(card)+'</div>':'<span class="bt-empty-gear">＋</span>';
   const title=card?'<b>'+card.rank+'</b> '+label:'';
   const caption=card?title+'<span>'+card.brand[0]+'</span>':label;
   return button('gearSlot',thumb+'<span class="bt-gear-label">'+caption+'</span>',slot*3+k);
  });
  return '<div class="bt-gear-row">'+slots.join('')+'</div>';
 }
 function deckView(){
  const a=equipped(),park=ac.item(state.stadium);
  if(arm===8&&!spareDH(a))arm=a[8]?.dual&&a.slice(13,18).includes(a[8])?a.indexOf(a[8],13):13;
  const t={players:a,arm,links:links(a,state.order),chosen:state.chosen};
  const groups=[['スタメン',state.order],['控え',[9,10,11,12]],['先発',[13,14,15,16,17]],['救援',[18,19,20,21,22,23,24,25]]];
  let html=pad('<div class="bt-total">チームOVA <strong>'+totalOf(a).toLocaleString('ja-JP')+'</strong><small>'+a.filter(Boolean).length+' / 26枠</small></div>'+
   '<div class="bt-sums">'+groups.map(([n,ids])=>'<span>'+n+'<b>'+totalOf(a,ids).toLocaleString('ja-JP')+'</b></span>').join('')+'</div>'+
   (a[8]&&a.includes(a[8],13)?'<small>DH兼投手は投打それぞれの起用OVAを加算</small>':'')+'<small>ギア反映済み・連携前（控えは主ポジ）　｜　連携 '+state.chosen.length+'/5　戦術 '+state.cards.length+'/20</small>'+
   row(button('acOpen',park?'<div class="bt-park-choice"><div class="bt-mini">'+ac.face(park)+'</div><span>'+park.rank+'　'+esc(park.park)+'</span><span>変更 ›</span></div>':'＋ スタジアムを指定',-1))+
   lineupMenu()+row(button('auto','おすすめ編成','',false,true),button('clear','編成を解除')))+
   '<small>打順・先発・救援はそれぞれ番号をドラッグして交換。選手をタップで詳細・覚醒、下の装備枠をタップでギアを変更できます。</small>';
  for(const [n,ids] of groups){
   html+='<h3>'+({スタメン:'スタメン ・ 打順',先発:'先発ローテーション',救援:'中継ぎ・抑え'}[n]||n)+'</h3>';
   html+=ids.map((i,j)=>{
    const x=a[i],pos=positions()[i],fit=x?rating(x,i):0;
    const boost=x?Math.round(mean(bonus(t,x).slice(i<13?0:6,i<13?6:12))):0;
    const kind=i<9?'order':i<13?'':i<18?'rotation':'bullpen',idx=i<9?j:i;
    const grip=kind?'<button aria-label="'+pos+' '+(j+1)+'番を移動" data-bt="'+(i<9?'up':'pitchUp')+'" data-val="'+idx+'" data-drag="'+kind+'" data-idx="'+idx+'">'+(j+1)+' ⠿</button>':'';
    const role=pos+(x&&i!==8&&(i<9||i>=13)?' '+letter(tier(fit)):'');
    const dual=x&&x===a[8]&&a.includes(x,13);
    const head='<div class="bt-slot-head">'+grip+'<span>'+role+'</span>'+
     (dual?'<span class="bt-gain">DH兼投手</span>':'')+(x?button('pick','選手変更',i):'')+'</div>';
    const info=x?button('profile',pic(x)+'<div class="bt-player-info">'+playerInfo(x,i,boost)+'</div>'+(i>=13?pitchPanel(x):''),all.indexOf(owned[x.key])):button('pick','＋ 選手を選択',i);
    return '<div class="bt-slot" '+(kind?'data-drop="'+kind+'" data-idx="'+idx+'"':'')+'>'+head+info+
     (x?gearRow(x,a.indexOf(x)):'')+'</div>';
   }).join('');
  }
  return html+'<small>能力補正は連携・チームスキル・代表スキルによる上昇量の平均です。サブポジは適性D以上を表示しています。</small>';
 }
 let sortKey='fit',filterPos='',direction=-1,swap=-1;
 const pic=x=>'<div class="bt-pic">'+front(x)+'</div>';
 function picker(){
  const team=deck(),pos=positions()[slot],pitching=slot>=13;
  const fit=x=>rating(x,slot),nat=x=>x.duel.nat?nationName(x.duel.nat):'不明';
  const isMatch=x=>!filterPos||(pitching?x.duel.usage.fit[roles.indexOf(filterPos)]:x.duel.field[filterPos])>=40;
  const labels=pitching?PITLAB:BATLAB,statIndex=i=>i+(pitching?6:0);
  // Count the complete collection before applying position or rarity filters.
  const surplus=new Map();
  for(const x of all)if(x.count>1){
   const key=materialGroup(x);
   surplus.set(key,(surplus.get(key)||0)+x.count-1);
  }
  const stock=x=>x.duel.level>=awaken.length-1?0:surplus.get(materialGroup(x))||0;
  const specialStock=x=>x.grade&&x.duel.master<master.length-1?x.count-1:0;
  const options=[['fit',pos+'適性'],['ova','起用OVA'],['grade','レアリティ'],['count','所持枚数'],['stock','覚醒素材数（選手能力）'],['specialStock','覚醒素材数（特殊能力）'],...(pitching?[]:[['defense','守備タイプ']]),['extra','D以上のサブポジ数'],['nat','国籍'],['pos','主守備'],['team','球団'],['skill','スキル名'],['stars','スキル★合計'],['year','年度'],...labels.map((n,j)=>['stat'+j,n])];
  const value=x=>{
   if(sortKey.startsWith('stat'))return stat(x,statIndex(+sortKey.slice(4)));
   switch(sortKey){
    case 'count':return x.count;case 'stock':return stock(x);case 'specialStock':return specialStock(x);
    case 'fit':return fit(x);case 'ova':return slotOVA(x,slot);case 'grade':return x.grade;case 'defense':return defenseOrder(x);case 'extra':return extras(x).length;
    case 'nat':return nat(x);case 'pos':return x.pos;case 'team':return side(x).team;case 'skill':return skills(x).map(s=>s[0]).join(' ');
    case 'stars':return sum(x.duel.skills.map(s=>s.stars))+(x.duel.unique?.stars||0);case 'year':return x.year;
   }
  };
  const terms=search.toLowerCase().split(/\s+/).filter(Boolean);
  results=all.filter(x=>(pitching?thrower(x):hitter(x))&&(quality<0||x.grade===quality)&&isMatch(x)&&(!terms.length||terms.every(w=>[x.name,side(x).team,side(x).league,x.year,x.pos,rarity[x.grade],x.duel.nat,nat(x),hitter(x)?defenseType(x):"",...extras(x),...skills(x).map(a=>a[0])].join(' ').toLowerCase().includes(w))))
   .map(x=>({x,v:value(x)})).sort((a,b)=>direction*(typeof a.v==='number'?a.v-b.v:String(a.v).localeCompare(String(b.v),'ja'))||slotOVA(b.x,slot)-slotOVA(a.x,slot)).map(a=>a.x);
  return '<div class="bt-flex"><h3>'+pos+'　'+results.length+'件</h3>'+button('remove','枠を空ける',slot)+button('cancel','戻る')+'</div>'+
   row('<input id="bt-search" placeholder="選手・国・球団・スキル・守備タイプ" value="'+esc(search)+'">',button('find','検索'))+
   row(select('grade',[[-1,'全レア'],...rarity.map((s,i)=>[i,s])],quality),select('filterPos',[['','全適性'],...(pitching?roles:POS.slice(0,8)).map(p=>[p,p+' D以上'])],filterPos))+
   '<div class="bt-flex">'+select('sort',options,sortKey)+button('direction',direction===1?'昇順 ↑':'降順 ↓')+'</div>'+
   results.slice(offset,offset+20).map((x,j)=>{
    const ev=evaluation(x,slotRole(x,slot)),used=conflict(team,slot,x),dual=x.dual&&(slot===8?team.includes(x,13):pitching&&team[8]===x),d=x.duel;
    const fits=pitching?'<div class="bt-positions">'+roles.map((p,i)=>fitTag(p,d.usage.fit[i])).join('')+'</div>':
     '<div class="bt-positions">主ポジ'+fitTag(POS[fieldRole(x)],fitFor(x,fieldRole(x)))+'　'+defenseType(x)+'</div>'+subPositions(x,true);
    return '<div class="bt-scout"><button data-bt="profile" data-val="'+all.indexOf(x)+'">'+pic(x)+'詳細・覚醒'+scoutAwakening(x)+'</button><div><b>'+name(x)+'</b> ・ '+rarity[x.grade]+
     '<div class="bt-scout-ova">起用OVA <strong>'+ev.value+'</strong><small>基礎 '+ev.base+(ev.loss?'　適性 −'+ev.loss:'')+'</small></div>' +'<small>'+x.year+'　'+esc(nat(x))+' ・ '+esc(side(x).team)+'</small>'+
     '<div class="bt-stock"><b>所持 '+x.count+'枚</b><span>覚醒素材　能力 '+(d.level>=awaken.length-1?'MAX':stock(x)+'枚')+' ／ 特殊 '+(!x.grade?'—':d.master>=master.length-1?'MAX':specialStock(x)+'枚')+'</span></div>'+
     '<div class="bt-six">'+labels.map((s,i)=>{
      const index=statIndex(i),delta=gain(x,index);
      return '<span>'+s+(delta?'<em class="bt-delta">+'+delta+'</em>':'')+ability(stat(x,index))+'</span>';
     }).join('')+'</div>'+
     fits+'<small>'+skills(x).map(([n,,k],i)=>n+skillStars(k)+(multiplier(x,i)>multiplier(x,i,0)?'<span class="bt-gain">×'+num(multiplier(x,i),2)+'</span>':'')).join(' ・ ')+'</small>'+
     button('add',used?'編成済':dual?'DH兼'+(pitching?pos:positions()[team.indexOf(x,13)])+'で登録':pos+' '+tier(fit(x))+' で登録',offset+j,used,true)+'</div></div>';
   }).join('')+row(button('prev','前へ','',!offset),button('next','次へ','',offset+20>=results.length));
 }
 function linkView(){
  const a=equipped(),groups=links(a,state.order);
  return '<h3>発動する連携　'+state.chosen.length+' / 5</h3><p>同系列は1つまで。連携の能力補正は合計+10まで。</p><div class="bt-links">'+groups.map((q,i)=>({q,i})).sort((x,y)=>x.q.need-y.q.need).map(({q,i})=>{
   const on=state.chosen.includes(i),[n,rule,effect]=combos[i],off=q.need||!on&&eligible(a,state.order,[...state.chosen,i]).length===state.chosen.length;
   return '<button data-bt="combo" data-val="'+i+'" class="'+(on?'lit':'')+'" '+(off?'disabled':'')+' style="--ink2:'+tone(i%4)+'">'+glyph([14,6,8,11,7,0,9,10,15,13,6,10,14,13,12,12,5,3,15,1,2,12,9,10,15,5,7,3,11,0][i])+'<b>'+n+'</b><small>'+rule+'</small>'+effect+'<strong>'+(q.need?'あと'+q.need+(i===22?'年':i===14?'か国':i===17?'リーグ':'人'):on?'✓ 発動中':off?'選択上限':'＋ 選択')+'</strong></button>';
  }).join('')+'</div>';
 }
 function tacticsView(){
  return '<h3>戦術デッキ　'+state.cards.length+' / 20</h3>'+row(button('basic','初期構成'),button('empty','全て外す'))+
  '<p>カードをドラッグして交換。差し替える枠をタップして、下の一覧からも選べます。試合前にシャッフルします。</p><div class="bt-pack">'+
  state.cards.map((i,j)=>tactic(i,'slot',j,false,swap===j,'data-drag="pack" data-idx="'+j+'" data-drop="pack"')).join('')+'</div>'+
  (swap>=0?pad(tactics[state.cards[swap]][0]+'　'+tactics[state.cards[swap]][2]+row(button('deleteSlot','外す'),button('slot','選択解除',-1))):'')+
  '<h3>戦術一覧 ・ 各2枚まで</h3><div class="bt-catalog">'+tactics.map(([n,c,e,rule],i)=>{
   const k=state.cards.filter(x=>x===i).length,locked=!state.unlocked.includes(i);
   return '<div>'+tactic(i,'plus',i,locked||k>=2||swap<0&&state.cards.length>=20,false)+'<div><b>'+n+'</b>　'+k+'/2<br>'+e+'<small>'+(locked?'解放条件　':'✓ ')+(rule||'初期配布')+'</small>'+(!locked?row(button('minus','−',i,!k),button('plus',swap>=0?'交換':'＋',i,k>=2||swap<0&&state.cards.length>=20)):'')+'</div></div>';
  }).join('')+'</div>';
 }
 function resources(x,n=x.cost){
  return '<div class="bt-budget">残りコスト <strong>'+n+'/10</strong><i style="--amount:'+n*10+'%"></i></div>';
 }
 function situation(){
  const {a,b,p,risp}=context(g),offense=a===g.teams[0],player=offense?b:p;
  const bases=g.bases.map((r,i)=>r?'一二三'[i]:'').filter(Boolean);
  const where=['走者なし',bases+'塁',bases.join('・')+'塁','満塁'][bases.length];
  const status=['無死','一死','二死'][g.out]+' '+where;
  const relief=reason.includes('継投');
  const heading=relief?'継投の判断':risp?(offense?'チャンス':'ピンチ'):offense?'自分の攻撃':'自分の守備';
  const prompt=relief?'投手を交代するか、続投を選ぼう':risp?(offense?'打撃戦術・スキルで得点を狙おう':'守備戦術・スキルで失点を防ごう'):offense?'打撃戦術やスキルを選択':'投球・守備の戦術やスキルを選択';
  return {heading,status,player,prompt,offense,relief};
 }
 function cutIn(html,kind,ms){
  const el=document.createElement('div');
  el.className='bt-cut '+kind;
  el.innerHTML=html;
  root.querySelector('.bt-ground').append(el);
  setTimeout(()=>el.remove(),ms);
 }
 function announce(flip){
  const {heading,status,player,prompt,offense}=situation();
  if(!reason&&!flip&&!(player.self&&(offense||!g.teams[0].pa)))return;
  const title=reason?'あなたの操作':player.self?'主人公登場':offense?'自分の攻撃':'自分の守備';
  cutIn(pic(player)+'<div class="bt-callout"><small>'+title+'　'+status+'</small><b>'+(reason?heading:name(player))+'</b><span>'+(reason?prompt:offense?'打席に入ります':'マウンドへ')+'</span></div>',offense?'mine':'guard',reason?1450:920);
 }
 function actionText(z){
  return [z.i!=null?'戦術　'+tactics[z.i][0]+'（消費 '+z.spent+'）':'',z.skill?'固有　'+shortName(z.skill)+' ・ '+unique[z.skill.duel.unique.i]+'（無料）':''].filter(Boolean).join('<br>');
 }
 let focusCard=null,backPanel='';
 function linescore(){
  return '<div class="bt-board"><table aria-label="イニング別スコア"><tr><th></th>'+
   order9().map(i=>'<th>'+(i+1)+'</th>').join('')+'<th>R</th><th>H</th></tr>'+
   g.teams.map((x,k)=>'<tr><td>'+(k?'相手':'自分')+'</td>'+order9().map(j=>'<td>'+(x.lines[j]??'·')+'</td>').join('')+'<td>'+x.score+'</td><td>'+x.hits+'</td></tr>').join('')+'</table></div>';
 }
 function victory(){
  const [me,cpu]=g.teams,play=g.deciding;
  const highlight=play?'<div class="bt-keyplay">'+pic(play.batter)+'<div><small>決勝点　／　'+play.inning+'回表</small><h2>'+name(play.batter)+'</h2><div>'+esc(play.result)+'</div><strong>'+play.before+' − '+play.against+'　›　'+play.after+' − '+play.against+'</strong></div></div>':'';
  return '<section class="bt-victory" aria-label="勝利">'+
   '<div class="bt-crown"><div>'+glyph(13)+'</div><h1>VICTORY</h1><span>勝利</span></div>'+
   '<div class="bt-final-score"><div class="mine">自分<b>'+me.score+'</b></div><small>FINAL</small><div class="other">相手<b>'+cpu.score+'</b></div></div>'+
   linescore()+highlight+
   '<div class="bt-record">通算戦績　<b>'+state.wins+'</b> 勝　<b>'+state.losses+'</b> 敗　<b>'+state.ties+'</b> 分</div>'+
   row(button('panel','試合経過','scores'),button('end','試合終了','',false,true))+'</section>';
 }
 function matchView(){
  if(!g){
   const team=equipped(),count=team.filter(Boolean).length;
   const dh=spareDH(team);
   if(!dh&&arm===8)arm=13;
   const starters=team.slice(13,18).map((x,i)=>[13+i,x?(x===team[8]?'DH兼先発 ・ ':'')+label(x)+'　OVA '+evaluation(x,9).value:'未登録']);
   if(dh)starters.unshift([8,'DH兼先発 ・ '+label(team[8])+'　OVA '+evaluation(team[8],9).value]);
   return pad('<small>EXHIBITION　／　9 INNINGS</small><h2>CPU対戦</h2><h3>'+state.wins+'勝　'+state.losses+'敗　'+state.ties+'分</h3><p>あなたは先攻。9回同点で引き分けです。</p>'+ '対戦相手'+select('opponent',[[-1,'おまかせ'],...Originals.teams.map(t=>[t.id,t.team+' ・ '+t.title])],opponentId))+
    pad(ac.preview(venue())+button('acOpen','球場を変更',-1)+'<small>試合後に相手の球場を再抽選します。</small>')+
    pad('先発投手'+select('starter',starters,arm)+(dh?'<p>DH兼先発を選ぶか、別の投手で開始して継投からDHを抑えに起用できます。</p>':'')+button('start','プレイボール','',!ready(),true)+
    (ready()?'':'<p>登録 '+count+'/26枠 ・ 戦術 '+state.cards.length+'/20枚を揃えてください。</p>'))+
    '<p>初期手札5枚、戦術ポイント3。毎回2枚補充、3ポイント回復（上限7枚・10ポイント）。固有スキルは1人1試合1回、コスト不要。自動進行は得点圏・スタミナ低下・終盤の接戦で止まります。戦術やスキルをタップして発動、または再開。</p>';
  }
  const won=g.done&&g.teams[0].score>g.teams[1].score;
  if(won&&!panel)return victory();
  const [t,c]=g.teams,{a,d,b,p,slot}=context(g),attacking=a===t;
  const inning=g.done?'FINAL':g.inning+'回'+(g.half?'裏':'表'),sides=['自分','相手'],tag=x=>x===t?'mine':'other';
  const projected=matchup(g),{mix,fld,defense,speed}=projected;
  const bat=projected.x.map(soft),pit=projected.y.map(soft);
  const line=(who,label,labels,values)=>'<div class="'+tag(who)+'"><b>'+(who===t?'自分':'相手')+' '+label+'</b>'+values.map((v,i)=>'<span>'+labels[i]+' <strong>'+Math.round(v)+'</strong></span>').join('')+'</div>';
  const stats='<button class="bt-vs" data-bt="panel" data-val="stats">'+
   line(d,'投手',['制球','球威','球速','変化球'],[pit[2],pit[1],pit[0],pit[3]])+
   line(a,'打者',['選球眼','パワー','ミート','走力'],[bat[5],bat[1],bat[0],bat[2]])+'</button>';
  const fast=Math.round(100*sum(mix.map(q=>q.fast?q.weight:0))/sum(mix.map(q=>q.weight)));
  const runner=g.bases[stealBase(g)],duel=(l,v,r,w)=>'<div class="bt-pair"><span>'+l+' <b>'+Math.round(v)+'</b></span> × <span>'+r+' <b>'+Math.round(w)+'</b></span></div>';
  const eye=duel('打者の選球眼',bat[5],'投手の制球',pit[2]);
  const contact=duel('ミート',bat[0],'球威',pit[1]);
  const powerPair=duel('パワー',bat[1],'球威',pit[1]);
  const runningPair=duel(runner?'走者の走力':'打者の走力',runner?speed(runner):bat[2],'捕手の肩力',defense[0][1]);
  const pitchInfo='投球の配分目安　直球 '+fast+'% ・ 変化球 '+(100-fast)+'%';
  function advice(i){
   if([2,6,13].includes(i))return eye+'打者の選球眼が投手の制球を上回るほど四球を得やすくなります。';
   if([1,5,11].includes(i))return powerPair+contact;
   if([3,27,28,29].includes(i))return runningPair+'外野を含む守備陣の平均肩力 '+Math.round(projected.arm);
   if(i===4)return pitchInfo;
   if([7,8,26,30,31].includes(i))return duel('打者の走力',bat[2],'チーム守備',fld)+runningPair;
   if([9,21,22,23,24,25].includes(i))return duel('残り体力（%）',energy(d),'起用適性',projected.fit);
   if([14,20].includes(i))return duel('ミート',bat[0],'球速',pit[0])+duel('選球眼',bat[5],'変化球',pit[3]);
   return contact+eye;
  }
  const current=t.hand[choice.card],sk=available(g,t),picked=choice.skill?.duel.unique;
  function team(x,k){
   const pitcher=x.players[x.arm],v=energy(x);
   return '<button data-bt="panel" data-val="scores" class="bt-team '+tag(x)+'"><span>'+sides[k]+' ・ '+(g.done?'終了':x===a?'攻撃':'守備')+'</span><b>'+x.score+'</b><div>投 '+shortName(pitcher)+' ・ '+x.np+'球</div><label>体力 '+v+'%<i style="--left:'+v+'%;--fuel:'+(v<30?'#ff7c50':'var(--side)')+'"></i></label>'+resources(x)+'</button>';
  }
  const lineup=(x,k)=>'<div class="bt-nine '+tag(x)+'">'+x.order.map((s,j)=>{
   const r=x.players[s],now=j===x.bat%9;
   return '<button data-bt="panel" data-val="roster'+k+'" class="'+(now?(x===a?'up':'next'):'')+'"><span>'+(j+1)+' '+abbreviate(POS[s])+'</span><div>'+shortName(r)+'</div></button>';
  }).join('')+'</div>';
  const tile=(r,x,role,desc,cls,key)=>'<button data-bt="inspect" data-val="'+inspectable.indexOf(r)+'" class="bt-player '+tag(x)+' '+cls+'" data-move="'+key+'">'+pic(r)+'<b>'+role+' '+shortName(r)+'</b><i>'+desc+'</i></button>';
  const diamond='<div class="bt-grass"><svg viewBox="0 0 200 200" aria-hidden="true">'+
   '<path fill="#18604d" d="M100 199 0 99V26Q100 -19 200 26V99Z"/><path stroke="#45bd96" stroke-width="2" fill="none" d="M0 28Q100 -17 200 28"/>'+
   '<path d="M100 197 3 100Q100 -28 197 100Z" fill="#b47b48"/><path d="M100 170 30 100 100 30 170 100Z" fill="#14604e"/>'+
   '<path fill="none" stroke="#ffedc4" stroke-width="1.5" d="M0 90 100 190 200 90M10 100 100 10 190 100"/>'+
   '<circle cx="100" cy="100" r="14" fill="#ad7546"/>'+[[10,100],[100,10],[190,100],[100,190]].map(([x,y])=>'<path d="M'+x+' '+y+'l5 5-5 5-5-5Z" fill="white"/>').join('')+'</svg>'+
   tile(p,d,(d===t?'自分':'相手'),'制球 '+Math.round(pit[2]),'mound','p'+d.arm+tag(d))+
   tile(b,a,(a===t?'自分':'相手')+' '+(a.bat%9+1)+'番','ミ '+Math.round(bat[0])+' 力 '+Math.round(bat[1]),'home',tag(a)+a.players.indexOf(b))+
   g.bases.map((r,j)=>r?tile(r,a,(j+1)+'塁','走 '+Math.round(speed(r))+' 盗 '+(r.s.sb||0),'base base'+j,tag(a)+a.players.indexOf(r)):'').join('')+'</div>';
  const desc=[current!=null?tactics[current][2]:'',picked?unique[picked.i]+' '+active[picked.i]:'',choice.steal?'盗塁':'',choice.bunt?'バント':''].filter(Boolean).join(' ／ ');
  const skillsBar=sk.map(x=>{
   const id=x.duel.unique.i;
   return '<button class="bt-sigil '+(x===choice.skill?'selected':'')+'" data-bt="skill" data-val="'+t.players.indexOf(x)+'" style="--ink2:'+tone(category(id))+'">'+glyph(skillArt[id])+'<span>'+unique[id]+'<br>'+shortName(x)+'</span></button>';
  }).join('');
  const {heading,status,prompt,relief}=situation();
  const notes=desc||(running?'自動進行中 ・ タップで作戦を選択':prompt);
  const notice='<div class="bt-notice '+(attacking?'mine':'guard')+'">'+glyph(relief?9:attacking?11:6)+'<div><strong>'+heading+'</strong>　'+status+'　'+(running?'AUTO':'あなたの操作')+'<span>'+esc(notes)+'</span></div></div>';
  const controls='<div class="bt-commands">'+button('panel',attacking?'代打':'継投','subs',attacking&&slot===t.arm)+
   button('panel','記録','scores')+button('pace',pace+'×')+
   button(running?'pause':'go',running?'Ⅱ 停止':desc?'発動 ▶':'再開 ▶','',false,true)+'</div>';
  const hud='<div class="bt-score">'+team(t,0)+'<button data-bt="panel" data-val="'+(g.done?'scores':'menu')+'">'+inning+'　☰<br><span>'+('●'.repeat(g.out))+('○'.repeat(3-g.out))+' OUT</span></button>'+team(c,1)+'</div>';
  const aim=current===4||current===8?(current===4?['直球','変化球']:['左','中','右']).map((s,j)=>button('aim',s,j,false,(choice.aim||0)===j)).join(''):'';
  const runningPlays=attacking&&g.bases.some(Boolean)?button('steal','盗塁','',stealBase(g)<0,choice.steal)+button('bunt','バント','',g.out===2,choice.bunt):'';
  const live=hud+stats+'<div class="bt-ground">'+lineup(t,0)+diamond+lineup(c,1)+'</div>'+
   notice+
   '<div class="bt-powers">'+aim+runningPlays+(skillsBar||(!aim&&!runningPlays?'<span>固有スキル ・ 発動条件待ち</span>':''))+'</div>'+
   '<div class="bt-cards">'+t.hand.map((i,j)=>tactic(i,'hand',j,!usable(g,t,i),choice.card===j,'data-drag="hand" data-idx="'+j+'" data-drop="hand"',cost(t,i))).join('')+'</div>'+controls;
  if(g.done&&!panel)return hud+'<div class="bt-final">'+glyph(0)+'<h2>'+(t.score<c.score?'敗北':'引き分け')+'</h2>'+esc(g.log[0].msg)+row(button('panel','試合経過','scores'),button('end','試合終了','',false,true))+'</div>';
  if(!panel)return live;
  let popup='',title='';
  if(panel==='stats'){
   title='対戦中の能力';
   popup=ac.preview(g.venue)+pad('<b>'+sides[g.half]+'の打者　'+name(b)+'</b><br>'+esc(b.duel.hand)+'<p><b>'+sides[1-g.half]+'の投手　'+name(p)+'</b><br>'+esc(p.duel.hand)+'</p>'+eye+contact+powerPair+duel('打者の走力',bat[2],'チーム守備',fld)+runningPair+'<p>'+pitchInfo+'</p>投手の起用適性 '+Math.round(projected.fit)+' ・ 疲労による低下 −'+num(projected.tired,1)+'<small>ギア・覚醒・連携・適性・疲労・発動中の能力補正を反映。今回選択する戦術や固有スキル、抽選前の球種、確率への直接補正は含みません。</small>');
  }else if(panel==='inspect'){
   const r=focusCard;
   const values=[];
   for(const side of g.teams){
    if(side.players[side.arm]===r)values.push(moundRole(side));
    side.players.forEach((x,i)=>{if(x===r&&(i!==side.arm||i===8))values.push(slotRole(r,i))});
   }
   title=name(r)+' ・ '+rarity[r.grade];
   title+='　'+[...new Set(values)].map(i=>roleName(i)+' OVA '+evaluation(r,i).value).join(' ／ ');
   popup='<div class="bt-zoom">'+pic(r)+'</div><div class="bt-zoom-info">'+esc(side(r).team)+'　'+esc(r.pos)+'<br>'+((hitter(r)?[BATLAB.map((n,i)=>n+' '+stat(r,i)).join(' ・ ')]:[]).concat(thrower(r)?[PITLAB.map((n,i)=>n+' '+stat(r,i+6)).join(' ・ ')]:[])).join('<br>')+'<br>'+skills(r).map(([n,e],i)=>'<b>'+n+' ×'+num(multiplier(r,i),2)+'</b>　'+e).join('<br>')+'</div>';
  }else if(panel==='tactic'){
   const i=t.hand[focusCard],useNow=usable(g,t,i);
   title='戦術 ・ '+tactics[i][0];
   popup='<div class="bt-enlarged">'+tactic(i,'dismiss',0,false,false,'',cost(t,i))+'</div>'+pad(tactics[i][2]+'<div class="bt-hint">'+advice(i)+'</div><p>消費コスト '+cost(t,i)+'　残り '+t.cost+'</p>'+button('choose',!useNow?'この場面では使用不可':choice.card===focusCard?'選択を解除':'この戦術を選択',focusCard,!useNow,true));
  }else if(panel==='scores'){
   title='スコア ・ 試合経過';
   popup=linescore()+
   (won?'':g.teams.map((x,k)=>'<p>'+sides[k]+' ・ '+name(x.players[x.arm])+' '+x.np+'球　体力 '+energy(x)+'%<br>継続効果　'+(x.effects.map(e=>e.u!=null?unique[e.u]:tactics[e.i][0]).join(' ／ ')||'なし')+'</p>').join(''))+
   g.log.map(({msg,actions})=>'<div class="bt-log">'+esc(msg)+actions.map((z,k)=>z.skill||z.i!=null?'<small>'+sides[k]+' ・ '+actionText(z)+'　残り '+z.left+'</small>':'').join('')+'</div>').join('');
  }else if(panel==='menu'){
   title='試合メニュー';popup=pad('<p>左右の打順をタップすると出場選手を確認できます。走者の「走」は走力、「盗」はシーズン盗塁数です。</p><p>手札はタップで選択、ドラッグで並べ替え。発動で選んだ戦術とスキルを使います。</p>'+button('finish','試合終了まで進む')+button('quit','試合を破棄'));
  }else{
   const subs=panel==='subs',x=subs?t:g.teams[+panel.at(-1)];
   title=subs?(attacking?'代打を送る':'リリーフを投入'):(x===t?'自分':'相手')+' ・ 出場選手';
   const ids=subs?(attacking?[9,10,11,12]:[...(spareDH(x.players)?[8]:[]),18,19,20,21,22,23,24,25,13,14,15,16,17]).filter(i=>x.players[i]&&!x.used.has(i)):[x.arm,...x.order];
   popup=(subs?'現在　'+name(attacking?b:p)+(attacking?'':' ・ '+t.np+'球 ・ 体力 '+energy(t)+'%'):'')+
    (ids.length?ids.map((k,j)=>{
     const r=x.players[k],h=subs?attacking:j>0,role=k===8&&!h?'DH兼抑え':positions()[k],st=Array.from({length:6},(_,i)=>stat(r,i+(h?0:6)));
     const position=h?(subs?slot:k):subs?(k===25||k===8?12:11):moundRole(x);
     return '<div class="bt-reserve"><button data-bt="inspect" data-val="'+inspectable.indexOf(r)+'">'+pic(r)+'</button>'+'<div><b>'+(subs?role:j?j+'番 '+POS[k]:'投手')+'　'+name(r)+'</b><small>'+rarity[r.grade]+' ・ 起用OVA '+evaluation(r,position).value+'　'+(h?'ミート '+st[0]+' 力 '+st[1]+' 走 '+st[2]:'球威 '+st[1]+' 制球 '+st[2]+' 体力 '+st[4])+'</small><small>'+(h?'守備 '+tier(r.duel.field[POS[subs?slot:k]]||0):roles.map((s,i)=>s+tier(r.duel.usage.fit[i])).join(' '))+'</small>'+skills(r).map(v=>v[0]).join(' ')+(subs?row(button(h?'sub':'switch',h?'代打':role,k,false,true),h||k===8?'':button('long','ロング '+evaluation(r,10).value,k)):'')+'</div></div>';
    }).join(''):'<p>交代できる選手がいません。</p>');
  }
  return (won?victory():live)+'<div class="bt-curtain"><div class="bt-popup"><div class="bt-flex"><b>'+title+'</b>'+button('dismiss','閉じる')+'</div>'+popup+'</div></div>';
 }
 const logo=document.querySelector('#titleMenu .titleWordmark')?.cloneNode(true);
 if(logo){
  logo.removeAttribute('class');
  logo.style.cssText='display:block;width:clamp(100px,30vw,122px);height:auto;letter-spacing:normal';
 }
 const root=document.createElement("section");root.className="bt-shell";box.replaceChildren(root);box.scrollTop=0;
 let running=false,timer,pace=1,panel='',reason='',phase=false,drag=null,blockClick=false;
 const motion=()=>!matchMedia('(prefers-reduced-motion:reduce)').matches;
 function stop(){clearTimeout(timer);running=false}
 function schedule(ms=1350){
  clearTimeout(timer);
  if(running&&!phase&&!panel&&g&&!g.done)timer=setTimeout(advanceLive,Math.max(ms/pace,root.querySelector('.bt-cut')?1100:0));
 }
 const rects=()=>new Map(Array.from(root.querySelectorAll('[data-move]'),n=>[n.dataset.move,n.getBoundingClientRect()]));
 function shiftCards(before,drawn=0,flip=false){
  if(!motion())return;
  root.querySelectorAll('[data-move]').forEach(n=>{
   const a=before.get(n.dataset.move),b=n.getBoundingClientRect();
   const dx=a?a.left-b.left:flip?95:-45,dy=a?a.top-b.top:36;
   const scale=a?a.width/b.width:.7;
   n.animate([{translate:dx+'px '+dy+'px',scale,opacity:a?1:.15},{translate:'0 0',scale:1,opacity:1}],{duration:440,easing:'cubic-bezier(.2,.85,.3,1)'});
  });
  if(flip)root.querySelector('.bt-ground')?.animate([{transform:'perspective(650px) rotateY(50deg)',opacity:.1},{transform:'none',opacity:1}],{duration:430});
  if(drawn)Array.from(root.querySelectorAll('.bt-cards .bt-tac')).slice(-drawn).forEach((el,j)=>el.animate([{transform:'translate(120px,-60px) rotateY(110deg)',opacity:0},{transform:'none',opacity:1}],{duration:380,delay:j*85,fill:'backwards'}));
 }
 function fail(err){stop();box.oncancel=previousCancel;rejectOpen(err)}
 let previousCancel,rejectOpen;
 function advanceLive(){
  if(!running||phase||!g||g.done||panel||!root.isConnected)return;
  try{
   phase=true;
   const liveButton=root.querySelector('[data-bt=go]');
   if(liveButton){liveButton.dataset.bt='pause';liveButton.textContent='Ⅱ 停止'}
   root.querySelector('.bt-cut')?.remove();
   const before=rects(),{a,b,risp}=context(g),[me,cpu]=g.teams,was=g.half,outs=g.out;
   const n=me.hand.length-(choice.card>=0?1:0)-(me.hand[choice.card]===35?2:0),prev=energy(me),arm=me.arm,run=a.score;
   const flashed=root.querySelectorAll('.bt-cards .selected,.bt-sigil.selected');
   if(motion())flashed.forEach(el=>el.animate([{transform:'translateY(-4px)'},{transform:'translateY(-110px) scale(1.5) rotate(-8deg)',opacity:0}],{duration:380,fill:'forwards'}));
   step(g,choice);choice={};
   const flip=was!==g.half,log=g.log[0],result=log.result;
   const activated=log.actions.some(z=>z.i!=null||z.skill);
   const duration=activated?Math.max(1450,1900/pace):0;
   if(activated){
    const lines=log.actions.map((z,k)=>{
     if(z.i==null&&!z.skill)return '';
     const art=z.i!=null?tactic(z.i,'none',0,false,false,'',z.spent):pic(z.skill);
     return '<div class="bt-use '+(k?'other':'mine')+'">'+art+'<div class="bt-callout"><small>'+(k?'相手':'自分')+'が発動　残りコスト '+z.left+'</small>'+actionText(z)+'</div></div>';
    }).join('');
    cutIn(lines,'actions',duration);
    root.querySelectorAll('.bt-budget').forEach((el,k)=>el.outerHTML=resources(g.teams[k],log.actions[k].left));
   }
   root.classList.add('resolving');
   const showResult=()=>{
   const banner=document.createElement('div');banner.className='bt-outcome '+(a.score>run?'scored':'');
   banner.innerHTML='<span>'+(was?'相手':'自分')+' ・ '+shortName(b)+'</span><b>'+esc(result)+'</b>'+
    (log.played.length?'<span>自分 ◆ '+log.played.join(' ・ ')+'</span>':'')+(log.rival.length?'<span>相手 ◆ '+log.rival.join(' ・ ')+'</span>':'')+
    (flip?'<span>CHANGE　攻守交代</span>':'');
   root.querySelector('.bt-ground').append(banner);
   root.querySelectorAll('.bt-team b').forEach((el,i)=>el.textContent=g.teams[i].score);
   };
   if(duration)setTimeout(showResult,duration);else showResult();
   if(g.done){const diff=me.score-cpu.score;state[diff>0?'wins':diff<0?'losses':'ties']++}
   timer=setTimeout(async()=>{
    try{
     root.classList.remove('resolving');
     if(!root.isConnected)return;
     if(g.done){running=false;busy=true;await save();busy=false;phase=false;render(true);return}
     phase=false;
     const next=context(g),low=energy(me);
     reason='';
     if(g.half&&me.arm===arm&&((prev>30&&low<=30)||(prev>10&&low<=10)||flip&&low<=30))reason='スタミナ低下 ・ 継投を検討';
     else if(g.half&&flip&&[7,9].includes(g.inning)&&Math.abs(me.score-cpu.score)<=3)reason='接戦 ・ 継投のタイミング';
     else if(next.risp&&(!risp||outs<2&&g.out===2||g.inning===9&&Math.abs(me.score-cpu.score)<=1))reason=g.half?'ピンチ ・ 得点圏':'チャンス ・ 得点圏';
     else if(flip&&g.inning===9&&!g.half&&Math.abs(me.score-cpu.score)<=2)reason='最終回 ・ 勝負どころ';
     if(reason)running=false;
     render(true);shiftCards(before,me.hand.length-n,flip);announce(flip);schedule(flip?1650:1150);
    }catch(err){fail(err)}
   },duration+Math.max(600,(flip||a.score>run||activated?1450:920)/pace));
  }catch(err){fail(err)}
 }
 // Pointer capture keeps a finger on its card even when the lineup scrolls.
 function swapPitchers(from,to){
  const a=state.keys;
  [a[from],a[to]]=[a[to],a[from]];
  if(arm===from)arm=to;else if(arm===to)arm=from;
 }
 function release(){
  if(!drag)return;
  drag.ghost?.remove();drag.el.classList.remove('lifting');drag.target?.classList.remove('landing');
  cancelAnimationFrame(drag.frame);drag=null;
 }
 function track(){
  const z=drag;if(!z?.ghost)return;
  const bounds=box.getBoundingClientRect();
  if(!g)box.scrollTop+=z.y<bounds.top+62?-10:z.y>bounds.bottom-62?10:0;
  z.ghost.style.transform='translate('+(z.x-z.w/2)+'px,'+(z.y-z.h/2)+'px) rotate(-4deg)';
  z.target?.classList.remove('landing');
  z.target=document.elementFromPoint(z.x,z.y)?.closest('[data-drop="'+z.kind+'"]');
  z.target?.classList.add('landing');z.frame=requestAnimationFrame(track);
 }
 root.onpointerdown=e=>{
  blockClick=false;
  const el=e.target.closest('[data-drag]');
  if(!el||e.button!==0||drag||phase||busy||panel)return;
  if(g)clearTimeout(timer);
  el.setPointerCapture(e.pointerId);
  drag={el,id:e.pointerId,kind:el.dataset.drag,x:e.clientX,y:e.clientY};
 };
 root.onpointermove=e=>{
  const z=drag;if(!z||e.pointerId!==z.id)return;
  if(!z.ghost){
   if(Math.hypot(e.clientX-z.x,e.clientY-z.y)<7)return;
   blockClick=true;
   const el=z.el.closest('[data-drop]'),r=el.getBoundingClientRect();
   z.w=r.width;z.h=r.height;z.ghost=el.cloneNode(true);z.ghost.classList.add('bt-ghost');
   z.ghost.style.width=r.width+'px';z.ghost.style.height=r.height+'px';
   root.append(z.ghost);z.el.classList.add('lifting');track();
  }
  z.x=e.clientX;z.y=e.clientY;
 };
 root.onpointercancel=()=>{if(drag){release();schedule()}};
 root.onpointerup=async e=>{
  const z=drag;if(!z||e.pointerId!==z.id)return;
  const from=+z.el.dataset.idx,to=+document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-drop="'+z.kind+'"]')?.dataset.idx;
  release();
  if(!z.ghost||!Number.isInteger(to)||to===from){schedule();return}
  const pitcher=z.kind==='rotation'||z.kind==='bullpen';
  const arr=pitcher?state.keys:z.kind==='order'?state.order:z.kind==='pack'?state.cards:g.teams[0].hand;
  if(pitcher)swapPitchers(from,to);
  else [arr[from],arr[to]]=[arr[to],arr[from]];
  if(g){if(choice.card===from)choice.card=to;else if(choice.card===to)choice.card=from}
  else{swap=-1;check()}
  try{busy=true;render();if(!g)await save();busy=false;schedule()}catch(err){fail(err)}
 };
 function render(reset=false){
  if(page==='match'&&!g&&!state.cpuPark)state.cpuPark=ac.draw(true);
  const body=page==='accessories'?locker.view(deck()):page==="profile"?profile(r,all,front,equipped().find(x=>x?.key===r.key)):page==="pick"?picker():page==="deck"?deckView():page==="links"?linkView():page==="tactics"?tacticsView():matchView();
  root.classList.toggle("bt-live",!!g);
  if(g){root.innerHTML=body;box.scrollTop=0;return}
  root.innerHTML='<header>'+(logo?.outerHTML||'<b>THE LEGACY</b>')+button(page==='accessories'?'acBack':page==='profile'&&previous?'return':'exit','‹ 戻る')+'</header>'+
    (page==='accessories'||page==='profile'||page==='pick'||g?'':row(...nav.map((n,i)=>button("page",n,pages[i],false,pages[i]===page))))+
    (message?'<p role="status" class="bt-msg">'+esc(message)+'</p>':'')+body;
  if(reset)box.scrollTop=0;
 }
 return new Promise((resolve,reject)=>{
  previousCancel=box.oncancel;rejectOpen=reject;
  function close(){stop();release();box.oncancel=previousCancel;resolve()}
  box.oncancel=e=>{e.preventDefault();if(!phase&&!busy&&(!g||g.done||confirm("進行中の対戦を破棄しますか？")))close()};
  root.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.target.id==='bt-title')root.querySelector('[data-bt=storeLineup]').click();if(e.key==='Enter'&&e.target.id==='bt-search')root.querySelector('[data-bt=find]').click()};
  root.onchange=e=>{
   e.stopPropagation();const k=e.target.dataset.sel,v=+e.target.value;
   if(['grade','sort','filterPos'].includes(k)){
    search=root.querySelector('#bt-search').value.trim();
    if(k==='grade')quality=v;
    if(k==='filterPos')filterPos=e.target.value;
    if(k==='sort'){sortKey=e.target.value;direction=['team','nat','pos','skill'].includes(sortKey)?1:-1}
    offset=0;render()
   }
   if(k==='lineup'&&!busy){preset=e.target.value;editing='';message='';render();return}
   if(k==='acPlayer'){locker.open(v);render(true);return}
   if(k==='starter')arm=v;
   if(k==='opponent')opponentId=v;
   
  };
  root.onclick=async e=>{
   e.stopPropagation();const el=e.target.closest("[data-bt]");if(!el||busy||el.disabled||blockClick)return;
   if(phase){if(['pause','go'].includes(el.dataset.bt)){running=false;el.textContent='停止中'}return}
   busy=true;message='';
   const action=el.dataset.bt,val=el.dataset.val,v=+val;
   let write=false,top=false,backPos=false;
   try{
    switch(action){
     case 'acInspect':
      if(page==='accessories'&&m.accessories?.[val])await viewer(null,root,ac.item(val));
      return;
     case 'gearSlot':
      acScroll=box.scrollTop;previous=page;locker.open(Math.floor(v/3));locker.change(v%3+1);
      page='accessories';top=true;break;
     case 'acOpen':acScroll=box.scrollTop;previous=page;locker.open(v);page='accessories';top=true;break;
     case 'acBack':page=previous;previous='';oldScroll=acScroll;backPos=true;break;
     case 'acType':locker.change(v);top=true;break;
     case 'acMore':locker.more(v);top=true;break;
     case 'acSet':if(!locker.set(val))return;check();write=top=true;message=val?'設定しました':'外しました';break;
     case 'exit':if(!g||g.done||confirm("進行中の対戦を破棄しますか？"))close();return;
     case 'page':editing='';swap=-1;page=val;top=true;break;
     case 'viewCard':await viewer(r,root);return;
     case 'profile':r=all[v];oldScroll=box.scrollTop;previous=page;page='profile';top=true;break;
     case 'return':page=previous;previous='';backPos=true;break;
     case 'direction':direction*=-1;offset=0;render();return;
     case 'pick':filterPos='';if(!['count','stock','specialStock'].includes(sortKey)){sortKey='fit';direction=-1}page='pick';slot=v;quality=-1;search='';offset=0;top=true;break;
     case 'cancel':page='deck';top=true;break;
     case 'remove':case 'add':
      if(action==='add'&&conflict(deck(),slot,results[v]))return;
      state.keys[slot]=action==='add'?results[v].key:null;page='deck';
      if(action==='add'&&deck()[8]?.dual&&deck().slice(13,18).includes(deck()[8])&&(slot===8||slot>=13&&slot<18&&state.keys[slot]===state.keys[8]))arm=state.keys.indexOf(state.keys[8],13);
      check();top=write=true;break;
     case 'find':search=root.querySelector('#bt-search').value.trim();offset=0;top=true;break;
     case 'prev':case 'next':offset+=action==='prev'?-20:20;top=true;break;
     case 'register':editing='name';draft='';break;
     case 'dismissLineup':editing='';draft='';break;
     case 'eraseLineup':if(preset.startsWith('u'))editing='delete';break;
     case 'storeLineup':{
      draft=root.querySelector('#bt-title').value.trim();
      if(!draft){message='オーダー名を入力してください。';break}
      if(saved.some(p=>p.title===draft)){editing='replace';break}
      saved.push(snapshot(draft));preset='';editing='';message=draft+' を保存しました';write=true;break;
     }
     case 'confirmLineup':{
      if(editing==='replace'){
       const index=saved.findIndex(p=>p.title===draft);
       if(index<0)return;
       saved[index]=snapshot(draft);preset='';message=draft+' を上書きしました';
      }else if(editing==='delete'&&preset.startsWith('u')){
       saved.splice(+preset.slice(1),1);preset='';message='保存したオーダーを削除しました';
      }else return;
      editing='';write=true;break;
     }
     case 'loadLineup':{
      const id=+preset.slice(1);
      if(preset.startsWith('u')){
       const p=saved[id];
       if(!p||p.keys.some(k=>k!=null&&!owned[k])||p.cards.some(k=>!state.unlocked.includes(k))){message='この編成に必要なカードがありません';break}
       for(const key of ['keys','order','cards','chosen'])state[key]=p[key].slice();
       state.gear=structuredClone(p.gear||{});state.stadium=p.stadium||null;arm=p.arm;check();message=p.title+' を呼び出しました';
      }else if(preset.startsWith('s')&&m.boxTeams?.includes(id)){
       const team=Array.from({length:26},(_,j)=>all.find(r=>r.series==='ORIGINAL'&&r.id===id*26+j&&r.grade===(Originals.star(r.id)?.grade??(r.ova>=60?1:0))));
       if(team.some(r=>!r)){message='選手が足りません';break}
       installStarter(m,team,id,true);state.cards=starter();arm=13;message=Originals.teams[id].team+' を呼び出しました';
      }else return;
      preset='';swap=-1;write=top=true;break;
     }
     case 'auto':case 'clear':{
      if(deck().some(Boolean)&&!confirm('現在の選手編成と連携を変更しますか？'))return;
      const a=action==='auto'?autoDeck(all):Array(26).fill(null);
      state.keys=a.map(x=>x?.key??null);state.order=optimalOrder(a);
      state.chosen=eligible(equipped(),state.order,[7,9,11,26,0,1,2,3,4,5,...combos.map((_,i)=>i)]);
      write=true;message=a.includes(null)?'空き枠があります。野手13人と投手13人が必要です。':'編成を保存しました';break;
     }
     case 'pitchUp':if(v===13||v===18)return;swapPitchers(v,v-1);check();write=true;break;
     case 'up':{if(!v)return;const a=state.order;[a[v-1],a[v]]=[a[v],a[v-1]];check();write=true;break}
     case 'combo':state.chosen=eligible(equipped(),state.order,state.chosen.includes(v)?state.chosen.filter(k=>k!==v):[...state.chosen,v]);write=true;break;
     case 'slot':swap=swap===v?-1:v;break;
     case 'deleteSlot':state.cards.splice(swap,1);swap=-1;write=true;break;
     case 'basic':case 'empty':swap=-1;state.cards=action==='basic'?starter():[];write=true;break;
     case 'minus':swap=-1;state.cards.splice(state.cards.indexOf(v),1);write=true;break;
     case 'plus':if(state.cards.filter(i=>i===v).length<2&&state.unlocked.includes(v)){
       if(swap>=0){state.cards[swap]=v;swap=-1;top=true}
       else if(state.cards.length<20)state.cards.push(v);
       write=true;
      }break;
     case 'train':{
      const plan=train(all,r,v);if(!plan)return;
      const change=nextGain(r,v);
      if(!confirm(change+'\n'+label(r)+' の'+(v?'特殊能力':'選手能力')+'を覚醒しますか？\n消費する素材　'+plan.spend.map(([x,n])=>rarity[x.grade]+' ×'+n).join('、')+'\n消費したカードは戻せません。'))return;
      for(const [x,n] of plan.spend)x.count-=n;
      m.ledger.push({id:crypto.randomUUID(),label:label(r)+(v?' 特殊能力':' 選手能力')+'覚醒 ×'+plan.need,amount:0,date:Date.now()});
      r.duel[plan.key]++;m.consumed=(m.consumed||0)+plan.need;write=true;message='覚醒　'+change;break;
     }
     case 'start':{
      if(!ready())return;
      const team=deck(),pool=all.filter(x=>!team.some(y=>same(x,y))&&Math.random()<.82);
      let cpu=autoDeck(pool);

      const others=Originals.teams.filter(t=>!team.some(r=>r.series==='ORIGINAL'&&side(r).id===t.id));
      const candidates=others.length?others:Originals.teams;
      const rival=opponentId>=0?opponentId:cpu.includes(null)?candidates[Math.floor(Math.random()*candidates.length)].id:-1;
      const opp=rival>=0?await opponent(rival):cpu;
      const lineup=equipped();inspectable=lineup.concat(opp);
      g=start(lineup,state.order,state.chosen,state.cards,opp,arm,Date.now(),venue());state.cpuPark=null;choice={};panel='';reason='';running=true;render(true);shiftCards(new Map(),5);announce(true);schedule(2300);return;
     }
     case 'inspect':case 'hand':
      stop();backPanel=panel;focusCard=action==='inspect'?inspectable[v]:v;panel=action==='inspect'?'inspect':'tactic';break;
     case 'choose':panel='';if(!usable(g,g.teams[0],g.teams[0].hand[v])){schedule();return}stop();choice.card=choice.card===v?-1:v;choice.aim=0;break;
     case 'skill':stop();choice.skill=choice.skill===g.teams[0].players[v]?null:g.teams[0].players[v];break;
     case 'aim':choice.aim=v;break;
     case 'steal':case 'bunt':stop();choice[action]=!choice[action];break;
     case 'panel':stop();panel=val;break;
     case 'dismiss':panel=panel==='inspect'?backPanel:'';backPanel='';break;
     case 'pace':pace=pace===1?2:pace===2?3:1;schedule();break;
     case 'pause':stop();break;
     case 'go':running=true;reason='';advanceLive();return;
     case 'sub':case 'switch':case 'long':{
      const before=rects(),t=g.teams[0];
      if(action==='sub'){replace(t,context(g).slot,v);t.ph=t.players[context(g).slot]}
      else{changeArm(t,v);if(action==='long')t.armRole=1}
      choice={};panel='';reason=action==='sub'?'代打を起用':'投手交代';render(true);shiftCards(before);return;
     }
     case 'quit':if(!confirm("対戦を破棄しますか？"))return;
     case 'end':stop();g=null;choice={};panel='';top=true;break;
     case 'finish':{
      if(!confirm("残りを自動で進めますか？"))return;
      stop();play(g,choice,2);choice={};panel='';top=true;
      const n=g.teams[0].score-g.teams[1].score;state[n>0?'wins':n<0?'losses':'ties']++;write=true;
      break;
     }
    }
    if(write){ac.trim(state);await save()}
    render(top);if(editing==='name')root.querySelector('#bt-title')?.focus();if(backPos)box.scrollTop=oldScroll;
   }catch(err){fail(err)}
   finally{busy=false}
  };
  render(true);
 });
}
function spent(r){
 const d=r.duel;
 if(!d)return 0;
 if(d.pitches!=null&&(!Array.isArray(d.pitches)||!d.pitches.every(q=>PITCH_BY_NAME.has(q?.name)&&Number.isFinite(q.offset))))return NaN;
 if((r.grade===4&&(!Number.isInteger(d.team)||d.team<0||d.team>3))||!Array.isArray(d.titles)||typeof d.hand!=="string"||!Array.isArray(d.usage?.counts)||!d.usage.counts.every(Number.isSafeInteger))return NaN;
 const valid=k=>Number.isInteger(k?.i)&&k.i>=0&&k.i<30&&Number.isInteger(k.stars)&&k.stars>=1&&k.stars<=5;
 if(!Number.isInteger(d.level)||!Number.isInteger(d.master)||!Array.isArray(d.skills)||d.skills.length!==Math.min(r.grade,2)||
 !d.skills.every(valid)||(r.grade>=3?!valid(d.unique):!!d.unique)||!d.field||![d.bat,d.pit,d.usage?.counts,d.usage?.fit].every(a=>Array.isArray(a)&&Array.from(a).every(v=>v==null||Number.isFinite(v))))return NaN;
 return awaken[d.level]+master[d.master];
}
return {pitchSheets,defenseType,defenseOrder,cardOVA,cardOVALabel,installStarter,spent,hydrate,summary,open,autoDeck,optimalOrder,eligible,links,unlock,start,step,play,starter,skills,available,usable};
})();
