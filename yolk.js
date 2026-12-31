// A closed, finite filling. The soft white and the more mobile oil share the
// same contact solver. Each element transports its own yolk concentration.
(() => {
'use strict';
const min=Math.min, max=Math.max, exp=Math.exp, sqrt=Math.sqrt, abs=Math.abs;
const clamp=(x,a=0,b=1)=>min(b,max(a,x)), rand=(a,b)=>a+Math.random()*(b-a);
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
// Distances are measured in half the egg's width/height. The inner
// edge of the film is the collider plus the reconstructed surface radius.
const X=1.102, Y=.979, WHITE=506, GOLD=214, GRID=24, H=.133;
// Highlights from a large window, plus fine threads entrained between
// the white and oil. The phase is transported by the concentration field.
const striation=new Float32Array(1024);
for(let i=0;i<1024;i++){
 const a=i*Math.PI*2/1024;
 striation[i]=.51*Math.sin(a*4)+.24*Math.sin(a*7)+.14*Math.sin(a*13)+.11*Math.sin(a*21);
}
const POUR=158, ALBUMEN=86;
// A crack in the shell guides the outflow until motion peels it away.
// Integrate the widening cross-section, so equal volumes occupy equal
// areas as the narrow neck fans into a pool against the heat seal.
function lamina(order,count,side=0){
 const u=1-(order+.5)/count;
 let s=sqrt(u);
 for(let i=0;i<4;i++){
   const a=s*s,b=a*a;
   s=clamp(s-(.316*s+.188*a+.186*b+.31*b*s-u)/(.316+.376*s+.744*a*s+1.55*b));
 }
 return {end:s,lane:(order*.61803398875+.241)%1,side,free:0};
}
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
   this.released=0;this.lastDrop=-2;this.dirty=true;this.resting=false;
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
   if(abs(x)<.40&&abs(y)<.37){
     const center=1-smooth(Math.hypot(x,y)/.48);
     x+=center*(x<-.06?-.19:.19);y+=center*.213;
   }
   const length=Math.hypot(x,y);
   if(length>.824){x*=.824/length;y*=.824/length;}
   const near=this.vents.find(v=>Math.hypot(x-v.x,y-v.y)<.34);
   const v=near||{x,y,age:-.11,remain:0,carry:0,load:0,dir:x<0?-1:1};
   if(this.opened)this.work+=near ? .19 : .255;
   if(!near)this.vents.push(v);
   v.remain+=near?16:this.vents.length===1?POUR:41;
   if(near&&this.gold<GOLD)foley.yolk(.45,x);
   f.vent=v;this.quiet=0;
 }
 create(x,y,u,v,col){
   const p={x,y,u,v,preX:x,preY:y,c:col,age:0,
     contact:0,seed:Math.random(),bubble:Math.random()<.043?rand(.013,.049):0,flow:null};
   wall(p);this.particles.push(p);
   if(col===1)this.gold++;else this.whites++;
   return p;
 }
 emit(v,n){
   for(let i=0;i<n&&this.gold<GOLD;i++){
     const lane=rand(-.101,.101),offset=rand(-.035,.035);
     const jet=rand(.8,1.5);
     const p=this.create(v.x+lane,v.y+offset,lane*1.3+.36*v.dir+jet*this.gx,jet*this.gy,1);
     if(v===this.vents[0]&&!this.stirred)
       p.flow=lamina((this.gold-1)%POUR,POUR);
   }
 }
 releaseWhite(count){
   const v=this.vents[this.vents.length-1];
   for(let i=0;i<count&&this.whites<WHITE;i++){
     if(this.whites<ALBUMEN&&!this.stirred){
       const side=this.whites%5===2?1:-1;
       const p=this.create(v.x+v.dir*side*.133,v.y+rand(0,.07),.32*side*v.dir+.9*this.gx,1.2*this.gy,0);
       p.flow=lamina(this.whites-1,ALBUMEN,side);
       continue;
     }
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
   if(moving)this.released=min(1,this.released+t*steep*2.9);
   const pullX=moving?gx*1.1:gx; // The egg is taller than it is wide.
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
     // The lip and the film trap a thin layer. Only material still
     // touching the channel is steered by its local tangent. Touch and
     // tilt release that adhesion irreversibly, preserving momentum.
     let bound=0;
     const flow=p.flow;
     if(flow){
       bound=1-smooth(max(flow.free+this.released,(this.work-.22)/.64));
       if(bound>0){
         const v=this.vents[0], dir=v.dir;
         const span=Y-v.y, s=min(flow.end,(1.52*p.age+.018)/span);
         const s2=s*s,s4=s2*s2;
         const center=abs(v.x)+min(.325,.44*span)*(2*s-s2);
         const left=center-.103-.07*s-1.17*s4;
         const right=min(X,center+.106+.173*s+.5*s2*s);
         let x=left+(right-left)*flow.lane;
         if(flow.side<0)x=left-flow.lane*(.035+1.03*s2);
         if(flow.side>0)x=right+flow.lane*(.026+.31*s2);
         const y=v.y+s*span-(1-s)*.41*(x-center);
         const dx=dir*clamp(x,-X,X)-p.x,dy=y-p.y;
         const k=bound*t*215;
         p.u+=(dx-0.072*p.u)*k;
         p.v+=(dy-0.072*p.v)*k;
       }else p.flow=null;
     }
     const grav=(moving?3.66+4.04*oil:.74+3.86*oil)*(1-bound*.91);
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
       if(p.flow)p.flow.free+=grip*f.travel*4.7/div;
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
     const x=clamp(f.x??f.ax,-X-.06,X+.06),y=clamp(f.y??f.ay,-Y-.055,Y+.055);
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
         const n=min(v.remain,max(1,Math.ceil((v.age<.31?204:110)*dt)));
         this.emit(v,n);v.remain-=n;feeding=true;
       }
     }
   }
   // A quick crack leaves exposed white in the shell. Continued kneading
   // releases it into the bag, together with the remaining centre.
   const ratio=clamp((this.work-.11)/4.12);
   // A little white trails the first burst. Even before the first swipe,
   // both textures can run downhill without breaking the rest of the shell.
   const trail=min(ALBUMEN,Math.floor(this.gold*ALBUMEN/POUR));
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
   const limit=this.resting ? 204 : min(field.budget||152,this.loose?118:152);
   if(field.resize(px,limit)||this.dirty){
     const start=performance.now();
     field.build(this.particles,this.points,this);
     this.dirty=false;
     if(!this.resting){
       const cost=performance.now()-start;
       field.avg=field.avg===undefined ? cost : field.avg*.82+cost*.18;
       if(++field.frames>=6&&field.avg>8.7&&limit>84){
         field.budget=max(84,limit-26);field.frames=0;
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
     const s=p.bubble*1.04*smooth(p.age/.24);
     if(s<.005||this.surface.opacityAt(p.x,p.y)<194)continue;
     c.save();
     c.translate(p.x,p.y);
     c.rotate(-.46+p.seed*.39+p.u*.31);
     c.scale(s,s*(.89-.22*clamp(abs(p.v))));
     const halo=c.createRadialGradient(-.28,-.42,.05,0,0,1);
     halo.addColorStop(0,'#8643005e');halo.addColorStop(.62,'#96330024');
     halo.addColorStop(.87,'#ffcb6212');halo.addColorStop(1,'#fffae980');
     ellipse(c,0,0,1,1,halo);
     c.lineCap='round';c.lineWidth=.09;c.strokeStyle='#fffae8c0';
     c.beginPath();c.arc(0,0,.96,3.08,5.8);c.stroke();
     ellipse(c,-.31,-.48,.235,.164,'#fffef5');
     ellipse(c,.30,.52,.164,.09,'#fff8d7e5');
     c.restore();
   }
 }
}
// Interpolate volume and pigment separately to carry fine streaks through
// the fluid, then shade the reconstructed height field at screen scale.
class FillingSurface{
 resize(px,limit=182){
   const scale=Math.round(clamp(px/3,min(limit,124),limit));
   if(this.scale===scale)return false;
   this.frames=0;this.scale=scale;this.canvas=document.createElement('canvas');
   const w=this.w=this.canvas.width=2*Math.ceil(scale*1.342);
   const h=this.h=this.canvas.height=2*Math.ceil(scale*1.198);
   this.ctx=this.canvas.getContext('2d');
   this.frame=this.ctx.createImageData(w,h);
   this.height=new Float32Array(w*h);this.oil=new Float32Array(w*h);
   this.stride=Math.max(2,Math.floor(scale/49));
   this.cols=Math.ceil(w/this.stride)+2;
   const count=this.cols*(Math.ceil(h/this.stride)+2);
   this.weight=new Float32Array(count);
   this.pigment=new Float32Array(count);
   return true;
 }
 build(particles,contacts,egg){
   const {height:z,oil,weight:d,pigment:m,scale:k,w,h,stride:r,cols}=this;
   const px=this.frame.data;px.fill(0);d.fill(0);m.fill(0);
   // Reconstruct the sheet on a fine physical grid. Computing the smooth
   // volume kernels once per grid point leaves room for crisp, higher
   // resolution reflections even while kneading on a phone.
   const q=k/r,rx=.255*q,ry=.222*q,i2=1/(rx*rx),j2=1/(ry*ry);
   const edge=m.length/cols-1;
   let top=edge,bottom=0;
   let cx=0,cy=0,volume=0;
   for(const p of particles){
     const x0=(w*.5+p.x*k)/r,y0=(h*.5+p.y*k)/r,amt=p.c;
     const mass=min(1,p.age*15+.22)*(.95-.15*amt);
     const pool=amt*mass*(.04+smooth((p.y-.38)/.53));
     cx+=p.x*pool;cy+=p.y*pool;volume+=pool;
     const a=max(0,Math.ceil(x0-rx)),b=min(cols-1,(x0+rx)|0);
     const t=max(0,Math.ceil(y0-ry)),e=min(edge,(y0+ry)|0);
     top=min(t,top);bottom=max(e,bottom);
     for(let y=t;y<=e;y++){
       const h1=1-(y-y0)*(y-y0)*j2;
       let idx=y*cols+a;
       for(let x=a;x<=b;x++,idx++){
         const t=h1-(x-x0)*(x-x0)*i2;
         if(t<=0)continue;
         const f=t*t*t*mass;
         d[idx]+=f;m[idx]+=f*amt;
       }
     }
   }
   const lo=max(1,(top-1)*r),hi=min(h-1,(bottom+1)*r);
   cx=cx/max(.001,volume)+.04;
   cy=cy/max(.001,volume)-.035;
   const v=egg.vents[0];
   const lip=(1-smooth((egg.work-.48)/.56))*clamp(1-egg.released);
   z.fill(0);
   for(let y=lo;y<hi;y++){
     const yy=(y-h*.5)/k, sideY=Y+.055-abs(yy);
     if(sideY<=0)continue;
     const j=(y/r)|0,t=y/r-j;
     const slit=lip*smooth(1-abs(yy-v.y)/.43);
     let a=0,b=0,ds=0,ms=0;
     for(let x=0,i=y*w,u=j*cols;x<w;x++,i++){
       if(x%r===0){
         a=d[u]+t*(d[u+cols]-d[u]);
         b=m[u]+t*(m[u+cols]-m[u]);u++;
         ds=(d[u]+t*(d[u+cols]-d[u])-a)/r;
         ms=(m[u]+t*(m[u+cols]-m[u])-b)/r;
       }else{a+=ds;b+=ms;}
       if(a<1.15)continue;
       const xx=(x-w*.5)/k,side=min(X+.062-abs(xx),sideY);
       if(side<=0)continue;
       const vol=a-1.15;
       const c=clamp(b/a+slit*.35*smooth(1-abs(xx-v.x)/.385));
       oil[i]=c;
       // A transparent meniscus curls around the seal. The two liquids
       // have different surface tensions and form a ridge at each fold.
       const h0=.15*vol/(2.1+vol)+.0053*vol;
       const fold=1+.22*c+.075*c*(1-c)*4;
       const meniscus=clamp(side*10.1);
       z[i]=h0*(1-.84*(1-meniscus)*(1-meniscus))*fold;
     }
   }
   for(const f of contacts){
     const x0=w*.5+f.x*k,y0=h*.5+f.y*k;
     const left=max(1,Math.ceil(x0-.42*k)),right=min(w-2,(x0+.42*k)|0);
     const top=max(lo,Math.ceil(y0-.37*k)),bottom=min(hi-1,(y0+.37*k)|0);
     for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
       const u=(x-x0)/k,v=(y-y0)/k;
       z[y*w+x]*=1-.74*f.press*exp(-22*u*u-28*v*v);
     }
   }
   for(let y=lo;y<hi;y++){
     const dy=(y-h*.5)/k-v.y;
     const yGlass=dy+v.y-cy;
     const active=lip*smooth((.379-dy)*5.43);
     for(let x=1,i=y*w+1;x<w-1;x++,i++){
       const a=z[i];if(a<.001)continue;
       const q=oil[i],dx=(x-w*.5)/k-v.x;
       let aperture=1,shade=0;
       // Clip the very first layer to the slanted mouth, not the pool
       // below it. Once loose, the contents can pass over the crack.
       if(active){
         const rdx=dx-.35*v.dir*dy,along=dy+v.dir*.46*dx;
         const across=abs(dx*v.dir-.55*dy);
         const local=egg.vents.length===1?active:active*smooth((.15-dx*dx-dy*dy)*15);
         aperture=1-local*(1-smooth((along-.033)*8)*smooth((.142+along*along*2.25-across)*24));
         if(aperture<=0)continue;
         shade=lip*max(0,1-rdx*rdx*5-along*along*8);
       }
       const row=r*w;
       const sx=(z[i-r]-z[i+r])*(.49*k/r),sy=(z[i-row]-z[i+row])*(.43*k/r);
       const nz=1/sqrt(1+sx*sx+sy*sy),nx=sx*nz,ny=sy*nz;
       const lit=clamp(.65*nz-.57*nx-.51*ny),rim=1-nz;
       const thick=clamp(a*5.2),border=4*q*(1-q);
       const uv=(q*.68+.92*a+dx*.029+dy*.006);
       const fiber=striation[(uv*1120|0)&1023];
       const vein=striation[(uv*1810-94*dy+61*dx|0)&1023];
       const color=q+(.092*fiber+.033*vein)*border;
       const hue=smooth((color-.092)/.565);
       const hot=smooth((color-.49)/.54)*thick;
       const key=.91+.112*lit-.038*rim-shade*shade*.262+.024*fiber;
       const red=(247+20*hue+6*lit)*key;
       const green=(211+30*lit-56*hue-49*hot+13*rim+10*fiber+7*vein)*key;
       const blue=(159+59*lit+11*fiber)*(1-hue)**2*key+1;
       // Specular lobes and sharp caustics around moving concentration
       // fronts, where the oil spills over the albumen.
       const glint=max(0,1-((nx+.17)**2*17+(ny+.143)**2*72));
       const strip=max(0,1-((nx-.51)**2*19+(ny+.32)**2*48));
       const sky=max(0,1-((nx-.78)**2*34+(ny-.03)**2*4.8));
       const ridge=max(0,1-abs(uv-.556)*21)*clamp((lit-.46)*4.5-.22*fiber);
       const edge=max(0,1-abs(uv-.176)*36)*clamp((lit-.385)*3);
       const glint2=glint*glint;
       // The largest softbox reflection travels over the convex part
       // of the oil pool. Local normals break it up as fingers pass.
       let reflection=0;
       if(abs(yGlass)<.186&&q>.46){
         const u=dx+v.x-cx+.09*nx;
         const t=yGlass+.218*u+.00192*u/(u*u+.0034)+.009*fiber+ny*.126;
         reflection=max(0,.97-u*u*31-t*t*(1150-580*clamp(9*u)))*hue;
       }
       const shine=min(.99,1.82*reflection+.09*glint+1.7*glint2*glint2+strip*strip*strip*1.13+sky*sky*sky*.62+.52*rim*rim*rim+ridge*ridge*.84+edge*edge*.74);
       const out=i*4;
       px[out]=red+(255-red)*shine;
       px[out+1]=green+(255-green)*shine;
       px[out+2]=blue+(252-blue)*shine;
       px[out+3]=aperture*clamp(a*28)*(.86+.14*thick)*255;
     }
   }
   this.ctx.putImageData(this.frame,0,0);
 }
 opacityAt(x,y){
   const i=Math.round(y*this.scale+this.h*.5)*this.w+Math.round(x*this.scale+this.w*.5);
   return this.frame.data[i*4+3];
 }
 paint(c){
   const w=this.w/this.scale,h=this.h/this.scale;
   c.save();
   if(this.scale>=120){
     c.shadowColor='rgba(120,60,12,.25)';
     c.shadowOffsetY=this.scale*.026;c.shadowBlur=this.scale*.044;
   }
   c.drawImage(this.canvas,-w*.5,-h*.5,w,h);
   c.restore();
 }
}
window.SaltedYolk=SaltedYolk;
})();
