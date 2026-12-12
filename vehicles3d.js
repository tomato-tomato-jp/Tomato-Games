/* Real-time geometric vehicle previews. Three.js loaded lazily; SVG fallback remains available. */
(function(){
let T,renderer,scene,camera,models=new Map(),running=false;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
async function init(){try{T=await import("https://cdn.jsdelivr.net/npm/three@0.160.1/build/three.module.js");renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});renderer.setPixelRatio(1);renderer.setSize(384,240);renderer.setClearColor(0,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;scene=new T.Scene();camera=new T.PerspectiveCamera(31,384/240,.1,100);camera.position.set(5.4,3.0,6.7);camera.lookAt(0,.76,0);scene.add(new T.HemisphereLight(0xeaf7ff,0x354653,2.5));for(const [x,y,z,p] of [[4,7,4,4.2],[-4,3,-2,3.0],[0,4,-6,2.3]]){let l=new T.DirectionalLight(0xffffff,p);l.position.set(x,y,z);scene.add(l)}running=true;requestAnimationFrame(frame)}catch(e){console.warn("3D fallback",e)}}
function build(i,color,pattern,decal){const g=new T.Group(),paint=new T.MeshStandardMaterial({color,metalness:.48,roughness:.24}),steel=new T.MeshStandardMaterial({color:0xa9b9c4,metalness:.85,roughness:.25}),rubber=new T.MeshStandardMaterial({color:0x182126,roughness:.85}),glass=new T.MeshStandardMaterial({color:0x377e9c,metalness:.5,roughness:.19}),light=new T.MeshStandardMaterial({color:0xf8e7b1,emissive:0xffd278,emissiveIntensity:.7}),dark=new T.MeshStandardMaterial({color:0x293239,metalness:.25,roughness:.6});
function mesh(geo,mat,x,y,z){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m}
function box(x,y,z,w,h,d,mat=paint){return mesh(new T.BoxGeometry(w,h,d),mat,x,y,z)}
function ell(x,y,z,a,b,c,mat=paint){const m=mesh(new T.SphereGeometry(1,24,16),mat,x,y,z);m.scale.set(a,b,c);return m}
function rod(a,b,r,mat=steel){const A=new T.Vector3(...a),B=new T.Vector3(...b),d=B.clone().sub(A),m=mesh(new T.CylinderGeometry(r,r,d.length(),12),mat,...A.clone().add(B).multiplyScalar(.5).toArray());m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m}
function wheel(x,y,z,r,w){const tube=Math.min(w*.5,r*.22),t=mesh(new T.TorusGeometry(r-tube,tube,12,40),rubber,x,y,z);t.scale.z=Math.max(.6,w/(tube*2));const rim=mesh(new T.TorusGeometry(r*.70,.026,8,32),steel,x,y,z);const hub=mesh(new T.CylinderGeometry(r*.17,r*.17,w*.8,18),steel,x,y,z);hub.rotation.x=Math.PI/2;for(let k=0;k<(r>.48?12:6);k++){const a=k*2*Math.PI/(r>.48?12:6);rod([x,y,z],[x+Math.cos(a)*r*.69,y+Math.sin(a)*r*.69,z],r>.48?.011:.028,steel)}if(r<.42){let disc=mesh(new T.CylinderGeometry(r*.48,r*.48,.025,22),dark,x,y,z+Math.sign(z)*w*.25);disc.rotation.x=Math.PI/2}}
function wing(points,mat=paint){const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(points.flat(),3));geo.setIndex([0,1,2,0,2,3,2,1,0,3,2,0]);geo.computeVertexNormals();return mesh(geo,mat,0,0,0)}
// Beveled silhouettes, sculpted body panels, glass and LED lighting.
function sculpt(points,width,mat=paint,bevel=.045){const sh=new T.Shape();points.forEach(([x,y],k)=>k?sh.lineTo(x,y):sh.moveTo(x,y));sh.closePath();const geo=new T.ExtrudeGeometry(sh,{depth:width,steps:1,bevelEnabled:true,bevelSegments:3,bevelSize:bevel,bevelThickness:bevel,curveSegments:12});geo.translate(0,0,-width/2);geo.computeVertexNormals();return mesh(geo,mat,0,0,0)}
function panel(x,y,z,w,hh,dd,mat=paint){const m=ell(x,y,z,w/2,hh/2,dd/2,mat);return m}
function stripe(a,b,r=.018,mat=light){rod(a,b,r,mat)}
const tailLight=new T.MeshStandardMaterial({color:0xd82039,emissive:0xe31d29,emissiveIntensity:1.2,roughness:.3});
const trim=new T.MeshStandardMaterial({color:0x10181e,metalness:.38,roughness:.28});
if(i===0||i===1){
 wheel(-1.02,.5,0,.49,.10);wheel(1.02,.5,0,.49,.10);
 const A=[-1.02,.50,0],B=[-.17,.58,0],C=[-.48,1.14,0],D=[.66,1.15,0],E=[1.02,.50,0];
 for(const [a,b] of [[A,B],[A,C],[B,C],[B,D],[D,E]])rod(a,b,i===1?.055:.035,paint);
 rod(B,[.29,.78,0],.04,paint);rod([.29,.78,0],D,.04,paint);rod(C,[-.48,1.35,0],.035);ell(-.49,1.37,0,.23,.055,.12,trim);
 rod(D,[.65,1.48,0],.035);rod([.65,1.48,-.26],[.65,1.48,.26],.035,steel);for(const z of [-.29,.29])ell(.65,1.48,z,.055,.05,.09,trim);
 for(const x of [-1.02,1.02]){for(let k=0;k<8;k++){let a=Math.PI*.10+k*Math.PI*.10,b=a+Math.PI*.10;rod([x+.53*Math.cos(a),.50+.53*Math.sin(a),0],[x+.53*Math.cos(b),.50+.53*Math.sin(b),0],.035,paint)}}
 box(.97,1.25,0,.36,.17,.39,trim);for(const z of [-.19,.19])for(let k=0;k<5;k++)rod([.82+k*.075,1.20,z],[.82+k*.075,1.39,z],.008,steel);for(let y=1.20;y<=1.40;y+=.065){rod([.8,y,-.19],[1.17,y,-.19],.012,steel);rod([.8,y,.19],[1.17,y,.19],.012,steel)}
 ell(1.16,1.18,0,.06,.07,.08,light);ell(-1.42,.89,0,.045,.045,.08,tailLight);
 let crank=mesh(new T.CylinderGeometry(.13,.13,.05,28),steel,-.17,.58,0);crank.rotation.x=Math.PI/2;rod([-.17,.58,.1],[.02,.44,.1],.025,steel);box(.02,.44,.15,.16,.045,.16,trim);
 if(i===1){sculpt([[-.42,.75],[.18,.70],[.27,.81],[-.25,1.02]],.13,trim,.025);box(-.04,.79,.079,.16,.025,.016,light)}
}else if(i===2||i===3){
 wheel(-1.02,.42,0,.42,.24);wheel(1.02,.42,0,.42,.21);rod([-.98,.43,0],[-.38,.77,0],.08,steel);for(const z of [-.10,.10])rod([1.02,.43,z],[.62,1.25,z],.055,steel);
 if(i===2){sculpt([[-1.32,.73],[-1.07,1.00],[-.28,.99],[.05,.73],[.48,.73],[.62,1.23],[.88,1.16],[1.11,.68],[.83,.53],[.26,.47],[-.48,.49],[-1.2,.50]],.38,paint,.07);sculpt([[-.75,.97],[-.15,.98],[.02,.90],[-.68,.87]],.42,trim,.035);box(.15,.62,0,.68,.09,.4,trim);box(-.85,1.16,0,.4,.26,.45,paint);box(-.85,1.30,0,.42,.045,.47,trim)}
 else{sculpt([[-1.36,.79],[-.95,.98],[-.51,1.06],[-.2,.92],[.08,1.28],[.66,1.32],[.96,1.05],[.73,.63],[.23,.52],[-.25,.48],[-.57,.72]],.39,paint,.055);sculpt([[-.95,.98],[-.36,1.04],[-.24,.96],[-.82,.89]],.42,trim,.04);sculpt([[.55,1.34],[.68,1.58],[.86,1.27]],.28,glass,.018);sculpt([[-.12,.70],[.54,.77],[.76,1.03],[.42,1.10],[.02,.95]],.45,trim,.02);panel(-.16,.67,0,.35,.34,.44,steel);for(let y=.55;y<.77;y+=.05)stripe([-.31,y,.24],[.08,y,.24],.012,steel)}
 rod([.63,1.25,0],[.65,1.45,0],.045);rod([.65,1.45,-.34],[.65,1.45,.34],.035,trim);for(const z of [-.25,.25]){rod([.64,1.44,z],[.77,1.57,z*1.5],.016,steel);ell(.77,1.57,z*1.5,.07,.035,.11,trim)}
 for(const z of [-.13,.13]){ell(.99,1.03,z,.08,.045,.11,light);ell(-1.28,.90,z,.04,.05,.09,tailLight)}rod([-.90,.48,.25],[-.25,.48,.25],.062,steel);ell(-.93,.48,.25,.065,.066,.066,trim);
}else if(i===4){
 for(const x of [-1.01,1.0])for(const z of [-.59,.59])wheel(x,.34,z,.34,.23);
 sculpt([[-1.53,.32],[-1.46,.52],[-1.19,.69],[-.66,.72],[-.25,.73],[.15,.65],[.65,.59],[1.38,.51],[1.53,.35],[1.39,.28],[-1.45,.28]],1.18,paint,.075);
 sculpt([[-.68,.70],[-.40,.99],[.26,1.01],[.66,.70]],.91,glass,.065);
 sculpt([[-.43,.99],[.19,1.01],[.30,.96],[-.43,.94]],.93,paint,.028);
 sculpt([[-1.50,.31],[1.45,.31],[1.35,.22],[-1.34,.22]],1.23,trim,.025);
 for(const z of [-.56,.56]){stripe([1.15,.54,z],[1.43,.45,z],.039);stripe([-1.40,.49,z],[-1.18,.55,z],.029,tailLight);sculpt([[-.91,.51],[-.42,.56],[-.2,.47],[-.74,.41]],.018,trim,.012).position.z=z;stripe([-.17,.57,z],[.63,.55,z],.012,steel)}
 box(-1.22,.80,0,.40,.055,1.25,paint);for(const z of [-.44,.44])rod([-1.22,.54,z],[-1.22,.8,z],.028,trim);for(const z of [-.24,.24])ell(-1.47,.28,z,.075,.05,.085,steel);
}else if(i===5||i===6){
 ell(-.03,.88,0,1.51,.29,.30,paint);ell(.97,.94,0,.52,.21,.23,paint);ell(.67,1.08,0,.44,.16,.23,glass);
 const jet=i===6;for(const side of [-1,1]){
 wing([[.44,.83,0],[-.31,.78,side*1.63],[-.67,.79,side*1.7],[-.53,.84,0]],paint);wing([[.39,.86,0],[-.28,.80,side*1.61],[-.33,.83,side*1.64],[-.48,.85,0]],steel);
 wing([[-.81,.91,0],[-1.34,.91,side*.69],[-1.47,.91,side*.7],[-1.28,.91,0]],paint);ell(-.47,.80,side*1.69,.055,.035,.04,side===1?tailLight:light);
 if(jet){let e=mesh(new T.CylinderGeometry(.19,.22,.65,32),paint,-.23,.63,side*.79);e.rotation.z=Math.PI/2;ell(.11,.63,side*.79,.05,.18,.18,trim);ell(.146,.63,side*.79,.035,.09,.09,steel);rod([-.22,.85,side*.75],[-.22,.72,side*.79],.065,steel)}
 }
 wing([[-1.35,.91,0],[-1.35,1.69,0],[-.97,1.66,0],[-.67,.91,0]],paint);for(const z of [-.297,.297])for(let k=0;k<7;k++)ell(-.72+k*.14,.92,z,.033,.047,.018,glass);if(!jet){rod([1.48,.42,0],[1.48,1.32,0],.035,trim);ell(1.48,.88,0,.10,.09,.09,steel);for(const side of [-1,1])wheel(-.12,.29,side*.42,.24,.13)}
}else if(i===7){
 // Streamlined wyvern, articulated silhouette, tapered tail and layered wings.
 ell(-.12,.91,0,.66,.31,.25,paint);ell(.35,1.05,0,.36,.24,.19,paint);rod([.34,1.04,0],[.70,1.31,0],.14,paint);ell(.80,1.31,0,.28,.15,.16,paint);ell(1.02,1.28,0,.27,.095,.105,paint);
 const membrane=new T.MeshStandardMaterial({color:new T.Color(color).multiplyScalar(.65),roughness:.48,metalness:.18,side:T.DoubleSide});
 for(const z of [-1,1]){ell(.87,1.36,z*.135,.033,.025,.025,light);rod([.62,1.4,z*.07],[.46,1.62,z*.13],.035,steel);wing([[.24,1.02,z*.13],[-.04,1.39,z*1.54],[-.62,1.07,z*1.74],[-.66,.91,z*.27]],membrane);wing([[-.04,1.39,z*1.54],[-.44,1.08,z*1.90],[-.90,.78,z*1.03],[-.62,1.07,z*1.74]],membrane);for(const v of [[-.04,1.39,z*1.54],[-.44,1.08,z*1.90],[-.9,.78,z*1.03]])rod([.24,1.02,z*.13],v,.026,paint);rod([-.19,.82,z*.19],[-.48,.49,z*.30],.075,paint);rod([-.48,.49,z*.30],[-.25,.29,z*.34],.045,paint);for(let k=0;k<3;k++)rod([-.25,.29,z*.34],[-.10,.24,z*(.26+k*.07)],.017,steel)}
 for(let k=0;k<7;k++){const x=-.6-k*.16,y=.94-Math.sin(k*.33)*.20;ell(x,y,0,.19-k*.015,.12-k*.011,.13-k*.012,paint)}for(let k=0;k<5;k++)rod([-.53+k*.18,1.15,0],[-.6+k*.18,1.35,0],.035,steel);
}else{
 sculpt([[-1.55,.57],[-1.26,.32],[.91,.32],[1.50,.67],[1.30,.73],[-1.45,.73]],.90,paint,.065);sculpt([[-1.23,.75],[1.12,.75],[.88,.83],[-1.20,.83]],.82,steel,.025);sculpt([[-.83,.83],[-.81,1.11],[.56,1.11],[.83,.83]],.70,paint,.035);sculpt([[-.64,1.11],[-.52,1.40],[.31,1.40],[.58,1.11]],.56,glass,.035);box(-.46,1.49,0,.15,.19,.15,trim);for(const z of [-.43,.43]){for(let k=0;k<7;k++)ell(-.76+k*.20,.97,z*.85,.05,.046,.014,glass);stripe([-1.23,.66,z],[1.16,.66,z],.023,light)}
}
if(pattern){const c=pattern==="lightning"?0xffe45a:pattern==="camo"?0x234f35:0xffffff,mat=new T.MeshStandardMaterial({color:c,roughness:.55});for(let k=0;k<(pattern==="dot"?5:2);k++){if(i<2)ell(-.36+k*.15,.91,.058,.045,.045,.02,mat);else if(i<4)ell(-.35+k*.15,.92,.265,.05,.05,.02,mat);else ell(-.50+k*.24,i===4?.53:i===7?1.04:.98,i===4?.60:.30,.09,.035,.025,mat)}}if(decal){const c=document.createElement("canvas");c.width=c.height=64;const ctx=c.getContext("2d");ctx.font="46px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(decal,32,32);const tx=new T.CanvasTexture(c);const m=new T.Mesh(new T.PlaneGeometry(.28,.28),new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false}));m.position.set(i<2?-.35:-.20,i<2?1.12:1.0,i===4?.70:.34);g.add(m)}return g}
function frame(now){requestAnimationFrame(frame);if(!running||document.hidden)return;if(now-(frame.last||0)<65)return;frame.last=now;const els=[...document.querySelectorAll(".vehicle3d")].filter(e=>{let b=e.getBoundingClientRect();return b.width>0&&b.height>0&&b.bottom>=0&&b.top<=innerHeight});if(!els.length)return;for(const el of els){const i=+el.dataset.model,key=[i,el.dataset.paint,el.dataset.pattern,el.dataset.decal].join("|");let g=models.get(key);if(!g){g=build(i,el.dataset.paint,el.dataset.pattern,el.dataset.decal);models.set(key,g);if(models.size>48){const k=models.keys().next().value;const old=models.get(k);old.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}});models.delete(k)}}const large=el.closest(".car-art,.custom-preview");g.rotation.y=large?now*.00045:0;scene.add(g);renderer.render(scene,camera);const cv=el.querySelector("canvas");if(cv){cv.getContext("2d").drawImage(renderer.domElement,0,0,cv.width,cv.height);el.classList.add("ready")}scene.remove(g)}}
init();
})();