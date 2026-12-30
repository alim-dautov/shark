// Графика: материалы, вода и проходы кадра.
const SEED=2026, SURF=1.5, WH=.46, NG=12, NB=18;
const rng=s=>()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const v3=(...a)=>new THREE.Vector3(...a), RGB=(r,g,b)=>new THREE.Vector3(r,g,b);
// ---- общие uniform-ы: меняем число, шейдеры не пересобираются
const U={lv:{value:0},tm:{value:0},aoT:{value:null},aoOn:{value:0},res:{value:new THREE.Vector2(1,1)},sunDir:{value:v3(.3,.9,.2).normalize()},
  fogC:{value:RGB(.02,.38,.5)},fogNF:{value:new THREE.Vector2(1.6,10)},absb:{value:RGB(.3,.13,.1)},fogLo:{value:RGB(.01,.1,.16)},fogHi:{value:RGB(.1,.45,.52)},fogSun:{value:RGB(.5,.6,.5)},
  gp:{value:Array.from({length:NG},()=>new THREE.Vector4())},gc:{value:Array.from({length:NG},()=>v3())},blob:{value:Array.from({length:NB},()=>new THREE.Vector4(0,-9,0,.1))},glow:{value:0},caus:{value:.5},uCau:{value:0},uAmb:{value:1},cT:{value:null},stT:{value:null},stM:{value:new THREE.Matrix4()},rim:{value:v3()}};
const GL=`
uniform float lv,tm,aoOn,glow,caus,uCau,uAmb;uniform vec3 rim;uniform sampler2D cT,stT;uniform mat4 stM;uniform vec2 res,fogNF;uniform vec3 sunDir,fogC,absb,fogLo,fogHi,fogSun;uniform sampler2D aoT;uniform vec4 gp[${NG}];uniform vec3 gc[${NG}];uniform vec4 blob[${NB}];
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.03+7.)*.27+vn(p*4.1+3.)*.15+vn(p*8.3)*.08;}
float ca(vec2 a){return texture2D(cT,a/6.2832).r*1.5;}
float upk(vec4 e){return dot(e,vec4(255./256.)/vec4(16777216.,65536.,256.,1.));}
float stSh(vec3 p){vec4 c=stM*vec4(p,1.);vec3 q=c.xyz/c.w;float s=0.;for(int i=0;i<4;i++){vec2 o=(vec2(mod(float(i),2.),floor(float(i)*.5))-.5)*.004;s+=step(q.z-.003,upk(texture2D(stT,q.xy+o)));}return s*.25;}
float caGen(vec2 a){vec2 p=mod(a,6.2832)-250.,i=p;float c=1.;for(int n=0;n<4;n++){float q=tm*.5*(1.-3.5/float(n+1));i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));c+=1./length(vec2(p.x/(sin(i.x+q)/.005),p.y/(cos(i.y+q)/.005)));}c/=4.;c=1.17-pow(c,1.4);return min(pow(abs(c),8.),1.4);}
vec3 waterCol(vec3 d){float u=smoothstep(-.35,.75,d.y);return mix(fogLo,fogHi,u*u)+fogSun*pow(max(dot(d,sunDir),0.),7.);}
vec3 water(vec3 c,vec3 p){vec3 d=p-cameraPosition;float L=length(d);d/=L;if(d.y<-.02)L=min(L,max(0.,(${SURF.toFixed(2)}-p.y)/-d.y));
  if(uCau>.5)L*=.22;float ym=max(.0,(p.y+cameraPosition.y)*.5);vec3 T=exp(-absb*L*(.75+.7*exp(-ym*1.8)));return c*T+waterCol(d)*(1.-T)*uAmb;}
`;
const KIND={ // подробности поверхностей: включаются на LEVEL 2
  coral:`if(lv>1.5){float n=vn(oq*38.),m=vn(oq*90.);diffuseColor.rgb*=mix(.38,1.12,smoothstep(-.02,.13,oq.y))*(.72+.42*n+.2*step(.62,m));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.58,.46),smoothstep(.55,.9,vn(wq*5.))*.3);}`,
  wall:`{float big=vn(wq*1.3),mid=fbm(wq*3.1+4.);vec3 crust=mix(vec3(.95,.2,.15),vec3(.62,.15,.42),smoothstep(.35,.7,vn(wq*.9+9.)));crust=mix(crust,vec3(.95,.42,.1),smoothstep(.58,.8,vn(wq*1.7+20.)));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*2.9*crust+crust*.2,smoothstep(.2,.5,mid)*.95);diffuseColor.rgb*=.62+.75*big;
    float dust=smoothstep(.12,.0,wq.y+.1*mid-.05)+.2*smoothstep(.55,.95,normalize(wn).y)*mid;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.38,.27),clamp(dust,0.,.85));}`,
  sand:`{float big=vn(wq*vec3(.7,1.,.7)),m=vn(wq*2.7);diffuseColor.rgb*=.68+.55*big;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.17,.1),smoothstep(.6,.85,m)*.4);}`,
  shark:`{float n=fbm(oq*vec3(11.,16.,16.)),f=vn(oq*vec3(60.,90.,90.));float back=smoothstep(-.02,.09,oq.y);diffuseColor.rgb*=.8+.36*n;diffuseColor.rgb*=mix(1.,.55+.45*smoothstep(.22,.02,oq.y),.75*back);diffuseColor.rgb*=.9+.2*f;
    float spot=smoothstep(.7,.76,vn(oq*vec3(26.,30.,30.)+4.))*back;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.75+.02,spot*.55);
    vec2 q=oq.xy-vec2(-.06,.1);float sc=smoothstep(.006,.001,abs(q.y-q.x*.55))*step(abs(q.x),.075)+smoothstep(.005,.001,abs(q.y+.03-q.x*.5))*step(abs(q.x-.01),.055);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.62,.64),sc*.6*step(0.,oq.z));}`,
  dfin:`{diffuseColor.rgb*=.7+.45*fbm(oq*vec3(16.,16.,16.));}`,
  fin:`{diffuseColor.rgb*=.7+.45*fbm(oq*vec3(16.,16.,16.));}`,
  toy:``, tent:``, fish:`{float s=vn(oq*vec3(70.,70.,20.));diffuseColor.rgb*=.86+.24*s;}`};
function fx(m,kind='toy',sway=0){
  m.customProgramCacheKey=()=>'fx'+kind+sway;
  m.onBeforeCompile=h=>{ Object.assign(h.uniforms,U);
    h.vertexShader=h.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wq,oq,wn;uniform float tm;').replace('#include <begin_vertex>',`#include <begin_vertex>
      oq=position;vec3 on=normal;${/shark|dfin/.test(kind)?`{float w=smoothstep(.12,-.42,position.x);transformed.z+=sin(tm*9.+position.x*5.-1.2)*w*.045;}`:''}${kind==='tent'?`{float s=clamp(-position.y-.03,0.,.3);transformed.x+=sin(tm*3.+position.y*16.+position.x*22.)*s*.32;transformed.z+=cos(tm*2.4+position.y*13.+position.z*20.)*s*.26;}`:''}${sway?`{vec3 io=vec3(0.);
#ifdef USE_INSTANCING
io=instanceMatrix[3].xyz;
#endif
float s=position.y*position.y;transformed.x+=sin(tm*1.5+io.x*3.+io.z*2.+position.y*5.)*s*${sway.toFixed(2)};transformed.z+=cos(tm*1.2+io.z*4.+position.y*4.)*s*${(sway*.7).toFixed(2)};}`:''}
      vec4 ww=vec4(transformed,1.);
#ifdef USE_INSTANCING
ww=instanceMatrix*ww;on=mat3(instanceMatrix)*on;
#endif
wq=(modelMatrix*ww).xyz;wn=mat3(modelMatrix)*on;`);
    const begin=THREE.ShaderChunk.lights_fragment_begin.replace(/getDirectionalLightInfo\([^;]*;/,x=>x+'directLight.color*=sunK;');
    h.fragmentShader=h.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wq,oq,wn;\n'+GL)
     .replace('#include <color_fragment>','#include <color_fragment>\n'+KIND[kind])
     .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      ${/coral|shark|fin/.test(kind)?`if(lv>1.5){float bh=${kind==='coral'?'vn(oq*70.)*.0032+vn(oq*26.)*.004':'fbm(oq*16.)*.0022'};vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,normal),r2=cross(normal,sx);float dt=dot(sx,r1)*faceDirection;normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(bh)*r1+dFdy(bh)*r2));}`:''}`)
     .replace('#include <lights_fragment_begin>',`float cau=ca(vec2(wq.x+wq.y*.5,wq.z+wq.y*.6)*(lv<2.5?4.2:3.3));float sunK=uCau>.5?(.5+cau*2.6*caus)*(wq.y<.7?mix(1.,stSh(wq),.7):1.):1.;\n`+begin+`
      if(glow>.001){for(int i=0;i<${NG};i++){vec3 d=gp[i].xyz-wq;float r2=dot(d,d),R=gp[i].w,a=max(0.,1.-r2/(R*R));if(a>0.){vec3 l=(viewMatrix*vec4(d/sqrt(r2+1e-5),0.)).xyz;float nl=dot(normal,l)*.65+.35;reflectedLight.directDiffuse+=diffuseColor.rgb*gc[i]*glow*uAmb*max(nl,0.)*a*a/(r2*6.+.12);}}}`)
     .replace('#include <aomap_fragment>',`#include <aomap_fragment>
      totalEmissiveRadiance*=uAmb;reflectedLight.indirectDiffuse*=uAmb;reflectedLight.indirectSpecular*=uAmb;if(uCau>.5)totalEmissiveRadiance+=rim*pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5)*(.35+.65*smoothstep(-.3,.8,wn.y));
      if(lv>3.5){float g=aoOn>.5?texture2D(aoT,gl_FragCoord.xy/res).r:1.;float b=1.;for(int i=0;i<0;i++){vec3 d=wq-blob[i].xyz;if(d.y<-.02)b*=1.-.75*exp(-dot(d.xz,d.xz)/(blob[i].w*blob[i].w))*exp(d.y*1.6);}g*=mix(b,1.,.15);reflectedLight.indirectDiffuse*=g;reflectedLight.indirectSpecular*=g;}`)
     .replace('#include <fog_fragment>','gl_FragColor.rgb=water(gl_FragColor.rgb,wq);'); };
  return m; }

// ---- бесшовные материалы: цвет, нормали, шероховатость и AO из ОДНОГО поля высот
function* pbrSet(kind,seed,N=512){ // считается по кусочкам, чтобы меню не дёргалось
  const r=rng(seed), P=(per)=>{const t=new Float32Array(per*per).map(()=>r());return(x,y)=>{x*=per;y*=per;const i=Math.floor(x),j=Math.floor(y);let a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const g=(u,v)=>t[(v%per+per)%per*per+(u%per+per)%per];return(g(i,j)*(1-a)+g(i+1,j)*a)*(1-b)+(g(i,j+1)*(1-a)+g(i+1,j+1)*a)*b}};
  const ns=[4,8,16,32,64,128].map(P), fb=(x,y,a=0,b=6)=>{let s=0,k=.5,w=0;for(let i=a;i<b;i++){s+=ns[i](x,y)*k;w+=k;k*=.52}return s/w};
  const cells=(per)=>{const p=Array.from({length:per*per},()=>[r(),r()]);return(x,y)=>{x*=per;y*=per;const i=Math.floor(x),j=Math.floor(y);let d=9,e=9;for(let v=-1;v<2;v++)for(let u=-1;u<2;u++){const q=p[((j+v)%per+per)%per*per+((i+u)%per+per)%per],a=i+u+q[0]-x,b=j+v+q[1]-y,m=a*a+b*b;if(m<d){e=d;d=m}else if(m<e)e=m}return[Math.sqrt(d),Math.sqrt(e)]}}, W1=cells(9), W2=cells(30);
  const H=new Float32Array(N*N), C=new Uint8ClampedArray(N*N*4), NM=new Uint8ClampedArray(N*N*4), RA=new Uint8ClampedArray(N*N*4);
  for(let y=0;y<N;y++){if(y%6===0)yield;for(let x=0;x<N;x++){const u=x/N,v=y/N,f=fb(u,v),i=y*N+x; if(kind==='rock'){const wx=u+.05*fb(v,u,0,3),wy=v+.05*fb(u,v,1,4),[a,b]=W1(wx,wy),[c]=W2(u,v);H[i]=f*1.15+Math.min(.2,(b-a)*.5)}else{const w=Math.sin((v*8+.55*Math.sin(u*TAU)*.5+fb(u,v,0,3)*1.5)*TAU);H[i]=.35+.2*(1-Math.abs(w))**1.4+.1*w+fb(u,v,3,6)*.16} }}
  const g=(x,y)=>H[(y+N)%N*N+(x+N)%N], str=kind==='rock'?9:7;
  for(let y=0;y<N;y++){if(y%16===0)yield;for(let x=0;x<N;x++){const i=y*N+x,k=i*4,h=H[i]; let dx=(g(x-1,y)-g(x+1,y))*str,dy=(g(x,y+1)-g(x,y-1))*str*-1,l=1/Math.hypot(dx,dy,1); NM[k]=127.5+127.5*dx*l;NM[k+1]=127.5-127.5*dy*l;NM[k+2]=127.5+127.5*l;NM[k+3]=255;
    const av=(g(x-7,y)+g(x+7,y)+g(x,y-7)+g(x,y+7)+g(x-4,y-4)+g(x+4,y+4)+g(x-4,y+4)+g(x+4,y-4))/8, ao=Math.max(.25,Math.min(1,1-(av-h)*2.6)); RA[k]=ao*255;RA[k+1]=255*(kind==='rock'?.94-.25*h:.95);RA[k+2]=0;RA[k+3]=255;
    const gr=ns[5](x/N,y/N); let c=kind==='rock'?[150+90*(h-.5),140+88*(h-.5),122+80*(h-.5)]:[196+60*(h-.5)+34*(gr-.5),184+58*(h-.5)+34*(gr-.5),150+50*(h-.5)+30*(gr-.5)]; for(let q=0;q<3;q++)C[k+q]=c[q]*(.7+.3*ao);C[k+3]=255}}
  const T=(d,srgb)=>{const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t}, ra=T(RA);
  return{map:T(C,1),normalMap:T(NM),roughnessMap:ra,aoMap:ra,roughness:1,metalness:0};
}

// ---- проходы на весь экран
function makePost(R){
  const HF=THREE.HalfFloatType, rt=(w,h,o={})=>new THREE.WebGLRenderTarget(w,h,{type:HF,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:false,...o});
  const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1), sc=new THREE.Scene(), g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)); g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,2,0,0,2],2)); const tri=new THREE.Mesh(g); tri.frustumCulled=false; sc.add(tri);
  const fs=(f,u)=>new THREE.ShaderMaterial({uniforms:u,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'precision highp float;varying vec2 u;\n'+f,depthTest:false,depthWrite:false,toneMapped:false});
  const run=(m,t)=>{tri.material=m;R.setRenderTarget(t);R.render(sc,cam)}, un=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{value:v}]));
  const DEPTH=`uniform sampler2D dT;uniform mat4 iP;vec3 vp(vec2 q){vec4 c=iP*vec4(vec3(q,texture2D(dT,q).r)*2.-1.,1.);return c.xyz/c.w;}\n`, IGN='float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\n';
  const m={
   ao:fs(DEPTH+IGN+`uniform sampler2D nT;uniform vec2 px;uniform float pk;
    float gtao(vec3 P,vec3 N,float rad,float jit,float jr){vec3 Vd=normalize(-P);float s=min(rad*pk/-P.z,.25);if(s<px.y)return 1.;float vis=0.;for(int i=0;i<3;i++){float ph=(float(i)+jit)*1.0472;vec2 om=vec2(cos(ph),sin(ph));vec3 dv=vec3(om,0.),od=dv-dot(dv,Vd)*Vd,ax=cross(od,Vd);ax/=max(length(ax),1e-4);vec3 pn=N-ax*dot(N,ax);float pl=length(pn);float sg=sign(dot(od,pn)),cn=clamp(dot(pn,Vd)/max(pl,1e-4),0.,1.),n=sg*acos(cn);
      float h0=-1.,h1=-1.;for(int j=0;j<6;j++){float t=(float(j)+jr)/6.;t=t*t*.92+.03;vec2 o=om*t*s*vec2(px.x/px.y,1.);vec3 a=vp(u+o)-P,b=vp(u-o)-P;float la=length(a),lb=length(b);h1=max(h1,mix(-1.,dot(a/la,Vd),clamp(1.6-1.6*la/rad,0.,1.)));h0=max(h0,mix(-1.,dot(b/lb,Vd),clamp(1.6-1.6*lb/rad,0.,1.)));}
      float a0=n+max(-acos(clamp(h0,-1.,1.))-n,-1.5708),a1=n+min(acos(clamp(h1,-1.,1.))-n,1.5708);vis+=pl*.25*(cn+2.*a0*sin(n)-cos(2.*a0-n)+cn+2.*a1*sin(n)-cos(2.*a1-n));}return clamp(vis/3.,0.,1.);}
    void main(){float z=texture2D(dT,u).r;if(z>.9999){gl_FragColor=vec4(1.);return;}vec3 P=vp(u),N=normalize(texture2D(nT,u).xyz*2.-1.);float j=ign(gl_FragCoord.xy),k=ign(gl_FragCoord.yx+17.);float a=gtao(P,N,.32,j,k),b=gtao(P,N,.05,k,j);gl_FragColor=vec4(vec3(pow(a,2.3)*mix(1.,b*b,.85)),1.);}`,un({dT:null,nT:null,iP:new THREE.Matrix4(),px:new THREE.Vector2(),pk:1})),
   blur:fs(DEPTH+`uniform sampler2D t;uniform vec2 d;uniform float sh;void main(){float z=vp(u).z;vec4 s=vec4(0.);float w=0.;for(int i=-4;i<=4;i++){vec2 q=u+d*float(i);float k=exp(-float(i*i)*.09)*exp(-abs(vp(q).z-z)*sh/(1.+abs(z)*.3));s+=texture2D(t,q)*k;w+=k;}gl_FragColor=s/w;}`,un({t:null,dT:null,iP:new THREE.Matrix4(),d:new THREE.Vector2(),sh:28})),
   caus:fs(GL+'void main(){float c=caGen(u*6.2832);gl_FragColor=vec4(vec3(c/1.5),1.);}',{...U}),
   acc:Object.assign(fs('uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(60.)),k);}',un({t:null,k:1})),{transparent:true}),
   // лучи солнца в воде: четверть размера, восемь шагов
   vol:fs(DEPTH+IGN+GL.replace(/cameraPosition/g,'camP').replace('uniform float lv','uniform vec3 camP;uniform float lv')+`uniform mat4 cW;uniform vec3 sunC;
    void main(){vec3 P=(cW*vec4(vp(u),1.)).xyz,d=P-camP;float L=min(length(d),14.);d=normalize(d);float t0=d.y<-.02?max(0.,(${SURF.toFixed(1)}-camP.y)/d.y):0.;float st=max(0.,L-t0)/8.,t=t0+st*ign(gl_FragCoord.xy);st=min(st,.5);float a=0.;
     for(int i=0;i<8;i++){vec3 p=camP+d*t;vec2 s=p.xz+sunDir.xz/sunDir.y*(${SURF.toFixed(1)}-p.y);float n=vn(vec3(s*1.9,tm*.22))*.65+vn(vec3(s*4.7+3.,tm*.35))*.35;a+=smoothstep(.52,.72,n)*st*exp(-(${SURF.toFixed(1)}-p.y)*.25);t+=st;}gl_FragColor=vec4(sunC*a,1.);}`,{...U,...un({dT:null,iP:new THREE.Matrix4(),cW:new THREE.Matrix4(),sunC:v3(),camP:v3()})}),
   add:fs('uniform sampler2D a,b;uniform float k;void main(){gl_FragColor=vec4(texture2D(a,u).rgb+texture2D(b,u).rgb*k,1.);}',un({a:null,b:null,k:1})),
   bright:fs('uniform sampler2D t;uniform vec2 px;void main(){vec3 s=vec3(0.);float w=0.;for(int y=-1;y<2;y+=2)for(int x=-1;x<2;x+=2){vec3 c=min(texture2D(t,u+px*vec2(x,y)).rgb,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=max(0.,l-1.)/max(l,1e-4);float k=1./(1.+l*.25);s+=c*k;w+=k;}gl_FragColor=vec4(s/w,1.);}',un({t:null,px:new THREE.Vector2()})),
   down:fs('uniform sampler2D t;uniform vec2 px;void main(){vec3 s=texture2D(t,u).rgb*4.;for(int y=-1;y<2;y+=2)for(int x=-1;x<2;x+=2)s+=texture2D(t,u+px*vec2(x,y)).rgb;gl_FragColor=vec4(s/8.,1.);}',un({t:null,px:new THREE.Vector2()})),
   up:fs('uniform sampler2D t,b;uniform vec2 px;uniform float k;void main(){vec3 s=vec3(0.);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)s+=texture2D(t,u+px*vec2(x,y)).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(texture2D(b,u).rgb+s/16.*k,1.);}',un({t:null,b:null,px:new THREE.Vector2(),k:1})),
   fin:fs(`uniform sampler2D t,b,aoT,vT;uniform float lv,bk,ex,tm,dbg,asp,hurt,wob,fade,alp;uniform vec2 shk;vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*v,0.,1.);}
    float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    vec4 tx(vec2 q){vec4 c=texture2D(t,q);if(alp>.5&&c.a>.003)c.rgb/=c.a;return c;}
    void main(){if(dbg>.5){gl_FragColor=vec4(vec3(pow(texture2D(aoT,u).r,1./2.2)),1.);return;}vec2 c=u-.5,uu=clamp(u+shk+wob*vec2(sin(u.y*17.+tm*1.1)+.6*sin(u.y*31.-tm*1.7+u.x*9.),sin(u.x*19.*asp-tm*1.3)+.6*cos(u.x*29.+tm*1.9+u.y*11.)),.001,.999);vec3 o;if(lv>8.5){float r=dot(c,c);vec2 e=c*r*.012*smoothstep(.12,.45,r);o=vec3(tx(uu+e).r,tx(uu).g,tx(uu-e).b);}else o=texture2D(t,uu).rgb;o+=texture2D(vT,uu).rgb;
     if(lv>8.5)o+=texture2D(vT,uu).rgb;o+=texture2D(b,uu).rgb*bk;if(lv>8.5){o=aces(o*ex);float l=dot(o,vec3(.2126,.7152,.0722));vec3 sh=vec3(-.012,.004,.03),hi=vec3(.045,.012,-.03);o+=sh*(1.-smoothstep(0.,.45,l))*smoothstep(0.,.06,l+.02)+hi*smoothstep(.45,1.,l);o=max(mix(vec3(l),o,1.2),0.);o=mix(o,o*o*(3.-2.*o),.45);vec2 v=c*vec2(mix(1.,asp,.4),1.);o*=1.-.3*smoothstep(.2,.75,dot(v,v)*1.5);}
     o=mix(o,vec3(.9,.08,.12),hurt*smoothstep(.12,.6,dot(c,c)*2.));o=clamp(o*fade,0.,1.);o=mix(1.055*pow(o,vec3(1./2.4))-.055,o*12.92,step(o,vec3(.0031308)));if(lv>8.5)o+=(h(gl_FragCoord.xy+fract(tm*7.13)*913.)-.5)*.028*(1.-.5*dot(o,vec3(.333)));float al=alp>.5?texture2D(t,uu).a:1.;gl_FragColor=vec4(o*al,al);}`,un({t:null,b:null,aoT:null,vT:null,wob:0,fade:1,alp:0,shk:new THREE.Vector2(),lv:0,bk:0,ex:1,tm:0,dbg:0,asp:1,hurt:0}))};
  const black=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1); black.needsUpdate=true;
  const white=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1); white.needsUpdate=true;
  const near={minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter}, B={dn:[],up:[]}, kill=(...n)=>n.forEach(k=>{const v=B[k];(Array.isArray(v)?v:[v]).forEach(x=>{x?.depthTexture?.dispose();x?.dispose()})});
  B.cau=new THREE.WebGLRenderTarget(512,512,{minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,depthBuffer:false}); B.cau.texture.anisotropy=4; U.cT.value=B.cau.texture;
  const sizeBake=(w,h)=>{kill('pre','tmp','A','S','ao','ao2');B.pre=rt(w,h,{depthBuffer:true,...near,type:THREE.UnsignedByteType,depthTexture:new THREE.DepthTexture(w,h,THREE.UnsignedIntType)});B.tmp=rt(w,h,{depthBuffer:true});B.A=rt(w,h);B.S=rt(w,h);B.ao=rt(w>>1,h>>1);B.ao2=rt(w>>1,h>>1)};
  const sizeFrame=(w,h,ms)=>{kill('hdr','vol','vol2','dn','up');B.hdr=rt(w,h,{depthBuffer:true,samples:ms});B.vol=rt(w>>2,h>>2);B.vol2=rt(w>>2,h>>2);B.dn=[];B.up=[];let x=w>>2,y=h>>2;for(let i=0;i<5&&Math.min(x,y)>6;i++){B.dn.push(rt(x,y));B.up.push(rt(x,y));x>>=1;y>>=1}};
  return {m,run,sizeBake,sizeFrame,B,black,white};
}
