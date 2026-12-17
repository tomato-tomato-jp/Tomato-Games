// Run from diamond-legacy. Output goes to stdout, annual progress to stderr.
// node tools/legacy-balance.cjs index.html domestic 13 20
// node tools/legacy-balance.cjs index.html asia 13 20  (JP/KR/TW only)
// node tools/legacy-balance.cjs index.html international 13 30
const fs=require('node:fs');
const [file='index.html',mode='domestic',seed='13',count=mode==='international'?'30':'20']=process.argv.slice(2);
if(!['domestic','asia','international'].includes(mode)||!Number.isInteger(+count)||+count<1)throw Error('invalid mode or count');
const source=fs.readFileSync(file,'utf8').split('<script>').at(-1).split('</script>')[0];
const test=mode!=='international'?domestic:international;
new Function('seed','count','asiaOnly',source+'\n('+test.toString()+')(makeWorld({seed,hand:"右投右打",age:18,preset:1,type:1,pos:"DH",startLeague:asiaOnly?0:2,name:"Test"}),count)')(+seed,+count,mode==='asia');

// Domestic engine only. Omit user decisions, winter, international and postseason windows.
function domestic(w,years){
 if(asiaOnly)for(const t of w.teams)if(![0,1,3,4].includes(t.league))t.archived=true;
 const sum=a=>a.reduce((x,y)=>x+y,0),mean=a=>sum(a)/a.length;
 function dist(a){
  a.sort((a,b)=>a-b);
  return [mean(a),...[.1,.5,.9].map(x=>a[Math.floor(a.length*x)])];
 }
 let first=w.players.length;
 for(let i=0;i<years;i++){
  let emergencies={},fat={},em={},full={};
  const oldEmergency=dlEmergencyPitcher,old=lineup;
  dlEmergencyPitcher=function(w,t,ps,lv){
   if(!lv&&!w.transientTournament)emergencies[t.league]=(emergencies[t.league]||0)+1;
   return oldEmergency(w,t,ps,lv);
  };
  lineup=function(...args){
   let s=old(...args),[env,t,lv]=args;
   if(!lv&&!env.transientTournament){
    let l=t.league;
    (fat[l]??=[]).push(s.starter.fat);
    em[l]=(em[l]||0)+Number(s.starter.role!=='P'&&!s.starter.dual);
    let size=t.roster.filter(id=>{let p=w.players[id];return !p.level&&!p.free&&!p.retired&&p.role==='P'}).length;
    (full[l]??=[]).push(+(size>=14));
   }
   return s;
  };
  while(!w.finished){
   w.decisions=[];dlLife(w).queue=[];
   let d=w.gameDays;dlDrain(dlGameStepGen(w));
   if(d!==w.gameDays&&w.gameDays%35===0&&!w.finished)npcTradeWindow(w);
   if(typeof allStarSelection==='function'&&w.gameDays>=worldRounds(w)/2&&!w.finished)allStarSelection(w);
  }
  lineup=old;dlEmergencyPitcher=oldEmergency;
  for(let l of leagueIds(w)){
   let ts=clubs(w).filter(t=>t.league===l),ps=active(w).filter(p=>w.teams[p.team].league===l);
   let top=ps.filter(p=>!p.level),P=top.filter(p=>p.role==='P'),B=top.filter(p=>p.role==='B'),s=stat();
   for(let p of ps)for(let k of statKeys)s[k]+=p.stats[0][k];
   let r=k=>sum(ts.map(t=>t.record[0][k])),n=r('w')+r('l')+r('t');
   if(n!==ts.length*leagueGames(w,l)||r('rf')!==r('ra'))throw Error('schedule or run mismatch '+w.year+' '+l);
   console.log(JSON.stringify({
    seed:w.seed,y:w.year,l,code:leagueInfo(l).code,n,rf:r('rf')/n,ra:r('ra')/n,
    avg:avg(s),ops:ops(s),era:era(s),hr:s.hr/s.pa,k:s.k/s.pa,bb:(s.bb+s.hbp)/s.pa,e:s.err/s.pa,
    ova:mean(top.map(p=>ovr(p))),P:dist(P.map(p=>ovr(p))),B:dist(B.map(p=>ovr(p))),D:dist(B.map(p=>p.bat[3])),
    new:dist(ps.filter(p=>p.id>=first).map(p=>ovr(p))),pg:dist(P.map(p=>p.stats[0].pg)),ip:dist(P.map(p=>p.stats[0].outs/3)),
    fat:mean(fat[l]),full:mean(full[l]),nonP:em[l]/fat[l].length,emergencySP:(emergencies[l]||0)/(2*n),
    emergency:sum(ps.map(p=>p.emergencyReliefYear===w.year?p.emergencyReliefCount:0))/n,
    batPitch:sum(ps.filter(p=>p.role==='B'&&!p.dual).map(p=>p.stats[0].pg))/n
   }));
  }
  console.error(Date.now(),w.year);
  if(i===years-1)break;
  first=w.players.length;w.market={phase:'signed'};dlLife(w).queue=[];
  if(!dlwNextSeasonBase(w))throw Error('year');
 }
}
function international(w,repeats){
 const simulate=simGame, pick=lineup;
 let sides=[],type;
 lineup=function(...args){let s=pick(...args);if(args[4])sides.push(s.line.reduce((n,p)=>n+rawScore(p,'B'),0)/18+rawScore(s.starter,'P')/2);return s}
 simGame=function(...args){
  sides=[];let g=simulate(...args);if(sides.length!==2)throw Error('lineups');let d=sides[0]-sides[1];
  for(let j=0;j<2;j++){let r=j?g.hs:g.as;if(r!==g.box[j].reduce((a,b)=>a+b,0)||r!==g.box[2+j][0].reduce((a,b)=>a+b[4+BOX_B.indexOf('r')],0)||r!==g.box[3-j][1].reduce((a,b)=>a+b[1+BOX_P.indexOf('pr')],0))throw Error('box')}
  console.log([type,world.seed,Math.abs(d).toFixed(3),Math.sign(d)*(g.as-g.hs),g.as,g.hs].join(','));return g;
 }
 for(type of [WBC_NAME,'オリンピック','クラブ世界大会','国際親善試合']){
  for(let i=1;i<=repeats;i++){
  world={...w,seed:i*313,rng:i*313,gameDays:82,day:97,logs:[],decisions:[],intl:null,players:w.players.map(p=>({...p,stats:[stat(),stat()]})),teams:w.teams.map(t=>({...t,record:[record(),record()]}))};
  intlResult(world,type)
  }
 }
}
