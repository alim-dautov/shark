// Персонажи: акула, рыбки, медуза, ёж. Геометрия и раскраска, без логики игры.
const TAU=Math.PI*2, V=(x,y,z)=>new THREE.Vector3(x,y,z);
const FISH_COLORS=[['#ffc81f','#ff7a1a'],['#ffffff','#9a6bff'],['#ff7cc9','#d92c8c'],['#b9ee3e','#4f9f1c']];
const SHARKS={grey:['Серая','#4c7090','#6d97b8','#567d9d'],blue:['Синяя','#1450b8','#2f80f5','#1c62d2'],pink:['Розовая','#d13e8a','#ff80b9','#ec5da0'],tiger:['Тигровая','#cc5a10','#ff9430','#ee7a1c']};
function makeActors(env,fx){
const M=(color,{kind='toy',...o}={})=>fx(new THREE.MeshStandardMaterial({color,roughness:.42,...o}),kind);
const mesh=(g,m,x=0,y=0,z=0,sh=true)=>{const k=new THREE.Mesh(g,m);k.position.set(x,y,z);k.castShadow=sh;k.receiveShadow=true;return k};
const sph=(r,a=20,b=14)=>new THREE.SphereGeometry(r,a,b);
function merge(list){ const gs=list.map(([g0,m])=>{const g=g0.index?g0.toNonIndexed():g0;if(m)g.applyMatrix4(m);return g}), g=new THREE.BufferGeometry();
  for(const [k,n] of [['position',3],['normal',3],['uv',2]]){const a=new Float32Array(gs.reduce((s,q)=>s+q.attributes.position.count*n,0));let o=0;for(const q of gs){a.set(q.attributes[k].array,o);o+=q.attributes.position.count*n}g.setAttribute(k,new THREE.BufferAttribute(a,n))} return g; }
// склейка деталей одного персонажа в одну: цвет хранится в вершинах
function fuse(list){ const g=merge(list.map(([q,m])=>[q.index?q.toNonIndexed():q.clone(),m])),c=new Float32Array(g.attributes.position.count*3),k=new THREE.Color();let o=0;for(const [q,,cl] of list){k.set(cl);const n=q.index?q.index.count:q.attributes.position.count;for(let i=0;i<n;i++){c[o++]=k.r;c[o++]=k.g;c[o++]=k.b}}g.setAttribute('color',new THREE.BufferAttribute(c,3));return g; }
const cache={}, once=(k,f)=>cache[k]??=f();
const at=(x,y,z,rx=0,ry=0,rz=0,s=1)=>new THREE.Matrix4().compose(V(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),typeof s==='number'?V(s,s,s):s);
function tex(w,h,fn,rep){ const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;return t; }
function fin(d,depth=.03){ // d: [старт, ...квадратичные кривые]
  const s=new THREE.Shape(); s.moveTo(d[0],d[1]); for(let i=2;i<d.length;i+=4)s.quadraticCurveTo(d[i],d[i+1],d[i+2],d[i+3]);
  const g=new THREE.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.014,bevelThickness:.014,bevelSegments:3,curveSegments:10}); g.translate(0,0,-depth/2); return g; }
const side=(g,x0,w,y0,h)=>{const p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,(p.getX(i)-x0)/w,(p.getY(i)-y0)/h);return g}; // рисунок «сбоку»
const WHITE=M('#ffffff',{roughness:.25}), BLACK=M('#0d1f2b',{roughness:.12,envMapIntensity:1});
const EYEM=M('#fff',{vertexColors:true,roughness:.16});
const eyeParts=(r,out,look,x=0,y=0,z=0)=>[[sph(r),at(x,y,z),'#ffffff'],[sph(r*.62,16,12),at(x+look[0]*r,y+look[1]*r,z+out*r*.62),'#0d1f2b'],[sph(r*.2,8,6),at(x+look[0]*r+r*.18,y+look[1]*r+r*.38,z+out*r*.98),'#ffffff']];
function eye(r,out,look=[.45,.1]){ return mesh(once('eye'+[r,out,look],()=>fuse(eyeParts(r,out,look))),EYEM,0,0,0,false); }

// ---------- акула ----------
const PROF=[[.475,.001],[.462,.055],[.42,.11],[.33,.168],[.19,.212],[.03,.225],[-.12,.19],[-.25,.125],[-.35,.068],[-.41,.045],[-.42,.001]];
const radius=x=>{for(let i=1;i<PROF.length;i++)if(x>=PROF[i][0]){const [a,r]=PROF[i-1],[b,q]=PROF[i];return q+(r-q)*(x-b)/(a-b)}return .04};
function sharkTex(k,open){ const [,f,b,top]=SHARKS[k]; return tex(1024,512,(c)=>{ c.setTransform(1024,0,0,-1024,512,256);  // клетки, y вверх
  c.fillStyle=b;c.fillRect(-.5,-.3,1,.6); const g=c.createLinearGradient(0,.23,0,.06);g.addColorStop(0,top);g.addColorStop(1,b);c.fillStyle=g;c.fillRect(-.5,.06,1,.2);
  if(k==='tiger'){c.fillStyle='#5a2608';for(let i=0;i<6;i++){const x=.12-i*.09;c.beginPath();c.moveTo(x-.018,.26);c.lineTo(x+.032,.26);c.quadraticCurveTo(x+.02,.1,x-.012,.015);c.quadraticCurveTo(x-.005,.1,x-.018,.26);c.fill()}}
  c.fillStyle='#f6fbff';c.beginPath();c.moveTo(-.5,-.03);c.quadraticCurveTo(0,-.075,.3,-.02);c.lineTo(.5,.01);c.lineTo(.5,-.3);c.lineTo(-.5,-.3);c.fill();
  c.strokeStyle=f;c.lineWidth=.013;c.lineCap='round';for(let i=0;i<3;i++){c.beginPath();c.arc(.03-i*.04,.01,.06,-.65,.65);c.stroke()}
  c.beginPath();
  if(open==='sad'){c.strokeStyle='#7a1f38';c.lineWidth=.02;c.moveTo(.24,-.12);c.quadraticCurveTo(.33,-.02,.5,-.05);c.stroke();return}
  c.fillStyle='#8e1737';c.moveTo(.2,-.02);c.quadraticCurveTo(.34,-.045,.5,-.03);c.lineTo(.5,open?-.13:-.075);c.quadraticCurveTo(.28,open?-.23:-.12,.2,-.02);c.fill();
  if(open){c.fillStyle='#ff6f8d';c.beginPath();c.ellipse(.37,-.135,.09,.03,.25,0,TAU);c.fill()} }); }
const SK={}; // текстуры акул
for(const k in SHARKS) SK[k]={shut:sharkTex(k,0),open:sharkTex(k,1),sad:sharkTex(k,'sad')};
function makeShark(k){
  const g=new THREE.Group(), body=M('#ffffff',{map:SK[k].shut,roughness:.36}), f=M(SHARKS[k][1],{roughness:.4});
  const pts=new THREE.CatmullRomCurve3(PROF.map(p=>V(p[1],p[0],0))).getPoints(44).map(p=>new THREE.Vector2(Math.max(0,p.x),p.y)).reverse();
  const b=new THREE.LatheGeometry(pts,40); b.rotateZ(-Math.PI/2); b.scale(1,1,.88); side(b,-.5,1,-.25,.5); g.add(mesh(b,body));
  g.add(mesh(fin([.13,.17, .03,.42,-.13,.43, -.06,.3,-.12,.13, 0,.12,.13,.17]),f));
  for(const z of [1,-1]){ const p=mesh(fin([.1,0, .04,.24,-.15,.3, -.08,.14,-.07,0, 0,-.02,.1,0],.02),f,.04,-.07,z*.15); p.rotation.x=z*2.0; g.add(p); g.userData['p'+z]=p;
    const e=eye(.062,z); e.position.set(.25,.082,z*.132); g.add(e);
    const brow=mesh(new THREE.CapsuleGeometry(.014,.07,4,8),f,.262,.148,z*.137,false); brow.rotation.set(z*.3,0,Math.PI/2-.28); g.add(brow); }
  const teeth=[]; for(let i=0;i<7;i++){ const x=.225+i*.035, y=-.034, r=radius(x), zz=Math.sqrt(Math.max(0,r*r-y*y))*.88; for(const z of [1,-1]) teeth.push([new THREE.ConeGeometry(.019,.05,8),at(x,y-.014,z*(zz+.002),Math.PI,0,0)]); }
  for(const z of [0,.03,-.03]) teeth.push([new THREE.ConeGeometry(.017,.045,8),at(.462-Math.abs(z)*.3,-.045,z,Math.PI,0,0)]);
  const te=mesh(merge(teeth),WHITE,0,0,0,false); g.add(te);
  const tail=new THREE.Group(); tail.position.x=-.38; tail.add(mesh(fin([.04,.04, -.09,.1,-.2,.31, -.17,.08,-.12,0, -.16,-.1,-.17,-.22, -.06,-.12,.04,-.04, .05,0,.04,.04]),f)); g.add(tail);
  g.userData.anim=(t,open,mood)=>{ tail.rotation.y=Math.sin(t*9)*.5; for(const z of[1,-1])g.userData['p'+z].rotation.x=z*(2.0+Math.sin(t*4.5)*.12); const m=mood==='sad'?'sad':open>.6?'open':'shut'; if(body.map!==SK[k][m]){body.map=SK[k][m]} te.visible=m!=='sad'; };
  return g;
}
// ---------- рыбка ----------
const FT=FISH_COLORS.map(([a,b])=>tex(256,160,(c,w,h)=>{c.fillStyle=a;c.fillRect(0,0,w,h);c.fillStyle=b;c.fillRect(w*.42,0,w*.11,h);c.fillRect(w*.2,0,w*.09,h);c.fillStyle='#ffffff55';c.fillRect(0,h*.72,w,h)}));
const fishBody=side(sph(1,26,18).scale(.175,.125,.088),-.175,.35,-.125,.25), fTail=fin([.03,0, -.05,.05,-.12,.13, -.09,0,-.12,-.13, -.05,-.05,.03,0],.014), fTop=fin([.07,.09, 0,.2,-.09,.16, -.06,.1,-.07,.08, 0,.07,.07,.09],.012);
function makeFish(i){
  const g=new THREE.Group(), f=once('ff'+i,()=>M(FISH_COLORS[i][1])); g.add(mesh(fishBody,once('fb'+i,()=>M('#fff',{map:FT[i],roughness:.28,kind:'fish'}))),mesh(once('fins',()=>merge([[fTop.clone()],...[1,-1].map(z=>[fin([0,0,-.04,.05,-.09,.03,-.05,0,0,0],.008),at(.01,-.03,z*.08,0,z*.7,0)])])),f));
  const tail=new THREE.Group(); tail.position.x=-.15; tail.add(mesh(fTail,f)); g.add(tail); const eyes=[];
  for(const z of [1,-1]){const e=eye(.042,z);e.position.set(.095,.03,z*.062);g.add(e);eyes.push(e);}
  const m=mesh(once('mg',()=>sph(.018,10,8)),once('mm',()=>M('#a3203f')),.17,-.022,0,false); g.add(m);
  g.userData.anim=(t,sc)=>{tail.rotation.y=Math.sin(t*(sc?24:11))*.6; for(const e of eyes)e.scale.setScalar(sc?1.3:1); m.scale.setScalar(sc?1.5:1)}; return g;
}
// ---------- медуза и ёж ----------
function makeJelly(){
  const g=new THREE.Group(), skinM=once('js',()=>M('#c050f5',{roughness:.2,emissive:'#7a18b8',emissiveIntensity:.45}));
  const dome=mesh(once('jd',()=>{const pts=[];for(let i=0;i<=14;i++){const a=i/14*Math.PI/2;pts.push(new THREE.Vector2(Math.sin(a)*.2,Math.cos(a)*.2))}pts.push(new THREE.Vector2(.205,-.03),new THREE.Vector2(.17,-.045),new THREE.Vector2(.001,-.01));return new THREE.LatheGeometry(pts.reverse(),28)}),skinM); g.add(dome);
  dome.add(mesh(once('jb',()=>merge(Array.from({length:12},(_,i)=>{const a=i/12*TAU;return[sph(.036,10,8),at(Math.cos(a)*.185,-.035,Math.sin(a)*.185)]}))),once('jbm',()=>M('#ff9df0',{emissive:'#b03a9a',emissiveIntensity:.4})),0,0,0,false));
  dome.add(mesh(once('jf',()=>fuse([-1,1].flatMap(s=>[...eyeParts(.045,1,[0,-.15],s*.065,.055,.165),[new THREE.CapsuleGeometry(.01,.055,4,8),at(s*.068,.118,.17,0,0,Math.PI/2+s*.4),'#0d1f2b']]))),EYEM,0,0,0,false));
  g.add(mesh(once('jt',()=>fuse(Array.from({length:7},(_,i)=>{const a=i/7*TAU+.3,q=new THREE.CylinderGeometry(.021,.009,.27,8,10);return[q,at(Math.cos(a)*.11,-.155,Math.sin(a)*.11),i%2?'#cf63ff':'#ff9df0']}))),once('jtm',()=>M('#fff',{vertexColors:true,emissive:'#8a2a9a',emissiveIntensity:.35,kind:'tent'})),0,0,0,false));
  g.userData.anim=t=>{const s=Math.sin(t*3)*.08;dome.scale.set(1+s,1-s,1+s)}; return g;
}
const spikes=(()=>{const l=[],n=70;for(let i=0;i<n;i++){const y=1-2*(i+.5)/n,r=Math.sqrt(1-y*y),a=i*2.39996,d=V(Math.cos(a)*r,y,Math.sin(a)*r);l.push([new THREE.ConeGeometry(.014,.11,6),new THREE.Matrix4().compose(d.clone().multiplyScalar(.13),new THREE.Quaternion().setFromUnitVectors(V(0,1,0),d),V(1,1,1)),'#8a52c9'])}return l})();
function makeUrchin(){ const g=new THREE.Group(); g.add(mesh(once('ug',()=>fuse([[sph(.105),null,'#5b2a8c'],...spikes])),once('um',()=>M('#fff',{vertexColors:true,emissive:'#341163'}))),mesh(once('ue',()=>fuse([-1,1].flatMap(s=>eyeParts(.034,1,[0,0],s*.042,.03,.1)))),EYEM,0,0,0,false)); return g; }


return {M,mesh,sph,merge,at,tex,eye,makeShark,makeFish,makeJelly,makeUrchin,SK,PROF,radius,WHITE,BLACK,THREE_FT:FT};
}
