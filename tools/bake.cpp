// Procedural material baker. Units are normalized to the radius of the mould.
// Build with g++ -std=c++17 -O3 -fopenmp tools/bake.cpp -l:libwebp.so.7 -o /tmp/bake
#include <cmath>
#include <algorithm>
#include <cstdio>
#include <cstdint>
#include <random>
#include <vector>
using namespace std;
extern "C" size_t WebPEncodeRGBA(const uint8_t*,int,int,int,float,uint8_t**);
extern "C" void WebPFree(void*);
using F=double; const F pi=acos(-1.);
struct V{
 F x,y,z;
 V operator+(V b)const{return {x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return {x-b.x,y-b.y,z-b.z};}
 V operator*(V b)const{return {x*b.x,y*b.y,z*b.z};}
 V operator*(F b)const{return {x*b,y*b,z*b};}
 F dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V unit()const{return *this*(1./sqrt(dot(*this)+1e-18));}
};
V w{255,255,255};
F clamp1(F a){return min(1.,max(0.,a));}
F sm(F a,F b,F x){F t=clamp1((x-a)/(b-a));return t*t*(3-2*t);}
template<typename T>T mix(T a,T b,F f){return a+(b-a)*f;}
F sq(F a){return a*a;}
F g(F x,F y,F a,F b){return exp(-sq(x/a)-sq(y/b));}
F hash2(int x,int y){uint32_t v=(uint32_t)x*92837111u+(uint32_t)y*689287499u; v=(v ^ (v >> 16)) * 0x7feb352du;v=(v^(v>>15))*0x846ca68bu;v^=v>>16;return v*(1./4294967296.);}
F noise(F x,F y,F f){x=x*f+1175.13;y=y*f+1786.5;int i=floor(x),j=floor(y);F dx=sm(0,1,x-i),dy=sm(0,1,y-j);return mix(mix(hash2(i,j),hash2(i+1,j),dx),mix(hash2(i,j+1),hash2(i+1,j+1),dx),dy)-.5;}
struct Palette{V light,base,dark,filling,gel,reflection;F slope,shape;};
Palette styles[]={
 {{255,203,214},{255,130,159},{177,41,74},{255,250,222},{249,171,125},{255,208,187},.068,2.33},
 {{255,241,171},{255,201,91},{171,74,34},{255,255,238},{250,193,127},{255,225,154},.16,3.0},
 {{223,244,156},{159,202,96},{45,88,35},{255,252,225},{224,192,120},{240,242,108},.06,2.56},
 {{221,196,255},{179,150,238},{78,48,154},{255,229,250},{229,127,200},{190,215,255},.04,2.18},
 {{163,93,67},{100,46,35},{41,16,21},{230,253,177},{139,189,84},{246,146,97},.072,2.47},
 {{244,254,249},{187,225,221},{94,160,163},{255,254,246},{221,210,179},{232,254,240},.158,2.02}
};
struct Candy{F x,y,r,h,a;int type;V c;};
struct Mat{
 int i;Palette p; vector<Candy> sugar; mt19937 gen;
 Mat(int flavor):i(flavor),p(styles[i]),gen(i+321){}
 F rand(){return gen()*(1./4294967296.);}
 F surface(F x,F y){
   F a=x/(.975*(1.+p.slope*y-.024*y*y)), b=y/.979;
   return 1.-a*a-pow(abs(b),b>0?p.shape+.39:p.shape-.14);
 }
 void toppings(){
   V tones[]={{255,248,224},{255,205,67},{255,77,106},{255,255,255},{102,221,211},{255,125,164},{243,83,92},{253,227,173},{247,242,255}};
   if(i==5)return;
   int total=i==1?30:i==2?72:i==4?62:68;
   for(int k=0;k<total;k++)for(int n=0;n<100;n++){
     F x=rand()*2-1,y=rand()*1.91-.97;
     F d=surface(x,y);
     if(d<.038|| (y>-.27 && y<.46 && abs(x)<.65) || (y>-.32 && rand()<.72) || (i==1&&y>-.45))continue;
     if(y>.38 && rand()<.44)continue;
     F a=rand()*pi;
     int type=(k<total*.48?1:k<total*.74?0:k<total*.82?3:2);
     V c=tones[int(rand()*9)];
     if(i==2 || i==4){type=(k%5==0?0:2);c=rand()<.25?(i==2?V{80,106,34}:V{73,40,33}): (i==2?V{255,248,208}:V{255,205,136});}
     if(i==1){type=0;c=rand()<.36?V{200,89,25}:V{255,224,122};}
     if(i==3){if(type==3)c={255,234,119};else c=rand()<.3?V{123,90,207}:rand()<.6?V{255,249,245}:V{247,151,205};}
     if(i==0&&type==3)c=rand()<.45?V{255,244,220}:V{255,203,47};
     if(i==0&&type==2)c={222,37+rand()*40,67+rand()*33};
     F r=type==3?.046:type==2?.015:type==1?.017:.021;
     r*=(.6+rand()*.7)*(i==1?.69:i==2||i==4?1.5:1.);
     if(type==0 && rand()<.4)r*=.53;
     F h=type==1?r*(1.07+rand()*1.25):0;
     bool ok=true;for(auto &s:sugar)if(sq(x-s.x)+sq(y-s.y)<sq((r+h+s.r+s.h)*1.12+.003)){ok=false;break;}
     if(!ok)continue;
     sugar.push_back({x,y,r,h,a,type,c});break;
   }
 }
 F sauce(F x){
   F b=-.6+.115*cos(x*2.8)+.034*sin(12*x+.8)+.032*sin(7*x-.2);
   F v=0;for(int t=-3;t<=3;t++)v+=exp(-sq((x-.295*t-.051*sin(t*58.))/.077))*(.068+.052*sin(t*213.43+.5));
   return b+v;
 }
 F relief(F x,F y,F s){
   return (.012*noise(x,y,4)+.004*noise(x,y,11)+.0013*noise(x,y,29)+.00046*noise(x,y,86)+.00017*noise(x,y,215))*s;
 }
 V color(F x,F y,bool core,F& alpha){
   F d=surface(x,y);
   F grain=hash2(int((x+2)*1027),int((y+2)*1027))-.5;
   F n=noise(x,y,34), n2=noise(x,y,128);
   alpha=sm(-.003,.003,d+(n2*.0025+n*.004)*(core?.1:1));
   if(!alpha)return {0,0,0};
   F z=sqrt(max(d,.00001)),u=x/(.975*(1+p.slope*y-.024*y*y)),b=y/.979;
   F powY=b>0?p.shape+.39:p.shape-.14;
   F a=pow(abs(b),powY-1)*powY*.5*(b>0?1:-1)-p.slope*u*u;
   V N=V{u*.89,a,z*1.13}.unit();
   F sc=(i==5&&!core)?.59:core?.45:1;
   F h=relief(x,y,sc);
   V rough=(N+V{(h-relief(x+.001,y,sc))*680,(h-relief(x,y+.001,sc))*680,0}).unit();
   F q=N.dot({-.47,-.766,.41})+.03*n+.009*n2+.023*noise(x,y,6);
   F q1=rough.dot({-.47,-.766,.41});
   q=mix(q,q1,.24);
   F dr=1;bool glaze=i==1||i==3;
   if(glaze && !core)dr=y-sauce(x)+(i==3?.043:0);
   V top=p.light, body=p.base, dark=p.dark;
   F icing=sm(.003,-.003,dr);
   if(core){
    body=mix(p.gel,p.filling,.57); top=p.filling;dark=p.gel;
   }else if(glaze){
    top=mix(top,i==1?V{255,172,72}:V{255,250,251},icing);
    body=mix(body,i==1?V{210,87,16}:V{245,237,255},icing);
    dark=mix(dark,i==1?V{135,31,3}:V{179,163,212},icing);
   }
   V c=mix(dark,body,sm(-.87,.215,q));
   c=mix(c,top,sm(.015,.928,q));
   F haze=sm(.36,1.,N.y)*(.64+.36*N.x);
   c=mix(c,p.reflection,(haze*.49+pow(1.-N.z,2.7)*.84)*(core?.42:1.));
   F edge=pow(1.-N.z,3.9);
   c=mix(c,w,edge*(.2+.11*(-N.y)));
   F sheen=sm(.55,.95,-N.y)*sm(.85,.08,N.z)*.6;
   c=mix(c,w,sheen*.65+.22*g(N.x-.86,N.y+.4,.2,.5));
   c=c+V{1,.75,.8}*(5*n+6*n2+3*noise(x,y,16));
   // ground bounce and contact occlusion
   c=c*(1.-.29*sm(.84,.988,y)) + V{33,7,4}*g(x-.07,y-.821,.53,.082);
   c=c*(1.-.09*exp(-abs(dr)*78)) + w*(.20*g(dr+.009,0,.006,1));
   V R=mix(N,rough,core?.33:.52);
   // Broad box above the left shoulder, and a strip bounce on the right.
   F sX=(R.x+.425)*.86+(R.y+.50)*.51,sY=(R.y+.50)*.86-(R.x+.425)*.51;
   F spec=.22*g(sX,sY,.46,.32)+.54*g(sX,sY,.25,.135)+.27*g(sX,sY,.16,.07);
   spec+=.78*g(R.x+.682,R.y+.257,.043,.061)+.3*g(R.x-.31,R.y+.712,.21,.047);
   spec+=.32*g(R.x-.80,R.y-.06,.038,.214)+.14*g(R.x-.63,R.y+.21,.155,.42);
   spec*=core?1.28:i==4?.85:1.;
   c=mix(c,w,clamp1(spec));
   if(core){
     F ribbon=y+.21*sin(5*x+2*y)-.08*cos(9*y+x*1.1);
     c=mix(c,p.gel,(.5+.5*sin(ribbon*14+noise(x,y,2.6)))*.129);
     c=c+w*(.025*cos(9*ribbon)+.009*n2);
     if(i==5)c=c+V{1,.92,.86}*(23*n2+13*noise(x,y,64)+18*grain);
   }
   if(!core){
    F fleck=noise(x,y,96)+noise(x,y,43)*.29;
    V tint=i==5?V{82,116,103}:i==0?V{196,34,66}:i==2?V{53,99,33}:dark;
    c=mix(c,tint,sm(.43,.604,fleck)*(i==2?.62:.34));
    if(i==5){
      F bloom=sm(.33,.93,abs(y))*sm(.28,.55,noise(x,y,56)+.3*noise(x,y,73));
      c=mix(c,V{99,113,89},.66*bloom);
      c=mix(c,V{121,142,106},.39*sm(.43,.57,noise(x,y,107)+noise(x,y,73)*.38));
      c=mix(c,V{255,243,206},.23*g(x-.4,y-.69,.6,.25));
    }
    if(i==2||i==4)c=c+V{1,.88,.65}*(grain*11+n2*12);
    for(auto &s:sugar){
      F xx=(x-s.x)*(1.+1.35*s.x*s.x),yy=(y-s.y)*(1.+1.35*s.y*s.y);if(abs(xx)>.104||abs(yy)>.104)continue;
      F cosA=cos(s.a),sinA=sin(s.a);
      F tx=xx*cosA+yy*sinA,ty=yy*cosA-xx*sinA;
      F sx=(tx-clamp(tx,-s.h,s.h))/s.r,sy=ty/s.r;
      F r=hypot(sx,sy),ang=atan2(ty,tx);
      if(s.type==2)r*=1+.24*sin(3*ang+2)+.095*sin(6*ang)-.13*cos(4*ang);
      if(s.type==3)r*=1.25+.26*cos(5*ang)+.056*cos(10*ang);
      if(r>3.25)continue;
      F lx=(sx*cosA-sy*sinA),ly=(sy*cosA+sx*sinA);
      F sd=-.49*lx-.86*ly;
      F sh=(.36*sm(2.5,.7,r)*clamp1(.56-.65*sd)+.33*sm(1.42,.83,r));
      c=c*(1.-sh)+V{7,0,1}*sh;
      if(r>1.16)continue;
      F nz=sqrt(max(0.,1-r*r));
      F diff=.84*sd+.58*nz;
      F roughness=s.type==2?.32:1.;
      V candy=mix(s.c*V{.64,.42,.35},s.c,sm(-.91,.58,diff));
      candy=mix(candy,w,sm(.49,1.,diff)*.24);
      candy=candy*(.93+.115*q)+V{13,5,6};
      if(s.type==2){candy=candy*(1.+.11*sin(8*ang)*r+n*.12+.09*n2);}
      F hi=g(lx+.28,ly+.40,.24,.24)*.76;
      if(s.type==1)hi=.65*exp(-sq((sy-.37*(.53*sinA-.86*cosA))/.225))*sm(1.2,.4,abs(sx));
      candy=mix(candy,w,hi*roughness);
      c=mix(c,candy,sm(1+.00175/s.r,1-.00175/s.r,r));
    }
   }
   return c+w*((grain*(core?3.8:7.8))/255.);
 }
};
int main(int argc, char**argv){
 int dim=argc>1?atoi(argv[1]):1024;
 int first=argc>2?atoi(argv[2]):0,last=argc>3?atoi(argv[3]):5;
 for(int i=first;i<=last;i++){
  Mat m(i);m.toppings();
  for(int core=0;core<=1;core++){
   int D=core?dim*5/8:dim;
   vector<uint8_t> px(4*D*D);
   #pragma omp parallel for
   for(int y=0;y<D;y++)for(int x=0;x<D;x++){
    int j=(y*D+x)*4;
    F al;
    V c=m.color((x+.5)*2./D-1,(y+.5)*2./D-1,core,al);
    px[j]=clamp1(c.x/255)*255+.5;px[j+1]=clamp1(c.y/255)*255+.5;px[j+2]=clamp1(c.z/255)*255+.5;px[j+3]=al*255+.5;
   }
   uint8_t *buf=nullptr;
   size_t len=WebPEncodeRGBA(px.data(),D,D,D*4,core?90:96,&buf);
   char name[100];snprintf(name,100,"dist/art/%s%d.webp",core?"core":"shell",i);
   FILE*out=fopen(name,"wb");fwrite(buf,1,len,out);fclose(out);WebPFree(buf);printf("%s %ld\n",name,len);fflush(stdout);
  }
 }
 return 0;
}
