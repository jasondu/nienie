// Local detail over the lit height field. Coordinates in this file are in
// 1/330ths of the egg radius. No texture swap or baked intermediate frames.
(() => {
'use strict';
function smooth(t){
 t=Math.max(0,Math.min(1,t));
 return t*t*(3-2*t);
}
function gradient(c,x,y,u,v,...colors){
 const g=c.createLinearGradient(x,y,u,v);
 colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
 return g;
}
// Follow the moving edge, so a press near the horizon never marks the bag.
function silhouette(c,mesh){
 c.beginPath();
 for(let i=0;i<80;i++){
   const a=Math.PI*i/40,b=Math.sin(a),y=.973*b;
   const x=.969*(1+.158*y-.024*y*y)*Math.sign(Math.cos(a))*Math.sqrt(1-Math.abs(b)**(b>0?2.41:1.88));
   const p=mesh.point(x,y);
   c.lineTo(p.sx,p.sy);
 }
 c.closePath();c.clip();
}
// The film is under tension in a few directions. Each little lenticular
// glint has its own two vanishing points and a softer reflected shoulder.
const folds=[
 // start, midpoint, end, thickness, reflection
 [-3,2,-62,9,-176,53,3.4,.98],[-7,1,-53,7,-117,30,1.1,.77],
 [-5,9,-69,34,-155,105,4,.95],[-7,13,-44,35,-109,88,1.6,.9],
 [-4,12,-33,47,-62,61,1.1,.82],[-2,12,-25,79,-54,98,2.3,.31],
 [-2,7,4,50,-31,96,1.6,.52],[7,16,12,42,7,71,2,.6],
 [16,35,25,51,19,95,3.3,.72],[22,33,31,58,23,79,2.1,.94],
 [27,26,39,48,35,66,2.4,.52],[37,40,46,56,53,77,2.6,.81],
 [47,29,53,33,66,57,3.4,.74],[51,26,74,43,93,67,1.8,.9],
 [61,22,96,34,148,84,1.5,.23],[74,21,93,27,108,35,1.4,.9],
 [88,12,103,10,125,24,3.1,.81],[86,4,115,0,143,11,1.2,.63],
 [73,-6,148,-34,263,-4,3.4,.98],[79,-8,129,-23,177,-14,1,.98],
 [80,-23,121,-44,165,-44,3.4,.88],[66,-22,126,-100,144,-157,2.9,.37],
 [44,-40,71,-117,61,-190,1.6,.14],[30,-40,28,-98,20,-144,4,.18],
 [28,-44,22,-85,11,-99,1.3,.19],[21,-25,17,-72,-2,-104,2,.12],
 [-9,-19,-39,-72,-95,-86,2.5,.14],[-4,-12,-43,-45,-86,-46,2,.09],
 [-3,-5,-38,-23,-95,-18,1.4,.1],[-6,-4,-33,-10,-62,-7,2,.1]
];
function streak(c,x,y,a,b,u,v,w,offset){
 const d=Math.hypot(x-u,y-v),nx=(v-y)/d,ny=(x-u)/d;
 const h=offset+w,k=offset-w;
 c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(a+nx*h,b+ny*h,u,v);
 c.quadraticCurveTo(a+nx*k,b+ny*k,x,y);c.fill();
}
function tension(c,intensity,open=false){
 const alpha=c.globalAlpha*intensity;
 for(const [x,y,a,b,u,v,w,light] of folds){
   if(open&&Math.abs(u)<88)continue;
   c.fillStyle='#1d5547';c.globalAlpha=alpha*(.022+light*.024);
   streak(c,x,y,a,b,u,v,w+13,10);
   if(u<0||v<0)streak(c,x,y,a,b,u,v,w+4,7);
   c.fillStyle='#ffffff';c.globalAlpha=alpha*(.02+light*.066);
   streak(c,x,y,a,b,u,v,w+14,0);
   streak(c,x,y,a,b,u,v,w+7,0);
   streak(c,x,y,a,b,u,v,w+3,0);
   c.globalAlpha=alpha*light;
   if(w>2)c.fillStyle=gradient(c,x,y,u,v,'#ffffff18','#fff','#ffffffce','#ffffff44');
   streak(c,x,y,a,b,u,v,w,0);
 }
}
// Three irregular stress paths part at a common junction. As the lip lifts,
// first a white bevel, then a sliver of gold, peeks through the thin shell.
const seams=[
 [[0,0,-6,-10,-9,-17,-17,-22,-21,-30,-20,-36,-24,-44,-25,-49,-30,-53,-33,-63],
  [-17,-22,-27,-23,-36,-26,-46,-24,-57,-27,-64,-27,-74,-33],
  [0,0,10,3,21,11,26,13,37,25,42,27,54,40],
  [0,0,-8,11,-11,20,-22,25,-30,26,-44,34]],
 [[0,0,-8,-8,-12,-12,-14,-18,-20,-22,-24,-30,-33,-33,-47,-30,-54,-30,-62,-26,-78,-26],
  [-24,-30,-25,-38,-21,-43,-21,-52],
  [0,0,10,-3,19,-1,24,-3,33,-1,45,-3,55,-1],
  [0,0,-2,11,0,21,-7,29,-9,35,-19,40,-13,46,-17,55]],
 [[0,0,-8,-4,-17,-12,-23,-13,-32,-21,-37,-30,-44,-34],
  [0,0,12,-3,20,-9,24,-15,35,-20,48,-31],
  [0,0,-1,12,-4,22,-9,27,-8,36,-16,40,-22,49,-34,54,-39,61],
  [-8,36,-2,44,-3,55,-7,62]],
 [[0,0,4,-9,6,-17,10,-26,10,-32,16,-47],
  [0,0,-3,14,-7,17,-7,23,-3,32,-5,45],
  [-7,17,-14,21,-19,29,-30,33]]
];
function split(c,k,x,y,scale,spread,deep=false){
 if(spread<.012)return;
 c.save();c.translate(x,y);
 const m=scale*(.42+.58*spread);
 c.scale(m,m);c.globalAlpha*=spread;c.lineJoin='round';c.lineCap='round';
 const lines=seams[k];
 for(const a of lines){
   if(deep&&((k===0&&a===lines[2])||(k===1&&(a===lines[2]||a===lines[3]))))continue;
   c.beginPath();c.moveTo(a[0],a[1]);
   for(let j=2;j<a.length;j+=2)c.lineTo(a[j],a[j+1]);
   const w=(a[0]||a[1]) ? .67 : 1;
   c.lineWidth=(deep?3.6:3.3)*w;
   c.strokeStyle=gradient(c,a[0],a[1],a[a.length-2],a[a.length-1],'#fffcdcde','#fff8e29a','#fffada00');c.stroke();
   c.lineWidth=(deep?1.8:1.56)*w;
   c.strokeStyle=gradient(c,a[0],a[1],a[a.length-2],a[a.length-1],'#9e6c29','#846e3caa','#5563564f');c.stroke();
 }
 c.fillStyle=gradient(c,-5,-9,5,7,'#ab6422','#ffb320','#ffe690');
 c.beginPath();
 if(k===0){c.moveTo(-7,-11);c.quadraticCurveTo(-3,-1,12,4);c.quadraticCurveTo(1,0,-8,11);c.quadraticCurveTo(-2,1,-7,-11);}
 if(k===1){c.moveTo(-9,-8);c.quadraticCurveTo(-2,-2,12,-3);c.quadraticCurveTo(1,-2,-2,12);c.quadraticCurveTo(-1,1,-9,-8);}
 if(k===2){c.moveTo(-14,-9);c.quadraticCurveTo(-1,0,16,-6);c.quadraticCurveTo(1,-1,-2,16);c.quadraticCurveTo(-1,0,-14,-9);}
 if(k===3){c.moveTo(-3,14);c.quadraticCurveTo(1,0,5,-11);c.quadraticCurveTo(1,0,-4,4);}
 c.fill();c.fillStyle='#fffcdd';c.beginPath();c.arc(0,1,1.1,0,Math.PI*2);c.fill();c.restore();
}
function press(c,mesh,f){
 const p=mesh.point(f.ax,f.ay);
 const strength=smooth(f.force/.64),load=f.load??strength;
 if(strength<.002)return;
 c.save();c.translate(p.sx,p.sy);
 const s=(.69+.36*strength)/330;
 c.scale(s,s);
 c.save();c.rotate(.34*f.ty-.23*f.tx);tension(c,strength);c.restore();
 if((f.originX??f.ax)<-.16)c.scale(-1,1);
 split(c,0,-52,-57,1,smooth((load-.21)*3.5));
 split(c,1,-68,-3,.87,smooth((load-.41)*3.9));
 split(c,2,-56,77,1.16,smooth((load-.36)*3.65));
 split(c,3,11,88,1.04,smooth((load-.68)*3.6));
 c.restore();
}
// A broken lip has two surfaces. Extrude the top edge into the opening and
// light the exposed albumen independently of the shell above it.
function rim(c){
 c.beginPath();
 c.moveTo(-82,18);c.lineTo(-63,15);c.lineTo(-50,11);c.lineTo(-39,-1);c.lineTo(-31,-3);
 c.lineTo(-26,-13);c.lineTo(-16,-21);c.lineTo(-12,-35);c.lineTo(-17,-44);
 c.lineTo(-4,-38);c.lineTo(12,-34);c.lineTo(26,-33);c.lineTo(31,-37);
 c.lineTo(44,-34);c.lineTo(53,-38);c.lineTo(64,-52);
 c.quadraticCurveTo(69,-57,68,-51);c.lineTo(65,-30);c.lineTo(61,-22);c.lineTo(57,-4);
 c.lineTo(57,23);c.lineTo(49,33);c.lineTo(42,49);c.lineTo(18,66);c.lineTo(-7,63);
 c.lineTo(-24,65);c.lineTo(-47,71);c.lineTo(-51,64);c.lineTo(-45,52);c.lineTo(-52,43);
 c.lineTo(-57,36);c.lineTo(-57,32);c.lineTo(-69,30);c.closePath();
}
function vent(c,v){
 const t=smooth((v.age+.11)*4.8);
 if(!t)return;
 c.save();c.translate(v.x,v.y);
 c.scale((v.x<0?-1:1)/330,1/330);
 c.save();tension(c,.3+.6*(1-t),t>.8);c.restore();
 c.save();
 const grow=.55+.45*t;
 c.scale(grow,grow);
 c.lineJoin='round';
 const shade=c.createRadialGradient(18,20,38,18,20,144);
 shade.addColorStop(0,'#9c4f1592');shade.addColorStop(.43,'#af57192f');shade.addColorStop(1,'#d5952d00');
 c.fillStyle=shade;c.fillRect(-141,-138,291,296);
 c.restore();
 split(c,0,-52+3*t,-57-19*t,1,1,true);
 split(c,1,-68-26*t,-3+15*t,.87+.26*t,1,true);
 c.globalAlpha*=smooth(t*2);
 c.scale(grow,grow);
 c.beginPath();c.moveTo(-49,-76);c.lineTo(-24,-64);c.lineTo(-14,-42);
 c.moveTo(-94,12);c.lineTo(-78,18);c.moveTo(-94,12);c.lineTo(-114,39);c.lineTo(-125,48);c.lineTo(-135,65);
 c.lineWidth=4;c.strokeStyle='#fff9d4';c.stroke();
 c.lineWidth=1.9;c.strokeStyle='#be8538';c.stroke();
 c.fillStyle='#fffdebb0';streak(c,43,-34,80,-53,105,-132,3.2,0);
 c.fillStyle='#7d4c2290';streak(c,56,-39,70,-42,90,-93,1.4,0);
 rim(c);
 c.lineWidth=5;c.strokeStyle='#7b461a60';c.stroke();
 c.lineWidth=2.2;c.strokeStyle='#fff5ced4';c.stroke();
 c.fillStyle=gradient(c,-57,-31,30,48,'#b17d4a','#efe5cb','#d79a58','#fff4ca','#c99355','#f8bb5d');
 c.fill();
 c.save();c.clip();
 // A sliver of albumen caught on the inside of the fracture.
 c.fillStyle=gradient(c,-41,-15,-10,19,'#bc752e','#fff6d1','#f3c27e','#dd6c05');
 c.beginPath();c.moveTo(-73,12);c.lineTo(-19,-29);
 c.quadraticCurveTo(6,-17,-7,-11);c.lineTo(-12,-3);
 c.quadraticCurveTo(-25,6,-32,5);c.lineTo(-45,21);c.closePath();
 c.fill();
 c.translate(7,11);rim(c);
 c.strokeStyle='#ffeebbba';c.lineWidth=2;c.stroke();
 c.fillStyle=gradient(c,-19,-34,36,52,'#893306','#af3e03','#ee7800','#f9a903');c.fill();
 c.fillStyle='#ffcc5280';
 streak(c,-14,-10,1,17,6,44,1.5,0);
 streak(c,18,-13,20,10,37,26,3.2,0);
 c.fillStyle='#ffefca';
 streak(c,-29,19,-20,22,-16,32,3.4,0);
 streak(c,5,-1,11,3,11,11,3,0);
 c.restore();c.restore();
}
window.eggDent=(c,mesh,contacts,yolk)=>{
 if(!c.globalAlpha||(!contacts.size&&!contacts.length&&!yolk.vents.length))return;
 c.save();silhouette(c,mesh);
 for(const f of contacts.values())if(!f.snapped&&!f.film)press(c,mesh,f);
 for(const v of yolk.vents)vent(c,v);
 c.restore();
};
})();
