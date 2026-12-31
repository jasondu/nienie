// The top layer is a tessellated coating, the continuous lower surface is gel.
// Texture space is fixed to the material. Depth gradients relight both layers.
(() => {
'use strict';
const STRIDE=7, MAX=162000, hw=1.5, hh=1.6;


// Keep the same mesh and lighting if the browser has disabled WebGL.
function software(el){
  const c=el.getContext('2d',{alpha:true});
  const cache=new Map();
  function tex(src){
    if(!cache.has(src)){
      const a=document.createElement('canvas'), n=src.width;
      a.width=a.height=n;
      const b=a.getContext('2d',{willReadFrequently:true});
      b.drawImage(src,0,0);
      cache.set(src,{n,pixels:b.getImageData(0,0,n,n).data});
    }
    return cache.get(src);
  }
  let target;
  return {gpu:false, paint(data,base,count,gel,skin){
    const w=el.width,h=el.height,rx=w/(2*hw),ry=h/(2*hh);
    if(!target||target.width!==w||target.height!==h)target=c.createImageData(w,h);
    const dst=target.data;
    dst.fill(0);
    let t=tex(gel);
    for(let a=0;a<count;a+=21){
      if(a===base)t=tex(skin);
      const n=t.n,src=t.pixels;
      let ax=data[a]*rx+w*.5-.5,ay=data[a+1]*ry+h*.5-.5;
      let bx=data[a+7]*rx+w*.5-.5,by=data[a+8]*ry+h*.5-.5;
      let cx=data[a+14]*rx+w*.5-.5,cy=data[a+15]*ry+h*.5-.5;
      let yl=Math.max(0,Math.ceil(Math.min(ay,by,cy))), yr=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
      let xl=Math.max(0,Math.ceil(Math.min(ax,bx,cx))), xr=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
      bx-=ax; by-=ay; cx-=ax; cy-=ay;
      const det=bx*cy-by*cx;
      if(Math.abs(det)<.00001)continue;
      const db=cy/det,dc=-by/det,bv=-cx/det,cv=bx/det;
      const u=data[a+2],v=data[a+3],du=data[a+9]-u,dv=data[a+10]-v,eu=data[a+16]-u,ev=data[a+17]-v;
      const val=data[a+4],dval=data[a+11]-val,eval2=data[a+18]-val;
      const dim=data[a+5],blend=data[a+6];
      for(let y=yl;y<=yr;y++){
        let b=(xl-ax)*db+(y-ay)*bv,k=(xl-ax)*dc+(y-ay)*cv;
        for(let x=xl;x<=xr;x++,b+=db,k+=dc){
          if(b<-.00001||k<-.00001||b+k>1.00001)continue;
          const j=(((n*(v+dv*b+ev*k))|0)*n+((n*(u+du*b+eu*k))|0))*4;
          const al=src[j+3]*blend/255;
          if(!(al>0))continue;
          const i=(y*w+x)*4,L=val+b*dval+k*eval2,B=dim*255;
          const fa=al+dst[i+3]*(1-al)/255,ratio=al/fa;
          dst[i]+=(src[j]*L+B-dst[i])*ratio;
          dst[i+1]+=(src[j+1]*L+B-dst[i+1])*ratio;
          dst[i+2]+=(src[j+2]*L+B-dst[i+2])*ratio;
          dst[i+3]=255*fa;
        }
      }
    }
    c.putImageData(target,0,0);
  }};
}

function device(el){
  const gl=el.getContext('webgl',{alpha:true,depth:false,stencil:false,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false});
  if(!gl)return software(el);
  const program=gl.createProgram();
  function shader(type,src){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec2 pos;
    attribute vec2 uv;
    attribute vec3 fx;
    varying mediump vec2 tex;
    varying mediump vec3 light;
    void main(){
      gl_Position=vec4(pos.x/1.5,-pos.y/1.6,0.,1.);
      tex=uv;
      light=fx;
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    uniform sampler2D map;
    varying mediump vec2 tex;
    varying mediump vec3 light;
    void main(){
      vec4 sampleColor=texture2D(map,tex);
      float a=light.z*sampleColor.a;
      vec3 col=clamp(sampleColor.rgb*light.x+light.y,0.0,1.0);
      gl_FragColor=vec4(col*a,a);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const vbo=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bufferData(gl.ARRAY_BUFFER,MAX*STRIDE*4,gl.DYNAMIC_DRAW);
  function attr(name,dim,offset){
    const k=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k,dim,gl.FLOAT,false,STRIDE*4,offset*4);
  }
  attr('pos',2,0);attr('uv',2,2);attr('fx',3,4);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const cache=new Map();
  function bind(src){
    if(cache.has(src))return gl.bindTexture(gl.TEXTURE_2D,cache.get(src));
    const tex=gl.createTexture();
    cache.set(src,tex);
    gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
  }
  return {gpu:true,paint(data,base,count,gel,skin){
    gl.viewport(0,0,el.width,el.height);
    gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,data.subarray(0,count));
    bind(gel);gl.drawArrays(gl.TRIANGLES,0,base/STRIDE);
    bind(skin);gl.drawArrays(gl.TRIANGLES,base/STRIDE,(count-base)/STRIDE);
  }};
}

const N=54, L=N+1, length=L*L;
class Mesh {
  constructor(canvas){
    this.screen=device(canvas);
    canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
    canvas.addEventListener('webglcontextrestored',()=>{this.screen=device(canvas);this.onWake?.();});
    this.stream=new Float32Array(MAX*STRIDE);
    this.nodes=[];
    for(let y=0;y<L;y++)for(let x=0;x<L;x++)this.nodes.push({x:x*2/N-1,y:y*2/N-1,dx:0,dy:0,z:0,vx:0,vy:0,vz:0,l:1,b:0});
  }
  reset(){
    for(const p of this.nodes){p.dx=p.dy=p.z=p.vx=p.vy=p.vz=p.b=0;p.l=1;}
  }
  // Local recoil at shell failure, in normalized radii per second.
  impulse(x,y,amplitude){
    for(const p of this.nodes){
      const dx=p.x-x,dy=p.y-y;
      const d=(dx*dx+.77*dy*dy);
      const pressure=amplitude*Math.exp(-5.3*d);
      p.vx+=dx*pressure*15;
      p.vy+=dy*pressure*15;
      p.vz-=pressure*5.5;
    }
  }
  // A damped displacement field. The annulus takes up the volume of the
  // indentation. An edge squeeze pushes the rim inward instead of denting air.
  step(dt,fingers,pinch,feel,egg=false){
    this.egg=egg;
    const a=this.nodes,active=fingers.length>0;
    const vel=active?35:11.7/feel;
    const k=vel*vel, drag=vel*(active?1.68:1.51);
    const pieces=Math.ceil(dt/.011), step=dt/pieces;
    let max=0;
    const inv=1/Math.sqrt(Math.max(1,fingers.length));
    for(let i=0;i<length;i++){
      let p=a[i],x=p.x,y=p.y;
      let dx=0,dy=0,z=0;
      if(Math.abs(pinch.weight)>.0001){
        const {ux,uy,mx,my,weight}=pinch;
        const t=(x-mx)*ux+(y-my)*uy,u=(y-my)*ux-(x-mx)*uy;
        const s=weight/(1+.33*(t*t+u*u));
        dx-=s*(t*ux+.64*u*uy);
        dy-=s*(t*uy-.64*u*ux);
        z+=s*.4*Math.exp(-3.6*t*t-1.3*u*u);
      }
      for(let j=0;j<fingers.length;j++){
        const f=fingers[j],r=x-f.ax,h=y-f.ay,d=r*r+.78*h*h;
        const near=Math.exp(-6.2*d),wide=Math.exp(-2.26*d);
        const squeeze=f.force*inv;
        if(egg){
          // The sealed film draws the pad into an oblique fold. Its long
          // axis follows the press. Let the pressure escape after the pop.
          const load=squeeze*(f.snapped ? .24 : 1),u=r+.79*h,v=h-.79*r;
          const groove=u+.36*v*v;
          const tip=Math.exp(-48*groove*groove-6.3*v*v);
          const palm=Math.exp(-6.1*u*u-2.9*v*v);
          const carry=inv*(.65*near+.35*wide)*(f.snapped ? .35 : 1);
          const bulge=load*(.26*palm-.065*wide);
          // Spread out the volume under the pad and compress the outer
          // edge, without sliding the deepest point away from the finger.
          dx+=f.tx*carry+r*bulge+load*(.09*r-.21*f.ax*(wide-near));
          dy+=f.ty*carry+h*bulge+load*(-.051*h-.17*f.ay*(wide-near));
          z+=load*(.076*wide-.234*palm-.286*tip);
          continue;
        }
        const push=(.50*near-.09*wide)*squeeze;
        const side=squeeze*wide*.315,carry=(wide*.51+near*.49)*inv;
        dx+=f.tx*carry+r*push-f.ax*side +squeeze*x*.083;
        dy+=f.ty*carry+h*push-f.ay*side -squeeze*(y-.87)*.101;
        z+=squeeze*(.29*wide-.824*near);
      }
      for(let j=0;j<pieces;j++){
        p.vx+=((dx-p.dx)*k-p.vx*drag)*step;
        p.vy+=((dy-p.dy)*k-p.vy*drag)*step;
        p.vz+=((z-p.z)*k-p.vz*drag)*step;
        p.dx+=p.vx*step;p.dy+=p.vy*step;p.z+=p.vz*step;
      }
      max=Math.max(max,Math.abs(p.dx),Math.abs(p.dy),Math.abs(p.z),Math.abs(p.vz)*.07);
    }
    // The normal of the displaced height field relative to the baked rest normal.
    for(let i=0;i<length;i++){
      let p=a[i],col=i%L;
      const qx=(a[col<N?i+1:i].z-a[col?i-1:i].z)*N*.25;
      const qy=(a[i<length-L?i+L:i].z-a[i>=L?i-L:i].z)*N*.25;
      const norm=1/Math.sqrt(1+qx*qx+qy*qy);
      const lit=(.54*qx+.86*qy)*norm;
      const occl=Math.min(0,p.z);
      const reflection=Math.exp(-6*((qx-.4)**2+(qy-.52)**2));
      if(egg){
        p.l=Math.max(.46,1+.28*lit+.72*occl-.054*(1-norm));
        p.b=.095*reflection*(1-norm);
      }else{
        p.l=Math.max(.44,1+lit*.39+.49*occl-(1-norm)*.18);
        p.b=.19*reflection*(1-norm)*2.7+Math.min(0,lit)*.037;
      }
      p.sx=p.x+p.dx;p.sy=p.y+p.dy;
    }
    return max;
  }
  // Bilinear attachment of individual pieces and decorations to the gel.
  sample(p){
    const xf=(p.x+1)*N*.5,yf=(p.y+1)*N*.5,x=Math.min(N-1,xf|0),y=Math.min(N-1,yf|0);
    const i=x+y*L, a=this.nodes[i],b=this.nodes[i+1],c=this.nodes[i+L],d=this.nodes[i+L+1];
    const u=xf-x,v=yf-y,k0=(1-u)*(1-v),k1=u*(1-v),k2=(1-u)*v,k3=u*v;
    p.sx=p.x+a.dx*k0+b.dx*k1+c.dx*k2+d.dx*k3;
    p.sy=p.y+a.dy*k0+b.dy*k1+c.dy*k2+d.dy*k3;
    p.l=a.l*k0+b.l*k1+c.l*k2+d.l*k3;
    p.b=a.b*k0+b.b*k1+c.b*k2+d.b*k3;
    return p;
  }
  point(x,y){return this.sample({x,y});}
  // Reproject a screen contact into the unstrained surface.
  local(x,y){
    let u=x,v=y;
    for(let j=0;j<4;j++){
      const p=this.point(u,v);
      u=Math.max(-1,Math.min(1,u+.71*(x-p.sx)));
      v=Math.max(-1,Math.min(1,v+.71*(y-p.sy)));
    }
    return {x:u,y:v};
  }
  put(p){
    const a=this.stream,i=this.ptr;this.ptr+=STRIDE;
    a[i]=p.sx;a[i+1]=p.sy;
    a[i+2]=p.x*.5+.5;a[i+3]=p.y*.5+.5;
    a[i+4]=p.gelLight;a[i+5]=p.gelShine;a[i+6]=1;
  }
  facet(p,s,m,dx,dy,shade,bias,opacity){
    const a=this.stream,i=this.ptr;this.ptr+=STRIDE;
    const x=p.sx-s.sx,y=p.sy-s.sy;
    a[i]=s.sx+dx+(s.ca*x-s.sa*y*s.foil)*m;
    a[i+1]=s.sy+dy+(s.sa*x+s.ca*y*s.foil)*m;
    a[i+2]=p.x*.5+.5;a[i+3]=p.y*.5+.5;
    a[i+4]=p.l*shade;a[i+5]=bias+p.b;a[i+6]=opacity;
  }
  fan(s,m,dx,dy,shade,bias,alpha){
    const a=s.pts;
    for(let j=0;j<a.length;j++){
      this.facet(s,s,m,dx,dy,shade,bias,alpha);
      this.facet(a[j],s,m,dx,dy,shade,bias,alpha);
      this.facet(a[(j+1)%a.length],s,m,dx,dy,shade,bias,alpha);
    }
  }
  // As a plate tilts and comes loose it leaves a soft meniscus along the
  // opening. Reconstruct the gel normals separately from the rigid coating.
  gelNormals(shards){
    const a=this.nodes;
    for(const p of a)p.relief=0;
    for(const s of shards){
      if(s.open<.006||s.size<.03)continue;
      const r=.057+s.size*.112;
      const startX=Math.max(0,Math.floor((s.x+1-r)*N*.5));
      const endX=Math.min(N,Math.ceil((s.x+1+r)*N*.5));
      const startY=Math.max(0,Math.floor((s.y+1-r)*N*.5));
      const endY=Math.min(N,Math.ceil((s.y+1+r)*N*.5));
      const strength=.054*s.open*Math.min(1,3*s.size);
      for(let y=startY;y<=endY;y++)for(let x=startX;x<=endX;x++){
        const p=a[y*L+x],u=p.x-s.x-.64*s.ox,v=p.y-s.y-.64*s.oy;
        const d=(u*u+v*v)/(r*r);
        if(d<1)p.relief-=strength*(1-d)*(1-d);
      }
    }
    for(let i=0;i<length;i++){
      const p=a[i],col=i%L;
      const x1=a[col<N?i+1:i],x0=a[col?i-1:i];
      const y1=a[i<length-L?i+L:i],y0=a[i>=L?i-L:i];
      const dx=(x1.relief-x0.relief)*N*.25,dy=(y1.relief-y0.relief)*N*.25;
      const light=dx*.52+dy*.86;
      const gloss=Math.max(0,light-.146);
      const ambient=p.relief*.84;
      p.gelLight=p.l*(1+ambient+.29*light);
      p.gelShine=p.b*1.36+gloss*.66;
    }
  }
  draw(shards,art){
    this.ptr=0;
    const p=this.nodes;
    // The duck egg splits locally at the vent, not along every Voronoi
    // edge. Keep full grid resolution for the moving crease and its normals.
    if(this.egg){
      for(const q of p){q.gelLight=q.l;q.gelShine=q.b;}
    }else this.gelNormals(shards);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      let i=x+y*L;
      this.put(p[i]);this.put(p[i+1]);this.put(p[i+L]);
      this.put(p[i+L]);this.put(p[i+1]);this.put(p[i+L+1]);
    }
    if(this.egg){
      this.screen.paint(this.stream,0,this.ptr,art.shell,art.shell);
      return;
    }
    const base=this.ptr;
    for(const s of shards){
      if(s.size<=.015)continue;
      this.sample(s);
      for(const q of s.pts)this.sample(q);
      if(s.open>.003){
        const k=s.open;
        this.fan(s,s.size+.095*k,s.ox+.008*k,s.oy+.020*k,.36,-.01,.28*k);
        this.fan(s,s.size+.018*k,s.ox+.006*k,s.oy+.014*k,.77,-.064,.96*k);
      }
    }
    for(const s of shards){
      if(s.size<=.015)continue;
      if(s.open>.003)this.fan(s,s.size+.008*s.open,s.ox-.0025*s.open,s.oy-.006*s.open,.87,.204,.97*s.open);
      this.fan(s,s.size,s.ox,s.oy,s.light,0,1);
    }
    this.screen.paint(this.stream,base,this.ptr,art.core,art.shell);
  }
}
window.MochiMesh=Mesh;
})();
