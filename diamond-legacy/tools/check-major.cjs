// Isolated US regular seasons, including AAA, injuries, promotions and aging.
const [file='index.html',seed='13',years='1']=process.argv.slice(2);
const src=require('node:fs').readFileSync(file,'utf8').split('<script>').at(-1).split('</script>')[0];
new Function('seed','years',src+'\n('+check.toString()+')(seed,years)')(+seed,+years);
function check(seed,years){
 const w=makeWorld({seed,hand:"右投右打",age:18,preset:1,type:1,pos:"DH",startLeague:2,name:"Test"});
 for(const t of w.teams)if(t.league!==2)t.archived=true;
 let games;const record=recordDaily;recordDaily=w=>{games=w.last.map(g=>({...g}));record(w);};
 const sum=a=>a.reduce((x,y)=>x+y,0);
 for(let i=0;i<years;i++){
  const support=new Map(),s=stat();
  let n=0,runs=0;
  while(!w.finished){
   w.decisions=[];dlLife(w).queue=[];
   let d=w.gameDays;dlDrain(dlGameStepGen(w));
   if(w.gameDays===d)continue;
   for(const g of games)if(!g.lv){
    for(const j of [0,1]){
     const rows=g.box[2+j][1],r=j?g.hs:g.as,a=j?g.as:g.hs;
     const col=k=>sum(rows.map(row=>row[1+BOX_P.indexOf(k)]));
     if(col('w')!==+(r>a)||col('l')!==+(r<a)||col('pr')!==a||sum(g.box[j])!==r)throw Error('box mismatch');
     const id=rows[0][0];
     if(!support.has(id))support.set(id,[]);
     support.get(id).push(r);runs+=r;n++;
    }
   }
  }
  const group=[];
  for(const p of w.players){
   if(p.free||p.retired||w.teams[p.team]?.league!==2)continue;
   const st=p.stats[0];
   for(const k of statKeys)s[k]+=st[k];
   if(st.gs>=20&&era(st)>=2&&era(st)<3){
    const rs=support.get(p.id);
    if(rs.length!==st.gs)throw Error('starts');
    group.push([p.id,st.gs,st.w,st.l,+era(st).toFixed(2),+(sum(rs)/rs.length).toFixed(2)]);
   }
  }
  if(n!==4860||s.r!==runs||s.w!==s.l)throw Error('season mismatch '+[n,s.r,runs,s.w,s.l]);
  console.log(JSON.stringify({seed,year:w.year,r:runs/n,avg:avg(s),ops:ops(s),era:era(s),hr:s.hr/s.pa,k:s.k/s.pa,bb:(s.bb+s.hbp)/s.pa,aces:group.length,w:sum(group.map(x=>x[2])),l:sum(group.map(x=>x[3])),losing:group.filter(x=>x[2]<x[3])}));
  if(i+1<years){w.market={phase:'signed'};dlLife(w).queue=[];if(!dlwNextSeasonBase(w))throw Error('year');}
 }
}
