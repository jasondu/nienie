const assert=require('node:assert/strict');
global.window=global;
global.foley={yolk(){},drip(){}};
require('../dist/yolk.js');
const fake={point:(x,y)=>({sx:x,sy:y})};
function finger(x,y){return {x,y,ax:x,ay:y,force:1,tx:0,ty:0};}
function tick(o,fs,n=1,rate=60){
 let awake;
 for(let i=0;i<n;i++)awake=o.update(1/rate,fs,[],{weight:0});
 return awake;
}
function stats(o){
 let pigment=0,mix=0,h=0,corner=0;
 for(const p of o.particles){
   assert(Math.abs(p.x)<=1.2571&&Math.abs(p.y)<=1.1081);
   assert(p.c>=0&&p.c<=1);pigment+=p.c;h+=p.c*p.y;
   mix+=4*p.c*(1-p.c);corner+=p.y>.91?p.c:0;
 }
 assert(Math.abs(pigment-o.gold)<1e-6);
 return {count:o.particles.length,white:o.whites,yolk:o.gold,corner:Math.round(corner),meanY:+(h/o.gold).toFixed(3),blended:+mix.toFixed(3),collapse:o.collapse};
}
const o=new SaltedYolk(fake),f=finger(.1,.1);
o.puncture(f);tick(o,[],5);assert.equal(o.gold,0);
const early=tick(o,[],31);console.log('0.6s',stats(o));
const asleep=tick(o,[],219);const atRest=stats(o);console.log('4.25s',atRest);assert.equal(asleep,false);
assert(atRest.corner>2);
const g=finger(.12,1.06);tick(o,[g]);
for(let i=0;i<33;i++){g.y-=.044;tick(o,[g]);}
const lifted=stats(o);console.log('Lift',lifted);
assert(lifted.meanY<atRest.meanY-.1);
for(let k=0;k<5;k++){
 for(let j=0;j<35;j++){const t=j/35*Math.PI*2;g.x=.95*Math.sin(t);g.y=.37+.7*Math.cos(t);tick(o,[g]);}
 console.log('Fold',k,stats(o));
}
assert(o.mixed>1&&o.loose);
const mass=stats(o).count;
assert.equal(tick(o,[],300),false);assert.equal(stats(o).count,mass);
o.reset();assert(!o.opened&&o.particles.length===0&&o.whites===0);
const t=finger(-.1,-.1);o.puncture(t);tick(o,[t],96);console.log('Hold',stats(o));assert(o.gold>atRest.yolk);
// Repeated two-finger compression and release, including dragging past a seam.
// The blended contents must still respond to both fingers after the shell is gone.
for(const rate of [30,90]){
 const a=finger(-.85,.59),b=finger(.85,.59);
 for(let i=0;i<rate*2.5;i++){
   const t=i*2*Math.PI/rate;
   a.x=-(.81+.61*Math.cos(t));b.x=-a.x;
   a.y=.12+.72*Math.cos(t);b.y=.12+.75*Math.cos(t+.07);
   o.update(1/rate,[a,b],[],{weight:Math.max(0,.6-.6*Math.abs(a.x))});
   if(i%10===0)stats(o);
 }
 assert(o.loose);
 const squeezed=stats(o);
 assert(squeezed.blended>200);
 tick(o,[],3*rate,rate);
 const settled=stats(o);
 assert.equal(squeezed.count,mass);
 assert.equal(settled.count,mass);
 assert(settled.meanY-squeezed.meanY>.08);
 // At rest the material should reunite, not freeze in a ring at the edges.
 const cx=o.particles.reduce((a,p)=>a+p.x,0)/mass;
 const cy=o.particles.reduce((a,p)=>a+p.y,0)/mass;
 assert(o.particles.filter(p=>Math.hypot(p.x-cx,p.y-cy)<.34).length>35);
 console.log('Two-finger test',rate,'Hz',squeezed.meanY,settled.meanY);
}
