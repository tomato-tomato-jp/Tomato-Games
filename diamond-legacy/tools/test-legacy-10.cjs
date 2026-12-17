const fs=require('node:fs');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const src=html.split('<script>').at(-1).split('</script>')[0];
new Function('require',src+'\n('+verify.toString()+')()')(require);

function verify(){
const assert=require('node:assert/strict');
world=makeWorld({seed:73,hand:'右投右打',age:22,preset:1,type:1,pos:'DH',startLeague:0,name:'Test'});
const w=world,p=w.players[w.user];p.level=0;
const club=l=>clubs(w).find(t=>t.league===l);
const environment=(league,lv=0,env=w)=>dlLeagueEnvironment(env,club(league),lv);
const us=environment(2);
assert.equal(us.hr,.27);
assert.equal(us.us,true);
assert.equal(environment(0),environment(1));
assert.notEqual(environment(0),environment(3));
assert.notEqual(environment(3),environment(4));
assert.equal(environment(5),null);
for(const league of [0,1,2,3,4]){
 assert.equal(environment(league,1),null);
 assert.ok(environment(league,0,{...w,transientTournament:true,domesticPostseason:true,psMode:true}));
 for(const flags of [{transientTournament:true},{nationalTournament:true},{internationalTournament:true},{transientTournament:true,domesticPostseason:true,exhibition:true}]){
  assert.equal(environment(league,0,{...w,...flags}),null);
 }
}
for(const league of [0,1,3,4]){
 const env=environment(league);
 assert.ok(env.hr<0&&!env.us);
 const pitchers=club(league).roster.map(id=>w.players[id]).filter(p=>p.role==='P'&&!p.level);
 const testWorld={teams:[club(league)],players:w.players.slice(),year:2027,day:0};
 const before=environment(league,0,testWorld);
 for(const q of pitchers)testWorld.players[q.id]={...q,pit:q.pit.map(x=>x-10)};
 testWorld.day++;
 const after=environment(league,0,testWorld);
 assert.ok(after.hit<before.hit&&after.k>before.k&&after.bb<before.bb);
}
assert.equal(environment(2),us);
// Below the Taiwan batting floor, a larger pitching advantage should
// partially restore contact without changing individual player ratings.
function taiwanAt(rating){
 const t=club(4),players=w.players.slice();
 for(const id of t.roster){
  const q=players[id];
  if(q.role==='B')players[id]={...q,bat:q.bat.map(()=>rating)};
 }
 return environment(4,0,{teams:[t],players,day:0,year:2027});
}
const floor=taiwanAt(45),weaker=taiwanAt(40);
assert.deepEqual(floor,taiwanAt(55));
assert.ok(weaker.hit>floor.hit&&weaker.k<floor.k&&weaker.hr>floor.hr);
assert.deepEqual(taiwanAt(30),taiwanAt(20));
const homeStart={team:2,away:1,home:2,as:7,hs:1,stats:{gs:1}};
const log=[homeStart,{...homeStart,team:1},{...homeStart,stats:{pg:1}},{...homeStart,hs:undefined}];
assert.match(dlStartSupport(log),/先発 2試合.*平均得点 4.00点.*2点以下 1試合/);
assert.equal(dlStartSupport([{}]),'');
assert.equal(w.starGames,undefined);
w.day=97;w.gameDays=84;w.allStarYear=w.year;
dlDrain(dlStarDay(w,false));assert.equal(w.starGames,undefined);
delete w.allStarYear;
Object.assign(p.stats[0],{ab:240,pa:257,h:98,hr:18,rbi:72});
const old=JSON.stringify(p.stats);
const gen=dlStarDay(w,true),pre=gen.next();
assert.equal(pre.value.kind,'pregame');
let ids=pre.value.snapshot.teams.flatMap(t=>[t.starter,...t.line,...t.bench,...t.pitchers,...t.others].map(p=>p.id));
assert.equal(new Set(ids).size,ids.length);assert.ok(ids.every(id=>w.players[id]));
assert.equal(gen.next().value.kind,'starResult');dlDrain(gen);
assert.equal(w.starGames.length,25);
assert.equal(JSON.stringify(p.stats),old);assert.equal(w.day,97);
let selected=0;
for(let e of w.starGames){
 assert.equal(new Set(e.members.map(m=>m[0])).size,e.members.length);
 selected+=e.members.length;
 assert.ok(dlStarLine(e,e.mvp).played);
 for(let j of [0,1]){
  const [b,p]=e.box[j+2],n=j?e.bs:e.as;
  assert.equal(e.box[j].reduce((a,x)=>a+x,0),n);
  assert.equal(b.reduce((a,r)=>a+r[4+BOX_B.indexOf('r')],0),n);
  assert.equal(b.filter(x=>x[3]).length,9);
  assert.equal(new Set(b.filter(x=>x[3]).map(x=>x[2])).size,9);
  assert.ok(p.length>1);
 }
}
dlDrain(dlStarDay(w,false));assert.equal(w.starGames.length,25);assert.equal(w.awards.filter(a=>a.name==='オールスター選出').length,selected);
assert.equal(dlPreIdentity(undefined),null);
console.log('all-star',selected);
let before=w.teams.map(t=>t.roster.length);
console.time('market');let moves=npcTradeWindow(w,true);console.timeEnd('market');assert.ok(moves>0);
assert.deepEqual(w.teams.map(t=>t.roster.length),before);
assert.equal(w.transactions.filter(t=>t.text.includes('トレード｜')).length,moves);
console.log('market',moves);
let a=w.teams[p.team],b=w.teams.find(t=>t.league===a.league&&t!==a);p.contract.noTrade=true;assert.equal(trade(w,p,b.id,true),false);delete p.contract.noTrade;
w.finished=true;w.market={phase:'renew',round:0};p.serviceDays=449;assert.equal(dlRequestPosting(w),false);p.serviceDays=450;
assert.equal(dlPostingEligibility(w,p),'');dlRequestPosting(w);assert.ok(w.market.postingAttempt);
w.market={phase:'renew',round:0};p.serviceDays=899;assert.equal(declareFA(w),false);p.serviceDays=900;declareFA(w);assert.equal(w.market.phase,'offers');console.log('FA',w.market.offers.length);
w.market={phase:'renew',round:0};openingOffer(w);assert.ok(negotiate(w,w.market.offer.salary,1));assert.ok(acceptNegotiation(w));
dlLife(w).queue=[];assert.ok(dlwStart(w,null));for(let i=0;i<56;i++)dlwRound(w);
assert.ok(w.winter.current.finished);assert.ok(nextSeason(w));assert.equal(w.year,2028);assert.equal(w.starGames.length,25);
console.log('Winter, next season OK');
{
 const w=makeWorld({seed:13,hand:'右投右打',age:18,preset:1,type:1,pos:'DH',startLeague:2,name:'Test'});
let p=w.players[w.user],t=w.teams[p.team],other=clubs(w).filter(b=>b.league===2&&b!==t);
p.level=0;p.age=32;p.bat.fill(76);p.contract={until:w.year,salary:4500};
let buyer=other.sort((a,b)=>dlClubFinance(w,b).room-dlClubFinance(w,a).room)[0];
let q=buyer.roster.map(id=>w.players[id]).find(x=>x.role==='B'&&!x.level&&x.pos===p.pos);
q.age=22;q.bat.fill(70);q.batPot.fill(92);q.contract={until:w.year+2,salary:300};
console.log('user',t.name,buyer.name,dlClubFinance(w,buyer).room,dlTradeDeal(w,p,q,new Map(),true));
assert.ok(trade(w,p,buyer.id,true));assert.ok(w.transactions.some(e=>e.text.includes('本人からの移籍申請')));
assert.equal(p.team,buyer.id);
let another=other.find(b=>b!==buyer);
p.contract.salary=9000;assert.equal(trade(w,p,another.id,true),false);
console.log('user trade accepted and salary limit applied');
}
}
