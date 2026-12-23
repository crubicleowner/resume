/* Озвучка: всё синтезируется Web Audio, файлов нет.
   SOUND.cues  — моменты заставки (секунды её времени, DT — тот же сдвиг, что в app.js)
   SOUND.keys  — удары по клавишам внутри 8-секундного цикла, посчитаны по той же формуле, что двигает кисти (toonrig.py, ty) */
window.SOUND=(()=>{
const DT=.15,VOL=.6,KEYS=.8; // VOL — общая громкость, KEYS — громкость клавиатуры
function kit(ctx){
 const out=ctx.createGain(),comp=ctx.createDynamicsCompressor(),rev=ctx.createConvolver(),wet=ctx.createGain(),sr=ctx.sampleRate;out.gain.value=VOL;comp.threshold.value=-16;comp.ratio.value=4;comp.attack.value=.003;comp.release.value=.16;out.connect(comp).connect(ctx.destination);
 {const n=sr*.9|0,b=ctx.createBuffer(2,n,sr);for(let c=0;c<2;c++){const d=b.getChannelData(c);let lp=0;for(let i=0;i<n;i++){const x=i/n;lp+=((Math.random()*2-1)-lp)*(.55-.4*x);d[i]=lp*Math.pow(1-x,3.2)}}rev.buffer=b;wet.gain.value=.5;rev.connect(wet).connect(out)}
 const noise=ctx.createBuffer(1,sr*2,sr);{const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
 const bus=(pan,send)=>{const p=ctx.createStereoPanner();p.pan.value=pan;p.connect(out);if(send){const s=ctx.createGain();s.gain.value=send;p.connect(s).connect(rev)}return p};
 const env=(g,w,a,d,v)=>{g.gain.setValueAtTime(0,w);g.gain.linearRampToValueAtTime(v,w+a);g.gain.exponentialRampToValueAtTime(v*.001,w+a+d);g.gain.linearRampToValueAtTime(0,w+a+d+.01)};
 // шум через полосовой фильтр, частота едет f0→f1
 function hiss(w,{f0,f1=f0,q=1,a=.01,d=.2,v=.2,pan=0,send=.15,type='bandpass'}){const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=noise;f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,w);f.frequency.exponentialRampToValueAtTime(f1,w+a+d);env(g,w,a,d,v);s.connect(f).connect(g).connect(bus(pan,send));s.start(w,Math.random()*1.5*(a+d<.5));s.stop(w+a+d+.03)}
 function tone(w,{f0,f1=f0,a=.004,d=.2,v=.2,pan=0,send=.2,type='sine'}){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f0,w);o.frequency.exponentialRampToValueAtTime(f1,w+a+d);env(g,w,a,d,v);o.connect(g).connect(bus(pan,send));o.start(w);o.stop(w+a+d+.03)}
 const rnd=(a,b)=>a+(b-a)*Math.random();
 // мягкий воздух: розовый шум за двумя фильтрами низких частот, плавный колокол громкости — не шипит и не щёлкает
 const pink=ctx.createBuffer(1,sr*3,sr);{const d=pink.getChannelData(0);let a=0,b=0,c=0;for(let i=0;i<d.length;i++){const w=Math.random()*2-1;a=.99765*a+w*.099046;b=.963*b+w*.2965164;c=.57*c+w*1.0526913;d[i]=(a+b+c+w*.1848)*.16}}
 const bell=p=>{const n=64,c=new Float32Array(n);for(let i=0;i<n;i++){const x=i/(n-1),y=x<p?x/p*.5:.5+(x-p)/(1-p)*.5;c[i]=Math.sin(Math.PI*y)**2}return c};
 function air(w,{f0,f1=f0,len=.4,peak=.4,v=.1,pan=0,send=.2}){const s=ctx.createBufferSource(),l1=ctx.createBiquadFilter(),l2=ctx.createBiquadFilter(),g=ctx.createGain();s.buffer=pink;for(const l of[l1,l2]){l.type='lowpass';l.Q.value=.5;l.frequency.setValueAtTime(f0,w);l.frequency.exponentialRampToValueAtTime(f1,w+len)}g.gain.value=0;g.gain.setValueCurveAtTime(bell(peak).map(x=>x*v),w,len);s.connect(l1).connect(l2).connect(g).connect(bus(pan,send));s.start(w,Math.random()*1.5);s.stop(w+len+.02)}
 // скользящий тон с плавным входом и выходом
 function glide(w,{f0,f1,len=.4,peak=.35,v=.1,pan=0,send=.3,type='sine'}){const o=ctx.createOscillator(),g=ctx.createGain();o.type=type;o.frequency.setValueAtTime(f0,w);o.frequency.exponentialRampToValueAtTime(f1,w+len);g.gain.value=0;g.gain.setValueCurveAtTime(bell(peak).map(x=>x*v),w,len);o.connect(g).connect(bus(pan,send));o.start(w);o.stop(w+len+.02)}
 // «маримба»: основной тон и быстро гаснущая четвёртая гармоника
 const pluck=(w,f,v,pan=0,d=.32)=>{tone(w,{f0:f,a:.006,d,v,pan,send:.45});tone(w,{f0:f*4,a:.003,d:d*.22,v:v*.16,pan,send:.3})};
 return{
  hood:w=>air(w,{f0:380,f1:900,len:.42,peak:.7,v:.30,send:.1}),
  flop:w=>{tone(w,{f0:150,f1:78,a:.010,d:.15,v:.30,send:.15});air(w,{f0:600,f1:220,len:.16,peak:.18,v:.22,send:.1})},
  jump:w=>{glide(w,{f0:150,f1:430,len:.40,peak:.45,v:.17});glide(w,{f0:300,f1:860,len:.34,peak:.45,v:.028});air(w,{f0:300,f1:760,len:.52,peak:.45,v:.20})},
  land:w=>{tone(w,{f0:128,f1:50,a:.007,d:.30,v:.46,send:.12});tone(w,{f0:210,f1:96,a:.006,d:.11,v:.16,send:.2});air(w,{f0:420,f1:150,len:.22,peak:.12,v:.26,send:.2});glide(w+.10,{f0:170,f1:235,len:.17,peak:.4,v:.050})},
  eyeTry:w=>tone(w,{f0:620,f1:590,a:.008,d:.06,v:.05,send:.4}),
  eyes:w=>{pluck(w,659.3,.085);pluck(w+.085,987.8,.075,0,.42)},
  fall:w=>glide(w,{f0:880,f1:330,len:.27,peak:.7,v:.055,send:.3}),
  catch:w=>{tone(w,{f0:205,f1:128,a:.004,d:.12,v:.34,send:.12});tone(w,{f0:560,f1:500,a:.003,d:.055,v:.10,send:.2});tone(w+.075,{f0:180,f1:125,a:.005,d:.08,v:.10,send:.1})},
  lid:w=>{tone(w,{f0:900,f1:760,a:.002,d:.028,v:.075,send:.15});glide(w+.02,{f0:260,f1:420,len:.20,peak:.6,v:.045});tone(w+.21,{f0:620,f1:520,a:.002,d:.040,v:.075,send:.2})},
  screen:w=>[261.6,392,587.3].forEach((f,i)=>{tone(w+i*.05,{f0:f,a:.07,d:1.2,v:.062,send:.7});tone(w+i*.05,{f0:f*2,a:.05,d:.6,v:.011,send:.7})}),
  card:(w,i=0)=>pluck(w+.08,[523.3,587.3,784,880,1046.5][i]??660,.060,[.45,.5,.3,-.45,-.5][i]??0),
  turn:(w,dir=1)=>{hiss(w,{f0:600,f1:1300,q:.9,a:.07,d:.17,v:.162,pan:-.3*dir,send:.2});tone(w+.16,{f0:660,d:.07,v:.038,send:.4})},
  // клавиша: тихий щелчок + мягкое «тук» корпуса
  key:(w,v=1,pan=0)=>{const k=v*KEYS*rnd(.8,1.1),p=rnd(.9,1.13),sp=Math.random()<.09?.72:1;hiss(w,{f0:2300*p*sp,q:1.1,a:.001,d:.016,v:.30*k,pan,send:.05});hiss(w+.002,{f0:620*p*sp,q:1.3,a:.001,d:.034,v:.42*k,pan,send:.07});tone(w,{f0:200*p*sp,f1:140*p,a:.001,d:.030,v:.20*k,pan,send:.04})}}}
const cues=[[.55,'hood'],[.92,'flop'],[DT+1.47,'jump'],[DT+2.045,'land'],[DT+2.30,'eyeTry'],[DT+2.45,'eyes'],[DT+2.80,'fall'],[DT+3.055,'catch'],[DT+3.25,'lid'],[DT+3.46,'screen'],...[0,1,2,3,4].map(i=>[DT+3.60+i*.11,'card',i])].sort((a,b)=>a[0]-b[0]);
const keys=(()=>{const r=[],L=8,w0=2*Math.PI/L;for(const k of[1,-1])for(const[n,ph,am]of[[22,1.2*k,.55],[14,k,.45]])for(let j=0;j<n;j++){let t=((Math.PI-ph)/(2*Math.PI)+j)/n*L;t=((t%L)+L)%L;const v=am*(.55+.45*Math.sin(3*w0*t+2*k))/.55;const o=n==22?[14,k,.45]:[22,1.2*k,.55],up=o[2]*Math.max(0,Math.sin(o[0]*w0*t+o[1]))**2;if(v>.28&&up<.15)r.push([t,Math.min(1,v),k*.16])} // палец касается клавиши, когда синус уходит в ноль
 // ближе GAP секунд друг к другу удары не ставим (и через шов цикла тоже): из пары остаётся более громкий
 const GAP=.11,o=[];r.sort((a,b)=>b[1]-a[1]);for(const q of r)if(o.every(p=>{const d=Math.abs(p[0]-q[0]);return Math.min(d,L-d)>=GAP}))o.push(q);return o.sort((a,b)=>a[0]-b[0])})();
return{kit,cues,keys,LOOP:8}})();
