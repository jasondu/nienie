// A closed, finite filling. The soft white and the more mobile oil share the
// same contact solver. Each element transports its own yolk concentration.
(() => {
'use strict';
const min=Math.min, max=Math.max, exp=Math.exp, sqrt=Math.sqrt, abs=Math.abs;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)), rand=(a,b)=>a+Math.random()*(b-a);
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const X=1.257, Y=1.108, WHITE=506, GOLD=214, GRID=24, H=.133;
const ellipse=(c,x,y,w,h,color)=>{
 c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
};
function wall(p){
 const x=clamp(p.x,-X,X),y=clamp(p.y,-Y,Y);
 const dx=max(0,abs(x)-X+.136),dy=max(0,abs(y)-Y+.136);
 const d=sqrt(dx*dx+dy*dy),t=d>.136?1-.136/d:0;
 p.x=x-Math.sign(x)*dx*t;p.y=y-Math.sign(y)*dy*t;
}
class SaltedYolk {
 constructor(mesh){
   this.mesh=mesh;
   this.head=new Int16Array(GRID*GRID);
   this.next=new Int16Array(WHITE+GOLD);
   this.surface=new FillingSurface();
   this.tilted=false;
   this.gx=this.targetX=0;this.gy=this.targetY=1;
   this.reset();
 }
 reset(){
   this.particles=[];this.vents=[];this.pieces=[];this.points=[];
   this.time=this.quiet=this.whites=this.gold=this.work=this.mixed=0;
   this.lastDrop=-2;this.dirty=true;this.resting=false;
   this.gx=this.targetX;this.gy=this.targetY;
   this.filmX=this.filmY=0;
   // Reserve material throughout the egg. It is freed progressively as
   // the brittle coating breaks up. Scrambling prevents a radial wipe.
   this.reservoir=[];
   for(let i=0;i<WHITE;i++){
     const a=2.39996322973*i,r=sqrt((i+.5)/WHITE)*.948,y=Math.sin(a)*r;
     this.reservoir.push({x:Math.cos(a)*r*(1+y*.145),y});
   }
   for(let i=WHITE-1;i;i--){
     const j=(Math.random()*(i+1))|0;
     [this.reservoir[i],this.reservoir[j]]=[this.reservoir[j],this.reservoir[i]];
   }
 }
 setGravity(v){
   this.tilted=!!v;
   this.targetX=v?v.x:0;this.targetY=v?v.y:1;
   this.quiet=0;this.resting=false;
   if(!this.opened){this.gx=this.targetX;this.gy=this.targetY;}
 }
 get opened(){return this.vents.length!==0;}
 get collapse(){return smooth((this.whites/WHITE-.26)/.68);}
 get loose(){return this.whites>=WHITE*.92;}
 get stirred(){return this.work>.63;}
 point(x,y){
   const p=this.mesh.point(clamp(x,-1,1),clamp(y,-1,1));
   return {x:p.sx,y:p.sy};
 }
 puncture(f){
   if(f.vent||this.loose)return;
   let x=f.ax*.93,y=f.ay*.91+.041;
   if(abs(x)<.22&&abs(y)<.175)y=.124+y*.45;
   const length=Math.hypot(x,y);
   if(length>.824){x*=.824/length;y*=.824/length;}
   const near=this.vents.find(v=>Math.hypot(x-v.x,y-v.y)<.34);
   const v=near||{x,y,age:-.11,remain:0,carry:0,load:0,dir:x<0?-1:1};
   if(this.opened)this.work+=near ? .19 : .255;
   if(!near)this.vents.push(v);
   v.remain+=near?16:this.vents.length===1?76:41;
   if(near&&this.gold<GOLD)foley.yolk(.45,x);
   f.vent=v;this.quiet=0;
 }
 create(x,y,u,v,col,stick=0){
   const p={x,y,u,v,preX:x,preY:y,c:col,stick,originX:x,originY:y,age:0,
     contact:0,seed:Math.random(),bubble:Math.random()<.115?rand(.005,.016):0};
   wall(p);this.particles.push(p);
   if(col===1)this.gold++;else this.whites++;
   return p;
 }
 emit(v,n){
   const at=this.point(v.x,v.y);
   for(let i=0;i<n&&this.gold<GOLD;i++){
     const a=rand(-3.14,3.14),d=rand(.024,.144);
     const ox=Math.cos(a)*d,oy=Math.sin(a)*d*.88;
     const cling=Math.random()<.34;
     const jet=rand(.2,.91);
     this.create(at.x+ox,at.y+oy,ox*3+v.dir*rand(.09,.32)+jet*this.gx,oy*3+jet*this.gy,1,cling?1:0);
   }
 }
 releaseWhite(count){
   const v=this.vents[this.vents.length-1];
   for(let i=0;i<count&&this.whites<WHITE;i++){
     const src=this.reservoir[this.whites];
     const phase=smooth((this.whites/WHITE)/.39);
     const x=src.x*(.43+.57*phase)+v.x*(1-phase)*.71;
     const y=src.y*(.43+.57*phase)+v.y*(1-phase)*.71;
     const p=this.point(x,y);
     const q=this.create(p.x,p.y,rand(-.05,.05),rand(-.09,.13),0);
     if(Math.random()<.062)this.pieces.push({p:q,a:rand(-3,3),r:rand(.017,.066),k:rand(.6,1.4)});
   }
 }
 // Exchange between immediate neighbours is symmetric. Shuffling positions
 // folds the colours into bands. Only rubbing diffuses those bands together.
 relax(dt){
   const ps=this.particles,head=this.head,next=this.next;
   head.fill(-1);
   for(let i=0;i<ps.length;i++){
     const a=ps[i],cell=((a.y+1.48)/H|0)*GRID+((a.x+1.48)/H|0);
     a.cell=cell;next[i]=head[cell];head[cell]=i;
   }
   for(let i=0;i<ps.length;i++){
     const a=ps[i];
     for(let row=a.cell-GRID;row<=a.cell+GRID;row+=GRID){
       for(let k=row-1;k<=row+1;k++){
         for(let j=head[k];j>i;j=next[j]){
           const b=ps[j];
           let x=b.x-a.x,y=b.y-a.y,d2=x*x+y*y;
           if(d2>H*H)continue;
           const d=sqrt(d2+.00000001);
           const rest=.0795-.005*(a.c+b.c);
           // Compression is short range. A much weaker attractive force
           // and velocity exchange keep the filling viscous and cohesive.
           const gap=rest-d;
           const delta=(gap>=0?gap*.365:gap*(1-d/H)*.05)*min(1,dt*83)/d;
           x*=delta;y*=delta;
           a.x-=x;a.y-=y;b.x+=x;b.y+=y;
           if(d>.111)continue;
           const blend=dt*(1-d/.111)*2.35;
           const dx=(b.u-a.u)*blend,dy=(b.v-a.v)*blend;
           a.u+=dx;a.v+=dy;b.u-=dx;b.v-=dy;
           const contact=(a.contact+b.contact)*.5;
           if(contact>0&&d<.099){
             const pigment=(b.c-a.c)*min(.045,dt*contact*.33);
             a.c+=pigment;b.c-=pigment;
             this.mixed+=abs(pigment);
           }
         }
       }
     }
   }
 }
 integrate(t,step,div){
   const loose=this.collapse;
   // The liquid lags a turn by about 80 ms and retains its velocity.
   const ease=1-exp(-t*13);
   this.gx+=(this.targetX-this.gx)*ease;
   this.gy+=(this.targetY-this.gy)*ease;
   const gx=this.gx,gy=this.gy,steep=Math.hypot(gx,gy);
   const moving=this.tilted;
   const pullX=moving?gx*1.15:gx; // The egg is taller than it is wide.
   let drift=0;
   // Once free of the shell, the sticky white holds the mass together.
   // The centre follows the contents, so folds never reset the bag.
   const cohesion=loose*(this.points.length ? 1.25 : 3.45);
   let cx=0,cy=0;
   if(cohesion){
     for(const p of this.particles){cx+=p.x;cy+=p.y;}
     cx/=this.particles.length;cy/=this.particles.length;
   }
   for(const p of this.particles){
     p.preX=p.x;p.preY=p.y;p.age+=t;p.contact=0;
     const oil=p.c;
     const drag=1/(1+t*(moving?6.9-2.45*oil:8.6-4.1*oil));
     p.u*=drag;p.v*=drag;
     if(p.stick>.01){
       if(moving&&p.age>.34)p.stick=max(0,p.stick-t*steep*1.12);
       const lock=p.stick*(1-loose);
       p.u+=(p.originX-p.x)*46*t*lock;
       p.v+=(p.originY-p.y)*46*t*lock;
     }
     const grav=(moving?3.66+4.04*oil:.74+3.86*oil)*(1-p.stick*(1-loose)*.93);
     p.u+=t*(pullX*grav+cohesion*(cx-p.x));
     p.v+=t*(gy*grav+cohesion*(cy-p.y));
     // A laterally compressed point displaces the contents away from the
     // fingertip. Moving the contact entrains them and folds the wake.
     for(const f of this.points){
       const x=f.fromX+f.dx*step/div,y=f.fromY+f.dy*step/div;
       const dx=p.x-x,dy=(p.y-y)*1.12,d2=dx*dx+dy*dy;
       if(d2>.58)continue;
       const w=max(0,1-d2/.57), grip=w*w*f.press;
       const force=exp(-d2*14)*f.press;
       const carry=grip*(.82-.23*force);
       const cross=(dx*f.dy-dy*f.dx)*2.55;
       const swirl=grip*(cross+f.speed*t*.74);
       p.x+=(f.dx*carry-dy*swirl)/div;
       p.y+=(f.dy*carry+dx*swirl)/div;
       p.u+=dx*force*56*t+f.dx*grip*2.6/div;
       p.v+=dy*force*56*t+f.dy*grip*2.6/div;
       p.contact=max(p.contact,grip*min(4,.17+f.speed*1.38));
       if(p.age>.26)p.stick=max(0,p.stick-grip*(f.travel*3.2/div+t*.62));
     }
     // Most of a drag translates material directly. Only a little of that
     // displacement becomes momentum, otherwise it flies to the seals.
     p.preX+=(p.x-p.preX)*.90;p.preY+=(p.y-p.preY)*.90;
     p.x+=p.u*t;p.y+=p.v*t;
     wall(p);
   }
   this.relax(t);
   for(const p of this.particles){
     wall(p);
     // Restore a fraction of the velocity induced by collisions. Excess
     // motion dissipates into the gel, without snapping to the starting egg.
     const u=(p.x-p.preX)/t,v=(p.y-p.preY)/t;
     p.u=clamp(p.u*.29+u*.71,-3.3,3.3);
     p.v=clamp(p.v*.29+v*.71,-3.3,3.3);
     const hitX=abs(p.x)>X-.017&&abs(p.preX)<X-.02&&p.u*gx>.32;
     const hitY=abs(p.y)>Y-.017&&abs(p.preY)<Y-.02&&p.v*gy>.32;
     if((hitX||hitY)&&this.lastDrop<this.time-.47){
       foley.drip(.3+.3*p.c,p.x);this.lastDrop=this.time;
     }
     if(abs(p.x)>X-.004)p.u*=.17;
     if(abs(p.y)>Y-.017)p.v*=.1;
     drift+=abs(p.x-p.preX)+abs(p.y-p.preY);
   }
   this.drift=drift/(t*max(1,this.particles.length));
 }
 update(dt,fingers,shards,pinch){
   this.time+=dt;
   this.points.length=0;
   let travel=0,speed=0,held=0,filmX=0,filmY=0;
   for(const f of fingers){
     const x=clamp(f.x??f.ax,-1.32,1.32),y=clamp(f.y??f.ay,-1.19,1.19);
     const ax=f.pouchX??f.originX??x,ay=f.pouchY??f.originY??y;
     const dx=x-ax,dy=y-ay,l=Math.hypot(dx,dy),s=min(9,l/dt);
     f.pouchX=x;f.pouchY=y;
     const pressure=clamp(f.force*.8+.28+s*.12);
     this.points.push({x,y,fromX:ax,fromY:ay,dx,dy,travel:l,speed:s,press:pressure});
     travel+=l;speed=max(speed,s);
     held+=pressure;
     filmX+=clamp(dx/dt,-3,3)*.017+x*pressure*.019;
     filmY+=clamp(dy/dt,-3,3)*.015+y*pressure*.018;
     if(s>.043){
       foley.film?.(min(.86,.13+.11*s),x);
       if(this.opened)foley.knead?.(min(.94,.15+.19*s),x);
     }
   }
   this.filmX+=(filmX-this.filmX)*(1-exp(-dt*18));
   this.filmY+=(filmY-this.filmY)*(1-exp(-dt*18));
   if(!this.opened)return false;
   this.work+=min(.91,travel)*.94+min(1.55,held)*dt*.119+max(0,pinch.weight)*dt*.85;
   let feeding=false;
   for(const v of this.vents){
     const before=v.age;v.age+=dt;
     if(v.age<=0){feeding=true;continue;}
     if(before<=0)foley.yolk(this.gold>0 ? .62 : .93,v.x);
     if(v.age<1.1){
       for(const s of shards){
         if(!s.damage)continue;
         const d=Math.hypot(s.x-v.x,s.y-v.y);
         s.wear=max(s.wear,smooth((.457-d)/.208)*smooth(v.age/.38)*.982);
       }
     }
     let pressing=0;
     for(const f of fingers)if(f.vent===v)pressing+=f.force;
     if(this.gold<GOLD){
       v.carry+=max(0,pressing)*dt*68;
       if(v.carry>1){const tick=v.carry|0;v.remain+=tick;v.carry-=tick;}
       if(v.remain>0){
         const n=min(v.remain,max(1,Math.ceil((v.age<.24?230:83)*dt)));
         this.emit(v,n);v.remain-=n;feeding=true;
       }
     }
   }
   // A quick crack leaves exposed white in the shell. Continued kneading
   // releases it into the bag, together with the remaining centre.
   const ratio=clamp((this.work-.11)/4.12);
   // A little white trails the first burst. Even before the first swipe,
   // both textures can run downhill without breaking the rest of the shell.
   const trail=this.tilted?Math.floor(41*smooth((this.vents[0].age-.32)/.54)):0;
   const want=max(trail,Math.floor(WHITE*ratio));
   if(want>this.whites){
     this.releaseWhite(min(want-this.whites,Math.ceil(dt*390)));
     feeding=true;
   }
   if(ratio>.33&&this.gold<GOLD){
     this.emit(this.vents[0],min(GOLD-this.gold,Math.ceil(dt*92)));
     feeding=true;
   }
   if(fingers.length||feeding)this.quiet=0;else this.quiet+=dt;
   // A shallow tilt can take longer than a swipe to settle. Sleep only
   // after the flow subsides, with a ceiling for residual solver jitter.
   const busy=this.quiet<2.8||(this.tilted&&this.quiet<9&&this.drift>.018);
   this.resting=!busy;
   if(busy){
     const div=min(7,max(1,Math.ceil(dt/.017),Math.ceil(travel/.108)));
     for(let step=1;step<=div;step++)this.integrate(dt/div,step,div);
     this.dirty=true;
   }
   return busy;
 }
 prepare(px){
   if(!this.particles.length)return;
   const field=this.surface;
   // Spend the frame on contact response first. Restore the fine highlights
   // once the liquid has settled, even if this phone had to downsample.
   const limit=this.resting ? 182 : (field.budget||152);
   if(field.resize(px,limit)||this.dirty){
     const start=performance.now();
     field.build(this.particles,this.points);
     this.dirty=false;
     if(!this.resting){
       const cost=performance.now()-start;
       field.avg=field.avg===undefined ? cost : field.avg*.82+cost*.18;
       if(++field.frames>=9&&field.avg>12&&limit>100){
         field.budget=limit-26;field.frames=0;
       }
     }
   }
 }
 paint(c){
   if(!this.particles.length)return;
   this.surface.paint(c);
   for(const s of this.pieces){
     const p=s.p;
     const r=s.r*(1-.39*smooth(this.work/12));
     c.save();c.translate(p.x,p.y);c.rotate(s.a+p.x*.9+p.y*1.7);c.scale(r,r*s.k);
     c.beginPath();c.moveTo(-.56,-.35);c.lineTo(.07,-.75);c.lineTo(.69,-.23);
     c.lineTo(.56,.3);c.lineTo(-.34,.64);c.closePath();
     c.fillStyle='rgba(170,197,183,.64)';c.fill();c.translate(0,-.08);
     c.strokeStyle='rgba(250,255,239,.76)';c.lineWidth=.15;c.stroke();c.restore();
   }
   for(const p of this.particles)if(p.bubble){
     const s=p.bubble;
     ellipse(c,p.x,p.y,s,s*.79,'rgba(143,84,16,.19)');
     ellipse(c,p.x-s*.18,p.y-s*.25,s*.75,s*.55,'rgba(255,234,150,.51)');
     ellipse(c,p.x-s*.39,p.y-s*.4,s*.4,s*.36,'rgba(255,255,245,.9)');
   }
 }
}
// Reconstruct an unbroken surface from two kernels. A wider kernel makes
// the contours of the gel smooth, the narrower one preserves marbling.
class FillingSurface{
 resize(px,limit=182){
   const scale=Math.round(clamp(px/3,min(limit,124),limit));
   if(this.scale===scale)return false;
   this.frames=0;this.scale=scale;this.canvas=document.createElement('canvas');
   const w=this.w=this.canvas.width=2*Math.ceil(scale*1.342);
   const h=this.h=this.canvas.height=2*Math.ceil(scale*1.198);
   this.ctx=this.canvas.getContext('2d');
   this.frame=this.ctx.createImageData(w,h);
   this.height=new Float32Array(w*h);this.weight=new Float32Array(w*h);
   this.pigment=new Float32Array(w*h);
   return true;
 }
 build(particles,contacts){
   const {height:z,weight:d,pigment:m,scale:k,w,h}=this;
   const px=this.frame.data;px.fill(0);z.fill(0);d.fill(0);m.fill(0);
   // Accumulate a compact polynomial kernel in the bag's coordinate frame.
   const rx=.154*k,ry=.14*k,i2=1/(rx*rx),j2=1/(ry*ry);
   for(const p of particles){
     const x0=w*.5+p.x*k,y0=h*.5+p.y*k,amt=p.c;
     const mass=min(1,p.age*15+.22)*(.96-.09*amt);
     const a=max(1,Math.ceil(x0-rx)),b=min(w-2,(x0+rx)|0);
     const t=max(1,Math.ceil(y0-ry)),e=min(h-2,(y0+ry)|0);
     for(let y=t;y<=e;y++){
       const h1=1-(y-y0)*(y-y0)*j2;
       let idx=y*w+a;
       for(let x=a;x<=b;x++,idx++){
         const q=h1-(x-x0)*(x-x0)*i2;
         if(q<=0)continue;
         const r=q*q*q*mass;
         z[idx]+=r;
         const weight=r*q*q*q*q;
         d[idx]+=weight;m[idx]+=weight*amt;
       }
     }
   }
   // A low dome, rim meniscus and wrinkles in the dense part of the filling.
   for(let y=1;y<h-1;y++){
     const yy=abs(y-h*.5)/k;
     for(let x=1,i=y*w+1;x<w-1;x++,i++){
       if(z[i]<.27){z[i]=0;continue;}
       const side=min(1.319-abs(x-w*.5)/k,1.163-yy);
       if(side<=0){z[i]=0;continue;}
       const v=z[i]-.27;
       z[i]=(.112*v/(.84+v)+.014*v)*min(1,sqrt(side*19));
     }
   }
   for(const f of contacts){
     const x0=w*.5+f.x*k,y0=h*.5+f.y*k;
     const left=max(1,Math.ceil(x0-.42*k)),right=min(w-2,(x0+.42*k)|0);
     const top=max(1,Math.ceil(y0-.37*k)),bottom=min(h-2,(y0+.37*k)|0);
     for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
       const u=(x-x0)/k,v=(y-y0)/k;
       z[y*w+x]*=1-.79*f.press*exp(-22*u*u-28*v*v);
     }
   }
   for(let i=w+1;i<z.length-w-1;i++){
     const a=z[i];if(a<.001)continue;
     const q=clamp(m[i]/max(.00001,d[i]));
     const x=(z[i-1]-z[i+1])*.48*k,y=(z[i-w]-z[i+w])*.421*k;
     const nz=1/sqrt(1+x*x+y*y),nx=x*nz,ny=y*nz;
     const lit=clamp(.75*nz-.48*nx-.59*ny);
     const rim=1-nz;
     const thick=clamp(a*6.44);
     const hot=clamp((q-.35)/.65);
     const shade=.77+.23*lit;
     const grain=((Math.imul(i^0x6b6b,1321103197)>>>13&255)/255-.5)*(4+9*(1-q));
     // Intermediate concentrations are golden custard, pure oil is amber.
     const base=1-.11*(1-thick);
     let r=(254+3*q)*shade+grain+4*thick;
     let g=(250-60*sqrt(q)-91*hot*thick-13*q)*shade+grain+6*lit;
     let b=(238*(1-q)*(1-q)*(1-q)+5)*shade+grain;
     const glint=max(0,1-((nx+.405)**2*8.4+(ny+.411)**2*19.8));
     const strip=max(0,1-((nx-.51)**2*17+(ny+.48)**2*41));
     const sky=max(0,1-((nx-.78)**2*18+(ny-.03)**2*4.8));
     const shine=min(.97,(.48+.55*q)*(glint*glint*glint*.92+strip*strip*strip*.69+sky*sky*sky*.38+.32*rim*rim*rim));
     r=r*base+(255-r*base)*shine;g=g*base+(255-g*base)*shine;b=b*base+(253-b*base)*shine;
     const out=i*4;
     px[out]=r;px[out+1]=g;px[out+2]=b;
     px[out+3]=clamp(a*49)*(.93+.07*thick)*255;
   }
   this.ctx.putImageData(this.frame,0,0);
 }
 paint(c){
   const w=this.w/this.scale,h=this.h/this.scale;
   c.save();
   c.shadowColor='rgba(120,60,12,.22)';c.shadowOffsetY=this.scale*.026;c.shadowBlur=this.scale*.044;
   c.drawImage(this.canvas,-w*.5,-h*.5,w,h);
   c.restore();
 }
}
window.SaltedYolk=SaltedYolk;
})();
