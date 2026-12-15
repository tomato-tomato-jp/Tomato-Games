/* Diamond Legacy fictional character-art helpers. Staging only: not yet wired into index.html. */
(function(root){
'use strict';
const counts=Object.freeze({"east":64,"euro":80,"black":64,"latin":64,"south":16,"west":16,"pacific":16});
const groups=Object.keys(counts);
const artId=(g,i)=>g+'-'+String(i+1).padStart(3,'0');
function hash(seed,id,salt){
 let h=2166136261;for(const c of String(seed)+':'+String(id)+':'+salt){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
 h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16;return (h>>>0)/4294967296;
}
function weighted(rows,r){let total=rows.reduce((s,x)=>s+x[1],0);for(const [v,w] of rows){r-=w/total;if(r<0)return v;}return rows[rows.length-1][0];}
// Game-design weights only; not real-world demographic estimates. Independent of asset inventory.
const sets={
 east:'JP KR TW CN HK MO MN',south:'IN PK BD LK NP BT MV AF',west:'AE SA QA OM BH KW IQ IR JO LB SY TR IL PS YE EG',pacific:'PH TH ID MY SG VN KH LA MM BN TL GU MP FJ WS TO PG SB VU',black:'ZA NG GH KE UG TZ ET CI SN CM CD CG ZW ZM',latin:'DO CU PR PA VE CO MX BR AR CL PE EC BO UY PY CR NI HN GT SV',euro:'DE FR IT ES PT GB IE NL BE CH AT CZ SK PL HU RO BG GR HR RS SI DK SE NO FI IS UA RU LT LV EE'
};
const cultures={east:['JP','KR','TW','CN'],euro:['US','GB','DE','IT','NL','FR'],black:['US','NG','ZA','GH'],latin:['MX','DO','VE','CO','PR','BR'],south:['IN','PK','LK','BD'],west:['TR','AE','IR','LB'],pacific:['PH','ID','TH','VN','MY']};
function validProfile(v){return !!v&&v.version===2&&groups.includes(v.appearanceGroup)&&typeof v.nameCulture==='string'&&Array.isArray(v.roots)&&v.roots.length>=1&&v.roots.every(g=>groups.includes(g));}
function profileFor(seed,p){
 if(validProfile(p.artProfileV2))return p.artProfileV2;
 const nat=String(p.nationality||'').toUpperCase();
 let home=groups.find(g=>sets[g].split(' ').includes(nat));
 let rows;
 if(['US','CA','AU','NZ'].includes(nat))rows=[['euro',35],['black',20],['latin',24],['east',11],['south',4],['west',3],['pacific',3]];
 else if(home)rows=groups.map(g=>[g,g===home?86:14/6]);
 else rows=groups.map(g=>[g,1]);
 const g=weighted(rows,hash(seed,p.id,'root-primary-v2'));
 const mixed=hash(seed,p.id,'root-mixed-v2')<(home?.14:.25);
 const other=mixed?weighted(groups.filter(x=>x!==g).map(x=>[x,1]),hash(seed,p.id,'root-secondary-v2')):null;
 const roots=other?[g,other]:[g];
 const appearanceGroup=other&&hash(seed,p.id,'appearance-v2')<.30?other:g;
 const pool=cultures[g];
 const nameCulture=nat&&(g===home||hash(seed,p.id,'local-name-v2')<.55)?nat:pool[Math.floor(hash(seed,p.id,'name-culture-v2')*pool.length)];
 return {version:2,roots,appearanceGroup,nameCulture};
}
function compatible(p,role){
 if(role==='any')return true;
 if(role==='catcher')return p.pos==='捕手'&&(p.role!=='P'||p.dual);
 if(role==='pitcher')return p.role==='P'||!!p.dual;
 if(role==='batter')return p.role!=='P'||!!p.dual;
 if(role==='fielder')return (p.role!=='P'||p.dual)&&p.pos!=='DH';
 return false;
}
// Automatic assignment uses universal portraits only, so position/club/age changes cannot alter identity.
// Role-specific action art may be used as same-identity optional variants, never as identity substitution.
function select(seed,p,records,choice){
 const profile=profileFor(seed,p);
 const usable=records.filter(r=>r.role==='any'&&r.reviewed===true).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 const chosen=usable.find(r=>r.id===choice);if(chosen)return chosen;
 const pool=usable.filter(r=>r.group===profile.appearanceGroup);
 const candidates=pool.length?pool:usable;
 return candidates[Math.floor(hash(seed,p.id,'portrait-id-v2')*candidates.length)]||null;
}
const api=Object.freeze({counts,groups,artId,hash,profileFor,validProfile,compatible,select});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DLArtV2=api;
})(typeof globalThis!=='undefined'?globalThis:this);
