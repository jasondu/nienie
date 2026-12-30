// Headless checks of the JS physics model. No DOM or GPU is needed.
const assert=require('node:assert/strict');
global.window=global;
require('../dist/fractures.js');
require('../dist/renderer.js');
const mesh=new MochiMesh({getContext(){return null;},addEventListener(){}});
let maxCount=0;
mesh.screen={paint(buf,base,count){
 assert(count<=buf.length);
 assert(count%21===0);
 for(let i=0;i<count;i++){
   if(!Number.isFinite(buf[i])) throw new Error('Non-finite vertex '+i);
 }
 maxCount=Math.max(maxCount,count/7);
}};
const defaultPinch={weight:0,ux:1,uy:0,mx:0,my:0};
const contact=(ax,ay,force=1,tx=0,ty=0)=>({ax,ay,force,tx,ty});
function run(fingers,options={},frames=20){
 for(let n=0;n<frames;n++)mesh.step(1/60,fingers,{...defaultPinch,...options},1);
 const left=mesh.point(-.956,0),right=mesh.point(.956,0);
 return +(right.sx-left.sx).toFixed(3);
}
let rest=run([]),tight=run([contact(-.27,0,1,.08),contact(.27,0,1,-.08)],{weight:.53}),out=run([contact(-.88,0,1,-.12),contact(.88,0,1,.12)],{weight:-.32});
assert(tight<rest*.85&&out>rest);
let edge=run([contact(.83,0)]);
const mid=mesh.point(.82,0);
assert(mid.sx<.73);
const center=run([contact(0,0)]);
assert(center>rest);
const after=run([],{},100);
assert(Math.abs(after-rest)<.0001);
console.log({rest,tight,out,edge,center,after});
for(let n=0;n<140;n++){
 const polys=makeFractures(n+1,[95,101,130,139,154][n%5]);
 const fingers=Array.from({length:1+n%5},(_,j)=>contact(Math.cos(n+j*2)*.78,Math.sin(n+j*.9)*.86,.83,Math.sin(j*3)*.255,0));
 run(fingers,{weight:(n%15-7)*.057},5);
 let area=0;
 for(const s of polys){
   const metrics={size:.7,open:1,ox:.01,oy:.02,ca:1,sa:0,light:1,foil:1};
   Object.assign(s,metrics);
   const p=s.pts;
   for(let i=0;i<p.length;i++){
     const a=p[i],b=p[(i+1)%p.length],cross=(a.x-s.x)*(b.y-s.y)-(a.y-s.y)*(b.x-s.x);
     assert(cross>0);
     area+=cross*.5;
   }
 }
 assert(Math.abs(area-4)<1e-9);
 mesh.draw(polys,{});
}
console.log('140 randomized fracture meshes passed. Peak vertex usage',maxCount);
