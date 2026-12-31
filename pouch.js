/* The seal moves a few millimetres with a pull, while the centre of the
   film gathers in short, reflective folds around each finger. */
(()=>{
'use strict';
const tau=Math.PI*2;
function fold(c,x,y,theta,l,w,p,slope){
 c.save();c.translate(x,y);c.rotate(theta);
 const q=c.createLinearGradient(0,0,l,0);
 q.addColorStop(0,'rgba(255,255,255,0)');
 q.addColorStop(.28,'rgba(255,255,255,'+p+')');
 q.addColorStop(.71,'rgba(236,251,255,'+p*.31+')');
 q.addColorStop(1,'rgba(255,255,255,0)');
 c.beginPath();c.moveTo(0,0);
 c.quadraticCurveTo(l*.39,slope-w,l,slope);
 c.quadraticCurveTo(l*.4,slope+w,0,0);c.fillStyle=q;c.fill();
 c.beginPath();c.moveTo(0,0);
 c.quadraticCurveTo(l*.42,slope+w,l,slope);
 c.quadraticCurveTo(l*.39,slope+2.1*w,0,0);
 c.fillStyle='rgba(75,69,64,'+p*.18+')';c.fill();
 c.restore();
}
window.glossPouch=function(c,layer,filling,pressure){
 const x=filling.filmX,y=filling.filmY;
 layer.style.transform='translate('+(x*.068*100)+'%,'+(y*.058*100)+'%) skew('+(x*6.7)+'deg,'+(y*4.1)+'deg) scale('+(1+.006*pressure)+','+(1-.004*pressure)+')';
 if(!filling.opened||!filling.points.length)return;
 c.save();
 c.beginPath();c.roundRect(-1.164,-1.034,2.328,2.068,.11);c.clip();
 for(const f of filling.points){
   const sx=f.x,sy=f.y,p=f.press*.57;
   const a=Math.atan2(sy,sx);
   const radius=.091+p*.1;
   c.save();c.translate(sx,sy);c.scale(1,.89);
   let shade=c.createRadialGradient(0,0,.012,0,0,radius*1.76);
   shade.addColorStop(0,'rgba(129,60,20,'+p*.16+')');
   shade.addColorStop(.4,'rgba(88,53,36,'+p*.09+')');
   shade.addColorStop(.75,'rgba(120,74,29,0)');
   shade.addColorStop(1,'rgba(255,255,255,0)');
   c.fillStyle=shade;c.fillRect(-.44,-.44,.88,.88);
   c.lineCap='round';c.beginPath();
   c.arc(0,0,radius, .21,1.68);
   c.lineWidth=.017;c.strokeStyle='rgba(255,255,255,'+p*.32+')';c.stroke();
   for(let i=0;i<8;i++){
     const dir=a+i*tau/8+.163*Math.sin(i*12.2+sy*.6);
     const len=(.36+.19*Math.cos(i*7.47+a*.3))*(.97+p*.3);
     const d=radius*(.76+.27*Math.cos(i*6.97));
     fold(c,d*Math.cos(dir),d*Math.sin(dir),dir,len,.017+.01*Math.cos(i*8.4),p*(.49+.26*Math.cos(dir*3.15)),.061*Math.cos(i*7.3+sx));
   }
   c.restore();
 }
 c.restore();
};
})();
