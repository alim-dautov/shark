// ====== НАСТРОЙКИ: их можно менять вместе с дочкой! ======
const LIVES = 3;            // сколько жизней у акулы на каждом уровне
const SHARK_SPEED = 2.2;    // как быстро плывёт акула (клеток в секунду)
const SHIELD = 5;           // сколько секунд акула неуязвима под щитом
const SHIELD_WAIT = 15;     // через сколько секунд щит снова готов
// cells — размер лабиринта, fish — рыбки, jelly — медузы, urchin — ежи, run — как быстро рыбки удирают
const LEVELS = [
  {cells:12, fish:4,  jelly:0, urchin:0, run:.9},
  {cells:15, fish:5,  jelly:0, urchin:1, run:.95},
  {cells:20, fish:6,  jelly:1, urchin:1, run:1},
  {cells:24, fish:7,  jelly:1, urchin:2, run:1.05},
  {cells:30, fish:8,  jelly:2, urchin:2, run:1.1},
  {cells:35, fish:9,  jelly:2, urchin:3, run:1.15},
  {cells:42, fish:10, jelly:3, urchin:3, run:1.2},
  {cells:48, fish:11, jelly:3, urchin:4, run:1.25},
  {cells:56, fish:12, jelly:4, urchin:4, run:1.3},
  {cells:63, fish:14, jelly:4, urchin:5, run:1.35},
];
// =========================================================
const Q=new URLSearchParams(location.search), TEST=Q.has('test'), calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const rand=Q.has('seed')?rng(+Q.get('seed')):Math.random, rnd=n=>rand()*n, pick=a=>a[Math.floor(rnd(a.length))], lerp=(a,b,k)=>a+(b-a)*k, turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a)), mix=(a)=>a.map(v=>[rand(),v]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);
const WALL=.13, BODY=.2, G={mode:'menu',lv:0,lives:LIVES,t:0,fish:[],jelly:[],urchin:[],shark:{x:.5,y:.5,a:0,open:0,safe:0,dead:0},hurt:0,shake:0,won:0,fade:0,scene:'',shield:0,cool:0,bump:0};
let target=null, keys={}, mood='', look2={skin:'blue',night:false};

// ---------- лабиринт ----------
const cx=i=>i%cols+.5, cy=i=>Math.floor(i/cols)+.5, cellAt=(x,y)=>Math.max(0,Math.min(rows-1,Math.floor(y)))*cols+Math.max(0,Math.min(cols-1,Math.floor(x)));
const near=i=>{const x=i%cols,o=[];if(x)o.push(i-1);if(x<cols-1)o.push(i+1);if(i>=cols)o.push(i-cols);if(i<cols*(rows-1))o.push(i+cols);return o};
function makeMaze(n){ // длинная сторона лабиринта идёт вдоль длинной стороны экрана
  const s=Math.floor(Math.sqrt(n)), a=Math.min(s,Math.round(n/s)), b=Math.round(n/a), wide=innerWidth>innerHeight; cols=wide?b:a; rows=wide?a:b; const N=cols*rows; links=Array.from({length:N},()=>[]); const join=(p,q)=>{links[p].push(q);links[q].push(p)};
  const seen=new Set([0]),st=[0]; while(st.length){const c=st[st.length-1],o=near(c).filter(k=>!seen.has(k));if(!o.length){st.pop();continue}const k=pick(o);join(c,k);seen.add(k);st.push(k)}
  for(const i of mix([...Array(N).keys()])){const o=near(i).filter(k=>!links[i].includes(k));if(o.length&&(links[i].length===1||rand()<.12))join(i,pick(o))} // без тупиков: всегда есть куда плыть
  wallsUp(); }
function wallsUp(){ walls=[]; for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const i=y*cols+x;if(!y)walls.push([x,0,x+1,0]);if(!x)walls.push([0,y,0,y+1]);if(x===cols-1||!links[i].includes(i+1))walls.push([x+1,y,x+1,y+1]);if(y===rows-1||!links[i].includes(i+cols))walls.push([x,y+1,x+1,y+1])} }
function flip(){ // планшет повернули: поворачиваем и лабиринт, игра продолжается с того же места
  const c0=cols,m=i=>(i%c0)*rows+Math.floor(i/c0),L=[]; links.forEach((l,i)=>L[m(i)]=l.map(m)); links=L; const all=[G.shark,...G.fish,...G.jelly,...G.urchin,...(target?[target]:[])]; for(const o of all){[o.x,o.y]=[o.y,o.x];if(o.a!==undefined)o.a=Math.PI/2-o.a;if(o.from!==undefined){o.from=m(o.from);o.to=m(o.to)}} [cols,rows]=[rows,cols]; wallsUp(); }
const bfs=f=>{const d=Array(cols*rows).fill(99),q=[f];d[f]=0;for(const c of q)for(const k of links[c])if(d[k]===99){d[k]=d[c]+1;q.push(k)}return d};
const nearest=(w,x,y)=>{const [a,b,c,d]=w,t=Math.max(0,Math.min(1,(x-a)*(c-a)+(y-b)*(d-b)));return[a+(c-a)*t,b+(d-b)*t]};
function clear(x,y,X,Y){ const n=Math.ceil(Math.hypot(X-x,Y-y)/.1)||1; for(let i=1;i<=n;i++){const px=x+(X-x)*i/n,py=y+(Y-y)*i/n;for(const w of walls){const a=w[0],b=w[1],c=w[2],d=w[3],t=Math.max(0,Math.min(1,(px-a)*(c-a)+(py-b)*(d-b))),dx=a+(c-a)*t-px,dy=b+(d-b)*t-py;if(dx*dx+dy*dy<.09)return false}}return true }

function setup(lv){ const L=LEVELS[lv]; G.lv=lv;G.lives=LIVES;G.hurt=G.shake=G.won=G.shield=G.cool=G.bump=0;target=null;keys={};pops.length=0; for(const o of[...G.fish,...G.jelly,...G.urchin])ACT.remove(o.m); makeMaze(L.cells);
  const s=Math.floor(rows/2)*cols+Math.floor(cols/2), d=bfs(s), all=mix([...d.keys()].filter(i=>i!==s)), far=all.filter(i=>d[i]>1);
  G.shark={x:cx(s),y:cy(s),a:0,open:0,safe:2,dead:0}; const swim=i=>({from:i,to:i,p:1,x:cx(i),y:cy(i),ph:rnd(9),a:rnd(TAU)}), put=(o,m)=>{o.m=new THREE.Group();o.m.add(m);o.in=m;m.rotation.order='YXZ';ACT.add(o.m);return o};
  G.fish=Array.from({length:L.fish},(_,k)=>put({...swim(far[k%far.length]),col:FISH_COLORS[k%4]},A.makeFish(k%4)));
  G.jelly=all.filter(i=>d[i]>2).reverse().slice(0,L.jelly).map(i=>put(swim(i),A.makeJelly()));
  G.urchin=[]; for(const i of all){if(G.urchin.length>=L.urchin)break;const o=[[-1,0],[1,0],[0,-1],[0,1]].filter(([x,y])=>{const X=i%cols+x,Y=Math.floor(i/cols)+y;return X<0||Y<0||X>=cols||Y>=rows||!links[i].includes(Y*cols+X)});if(!o.length)continue;const [x,y]=pick(o);G.urchin.push(put({x:cx(i)+x*.3,y:cy(i)+y*.3,ph:rnd(9)},A.makeUrchin()))}
  hud(); }

// ---------- движение ----------
function swimTo(m,v,dt,choose){ m.p+=v*dt; if(m.p>=1){m.p=m.from===m.to?0:Math.min(m.p-1,.5);const pr=m.from;m.from=m.to;m.to=choose(m.from,pr)} const X=lerp(cx(m.from),cx(m.to),m.p),Y=lerp(cy(m.from),cy(m.to),m.p),vx=X-m.x,vy=Y-m.y;if(Math.hypot(vx,vy)>1e-5)m.a+=turn(m.a,Math.atan2(vy,vx))*Math.min(1,dt*7);m.x=X;m.y=Y; }
function update(dt){ const s=G.shark,L=LEVELS[G.lv]; s.safe=Math.max(0,s.safe-dt); let vx=(keys.R?1:0)-(keys.L?1:0),vy=(keys.D?1:0)-(keys.U?1:0),sp=SHARK_SPEED; const here=cellAt(s.x,s.y);
  if(vx||vy){target=null;const l=Math.hypot(vx,vy);vx/=l;vy/=l;if(!vy)vy=(cy(here)-s.y)*1.5;else if(!vx)vx=(cx(here)-s.x)*1.5}
  else if(target){ let gx=target.x,gy=target.y;const goal=cellAt(gx,gy); if(goal!==here&&!clear(s.x,s.y,gx,gy)){const d=bfs(goal);let c=here;gx=cx(c);gy=cy(c);for(let k=0;k<4&&c!==goal;k++){c=links[c].find(n=>d[n]===d[c]-1);if(clear(s.x,s.y,cx(c),cy(c))){gx=cx(c);gy=cy(c)}}} const l=Math.hypot(gx-s.x,gy-s.y); if(l>.03){vx=(gx-s.x)/l;vy=(gy-s.y)/l;sp=Math.min(sp,l*7)} }
  const k=1-Math.exp(-dt*11); s.vx=lerp(s.vx||0,vx*sp,k);s.vy=lerp(s.vy||0,vy*sp,k);s.x+=s.vx*dt;s.y+=s.vy*dt;
  for(let n=0;n<2;n++)for(const w of walls){const q=nearest(w,s.x,s.y),x=s.x-q[0],y=s.y-q[1],l=Math.hypot(x,y);if(l<WALL+BODY&&l>1e-6){s.x+=x/l*(WALL+BODY-l);s.y+=y/l*(WALL+BODY-l)}}
  if(Math.hypot(s.vx,s.vy)>.15){const da=turn(s.a,Math.atan2(s.vy,s.vx));s.a+=da*Math.min(1,dt*9);s.bank=lerp(s.bank||0,Math.max(-1,Math.min(1,da)),k)}else s.bank=lerp(s.bank||0,0,k);
  const d=bfs(cellAt(s.x,s.y)),mx=s.x+Math.cos(s.a)*.16,my=s.y+Math.sin(s.a)*.16;let close=9;
  for(const f of G.fish){ if(f.eat){f.eat+=dt*6;continue} const sc=Math.min(d[f.from],d[f.to])<=2; if(sc&&f.p<.6&&f.from!==f.to&&d[f.to]<d[f.from]){[f.from,f.to]=[f.to,f.from];f.p=1-f.p} f.sc=sc;
    swimTo(f,sc?L.run:.45,dt,(c,pr)=>{const o=links[c];if(sc){const q=[...o].map(k=>[d[k]+rand()*.8,k]).sort((a,b)=>b[0]-a[0])[0][1];return d[q]<d[c]?c:q}const w=o.filter(k=>k!==pr);return pick(w.length?w:o)});
    const l=Math.min(Math.hypot(f.x-mx,f.y-my),Math.hypot(f.x-s.x,f.y-s.y));close=Math.min(close,l);if(l<.33&&!G.won){f.eat=.01;pop(f.x,.35,f.y,f.col[0],16);sound('eat');s.open=1;s.bite=.22;hud()} }
  G.fish=G.fish.filter(f=>f.eat>1?(ACT.remove(f.m),false):true); s.bite=Math.max(0,(s.bite||0)-dt);s.open=lerp(s.open,close<1.1&&!s.bite?1:.2,1-Math.exp(-dt*12));
  for(const j of G.jelly)swimTo(j,.38,dt,(c,pr)=>{const w=links[c].filter(k=>k!==pr);return pick(w.length?w:links[c])});
  const ouch=G.jelly.some(j=>Math.hypot(j.x-s.x,j.y-s.y)<.32)||G.urchin.some(u=>Math.hypot(u.x-s.x,u.y-s.y)<.24);
  G.bump=Math.max(0,G.bump-dt); if(G.shield){ if(ouch&&!G.bump){G.bump=.7;pop(s.x,.4,s.y,'#ffe27a',10);sound('boing')} G.shield=Math.max(0,G.shield-dt); if(!G.shield){G.cool=SHIELD_WAIT;s.safe=Math.max(s.safe,.5);sound('off')} } else if(G.cool){G.cool=Math.max(0,G.cool-dt);if(!G.cool)sound('ready')}
  if(ouch&&!s.safe&&!G.shield&&!G.won){ G.lives--;s.safe=3;G.hurt=1;G.shake=calm?0:.4;pop(s.x,.4,s.y,'#ff5a6e',18);sound('hurt');hud(); if(G.lives<=0){G.mode='over';sound('lose');later(1300,()=>{save(0);show('Ой! Жизни кончились','Акула отдохнёт и попробует ещё раз. Начинаем заново!',[['Заново',()=>play(0)],['Главное меню',home]],'sad')})} }
  if(G.mode==='play'&&!G.fish.some(f=>!f.eat)){ if(!G.won)sound('win'); G.won+=dt; if(rand()<.25)pop(rnd(cols),.3,rnd(rows),pick(FISH_COLORS)[0],6); if(G.won>1.4){G.mode='win';const last=G.lv===LEVELS.length-1;save(last?0:G.lv+1);last?show('Победа!',`Все ${LEVELS.length} уровней пройдены. Акула сыта и счастлива!`,[['Играть ещё',()=>play(0)],['Главное меню',home]],'happy'):show('Все рыбки съедены!',`Дальше уровень ${G.lv+2}, и у акулы снова ${LIVES} жизни`,[['Дальше',()=>play(G.lv+1)],['Главное меню',home]],'happy')} } }
const useShield=()=>{ if(G.mode!=='play'||G.shield||G.cool||G.won||BK.on)return; G.shield=SHIELD;pop(G.shark.x,.4,G.shark.y,'#ffe27a',14);sound('shield') };
let timer=0; const later=(ms,f)=>{if(TEST)return f();clearTimeout(timer);timer=setTimeout(f,ms)};

// ---------- камера: вся картинка неподвижна, поэтому риф можно запечь ----------
const TILT=.43;
function fit(){ const W=innerWidth,H=innerHeight; cam.clearViewOffset(); cam.aspect=W/H;
  { cam.fov=30; const top=1-2*84/H,DIR=v3(0,Math.cos(TILT),Math.sin(TILT)),pts=[],pl=(D,z)=>{cam.position.set(cols/2,0,rows/2+z).addScaledVector(DIR,D);cam.lookAt(cols/2,0,rows/2+z);cam.updateProjectionMatrix();cam.updateMatrixWorld()}; for(const x of[-.2,cols+.2])for(const z of[-.2,rows+.2])for(const y of[0,WH+.12])pts.push(v3(x,y,z));
    let lo=3,hi=70,z=0; for(let k=0;k<24;k++){const D=(lo+hi)/2;let a=-4,b=4,y0,y1,xm;for(let n=0;n<14;n++){z=(a+b)/2;pl(D,z);y0=9;y1=-9;xm=0;for(const p of pts){const q=p.clone().project(cam);y0=Math.min(y0,q.y);y1=Math.max(y1,q.y);xm=Math.max(xm,Math.abs(q.x))}(y0+1>top-y1)?b=z:a=z}(y1<=top&&y0>=-.97&&xm<=.97)?hi=D:lo=D} pl(hi,z); }
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
const STEPS=[[1.6,4],[1.3,4],[1,4],[.85,2],[.7,0],[.55,0]]; let qi=1,acc=[],warm=0,wantUp=false,trial=false,good=0,ceil=0,autoQ=!Q.has('q'); try{const q=localStorage.sharkQ5;if(q!==undefined&&STEPS[+q])qi=+q}catch{} if(Q.has('q'))qi=+Q.get('q');
function setQ(i,save){ qi=i;const [pr,ms]=STEPS[i];R.setPixelRatio(Math.min(pr,Math.max(1,devicePixelRatio||1)));R.setSize(innerWidth,innerHeight,false);P.sizeFrame(cv.width,cv.height,ms);acc=[];warm=8;if(save)try{localStorage.sharkQ5=i}catch{} }
function watch(ms){ if(!autoQ||BK.on||G.mode==='load'||G.scene==='menu')return;if(warm-->0||ms>400)return;acc.push(ms);if(acc.length<24)return;const m=acc.sort((a,b)=>a-b)[12];acc=[];
  if(trial){autoQ=false;if(m>36)setQ(STEPS.length-1);return} // проба не удалась: остаёмся на самой лёгкой
  if(m>21&&qi<STEPS.length-1){good=0;ceil=qi+1;setQ(Math.min(STEPS.length-1,qi+(m>60?3:m>38?2:1)),true)}
  else if(m>31&&m<36){trial=true;setQ(3)} // самая лёгкая картинка даёт ровно 30 кадров: похоже на экономию заряда, пробуем чётче
  else{if(m<18&&++good>=4&&qi>ceil){good=0;wantUp=true}} } // чётче станет со следующего уровня

// ---------- сцена: построить и запечь ----------
let bakeT=0; const bake=()=>{ if(G.scene==='menu'){dress();return} const k=Math.min(Math.max(1,STEPS[qi][0]),1.4,Math.max(1,devicePixelRatio||1),2000/Math.max(innerWidth,innerHeight)); fit();dress();bakeStart(Math.round(innerWidth*k),Math.round(innerHeight*k),TEST?+(Q.get('n')||12):NIGHT?18:15);bakeT=performance.now();if(TEST)while(BK.on)bakeStep(); };
function scene(n){ G.scene=n; if(n==='menu')cv.hidden=true; if(n==='menu'){ cols=4;rows=2;target=null;BK.on=false;$('bg').hidden=false;} else {if(TEST){cv.hidden=false;$('bg').hidden=true}buildWorld(SEED+G.lv*31+cols)} bake(); }
const save=lv=>{try{localStorage.sharkLv=lv}catch{}}, saved=()=>{try{const l=+localStorage.sharkLv;return LEVELS[l]?l:0}catch{return 0}};
const hint=lv=>lv===0?'Веди пальчиком, акула поплывёт за ним':lv===1?'Осторожно, морской ёж! Щит спасает на 5 секунд'.replace('5',SHIELD):lv===2?'Осторожно, медуза! Не трогай её':`Рыбок: ${LEVELS[lv].fish}, препятствий: ${LEVELS[lv].jelly+LEVELS[lv].urchin}`;
let goLv=null; // уровень, который ждёт, пока доделаются кораллы
function play(lv){ clearTimeout(timer); save(lv);mood='';G.mode='load';$('card').hidden=true;document.body.className='';$('intro').hidden=false;$('in1').textContent='Уровень '+(lv+1);$('in2').textContent=hint(lv);cv.classList.add('dim');G.lv=lv;goLv=lv;goT=performance.now(); if(TEST){prepare(1e9);begin();ready()} }
let goT=0; function begin(){ const lv=goLv;goLv=null;if(wantUp){wantUp=false;setQ(qi-1,true)}setup(lv);scene('level');G.loadT=performance.now() }
function ready(){ G.mode='play';$('intro').hidden=true;cv.classList.remove('dim');G.shark.safe=2;warm=20;acc=[]; }

// ---------- персонажи ----------
const EU=new THREE.Euler();
function pose(){ const t=G.t,s=G.shark,b=sharkM.in,menu=MENU()&&G.mode!=='pause';
  if(menu)sharkM.visible=false; // на экранах с кнопками акула — готовый мультик, см. cast()
  else { s.dead=G.lives<=0?Math.min(1,s.dead+.03):0; sharkM.position.set(s.x,.33-s.dead*.05,s.y);sharkM.quaternion.setFromEuler(EU.set(-.56,0,0));sharkM.scale.setScalar(.92);b.rotation.set(0,0,0);b.rotateY(-s.a+Math.sin(t*9+1)*.06);b.rotateX((s.bank||0)*.35+s.dead*2.6);b.userData.anim(t,s.open,G.lives<=0?'sad':'');sharkM.visible=!(s.safe&&G.lives<LIVES&&G.lives>0&&Math.sin(t*20)>.4); }
  const hide=menu&&G.scene!=='menu'; for(const f of G.fish){f.m.visible=!hide&&G.scene!=='menu';const e=f.eat?Math.max(.02,1-f.eat):1;f.m.position.set(lerp(s.x+Math.cos(s.a)*.25,f.x,e),.28+Math.sin(t*3+f.ph)*.03,lerp(s.y+Math.sin(s.a)*.25,f.y,e));f.m.rotation.x=-.5;f.in.rotation.y=-f.a+Math.sin(t*(f.sc?20:9)+f.ph)*.1;f.in.scale.setScalar(1.18*e);f.in.userData.anim(t+f.ph,f.sc)}
  for(const j of G.jelly){j.m.visible=!hide&&G.scene!=='menu';j.m.position.set(j.x,.34+Math.sin(t*2+j.ph)*.04,j.y);j.m.rotation.x=-.5;j.in.scale.setScalar(.95);j.in.userData.anim(t+j.ph)} for(const u of G.urchin){u.m.visible=!hide&&G.scene!=='menu';u.m.position.set(u.x,.18,u.y);u.m.rotation.x=-.5;u.in.scale.setScalar(1.05+Math.sin(t*2.4+u.ph)*.04)}
  const sh=G.shield&&!menu; shield.visible=!!sh; if(sh){const u=SHIELD-G.shield,k=Math.min(1,u*5);shield.position.copy(sharkM.position);shield.scale.setScalar((.6+.4*k)*(1+Math.sin(t*5)*.03));shield.material.uniforms.on.value=G.shield<1.3?.45+.55*(Math.sin(t*16)>0?1:0):1}
  ring.visible=!!target&&G.mode==='play';if(target){ring.position.set(target.x,.1,target.y);ring.scale.setScalar(1+Math.sin(t*6)*.12)} }
function draw(){ pose(); if(G.scene==='menu')return; const s=G.shark,menu=false,t=G.t,k=G.shake*.02; const act=menu?[]:[{x:s.x,y:.3,z:s.y,r:.27},...G.jelly.map(j=>({x:j.x,y:.3,z:j.y,r:.17})),...G.fish.filter(f=>!f.eat).map(f=>({x:f.x,y:.3,z:f.y,r:.15})),...G.urchin.map(u=>({x:u.x,y:.2,z:u.y,r:.17}))];
  const li=menu?[[cols/2,.9,1.3,2.2,[.5,1,1.3]]]:[[s.x,.75,s.y,G.shield?2.1:1.7,G.shield?[1.7,1.35,.6]:[.55,1.05,1.3]],...G.jelly.map(j=>[j.x,.45,j.y,1.3,[.9,.25,1.3]])]; if(!act.length)act.push({x:cols/2,y:-9,z:1,r:.1});
  render(t,{hurt:G.hurt*.5,shake:k?[Math.sin(t*61)*k,Math.sin(t*73)*k]:null,actors:act,lights:li,wob:calm?0:menu?.0009:.0007}); }
function tick(dt){ G.t+=dt;G.hurt=Math.max(0,G.hurt-dt*1.6);G.shake=Math.max(0,G.shake-dt); if(G.mode==='play')update(dt); for(const q of pops){q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vx*=.96;q.vz*=.96;q.l-=dt*1.1}for(let i=pops.length;i--;)if(pops[i].l<=0)pops.splice(i,1); }
// счётчик скорости: включается в настройках
const GPU=(()=>{try{const g=R.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return String(g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)).replace(/^ANGLE \(|\)$/g,'').replace(/Direct3D.*|OpenGL.*/,'').slice(0,60)}catch{return'?'}})(), SOFT=/swiftshader|llvmpipe|basic render|software/i.test(GPU);
let mN=0,mT=0,mW=0; function meter(ms){ if(!opt.fps)return; mN++;mT+=ms;mW=Math.max(mW,ms); if(mT<700)return; $('fps').textContent=`${Math.round(1000*mN/mT)} к/с, худший кадр ${Math.round(mW)} мс\nкартинка ${qi+1} из ${STEPS.length}, ${cv.width}×${cv.height}\n${GPU}${SOFT?'\nВидеокарта в браузере выключена!':''}`;mN=mT=mW=0 }
let last=0, dirty=0; const redraw=()=>{dirty=3};
function frame(now){ const raw=now-last,dt=Math.min(.04,raw/1000||.016);last=now;
  if(!prepDone&&G.scene==='menu')prepare(goLv===null?3:28); if(goLv!==null&&prepDone&&now-goT>120)begin();
  if(BK.on){bakeStep();dirty=3;if(BK.on&&BK.i>=9&&performance.now()-bakeT>1300)bakeEnd();if(!BK.on){cv.hidden=false;$('bg').hidden=true;cv.classList.remove('dim')}}
  if(G.mode==='load'&&!BK.on&&G.scene==='level'&&performance.now()-G.loadT>800)ready();
  if(G.scene==='level'&&!BK.on){ const live=G.mode==='play'||G.mode==='load'||!MENU()&&G.mode!=='pause'; if(live||dirty>0){dirty--;tick(live?dt:0);if(!lost)draw()} knob(); if(G.mode==='play')watch(raw) } meter(raw); // под меню и паузой картинка стоит, процессор отдыхает
  music(); requestAnimationFrame(frame); }

// ---------- экран, кнопки, звук ----------
const MENU=()=>!$('card').hidden; let act=()=>play(0), lost=false;
function show(t,msg,btns,m='',kind=''){ // один экран: заголовок, текст и кнопки, первая кнопка главная
  mood=m;$('ttl').textContent=t;$('msg').textContent=msg;$('msg').hidden=!msg;$('rules').hidden=kind!=='home';$('opts').hidden=kind!=='opts';$('card').dataset.k=kind; act=btns[0][1];$('go').textContent=btns[0][0];
  $('more').replaceChildren(...btns.slice(1).map(([n,f])=>{const b=document.createElement('button');b.textContent=n;b.onclick=()=>{sound('tap');f()};return b})); $('card').hidden=false;$('card').scrollTop=0;document.body.className='menu';$('go').focus({preventScroll:true}); if(kind!=='pause'){if(G.mode!=='pause'){pops.length=0;target=null}cast()} redraw(); }
function cast(){ // акула и рыбки на экранах с кнопками: готовые картинки, двигает их сам браузер
  const w=look2.night?'night':'day',sad=mood==='sad',home=G.scene==='menu',r=$('hero').getBoundingClientRect(),c=$('cast'),I=(e,n)=>{const s=`img/cast-${n}-${w}.webp`;if(e.getAttribute('src')!==s)e.src=s}; if(!r.width)return;
  c.className=(home?'home ':'')+(sad?'sad':''); c.style.setProperty('--u',Math.round(home?Math.min(r.width/1.75,r.height/.8):Math.min(r.width/1.15,r.height/.98))+'px'); I($('cS'),(sad?'sad-':'shark-')+look2.skin); if(home)for(let i=0;i<3;i++)I($('cF'+i),'fish'+i); }
function home(){ clearTimeout(timer);G.mode='menu';$('intro').hidden=true;cv.classList.remove('dim');if(G.scene!=='menu')scene('menu'); const lv=saved(); show('Акула в лабиринте','',lv?[['Продолжить: уровень '+(lv+1),()=>play(lv)],['Начать сначала',()=>play(0)],['Настройки',()=>options(home)]]:[['Играть',()=>play(0)],['Настройки',()=>options(home)]],'','home'); }
function resume(){ G.mode='play';$('card').hidden=true;document.body.className='';acc=[];warm=20 }
function paused(){ G.mode='pause';show('Пауза','Акула ждёт тебя',[['Продолжить',resume],['Уровень сначала',()=>play(G.lv)],['Настройки',()=>options(paused)],['Главное меню',home]],'','pause') }
function options(back){ show('Настройки','',[['Готово',back]],'','opts') }
function pause(){ if(G.mode==='play'&&!G.won&&G.lives>0)paused();else if(G.mode==='pause')$('opts').hidden?resume():paused();else if(!$('card').hidden&&!$('opts').hidden)home(); }
let kn=''; function knob(){ // кнопка щита: светится, пока щит работает, потом заряжается по кругу
  if(G.scene==='menu')return; const on=G.shield>0,p=on?G.shield/SHIELD:1-G.cool/SHIELD_WAIT,q=Math.round(p*60),n=on?Math.ceil(G.shield):G.cool?Math.ceil(G.cool):0,k=on+'|'+q; if(k===kn)return;kn=k; const b=$('shield');b.style.setProperty('--p',q/60);b.className=on?'on':G.cool?'wait':'';$('shn').textContent=n||'';b.setAttribute('aria-label',on?'Щит работает':G.cool?'Щит заряжается':'Включить щит'); }
function hud(){ $('lives').innerHTML=Array.from({length:LIVES},(_,i)=>`<svg viewBox="0 0 24 24" class="${i<G.lives?'':'off'}"><path d="M12 21C-6 10 5-1 12 6c7-7 18 4 0 15Z"/></svg>`).join('');$('lives').setAttribute('aria-label','Жизни: '+G.lives);$('cnt').textContent=G.fish.filter(f=>!f.eat).length;$('lvl').textContent='Уровень '+(G.lv+1); }
let AC,out,mus,sea,beat=0,nextT=0,nextB=0; const opt={music:true,sfx:true,pic:'auto',fps:false}; try{if(localStorage.sharkMute==='1')opt.music=opt.sfx=false;Object.assign(opt,JSON.parse(localStorage.sharkOpt||'{}'))}catch{}
function audio(){ // включается от первого касания: так требует iPad
  if(!AC){try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{} AC=new(window.AudioContext||window.webkitAudioContext)();out=AC.createGain();out.gain.value=0;const cp=AC.createDynamicsCompressor();out.connect(cp).connect(AC.destination);mus=AC.createGain();mus.gain.value=.5;mus.connect(out);
    const e=AC.createDelay(1),fb=AC.createGain(),lp=AC.createBiquadFilter();e.delayTime.value=.36;fb.gain.value=.38;lp.frequency.value=1500;mus.connect(e);e.connect(lp).connect(fb).connect(e);lp.connect(out); // подводное эхо
    const n=AC.createBuffer(1,AC.sampleRate*6,AC.sampleRate),d=n.getChannelData(0);let v=0;for(let i=0;i<d.length;i++){v=v*.985+(Math.random()*2-1)*.05;d[i]=v}for(let i=0,k=AC.sampleRate/2;i<k;i++)d[d.length-k+i]=d[d.length-k+i]*(1-i/k)+d[i]*(i/k); // шум моря
    const src=AC.createBufferSource(),f=AC.createBiquadFilter(),g=AC.createGain(),o=AC.createOscillator(),og=AC.createGain();src.buffer=n;src.loop=true;src.loopStart=.5;f.type='lowpass';f.frequency.value=420;g.gain.value=.55;o.frequency.value=.11;og.gain.value=.25;o.connect(og).connect(g.gain);sea=AC.createGain();src.connect(f).connect(g).connect(sea).connect(out);src.start();o.start() }
  nyamLoad(); if(AC.state!=='running')AC.resume();out.gain.setTargetAtTime(1,AC.currentTime,.05);sea.gain.setTargetAtTime(opt.music?1:0,AC.currentTime,.1) }
function tone1(a,b,q,d,type,vol,to){const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.setValueAtTime(a,q);o.frequency.exponentialRampToValueAtTime(b,q+d);g.gain.setValueAtTime(.0001,q);g.gain.exponentialRampToValueAtTime(vol,q+Math.min(.02,d/4));g.gain.exponentialRampToValueAtTime(.0001,q+d);o.connect(g).connect(to||out);o.start(q);o.stop(q+d+.02)}
// спокойная мелодия и пузырьки, ноты считаются на ходу
const CH=[[220,277.2,329.6,440],[185,220,277.2,370],[146.8,220,293.7,370],[164.8,246.9,329.6,415.3]],ARP=[0,2,1,3,2,1,3,2];
function music(){ if(!AC||!opt.music||AC.state!=='running')return;const now=AC.currentTime;if(nextT<now)nextT=now+.06;while(nextT<now+.35){const c=CH[(beat>>3)%4];if(beat%8===0){tone1(c[0]/2,c[0]/2,nextT,2.3,'sine',.2,mus);tone1(c[1],c[1],nextT,2.2,'triangle',.035,mus)}if((beat*7)%5)tone1(c[ARP[beat%8]]*2,c[ARP[beat%8]]*2,nextT,.55,'sine',.09,mus);beat++;nextT+=G.mode==='play'?.29:.34}
  if(now>nextB){nextB=now+1.2+Math.random()*3;for(let i=0;i<2+Math.random()*3;i++){const f=350+Math.random()*500;tone1(f,f*1.9,now+i*.09,.08,'sine',.05)}} }
// «ням-ням-ням»: голос записан вами, лежит в файле nyam.mp3
let nyamRaw=null,nyam=null,nyamNow=null; fetch('nyam.mp3').then(r=>r.ok?r.arrayBuffer():null).then(b=>{nyamRaw=b;if(AC)nyamLoad()}).catch(()=>{});
function nyamLoad(){ if(!nyamRaw||nyam)return;const b=nyamRaw;nyamRaw=null;AC.decodeAudioData(b,x=>{nyam=x},()=>{}) }
function sayNyam(){ if(nyamNow)try{nyamNow.stop()}catch{} const s=AC.createBufferSource(),g=AC.createGain();s.buffer=nyam;g.gain.value=.85;s.connect(g).connect(out);s.start();nyamNow=s; mus.gain.cancelScheduledValues(AC.currentTime);mus.gain.setTargetAtTime(.18,AC.currentTime,.03);mus.gain.setTargetAtTime(.5,AC.currentTime+nyam.duration,.25) } // музыка на секунду тише, чтобы голос было слышно
function sound(n){ if(TEST)return;try{audio();if(!opt.sfx)return;if(n==='eat'&&nyam)return sayNyam();const q=AC.currentTime,N={eat:[[300,140,.09,'square'],[260,120,.09,'square',.1],[520,900,.14,'sine',.2]],hurt:[[320,80,.35,'sawtooth'],[500,250,.2,'triangle',.05]],win:[[523,523,.16,'triangle'],[659,659,.16,'triangle',.13],[784,784,.16,'triangle',.26],[1047,1047,.5,'triangle',.39]],lose:[[392,370,.25,'triangle'],[330,310,.25,'triangle',.25],[262,180,.6,'triangle',.5]],tap:[[600,760,.08,'sine']],shield:[[330,660,.22,'triangle'],[495,990,.3,'triangle',.1],[1320,1760,.35,'sine',.2]],off:[[700,300,.3,'sine']],ready:[[880,880,.1,'sine'],[1175,1175,.22,'sine',.1]],boing:[[240,520,.16,'sine'],[520,300,.14,'sine',.12]]}[n];
  for(const [a,b,d,type,w=0] of N)tone1(a,b,q+w,d,type,type==='triangle'||type==='sine'?.32:.12)}catch{} }
$('pause').onclick=()=>{sound('tap');pause()};$('go').onclick=()=>{sound('tap');act()};$('shield').onclick=useShield;
// палец: акула плывёт за ним и сама обходит стены
const ray=new THREE.Raycaster(), plane=new THREE.Plane(v3(0,1,0),-.25), hit=v3(); const aim=e=>{if(G.mode!=='play')return;ray.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam);if(ray.ray.intersectPlane(plane,hit)){const m=WALL+BODY+.01;target={x:Math.max(m,Math.min(cols-m,hit.x)),y:Math.max(m,Math.min(rows-m,hit.z))}}};
addEventListener('pointerdown',()=>{if(!TEST)try{audio()}catch{}},true);addEventListener('pointerup',()=>{if(AC&&AC.state!=='running'&&!document.hidden)AC.resume()},true);
let pid=null; cv.addEventListener('pointerdown',e=>{pid=e.pointerId;try{cv.setPointerCapture(pid)}catch{}aim(e)});cv.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.pointerId===pid)aim(e)});
for(const n of['gesturestart','dblclick','contextmenu'])document.addEventListener(n,e=>e.preventDefault());document.addEventListener('touchmove',e=>{if(e.target===cv)e.preventDefault()},{passive:false});
const KEY={ArrowUp:'U',KeyW:'U',ArrowDown:'D',KeyS:'D',ArrowLeft:'L',KeyA:'L',ArrowRight:'R',KeyD:'R'};
addEventListener('keydown',e=>{if(KEY[e.code]&&G.mode==='play'){keys[KEY[e.code]]=true;e.preventDefault()}else if((e.code==='Escape'||e.code==='KeyP')&&!e.repeat)pause();else if(e.code==='Space'&&G.mode==='play'){e.preventDefault();useShield()}});addEventListener('keyup',e=>{if(KEY[e.code])keys[KEY[e.code]]=false});addEventListener('blur',()=>{keys={}});
const pause0=()=>{if(G.mode==='play')pause()}; document.addEventListener('visibilitychange',()=>{if(document.hidden){pause0();AC?.suspend()}else{AC?.resume();redraw()}});
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;setTimeout(()=>location.reload(),300)});

// ---------- меню ----------
function buildMenu(){ const B=(p,html,k,f,l)=>{const b=document.createElement('button');b.innerHTML=html;b.dataset.k=k;if(l)b.setAttribute('aria-label',l);b.onclick=f;$(p).append(b)};
  for(const k of Object.keys(SHARKS))B('skins',`<img src="img/shark-${k}.webp" alt="">`,k,()=>choice(k,look2.night),SHARKS[k][0]+' акула');
  B('worlds','День',false,()=>choice(look2.skin,false));B('worlds','Ночь',true,()=>choice(look2.skin,true));
  for(const [p,k] of [['oMusic','music'],['oSfx','sfx'],['oFps','fps']])for(const [n,v] of [['Вкл',true],['Выкл',false]])B(p,n,v,()=>setOpt(k,v));
  for(const [n,v] of [['Сама решит','auto'],['Красивая','high'],['Быстрая','low']])B('oPic',n,v,()=>setOpt('pic',v)); marks(); }
const marks=()=>{$('fps').hidden=!opt.fps;for(const [p,v] of [['skins',look2.skin],['worlds',look2.night],['oMusic',opt.music],['oSfx',opt.sfx],['oPic',opt.pic],['oFps',opt.fps]])for(const b of $(p).children)b.setAttribute('aria-pressed',b.dataset.k===String(v))};
function setOpt(k,v){ opt[k]=v; try{localStorage.sharkOpt=JSON.stringify(opt);localStorage.removeItem('sharkMute')}catch{} if(k==='pic')usePic();marks();sound('tap');if(AC)audio(); }
function usePic(){ if(Q.has('q'))return; autoQ=opt.pic==='auto'; if(!autoQ)setQ(opt.pic==='high'?0:4) }
function choice(k,n,quiet){ const nk=k!==look2.skin||!sharkM,nn=n!==NIGHT; look2={skin:k,night:n};NIGHT=n; if(nk)skin(k); if(nn&&!quiet){if(G.scene==='level')cv.classList.add('dim');bake()}else dress(); marks();$('stage').classList.toggle('night',n); if(MENU())cast();redraw(); if(!quiet){sound('tap');try{localStorage.sharkLook3=k+' '+(n?1:0)}catch{}} }
let rt=0; const resized=()=>{ setQ(qi); if(!TEST&&G.scene==='level')cv.hidden=true; if(G.scene==='level'&&cols!==rows&&(innerWidth>innerHeight)!==(cols>rows)){flip();scene('level')}else bake(); if(MENU())cast();redraw() };
function boot(d){ let l=[];try{l=(localStorage.sharkLook3||'').split(' ')}catch{} buildMenu();setQ(qi);usePic(); const k=Q.get('skin')||l[0]; choice(SHARKS[k]?k:'blue',Q.has('night')||l[1]==='1',true);
  if(LEVELS[d?.lv]&&d.lv)save(d.lv); home(); $('load').hidden=true;$('go').hidden=$('more').hidden=false; addEventListener('resize',()=>{clearTimeout(rt);rt=setTimeout(resized,150)}); if(!TEST){requestAnimationFrame(frame);setTimeout(()=>{for(const a of['day','night'])for(const b of 'wh')new Image().src=`img/menu-${a}-${b}.webp`},1500)} }
const hot=window.claude?.hot; hot?.snapshot?.(()=>({lv:saved()})); setTimeout(()=>hot?.ready?hot.ready(boot):boot(hot?.data),30);
window.GAME={G,LEVELS,play,tick,draw,update,bfs,setQ,choice,flip,useShield,home,pause,options,opt,resized,setTarget:t=>target=t,get act(){return act},clear,at:(x,y)=>{const p=v3(x,.25,y).project(cam);return[(p.x+1)/2*innerWidth,(1-p.y)/2*innerHeight]},info:()=>({calls:R.info.render.calls,tris:R.info.render.triangles,copies:COPIES,bakeTris:TRIS,q:qi,size:cols+'x'+rows})};
