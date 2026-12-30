// Run with node tools/verify-tilt.cjs. No DOM, hardware, audio or GPU needed.
'use strict';
const assert=require('node:assert/strict');
global.window=global;
global.foley={yolk(){},drip(){}};
require('../dist/tilt.js');
require('../dist/yolk.js');

function checkVector(v,x,y){
  assert(v&&Math.hypot(v.x-x,v.y-y)<1e-6,
    'Expected gravity '+[x,y]+', got '+JSON.stringify(v));
}
function projection(){
  const project=PouchTilt.project;
  for(const [b,g,a,x,y] of [
    [0,0,0,0,0],[1,-1,0,0,0],[45,0,0,0,1],[-45,0,0,0,-1],
    [0,45,0,1,0],[0,-45,0,-1,0],[0,45,90,0,-1],[45,0,90,1,0],
    [45,0,180,0,-1],[45,0,270,-1,0],[0,45,-90,0,1],[90,50,0,0,1]
  ])checkVector(project(b,g,a),x,y);
  for(const val of [null,undefined,NaN,Infinity]){
    assert.equal(project(val,0),null);assert.equal(project(0,val),null);
  }
  const slope=project(30,45);
  assert(Math.abs(slope.x/slope.y-Math.sqrt(1.5))<1e-6);
  assert(project(0,5).x>0&&project(0,5).x<project(0,25).x);
}
function rig(onVector=()=>{}){
  const screen=new EventTarget(),h=new EventTarget(),states=[],vectors=[];
  screen.angle=0;
  Object.assign(h,{screen:{orientation:screen},isSecureContext:true,DeviceOrientationEvent:{}});
  const tilt=new PouchTilt((state,why)=>states.push([state,why]),v=>{
    vectors.push(v);onVector(v);
  },h);
  const read=(beta,gamma)=>h.dispatchEvent(Object.assign(new Event('deviceorientation'),{beta,gamma}));
  return {h,tilt,read,screen,states,vectors};
}
async function permission(){
  const {h,tilt,read,screen,states,vectors}=rig();
  let calls=0;
  h.DeviceOrientationEvent.requestPermission=()=>{calls++;return Promise.resolve('granted');};
  await tilt.toggle();assert.equal(calls,0); // Hidden pouch
  tilt.setVisible(true);
  const clicked=tilt.toggle();
  assert.equal(calls,1,'request must occur synchronously within click');
  await clicked;read(null,null);assert.equal(tilt.state,'waiting');
  read(0,45);assert.equal(tilt.state,'on');checkVector(vectors.at(-1),1,0);
  screen.angle=90;screen.dispatchEvent(new Event('change'));
  checkVector(vectors.at(-1),0,-1);
  screen.angle=undefined;h.orientation=-90;h.dispatchEvent(new Event('orientationchange'));
  checkVector(vectors.at(-1),0,1);
  tilt.setVisible(false);read(0,-45);assert.equal(vectors.at(-1),null);
  tilt.setVisible(true);read(0,-45);checkVector(vectors.at(-1),0,-1);
  assert.equal(calls,1);
  await tilt.toggle();read(35,0);assert.equal(vectors.at(-1),null);
  assert.deepEqual(states.at(-1),['off','disabled']);
  for(const request of [async()=>'denied',async()=>{throw Error('blocked');}]){
    h.DeviceOrientationEvent.requestPermission=request;
    await tilt.toggle();read(45,0);
    assert.deepEqual(states.at(-1),['off','denied']);assert.equal(vectors.at(-1),null);
  }
  let grant;
  h.DeviceOrientationEvent.requestPermission=()=>new Promise(resolve=>{grant=resolve;});
  const pending=tilt.toggle();tilt.setVisible(false);grant('granted');await pending;
  tilt.setVisible(true);read(0,45);assert.equal(tilt.state,'off'); // stale prompt
  h.isSecureContext=false;await tilt.toggle();assert.deepEqual(states.at(-1),['off','unsupported']);
  h.isSecureContext=true;delete h.DeviceOrientationEvent;
  await tilt.toggle();assert.deepEqual(states.at(-1),['off','unsupported']);
  h.ondeviceorientation=null;
  let expire;
  const original=setTimeout;
  try{
    global.setTimeout=fn=>{expire=fn;};
    await tilt.toggle();read(null,0);expire();
  }finally{global.setTimeout=original;}
  assert.deepEqual(states.at(-1),['off','missing']);
  console.log('Permission, timeout, late result, rotation and visibility passed');
}
async function flow(){
  const egg=new SaltedYolk({point:(sx,sy)=>({sx,sy})});
  const {tilt,read,vectors}=rig(v=>egg.setGravity(v));
  const tick=(touches=[])=>egg.update(1/60,touches,[],{weight:0});
  tilt.setVisible(true);await tilt.toggle();
  read(0,45);assert(!tick());assert.equal(egg.particles.length,0);
  egg.puncture({ax:0,ay:0});
  function settle(){
    let frames=0;
    while(tick())assert(++frames<=660,'did not settle');
    assert(egg.resting&&frames>0);
  }
  function check(axis,sign,mass){
    let yolk=0,white=0,gold=0;
    assert.equal(egg.particles.length,mass);
    for(const p of egg.particles){
      assert(Math.abs(p.x)<=1.2571&&Math.abs(p.y)<=1.1081);
      assert(p.c>=0&&p.c<=1);
      gold+=p.c;yolk+=p.c*p[axis];white+=(1-p.c)*p[axis];
    }
    assert(Math.abs(gold-egg.gold)<1e-6&&Math.abs(mass-gold-egg.whites)<1e-6);
    yolk/=egg.gold;white/=egg.whites;
    assert(yolk*sign>.5&&white*sign>.5,'Both colours must move toward '+axis+' '+sign);
    console.log(mass,axis,sign,'yolk',yolk.toFixed(2),'white',white.toFixed(2));
  }
  settle();const mass=egg.particles.length;
  check('x',1,mass);
  const n=vectors.length;
  read(.1,45);assert.equal(vectors.length,n);assert(!tick()); // ignore jitter
  read(0,-45);assert(!egg.resting&&tick());assert(egg.gx>0,'no instant reversal');
  settle();check('x',-1,mass);
  read(-45,0);settle();check('y',-1,mass);
  read(45,0);settle();check('y',1,mass);
  read(0,0);settle();checkVector({x:egg.gx,y:egg.gy},0,0);
  const f={x:0,y:0,force:1};
  for(let i=0;i<116;i++){
    f.x=Math.sin(i/7);f.y=Math.cos(i/7);tick([f]);
  }
  assert(egg.loose&&egg.mixed>1);
  const mixedMass=egg.particles.length;assert(mixedMass>mass);
  read(0,45);settle();check('x',1,mixedMass);
  read(0,-45);settle();check('x',-1,mixedMass);
  read(45,0);settle();check('y',1,mixedMass);
  read(-45,0);settle();check('y',-1,mixedMass);
  egg.reset();checkVector({x:egg.gx,y:egg.gy},0,-1);
  await tilt.toggle();assert(!egg.tilted);checkVector({x:egg.gx,y:egg.gy},0,1);
}
(async()=>{
  projection();await permission();
  let seed=357;
  const source=Math.random;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  try{await flow();}finally{Math.random=source;}
  console.log('Pouch tilt checks passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
