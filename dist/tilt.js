// Local to this page. Only subscribe to orientation while the player has
// enabled it and the egg is visible. No heading or absolute position needed.
(() => {
'use strict';
const rad=Math.PI/180;
function project(beta,gamma,angle=0){
 if(!Number.isFinite(beta)||!Number.isFinite(gamma))return null;
 const b=beta*rad,g=gamma*rad,a=angle*rad;
 // Gravity projected onto the device plane, with positive y down in CSS.
 // Rotation about the vertical (alpha) cancels out of this projection.
 const x=Math.cos(b)*Math.sin(g),y=Math.sin(b);
 const mag=Math.hypot(x,y);
 if(mag<=.042)return {x:0,y:0};
 // Filter the first 2.4 degrees and reach full tilt at about 40 degrees.
 const gain=Math.min(1,(mag-.042)*1.66)/mag;
 return {x:(x*Math.cos(a)+y*Math.sin(a))*gain,
         y:(y*Math.cos(a)-x*Math.sin(a))*gain};
}
class PouchTilt {
 constructor(onState,onVector,host=window){
   this.state='off';this.host=host;
   this.onState=onState;this.onVector=onVector;
   this.visible=false;this.wanted=false;this.ticket=0;
   this.receive=e=>{
     if(!this.listening||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
     this.last={beta:e.beta,gamma:e.gamma};this.rotate();
   };
   this.rotate=()=>{
     if(!this.listening||!this.last)return;
     const h=this.host;
     const angle=h.screen?.orientation?.angle??h.orientation??0;
     const v=project(this.last.beta,this.last.gamma,angle);
     if(!v)return;
     if(this.state!=='on'){
       clearTimeout(this.timer);this.change('on');
     }
     const prev=this.vector;
     if(prev&&Math.hypot(v.x-prev.x,v.y-prev.y)<.022&&(v.x||v.y||(!prev.x&&!prev.y)))return;
     this.vector=v;
     this.onVector(v);
   };
 }
 change(state,reason){
   this.state=state;this.onState(state,reason);
 }
 setVisible(show){
   if(show===this.visible)return;
   this.visible=show;
   if(!show){
     this.detach();
     // Permission prompts may return after a flavour change.
     if(this.state==='requesting'){this.ticket++;this.wanted=false;}
     this.change('off');this.onVector(null);
   }else if(this.wanted)this.listen();
 }
 async toggle(){
   if(!this.visible)return;
   if(this.state!=='off'){this.stop('disabled');return;}
   const h=this.host,orientation=h.DeviceOrientationEvent;
   if(h.isSecureContext===false||(!orientation&&!('ondeviceorientation' in h))){
     this.stop('unsupported');return;
   }
   const ticket=++this.ticket;
   this.change('requesting');
   try{
     // Safari requires the request in the original button click.
     const api=typeof orientation?.requestPermission==='function'?orientation:h.DeviceMotionEvent;
     if(typeof api?.requestPermission==='function'){
       const grant=await api.requestPermission();
       if(ticket!==this.ticket)return;
       if(grant!=='granted'){this.stop('denied');return;}
     }
     if(ticket!==this.ticket||!this.visible)return;
     this.wanted=true;this.listen();
   }catch{
     if(ticket===this.ticket)this.stop('denied');
   }
 }
 listen(){
   if(this.listening)return;
   this.change('waiting');
   this.listening=true;
   const h=this.host;
   h.addEventListener('deviceorientation',this.receive);
   h.addEventListener('orientationchange',this.rotate);
   h.screen?.orientation?.addEventListener?.('change',this.rotate);
   // Some embedded browsers expose the API yet never deliver a reading.
   this.timer=setTimeout(()=>{if(this.state==='waiting')this.stop('missing');},2600);
 }
 detach(){
   clearTimeout(this.timer);
   const h=this.host;
   h.removeEventListener('deviceorientation',this.receive);
   h.removeEventListener('orientationchange',this.rotate);
   h.screen?.orientation?.removeEventListener?.('change',this.rotate);
   this.listening=false;this.last=this.vector=null;
 }
 stop(reason){
   this.ticket++;this.wanted=false;
   this.detach();this.change('off',reason);this.onVector(null);
 }
}
PouchTilt.project=project;
window.PouchTilt=PouchTilt;
})();
