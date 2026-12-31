(() => {
'use strict';
const $=id=>document.getElementById(id);
const styles=[
 // name, label, page, gradient edge, glow, accent, selection, flash, crumbs, hold, recovery, shard count
 ['草莓奶霜','草莓','#ffebe9','#ffd9da','#fff7f2','#ed6983','#ffedee','#ffa4ac','#ff96a9',.145,1.02,130],
 ['焦糖布丁','布丁','#fff0d4','#ffdfac','#fffaf1','#ce7924','#fff1d2','#ffbf60','#ffbf55',.188,1.27,101],
 ['抹茶白巧','抹茶','#edf4d9','#d3e8b9','#fffff3','#699347','#ecf6d8','#add17b','#add06f',.107,.81,154],
 ['蓝莓酸奶','蓝莓','#f1eaff','#e4d6ff','#fffbff','#9471cc','#f3ebff','#cdb2fa','#b398eb',.135,1.1,139],
 ['脆皮可可','巧克力','#f8e8da','#f1d0b6','#fff9ed','#ab5f43','#fbe7d7','#dd986d','#98543d',.218,1.19,95],
 ['流心咸鸭蛋','咸鸭蛋','#fff1d7','#ffe2b8','#fffaf0','#cc651b','#fff0d7','#ffb75d','#b9ded7',.142,1.21,116]
];
const play=$('play'),scene=$('scene'),shade=$('shade'),el=$('target'),detail=$('details'),surface=$('surface'),fx=detail.getContext('2d');
const mesh=new MochiMesh(surface);
const yolk=new SaltedYolk(mesh),EGG=5;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b)),rand=(l=0,h=1)=>l+Math.random()*(h-l),TAU=Math.PI*2;
const ease=x=>1-(1-clamp(x))**3;
const prefs={
 get(key,def){try{return localStorage.getItem('nieniele.'+key)??def;}catch{return def;}},
 put(key,v){try{localStorage.setItem('nieniele.'+key,''+v);}catch{}}
};
let sound=prefs.get('sound','1')==='1', haptics=prefs.get('buzz','1')==='1', level=clamp(parseInt(prefs.get('shell','1'))||0,0,2);
const vibrates=typeof navigator.vibrate==='function';
let lastBuzz=-1000;
function buzz(ms){
  if(!haptics||!vibrates||performance.now()-lastBuzz<65)return;
  lastBuzz=performance.now();try{navigator.vibrate(ms);}catch{}
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const lastMoves=[],contacts=new Map(),pinch={weight:0,ux:1,uy:0,mx:0,my:0};
let flavor=0,art=null,model=styles[0],shards=[],chips=[],ghosts=[],wakeId,previous=0;
let cracked=0,total=1,stress=0,elapsed=0,request=0,sleepTime=0,lastHint='',forceDraw=true,closing=0,blinkAt=0;
let pair=null,age=0;
function ellipse(c,x,y,a,b,color,tilt=0){
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,tilt,0,TAU);c.fill();
}
function face(c,id,warp,press=0,blink=0,small=false){
 const dark=id===4?'#301812':'#512825',line=id===4?'#341814':'#562b27';
 const duck=id===EGG;
 const map=(x,y)=>{
   if(duck){x*=.96;y=y*.81-.25;}
   return warp?mesh.point(x,y):{sx:x,sy:y,l:1};
 };
 c.lineCap=c.lineJoin='round';
 const unit=small?1.14:1;
 for(let side of [-1,1]){
  const cheek=map(.482*side,.225);
  c.save();
  c.translate(cheek.sx,cheek.sy);
  c.rotate(.12*side);c.scale(.162*unit,(duck ? .065 : .096)*unit);
  const rosy=c.createRadialGradient(0,0,.03,0,0,1);
  const tint=id===0?'254,69,101':id===4?'255,135,123':'255,105,108';
  rosy.addColorStop(0,'rgba('+tint+',.82)');rosy.addColorStop(.5,'rgba('+tint+',.59)');rosy.addColorStop(1,'rgba('+tint+',0)');
  ellipse(c,0,0,1,1,rosy);
  if(!small)for(let x of [-.22,.1])ellipse(c,x,-.10,.069,.23,'rgba(255,247,230,.87)',.22);
  c.restore();
  const eye=map(side*.326,.078);
  c.save();c.translate(eye.sx,eye.sy);c.scale(unit,unit*(duck ? .73 : 1));
  c.strokeStyle=line;c.lineWidth=.041;
  if(press>.39){
   c.beginPath();c.moveTo(side*.055,-.061);c.lineTo(-side*.058,.008);c.lineTo(side*.057,.069);c.stroke();
  }else if(id===1||id===2&&side>0||id===4&&side<0){
   c.beginPath();c.moveTo(-.065,.033);c.quadraticCurveTo(0,-.098,.065,.033);c.stroke();
  }else{
   c.scale(1,Math.max(.11,1-blink*.94-press*.55));
   c.rotate(-side*.022);
   ellipse(c,.002,.012,.067,.094,'rgba(111,42,30,.16)');
   ellipse(c,-.001,-.002,.067,.092,'rgba(255,244,223,.35)');
   const coffee=c.createLinearGradient(0,-.089,0,.089);
   coffee.addColorStop(0,'#643b32');coffee.addColorStop(.28,dark);coffee.addColorStop(.61,'#361814');coffee.addColorStop(1,'#6a312a');
   ellipse(c,0,0,.062,.089,coffee);
   if(blink<.57){
    ellipse(c,-.017,-.038,.020,.024,'#fffcfa',.28);
    ellipse(c,.016,.038,.009,.011,'#ffdbbacc');
   }
  }
  c.restore();
 }
 const m=map(0,.161);
 c.save();c.translate(m.sx,m.sy);c.scale(unit,unit);
 c.lineWidth=.029;c.strokeStyle=line;
 c.beginPath();
 if(duck){
   const beak=c.createLinearGradient(0,-.061,0,.063);
   beak.addColorStop(0,'#ffdf70');beak.addColorStop(.37,'#ffae28');beak.addColorStop(.52,'#ee8010');beak.addColorStop(.77,'#ffb22d');beak.addColorStop(1,'#d5680e');
   ellipse(c,.002,.014,.134,.061,'rgba(122,69,10,.16)');
   ellipse(c,0,0,.134,.059,beak);
   c.beginPath();c.moveTo(-.121,-.002);
   c.quadraticCurveTo(0,press>.39 ? .071 : .025,.121,-.002);
   c.strokeStyle='#b9500d';c.lineWidth=.008;c.stroke();
   ellipse(c,-.046,-.033,.026,.009,'#fff2b4',-.17);
 }else if(press>.39||id===3){
   ellipse(c,0,.019,.042,.055,dark);
   ellipse(c,0,.047,.028,.016,'#f68c89');
 }else if(id===1||id===2){
   c.moveTo(-.084,-.023);c.bezierCurveTo(-.074,.103,.074,.103,.084,-.023);c.closePath();
   c.fillStyle=dark;c.fill();c.stroke();ellipse(c,0,.034,.043,.021,'#ff9b90');
 }else{
   c.moveTo(-.095,-.012);c.bezierCurveTo(-.09,.043,-.022,.058,0,.001);
   c.bezierCurveTo(.022,.058,.088,.043,.095,-.012);c.stroke();
 }
 c.restore();
}
const load=src=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=src;});
let artPromises=[];
function getArt(i){
 if(!artPromises[i])artPromises[i]=Promise.all([load('art/shell'+i+'.webp'),load('art/core'+i+'.webp')]).then(([shell,core])=>({shell,core})).catch(e=>{artPromises[i]=null;throw e;});
 return artPromises[i];
}
const tabs=styles.map((s,i)=>{
 const b=document.createElement('button');
 b.title=s[0];b.setAttribute('aria-label',s[0]);b.setAttribute('aria-pressed',i===0);
 const canv=document.createElement('canvas');canv.width=180;canv.height=150;
 const label=document.createElement('span');label.textContent=s[1];
 b.append(canv,label);$('flavors').append(b);
 b.addEventListener('click',()=>{foley.unlock();fresh(i);});
 getArt(i).then(a=>{
  const c=canv.getContext('2d');
  c.imageSmoothingQuality='high';
  if(i===EGG){c.drawImage(a.shell,28,0,124,150);c.setTransform(62,0,0,75,90,75);face(c,i,false,0,0,true);return;}
  c.drawImage(a.shell,0,0,180,150);
  c.setTransform(90,0,0,75,90,75);face(c,i,false,0,0,true);
 }).catch(()=>{});
 return b;
});
function size(){
 const r=scene.getBoundingClientRect(), dpr=Math.min(2.75,window.devicePixelRatio||1);
 const sx=Math.min(dpr,(mesh.screen.gpu?1600:810)/(r.width*1.5));
 surface.width=Math.round(r.width*1.5*sx);surface.height=Math.round(r.height*1.6*sx);
 detail.width=Math.round(r.width*1.5*dpr);detail.height=Math.round(r.height*1.6*dpr);
 forceDraw=true;wake();
}
new ResizeObserver(size).observe(scene);window.addEventListener('resize',size);
mesh.onWake=()=>{forceDraw=true;wake();};
function fresh(i,first=false){
 const ticket=++request;
 getArt(i).then(a=>{
  if(ticket!==request)return;
  contacts.clear();lastMoves.length=0;pair=null;pinch.weight=0;
  mesh.reset();yolk.reset();surface.style.opacity="";surface.style.transform="";chips=[];ghosts=[];cracked=age=stress=elapsed=closing=0;
  art=a;model=styles[i];flavor=i;foley.flavor(i);
  play.classList.toggle('egg',i===EGG);
  clearTimeout(noticeTimer);noticeTimer=0;lastHint='';
  syncGravity();
  delete document.documentElement.dataset.start;
  if(!first){
    try{
      const url=new URL(location.href);
      if(url.searchParams.get('flavor')==='egg')url.searchParams.delete('flavor');
      if(i===EGG)url.hash='egg';else if(url.hash==='#egg')url.hash='';
      history.replaceState(null,'',url);
    }catch{}
  }
  if(!first){foley.fresh();buzz(13);}
  tabs.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  ['bg','edge','glow','berry','active','eyebrow'].forEach((k,j)=>document.documentElement.style.setProperty('--'+k,model[j+2]));
  document.querySelector('meta[name="theme-color"]').content=model[2];
  el.setAttribute('aria-label','按住捏碎'+model[0]+'，滑动揉捏');
  shards=makeFractures((Math.random()*4294967296)|0,model[11]).map(s=>{
    const {x,y}=s, visible=x*x+Math.abs(y)**2.47<1.08;
    return Object.assign(s,{rx:rand(-1,1),ry:rand(-1,1),resist:rand(.54,1.49),twist:rand(-.56,.56),tilt:rand(-1,1),
      ox:0,oy:0,size:1,foil:1,ca:1,sa:0,light:1,open:0,damage:0,wear:0,visible,popped:false});
  });
  total=shards.filter(x=>x.visible).length;
  play.classList.remove('busy');
  setTip(i===EGG?'隔袋捏破蛋壳，挤出流心':'按住捏碎，滑动揉一揉');
  forceDraw=true;wake();
  if(!first&&!reduced.matches)$('object').animate([
   {transform:'scale(.7,.61)',opacity:.15},{transform:'scale(1.035,1.08)',offset:.58,opacity:1},
   {transform:'scale(1.018,.974)',offset:.8},{transform:'none'}],{duration:345,easing:'ease-out'});
 }).catch(()=>setTip('加载失败，点「再来」重试'));
}
function setTip(str){
 if(lastHint===str)return;
 lastHint=str;if(!noticeTimer)$('hint').textContent=str;
}
function hint(){
 if(!cracked)return;
 if(flavor===EGG){
   if(tilt.state==='on')setTip(yolk.stirred?'倾斜手机，也可以用手指揉一揉':'把手机往一侧倾斜，让蛋黄流过去');
   else if(yolk.loose)setTip(matchMedia('(pointer:coarse)').matches?'用两根手指，把它揉成团':'拖动揉一揉，把它们拢成团');
   else setTip(yolk.stirred?'来回揉，让蛋黄和蛋白混在一起':'把袋底的蛋黄往上推');
   return;
 }
 if(cracked===total)setTip('脆皮全碎啦，继续揉软芯吧');
 else if(cracked/total>.68)setTip('揉开剩下的脆皮，或再来一颗');
 else setTip('换个位置，接着捏');
}
function scatter(x,y,n,strength){
 if(reduced.matches)return;
 const origin=mesh.point(x,y);
 for(let j=0;j<n&&chips.length<82;j++){
  const a=rand(0,TAU),s=rand(.36,1.56)*strength;
  const r=rand(.009,.043),path=[];
  for(let i=0;i<5;i++){let a=i*TAU/5,k=r*rand(.54,1.2);path.push([Math.cos(a)*k,Math.sin(a)*k]);}
  chips.push({x:origin.sx,y:origin.sy,dx:Math.cos(a)*s,dy:Math.sin(a)*s-.68,vz:rand(.65,1.5),
    age:0,angle:a,r,spin:rand(-9,9),ttl:rand(.37,.72),path,paint:Math.random()>.18?model[8]:'#fff0cf'});
 }
}
function drawDetails(dt){
 const c=fx,W=detail.width,H=detail.height;
 if(flavor===EGG)yolk.prepare(W);
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,H);
 c.setTransform(W/3,0,0,H/3.2,W*.5,H*.5);
 c.save();
 if(flavor===EGG)c.globalAlpha=clamp(1-yolk.collapse*1.34);
 if(c.globalAlpha>.01)face(c,flavor,true,stress,closing);
 c.restore();
 if(flavor===EGG)yolk.paint(c);
 for(const p of chips){
   p.age+=dt;p.x+=p.dx*dt;p.y+=p.dy*dt;p.dy+=4.8*dt;p.angle+=p.spin*dt;
   const life=p.age/p.ttl;
   const z=Math.max(0,p.vz*p.age-2.05*p.age*p.age);
   c.save();c.globalAlpha=clamp((1-life)*4);
   if(p.y<1.4)ellipse(c,p.x+.018,p.y+.03,p.r*1.15,p.r*.5,'rgba(82,24,17,.12)');
   c.translate(p.x,p.y-z);c.rotate(p.angle);c.scale(1,Math.sin(p.age*15+p.spin)*.81+.23);
   c.beginPath();for(const pt of p.path)c.lineTo(pt[0],pt[1]);c.closePath();
   c.strokeStyle='rgba(128,59,44,.65)';c.lineWidth=.005;c.stroke();c.fillStyle=p.paint;c.fill();
   c.beginPath();c.moveTo(...p.path[2]);c.lineTo(...p.path[3]);c.strokeStyle='#ffffffad';c.stroke();c.restore();
 }
 chips=chips.filter(p=>p.age<p.ttl);
 if(flavor===EGG)glossPouch(c,$("wrapper"),yolk,stress);
}
// The first burst propagates as a short wave. Each polygon can only break once.
function crackAt(f,intensity){
 let broken=0;
 const extent=(.50+.18*intensity)*(level===0?1.1:level===2?.91:1);
 for(const s of shards){
  const x=s.x-f.ax,y=s.y-f.ay,r=Math.sqrt(x*x+.84*y*y);
  if(r>extent*(1.23-.23*s.resist))continue;
  if(!s.damage&&s.visible)broken++;
  s.damage=Math.max(s.damage,clamp((1-r/extent)*1.59+.08,.11,1));
  if(!s.arrival)s.arrival=elapsed+r*.139;
  s.ux=x/(r+.05);s.uy=y/(r+.05);
  if(r<.22)s.wear=clamp(s.wear+.21*intensity/s.resist);
 }
 if(broken){
  cracked+=broken;
  const st=clamp(.33+broken*.042,.4,1);
  if(broken>=4)foley.crack(st,f.ax);else foley.crumble(.74,f.ax);
  buzz(broken>8?23:11);
  if(!reduced.matches)mesh.impulse(f.ax,f.ay,st);
  scatter(f.ax,f.ay,Math.min(11,1+Math.ceil(broken/2)),st);
 }else foley.rub(.4,f.ax);
 if(flavor===EGG)yolk.puncture(f);
 f.snapped=true;f.snapTime=elapsed;
}
function moveBreaks(f,dt,distance){
 let fresh=0,loose=0;
 for(const s of shards){
  const x=s.x-f.ax,y=s.y-f.ay,r=Math.sqrt(x*x+.85*y*y);
  if(r>.64)continue;
  if(r<.5*(1.21-s.resist*.21)){
    if(!s.damage&&s.visible)fresh++;
    s.damage=Math.max(s.damage,clamp(1.55-2.67*r,.13,1));
    if(!s.arrival)s.arrival=elapsed+r*.093;
    s.ux=x/(r+.077);s.uy=y/(r+.077);
  }
  if(!s.damage)continue;
  let power=clamp(1-r/.51);
  s.wear=clamp(s.wear+power*(dt*.49+distance*1.53)*f.force/s.resist,0,1.04);
  if(s.wear>.78&&!s.popped){
   s.popped=true;
   if(s.visible){scatter(s.x,s.y,3,.68);loose++;}
  }
 }
 if(fresh||loose){
  cracked+=fresh;
  if(fresh>3)foley.crack(clamp(.3+fresh*.077),f.ax);
  else foley.crumble(clamp(.2+fresh*.14+loose*.09),f.ax);
  if(fresh>0)buzz(7);
 }
}
function updateShell(dt){
 let busy=false;
 for(const s of shards){
   if(s.damage<=0||elapsed<s.arrival){if(s.damage)busy=true;continue;}
   const t=elapsed-s.arrival;
   const jump=Math.sin(clamp(t/.21)*Math.PI)*s.damage;
   const goal=clamp(s.damage+s.wear*.86);
   s.open+= (goal-s.open)*(1-Math.exp(-dt*36));
   const op=s.open,wear=s.wear;
   const pressure=op*(.33+.67*stress);
   const next=clamp(1-.077*op-.102*pressure-.09*jump-.93*wear**1.44);
   s.size+= (next-s.size)*(1-Math.exp(-dt*28));
   const push=.026*jump+.023*pressure+.009*op+.026*wear;
   s.ox=(s.ux||0)*push+.022*op*s.rx;
   s.oy=(s.uy||0)*push+.022*op*s.ry-.046*jump;
   const a=s.twist*(pressure*.42+1.19*wear+.33*jump+.12*op);
   s.foil=1-s.tilt*s.tilt*(.27*op+.23*jump+.28*pressure);
   s.sa=Math.sin(a);s.ca=Math.cos(a);
   s.light=1+(.18*s.tilt-.045)*pressure+(.09*s.ry)*op+.13*jump;
   if(t<.24||Math.abs(goal-op)>.003||Math.abs(next-s.size)>.003)busy=true;
 }
 return busy;
}
function coords(ev){
 const r=scene.getBoundingClientRect();
 return {x:clamp((ev.clientX-r.left)*2/r.width-1,-1.5,1.5),y:clamp((ev.clientY-r.top)*2/r.height-1,-1.51,1.51)};
}
function updatePair(){
 const [a,b]=contacts.values();pair=null;
 if(a&&b){
  const dx=a.x-b.x,dy=a.y-b.y;
  const length=Math.hypot(dx,dy);
  if(length<.06)return;
  pair={a,b,length};
  pinch.ux=dx/length;pinch.uy=dy/length;
  pinch.mx=(a.x+b.x)/2;pinch.my=(a.y+b.y)/2;
 }
}
function hitsEgg(x,y){
 const a=x/(.981*(1+.158*y-.024*y*y));
 return a*a+Math.abs(y/.98)**(y>0?2.41:1.88)<1.038;
}
function begin(id,x,y,pressure=0){
 if(!art||contacts.has(id)||contacts.size>=5)return;
 foley.unlock(typeof id==='number');
 const hit=mesh.local(x,y);
 if(contacts.size===0){ghosts=[];sleepTime=0;}
 const f={x,y,ax:hit.x,ay:hit.y,tx:0,ty:0,age:0,originX:x,originY:y,baseX:hit.x,baseY:hit.y,
  snapped:false,force:.09,pressure,travel:0};
 const spent=shards.filter(s=>(s.x-hit.x)**2+(s.y-hit.y)**2<.083);
 f.film=flavor===EGG&&(yolk.loose||!hitsEgg(x,y));
 if(flavor===EGG)foley.film(.44,x);
 if(!f.film&&spent.length&&spent.every(s=>s.damage>.65)){f.snapped=true;f.snapTime=elapsed-.18;f.force=.23;if(flavor===EGG)yolk.puncture(f);}
 contacts.set(id,f);updatePair();
 if(!f.film)foley.press(.27+cracked/total*.42,x);
 play.classList.add('busy');
 wake();
}
function move(id,x,y,pressure=0){
 const f=contacts.get(id);if(!f)return;
 f.travel+=Math.min(.39,Math.hypot(x-f.x,y-f.y));
 f.x=x;f.y=y;f.pressure=pressure;wake();
}
function end(id,cancel=false){
 const f=contacts.get(id);if(!f)return;
 if(!cancel){
  if(flavor===EGG)foley.film(.31,f.x);
  if(f.film){if(yolk.opened)foley.knead(.31,f.x);}
  else if(!f.snapped){crackAt(f,.48);f.force=.68;}
  else if(f.age<.115){
    f.force=Math.max(.67,f.force);
    moveBreaks(f,.04,.14);
  }
  // Flush the unsampled tail of a short flick even if it ended between frames.
  if(flavor===EGG&&yolk.opened&&Math.hypot(f.x-(f.pouchX??f.originX),f.y-(f.pouchY??f.originY))>.006){
    lastMoves.push({...f,force:Math.max(f.force,.52)});
  }
  f.endForce=f.force;f.fade=f.age<.16 ? .091 : .043;f.tail=f.fade;
  ghosts.push(f);
  if(!f.film)foley.release(f.force,f.x);
 }
 contacts.delete(id);updatePair();
 if(!contacts.size){play.classList.remove('busy');hint();}
 wake();
}
function cancelAll(){for(const id of contacts.keys())end(id,true);ghosts=[];}
el.addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 e.preventDefault();
 const {x,y}=coords(e);
 if(flavor!==EGG&&!contacts.size&&x*x+Math.abs(y)**2.4>1.17)return;
 el.setPointerCapture(e.pointerId);begin(e.pointerId,x,y,e.pressure);
});
el.addEventListener('pointermove',e=>{
 if(!contacts.has(e.pointerId))return;
 const {x,y}=coords(e);move(e.pointerId,x,y,e.pressure);
});
el.addEventListener('pointerup',e=>{
 foley.unlock();
 if(flavor===EGG&&contacts.has(e.pointerId)){
   const {x,y}=coords(e);move(e.pointerId,x,y,e.pressure);
 }
 end(e.pointerId);
});
el.addEventListener('lostpointercapture',e=>end(e.pointerId,true));
el.addEventListener('pointercancel',e=>end(e.pointerId,true));
window.addEventListener('blur',cancelAll);
function pauseGame(){cancelAll();foley.stop();}
window.addEventListener('pagehide',pauseGame);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)pauseGame();
 else{previous=0;forceDraw=true;wake();}
});
for(const e of ['gesturestart','gesturechange','gestureend','contextmenu'])play.addEventListener(e,x=>x.preventDefault(),{passive:false});
let keyTimer;
window.addEventListener('keydown',e=>{
 if($('guide').open||e.metaKey||e.altKey||e.ctrlKey)return;
 if(e.code==='KeyR'&&!e.repeat){foley.unlock();fresh(flavor);return;}
 if(/^Digit[1-6]$/.test(e.code)&&!e.repeat){foley.unlock();fresh(+e.code[5]-1);return;}
 if(e.target.closest('button,input'))return;
 if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(!e.repeat)begin('key',0,0);return;}
 if(e.code.startsWith('Arrow')){
  e.preventDefault();const active=contacts.has('key');
  const id=active?'key':'arrow';
  if(!contacts.has(id))begin(id,0,0);
  const f=contacts.get(id);if(!f)return;
  const x=f.x+.132*((e.code==='ArrowRight')-(e.code==='ArrowLeft'));
  const y=f.y+.132*((e.code==='ArrowDown')-(e.code==='ArrowUp'));
  move(id,clamp(x,-1,1),clamp(y,-1,1));
  clearTimeout(keyTimer);keyTimer=setTimeout(()=>end('arrow'),270);
 }
});
window.addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='Enter')end('key');});
el.addEventListener('click',e=>{if(!e.detail&&e.pointerType===''&&!contacts.size){begin('assist',0,0);setTimeout(()=>end('assist'),360);}});
function wake(){
 if(!wakeId){previous=performance.now()-16;wakeId=requestAnimationFrame(frame);}
}
let blinkTimer=0;
function frame(now){
 if(!art){wakeId=0;return;}
 const dt=clamp((now-previous)*.001,.003,.094);
 previous=now;elapsed+=dt;age+=dt;
 const active=contacts.size>0;
 let max=0;
 for(const f of contacts.values()){
  f.age+=dt;
  if(flavor===EGG){
    if(yolk.loose)f.film=true;
    if(f.film){
      const inEgg=!yolk.loose&&hitsEgg(f.x,f.y);
      if(!inEgg||yolk.opened){
        f.force+=(.95-f.force)*(1-Math.exp(-dt*27));
        max=Math.max(max,f.force);continue;
      }
      f.film=false;f.originX=f.baseX=f.ax=f.x;f.originY=f.baseY=f.ay=f.y;
      f.age=0;f.travel=0;
    }
  }
  // Pressure from a stylus accelerates shell failure. Ordinary capacitance
  // screens report a constant .5, so use duration and travel there.
  const pressure=clamp((f.pressure-.51)*2);
  const threshold=model[9]*[.54,1,1.87][level];
  const load=f.age/threshold+f.travel*3.38+pressure*.63;
  const x=f.x-f.originX,y=f.y-f.originY;
  const hold=pair ? .13 : .36;
  const dx=Math.tanh(x*1.94)*hold,dy=Math.tanh(y*1.94)*hold;
  const goalX=clamp(f.baseX+x-dx,-1,1),goalY=clamp(f.baseY+y-dy,-1,1);
  const dist=Math.hypot(goalX-f.ax,goalY-f.ay);
  const lerp=1-Math.exp(-dt*(dist>.14?34:25));
  const amount=dist*lerp;
  const oldX=f.ax,oldY=f.ay;
  f.ax+=lerp*(goalX-f.ax);f.ay+=lerp*(goalY-f.ay);
  f.tx+=((f.x-f.ax)*.89-f.tx)*(1-Math.exp(-dt*29));
  f.ty+=((f.y-f.ay)*.89-f.ty)*(1-Math.exp(-dt*29));
  f.tx=clamp(f.tx,-.43,.43);f.ty=clamp(f.ty,-.43,.43);
  if(!f.snapped&&load>=1)crackAt(f,.95);
  const bounce=f.snapped ? .145*Math.sin(clamp((elapsed-f.snapTime)*8)*Math.PI):0;
  const target=f.snapped ? .86+.14*ease((load-1)/2)+bounce:.10+.24*load;
  f.force+= (target-f.force)*(1-Math.exp(-dt*(f.snapped?52:29)));
  if(f.snapped){
   if(amount>.19){
     // Subdivide large moves so a quick swipe cannot skip intact plates.
     const endX=f.ax,endY=f.ay,steps=Math.ceil(amount/.15);
     for(let k=1;k<=steps;k++){
       f.ax=oldX+(endX-oldX)*k/steps;f.ay=oldY+(endY-oldY)*k/steps;
       moveBreaks(f,dt/steps,amount/steps);
     }
   }else moveBreaks(f,dt,amount);
   if(flavor!==EGG&&amount>.002)foley.rub(clamp(amount/dt*.27),f.ax);
  }
  max=Math.max(max,f.force);
 }
 for(const f of ghosts){
   f.force=f.endForce*clamp(f.tail/f.fade*1.67);f.tail-=Math.min(.041,dt);f.tx*=.83;f.ty*=.83;max=Math.max(max,f.force);
 }
 ghosts=ghosts.filter(f=>f.tail>0);
 const fingers=[...contacts.values(),...ghosts.slice(-2)].filter(f=>!f.film);
 const gap=pair?pair.length-Math.hypot(pair.a.x-pair.b.x,pair.a.y-pair.b.y):0;
 const squeeze=pair?clamp(gap*.64+.135*max,-.42,.64):0;
 pinch.weight+=(squeeze-pinch.weight)*(1-Math.exp(-dt*23));
 stress+=(max-stress)*(1-Math.exp(-dt*(active?31:13/model[10])));
 const stillMoving=active||fingers.length||sleepTime<.32||Math.abs(pinch.weight)>.001;
 const flowing=flavor===EGG&&yolk.update(dt,[...contacts.values(),...lastMoves],shards,pinch);
 lastMoves.length=0;
 const shellActive=(flavor!==EGG||yolk.collapse<.999)&&updateShell(dt);
 let deformation=0;
 const repaint=stillMoving||forceDraw||shellActive;
 const collapse=flavor===EGG?yolk.collapse:0;
 if(flavor===EGG){
   surface.style.opacity=String(1-collapse);
   surface.style.transform=collapse>0?'translateY('+(collapse*10)+'%) scale('+(1-collapse*.25)+','+(1-collapse*.39)+')':'';
 }
 if(repaint){
   if(collapse<.999){
     deformation=mesh.step(dt,fingers,pinch,model[10]);
     mesh.draw(shards,art);
   }
   $('first').style.display='none';forceDraw=false;
   shade.style.transform='scale('+(1+stress*.14-pinch.weight*.17)+','+(1+stress*.38)+')';
   shade.style.opacity=''+((.94+stress*.06)*(1-collapse));
 }
 if(blinkAt===0)blinkAt=now+rand(2600,4700);
 closing=(now>=blinkAt&&now<blinkAt+166&&!active&&!reduced.matches)?Math.sin((now-blinkAt)/166*Math.PI):0;
 if(now>=blinkAt+166)blinkAt=now+rand(3000,6650);
 drawDetails(dt);
 sleepTime=active||fingers.length||deformation>.001||shellActive?0:sleepTime+dt;
 if(active||flowing||chips.length||sleepTime<.33||closing>0){
   wakeId=requestAnimationFrame(frame);
 }else{
   wakeId=0;clearTimeout(blinkTimer);
   if(!reduced.matches)blinkTimer=setTimeout(wake,Math.max(32,blinkAt-performance.now()));
 }
}
// A switch for real sensor data. Dragging the same control while it is off
// supplies a temporary downhill direction on devices without sensors.
const gravity=$('gravity'),ball=$('levelBall');
let noticeTimer=0,drag=null,blockClick=false;
function notice(message,ms=2900){
 clearTimeout(noticeTimer);
 $('hint').textContent=message;
 noticeTimer=setTimeout(()=>{noticeTimer=0;$('hint').textContent=lastHint;},ms);
}
function gravityVector(v){
 const x=v?v.x:0,y=v?v.y:1;
 ball.setAttribute('transform','translate('+(x*5.65).toFixed(2)+' '+(y*5.65).toFixed(2)+')');
 yolk.setGravity(v);
 if(flavor===EGG&&yolk.opened)wake();
}
const tilt=new PouchTilt((state,reason)=>{
 const on=state==='on',waiting=state==='requesting'||state==='waiting';
 gravity.setAttribute('aria-pressed',String(on));
 gravity.setAttribute('aria-busy',String(waiting));
 gravity.title=on?'关闭重力感应':waiting?'取消开启':'开启重力感应';
 if(flavor!==EGG)return;
 if(state==='waiting')notice('轻轻倾斜手机，等待感应…');
 if(on){
   hint();
   notice(yolk.opened?'倾斜手机，看看馅料往哪儿流':'重力已开启，捏破后倾斜手机',2200);
 }
 if(reason){
   hint();
   if(reason==='disabled')notice('重力已关闭，馅料会流回袋底',1700);
   else if(reason==='denied')notice('未获运动权限，按住「重力」拖动也能玩',4800);
   else notice('未检测到感应，可按住「重力」拖动',4800);
 }
},gravityVector);
function syncGravity(){
 gravity.hidden=flavor!==EGG;
 const visible=flavor===EGG&&!document.hidden;
 if(!visible){drag=null;gravity.classList.remove('dragging');}
 tilt.setVisible(visible);
}
document.addEventListener('visibilitychange',syncGravity);
gravity.addEventListener('click',e=>{
 if(blockClick&&e.detail){blockClick=false;return;}
 tilt.toggle();
});
gravity.addEventListener('pointerdown',e=>{
 blockClick=false;
 if(e.button!==0||drag||tilt.state!=='off')return;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
 gravity.setPointerCapture(e.pointerId);
});
gravity.addEventListener('pointermove',e=>{
 if(!drag||e.pointerId!==drag.id)return;
 const x=e.clientX-drag.x,y=e.clientY-drag.y,d=Math.hypot(x,y);
 if(!drag.moved){
   if(d<7)return;
   drag.moved=blockClick=true;
   gravity.classList.add('dragging');
   notice('朝想让馅料流动的方向拖',2000);
 }
 const scale=1/Math.max(40,d);
 gravityVector({x:x*scale,y:y*scale});
});
function releaseGravity(e){
 if(!drag||e.pointerId!==drag.id)return;
 if(drag.moved){gravity.classList.remove('dragging');gravityVector(null);}
 drag=null;
}
for(const name of ['pointerup','pointercancel','lostpointercapture'])gravity.addEventListener(name,releaseGravity);
function soundUI(){
 $('sound').setAttribute('aria-pressed',sound);
 $('sound').title=sound?'关闭声音':'开启声音';
}
const audioError='声音没能启动，点右上角的小喇叭重试';
foley.onBlocked=()=>{
 sound=false;
 soundUI();
 notice(audioError,4200);
};
if(!sound)foley.mute(true);
soundUI();
$('sound').onclick=()=>{
 sound=!sound;
 prefs.put('sound',+sound);
 soundUI();
 foley.mute(!sound);
 if(sound){
   if($('hint').textContent===audioError){
     clearTimeout(noticeTimer);noticeTimer=0;$('hint').textContent=lastHint;
   }
   foley.fresh();
 }
};
$('reset').onclick=()=>{foley.unlock();fresh(flavor);};
const guide=$('guide');
$('help').onclick=()=>{cancelAll();guide.showModal();};
$('close').onclick=$('done').onclick=()=>guide.close();
guide.addEventListener('click',e=>{if(e.target===guide){const b=guide.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)guide.close();}});
const options=[...$('levels').children];
function updateLevel(){options.forEach((el,j)=>el.setAttribute('aria-pressed',j===level));}
options.forEach((el,j)=>el.onclick=()=>{level=j;updateLevel();prefs.put('shell',j);buzz(8);});
updateLevel();
if(vibrates){
 $('vibrow').hidden=false;$('vibrate').checked=haptics;
 $('vibrate').onchange=()=>{haptics=$('vibrate').checked;prefs.put('buzz',+haptics);buzz(12);};
}
const entry=()=>(location.hash==='#egg'||new URLSearchParams(location.search).get('flavor')==='egg')?EGG:0;
window.addEventListener('hashchange',()=>fresh(entry(),true));
fresh(entry(),true);size();
})();
