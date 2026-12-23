(async()=>{
const $=s=>document.querySelector(s),Q=new URLSearchParams(location.search),B=document.body;
const wins=[...document.querySelectorAll('.win')],NW=wins.length,still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const DT=.15,T_READY=3.9+DT,HS=.80; // DT — сдвиг всего, что идёт после капюшона (см. toonrig.py); // HS — масштаб героя в сцене
// шапка каждого окна
wins.forEach(w=>{const b=document.createElement('div');b.className='body';b.append(...w.childNodes);const bar=document.createElement('div');bar.className='bar';bar.innerHTML='<i></i><i></i>';const t=document.createElement('b');t.textContent=w.dataset.title;const o=document.createElement('button');o.type='button';o.className='open';o.innerHTML='<i></i>';o.setAttribute('aria-label','Открыть: '+w.dataset.title);bar.append(o,t);const s=document.createElement('div');s.className='shade';w.append(bar,b,s)});
let T,CSS3DRenderer,CSS3DObject,renderer;
try{T=await import('three');({CSS3DRenderer,CSS3DObject}=await import('three/addons/renderers/CSS3DRenderer.js'));renderer=new T.WebGLRenderer({canvas:$('#scene'),alpha:true,premultipliedAlpha:true,antialias:false,powerPreference:'high-performance'})}
catch(e){console.error(e);document.documentElement.classList.add('plain');B.classList.remove('loading');return}
const V=(x,y,z)=>new T.Vector3(x,y,z),clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*x*(x*(6*x-15)+10)},mix=(a,b,t)=>a+(b-a)*t;
const lowEnd=matchMedia('(pointer: coarse)').matches;

/* ---------- данные героя ---------- */
// герой: локально из assets/hero.js, на сервере из сжатого assets/hero.bin (собирает tools-3d/dist.py)
let meta,raw;if(window.HERO){meta=HERO.meta;raw=Uint8Array.from(atob(HERO.b64),c=>c.charCodeAt(0)).buffer;window.HERO=null}
else try{const r=await fetch($('#heroData').href);if(!r.ok)throw Error('hero '+r.status);const u=new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()),n=new DataView(u.buffer).getUint32(0,true);
 meta=JSON.parse(new TextDecoder().decode(u.subarray(4,4+n)));const src=u.subarray(4+n),out=new Uint8Array(src.length);out.set(src);
 for(const[o,c,ty]of Object.values(meta.arr)){const w=/16$/.test(ty)?2:/32$/.test(ty)?4:1;if(w>1)for(let i=0;i<c;i++)for(let k=0;k<w;k++)out[o+i*w+k]=src[o+k*c+i]}raw=out.buffer}
catch(e){console.error(e);document.documentElement.classList.add('plain');B.classList.remove('loading');return}
const TY={float32:Float32Array,float16:Uint16Array,int16:Int16Array,uint16:Uint16Array,int8:Int8Array,uint8:Uint8Array};
const A=n=>{const[o,l,t]=meta.arr[n];return new TY[t](raw,o,l)};
const NI=meta.ni,NL=meta.nl,FPS=meta.fps,FI=meta.fi;
class Soft{ // поза = среднее + сумма компонент (PCA)
 constructor(n){const m=meta[n];this.n=m.n*m.d;this.k16=m.k16;this.K=m.k16+m.k8;const mu=A(n+'_mu');this.mu=new Float32Array(this.n);for(let i=0;i<this.n;i++)this.mu[i]=mu[i]*m.ms/32767;this.b16=A(n+'_b16');this.b8=A(n+'_b8');this.c=A(n+'_c')}
 eval(f0,f1,u,out){const n=this.n,K=this.K;out.set(this.mu);
  for(let k=0;k<K;k++){let c=mix(this.c[f0*K+k],this.c[f1*K+k],u);if(Math.abs(c)<1.2e-4)continue;const s=k<this.k16;c/=s?32767:127;const b=s?this.b16:this.b8,o=(s?k:k-this.k16)*n;for(let i=0;i<n;i++)out[i]+=b[o+i]*c}}
}
const NP=meta.parts.length,rg=A('rigid'),T_LOOP=meta.tIntro;
function normals(idx,pos,nor,nv){nor.fill(0);for(let i=0;i<idx.length;i+=3){const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3,ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;nor[a]+=x;nor[a+1]+=y;nor[a+2]+=z;nor[b]+=x;nor[b+1]+=y;nor[b+2]+=z;nor[c]+=x;nor[c+1]+=y;nor[c+2]+=z}
 for(let i=0;i<nv*3;i+=3){const l=1/(Math.hypot(nor[i],nor[i+1],nor[i+2])||1);nor[i]*=l;nor[i+1]*=l;nor[i+2]*=l}}

/* ---------- сцена ---------- */
const scene=new T.Scene(),hero=new T.Group(),cam=new T.PerspectiveCamera(22,1,.1,40);scene.add(hero);
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.toneMapping=T.NoToneMapping;renderer.outputColorSpace=T.LinearSRGBColorSpace;renderer.setClearColor(0,1);
// фон: циклорама со светом, запечённым в Cycles
{const prof=A('prof'),pv=A('profv'),n=pv.length,p=[],uv=[],ix=[];for(let i=0;i<n;i++){p.push(-9,prof[i*2+1],prof[i*2],9,prof[i*2+1],prof[i*2]);uv.push(0,pv[i],1,pv[i]);if(i<n-1)ix.push(2*i,2*i+1,2*i+3,2*i,2*i+3,2*i+2)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);
 const t=new T.DataTexture(A('light'),160,160,T.RGBAFormat,T.HalfFloatType);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;
 const m=new T.Mesh(g,new T.MeshBasicMaterial({map:t,side:T.DoubleSide,depthWrite:false}));m.renderOrder=-10;m.frustumCulled=false;scene.add(m)}
let floorSh;const under=o=>Object.assign(o,{transparent:false,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,depthWrite:false});
{const sm_=floorSh=under(new T.ShadowMaterial({opacity:.6}));sm_.onBeforeCompile=q=>{q.vertexShader=q.vertexShader.replace('void main() {','varying vec2 vF;void main() {vF=position.xy;');q.fragmentShader=q.fragmentShader.replace('void main() {','varying vec2 vF;void main() {').replace('#include <tonemapping_fragment>','gl_FragColor.a*=exp(-dot(vF,vF)*1.5);')};const m=new T.Mesh(new T.PlaneGeometry(6,4.2),sm_);m.rotation.x=-Math.PI/2;m.position.y=.001;m.receiveShadow=true;m.renderOrder=-9;scene.add(m)}
const radial=(c,p)=>under(new T.ShaderMaterial({uniforms:{c:{value:new T.Color(...c)},o:{value:1}},vertexShader:'varying vec2 u;void main(){u=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 u;uniform vec3 c;uniform float o;void main(){float d=1.-smoothstep(0.,1.,length(u));gl_FragColor=vec4(c,pow(d,${p})*o);}`}));
const blob=new T.Mesh(new T.PlaneGeometry(1,1),radial([0,0,0],'1.3'));blob.rotation.x=-Math.PI/2;blob.renderOrder=-8;scene.add(blob);
const glow=new T.Mesh(new T.PlaneGeometry(2.6,1.7),radial([.10,.30,.20],'2.2'));glow.material.blendDst=T.OneFactor;glow.rotation.x=-Math.PI/2;glow.position.set(0,.002,.35);glow.renderOrder=-7;scene.add(glow);

// свет: лампы дают форму и тени, софтбоксы для мягких глянцевых бликов живут в карте окружения
const spot=(c,i,p,to,ang,shadow,size=1024)=>{const l=new T.SpotLight(new T.Color(...c),i,0,ang,1,2);l.position.set(...p);l.target.position.set(...to);if(shadow){l.castShadow=true;l.shadow.mapSize.set(size,size);l.shadow.radius=4.5;l.shadow.bias=-.0004;l.shadow.normalBias=.014;l.shadow.camera.near=.5;l.shadow.camera.far=8}scene.add(l,l.target);return l};
const keyL=spot([1,.97,.92],54,[-1.5,2.7,2.5],[0,.5,0],.55,true,lowEnd?1024:2048);
const rimR=spot([.40,.95,.70],34,[1.9,1.7,-1.7],[0,.55,0],.75,true),rimL=spot([.40,.95,.70],20,[-1.9,1.6,-1.6],[0,.55,0],.75,true);
const screen=spot([.55,1.,.76],0,[0,.3,.2],[0,.5,-1],1.25,true);screen.shadow.camera.near=.03;screen.shadow.camera.far=3;screen.shadow.normalBias=.006;screen.shadow.radius=7;
{const es=new T.Scene(),box=(p,to,c,i,w,h)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(...c).multiplyScalar(i),side:T.DoubleSide}));m.position.set(...p);m.lookAt(...to);es.add(m)};
 es.add(new T.Mesh(new T.SphereGeometry(9,24,16),new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 d;void main(){float y=normalize(d).y;gl_FragColor=vec4(mix(vec3(.010,.050,.034),vec3(.030,.075,.058),smoothstep(-.5,.6,y)),1.);}'})));
 box([-1.9,2.5,2.4],[0,.5,0],[1,.98,.95],7,1.5,1.1);box([2.7,1.1,1.7],[0,.5,0],[.8,1,.92],2.2,1.0,1.5);box([2.0,1.4,-1.7],[0,.5,0],[.52,1,.78],15,.5,2.0);box([-2.1,1.3,-1.6],[0,.5,0],[.52,1,.78],9,.5,2.0);box([0,3.2,-.2],[0,0,0],[.9,1,.96],3.5,1.4,.9);
 const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromScene(es,.03).texture;scene.environmentIntensity=1.1;pm.dispose()}

// «аэрограф»: в заломах цвет уходит в глубокий тон, к краю чуть светлее; блики в заломах гаснут
const hx=(h,k=1)=>new T.Color('#'+h).multiplyScalar(k),uUp={value:0};
function toon(o){const{ao=1,...p}=o,m=new T.MeshPhysicalMaterial({clearcoatRoughness:.22,...p});m.onBeforeCompile=s=>{s.uniforms.uUp=uUp;
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float aAO;varying float vAO;'+(o.vertexColors?'attribute vec3 aDeep;varying vec3 vDeep;':'')).replace('#include <begin_vertex>','#include <begin_vertex>\nvAO=aAO;'+(o.vertexColors?'vDeep=aDeep;':''));
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vAO;'+(o.vertexColors?'varying vec3 vDeep;uniform float uUp;':'')).replace('#include <color_fragment>',`#include <color_fragment>
 float ak=smoothstep(.12,.62,vAO);diffuseColor.rgb=mix(${o.vertexColors?'vDeep':'diffuseColor.rgb*.30'},diffuseColor.rgb,ak);${o.vertexColors?'if(vColor.r<-.02&&uUp>.5)discard;diffuseColor.rgb=max(diffuseColor.rgb,vec3(0.));':''}`).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n{float fc=1.-abs(dot(normal,normalize(vViewPosition)));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.15+.028,fc*fc*.5*ak);}').replace('#include <aomap_fragment>',`{float oc=mix(.16,1.,ak);reflectedLight.indirectDiffuse*=oc;reflectedLight.indirectSpecular*=oc*oc;reflectedLight.directSpecular*=mix(.35,1.,ak);
 #ifdef USE_CLEARCOAT
 clearcoatSpecularIndirect*=oc*oc;clearcoatSpecularDirect*=mix(.35,1.,ak);
 #endif
 }`)};m.customProgramCacheKey=()=>'toon'+!!o.vertexColors;return m}
const parts=Object.fromEntries(meta.parts.map((n,i)=>{const g=new T.Group();g.userData.i=i;g.matrixAutoUpdate=false;hero.add(g);return[n,g]}));hero.scale.setScalar(HS);
const solid=(par,g,m,cast=true)=>{const o=new T.Mesh(g,m);o.castShadow=cast;o.receiveShadow=true;o.frustumCulled=false;if(!g.attributes.aAO)g.setAttribute('aAO',new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(1),1));par.add(o);return o};
const std=(r,g,b,ro,me=0,o={})=>new T.MeshStandardMaterial({color:new T.Color(r,g,b),roughness:ro,metalness:me,...o});
// ткань: форма приходит по кадрам
const PAL={void:[new T.Color(-1,-1,-1),new T.Color(0,0,0)],rim:[hx('2b3438'),hx('0b1012')],hood:[hx('171b1f'),hx('040506')],lin:[hx('0d5238'),hx('04160f')],rib:[hx('12171a'),hx('040506')],pants:[hx('2c3538'),hx('090c0c')],cord:[hx('9adfc0'),hx('4d7060')]};
const clothM=toon({vertexColors:true,roughness:.46,clearcoat:.20}),softs=[['hoodie','body',(i,t)=>t[i]?'void':'hood'],['pants','body',()=>'pants'],['hood','head',(i,t)=>['hood','lin','rim'][t[i]]],['cords','body',()=>'cord']].map(([n,par,col])=>{
 const I=new Soft(n+'I'),L=new Soft(n+'L'),aI=new Soft(n+'AI'),aL=new Soft(n+'AL'),nv=aI.n,f=A(n+'_f'),t=meta.arr[n+'_t']?A(n+'_t'):null,g=new T.BufferGeometry(),p=new Float32Array(nv*3),nr=new Float32Array(nv*3),a=new Float32Array(nv),c=new Float32Array(nv*3),d=new Float32Array(nv*3);
 for(let i=0;i<nv;i++){const[q,w]=PAL[col(i,t)];q.toArray(c,i*3);w.toArray(d,i*3)}
 const dy=(x,k)=>new T.BufferAttribute(x,k).setUsage(T.DynamicDrawUsage);g.setAttribute('position',dy(p,3));g.setAttribute('normal',dy(nr,3));g.setAttribute('aAO',dy(a,1));g.setAttribute('color',new T.BufferAttribute(c,3));g.setAttribute('aDeep',new T.BufferAttribute(d,3));g.setIndex(new T.BufferAttribute(f,1));
 solid(parts[par],g,clothM);return{n,I,L,aI,aL,g,p,nr,a,f,nv,still:L.K<2&&Math.max(...L.c.map(Math.abs))<4e-4,key:-1}});
function softAt(s,intro,f0,f1,u){const k=intro?f0+u:(s.still?-2:1e4+f0+u);if(s.key===k)return;s.key=k;(intro?s.I:s.L).eval(f0,f1,u,s.p);(intro?s.aI:s.aL).eval(f0,f1,u,s.a);if(s.n=='hood')for(let i=s.nv-480;i<s.nv;i++)s.a[i]=.42+.58*s.a[i];normals(s.f,s.p,s.nr,s.nv);const a=s.g.attributes;a.position.needsUpdate=a.normal.needsUpdate=a.aAO.needsUpdate=true}
// жёсткие детали
const pg=n=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(A(n+'_v'),3));g.setIndex(new T.BufferAttribute(A(n+'_f'),1));if(meta.arr[n+'_a'])g.setAttribute('aAO',new T.BufferAttribute(Float32Array.from(A(n+'_a'),v=>v/255),1));g.computeVertexNormals();return g};
const skinM=toon({color:hx('f0917f'),roughness:.42,clearcoat:.15}),ribM=toon({color:PAL.rib[0],roughness:.48,clearcoat:.12}),shoeM=toon({color:hx('1c2024'),roughness:.26,clearcoat:.6}),soleM=toon({color:hx('dfe6e0'),roughness:.38,clearcoat:.25}),accM=toon({color:hx('2f8f68'),roughness:.32,clearcoat:.4}),laceM=toon({color:hx('9adfc0'),roughness:.48}),sockM=toon({color:hx('cfd9d2'),roughness:.65}),hairM=toon({color:hx('2a211d'),roughness:.42,clearcoat:.25});
const shoes=[],acG=pg('ac'),sockG=new T.CapsuleGeometry(.049,.13,6,24);sockG.translate(0,.085,0);
for(const S of'LR'){solid(parts['hand'+S],pg('hand'+S),skinM);solid(parts['cuff'+S],pg('cuff'+S),ribM);const f=parts['foot'+S];shoes.push([solid(f,pg('up'+S),shoeM),solid(f,pg('us'+S),shoeM)]);solid(f,pg('so'+S),soleM);const fl=new T.Group();fl.scale.x=S=='R'?-1:1;f.add(fl);solid(fl,acG,accM);for(const l of meta.laces)solid(fl,new T.TubeGeometry(new T.CatmullRomCurve3(l.map(q=>V(...q))),14,.0085,8),laceM);solid(parts['sock'+S],sockG,sockM)}
solid(parts.hem,pg('hem'),ribM);
const face=new T.Group(),bare=new T.Group();parts.head.add(face,bare);solid(bare,pg('skin'),skinM);solid(bare,pg('hair'),hairM);
{const g=new T.SphereGeometry(1,40,28);g.scale(.206,.240,.168);g.translate(0,-.028,.014);face.add(new T.Mesh(g,new T.MeshBasicMaterial({color:0})))}
const eyeM=new T.MeshBasicMaterial({color:0}),eyes=[1,-1].map(k=>{const w=.0185,h=.036,r=.0125,s=new T.Shape();s.moveTo(-w+r,-h);s.lineTo(w-r,-h);s.absarc(w-r,-h+r,r,-Math.PI/2,0);s.lineTo(w,h-r);s.absarc(w-r,h-r,r,0,Math.PI/2);s.lineTo(-w+r,h);s.absarc(-w+r,h-r,r,Math.PI/2,Math.PI);s.lineTo(-w,-h+r);s.absarc(-w+r,-h+r,r,Math.PI,Math.PI*1.5);const g=new T.ExtrudeGeometry(s,{depth:.010,bevelSize:.003,bevelThickness:.004,bevelSegments:3,curveSegments:8}),o=new T.Mesh(g,eyeM);o.position.set(.066*k,-.020,.170);face.add(o);return o});
// MacBook
const lidLogo={};let screenMat;
{const alu=new T.MeshPhysicalMaterial({color:new T.Color(.020,.021,.024),roughness:.34,metalness:.6,clearcoat:.35,clearcoatRoughness:.25}),W2=.156,D2=.1105,plate=(w,d,h,r,y,z,m,par,b=.0014)=>{const s=new T.Shape(),x=w-b,q=d-b,k=r-b;s.moveTo(-x+k,-q);s.lineTo(x-k,-q);s.absarc(x-k,-q+k,k,-Math.PI/2,0);s.lineTo(x,q-k);s.absarc(x-k,q-k,k,0,Math.PI/2);s.lineTo(-x+k,q);s.absarc(-x+k,q-k,k,Math.PI/2,Math.PI);s.lineTo(-x,-q+k);s.absarc(-x+k,-q+k,k,Math.PI,Math.PI*1.5);const g=new T.ExtrudeGeometry(s,{depth:h*2-b*2,bevelSize:b,bevelThickness:b,bevelSegments:3,curveSegments:8});g.rotateX(Math.PI/2);g.translate(0,y+h-b,z);return solid(par,g,m)};
 plate(W2,D2,.0062,.014,0,0,alu,parts.lap);plate(W2,D2,.0036,.014,.0040,-D2,alu,parts.lid);
 const flat=(w,d,y,z,m,par)=>{const g=new T.PlaneGeometry(w*2,d*2);g.rotateX(-Math.PI/2);g.translate(0,y,z);return solid(par,g,m,false)};flat(.139,.050,.0064,.030,std(.012,.013,.013,.6),parts.lap);flat(.066,.040,.0064,-.062,std(.026,.028,.030,.3,.8),parts.lap);
 const ks=[];for(let r=0;r<6;r++){const n=r<5?14:8,w=.274/n;for(let i=0;i<n;i++)ks.push(r==5?[[-.127,-.107,-.087,-.062,0,.062,.09,.118][i],i==4?.044:.008,r]:[-.137+w*(i+.5),w/2-.0014,r])}
 const im=new T.InstancedMesh(new T.BoxGeometry(2,.0014,2),std(.010,.011,.011,.5),ks.length),m=new T.Matrix4();ks.forEach(([x,w,r],i)=>im.setMatrixAt(i,m.makeScale(w,1,r?.0068:.0042).setPosition(x,.0070,.073-r*.0165)));im.receiveShadow=true;parts.lap.add(im);
 const c=document.createElement('canvas');c.width=640;c.height=400;const x=c.getContext('2d');x.fillStyle='#10261c';x.fillRect(0,0,640,400);let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;for(let y=22;y<390;y+=16){let q=30+Math.floor(rnd()*4)*26;for(let i=0;i<1+rnd()*5&&q<560;i++){const w=14+rnd()*76;x.fillStyle=`rgba(154,255,207,${.35+rnd()*.65})`;x.fillRect(q,y,w,7);q+=w+10}}
 const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;screenMat=new T.MeshBasicMaterial({map:tx,side:T.DoubleSide});const sg=new T.PlaneGeometry(W2*2-.012,D2*2-.014);sg.rotateX(Math.PI/2);sg.translate(0,.0002,-D2);parts.lid.add(new T.Mesh(sg,screenMat));
 const la=A('logo'),rgba=new Uint8Array(la.length*4);la.forEach((v,i)=>rgba.set([255,255,255,v],i*4));const lt=new T.DataTexture(rgba,256,256);lt.magFilter=T.LinearFilter;lt.minFilter=T.LinearMipmapLinearFilter;lt.generateMipmaps=true;lt.needsUpdate=true;
 const lm=new T.MeshBasicMaterial({map:lt,transparent:true,depthWrite:false});lidLogo.m=lm;const lg=new T.PlaneGeometry(.052,.052);lg.rotateX(-Math.PI/2);lg.translate(0,.0080,-D2);const lo=new T.Mesh(lg,lm);lo.renderOrder=5;parts.lid.add(lo)}
// пылинки в контровом свете
const dust=(()=>{const n=140,p=new Float32Array(n*3),s=new Float32Array(n);for(let i=0;i<n;i++){p.set([(Math.random()-.5)*4.4,Math.random()*2.4,-.35-Math.random()*1.9],i*3);s[i]=Math.random()}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('s',new T.BufferAttribute(s,1));
 const m=new T.ShaderMaterial({uniforms:{t:{value:0},px:{value:1}},transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,vertexShader:'attribute float s;uniform float t,px;varying float a;void main(){vec3 p=position;p.x+=sin(t*.13+s*40.)*.16;p.y=mod(p.y+t*.012*(.4+s),2.4);p.z+=cos(t*.11+s*70.)*.14;vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=px*(1.3+2.2*s*s)*4./-v.z;a=(.35+.65*sin(t*.5+s*90.))*smoothstep(0.,.3,p.y)*smoothstep(2.4,1.9,p.y);}',fragmentShader:'varying float a;void main(){float d=1.-smoothstep(.1,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(vec3(.10,.24,.17)*d*max(a,0.),0.);}'});const o=new T.Points(g,m);o.frustumCulled=false;scene.add(o);return m})();

// глянцевый пол: герой рендерится отражённой камерой, размывается и растворяется с расстоянием
const mirC=new T.PerspectiveCamera(),rtM=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType}),rtM2=[0,1].map(()=>new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,depthBuffer:false})),mirU={a:{value:rtM.texture},b:{value:rtM2[1].texture},m:{value:new T.Matrix4()},o:{value:1}};
const mirF=new T.Mesh(new T.PlaneGeometry(4.4,3.6),new T.ShaderMaterial({uniforms:mirU,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,vertexShader:'uniform mat4 m;varying vec4 q;varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;q=m*p;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:'uniform sampler2D a,b;uniform float o;varying vec4 q;varying vec3 w;void main(){vec2 u=q.xy/q.w*.5+.5;float d=length(w.xz-vec2(0.,.15));vec3 c=mix(texture2D(a,u).rgb,texture2D(b,u).rgb,smoothstep(.25,.75,d)*.75+.25);vec3 v=normalize(cameraPosition-w);float f=.10+.65*pow(1.-v.y,4.);gl_FragColor=vec4(min(c,vec3(2.))*f*o*smoothstep(1.7,.35,d),0.);}'}));
mirF.rotation.x=-Math.PI/2;mirF.position.y=.0025;mirF.renderOrder=-6;mirF.frustumCulled=false;scene.add(mirF);
function mirror(){const p=cam.position;mirC.projectionMatrix.copy(cam.projectionMatrix);mirC.projectionMatrixInverse.copy(cam.projectionMatrixInverse);mirC.up.set(0,-1,0);mirC.position.set(p.x,-p.y,p.z);mirC.lookAt(look.x,-look.y,look.z);mirC.updateMatrixWorld();mirU.m.value.multiplyMatrices(mirC.projectionMatrix,mirC.matrixWorldInverse);
 const vis=scene.children.map(c=>c.visible);scene.children.forEach(c=>{if(c!==hero&&!c.isLight&&!c.isObject3D)c.visible=false;if(c.isMesh||c.isPoints)c.visible=false});const au=renderer.shadowMap.autoUpdate;renderer.setClearColor(0,1);renderer.setRenderTarget(rtM);renderer.render(scene,mirC);renderer.shadowMap.autoUpdate=false;scene.children.forEach((c,i)=>c.visible=vis[i]);
 blur.uniforms.a.value=rtM.texture;blur.uniforms.p.value.set(1.15/rtM2[0].width,0);draw(blur,rtM2[0]);blur.uniforms.a.value=rtM2[0].texture;blur.uniforms.p.value.set(0,1.5/rtM2[0].height);draw(blur,rtM2[1]);return au}

/* ---------- окна: HTML лежит под canvas, в canvas под них «прорезаны» отверстия, поэтому герой перекрывает их честно ---------- */
const css=new CSS3DRenderer();css.domElement.id='ring3d';B.insertBefore(css.domElement,$('#scene'));const cssScene=new T.Scene(),camC=new T.PerspectiveCamera();cssScene.scale.setScalar(1000);/* Chromium сортирует плоскости с допуском в 1 единицу, метров ему мало */$('#ring').remove();
const holeM=new T.ShaderMaterial({side:T.DoubleSide,blending:T.NoBlending,vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(0.);}'});
css.domElement.setAttribute('role','region');css.domElement.setAttribute('aria-label','Разделы резюме');
const items=wins.map(el=>{const o=new CSS3DObject(el),h=new T.Mesh(new T.BufferGeometry(),holeM);h.renderOrder=-5;h.frustumCulled=false;cssScene.add(o);scene.add(h);return{el,o,h}});
function holes(){for(const{el,h}of items){if(!el.offsetWidth)continue;const w=el.offsetWidth/2-.75,k=el.offsetHeight/2-.75,r=11.5,s=new T.Shape();s.moveTo(-w+r,-k);s.lineTo(w-r,-k);s.absarc(w-r,-k+r,r,-Math.PI/2,0);s.lineTo(w,k-r);s.absarc(w-r,k-r,r,0,Math.PI/2);s.lineTo(-w+r,k);s.absarc(-w+r,k-r,r,Math.PI/2,Math.PI);s.lineTo(-w,-k+r);s.absarc(-w+r,-k+r,r,Math.PI,Math.PI*1.5);h.geometry.dispose();h.geometry=new T.ShapeGeometry(s,6)}}

{const ro=new ResizeObserver(holes);wins.forEach(w=>ro.observe(w))}

/* ---------- постобработка: MSAA → мягкое свечение → AgX, альфа отверстий сохраняется ---------- */
const HF={type:T.HalfFloatType,depthBuffer:false},rtS=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4}),mips=[0,1,2,3,4].map(()=>new T.WebGLRenderTarget(4,4,HF)),ups=[0,1,2,3].map(()=>new T.WebGLRenderTarget(4,4,HF));
const fsq=new T.Mesh(new T.PlaneGeometry(2,2)),fsc=new T.OrthographicCamera(-1,1,1,-1,0,1);fsq.frustumCulled=false;const vsQ='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass=(f,u)=>new T.ShaderMaterial({uniforms:u,vertexShader:vsQ,fragmentShader:f,depthTest:false,depthWrite:false,blending:T.NoBlending});
const down=pass('varying vec2 u;uniform sampler2D a;uniform vec2 p;uniform float th;void main(){vec3 c=texture2D(a,u).rgb*4.;c+=texture2D(a,u+p).rgb+texture2D(a,u-p).rgb+texture2D(a,u+vec2(p.x,-p.y)).rgb+texture2D(a,u-vec2(p.x,-p.y)).rgb;c/=8.;float l=max(c.r,max(c.g,c.b));c*=mix(1.,smoothstep(.30,1.2,l),th);gl_FragColor=vec4(min(c,vec3(6.)),1.);}',{a:{value:null},p:{value:new T.Vector2()},th:{value:0}});
const blur=pass('varying vec2 u;uniform sampler2D a;uniform vec2 p;void main(){vec3 c=vec3(0.);float w=0.;for(int i=-6;i<=6;i++){float g=exp(-float(i*i)/14.);c+=min(texture2D(a,u+p*float(i)).rgb,vec3(1.2))*g;w+=g;}gl_FragColor=vec4(c/w,1.);}',{a:{value:null},p:{value:new T.Vector2()}});
const up=pass('varying vec2 u;uniform sampler2D a,b;uniform vec2 p;void main(){vec3 c=vec3(0.);for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)c+=texture2D(a,u+vec2(i,j)*p).rgb*(i==0?2.:1.)*(j==0?2.:1.);gl_FragColor=vec4(c/16.+texture2D(b,u).rgb,1.);}',{a:{value:null},b:{value:null},p:{value:new T.Vector2()}});
const fin=pass(`varying vec2 u;uniform sampler2D a,b;uniform float t,ex,fade;uniform vec2 r;
vec3 agx(vec3 c){const mat3 I=mat3(vec3(.627404,.069097,.016391),vec3(.329283,.919540,.088013),vec3(.043313,.011362,.895595)),O=mat3(vec3(1.660491,-.124550,-.018151),vec3(-.587641,1.132900,-.100579),vec3(-.072850,-.008349,1.118730)),
M=mat3(vec3(.856627,.137319,.111898),vec3(.095121,.761242,.076799),vec3(.048252,.101439,.811302)),N=mat3(vec3(1.127101,-.141330,-.141330),vec3(-.110607,1.157824,-.110607),vec3(-.016494,-.016494,1.251936));
c=M*(I*c);c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);vec3 x=c,x2=x*x,x4=x2*x2;c=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;c=pow(max(c,vec3(0.)),vec3(1.22));
c=N*c;c=pow(max(c,vec3(0.)),vec3(2.2));return clamp(O*c,0.,1.);}
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec4 s=texture2D(a,u);vec3 bl=texture2D(b,u).rgb;vec2 q=u-.5;q.x*=min(r.x/r.y,1.8)*.62;float v=1.-dot(q,q)*.75;
vec3 c=agx((s.rgb+bl*.10*s.a)*ex*v)*s.a+min(bl*.03,vec3(.2))*(1.-s.a);c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));c+=(hs(gl_FragCoord.xy+fract(t)*91.)-.5)*.018*s.a;gl_FragColor=vec4(max(c,vec3(0.))*fade,mix(1.,s.a,fade));}`,{a:{value:null},b:{value:null},t:{value:0},ex:{value:1.25},fade:{value:1},r:{value:new T.Vector2()}});
const draw=(m,t)=>{fsq.material=m;renderer.setRenderTarget(t);renderer.render(fsq,fsc)};
function render(){const au=mirror();renderer.setRenderTarget(rtS);renderer.render(scene,cam);renderer.shadowMap.autoUpdate=au;let s=rtS;mips.forEach((m,i)=>{down.uniforms.a.value=s.texture;down.uniforms.p.value.set(1/s.width,1/s.height);down.uniforms.th.value=i?0:1;draw(down,m);s=m});for(let i=3;i>=0;i--){up.uniforms.a.value=s.texture;up.uniforms.b.value=mips[i].texture;up.uniforms.p.value.set(1/s.width,1/s.height);draw(up,ups[i]);s=ups[i]}fin.uniforms.a.value=rtS.texture;fin.uniforms.b.value=s.texture;draw(fin,null)}

/* ---------- размеры и камера ---------- */
let W,H,mob,dpr;const F0=2*Math.tan(11*Math.PI/180);
function size(){W=innerWidth;H=innerHeight;mob=W/H<.95;dpr=Math.min(devicePixelRatio,lowEnd?1.5:W*H>2.6e6?1.25:1.75);renderer.setPixelRatio(dpr);renderer.setSize(W,H,false);css.setSize(W,H);const w=Math.round(W*dpr),h=Math.round(H*dpr);rtS.setSize(w,h);rtM.setSize(w>>1,h>>1);rtM2.forEach(m=>m.setSize(w>>2,h>>2));mips.forEach((m,i)=>m.setSize(Math.max(2,w>>i+1),Math.max(2,h>>i+1)));ups.forEach((m,i)=>m.setSize(Math.max(2,w>>i+1),Math.max(2,h>>i+1)));cam.aspect=W/H;cam.fov=22;cam.updateProjectionMatrix();fin.uniforms.r.value.set(w,h);dust.uniforms.px.value=dpr}
const mouse=new T.Vector2(),mS=new T.Vector2();addEventListener('pointermove',e=>{if(e.pointerType=='mouse')mouse.set(e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1)});
const AZ=.30,look=V(0,0,0);
function camera(t,dt){mS.lerp(mouse,1-Math.exp(-dt*3));const k=sm(1.45,3.7,t-DT),as=W/H,dw=mob?6.3:4.3*Math.max(1,1.5/as),ds=mob?7.0:4.75*Math.max(1,1/as),d=mix(ds,dw,k),az=mix(.10,mob?.16:AZ,k)+(still?0:mS.x*.045),y=mix(1.15,1.12,k)+(still?0:-mS.y*.06);cam.position.set(Math.sin(az)*d,y+(mob?.25*k:0),Math.cos(az)*d-.1);look.set(0,mix(.70,mob?-.02:.46,k),-.08);if(!still)for(const[q,a]of[[2.055,.020],[3.07,.008]]){const x=t-DT-q;if(x>0&&x<.6){const k=a*Math.exp(-9*x)*Math.sin(34*x);cam.position.y-=k;look.y-=k}}cam.lookAt(look);cam.updateMatrixWorld()}

/* ---------- звук: по умолчанию выключен, браузеры не дают играть до клика ---------- */
let actx=null,snd=null,soundOn=false;const sBtn=$('#sound');
const play=(n,...a)=>{if(soundOn&&actx.state=='running')snd[n](actx.currentTime+.005,...a)};
function setSound(on){soundOn=on;sBtn.setAttribute('aria-pressed',on);sBtn.textContent=on?'Звук вкл':'Звук выкл';try{localStorage.setItem('sound',on?1:0)}catch{}}
sBtn.onclick=async()=>{if(soundOn){setSound(false);actx.suspend();return}
 try{if(!actx){actx=new(window.AudioContext||window.webkitAudioContext)();snd=SOUND.kit(actx)}await actx.resume()}catch(e){console.error(e);return}
 setSound(true)}; // заставку не трогаем: звук подхватывает с текущего места
try{if(localStorage.getItem('sound')=='1'){const c=new AudioContext();if(c.state=='running'){actx=c;snd=SOUND.kit(c);setSound(true)}else c.close()}}catch{}
document.addEventListener('visibilitychange',()=>{if(soundOn)document.hidden?actx.suspend():actx.resume()});
function sounds(a,b){if(!soundOn||b<=a||b-a>.12)return;for(const[c,n,...x]of SOUND.cues)if(c>a&&c<=b)play(n,...x);
 if(b>T_LOOP){const L=SOUND.LOOP,p=mod(a-T_LOOP,L),q=p+b-a;for(const[c,v,pan]of SOUND.keys)if((c>p&&c<=q)||(c+L>p&&c+L<=q))play('key',v,pan)}}

/* ---------- карусель ---------- */
let cur=Q.has('i')?+Q.get('i'):0,pos=cur,vel=0;
const lerpTab=(x,X,Y)=>{let i=0;while(i<X.length-2&&x>X[i+1])i++;const s=clamp((x-X[i])/(X[i+1]-X[i])),e=s*s*(3-2*s);return mix(Y[i],Y[i+1],mix(s,e,.35))},rad=Math.PI/180;
const mod=(a,n)=>((a%n)+n)%n;
const nav=$('nav');wins.forEach((w,i)=>{const b=document.createElement('button');b.textContent=w.dataset.title;b.onclick=()=>go(cur+((i-mod(cur,NW)+NW+Math.floor(NW/2))%NW-Math.floor(NW/2)));nav.append(b);w.addEventListener('click',e=>{if(moved||!B.classList.contains('ready'))return;if(mod(cur,NW)!=i)b.onclick();openFull(i,e.detail===0)})});
function go(n){if(!B.classList.contains('ready'))return;if(n!=cur)play('turn',Math.sign(n-cur));cur=n;mark()}
function mark(){const c=mod(cur,NW);$('#count').textContent=`${c+1} / ${NW}`;wins.forEach((w,i)=>{w.classList.toggle('on',i==c);w.querySelector('.body').inert=i!=c;w.querySelector('.open').tabIndex=i==c?0:-1;nav.children[i].setAttribute('aria-current',i==c)})}
$('#prev').onclick=()=>go(cur-1);$('#next').onclick=()=>go(cur+1);
addEventListener('keydown',e=>{if(full.open)return;if(e.key=='ArrowRight')go(cur+1);else if(e.key=='ArrowLeft')go(cur-1);else if(e.key=='Escape')skip()});
let wl=0,wa=0;addEventListener('wheel',e=>{if(full.open)return;const n=performance.now(),d=Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX;if(n-wl<520)return;wa=wa*.8+d;if(Math.abs(wa)>28){go(cur+Math.sign(wa));wl=n;wa=0}},{passive:true});
let down0=null,moved=false;addEventListener('pointerdown',e=>{if(full.open)return;down0=[e.clientX,e.clientY];moved=false});addEventListener('pointermove',e=>{if(!down0||moved||(e.pointerType=='mouse'))return;const dx=e.clientX-down0[0];if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(e.clientY-down0[1])*1.3){moved=true;go(cur-Math.sign(dx))}});addEventListener('pointerup',()=>{down0=null});addEventListener('pointercancel',()=>{down0=null});
/* ---------- карточка на весь экран: раскрывается из места карточки и туда же складывается ---------- */
const full=$('#full');let fAnim=null,fIdx=0,fClosing=false,fPushed=false,fKey=false;
const fClip=()=>{const q=wins[fIdx].getBoundingClientRect(),n=x=>Math.max(0,x).toFixed(1)+'px';return`inset(${n(q.top)} ${n(innerWidth-q.right)} ${n(innerHeight-q.bottom)} ${n(q.left)} round 12px)`};
function fMove(back){const a={clipPath:fClip(),opacity:back?0:.4},m={clipPath:fClip(),opacity:1,offset:back?.8:.15},z={clipPath:'inset(0px 0px 0px 0px round 0px)',opacity:1};
 return full.animate(still?(back?[{opacity:1},{opacity:0}]:[{opacity:0},{opacity:1}]):back?[z,m,a]:[a,m,z],{duration:still?150:back?420:560,easing:back?'cubic-bezier(.5,0,.2,1)':'cubic-bezier(.2,.75,.15,1)',fill:'both'})}
function openFull(i,key){if(full.open)return;fIdx=i;fKey=key; // key — открыли с клавиатуры, тогда ведём фокус
 const w=wins[i];full.querySelector('.fbar b').textContent=w.dataset.title;$('#fullTitle').textContent=w.querySelector('h2').textContent;$('.fmore').innerHTML=w.querySelector('.more').innerHTML;
 full.classList.remove('in');full.showModal();$('.fbody').scrollTop=0;(key?full.querySelector('.red'):full).focus({preventScroll:true});fAnim=fMove(false);requestAnimationFrame(()=>full.classList.add('in'));play('turn',1);
 fPushed=false;try{history.pushState({full:i},'');fPushed=true}catch{}} // чтобы «назад» закрывало карточку, а не сайт
function shut(){if(!full.open||fClosing)return;fClosing=true;fAnim?.cancel();full.classList.remove('in');play('turn',-1);fAnim=fMove(true);fAnim.onfinish=()=>{full.close();fAnim.cancel();fAnim=null;fClosing=false;if(fKey)wins[fIdx].querySelector('.open').focus({preventScroll:true});else document.activeElement?.blur()}}
const closeFull=()=>{if(fPushed){fPushed=false;history.back()}shut()};
full.addEventListener('cancel',e=>{e.preventDefault();closeFull()});full.querySelectorAll('.fbar button').forEach(b=>b.onclick=closeFull);addEventListener('popstate',()=>{fPushed=false;shut()});
const P=V(0,0,0),src3=V(0,0,0),qF=new T.Quaternion(),UPV=V(0,1,0);
function ring(t,dt){const st=still?60:9;vel+=((cur-pos)*st*st*.55-vel*st*1.35)*dt;pos+=vel*dt;if(Math.abs(cur-pos)<1e-4&&Math.abs(vel)<1e-3){pos=cur;vel=0}
 const az=mob?.16:AZ,half=NW/2;items.forEach(({el,o,h},i)=>{let d=mod(i-pos+half,NW)-half;const e=sm(3.36+i*.11,4.62+i*.11,t-DT); // карточка выходит из экрана, пока открывается крышка
  let a,R,y,s,yaw;
  if(mob){a=lerpTab(d,[-2.5,-2,-1,0,1,2,2.5],[-180,-150,-84,0,84,150,180]);R=1.0;y=mix(-.235,.30,sm(0,1.6,Math.abs(d)));s=(6.3-.95)*F0/H*1.0;yaw=a*.5}
  else{a=lerpTab(d,[-2.5,-2,-1,0,1,2,2.5],[-167.5,-140,-57,57,121,165,192.5]);R=.93+.24*Math.exp(-((a/26)**2))+.34*sm(62,120,Math.abs(a));y=.50+.13*sm(60,150,Math.abs(a));s=.00143;yaw=a>90?a*.38-(a-90)*.2:a*.34}
  const th=a*rad+az;P.set(Math.sin(th)*R,y,Math.cos(th)*R-.08);if(e<1){src3.copy(screen.position);// кубическая кривая Безье: из-за крышки вбок, затем вокруг героя, не задевая капюшон
   const q=1-e,sg=Math.abs(a)<20?0:Math.sign(a),bk=Math.abs(a)>90,b0=q*q*q,b1=3*q*q*e,b2=3*q*e*e,b3=e*e*e,X=src3.x,Y=src3.y,Z=src3.z;
   P.set(b0*X+b1*(X+sg*.42)+b2*(sg?sg*(bk?1.02:.88):.0)+b3*P.x,b0*Y+b1*(Y+.10)+b2*(sg?.66:.30)+b3*P.y,b0*Z+b1*(Z+(sg?.16:.40))+b2*(bk?.12:sg?.55:.95)+b3*P.z)}if(!still)P.y+=Math.sin(t*.7+i*1.9)*.008*e;
  qF.setFromAxisAngle(UPV,yaw*rad*e+az);o.position.copy(P);o.quaternion.copy(qF);const sc=s*Math.max(Math.pow(e,1.15),.0001);o.scale.setScalar(sc);h.position.copy(P);h.quaternion.copy(qF);h.scale.setScalar(sc);o.visible=h.visible=e>.002;
  const dep=clamp((Math.cos(a*rad)-(mob?.95:.55))/-(mob?.9:1.3));el.style.setProperty('--shade',(mod(cur,NW)==i&&Math.abs(d)<.5?0:mix(.22,.72,dep)).toFixed(3))});camC.copy(cam,false);camC.position.multiplyScalar(1000);camC.updateMatrixWorld();css.render(cssScene,camC)}

/* ---------- кадр ---------- */
const nn=V(0,0,0),m4=new T.Matrix4(),hash=n=>{const x=Math.sin(n*127.1)*43758.5453;return x-Math.floor(x)};
function heroAt(t){const intro=t<T_LOOP+.2;let f0,f1,u;if(intro){const f=clamp(t*FI,0,NI-1);f0=Math.floor(f);f1=Math.min(f0+1,NI-1);u=f-f0}else{const f=mod(t-T_LOOP,NL/FPS)*FPS;f0=Math.floor(f)%NL;f1=(f0+1)%NL;u=f-Math.floor(f)}
 for(const s of softs)softAt(s,intro,f0,f1,u);
 const b=intro?0:NI,a0=(b+f0)*NP*12,a1=(b+f1)*NP*12;for(const g of Object.values(parts)){const i=g.userData.i*12,r=k=>mix(rg[a0+i+k],rg[a1+i+k],u);g.matrix.set(r(0),r(1),r(2),r(3),r(4),r(5),r(6),r(7),r(8),r(9),r(10),r(11),0,0,0,1);g.matrixWorldNeedsUpdate=true}
 const up=t>.84,v=t-DT;uUp.value=+up;face.visible=up;bare.visible=!up;parts.lap.visible=parts.lid.visible=v>2.74;
 // глаза загораются с двойным миганием, потом иногда моргают
 let ey=v<2.30?0:v<2.38?.55:v<2.45?.05:sm(2.45,2.62,v);const op=v<2.45?1:mix(.12,1,sm(2.45,2.60,v))+.22*Math.sin(Math.PI*clamp((v-2.58)/.22));let bl=0;if(v>4.2&&!still){const c=Math.floor(t/2.9),s=c*2.9+.4+hash(c)*1.8;for(const q of hash(c+9)>.72?[s,s+.24]:[s])bl=Math.max(bl,1-Math.min(1,Math.abs(t-q-.07)/.075))}
 shoes.forEach(([a,b])=>{a.visible=v<1.76;b.visible=!a.visible});const hit=Math.max(0,1-Math.abs(v-3.13)/.09);eyes.forEach(o=>{o.scale.set(1+.12*bl+.18*hit,Math.max(.06,op*(1-.95*bl)*(1-.55*hit)),1);o.visible=ey>.01});eyeM.color.setRGB(.30*ey,1.55*ey,.86*ey);
 const on=(v<3.42?0:v<3.47?.6:v<3.52?.2:sm(3.52,3.85,v))*(still?1:1+.05*Math.sin(t*9.1)*Math.sin(t*3.7));hero.updateMatrixWorld();screen.position.set(0,-.010,-.115).applyMatrix4(parts.lid.matrixWorld);nn.set(0,-1.010,.005).applyMatrix4(parts.lid.matrixWorld);screen.target.position.copy(nn);screen.intensity=on*.9;screenMat.color.setRGB(1.6*on,1.6*on,1.6*on);lidLogo.m.color.setRGB(1.5*on+.05,2.7*on+.06,2.0*on+.05);glow.material.uniforms.o.value=on*.22;
 const by=parts.body.matrix.elements[13]*HS+.125*HS,ft=Math.min(parts.footL.matrix.elements[13],parts.footR.matrix.elements[13])*HS,air=clamp((Math.min(ft-.09,by-.10))/.5),sit=sm(.55,.12,by);floorSh.opacity=mix(.34,.20,sit)*(1-.5*air);blob.position.set(0,.003,mix(-.02,.08,sit));blob.scale.set(mix(.72,1.35,sit)*(1-.25*air),mix(.55,1.05,sit)*(1-.25*air),1);blob.material.uniforms.o.value=mix(.75,.92,sit)*(1-.6*air)}
let t=still?T_LOOP+1:0;if(Q.has('t'))t=+Q.get('t');const frozen=Q.has('t')&&!Q.has('play');let cut=1,last=0;
function skip(){if(t<T_READY)cut=-1}
$('#skip').onclick=skip;
function step(dt){const t0=t;if(!frozen)t+=dt;sounds(t0,t);if(cut<0){cut+=dt*3;if(cut>=0){cut=0;t=T_READY-.4;mark()}}else if(cut<1)cut=Math.min(1,cut+dt*2.2);
 if(t>=T_READY&&!B.classList.contains('ready')){B.classList.add('ready');mark()}
 fin.uniforms.fade.value=cut<0?-cut:cut;fin.uniforms.t.value=still?0:t;dust.uniforms.t.value=t;camera(t,dt);heroAt(t);ring(t,dt);render()}
addEventListener('resize',size);size();
const loop=n=>{const dt=Math.min(.05,(n-last)/1000||.016);last=n;/* карточка раскрыта и всё улеглось — 3D на паузе */if(!(full.open&&!fClosing&&fAnim?.playState=='finished'&&pos===cur))step(dt);requestAnimationFrame(loop)};
heroAt(t);camera(t,.016);ring(t,.016);holes();await renderer.compileAsync(scene,cam);step(.016);B.classList.remove('loading');requestAnimationFrame(n=>{last=n;loop(n)});
if(Q.has('t'))window.__resume={step,get t(){return t},set t(v){t=v},go,renderer};
})();
