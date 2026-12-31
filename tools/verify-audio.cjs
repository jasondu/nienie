// Exercise the actual foley code against a small, deterministic audio host.
// This checks session routing and generated samples, not a physical speaker.
'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const script = new vm.Script(fs.readFileSync(require.resolve('../dist/foley.js'),'utf8'));
const flush = () => new Promise(resolve => setImmediate(resolve));
function rig({ios=true, native=true, initial='auto', resume}={}) {
  const timers = new Set(), samples = [], starts = [], media = [];
  const session = {type:initial};
  const navigator = {userAgent:ios?'iPhone':'Android', audioSession:native?session:null};
  class Audio {
    constructor(src) {
      const bytes=Buffer.from(src.split(',')[1],'base64');
      assert.equal(bytes.toString('ascii',0,4),'RIFF');
      assert.equal(bytes.readUInt32LE(40),bytes.length-44);
      assert(bytes.subarray(44).every(v=>v===0));
      media.push(this);
    }
    play(){this.paused=false;return Promise.resolve();}
    pause(){this.paused=true;}
  }
  class AudioContext {
    constructor(){
      starts.push(session.type);
      this.state=resume?'suspended':'running';
      this.currentTime=0;
      this.sampleRate=48000;
    }
    close(){this.state='closed';return Promise.resolve();}
    resume(){return resume(this);}
    createGain(){return {connect(){},disconnect(){}};}
    createDynamicsCompressor(){
      return {threshold:{},knee:{},ratio:{},attack:{},release:{},connect(){}};
    }
    createBuffer(_,n){const data=new Float32Array(n);return {getChannelData:()=>data};}
    createBufferSource(){
      return {connect(){},start(){
        const x=this.buffer.getChannelData(0);
        if(x.length>1)samples.push(Math.max(...x.map(Math.abs)));
      }};
    }
  }
  const window={navigator,AudioContext,Audio,document:{hidden:false}};
  script.runInNewContext({window,setTimeout(fn){timers.add(fn);return fn;},clearTimeout(fn){timers.delete(fn);}});
  const result={f:window.foley,session,starts,samples,media,failures:0,timeout(){for(const fn of [...timers])fn();}};
  result.f.onBlocked=()=>result.failures++;
  return result;
}
async function verify(){
  const a=rig({initial:'ambient'});
  assert.equal(a.starts.length,0);
  a.f.mute(true);a.f.unlock();a.f.crack();
  assert.deepEqual(a.samples,[]);
  a.f.mute(false);
  assert.deepEqual(a.starts,['playback'],'request playback before creating the context');
  a.f.flavor(5);a.f.press();a.f.crack();a.f.yolk();
  assert.equal(a.samples.length,3);assert(a.samples.every(v=>v>0 && v<=1));
  a.f.stop();assert.equal(a.session.type,'ambient');
  a.f.unlock();a.f.mute(true);assert.equal(a.session.type,'ambient');
  assert.equal(a.media.length,0);
  const b=rig({native:false});
  b.f.unlock();await flush();assert.equal(b.media[0].paused,false);
  b.timeout();assert.equal(b.media[0].paused,true);
  b.f.unlock();assert.equal(b.media[0].paused,false);
  b.f.mute(true);assert.equal(b.media[0].paused,true);
  const desktop=rig({ios:false});desktop.f.unlock();
  assert.deepEqual(desktop.starts,['auto']);assert.equal(desktop.media.length,0);
  let deny=true;
  const c=rig({resume(ctx){
    if(deny)return Promise.reject(new Error('denied'));
    ctx.state='running';return Promise.resolve();
  }});
  c.f.unlock(true);await flush();assert.equal(c.failures,0,'wait for the release gesture');
  c.f.unlock();await flush();assert.equal(c.failures,1);assert.equal(c.session.type,'auto');
  deny=false;c.f.mute(false);await flush();c.timeout();
  assert.equal(c.failures,1);assert.equal(c.session.type,'playback');
  const stalled=rig({resume:()=>new Promise(()=>{})});
  stalled.f.unlock();stalled.timeout();assert.equal(stalled.failures,1);
  let reject;
  const late=rig({resume:()=>new Promise((_,bad)=>{reject=bad;})});
  late.f.unlock();late.f.stop();reject(new Error('stale'));await flush();
  assert.equal(late.failures,0);assert.equal(late.session.type,'auto');
  console.log('Audio checks passed: iOS playback, samples, mute, background, legacy media, non-iOS, retry, timeout, stale rejection.');
}
verify().catch(e=>{console.error(e);process.exitCode=1;});
