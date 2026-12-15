#!/usr/bin/env node
'use strict';
// Node 18+; no dependencies. Usage: node diamond-legacy/tools/benchmark.cjs --count 1 --years 1
// The real engine is extracted from the checked-out index.html. No browser or save writes.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {Worker,isMainThread,parentPort,workerData}=require('node:worker_threads');

// This function is evaluated in the same lexical scope as the unmodified game engine.
// Player decisions use a separate deterministic RNG, never consuming the engine RNG.
function benchmarkCareer(options, index, report) {
  const seed=(options.seed+index)>>>0;
  let rng=(seed^0x9e3779b9)>>>0;
  const random=()=>{rng=(rng+0x6d2b79f5)>>>0;let t=rng;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
  const preset=options.preset??(index%PRESETS.length);
  const type=options.type??[2,7,14][Math.floor(index/PRESETS.length)%3];
  const nation=options.nation??'JP';
  const startLeague=options.league??({JP:-1,US:2,KR:3,TW:4,MX:5,AU:6,DO:7,VE:8,CU:9}[nation]??-1);
  const config={seed,name:'Benchmark '+index,nationality:nation,startLeague,age:options.age??18,preset,type,growth:options.growth??'ランダム',pos:type>=7&&type<14?'投手':type===14?'DH':'遊撃手',hand:'右投右打'};
  const w=makeWorld(config), p=w.players[w.user], firstYear=w.year,initialPlayers=w.players.length;
  const life=dlLife(w);dlLifePreset(w,true);life.match='off';
  let injuryEvents=0,reinjuries=0,tradeEvents=0,postingRequests=0,postingSuccess=0,faDeclarations=0,decisions=0,firstMajorAge=null,firstTopAge=null,days=0,termination='year_limit',peakOVR=ovr(p);
  const seasons=[],leagueSet=new Set(),teamSet=new Set([p.team]),totals=stat(),farmTotals=stat();
  const policy=options.policy;
  const pickEvent=e=>{
    if(policy==='random')return Math.floor(random()*e.choices.length);
    if(e.cat==='medical')return Math.max(0,e.choices.findIndex(c=>c.treatment==='rehab'));
    if(policy==='stay')return Math.max(0,Math.min(e.choices.length-1,e.auto??0));
    if(e.cat==='social')return 0;
    if(e.cat==='manager')return Math.max(0,e.choices.findIndex(c=>(c.effects?.trust||0)>0));
    return 0;
  };
  const drain=()=>{
    while(life.queue.length){
      const e=life.queue[0];
      if(e.cat==='medical'){if(e.title.includes('再発'))reinjuries++;else injuryEvents++;}
      if(e.meta?.mandatory&&e.title.includes('トレード'))tradeEvents++;
      if(!dlLifeChoose(w,pickEvent(e)))throw Error('career event not resolved: '+e.title);
      decisions++;delete life.lastChoice;
    }
    if(w.intl?.pending)w.intl.pending=null; // already simulated; only skip reveal UI
    if(w.postPending){publishPostseason(w,w.postseason[w.postPending.index]);w.postPending=null;}
    autoDecisions(w);
  };
  const attemptOffers=(list,preferMajor)=>{
    let ordered=list.slice().sort((a,b)=>preferMajor?((w.teams[b.team].league===2)-(w.teams[a.team].league===2)||b.salary-a.salary):b.salary-a.salary);
    if(policy==='random')ordered=ordered.map(o=>({o,r:random()})).sort((a,b)=>a.r-b.r).map(q=>q.o);
    for(const o of ordered)if(signUser(w,o.team,o.salary,o.years,'FA・自由契約移籍')){teamSet.add(p.team);return true;}
    return false;
  };
  const addStats=(dest,src)=>{for(const k of Object.keys(dest))dest[k]+=src[k]||0;};
  const played=s=>!!(s&&(s.pa||s.pg||s.outs));
  while(seasons.length<options.years){
    let injuryStart=injuryEvents,reinjuryStart=reinjuries,tradeStart=tradeEvents,decisionStart=decisions,startTeam=p.team,startSalary=p.contract.salary,startAge=p.age;
    while(!w.finished){
      drain();
      if(options.days&&days>=options.days){termination='day_limit';break;}
      const beforeGameDays=w.gameDays;
      if(!step(w))throw Error('no progress at '+w.year+'/'+w.day);
      if(w.gameDays!==beforeGameDays){const q=w.daily.at(-1)?.personal;if(q?.level===0&&played(q.stats)){const l=w.teams[q.team].league;leagueSet.add(leagueGroup(l));if(firstTopAge===null)firstTopAge=p.age;if(l===2&&firstMajorAge===null)firstMajorAge=p.age;}}
      days++;peakOVR=Math.max(peakOVR,ovr(p));teamSet.add(p.team);
      // Match logs are presentation-only. Discard full box-score archive to bound memory;
      // keep all annual player histories, daily results, personal results and tournament records.
      w.gameArchive.length=0;
      if(options.progressDays&&days%options.progressDays===0)report?.({kind:'progress',index,year:w.year,day:w.day,days});
    }
    drain();
    if(!w.finished)break;
    const main=p.stats[0],farm=p.stats[1];
    for(const g of w.daily||[]){
      const q=g.personal;
      if(q?.level===0&&played(q.stats)){
        const l=w.teams[q.team].league;
        leagueSet.add(leagueGroup(l));
        if(firstTopAge===null)firstTopAge=p.age;
        if(l===2&&firstMajorAge===null)firstMajorAge=p.age;
      }
    }
    addStats(totals,main);addStats(farmTotals,farm);
    const season={index,seed,year:w.year,age:startAge,preset:p.preset,type:p.type,nation,teamStart:startTeam,teamEnd:p.team,leagueStart:w.teams[startTeam].league,leagueEnd:w.teams[p.team].league,levelEnd:p.level,salaryYen:Math.round((startSalary+(p.seasonBonus||0))*1e6),ovr:ovr(p),batOVR:overall(p,'B'),pitOVR:overall(p,'P'),injuries:injuryEvents-injuryStart,reinjuries:reinjuries-reinjuryStart,trades:tradeEvents-tradeStart,eventChoices:decisions-decisionStart,war:approxWAR(main),avg:main.ab?avg(main):null,ops:main.pa?ops(main):null,era:main.outs?era(main):null,main:{...main},farm:{...farm}};
    seasons.push(season);report?.({kind:'season',...season});
    if(p.age>=options.maxAge){retireUser(w);termination='age_cap';break;}
    // User retirement is a choice in the game. Use existing NPC retirement probability
    // as an explicit benchmark policy, not a claim about automatic user retirement.
    const outlook=dlCareerOutlook(w,p);
    p.npcStalled=outlook.stalled?(p.npcStalled||0)+1:0;
    if(options.retire==='npc'&&random()<dlRetirementChance(p,outlook)){retireUser(w);termination='retirement_policy';break;}
    if(seasons.length>=options.years){termination='year_limit';break;}
    if(policy!=='stay'&&w.teams[p.team].league!==2&&['renew','signed'].includes(w.market?.phase)&&!dlPostingEligibility(w,p)&&(policy!=='random'||random()<0.5)){
      postingRequests++;
      if(dlRequestPosting(w)){
        if(attemptOffers(w.market.offers||[],policy==='ambitious'))postingSuccess++;
        else dlCancelPosting(w);
      }
    }
    if(w.market?.phase==='renew'&&p.service>=6&&policy!=='stay'&&(policy==='ambitious'?w.teams[p.team].league!==2:random()<0.5)){
      if(declareFA(w))faDeclarations++;
    }
    if(w.market?.phase==='offers'){
      initMarket(w);
      if(!attemptOffers(w.market.offers||[],policy==='ambitious')){
        if(w.market.released){
          // Try a reverse offer to the former club, matching the market UI.
          if(contactClub(w,p.team))attemptOffers(w.market.offers||[],false);
          if(w.market.phase!=='signed'){retireUser(w);termination='no_contract';break;}
        }else{
          const floor=Math.max(1,Math.round(4*leagueInfo(w.teams[p.team].league).economy),salaryProtection(p,w).floor,Math.round(w.market.base*.8));
          if(!signUser(w,p.team,floor,1,'再契約'))throw Error('return contract rejected');
        }
      }
    }
    if(w.market?.phase==='renew'&&!acceptNegotiation(w))throw Error('renewal rejected');
    if(w.market?.phase!=='signed'||!nextSeason(w))throw Error('next season blocked');
    teamSet.add(p.team);
  }
  const annualAwards=w.awards.filter(a=>a.id===p.id&&a.lv===0&&a.label.includes('年間')&&a.year>=firstYear);
  return {index,seed,config,preset:p.preset,type:p.type,role:p.role,dual:!!p.dual,nation,policy,termination,retired:!!p.retired,retirementAge:p.retired?p.age:null,lastAge:p.age,years:seasons.length,days,teams:w.teams.length,initialPlayers,firstTopAge,firstMajorAge,majorReached:firstMajorAge!==null,teamsPlayed:[...teamSet],leaguesPlayed:[...leagueSet],peakOVR,peakSalaryYen:Math.max(0,...seasons.map(s=>s.salaryYen)),totalSalaryYen:seasons.reduce((a,s)=>a+s.salaryYen,0),careerWAR:seasons.reduce((a,s)=>a+(Number.isFinite(s.war)?s.war:0),0),injuryEvents,reinjuries,tradeEvents,postingRequests,postingSuccess,faDeclarations,eventChoices:decisions,annualAwards:annualAwards.length,mvp:annualAwards.filter(a=>a.name==='年間MVP').length,totals,farmTotals,seasons,partialSeason:termination==='day_limit'?{year:w.year,day:w.day,gameDays:w.gameDays,age:p.age,team:p.team,level:p.level,ovr:ovr(p),main:{...p.stats[0]},farm:{...p.stats[1]}}:null};
}

function engine(html) {
 const start=html.indexOf('<script>'),end=html.lastIndexOf('</script>');
 if(start<0||end<=start)throw Error('game engine script not found');
 return new Function(html.slice(start+8,end)+'\nreturn ('+benchmarkCareer.toString()+');')();
}
function parse(){
 const argv=process.argv.slice(2),o={count:1,seed:20261215,offset:0,years:31,maxAge:48,policy:'ambitious',retire:'npc',workers:1,days:0,progressDays:0,out:'benchmark-results'};
 const aliases={'max-age':'maxAge','progress-days':'progressDays'};
 for(let i=0;i<argv.length;i+=2){const k=aliases[argv[i].slice(2)]||argv[i].slice(2),v=argv[i+1];if(!argv[i].startsWith('--')||v==null)throw Error('expected --option value');if(!['count','seed','offset','years','maxAge','policy','retire','workers','days','progressDays','out','preset','type','nation','league','age','growth'].includes(k))throw Error('unknown option '+k);o[k]=['policy','retire','out','nation','growth'].includes(k)?v:Number(v);}
 for(const k of ['count','seed','offset','years','maxAge','workers','days','progressDays'])if(!Number.isInteger(o[k])||o[k]<0)throw Error('invalid '+k);
 if(!o.count||!o.years||!o.workers||o.maxAge<18||!['ambitious','stay','random'].includes(o.policy)||!['npc','fixed'].includes(o.retire))throw Error('invalid options');
 if(o.preset!=null&&(!Number.isInteger(o.preset)||o.preset<0||o.preset>14)||o.type!=null&&(!Number.isInteger(o.type)||o.type<0||o.type>15)||o.age!=null&&![18,22,24].includes(o.age)||o.league!=null&&(!Number.isInteger(o.league)||o.league< -1))throw Error('invalid player options');
 return o;
}
const htmlPath=path.join(__dirname,'..','index.html');
function flatCareer(r){const {seasons,config,totals,farmTotals,partialSeason,...q}=r;return {...q,...Object.fromEntries(Object.entries(totals).map(([k,v])=>['main_'+k,v])),...Object.fromEntries(Object.entries(farmTotals).map(([k,v])=>['farm_'+k,v]))};}
function flatSeason(r){const {main,farm,kind,...q}=r;return {...q,...Object.fromEntries(Object.entries(main).map(([k,v])=>['main_'+k,v])),...Object.fromEntries(Object.entries(farm).map(([k,v])=>['farm_'+k,v]))};}
function csvCell(v){return '"'+String(v==null?'':typeof v==='object'?JSON.stringify(v):v).replace(/"/g,'""')+'"';}
function appendCSV(file,row){const keys=Object.keys(row);if(!fs.existsSync(file))fs.writeFileSync(file,keys.map(csvCell).join(',')+'\n');fs.appendFileSync(file,keys.map(k=>csvCell(row[k])).join(',')+'\n');}
function main(){
 const o=parse(),html=fs.readFileSync(htmlPath,'utf8'),version=html.match(/data-app-version="([^"]+)"/)?.[1],digest=crypto.createHash('sha256').update(html).digest('hex');
 const dir=path.resolve(o.out);fs.mkdirSync(dir,{recursive:true});
 for(const f of ['manifest.json','careers.csv','seasons.csv','careers.jsonl','errors.jsonl','summary.json'])if(fs.existsSync(path.join(dir,f)))throw Error('output already exists; use another --out directory');
 fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({version,engineSha256:digest,options:o,notes:['Full world and actual game engine. Only detailed regular-season box archive is discarded.','No simulated save writes.','Retirement is a benchmark policy; age/year/day limits are not natural retirement.','WAR is the game approximation. MLB means MBL top-tier appearance.','Preset/type defaults cycle; not population-weighted.','Partial season statistics are retained in JSONL, not included in completed-season totals.']},null,2));
 let next=0,completed=0,failed=0,active=0,retired=0,major=0,retireAges=[],careerYears=[],wars=[];
 const median=a=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),i=Math.floor(b.length/2);return b.length%2?b[i]:(b[i-1]+b[i])/2;};
 function summary(){fs.writeFileSync(path.join(dir,'summary.json'),JSON.stringify({planned:o.count,completed,failed,retired,censored:completed-retired,majorReached:major,majorReachedShare:completed?major/completed:null,medianRetirementAge:median(retireAges),medianObservedYears:median(careerYears),medianObservedCareerWAR:median(wars)},null,2));}
 function launch(){if(next>=o.count)return;const index=o.offset+next++;active++;const worker=new Worker(__filename,{workerData:{options:o,index}});
 let settled=false;
 const finish=(error,r)=>{if(settled)return;settled=true;active--;if(error){failed++;fs.appendFileSync(path.join(dir,'errors.jsonl'),JSON.stringify({index,error:String(error)})+'\n');console.error('ERROR',index,error);}else{completed++;retired+=Number(r.retired);major+=Number(r.majorReached);if(r.retired)retireAges.push(r.retirementAge);careerYears.push(r.years);wars.push(r.careerWAR);appendCSV(path.join(dir,'careers.csv'),flatCareer(r));for(const s of r.seasons)appendCSV(path.join(dir,'seasons.csv'),flatSeason(s));fs.appendFileSync(path.join(dir,'careers.jsonl'),JSON.stringify(r)+'\n');console.log('DONE',index,r.termination,r.years,'seasons, major:',r.majorReached);}summary();launch();if(!active&&next>=o.count){console.log('Results:',dir);process.exitCode=failed?1:0;}};
 worker.on('message',m=>{if(m.kind==='result')finish(null,m.result);else if(m.kind==='error')finish(m.error);else if(m.kind==='season')console.log('SEASON',index,m.year,m.age,m.ovr,m.main.hr,m.main.w);else console.log('PROGRESS',index,m.year,m.day);});
 worker.on('error',e=>finish(e));worker.on('exit',code=>{if(!settled)finish('worker exited '+code);});
 }
 for(let i=0;i<Math.min(o.workers,o.count);i++)launch();
}
if(isMainThread){try{main();}catch(e){console.error(e.message);process.exitCode=1;}}else{try{const html=fs.readFileSync(htmlPath,'utf8'),run=engine(html),result=run(workerData.options,workerData.index,q=>parentPort.postMessage(q));parentPort.postMessage({kind:'result',result});}catch(e){parentPort.postMessage({kind:'error',error:e.stack||String(e)});}}
